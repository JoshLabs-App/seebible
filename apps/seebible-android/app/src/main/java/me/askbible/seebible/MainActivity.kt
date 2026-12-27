package me.askbible.seebible

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FilterInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.roundToInt

/**
 * 看到（SeeBible）终极不死壳 Android 主容器：
 * - Edge-to-Edge 全屏沉浸与打孔屏融合，向 Web 注入 `--native-safe-top` / `--native-safe-bottom`；
 * - 硬件加速 WebView/WebGL2 容器 + `https://pack.seebible.local/` 同源离线包拦截；
 * - 仅在冷启动或 `onStop` 切后台时原子切换新包，运行期绝不原地删包或强刷中断；
 * - 6 秒真实渲染看门狗 + WebView 进程崩溃熔断自愈回滚；
 * - 动态防封线路探测 + 通用安全深链透传 + 30 分钟静默巡检。
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "SeeBiblePack"
        private const val PACK_HOST = "pack.seebible.local"
        private const val PACK_ORIGIN = "https://$PACK_HOST"
        private const val LAUNCH_BG_HEX = "#1E4E5A"
        private const val BACK_EXIT_INTERVAL_MS = 2000L
        private const val WATCHDOG_TIMEOUT_MS = 10_000L
        private const val CRASH_WINDOW_MS = 30_000L
    }

    private lateinit var webView: WebView
    private lateinit var audioSessionHelper: AudioSessionHelper
    private lateinit var nativeBridge: NativeBridge

    private val mainHandler = Handler(Looper.getMainLooper())
    private var watchdogRunnable: Runnable? = null
    private val crashTimestamps = mutableListOf<Long>()

    private var safeTopCssPx: Int = 0
    private var safeBottomCssPx: Int = 0
    private var pageReady: Boolean = false
    private var bootHealthyReceived: Boolean = false
    private var needsForegroundReloadAfterSwap: Boolean = false
    private var pendingDeepLinkUrl: String? = null
    private var lastBackPressedMs: Long = 0L
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) { result ->
        val cb = fileUploadCallback
        fileUploadCallback = null
        val uris = runCatching {
            WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        }.getOrNull()
        cb?.onReceiveValue(uris)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        PackStore.init(applicationContext)
        // 冷启动若上一次后台已验包就绪，直接在首帧加载前无感完成原子切换
        PackStore.commitPendingSwap(applicationContext)
        DlcStore.init(applicationContext)
        EndpointsStore.refreshAsync(applicationContext, force = false) { nextOrigin ->
            runOnUiThread { handleOriginChanged(nextOrigin) }
        }
        DlcStore.syncInBackground(applicationContext)
        PackStore.startPeriodicPolling(applicationContext)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        audioSessionHelper = AudioSessionHelper(
            context = applicationContext,
            onPlay = { nativeBridge.dispatchNativeEvent("audioPlay") },
            onPause = { nativeBridge.dispatchNativeEvent("audioPause") },
        )

        webView = buildWebView()
        nativeBridge = NativeBridge(
            activity = this,
            webView = webView,
            audioSessionHelper = audioSessionHelper,
        ).apply {
            onBootHealthy = {
                bootHealthyReceived = true
                cancelBootWatchdog()
            }
            onBootFailed = { reason ->
                handleKernelBootFailed(reason)
            }
            onCommitSwapRequested = {
                if (PackStore.commitPendingSwap(applicationContext)) {
                    loadPackEntry(clearCache = true)
                }
            }
            onResetToBuiltinRequested = {
                if (PackStore.resetToBuiltin(applicationContext)) {
                    loadPackEntry(clearCache = true)
                }
            }
            onPackChannelChanged = {
                triggerSilentPackCheck(force = true)
            }
            onRemoteOriginChanged = { nextOrigin ->
                handleOriginChanged(nextOrigin)
            }
        }
        attachBridgeToWebView(webView)
        setContentView(webView)
        ViewCompat.requestApplyInsets(webView)

        setupBackHandler()
        captureDeepLink(intent)

        loadPackEntry(clearCache = false)
        // 启动后只静默下载校验进 staging/，绝不在阅读中途强刷中断
        triggerSilentPackCheck(force = true)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebView(): WebView {
        return WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
            setBackgroundColor(Color.parseColor(LAUNCH_BG_HEX))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            setOnLongClickListener { true }
            isLongClickable = false
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                useWideViewPort = true
                loadWithOverviewMode = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
            }
        }
    }

    private fun attachBridgeToWebView(target: WebView) {
        nativeBridge.attachWebView(target)
        target.addJavascriptInterface(nativeBridge, "SeeBibleNative")

        ViewCompat.setOnApplyWindowInsetsListener(target) { v, insets ->
            val mask = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            val sysInsets = insets.getInsets(mask)
            val density = v.resources.displayMetrics.density.coerceAtLeast(1f)
            safeTopCssPx = (sysInsets.top / density).roundToInt()
            safeBottomCssPx = (sysInsets.bottom / density).roundToInt()
            v.post { injectSafeAreaAndBridgeProps() }
            insets
        }

        target.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?,
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                val intent = runCatching { fileChooserParams?.createIntent() }.getOrNull()
                    ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Throwable) {
                    fileUploadCallback = null
                    filePathCallback?.onReceiveValue(null)
                    false
                }
            }
        }
        target.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?,
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                val dlcHosts = EndpointsStore.candidateHosts(applicationContext)
                val reqPath = uri.path ?: ""
                val isNonApiGet = !reqPath.startsWith("/api/") && reqPath != "/mcp"
                val rangeHeader = request.requestHeaders?.entries
                    ?.firstOrNull { it.key.equals("Range", ignoreCase = true) }
                    ?.value
                if (uri.host?.lowercase() in dlcHosts && request.method == "GET" && isNonApiGet) {
                    val localDisk = DlcStore.openDiskFile(applicationContext, reqPath)
                    if (localDisk != null) {
                        val (file, mime) = localDisk
                        return buildRangedFileResponse(
                            file = file,
                            mimeType = mime,
                            rangeHeader = rangeHeader,
                            extraHeaders = mapOf(
                                "Access-Control-Allow-Origin" to "*",
                                "Cache-Control" to if (reqPath.endsWith(".json")) "no-cache" else "public, max-age=31536000, immutable",
                            ),
                        )
                    }
                    return proxyDlcRequestWithFallback(request, uri)
                }
                if (uri.host != PACK_HOST) return null

                val rawPath = reqPath.trimStart('/')
                val fallbackEntry = PackStore.getEntryPath(applicationContext)
                val resolved = PackStore.openFileWithMeta(applicationContext, rawPath)
                    ?: if (!rawPath.contains('.')) {
                        PackStore.openFileWithMeta(applicationContext, fallbackEntry)
                    } else {
                        null
                    }

                val headers = mapOf(
                    "Cache-Control" to "no-store, no-cache",
                    "Access-Control-Allow-Origin" to "*",
                )

                if (resolved == null) {
                    return WebResourceResponse(
                        "text/plain",
                        "utf-8",
                        404,
                        "Not Found",
                        headers,
                        ByteArrayInputStream(ByteArray(0)),
                    )
                }

                if (resolved.diskFile != null) {
                    runCatching { resolved.stream.close() }
                    return buildRangedFileResponse(
                        file = resolved.diskFile,
                        mimeType = resolved.mimeType,
                        rangeHeader = rangeHeader,
                        extraHeaders = headers,
                    )
                }

                val encoding = if (PackStore.isTextMimeType(resolved.mimeType)) "utf-8" else null
                return WebResourceResponse(
                    resolved.mimeType,
                    encoding,
                    200,
                    "OK",
                    headers + ("Accept-Ranges" to "bytes"),
                    resolved.stream,
                )
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?,
            ): Boolean {
                val uri = request?.url ?: return false
                if (uri.host == PACK_HOST) return false
                if (!request.isForMainFrame) return false
                openExternalUri(uri)
                return true
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                injectSafeAreaAndBridgeProps()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                pageReady = true
                injectSafeAreaAndBridgeProps()
                scheduleBootWatchdogIfNeeded()
                pendingDeepLinkUrl?.let { deepUrl ->
                    pendingDeepLinkUrl = null
                    dispatchDeepLink(deepUrl)
                }
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?,
            ): Boolean {
                Log.w(TAG, "WebView render process gone (didCrash=${detail?.didCrash()})")
                cancelBootWatchdog()
                val now = System.currentTimeMillis()
                crashTimestamps.removeAll { now - it > CRASH_WINDOW_MS }
                crashTimestamps.add(now)
                if (crashTimestamps.size >= 2) {
                    if (PackStore.rollbackUnhealthyActiveBundle(applicationContext, "render_crash_loop", force = true)) {
                        crashTimestamps.clear()
                    }
                }
                if (crashTimestamps.size >= 3) {
                    Log.e(TAG, "Render process crashed >=3 times within ${CRASH_WINDOW_MS}ms; halting auto-recreate loop")
                    return true
                }
                mainHandler.post {
                    if (!isFinishing && !isDestroyed) {
                        recreateWebViewAndReload()
                    }
                }
                return true
            }
        }
    }

    private fun recreateWebViewAndReload() {
        runCatching {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.destroy()
        }
        webView = buildWebView()
        attachBridgeToWebView(webView)
        setContentView(webView)
        ViewCompat.requestApplyInsets(webView)
        loadPackEntry(clearCache = true)
    }

    private fun loadPackEntry(clearCache: Boolean) {
        pageReady = false
        bootHealthyReceived = false
        cancelBootWatchdog()
        val entry = PackStore.getEntryPath(applicationContext)
        val snap = PackStore.getStatus(applicationContext)
        Log.i(TAG, "loadPackEntry bundle=${snap.bundleId} isHot=${snap.isHotPack} verified=${snap.verified}")
        if (clearCache) {
            webView.clearCache(true)
        }
        scheduleBootWatchdogIfNeeded()
        webView.loadUrl("$PACK_ORIGIN/$entry?_v=${snap.bundleId}")
    }

    private fun scheduleBootWatchdogIfNeeded() {
        if (bootHealthyReceived || !PackStore.needsBootHealthCheck(applicationContext)) {
            cancelBootWatchdog()
            return
        }
        if (watchdogRunnable != null) return
        val task = Runnable {
            watchdogRunnable = null
            if (bootHealthyReceived || isFinishing || isDestroyed) return@Runnable
            if (!PackStore.needsBootHealthCheck(applicationContext)) return@Runnable
            Log.w(TAG, "Watchdog timeout (${WATCHDOG_TIMEOUT_MS}ms); rolling back active hot pack")
            if (PackStore.rollbackUnhealthyActiveBundle(applicationContext, "boot_watchdog_timeout")) {
                loadPackEntry(clearCache = true)
            }
        }
        watchdogRunnable = task
        mainHandler.postDelayed(task, WATCHDOG_TIMEOUT_MS)
    }

    private fun cancelBootWatchdog() {
        watchdogRunnable?.let { mainHandler.removeCallbacks(it) }
        watchdogRunnable = null
    }

    private fun handleKernelBootFailed(reason: String) {
        if (bootHealthyReceived) return
        if (!PackStore.needsBootHealthCheck(applicationContext)) return
        cancelBootWatchdog()
        Log.w(TAG, "Kernel reported bootFailed ($reason); rolling back")
        if (PackStore.rollbackUnhealthyActiveBundle(applicationContext, "boot_failed:$reason")) {
            loadPackEntry(clearCache = true)
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (needsForegroundReloadAfterSwap && !audioSessionHelper.isCurrentlyPlaying()) {
            needsForegroundReloadAfterSwap = false
            loadPackEntry(clearCache = true)
        } else if (!bootHealthyReceived && PackStore.needsBootHealthCheck(applicationContext)) {
            scheduleBootWatchdogIfNeeded()
        }
        EndpointsStore.refreshAsync(applicationContext, force = false) { nextOrigin ->
            runOnUiThread { handleOriginChanged(nextOrigin) }
        }
        triggerSilentPackCheck(force = false)
        DlcStore.syncInBackground(applicationContext)
    }

    override fun onPause() {
        cancelBootWatchdog()
        if (!audioSessionHelper.isCurrentlyPlaying()) {
            webView.onPause()
        }
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        cancelBootWatchdog()
        // 退入后台时仅在非播音态做原子切包并登记延迟重载，绝不在后台挂起态启动看门狗误杀好包或打断锁屏朗读
        if (!isFinishing && !isDestroyed && !audioSessionHelper.isCurrentlyPlaying() && PackStore.commitPendingSwap(applicationContext)) {
            Log.i(TAG, "onStop commitPendingSwap succeeded -> deferring WebView reload to onResume")
            needsForegroundReloadAfterSwap = true
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        captureDeepLink(intent)
    }

    override fun onDestroy() {
        cancelBootWatchdog()
        fileUploadCallback?.onReceiveValue(null)
        fileUploadCallback = null
        PackStore.stopPeriodicPolling()
        audioSessionHelper.release()
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }

    private fun setupBackHandler() {
        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    webView.evaluateJavascript(
                        "Boolean(window.__seebibleCanGoBack && window.__seebibleCanGoBack())",
                    ) { result ->
                        if (result == "true") {
                            nativeBridge.dispatchNativeEvent("systemBack")
                        } else {
                            val now = System.currentTimeMillis()
                            if (now - lastBackPressedMs < BACK_EXIT_INTERVAL_MS) {
                                isEnabled = false
                                onBackPressedDispatcher.onBackPressed()
                            } else {
                                lastBackPressedMs = now
                                Toast.makeText(this@MainActivity, "再按一次退出看到", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }
            },
        )
    }

    private fun injectSafeAreaAndBridgeProps() {
        val versionQuoted = JSONObject.quote(BuildConfig.VERSION_NAME)
        val remoteOriginQuoted = JSONObject.quote(EndpointsStore.activeOrigin(applicationContext))
        val protocolVer = PackManifestRules.SUPPORTED_SHELL_PROTOCOL_VERSION
        val js = """
            (function(){
              try {
                var r = document.documentElement;
                if (r) {
                  r.dataset.nativeShell = '1';
                  r.dataset.pureWebShell = '1';
                  r.style.setProperty('--native-safe-top', '${safeTopCssPx}px');
                  r.style.setProperty('--native-safe-bottom', '${safeBottomCssPx}px');
                }
                if (window.SeeBibleNative) {
                  if (!('platform' in window.SeeBibleNative)) {
                    Object.defineProperty(window.SeeBibleNative, 'platform', { value: 'android' });
                  }
                  if (!('appVersion' in window.SeeBibleNative)) {
                    Object.defineProperty(window.SeeBibleNative, 'appVersion', { value: $versionQuoted });
                  }
                    Object.defineProperty(window.SeeBibleNative, 'remoteOrigin', {
                      value: $remoteOriginQuoted,
                      configurable: true,
                      writable: true
                    });
                  if (!('shellProtocolVersion' in window.SeeBibleNative)) {
                    Object.defineProperty(window.SeeBibleNative, 'shellProtocolVersion', { value: $protocolVer });
                  }
                }
              } catch (e) {}
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun captureDeepLink(intent: Intent?) {
        val rawUrl = intent?.dataString ?: return
        val safeRoute = PackManifestRules.sanitizeDeepLinkRoute(rawUrl) ?: return
        val normalizedUrl = if (rawUrl.trim().startsWith("seebible://open", ignoreCase = true)) {
            "seebible://app$safeRoute"
        } else {
            rawUrl
        }
        if (pageReady) {
            dispatchDeepLink(normalizedUrl)
        } else {
            pendingDeepLinkUrl = normalizedUrl
        }
    }

    private fun dispatchDeepLink(url: String) {
        nativeBridge.dispatchNativeEvent(
            "deepLink",
            JSONObject().apply { put("url", url) },
        )
    }

    private fun triggerSilentPackCheck(force: Boolean = false) {
        PackStore.checkUpdateAsync(
            applicationContext,
            force = force,
            retryOnUnreachable = force,
        ) { res ->
            if (res.readyToSwap) {
                nativeBridge.dispatchNativeEvent(
                    "packReadyToSwap",
                    JSONObject().apply { put("bundleId", res.bundleId) },
                )
            }
        }
    }

    private fun handleOriginChanged(nextOrigin: String) {
        if (isFinishing || isDestroyed) return
        injectSafeAreaAndBridgeProps()
        nativeBridge.dispatchNativeEvent(
            "remoteOriginChanged",
            JSONObject().apply { put("origin", nextOrigin) },
        )
    }

    private fun proxyDlcRequestWithFallback(
        request: WebResourceRequest,
        uri: Uri,
    ): WebResourceResponse? {
        val rawPath = (uri.encodedPath ?: "/").ifEmpty { "/" }
        val rawQuery = uri.encodedQuery?.takeIf { it.isNotEmpty() }?.let { "?$it" } ?: ""
        val activeOrigin = EndpointsStore.activeOrigin(applicationContext)
        val activeHost = runCatching { Uri.parse(activeOrigin).host?.lowercase() }.getOrNull()
        val requestHost = uri.host?.lowercase()
        val baseCandidates = EndpointsStore.candidateOrigins(applicationContext)
        val orderedOrigins = if (requestHost == activeHost) {
            baseCandidates
        } else {
            listOf(activeOrigin) + baseCandidates.filter { it != activeOrigin }
        }
        val rangeHeader = request.requestHeaders?.entries
            ?.firstOrNull { it.key.equals("Range", ignoreCase = true) }
            ?.value

        val acceptHeader = request.requestHeaders?.entries
            ?.firstOrNull { it.key.equals("Accept", ignoreCase = true) }
            ?.value

        for ((idx, origin) in orderedOrigins.withIndex()) {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL("$origin$rawPath$rawQuery").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 6_000
                    readTimeout = 20_000
                    useCaches = false
                    if (!rangeHeader.isNullOrBlank()) {
                        setRequestProperty("Range", rangeHeader)
                    }
                    if (!acceptHeader.isNullOrBlank()) {
                        setRequestProperty("Accept", acceptHeader)
                    }
                }
                val code = conn.responseCode
                if (code >= 500 || code == 408 || code == 429) {
                    conn.disconnect()
                    if (idx == 0 && orderedOrigins.size > 1) {
                        EndpointsStore.reportOriginFailure(applicationContext, origin) { nextOrigin ->
                            runOnUiThread { handleOriginChanged(nextOrigin) }
                        }
                    }
                    continue
                }
                val respHeaders = LinkedHashMap<String, String>()
                respHeaders["Access-Control-Allow-Origin"] = "*"
                respHeaders["Accept-Ranges"] = conn.getHeaderField("Accept-Ranges") ?: "bytes"
                conn.getHeaderField("Content-Range")?.let { respHeaders["Content-Range"] = it }
                conn.getHeaderField("Cache-Control")?.let { respHeaders["Cache-Control"] = it }
                val hasContentEncoding = !conn.getHeaderField("Content-Encoding").isNullOrBlank()
                if (!hasContentEncoding) {
                    val len = conn.contentLengthLong
                    if (len >= 0L) {
                        respHeaders["Content-Length"] = len.toString()
                    }
                }
                val rawType = conn.contentType ?: PackStore.inferMimeType(rawPath.trimStart('/'))
                val mime = rawType.substringBefore(';').trim().ifEmpty { "application/octet-stream" }
                val encoding = if (PackStore.isTextMimeType(mime)) "utf-8" else null
                val rawStream: InputStream = if (code == 204 || code == 304) {
                    ByteArrayInputStream(ByteArray(0))
                } else if (code in 200..399) {
                    conn.inputStream
                } else {
                    conn.errorStream ?: ByteArrayInputStream(ByteArray(0))
                }
                val disconnectConn = conn
                val wrappedStream = object : FilterInputStream(rawStream) {
                    override fun close() {
                        try {
                            super.close()
                        } finally {
                            disconnectConn.disconnect()
                        }
                    }
                }
                val reason = conn.responseMessage?.takeIf { it.isNotBlank() } ?: "OK"
                if (origin != activeOrigin && code in 200..299) {
                    EndpointsStore.refreshAsync(applicationContext, force = true) { nextOrigin ->
                        runOnUiThread { handleOriginChanged(nextOrigin) }
                    }
                }
                return WebResourceResponse(mime, encoding, code, reason, respHeaders, wrappedStream)
            } catch (_: Throwable) {
                conn?.disconnect()
                if (idx == 0 && orderedOrigins.size > 1) {
                    EndpointsStore.reportOriginFailure(applicationContext, origin) { nextOrigin ->
                        runOnUiThread { handleOriginChanged(nextOrigin) }
                    }
                }
            }
        }
        return null
    }

    private fun buildRangedFileResponse(
        file: File,
        mimeType: String,
        rangeHeader: String?,
        extraHeaders: Map<String, String>,
    ): WebResourceResponse {
        val totalLen = file.length().coerceAtLeast(0L)
        val encoding = if (PackStore.isTextMimeType(mimeType)) "utf-8" else null
        val headers = LinkedHashMap<String, String>(extraHeaders)
        headers["Accept-Ranges"] = "bytes"

        val parsedRange = if (totalLen > 0L && !rangeHeader.isNullOrBlank()) {
            parseByteRange(rangeHeader, totalLen)
        } else {
            null
        }
        if (parsedRange != null) {
            val (start, end) = parsedRange
            val sliceLen = (end - start + 1L).coerceAtLeast(0L)
            headers["Content-Range"] = "bytes $start-$end/$totalLen"
            headers["Content-Length"] = sliceLen.toString()
            val fis = FileInputStream(file)
            var skipped = 0L
            while (skipped < start) {
                val n = fis.skip(start - skipped)
                if (n <= 0L) {
                    if (fis.read() < 0) break
                    skipped += 1L
                } else {
                    skipped += n
                }
            }
            return WebResourceResponse(
                mimeType,
                encoding,
                206,
                "Partial Content",
                headers,
                BoundedFileInputStream(fis, sliceLen),
            )
        }

        headers["Content-Length"] = totalLen.toString()
        return WebResourceResponse(
            mimeType,
            encoding,
            200,
            "OK",
            headers,
            FileInputStream(file),
        )
    }

    private fun parseByteRange(header: String, totalLength: Long): Pair<Long, Long>? {
        val clean = header.trim().lowercase()
        if (!clean.startsWith("bytes=") || totalLength <= 0L) return null
        val spec = clean.removePrefix("bytes=").substringBefore(',').trim()
        val dashIdx = spec.indexOf('-')
        if (dashIdx < 0) return null
        val startStr = spec.substring(0, dashIdx).trim()
        val endStr = spec.substring(dashIdx + 1).trim()
        if (startStr.isEmpty()) {
            val suffix = endStr.toLongOrNull() ?: return null
            if (suffix <= 0L) return null
            val start = (totalLength - suffix).coerceAtLeast(0L)
            return start to (totalLength - 1L)
        }
        val start = startStr.toLongOrNull() ?: return null
        if (start < 0L || start >= totalLength) return null
        if (endStr.isEmpty()) {
            return start to (totalLength - 1L)
        }
        val endRaw = endStr.toLongOrNull() ?: return null
        if (endRaw < start) return null
        return start to endRaw.coerceAtMost(totalLength - 1L)
    }

    private class BoundedFileInputStream(
        private val inner: InputStream,
        private var remaining: Long,
    ) : FilterInputStream(inner) {
        override fun read(): Int {
            if (remaining <= 0L) return -1
            val b = super.read()
            if (b >= 0) remaining -= 1L
            return b
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (remaining <= 0L) return -1
            val toRead = minOf(len.toLong(), remaining).toInt()
            val n = super.read(b, off, toRead)
            if (n > 0) remaining -= n.toLong()
            return n
        }
    }

    private fun openExternalUri(uri: Uri) {
        val scheme = uri.scheme?.lowercase() ?: return
        if (scheme !in setOf("http", "https", "askbible", "tingdao", "chadao", "shige", "tovcore", "mailto", "market")) return
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        }
    }
}
