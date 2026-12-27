package me.askbible.seebible

import android.content.Context
import android.net.Uri
import android.os.Build
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/**
 * 看到（SeeBible）终极不死壳 `pack-manifest.json` 增量热更引擎：
 * - 内置 `assets/app-pack/` 0ms 冷启读取；
 * - 沙盒 `filesDir/app-pack/` 支持 `active.json`、`bundles/<bundleId>/`、`staging/`，并保留 `previousBundleId` 供懒分包兜底与回滚；
 * - 运行期绝不原地覆盖或删旧包：仅落 `staging/`，待冷启动或 `onStop` 后台原子切换；
 * - 协议代际锁 `shellProtocolVersion` + 坏包黑名单 + 6 秒看门狗自愈回滚 + 30 分钟定期巡检 + 多源容灾。
 */
object PackStore {
    private const val TAG = "SeeBiblePack"
    private const val BUILTIN_ASSET_DIR = "app-pack"
    private const val MANIFEST_NAME = "pack-manifest.json"
    private const val PREVIEW_MANIFEST_NAME = "pack-manifest-preview.json"
    private const val DEFAULT_ENTRY = "index.html"
    private const val PREFS_NAME = "seebible_pack_store"
    private const val KEY_LAST_CHECK_MS = "last_check_ms"
    private const val KEY_BAD_BUNDLES = "bad_bundle_ids"
    private const val KEY_LAST_BUILTIN_ID = "last_builtin_id"
    private const val KEY_CHANNEL = "update_channel"
    private const val KEY_LAST_ERROR = "last_error"
    private const val CHECK_INTERVAL_MS = 30L * 60L * 1000L

    private val lock = Any()

    @Volatile
    private var appContextRef: Context? = null

    @Volatile
    private var cachedSnapshot: PackSnapshot? = null

    @Volatile
    private var checking = false

    @Volatile
    private var scheduler: ScheduledExecutorService? = null

    data class PackSnapshot(
        val bundleId: String,
        val entry: String,
        val isHotPack: Boolean,
        val bundleDir: File?,
        val activeRecord: PackManifestRules.ActivePackRecord?,
    )

    data class PackStatus(
        val bundleId: String,
        val isHotPack: Boolean,
        val readyToSwap: Boolean,
        val verified: Boolean = true,
        val channel: String = "stable",
        val shellProtocolVersion: Int = PackManifestRules.SUPPORTED_SHELL_PROTOCOL_VERSION,
        val quarantinedCount: Int = 0,
        val previousBundleId: String? = null,
        val lastError: String? = null,
    )

    data class CheckResult(
        val checked: Boolean,
        val reachable: Boolean,
        val updated: Boolean,
        val readyToSwap: Boolean,
        val bundleId: String,
    )

    data class ResolvedPackFile(
        val stream: InputStream,
        val mimeType: String,
        val diskFile: File? = null,
    )

    fun init(context: Context) {
        if (appContextRef == null) {
            appContextRef = context.applicationContext
        }
    }

    private fun rootDir(context: Context): File = File(context.applicationContext.filesDir, "app-pack")
    private fun activeJsonFile(context: Context): File = File(rootDir(context), "active.json")
    private fun bundlesDir(context: Context): File = File(rootDir(context), "bundles")
    private fun stagingDir(context: Context): File = File(rootDir(context), "staging")
    private fun pendingJsonFile(context: Context): File = File(stagingDir(context), "pending.json")

    fun getChannel(context: Context): String {
        val raw = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CHANNEL, "stable")?.trim()?.lowercase(Locale.US)
        return if (raw == "preview") "preview" else "stable"
    }

    fun setChannel(context: Context, channel: String): String {
        val appCtx = context.applicationContext
        val norm = if (channel.trim().lowercase(Locale.US) == "preview") "preview" else "stable"
        val prev = getChannel(appCtx)
        appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit().putString(KEY_CHANNEL, norm).apply()
        if (prev != norm) {
            synchronized(lock) {
                clearPendingStagingLocked(appCtx)
            }
        }
        return norm
    }

    fun resetToBuiltin(context: Context): Boolean {
        val appCtx = context.applicationContext
        init(appCtx)
        synchronized(lock) {
            deleteRecursively(rootDir(appCtx))
            cachedSnapshot = null
            appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_BAD_BUNDLES)
                .remove(KEY_LAST_ERROR)
                .putString(KEY_LAST_BUILTIN_ID, currentBuiltinId(appCtx))
                .apply()
        }
        return true
    }

    private fun manifestNameForChannel(context: Context): String {
        return if (getChannel(context) == "preview") PREVIEW_MANIFEST_NAME else MANIFEST_NAME
    }

    fun isBadBundleId(context: Context, bundleId: String): Boolean {
        val norm = bundleId.trim()
        if (norm.isEmpty()) return false
        val raw = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_BAD_BUNDLES, "") ?: ""
        return raw.split(',').any { it.trim() == norm }
    }

    fun quarantinedCount(context: Context): Int {
        val raw = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_BAD_BUNDLES, "") ?: ""
        return raw.split(',').count { it.trim().isNotEmpty() }
    }

    private fun markBadBundleId(context: Context, bundleId: String) {
        val norm = bundleId.trim()
        if (norm.isEmpty()) return
        val sp = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val list = (sp.getString(KEY_BAD_BUNDLES, "") ?: "")
            .split(',')
            .map { it.trim() }
            .filter { it.isNotEmpty() && it != norm }
            .toMutableList()
        list.add(norm)
        val trimmed = if (list.size > 20) list.takeLast(20) else list
        sp.edit().putString(KEY_BAD_BUNDLES, trimmed.joinToString(",")).apply()
    }

    fun needsBootHealthCheck(context: Context): Boolean {
        val appCtx = context.applicationContext
        init(appCtx)
        val snap = activeSnapshot(appCtx) ?: return false
        return snap.isHotPack && snap.activeRecord?.verified == false
    }

    fun markCurrentBundleHealthy(context: Context): Boolean {
        val appCtx = context.applicationContext
        init(appCtx)
        synchronized(lock) {
            val activeFile = activeJsonFile(appCtx)
            if (!activeFile.isFile) return false
            val current = runCatching {
                PackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
            }.getOrNull() ?: return false
            if (current.verified) return true
            val next = current.copy(verified = true)
            val wrote = runCatching {
                writeBytesAtomically(
                    PackManifestRules.serializeActiveJson(next).toByteArray(Charsets.UTF_8),
                    activeFile,
                )
                true
            }.getOrDefault(false)
            if (!wrote) return false
            cachedSnapshot = cachedSnapshot?.let {
                if (it.isHotPack && it.activeRecord?.bundleId == next.bundleId) {
                    it.copy(activeRecord = next)
                } else {
                    it
                }
            }
            return true
        }
    }

    /**
     * 看门狗自愈回滚：拉黑故障 `bundleId`，优先恢复上一代可用 `previousBundleId`（`verified = true`），
     * 若无可用上一代包则回退安装包内置 `assets/app-pack/`。
     */
    fun rollbackUnhealthyActiveBundle(context: Context, reason: String, force: Boolean = false): Boolean {
        val appCtx = context.applicationContext
        init(appCtx)
        synchronized(lock) {
            val activeFile = activeJsonFile(appCtx)
            val snap = cachedSnapshot?.takeIf { it.isHotPack }
            val record = snap?.activeRecord ?: runCatching {
                if (activeFile.isFile) PackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8)) else null
            }.getOrNull() ?: return false

            if (!force && record.verified) return false

            markBadBundleId(appCtx, record.bundleId)
            deleteRecursively(File(bundlesDir(appCtx), record.bundleId))
            appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit().putString(KEY_LAST_ERROR, "rolled_back:$reason").apply()

            val prevId = record.previousBundleId?.takeIf {
                it.isNotBlank() && it != record.bundleId && !isBadBundleId(appCtx, it)
            }
            val prevDir = prevId?.let { File(bundlesDir(appCtx), it) }
            val prevManifest = prevDir?.let { File(it, MANIFEST_NAME) }?.takeIf { it.isFile }?.let { mf ->
                runCatching { PackManifestRules.parseManifestJson(mf.readText(Charsets.UTF_8)) }.getOrNull()
            }
            if (prevId != null && prevDir != null && prevManifest != null &&
                PackManifestRules.isCompatibleProtocol(prevManifest) &&
                File(prevDir, prevManifest.entry).isFile
            ) {
                val restored = PackManifestRules.ActivePackRecord(
                    bundleId = prevManifest.bundleId,
                    installedOnBuiltinId = currentBuiltinId(appCtx),
                    activatedAt = System.currentTimeMillis(),
                    previousBundleId = null,
                    verified = true,
                    channel = record.channel,
                )
                val wrote = runCatching {
                    writeBytesAtomically(
                        PackManifestRules.serializeActiveJson(restored).toByteArray(Charsets.UTF_8),
                        activeFile,
                    )
                    true
                }.getOrDefault(false)
                if (wrote) {
                    cachedSnapshot = PackSnapshot(
                        bundleId = prevManifest.bundleId,
                        entry = prevManifest.entry,
                        isHotPack = true,
                        bundleDir = prevDir,
                        activeRecord = restored,
                    )
                    return true
                }
            }

            activeFile.delete()
            cachedSnapshot = null
            return true
        }
    }

    fun getEntryPath(context: Context): String {
        return activeSnapshot(context)?.entry ?: DEFAULT_ENTRY
    }

    fun getStatus(context: Context): PackStatus {
        val appCtx = context.applicationContext
        init(appCtx)
        val snap = activeSnapshot(appCtx)
        val pendingId = pendingBundleId(appCtx)
        val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return PackStatus(
            bundleId = snap?.bundleId ?: "builtin",
            isHotPack = snap?.isHotPack == true,
            readyToSwap = pendingId != null,
            verified = if (snap?.isHotPack == true) (snap.activeRecord?.verified != false) else true,
            channel = getChannel(appCtx),
            shellProtocolVersion = PackManifestRules.SUPPORTED_SHELL_PROTOCOL_VERSION,
            quarantinedCount = quarantinedCount(appCtx),
            previousBundleId = snap?.activeRecord?.previousBundleId,
            lastError = sp.getString(KEY_LAST_ERROR, null),
        )
    }

    fun openFile(relPath: String): Pair<InputStream, String>? {
        val ctx = appContextRef ?: return null
        return openFile(ctx, relPath)
    }

    fun openFile(context: Context, relPath: String): Pair<InputStream, String>? {
        val resolved = openFileWithMeta(context, relPath) ?: return null
        return resolved.stream to resolved.mimeType
    }

    fun openFileWithMeta(context: Context, relPath: String): ResolvedPackFile? {
        val appCtx = context.applicationContext
        init(appCtx)
        val snap = activeSnapshot(appCtx)
        val fallbackEntry = snap?.entry ?: DEFAULT_ENTRY
        val clean = PackManifestRules.normalizeRelativePath(relPath, fallbackEntry) ?: return null
        val mime = inferMimeType(clean)

        if (snap != null && snap.isHotPack && snap.bundleDir != null) {
            val target = resolveContainedFile(snap.bundleDir, clean)
            if (target != null && target.isFile) {
                return runCatching { ResolvedPackFile(FileInputStream(target), mime, target) }.getOrNull()
            }
            // 在途懒分包兜底：切包过渡期从 previous/ 兜底非入口文件
            val prevId = snap.activeRecord?.previousBundleId
            if (!prevId.isNullOrBlank() && clean != snap.entry && clean != DEFAULT_ENTRY) {
                val prevDir = File(bundlesDir(appCtx), prevId)
                val prevFile = resolveContainedFile(prevDir, clean)
                if (prevFile != null && prevFile.isFile) {
                    return runCatching { ResolvedPackFile(FileInputStream(prevFile), mime, prevFile) }.getOrNull()
                }
            }
        }

        val assetPath = "$BUILTIN_ASSET_DIR/$clean"
        return runCatching { ResolvedPackFile(appCtx.assets.open(assetPath), mime, null) }.getOrNull()
    }

    fun isTextMimeType(mimeType: String): Boolean {
        return mimeType.startsWith("text/") ||
            mimeType == "application/javascript" ||
            mimeType == "application/json" ||
            mimeType == "application/manifest+json" ||
            mimeType == "image/svg+xml" ||
            mimeType == "model/gltf+json"
    }

    fun inferMimeType(relPath: String): String {
        val ext = relPath.substringAfterLast('.', "").lowercase(Locale.US)
        return when (ext) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "webmanifest" -> "application/manifest+json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "webp" -> "image/webp"
            "jpg", "jpeg" -> "image/jpeg"
            "wasm" -> "application/wasm"
            "bin" -> "application/octet-stream"
            "glb" -> "model/gltf-binary"
            "gltf" -> "model/gltf+json"
            "mp3" -> "audio/mpeg"
            "m4a" -> "audio/mp4"
            "ogg" -> "audio/ogg"
            "wav" -> "audio/wav"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            else -> "application/octet-stream"
        }
    }

    fun startPeriodicPolling(context: Context) {
        val appCtx = context.applicationContext
        init(appCtx)
        synchronized(lock) {
            if (scheduler != null) return
            val exec = Executors.newSingleThreadScheduledExecutor { r ->
                Thread(r, "seebible-pack-poller").apply { isDaemon = true }
            }
            exec.scheduleWithFixedDelay(
                { runCatching { performCheckSync(appCtx) } },
                CHECK_INTERVAL_MS,
                CHECK_INTERVAL_MS,
                TimeUnit.MILLISECONDS,
            )
            scheduler = exec
        }
    }

    fun stopPeriodicPolling() {
        synchronized(lock) {
            scheduler?.shutdownNow()
            scheduler = null
        }
    }

    fun checkUpdateAsync(
        context: Context,
        force: Boolean = false,
        retryOnUnreachable: Boolean = false,
        onDone: ((CheckResult) -> Unit)? = null,
    ) {
        val appCtx = context.applicationContext
        init(appCtx)

        val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (!force) {
            val lastCheck = sp.getLong(KEY_LAST_CHECK_MS, 0L)
            if (now - lastCheck < CHECK_INTERVAL_MS) {
                return
            }
        }

        thread(name = "seebible-pack-check", isDaemon = true) {
            var result = performCheckSync(appCtx)
            if (retryOnUnreachable && !result.reachable) {
                runCatching { Thread.sleep(6_000L) }
                result = performCheckSync(appCtx)
            }
            onDone?.invoke(result)
        }
    }

    fun commitPendingSwap(context: Context): Boolean {
        val appCtx = context.applicationContext
        init(appCtx)

        synchronized(lock) {
            ensureBuiltinFreshness(appCtx)
            val pendingFile = pendingJsonFile(appCtx)
            if (!pendingFile.isFile) return false

            val pendingBundleId = runCatching {
                JSONObject(pendingFile.readText(Charsets.UTF_8)).optString("bundleId", "").trim()
            }.getOrNull()

            if (pendingBundleId.isNullOrEmpty() || !PackManifestRules.isValidId(pendingBundleId)) {
                pendingFile.delete()
                return false
            }

            val stagedBundle = File(stagingDir(appCtx), pendingBundleId)
            val stagedManifestFile = File(stagedBundle, MANIFEST_NAME)
            val manifest = runCatching {
                PackManifestRules.parseManifestJson(stagedManifestFile.readText(Charsets.UTF_8))
            }.getOrNull()

            if (manifest == null || manifest.bundleId != pendingBundleId) {
                deleteRecursively(stagedBundle)
                pendingFile.delete()
                return false
            }

            // 二次复核协议代际与黑名单
            if (!PackManifestRules.isCompatibleProtocol(manifest) || isBadBundleId(appCtx, manifest.bundleId)) {
                deleteRecursively(stagedBundle)
                pendingFile.delete()
                return false
            }

            for ((rel, entry) in manifest.files) {
                val f = resolveContainedFile(stagedBundle, rel) ?: return false
                if (!f.isFile || f.length() != entry.size) {
                    return false
                }
            }

            val entryFile = resolveContainedFile(stagedBundle, manifest.entry) ?: return false
            if (!entryFile.isFile) return false

            val bundles = bundlesDir(appCtx)
            if (!bundles.isDirectory && !bundles.mkdirs()) return false

            val destBundle = File(bundles, manifest.bundleId)
            if (destBundle.exists()) {
                deleteRecursively(destBundle)
            }

            val moved = runCatching {
                Files.move(
                    stagedBundle.toPath(),
                    destBundle.toPath(),
                    StandardCopyOption.REPLACE_EXISTING,
                )
                true
            }.getOrElse {
                runCatching {
                    copyDirectoryRecursively(stagedBundle, destBundle)
                    deleteRecursively(stagedBundle)
                    true
                }.getOrDefault(false)
            }

            if (!moved) return false

            val prevHotBundleId = activeSnapshot(appCtx)
                ?.takeIf { it.isHotPack && it.bundleId != manifest.bundleId && !isBadBundleId(appCtx, it.bundleId) }
                ?.bundleId

            val activeRecord = PackManifestRules.ActivePackRecord(
                bundleId = manifest.bundleId,
                installedOnBuiltinId = currentBuiltinId(appCtx),
                activatedAt = System.currentTimeMillis(),
                previousBundleId = prevHotBundleId,
                verified = false,
                channel = getChannel(appCtx),
            )

            val wroteActive = runCatching {
                writeBytesAtomically(
                    PackManifestRules.serializeActiveJson(activeRecord).toByteArray(Charsets.UTF_8),
                    activeJsonFile(appCtx),
                )
                true
            }.getOrDefault(false)

            if (!wroteActive) return false

            pendingFile.delete()
            val keepSet = buildSet {
                add(manifest.bundleId)
                if (!prevHotBundleId.isNullOrBlank()) add(prevHotBundleId)
            }
            pruneUnusedDirs(bundles, keepNames = keepSet)
            pruneUnusedDirs(stagingDir(appCtx), keepNames = emptySet())

            cachedSnapshot = PackSnapshot(
                bundleId = manifest.bundleId,
                entry = manifest.entry,
                isHotPack = true,
                bundleDir = destBundle,
                activeRecord = activeRecord,
            )
            return true
        }
    }

    private fun performCheckSync(appCtx: Context): CheckResult {
        ensureBuiltinFreshness(appCtx)

        val currentStatus = getStatus(appCtx)
        synchronized(lock) {
            if (checking) {
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = currentStatus.readyToSwap,
                    readyToSwap = currentStatus.readyToSwap,
                    bundleId = pendingBundleId(appCtx) ?: currentStatus.bundleId,
                )
            }
            checking = true
        }

        try {
            val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val manifestFile = manifestNameForChannel(appCtx)
            val origins = EndpointsStore.candidateOrigins(appCtx)
            var fetchedManifest: Pair<String, String>? = null
            val bust = System.currentTimeMillis() / 1000L

            for (origin in origins) {
                val url = "$origin/$manifestFile?t=$bust"
                val body = fetchText(url)
                if (!body.isNullOrBlank()) {
                    fetchedManifest = body to origin
                    break
                }
            }

            if (fetchedManifest == null) {
                Log.w(TAG, "Manifest unreachable across ${origins.size} origins")
                sp.edit().putString(KEY_LAST_ERROR, "manifest_unreachable").apply()
                return CheckResult(
                    checked = true,
                    reachable = false,
                    updated = false,
                    readyToSwap = pendingBundleId(appCtx) != null,
                    bundleId = currentStatus.bundleId,
                )
            }

            val (manifestBody, preferredOrigin) = fetchedManifest
            sp.edit().putLong(KEY_LAST_CHECK_MS, System.currentTimeMillis()).remove(KEY_LAST_ERROR).apply()

            val remote = PackManifestRules.parseManifestJson(manifestBody) ?: return CheckResult(
                checked = true,
                reachable = true,
                updated = false,
                readyToSwap = pendingBundleId(appCtx) != null,
                bundleId = currentStatus.bundleId,
            )

            if (!PackManifestRules.isCompatibleProtocol(remote)) {
                synchronized(lock) { clearPendingStagingLocked(appCtx) }
                sp.edit().putString(KEY_LAST_ERROR, "incompatible_protocol:${remote.shellProtocolVersion}").apply()
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = false,
                    readyToSwap = false,
                    bundleId = currentStatus.bundleId,
                )
            }

            if (isBadBundleId(appCtx, remote.bundleId)) {
                synchronized(lock) { clearPendingStagingLocked(appCtx) }
                sp.edit().putString(KEY_LAST_ERROR, "quarantined:${remote.bundleId}").apply()
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = false,
                    readyToSwap = false,
                    bundleId = currentStatus.bundleId,
                )
            }

            val activeSnap = activeSnapshot(appCtx)
            if (activeSnap != null && activeSnap.bundleId == remote.bundleId) {
                synchronized(lock) { clearPendingStagingLocked(appCtx) }
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = false,
                    readyToSwap = false,
                    bundleId = remote.bundleId,
                )
            }

            if (pendingBundleId(appCtx) == remote.bundleId) {
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = true,
                    readyToSwap = true,
                    bundleId = remote.bundleId,
                )
            }

            val stagedBundleDir = File(stagingDir(appCtx), remote.bundleId)
            synchronized(lock) {
                val keepStaging = buildSet {
                    add(remote.bundleId)
                    pendingBundleId(appCtx)?.let { add(it) }
                }
                pruneUnusedDirs(stagingDir(appCtx), keepNames = keepStaging)
            }
            if (!stagedBundleDir.isDirectory && !stagedBundleDir.mkdirs()) {
                return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = false,
                    readyToSwap = false,
                    bundleId = currentStatus.bundleId,
                )
            }

            val activeHotDir = if (activeSnap?.isHotPack == true) activeSnap.bundleDir else null
            val orderedOrigins = listOf(preferredOrigin) + origins.filter { it != preferredOrigin }

            val plan = PackManifestRules.planIncrementalFiles(remote) { rel, entry ->
                val destFile = resolveContainedFile(stagedBundleDir, rel) ?: return@planIncrementalFiles false
                verifyDiskFile(destFile, entry)
            }

            for (rel in plan.downloadPaths) {
                val entry = remote.files[rel] ?: continue
                val destFile = resolveContainedFile(stagedBundleDir, rel) ?: return CheckResult(
                    checked = true,
                    reachable = true,
                    updated = false,
                    readyToSwap = false,
                    bundleId = currentStatus.bundleId,
                )

                val activeCandidate = activeHotDir?.let { resolveContainedFile(it, rel) }
                if (activeCandidate != null && verifyDiskFile(activeCandidate, entry)) {
                    val copied = runCatching {
                        copyAtomically(activeCandidate, destFile)
                        verifyDiskFile(destFile, entry)
                    }.getOrDefault(false)
                    if (copied) continue
                }

                val builtinBytes = runCatching {
                    appCtx.assets.open("$BUILTIN_ASSET_DIR/$rel").use { it.readBytes() }
                }.getOrNull()
                if (builtinBytes != null &&
                    builtinBytes.size.toLong() == entry.size &&
                    sha256Hex(builtinBytes) == entry.sha256
                ) {
                    val copied = runCatching {
                        writeBytesAtomically(builtinBytes, destFile)
                        true
                    }.getOrDefault(false)
                    if (copied) continue
                }

                var downloaded = false
                for (origin in orderedOrigins) {
                    val fileUrl = buildRemoteFileUrl(origin, rel)
                    if (runCatching { downloadAndVerify(fileUrl, destFile, entry) }.getOrDefault(false)) {
                        downloaded = true
                        break
                    }
                }
                if (!downloaded) {
                    Log.e(TAG, "Failed to download/verify: $rel")
                    sp.edit().putString(KEY_LAST_ERROR, "file_failed:$rel").apply()
                    return CheckResult(
                        checked = true,
                        reachable = true,
                        updated = false,
                        readyToSwap = false,
                        bundleId = currentStatus.bundleId,
                    )
                }
            }

            val stagedManifestFile = File(stagedBundleDir, MANIFEST_NAME)
            val pendingObj = JSONObject().apply {
                put("bundleId", remote.bundleId)
                put("stagedAt", System.currentTimeMillis())
            }
            val finalized = runCatching {
                writeBytesAtomically(manifestBody.toByteArray(Charsets.UTF_8), stagedManifestFile)
                writeBytesAtomically(pendingObj.toString().toByteArray(Charsets.UTF_8), pendingJsonFile(appCtx))
                true
            }.getOrDefault(false)

            if (preferredOrigin != origins.firstOrNull()) {
                EndpointsStore.refreshAsync(appCtx, force = true)
            }

            Log.i(TAG, "Staged readyToSwap=$finalized bundleId=${remote.bundleId}")
            return CheckResult(
                checked = true,
                reachable = true,
                updated = finalized,
                readyToSwap = finalized,
                bundleId = if (finalized) remote.bundleId else currentStatus.bundleId,
            )
        } finally {
            synchronized(lock) {
                checking = false
            }
        }
    }

    private fun activeSnapshot(context: Context): PackSnapshot? {
        val appCtx = context.applicationContext
        ensureBuiltinFreshness(appCtx)
        cachedSnapshot?.let { return it }

        synchronized(lock) {
            cachedSnapshot?.let { return it }
            val activeFile = activeJsonFile(appCtx)
            if (activeFile.isFile) {
                val active = runCatching {
                    PackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
                }.getOrNull()

                if (active != null && !isBadBundleId(appCtx, active.bundleId)) {
                    val bundleDir = File(bundlesDir(appCtx), active.bundleId)
                    val manifestFile = File(bundleDir, MANIFEST_NAME)
                    val manifest = runCatching {
                        PackManifestRules.parseManifestJson(manifestFile.readText(Charsets.UTF_8))
                    }.getOrNull()
                    if (manifest != null &&
                        manifest.bundleId == active.bundleId &&
                        PackManifestRules.isCompatibleProtocol(manifest)
                    ) {
                        val entryFile = resolveContainedFile(bundleDir, manifest.entry)
                        if (entryFile != null && entryFile.isFile) {
                            val snap = PackSnapshot(
                                bundleId = manifest.bundleId,
                                entry = manifest.entry,
                                isHotPack = true,
                                bundleDir = bundleDir,
                                activeRecord = active,
                            )
                            cachedSnapshot = snap
                            return snap
                        }
                    }
                }
                activeFile.delete()
            }

            val builtin = loadBuiltinManifest(appCtx)
            val snap = if (builtin != null) {
                PackSnapshot(
                    bundleId = builtin.bundleId,
                    entry = builtin.entry,
                    isHotPack = false,
                    bundleDir = null,
                    activeRecord = null,
                )
            } else {
                PackSnapshot(
                    bundleId = "builtin",
                    entry = DEFAULT_ENTRY,
                    isHotPack = false,
                    bundleDir = null,
                    activeRecord = null,
                )
            }
            cachedSnapshot = snap
            return snap
        }
    }

    private fun pendingBundleId(context: Context): String? {
        val pendingFile = pendingJsonFile(context.applicationContext)
        if (!pendingFile.isFile) return null
        val bundleId = runCatching {
            JSONObject(pendingFile.readText(Charsets.UTF_8)).optString("bundleId", "").trim()
        }.getOrNull() ?: return null
        if (!PackManifestRules.isValidId(bundleId)) return null
        val manifestFile = File(File(stagingDir(context.applicationContext), bundleId), MANIFEST_NAME)
        return if (manifestFile.isFile) bundleId else null
    }

    private fun currentBuiltinId(context: Context): String {
        val appCtx = context.applicationContext
        val (versionCode, lastUpdate) = runCatching {
            val info = appCtx.packageManager.getPackageInfo(appCtx.packageName, 0)
            val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                info.versionCode.toLong()
            }
            code to info.lastUpdateTime
        }.getOrDefault(0L to 0L)
        val builtinBundleId = loadBuiltinManifest(appCtx)?.bundleId ?: "none"
        return "$versionCode:$lastUpdate:$builtinBundleId"
    }

    private fun clearPendingStagingLocked(context: Context) {
        val pending = pendingJsonFile(context)
        if (pending.exists()) pending.delete()
        val staging = stagingDir(context)
        pruneUnusedDirs(staging, keepNames = emptySet())
    }

    private fun ensureBuiltinFreshness(context: Context) {
        val appCtx = context.applicationContext
        synchronized(lock) {
            val currentBuiltin = currentBuiltinId(appCtx)
            val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val prevBuiltin = sp.getString(KEY_LAST_BUILTIN_ID, null)
            val builtinChanged = prevBuiltin != currentBuiltin
            val activeFile = activeJsonFile(appCtx)
            val activeMismatch = if (activeFile.isFile) {
                val active = runCatching {
                    PackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
                }.getOrNull()
                active == null || PackManifestRules.shouldPurgeSandboxForNewBuiltin(active, currentBuiltin)
            } else {
                false
            }
            if ((prevBuiltin != null && builtinChanged) || activeMismatch) {
                deleteRecursively(rootDir(appCtx))
                cachedSnapshot = null
            }
            if (builtinChanged) {
                sp.edit().putString(KEY_LAST_BUILTIN_ID, currentBuiltin).remove(KEY_BAD_BUNDLES).apply()
            }
        }
    }

    private fun loadBuiltinManifest(context: Context): PackManifestRules.PackManifest? {
        val raw = runCatching {
            context.assets.open("$BUILTIN_ASSET_DIR/$MANIFEST_NAME").bufferedReader().use { it.readText() }
        }.getOrNull() ?: return null
        return PackManifestRules.parseManifestJson(raw)
    }

    private fun resolveContainedFile(root: File, relPath: String): File? {
        val rootCanon = root.canonicalFile
        val target = File(rootCanon, relPath).canonicalFile
        val prefix = rootCanon.path + File.separator
        return if (target.path.startsWith(prefix)) target else null
    }

    private fun buildRemoteFileUrl(origin: String, relPath: String): String {
        val encoded = relPath.split('/').joinToString("/") { Uri.encode(it) }
        return "$origin/$encoded"
    }

    private fun fetchText(urlString: String): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 15_000
                useCaches = false
                setRequestProperty("Cache-Control", "no-cache")
            }
            if (conn.responseCode !in 200..299) return null
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } catch (_: Throwable) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun downloadAndVerify(
        urlString: String,
        destFile: File,
        entry: PackManifestRules.ManifestEntry,
    ): Boolean {
        var conn: HttpURLConnection? = null
        val parent = destFile.parentFile ?: return false
        if (!parent.isDirectory && !parent.mkdirs()) return false
        val tmpFile = File(parent, "${destFile.name}.tmp-${System.nanoTime()}")

        try {
            conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 30_000
                useCaches = false
                setRequestProperty("X-PackStore", "1")
                setRequestProperty("Cache-Control", "no-cache")
            }
            if (conn.responseCode !in 200..299) {
                Log.e(TAG, "HTTP ${conn.responseCode} for $urlString")
                return false
            }

            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            val buf = ByteArray(16 * 1024)
            conn.inputStream.use { input ->
                FileOutputStream(tmpFile).use { output ->
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        digest.update(buf, 0, n)
                        output.write(buf, 0, n)
                        total += n
                    }
                }
            }
            val sha = digest.digest().joinToString("") { "%02x".format(it) }
            if (total != entry.size || sha != entry.sha256) {
                Log.e(TAG, "Mismatch for $urlString: got size=$total sha=$sha, expected size=${entry.size} sha=${entry.sha256}")
                tmpFile.delete()
                return false
            }
            moveOrReplace(tmpFile, destFile)
            return true
        } catch (t: Throwable) {
            Log.e(TAG, "Exception downloading $urlString: ${t.javaClass.simpleName}: ${t.message}")
            tmpFile.delete()
            return false
        } finally {
            conn?.disconnect()
        }
    }

    private fun verifyDiskFile(file: File, entry: PackManifestRules.ManifestEntry): Boolean {
        if (!file.isFile || file.length() != entry.size) return false
        return runCatching {
            val digest = MessageDigest.getInstance("SHA-256")
            val buf = ByteArray(16 * 1024)
            FileInputStream(file).use { input ->
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            val sha = digest.digest().joinToString("") { "%02x".format(it) }
            sha == entry.sha256
        }.getOrDefault(false)
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { "%02x".format(it) }
    }

    private fun copyAtomically(src: File, dest: File) {
        val parent = dest.parentFile ?: return
        if (!parent.isDirectory) parent.mkdirs()
        val tmp = File(parent, "${dest.name}.tmp-${System.nanoTime()}")
        try {
            FileInputStream(src).use { input ->
                FileOutputStream(tmp).use { output ->
                    input.copyTo(output)
                }
            }
            moveOrReplace(tmp, dest)
        } finally {
            if (tmp.exists()) tmp.delete()
        }
    }

    private fun writeBytesAtomically(bytes: ByteArray, dest: File) {
        val parent = dest.parentFile ?: return
        if (!parent.isDirectory) parent.mkdirs()
        val tmp = File(parent, "${dest.name}.tmp-${System.nanoTime()}")
        try {
            FileOutputStream(tmp).use { it.write(bytes) }
            moveOrReplace(tmp, dest)
        } finally {
            if (tmp.exists()) tmp.delete()
        }
    }

    private fun moveOrReplace(src: File, dest: File) {
        runCatching {
            Files.move(src.toPath(), dest.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)
        }.onFailure {
            Files.move(src.toPath(), dest.toPath(), StandardCopyOption.REPLACE_EXISTING)
        }
    }

    private fun copyDirectoryRecursively(srcDir: File, destDir: File) {
        if (!destDir.isDirectory) destDir.mkdirs()
        val children = srcDir.listFiles() ?: return
        for (child in children) {
            val destChild = File(destDir, child.name)
            if (child.isDirectory) {
                copyDirectoryRecursively(child, destChild)
            } else {
                copyAtomically(child, destChild)
            }
        }
    }

    private fun pruneUnusedDirs(parentDir: File, keepNames: Set<String>) {
        val children = parentDir.listFiles() ?: return
        for (child in children) {
            if (child.isDirectory && child.name !in keepNames) {
                deleteRecursively(child)
            }
        }
    }

    private fun deleteRecursively(target: File) {
        if (!target.exists()) return
        if (target.isDirectory) {
            target.listFiles()?.forEach { deleteRecursively(it) }
        }
        target.delete()
    }
}
