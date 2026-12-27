package me.askbible.seebible

import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.net.URLDecoder
import java.util.Locale

/**
 * 纯 Kotlin（零 Android Framework 依赖）不死壳清单与安全深链规则引擎，支持 JVM 单元测试直测。
 */
object PackManifestRules {
    const val SUPPORTED_SHELL_PROTOCOL_VERSION = 1
    const val DEFAULT_ENTRY = "index.html"

    data class ManifestEntry(
        val path: String,
        val sha256: String,
        val size: Long,
    )

    data class PackManifest(
        val schemaVersion: Int,
        val shellProtocolVersion: Int,
        val hostProtocol: Int,
        val bundleId: String,
        val builtAt: String,
        val entry: String,
        val files: Map<String, ManifestEntry>,
    )

    data class ActivePackRecord(
        val bundleId: String,
        val installedOnBuiltinId: String,
        val activatedAt: Long,
        val previousBundleId: String? = null,
        val verified: Boolean = true,
        val channel: String = "stable",
    )

    data class PendingPackRecord(
        val bundleId: String,
        val stagedAt: Long,
    )

    data class IncrementalPlan(
        val reusablePaths: List<String>,
        val downloadPaths: List<String>,
    )

    fun parseManifestJson(raw: String): PackManifest? {
        return runCatching {
            val obj = JSONObject(raw)
            val schemaVersion = obj.optInt("schemaVersion", 1)
            val hostProtocol = obj.optInt("hostProtocol", 1)
            val shellProtocolVersion = if (obj.has("shellProtocolVersion")) {
                obj.optInt("shellProtocolVersion", hostProtocol)
            } else {
                hostProtocol
            }
            val bundleId = obj.optString("bundleId", "").trim()
            if (!isValidId(bundleId)) return null
            val builtAt = obj.optString("builtAt", "").trim()
            val entry = normalizeRelativePath(obj.optString("entry", DEFAULT_ENTRY), DEFAULT_ENTRY) ?: DEFAULT_ENTRY

            val filesMap = LinkedHashMap<String, ManifestEntry>()
            val filesAny = obj.opt("files")
            when (filesAny) {
                is JSONArray -> {
                    for (i in 0 until filesAny.length()) {
                        val item = filesAny.optJSONObject(i) ?: continue
                        val p = normalizeRelativePath(item.optString("path", ""), "") ?: continue
                        val sha = item.optString("sha256", "").trim().lowercase(Locale.US)
                        val size = item.optLong("size", -1L)
                        if (sha.length == 64 && size >= 0L) {
                            filesMap[p] = ManifestEntry(path = p, sha256 = sha, size = size)
                        }
                    }
                }
                is JSONObject -> {
                    val keys = filesAny.keys()
                    while (keys.hasNext()) {
                        val key = keys.next()
                        val item = filesAny.optJSONObject(key) ?: continue
                        val p = normalizeRelativePath(key, "") ?: continue
                        val sha = item.optString("sha256", "").trim().lowercase(Locale.US)
                        val size = item.optLong("size", -1L)
                        if (sha.length == 64 && size >= 0L) {
                            filesMap[p] = ManifestEntry(path = p, sha256 = sha, size = size)
                        }
                    }
                }
            }

            PackManifest(
                schemaVersion = schemaVersion,
                shellProtocolVersion = shellProtocolVersion,
                hostProtocol = hostProtocol,
                bundleId = bundleId,
                builtAt = builtAt,
                entry = entry,
                files = filesMap,
            )
        }.getOrNull()
    }

    fun isCompatibleProtocol(manifest: PackManifest): Boolean {
        return manifest.schemaVersion == 1 &&
            manifest.shellProtocolVersion in 1..SUPPORTED_SHELL_PROTOCOL_VERSION &&
            manifest.hostProtocol in 1..SUPPORTED_SHELL_PROTOCOL_VERSION &&
            manifest.files.isNotEmpty()
    }

    fun parseActiveJson(raw: String): ActivePackRecord? {
        return runCatching {
            val obj = JSONObject(raw)
            val bundleId = obj.optString("bundleId", "").trim()
            val installedOnBuiltinId = obj.optString("installedOnBuiltinId", "").trim()
            if (!isValidId(bundleId) || installedOnBuiltinId.isEmpty()) return null
            val activatedAt = obj.optLong("activatedAt", 0L)
            val prevRaw = obj.optString("previousBundleId", "").trim()
            val previousBundleId = if (prevRaw.isNotEmpty() && isValidId(prevRaw)) prevRaw else null
            val verified = if (obj.has("verified")) obj.optBoolean("verified", true) else true
            val channel = if (obj.optString("channel", "stable").trim().lowercase(Locale.US) == "preview") {
                "preview"
            } else {
                "stable"
            }
            ActivePackRecord(
                bundleId = bundleId,
                installedOnBuiltinId = installedOnBuiltinId,
                activatedAt = activatedAt,
                previousBundleId = previousBundleId,
                verified = verified,
                channel = channel,
            )
        }.getOrNull()
    }

    fun serializeActiveJson(record: ActivePackRecord): String {
        return JSONObject().apply {
            put("bundleId", record.bundleId)
            put("installedOnBuiltinId", record.installedOnBuiltinId)
            put("activatedAt", record.activatedAt)
            if (!record.previousBundleId.isNullOrBlank()) {
                put("previousBundleId", record.previousBundleId)
            }
            put("verified", record.verified)
            put("channel", record.channel)
        }.toString()
    }

    fun shouldPurgeSandboxForNewBuiltin(active: ActivePackRecord, currentBuiltinId: String): Boolean {
        return active.installedOnBuiltinId.isEmpty() || active.installedOnBuiltinId != currentBuiltinId
    }

    fun planIncrementalFiles(
        manifest: PackManifest,
        hasLocalMatch: (String, ManifestEntry) -> Boolean,
    ): IncrementalPlan {
        val reusable = ArrayList<String>()
        val download = ArrayList<String>()
        for ((rel, entry) in manifest.files) {
            if (hasLocalMatch(rel, entry)) {
                reusable.add(rel)
            } else {
                download.add(rel)
            }
        }
        return IncrementalPlan(reusablePaths = reusable, downloadPaths = download)
    }

    /**
     * 校验通用站内深链，防止开放重定向：
     * - 支持 `seebible://open?route=/web?book=gen`、`seebible://...`、`https://kd.askbible.me/...` 或纯 `/...`；
     * - 返回以单 `/` 开头且非 `//` 的安全站内路径。
     */
    fun sanitizeDeepLinkRoute(rawUrl: String): String? {
        val trimmed = rawUrl.trim()
        if (trimmed.isEmpty()) return null
        if (trimmed.startsWith("/")) {
            return sanitizeRelativeRoute(trimmed)
        }
        val uri = runCatching { URI(trimmed) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase(Locale.US) ?: return null
        return when (scheme) {
            "seebible" -> {
                val host = uri.host?.lowercase(Locale.US) ?: ""
                if (host == "open") {
                    val routeParam = extractQueryParam(uri.rawQuery, "route")
                    if (!routeParam.isNullOrBlank()) {
                        return sanitizeRelativeRoute(routeParam)
                    }
                }
                val path = uri.rawPath?.takeIf { it.isNotEmpty() } ?: "/"
                val query = uri.rawQuery?.takeIf { it.isNotEmpty() }?.let { "?$it" } ?: ""
                val fragment = uri.rawFragment?.takeIf { it.isNotEmpty() }?.let { "#$it" } ?: ""
                sanitizeRelativeRoute("$path$query$fragment")
            }
            "https", "http" -> {
                val path = uri.rawPath?.takeIf { it.isNotEmpty() } ?: "/"
                val query = uri.rawQuery?.takeIf { it.isNotEmpty() }?.let { "?$it" } ?: ""
                val fragment = uri.rawFragment?.takeIf { it.isNotEmpty() }?.let { "#$it" } ?: ""
                sanitizeRelativeRoute("$path$query$fragment")
            }
            else -> null
        }
    }

    private fun sanitizeRelativeRoute(candidate: String): String? {
        val clean = candidate.trim()
        if (!clean.startsWith("/") || clean.startsWith("//")) return null
        if (clean.contains('\r') || clean.contains('\n') || clean.contains('\\') || clean.contains('\u0000')) {
            return null
        }
        if (clean.lowercase(Locale.US).contains("javascript:")) return null
        val pathOnly = clean.substringBefore('?').substringBefore('#')
        if (pathOnly.split('/').any { it == ".." }) return null
        return clean
    }

    private fun extractQueryParam(rawQuery: String?, key: String): String? {
        if (rawQuery.isNullOrEmpty()) return null
        for (pair in rawQuery.split('&')) {
            val eq = pair.indexOf('=')
            val k = if (eq >= 0) pair.substring(0, eq) else pair
            if (URLDecoder.decode(k, "UTF-8") == key) {
                val v = if (eq >= 0) pair.substring(eq + 1) else ""
                return URLDecoder.decode(v, "UTF-8")
            }
        }
        return null
    }

    fun isValidId(id: String): Boolean {
        if (id.isEmpty() || id.length > 96) return false
        return id.all { it.isLetterOrDigit() || it == '-' || it == '_' || it == '.' } &&
            !id.contains("..")
    }

    fun normalizeRelativePath(raw: String, fallback: String): String? {
        val trimmed = raw.trim().substringBefore('?').substringBefore('#').trimStart('/')
        val candidate = if (trimmed.isEmpty()) fallback else trimmed
        if (candidate.isEmpty() || candidate.contains('\\') || candidate.contains('\u0000')) {
            return null
        }
        val parts = candidate.split('/')
        if (parts.any { it.isEmpty() || it == "." || it == ".." }) {
            return null
        }
        return parts.joinToString("/")
    }
}
