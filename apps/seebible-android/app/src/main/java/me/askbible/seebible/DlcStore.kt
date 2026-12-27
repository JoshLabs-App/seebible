package me.askbible.seebible

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 扩展资源整本离线（D-334）：Wi-Fi 下后台静默按 `dlc-manifest.json` 下载全部人物、建筑、地形、数据，
 * 只下缺的和改过的（size + sha256 比对），服务器上删掉的本地也删。
 * WebView 请求 kd.askbible.me 上这些文件时，由 MainActivity 直接从本机返回，没网也能看。
 * 用流量时不下载，照旧按需回源。
 */
object DlcStore {
    private const val TAG = "SeeBibleDlc"
    const val ORIGIN_HOST = "kd.askbible.me"
    private const val ORIGIN = "https://$ORIGIN_HOST"
    private const val MIN_FREE_BYTES = 500L * 1024L * 1024L

    private val running = AtomicBoolean(false)
    @Volatile private var index: Map<String, String> = emptyMap()
    @Volatile private var lowStoragePaused = false
    @Volatile private var totalRemoteCount = 0

    private fun root(ctx: Context) = File(ctx.applicationContext.filesDir, "dlc")
    private fun filesDir(ctx: Context) = File(root(ctx), "files")
    private fun indexFile(ctx: Context) = File(root(ctx), "index.json")

    fun init(ctx: Context) {
        index = runCatching {
            val obj = JSONObject(indexFile(ctx).readText(Charsets.UTF_8))
            val m = HashMap<String, String>()
            obj.keys().forEach { k -> m[k] = obj.getString(k) }
            m
        }.getOrDefault(emptyMap())
    }

    /** 本机已有就返回文件流；没有返回 null，交给网络 */
    fun open(ctx: Context, rawPath: String): Pair<InputStream, String>? {
        val (f, mime) = openDiskFile(ctx, rawPath) ?: return null
        return runCatching { FileInputStream(f) as InputStream to mime }.getOrNull()
    }

    /** 本机已有就返回 File 与 MIME（用于支持 Range / 206 Partial Content）。 */
    fun openDiskFile(ctx: Context, rawPath: String): Pair<File, String>? {
        val rel = rawPath.trimStart('/')
        if (rel.isEmpty() || rel.contains("..") || !index.containsKey(rel)) return null
        val f = File(filesDir(ctx), rel)
        if (!f.isFile) return null
        return f to PackStore.inferMimeType(rel)
    }

    fun getStatusJson(ctx: Context): String {
        val app = ctx.applicationContext
        return JSONObject().apply {
            put("cachedCount", index.size)
            put("totalCount", totalRemoteCount)
            put("syncing", running.get())
            put("lowStoragePaused", lowStoragePaused)
            put("unmetered", onUnmetered(app))
        }.toString()
    }

    fun clearCache(ctx: Context) {
        val app = ctx.applicationContext
        index = emptyMap()
        lowStoragePaused = false
        runCatching { filesDir(app).deleteRecursively() }
        runCatching { indexFile(app).delete() }
    }

    private fun hasEnoughDiskSpace(ctx: Context): Boolean {
        val dir = filesDir(ctx).apply { if (!exists()) parentFile?.mkdirs() }
        val probe = if (dir.exists()) dir else ctx.applicationContext.filesDir
        return probe.usableSpace >= MIN_FREE_BYTES
    }

    private fun buildRemoteFileUrl(origin: String, relPath: String): String {
        val encoded = relPath.split('/').joinToString("/") { Uri.encode(it) }
        return "$origin/$encoded"
    }

    private fun onUnmetered(ctx: Context): Boolean {
        val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    /** 启动后调用：任何网络都先核对清单（作废过期文件）；只有 Wi-Fi / 不计流量网络才下载。同一时间只跑一个 */
    fun syncInBackground(ctx: Context) {
        val app = ctx.applicationContext
        if (!running.compareAndSet(false, true)) return
        Thread {
            try {
                sync(app)
            } catch (t: Throwable) {
                Log.w(TAG, "sync failed: ${t.message}")
            } finally {
                running.set(false)
            }
        }.apply { priority = Thread.MIN_PRIORITY; isDaemon = true }.start()
    }

    private fun sync(ctx: Context) {
        val origins = EndpointsStore.candidateOrigins(ctx)
        var fetchedBody: String? = null
        var preferredOrigin = origins.firstOrNull() ?: ORIGIN
        for (origin in origins) {
            val candidateBody = fetchText("$origin/dlc-manifest.json")
            if (!candidateBody.isNullOrBlank()) {
                fetchedBody = candidateBody
                preferredOrigin = origin
                break
            }
        }
        val body = fetchedBody ?: return
        val files = JSONObject(body).optJSONArray("files") ?: return
        val remote = LinkedHashMap<String, Pair<String, Long>>()
        for (i in 0 until files.length()) {
            val it = files.optJSONObject(i) ?: continue
            val p = it.optString("path").trimStart('/')
            val sha = it.optString("sha256").lowercase()
            if (p.isEmpty() || p.contains("..") || sha.length != 64) continue
            remote[p] = sha to it.optLong("size", -1L)
        }
        totalRemoteCount = remote.size
        val next = HashMap(index)
        // 服务器已删的文件，本地一起删
        for (p in index.keys - remote.keys) {
            File(filesDir(ctx), p).delete()
            next.remove(p)
        }
        // 服务器已改过的文件：本地旧版立刻停用，防止旧数据配新代码
        for ((p, sha) in index) {
            val r = remote[p] ?: continue
            if (r.first != sha) next.remove(p)
        }
        saveIndex(ctx, next)
        if (!onUnmetered(ctx)) return
        if (!hasEnoughDiskSpace(ctx)) {
            lowStoragePaused = true
            Log.w(TAG, "Low storage (<500MB), pausing DLC sync")
            return
        }
        lowStoragePaused = false
        val orderedOrigins = listOf(preferredOrigin) + origins.filter { it != preferredOrigin }
        var done = 0
        var bytes = 0L
        for ((p, v) in remote) {
            if (next[p] == v.first) continue
            if (!onUnmetered(ctx)) {
                Log.i(TAG, "left Wi-Fi, pausing after $done files")
                break
            }
            if (done % 20 == 0 && !hasEnoughDiskSpace(ctx)) {
                lowStoragePaused = true
                Log.w(TAG, "Low storage (<500MB), pausing DLC sync after $done files")
                break
            }
            var ok = false
            for (origin in orderedOrigins) {
                if (download(buildRemoteFileUrl(origin, p), File(filesDir(ctx), p), v.first)) {
                    ok = true
                    break
                }
            }
            if (ok) {
                next[p] = v.first
                bytes += maxOf(0L, v.second)
                done++
                if (done % 50 == 0) saveIndex(ctx, next)
            }
        }
        saveIndex(ctx, next)
        Log.i(TAG, "sync done: +$done files, ${bytes / 1024} KB, total ${next.size}/${remote.size}")
    }

    private fun saveIndex(ctx: Context, m: Map<String, String>) {
        val obj = JSONObject()
        m.forEach { (k, v) -> obj.put(k, v) }
        val f = indexFile(ctx)
        f.parentFile?.mkdirs()
        val tmp = File(f.parentFile, "index.json.tmp")
        tmp.writeText(obj.toString(), Charsets.UTF_8)
        tmp.renameTo(f)
        index = HashMap(m)
    }

    private fun fetchText(url: String): String? {
        var c: HttpURLConnection? = null
        return try {
            c = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000; readTimeout = 30_000; useCaches = false
            }
            if (c.responseCode !in 200..299) null else c.inputStream.bufferedReader().use { it.readText() }
        } catch (_: Throwable) {
            null
        } finally {
            c?.disconnect()
        }
    }

    private fun download(url: String, dest: File, sha: String): Boolean {
        var c: HttpURLConnection? = null
        dest.parentFile?.mkdirs()
        val tmp = File(dest.parentFile, "${dest.name}.tmp")
        return try {
            c = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000; readTimeout = 60_000; useCaches = false
            }
            if (c.responseCode !in 200..299) return false
            val md = MessageDigest.getInstance("SHA-256")
            c.inputStream.use { input ->
                tmp.outputStream().use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        md.update(buf, 0, n)
                        out.write(buf, 0, n)
                    }
                }
            }
            val got = md.digest().joinToString("") { "%02x".format(it) }
            if (got != sha) {
                tmp.delete()
                false
            } else {
                tmp.renameTo(dest)
            }
        } catch (_: Throwable) {
            tmp.delete()
            false
        } finally {
            c?.disconnect()
        }
    }
}
