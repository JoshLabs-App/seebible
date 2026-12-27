package me.askbible.seebible

import android.content.Context
import android.net.Uri
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * 防封动态线路探测与管理：
 * - 内置不可删兜底源 `https://kd.askbible.me`；
 * - 后台每 10 分钟静默探测 `/healthz.txt` 并拉取 `/endpoints.json` 缓存可用候选域；
 * - 为 PackStore、DlcStore、WebView 回源提供多源顺序容灾。
 */
object EndpointsStore {
    private const val TAG = "SeeBibleEndpoints"
    private const val PREFS_NAME = "seebible_endpoints_v1"
    private const val KEY_ACTIVE_ORIGIN = "active_origin"
    private const val KEY_REMOTE_ORIGINS = "remote_origins"
    private const val KEY_LAST_REFRESH_MS = "last_refresh_ms"
    private const val REFRESH_INTERVAL_MS = 10L * 60L * 1000L

    val BUILTIN_ORIGINS = listOf(
        "https://kd.askbible.me",
        "https://kandao-web.josh-zeng.workers.dev",
    )

    @Volatile
    private var refreshing = false
    @Volatile
    private var cachedHosts: Set<String>? = null
    private val lock = Any()

    fun activeOrigin(context: Context): String {
        val sp = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cached = normalizeOrigin(sp.getString(KEY_ACTIVE_ORIGIN, null))
        return cached ?: BUILTIN_ORIGINS.first()
    }

    fun candidateOrigins(context: Context): List<String> {
        val sp = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val rawList = sp.getString(KEY_REMOTE_ORIGINS, null)
        val remote = parseOriginsArray(rawList)
        val chosen = normalizeOrigin(sp.getString(KEY_ACTIVE_ORIGIN, null))
        val out = LinkedHashSet<String>()
        if (chosen != null) out.add(chosen)
        out.addAll(remote)
        out.addAll(BUILTIN_ORIGINS)
        return out.toList()
    }

    /** 探测顺序：主域内置源与远端配置优先，避免切备源后永久粘滞无法回切主域。 */
    fun probeOrderOrigins(context: Context): List<String> {
        val sp = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val rawList = sp.getString(KEY_REMOTE_ORIGINS, null)
        val remote = parseOriginsArray(rawList)
        val out = LinkedHashSet<String>()
        out.addAll(remote)
        out.addAll(BUILTIN_ORIGINS)
        return out.toList()
    }

    fun candidateHosts(context: Context): Set<String> {
        cachedHosts?.let { return it }
        val built = candidateOrigins(context).mapNotNull { origin ->
            runCatching { Uri.parse(origin).host?.lowercase() }.getOrNull()
        }.toSet()
        cachedHosts = built
        return built
    }

    /** 运行态某源失败时，立即切换至下一个候选源并触发后台复核，避免并发请求重复超时。 */
    fun reportOriginFailure(
        context: Context,
        failedOrigin: String,
        onOriginChanged: ((String) -> Unit)? = null,
    ) {
        val normFailed = normalizeOrigin(failedOrigin) ?: return
        val appCtx = context.applicationContext
        val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val current = normalizeOrigin(sp.getString(KEY_ACTIVE_ORIGIN, null)) ?: BUILTIN_ORIGINS.first()
        if (current != normFailed) return

        val remote = parseOriginsArray(sp.getString(KEY_REMOTE_ORIGINS, null))
        val all = (remote + BUILTIN_ORIGINS).distinct()
        val nextOrigin = all.firstOrNull { it != normFailed } ?: return
        sp.edit().putString(KEY_ACTIVE_ORIGIN, nextOrigin).apply()
        cachedHosts = null
        onOriginChanged?.invoke(nextOrigin)
        refreshAsync(appCtx, force = true, onOriginChanged = onOriginChanged)
    }

    fun refreshAsync(
        context: Context,
        force: Boolean = false,
        onOriginChanged: ((String) -> Unit)? = null,
    ) {
        val appCtx = context.applicationContext
        val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (!force && now - sp.getLong(KEY_LAST_REFRESH_MS, 0L) < REFRESH_INTERVAL_MS) {
            return
        }
        synchronized(lock) {
            if (refreshing) return
            refreshing = true
        }
        thread(name = "seebible-endpoints-probe", isDaemon = true) {
            try {
                refreshSync(appCtx, onOriginChanged)
            } catch (t: Throwable) {
                Log.w(TAG, "Endpoint refresh failed: ${t.message}")
            } finally {
                synchronized(lock) { refreshing = false }
            }
        }
    }

    private fun refreshSync(appCtx: Context, onOriginChanged: ((String) -> Unit)? = null) {
        val sp = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val prevOrigin = normalizeOrigin(sp.getString(KEY_ACTIVE_ORIGIN, null)) ?: BUILTIN_ORIGINS.first()
        val candidates = probeOrderOrigins(appCtx)
        var pickedOrigin: String? = null
        for (origin in candidates) {
            if (probeHealthz("$origin/healthz.txt")) {
                pickedOrigin = origin
                break
            }
        }
        val liveOrigin = pickedOrigin ?: return
        sp.edit()
            .putLong(KEY_LAST_REFRESH_MS, System.currentTimeMillis())
            .putString(KEY_ACTIVE_ORIGIN, liveOrigin)
            .apply()
        cachedHosts = null
        if (liveOrigin != prevOrigin) {
            onOriginChanged?.invoke(liveOrigin)
        }

        val jsonText = fetchText("$liveOrigin/endpoints.json") ?: return
        val remoteOrigins = runCatching {
            val arr = JSONObject(jsonText).optJSONArray("origins") ?: return@runCatching emptyList()
            (0 until arr.length()).mapNotNull { i -> normalizeOrigin(arr.optString(i, "")) }
        }.getOrDefault(emptyList())

        if (remoteOrigins.isNotEmpty()) {
            val serialized = JSONArray(remoteOrigins).toString()
            sp.edit().putString(KEY_REMOTE_ORIGINS, serialized).apply()
            cachedHosts = null
        }
    }

    private fun parseOriginsArray(raw: String?): List<String> {
        if (raw.isNullOrBlank()) return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i -> normalizeOrigin(arr.optString(i, "")) }
        }.getOrDefault(emptyList())
    }

    private fun normalizeOrigin(raw: String?): String? {
        val trimmed = raw?.trim()?.trimEnd('/') ?: return null
        if (!trimmed.startsWith("https://", ignoreCase = true)) return null
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return null
        if (!uri.scheme.equals("https", ignoreCase = true)) return null
        if (!uri.userInfo.isNullOrEmpty()) return null
        val host = uri.host?.lowercase()?.takeIf { it.isNotBlank() } ?: return null
        if (!uri.path.isNullOrEmpty() || !uri.query.isNullOrEmpty() || !uri.fragment.isNullOrEmpty()) return null
        val portStr = if (uri.port > 0) ":${uri.port}" else ""
        return "https://$host$portStr"
    }

    private fun probeHealthz(urlStr: String): Boolean {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5_000
                readTimeout = 5_000
                useCaches = false
                setRequestProperty("Cache-Control", "no-cache")
            }
            if (conn.responseCode !in 200..299) return false
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.trim()
            body == "ok"
        } catch (_: Throwable) {
            false
        } finally {
            conn?.disconnect()
        }
    }

    private fun fetchText(urlStr: String): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 6_000
                readTimeout = 6_000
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
}
