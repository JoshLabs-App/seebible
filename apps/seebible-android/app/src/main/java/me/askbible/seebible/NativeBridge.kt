package me.askbible.seebible

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.io.File
import java.lang.ref.WeakReference
import kotlin.concurrent.thread

/**
 * Web ↔ Android 原生桥接实现（与 `src/utils/nativeBridge.ts` 100% 对齐，挂载名 `window.SeeBibleNative`）。
 */
class NativeBridge(
    activity: AppCompatActivity,
    webView: WebView,
    private val audioSessionHelper: AudioSessionHelper,
) {
    private val appContext = activity.applicationContext
    private val activityRef = WeakReference(activity)
    @Volatile
    private var webViewRef = WeakReference(webView)
    private val mainHandler = Handler(Looper.getMainLooper())

    var onBootHealthy: (() -> Unit)? = null
    var onBootFailed: ((String) -> Unit)? = null
    var onCommitSwapRequested: (() -> Unit)? = null
    var onResetToBuiltinRequested: (() -> Unit)? = null
    var onPackChannelChanged: ((String) -> Unit)? = null
    var onRemoteOriginChanged: ((String) -> Unit)? = null

    fun attachWebView(nextWebView: WebView) {
        webViewRef = WeakReference(nextWebView)
    }

    @JavascriptInterface
    fun getPlatform(): String = "android"

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun haptic(kind: String) {
        val vibrator = resolveVibrator(appContext) ?: return
        if (!vibrator.hasVibrator()) return

        val hasAmp = vibrator.hasAmplitudeControl()
        val effect = when (kind.lowercase()) {
            "selection" -> VibrationEffect.createOneShot(
                8L,
                if (hasAmp) 80 else VibrationEffect.DEFAULT_AMPLITUDE,
            )
            "light" -> VibrationEffect.createOneShot(
                12L,
                if (hasAmp) 130 else VibrationEffect.DEFAULT_AMPLITUDE,
            )
            "medium" -> VibrationEffect.createOneShot(
                20L,
                if (hasAmp) 200 else VibrationEffect.DEFAULT_AMPLITUDE,
            )
            "success" -> if (hasAmp) {
                VibrationEffect.createWaveform(
                    longArrayOf(0L, 14L, 45L, 22L),
                    intArrayOf(0, 140, 0, 220),
                    -1,
                )
            } else {
                VibrationEffect.createWaveform(longArrayOf(0L, 14L, 45L, 22L), -1)
            }
            else -> VibrationEffect.createOneShot(10L, VibrationEffect.DEFAULT_AMPLITUDE)
        }
        runCatching { vibrator.vibrate(effect) }
    }

    @JavascriptInterface
    fun setStatusBarStyle(style: String, bgHex: String) {
        val useLightIcons = style.equals("light", ignoreCase = true)
        mainHandler.post {
            val activity = activityRef.get() ?: return@post
            val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
            controller.isAppearanceLightStatusBars = !useLightIcons
            controller.isAppearanceLightNavigationBars = !useLightIcons

            val trimmedHex = bgHex.trim()
            if (trimmedHex.startsWith("#") && (trimmedHex.length == 7 || trimmedHex.length == 9)) {
                runCatching {
                    val colorInt = Color.parseColor(trimmedHex)
                    webViewRef.get()?.setBackgroundColor(colorInt)
                }
            }
        }
    }

    @JavascriptInterface
    fun share(jsonPayload: String): Boolean {
        val payload = runCatching { JSONObject(jsonPayload) }.getOrNull() ?: return false
        val title = payload.optString("title", "").trim()
        val text = payload.optString("text", "").trim()
        val url = payload.optString("url", "").trim()
        val imageDataUrl = payload.optString("imageDataUrl", "").trim()
        val body = listOf(text, url).filter { it.isNotEmpty() }.joinToString("\n")
        val sharedImage = writeSharedImageUri(imageDataUrl)
        if (body.isEmpty() && title.isEmpty() && sharedImage == null) return false

        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            if (sharedImage != null) {
                type = sharedImage.second
                putExtra(Intent.EXTRA_STREAM, sharedImage.first)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } else {
                type = "text/plain"
            }
            if (title.isNotEmpty()) putExtra(Intent.EXTRA_SUBJECT, title)
            if (body.isNotEmpty() || title.isNotEmpty()) {
                putExtra(Intent.EXTRA_TEXT, body.ifEmpty { title })
            }
        }
        val chooser = Intent.createChooser(sendIntent, title.ifEmpty { "分享" })

        val activity = activityRef.get()
        return runCatching {
            if (activity != null && !activity.isFinishing) {
                activity.startActivity(chooser)
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                appContext.startActivity(chooser)
            }
            true
        }.getOrDefault(false)
    }

    private fun writeSharedImageUri(imageDataUrl: String): Pair<Uri, String>? {
        if (!imageDataUrl.startsWith("data:image/", ignoreCase = true)) return null
        val commaIdx = imageDataUrl.indexOf(',')
        if (commaIdx <= 0) return null
        val header = imageDataUrl.substring(0, commaIdx).lowercase()
        if (!header.contains(";base64")) return null
        val mimeSubtype = header.removePrefix("data:image/").substringBefore(';')
        val (mime, ext) = when (mimeSubtype) {
            "png" -> "image/png" to "png"
            "jpeg", "jpg" -> "image/jpeg" to "jpg"
            "webp" -> "image/webp" to "webp"
            else -> return null
        }
        val base64Body = imageDataUrl.substring(commaIdx + 1)
        val bytes = runCatching { Base64.decode(base64Body, Base64.DEFAULT) }.getOrNull() ?: return null
        if (bytes.isEmpty() || bytes.size > 12 * 1024 * 1024) return null

        val dir = File(appContext.cacheDir, "shared").apply { mkdirs() }
        dir.listFiles()
            ?.sortedByDescending { it.lastModified() }
            ?.drop(5)
            ?.forEach { it.delete() }
        val file = File(dir, "share-${System.currentTimeMillis()}.$ext")
        return runCatching {
            file.writeBytes(bytes)
            val uri = FileProvider.getUriForFile(appContext, "${appContext.packageName}.fileprovider", file)
            uri to mime
        }.getOrNull()
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        val trimmed = url.trim()
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return
        val scheme = uri.scheme?.lowercase() ?: return
        if (scheme !in setOf("http", "https", "askbible", "tingdao", "chadao", "shige", "tovcore", "mailto", "market")) return

        mainHandler.post {
            val viewIntent = Intent(Intent.ACTION_VIEW, uri)
            val activity = activityRef.get()
            runCatching {
                if (activity != null && !activity.isFinishing) {
                    activity.startActivity(viewIntent)
                } else {
                    viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    appContext.startActivity(viewIntent)
                }
            }
        }
    }

    @JavascriptInterface
    fun syncAudioPlayback(jsonPayload: String) {
        val payload = runCatching { JSONObject(jsonPayload) }.getOrNull() ?: return
        val playing = payload.optBoolean("playing", false)
        val title = payload.optString("title", "")
        val subtitle = payload.optString("subtitle", "")
        val positionSec = payload.optDouble("positionSec", 0.0)
        val durationSec = payload.optDouble("durationSec", 0.0)

        mainHandler.post {
            audioSessionHelper.syncPlayback(
                playing = playing,
                title = title,
                subtitle = subtitle,
                positionSec = positionSec,
                durationSec = durationSec,
            )
        }
    }

    @JavascriptInterface
    fun getPackStatusJson(): String {
        val status = PackStore.getStatus(appContext)
        return JSONObject().apply {
            put("platform", "android")
            put("appVersion", BuildConfig.VERSION_NAME)
            put("bundleId", status.bundleId)
            put("isHotPack", status.isHotPack)
            put("readyToSwap", status.readyToSwap)
            put("verified", status.verified)
            put("channel", status.channel)
            put("shellProtocolVersion", status.shellProtocolVersion)
            put("quarantinedCount", status.quarantinedCount)
            put("previousBundleId", status.previousBundleId ?: JSONObject.NULL)
            put("lastError", status.lastError ?: JSONObject.NULL)
            put("remoteOrigin", EndpointsStore.activeOrigin(appContext))
        }.toString()
    }

    @JavascriptInterface
    fun checkPackUpdateAsync() {
        PackStore.checkUpdateAsync(appContext, force = true) { res ->
            val resultPayload = JSONObject().apply {
                put("checked", res.checked)
                put("reachable", res.reachable)
                put("updated", res.updated)
                put("readyToSwap", res.readyToSwap)
                put("bundleId", res.bundleId)
            }
            dispatchNativeEvent("packCheckResult", resultPayload)

            if (res.readyToSwap) {
                dispatchNativeEvent(
                    "packReadyToSwap",
                    JSONObject().apply { put("bundleId", res.bundleId) },
                )
            }
        }
    }

    @JavascriptInterface
    fun commitPendingSwap() {
        mainHandler.post {
            val cb = onCommitSwapRequested
            if (cb != null) {
                cb.invoke()
            } else if (PackStore.commitPendingSwap(appContext)) {
                webViewRef.get()?.reload()
            }
        }
    }

    @JavascriptInterface
    fun reportBootHealthy(detailJson: String) {
        mainHandler.post {
            PackStore.markCurrentBundleHealthy(appContext)
            onBootHealthy?.invoke()
        }
    }

    @JavascriptInterface
    fun reportBootFailed(reason: String) {
        val cleanReason = reason.trim().ifEmpty { "kernel_boot_failed" }
        mainHandler.post {
            onBootFailed?.invoke(cleanReason)
        }
    }

    @JavascriptInterface
    fun setPackChannel(channel: String): String {
        val next = PackStore.setChannel(appContext, channel)
        mainHandler.post {
            onPackChannelChanged?.invoke(next)
        }
        return next
    }

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
        mainHandler.post {
            val win = activityRef.get()?.window ?: return@post
            if (enabled) {
                win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                win.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }
    }

    @JavascriptInterface
    fun getDlcStatusJson(): String = DlcStore.getStatusJson(appContext)

    @JavascriptInterface
    fun clearDlcCache() {
        thread(name = "seebible-dlc-clear", isDaemon = true) {
            DlcStore.clearCache(appContext)
        }
    }

    @JavascriptInterface
    fun resetPackToBuiltin() {
        mainHandler.post {
            val cb = onResetToBuiltinRequested
            if (cb != null) {
                cb.invoke()
            } else if (PackStore.resetToBuiltin(appContext)) {
                webViewRef.get()?.reload()
            }
        }
    }

    @JavascriptInterface
    fun getRemoteOrigin(): String = EndpointsStore.activeOrigin(appContext)

    @JavascriptInterface
    fun refreshEndpointsAsync() {
        EndpointsStore.refreshAsync(appContext, force = true) { nextOrigin ->
            mainHandler.post {
                onRemoteOriginChanged?.invoke(nextOrigin)
            }
        }
    }

    fun dispatchNativeEvent(type: String, payload: JSONObject? = null) {
        val eventObj = JSONObject().apply {
            put("type", type)
            if (payload != null) put("payload", payload)
        }
        val script = "try{window.__seebibleDispatchNativeEvent&&window.__seebibleDispatchNativeEvent($eventObj);}catch(e){}"
        mainHandler.post {
            webViewRef.get()?.evaluateJavascript(script, null)
        }
    }

    private fun resolveVibrator(context: Context): Vibrator? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }
}
