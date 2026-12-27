import Security
import UIKit
import WebKit

/// 与 AskBible / 查到 / 听到 / 诗歌同团队（AJ2998VZH6）共享钥匙串通行证
private enum SharedPassportKeychain {
    static let accessGroup = "AJ2998VZH6.me.askbible.shared"
    static let service = "me.askbible.passport.v1"
    static let account = "active_session"

    static func baseQuery() -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccessGroup as String: accessGroup,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }

    static func readRawJson() -> String? {
        var q = baseQuery()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess,
              let data = out as? Data else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }

    static func writeSessionJson(_ rawJson: String?) {
        SecItemDelete(baseQuery() as CFDictionary)
        let payloadStr: String
        if let rawJson, !rawJson.isEmpty,
           let d = rawJson.data(using: .utf8),
           var obj = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
           obj["sessionToken"] != nil {
            obj["updatedAtMs"] = Int64(Date().timeIntervalSince1970 * 1000)
            guard let merged = try? JSONSerialization.data(withJSONObject: obj),
                  let str = String(data: merged, encoding: .utf8) else { return }
            payloadStr = str
        } else {
            let tomb: [String: Any] = [
                "signedOut": true,
                "updatedAtMs": Int64(Date().timeIntervalSince1970 * 1000),
            ]
            guard let merged = try? JSONSerialization.data(withJSONObject: tomb),
                  let str = String(data: merged, encoding: .utf8) else { return }
            payloadStr = str
        }
        guard let data = payloadStr.data(using: .utf8) else { return }
        var add = baseQuery()
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(add as CFDictionary, nil)
    }
}

/// 看到（SeeBible）iOS 终极不死壳主控制器：
/// - 全屏 Edge-to-Edge WKWebView，通过 `seebible://app/` 0ms 离线加载静态核；
/// - 注入 `window.SeeBibleNative` 与 `src/utils/nativeBridge.ts` 100% 契约一致；
/// - 6 秒真实渲染看门狗 + WebKit 进程崩溃熔断自愈回滚；
/// - 仅在冷启动与后台切换时原子更新热更包并刷新状态；
/// - 通用安全深链透传 + 防封动态源注入 + 30 分钟定期巡检。
final class WebShellViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var webView: WKWebView!
    private var statusBarStyle: UIStatusBarStyle = .lightContent
    private var audioBridge: AudioSessionBridge!
    private var foregroundObserver: NSObjectProtocol?
    private var backgroundObserver: NSObjectProtocol?
    private var deepLinkObserver: NSObjectProtocol?
    private var endpointsChangedObserver: NSObjectProtocol?

    private var bootWatchdogWorkItem: DispatchWorkItem?
    private var didReceiveBootHealthy = false
    private var needsForegroundReloadAfterSwap = false
    private var pageReady = false
    private var pendingDeepLinkUrl: String?
    private var crashReloadTimestamps: [TimeInterval] = []
    private var navRetryCount = 0
    private var navRetryScheduled = false

    private static let allowedExternalSchemes: Set<String> = [
        "http", "https", "askbible", "tingdao", "chadao", "shige", "tovcore", "mailto", "itms-apps",
    ]

    override var preferredStatusBarStyle: UIStatusBarStyle {
        statusBarStyle
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 7 / 255, green: 56 / 255, blue: 79 / 255, alpha: 1)

        audioBridge = AudioSessionBridge { [weak self] eventType in
            self?.dispatchNativeEvent(type: eventType, payload: nil)
        }

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(PackSchemeHandler(), forURLScheme: PackSchemeHandler.scheme)

        let controller = WKUserContentController()
        controller.add(self, name: "SeeBibleNative")
        config.userContentController = controller

        let wv = WKWebView(frame: view.bounds, configuration: config)
        wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.isOpaque = true
        wv.backgroundColor = view.backgroundColor
        wv.scrollView.backgroundColor = view.backgroundColor
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.bounces = false
        wv.allowsBackForwardNavigationGestures = false
        view.addSubview(wv)
        webView = wv

        registerLifecycleObservers()
        if let initialDeepLink = DeepLinkInbox.shared.consume() {
            handleIncomingDeepLink(initialDeepLink)
        }
        loadEntryPage()

        PackStore.shared.startPeriodicChecks()
        PackStore.shared.checkUpdateAsync(force: true, retryOnUnreachable: true) { [weak self] res in
            if res.readyToSwap {
                self?.dispatchNativeEvent(type: "packReadyToSwap", payload: ["bundleId": res.bundleId])
            }
        }
        DlcStore.shared.syncInBackground()
    }

    deinit {
        cancelBootWatchdog()
        UIApplication.shared.isIdleTimerDisabled = false
        PackStore.shared.stopPeriodicChecks()
        if let obs = foregroundObserver { NotificationCenter.default.removeObserver(obs) }
        if let obs = backgroundObserver { NotificationCenter.default.removeObserver(obs) }
        if let obs = deepLinkObserver { NotificationCenter.default.removeObserver(obs) }
        if let obs = endpointsChangedObserver { NotificationCenter.default.removeObserver(obs) }
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "SeeBibleNative")
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        injectSafeAreaCssVars()
    }

    private func refreshBridgeUserScript() {
        guard let controller = webView?.configuration.userContentController else { return }
        controller.removeAllUserScripts()
        controller.addUserScript(
            WKUserScript(
                source: buildBridgeInjectionScript(),
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
        )
    }

    private func injectSafeAreaCssVars() {
        let top = Int(view.safeAreaInsets.top.rounded())
        let bottom = Int(view.safeAreaInsets.bottom.rounded())
        let js = """
        try {
          var r = document.documentElement;
          if (r) {
            r.dataset.nativeShell = '1';
            r.dataset.pureWebShell = '1';
            r.style.setProperty('--native-safe-top', '\(top)px');
            r.style.setProperty('--native-safe-bottom', '\(bottom)px');
          }
        } catch (e) {}
        """
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func loadEntryPage() {
        navRetryCount = 0
        resetBootHealthForReload()
        navRetryScheduled = false
        refreshBridgeUserScript()
        let entry = PackStore.shared.getEntryPath()
        let status = PackStore.shared.getStatus()
        if let url = URL(string: "\(PackSchemeHandler.scheme)://\(PackSchemeHandler.host)/\(entry)?_v=\(status.bundleId)") {
            scheduleBootWatchdogIfNeeded()
            webView.load(URLRequest(url: url))
        }
    }

    private func reloadCurrentEntryKeepingWatchdog() {
        pageReady = false
        navRetryScheduled = false
        refreshBridgeUserScript()
        let entry = PackStore.shared.getEntryPath()
        let status = PackStore.shared.getStatus()
        if let url = URL(string: "\(PackSchemeHandler.scheme)://\(PackSchemeHandler.host)/\(entry)?_v=\(status.bundleId)") {
            webView.load(URLRequest(url: url))
        }
    }

    private func resetBootHealthForReload() {
        pageReady = false
        didReceiveBootHealthy = false
        cancelBootWatchdog()
    }

    private func scheduleBootWatchdogIfNeeded() {
        guard !didReceiveBootHealthy, PackStore.shared.needsBootHealthCheck() else {
            cancelBootWatchdog()
            return
        }
        if bootWatchdogWorkItem != nil { return }
        let work = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.bootWatchdogWorkItem = nil
            guard !self.didReceiveBootHealthy, PackStore.shared.needsBootHealthCheck() else { return }
            if PackStore.shared.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout") {
                self.syncCachedPackStatusToWeb()
                self.loadEntryPage()
            }
        }
        bootWatchdogWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 10.0, execute: work)
    }

    private func cancelBootWatchdog() {
        bootWatchdogWorkItem?.cancel()
        bootWatchdogWorkItem = nil
    }

    private func registerLifecycleObservers() {
        foregroundObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            if self.needsForegroundReloadAfterSwap && !self.audioBridge.isCurrentlyPlaying {
                self.needsForegroundReloadAfterSwap = false
                self.loadEntryPage()
            } else if !self.didReceiveBootHealthy, PackStore.shared.needsBootHealthCheck() {
                self.scheduleBootWatchdogIfNeeded()
            }
            self.syncSharedPassportToWebView()
            EndpointsStore.shared.refreshAsync(force: false)
            PackStore.shared.checkUpdateAsync(force: false) { res in
                if res.readyToSwap {
                    self.dispatchNativeEvent(type: "packReadyToSwap", payload: ["bundleId": res.bundleId])
                }
            }
            DlcStore.shared.syncInBackground()
        }

        backgroundObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didEnterBackgroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            self.cancelBootWatchdog()
            UIApplication.shared.isIdleTimerDisabled = false
            // 退至后台时仅在非后台播音态做原子切包并登记延迟重载，绝不打断锁屏朗读或误杀好包
            if !self.audioBridge.isCurrentlyPlaying, PackStore.shared.commitPendingSwap() {
                self.needsForegroundReloadAfterSwap = true
            }
        }

        deepLinkObserver = NotificationCenter.default.addObserver(
            forName: .seebibleOpenDeepLink,
            object: nil,
            queue: .main
        ) { [weak self] note in
            guard let self else { return }
            let rawUrl = DeepLinkInbox.shared.consume() ?? (note.object as? String)
            guard let rawUrl, !rawUrl.isEmpty else { return }
            self.handleIncomingDeepLink(rawUrl)
        }

        endpointsChangedObserver = NotificationCenter.default.addObserver(
            forName: EndpointsStore.didChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] note in
            guard let self else { return }
            let nextOrigin = (note.userInfo?["origin"] as? String) ?? EndpointsStore.shared.activeOrigin
            self.refreshBridgeUserScript()
            let escaped = self.jsEscape(nextOrigin)
            self.webView?.evaluateJavaScript(
                "window.__seebibleUpdateRemoteOrigin&&window.__seebibleUpdateRemoteOrigin(\"\(escaped)\");",
                completionHandler: nil
            )
            self.syncCachedPackStatusToWeb()
            self.dispatchNativeEvent(type: "remoteOriginChanged", payload: ["origin": nextOrigin])
        }
    }

    private func handleIncomingDeepLink(_ rawUrl: String) {
        guard let safeRoute = PackStore.sanitizeDeepLinkRoute(rawUrl) else { return }
        let normalizedUrl = rawUrl.trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased().hasPrefix("seebible://open")
            ? "seebible://app\(safeRoute)"
            : rawUrl
        if pageReady {
            dispatchNativeEvent(type: "deepLink", payload: ["url": normalizedUrl])
        } else {
            pendingDeepLinkUrl = normalizedUrl
        }
    }

    private func buildBridgeInjectionScript() -> String {
        let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.2.0"
        let statusJson = makePackStatusJson(appVersion: appVersion)
        let dlcStatusJson = DlcStore.shared.getStatusJson()
        let escapedVersion = jsEscape(appVersion)
        let escapedStatus = jsEscape(statusJson)
        let escapedDlcStatus = jsEscape(dlcStatusJson)
        let escapedOrigin = jsEscape(EndpointsStore.shared.activeOrigin)
        let sharedPassportEscaped = jsEscape(SharedPassportKeychain.readRawJson() ?? "")
        let protocolVer = PackStore.supportedShellProtocolVersion
        let topInset = Int(view.safeAreaInsets.top.rounded())
        let bottomInset = Int(view.safeAreaInsets.bottom.rounded())

        return """
        (function() {
          if (typeof location === 'undefined' || location.protocol !== 'seebible:') return;
          try {
            var rootEl = document.documentElement;
            if (rootEl) {
              rootEl.dataset.nativeShell = '1';
              rootEl.dataset.pureWebShell = '1';
              rootEl.style.setProperty('--native-safe-top', '\(topInset)px');
              rootEl.style.setProperty('--native-safe-bottom', '\(bottomInset)px');
            }
          } catch (e) {}
          if (window.SeeBibleNative) return;
          try {
            var rawShared = "\(sharedPassportEscaped)";
            if (rawShared) {
              var parsedShared = JSON.parse(rawShared);
              if (parsedShared && parsedShared.signedOut) {
                localStorage.removeItem('askbible.web.member-session.v2');
              } else if (parsedShared && parsedShared.sessionToken && parsedShared.user) {
                localStorage.setItem('askbible.web.member-session.v2', JSON.stringify(parsedShared));
              }
            }
          } catch (e) {}
          var post = function(method, args) {
            try {
              window.webkit.messageHandlers.SeeBibleNative.postMessage({ method: method, args: args || {} });
            } catch (e) {}
          };
          var cachedStatusJson = "\(escapedStatus)";
          var cachedDlcStatusJson = "\(escapedDlcStatus)";
          var cachedRemoteOrigin = "\(escapedOrigin)";
          window.__seebibleUpdateCachedPackStatus = function(jsonStr) {
            if (typeof jsonStr === 'string') cachedStatusJson = jsonStr;
          };
          window.__seebibleUpdateCachedDlcStatus = function(jsonStr) {
            if (typeof jsonStr === 'string') cachedDlcStatusJson = jsonStr;
          };
          window.__seebibleUpdateRemoteOrigin = function(nextOrigin) {
            if (typeof nextOrigin === 'string' && nextOrigin) cachedRemoteOrigin = nextOrigin;
          };
          window.SeeBibleNative = {
            platform: 'ios',
            appVersion: "\(escapedVersion)",
            supportsDlcScheme: true,
            shellProtocolVersion: \(protocolVer),
            getPlatform: function() { return 'ios'; },
            getAppVersion: function() { return "\(escapedVersion)"; },
            haptic: function(kind) { post('haptic', { kind: String(kind || 'selection') }); },
            setStatusBarStyle: function(style, bgHex) { post('setStatusBarStyle', { style: String(style || 'light'), bgHex: String(bgHex || '') }); },
            share: function(jsonPayload) { post('share', { jsonPayload: String(jsonPayload || '{}') }); return true; },
            openExternalUrl: function(url) { post('openExternalUrl', { url: String(url || '') }); },
            syncAudioPlayback: function(jsonPayload) { post('syncAudioPlayback', { jsonPayload: String(jsonPayload || '{}') }); },
            getPackStatusJson: function() { return cachedStatusJson; },
            getDlcStatusJson: function() { return cachedDlcStatusJson; },
            clearDlcCache: function() { post('clearDlcCache', {}); },
            resetPackToBuiltin: function() { post('resetPackToBuiltin', {}); },
            checkPackUpdateAsync: function() { post('checkPackUpdateAsync', {}); },
            commitPendingSwap: function() { post('commitPendingSwap', {}); },
            reportBootHealthy: function(detailJson) { post('reportBootHealthy', { detailJson: String(detailJson || '{}') }); },
            reportBootFailed: function(reason) { post('reportBootFailed', { reason: String(reason || '') }); },
            setPackChannel: function(channel) {
              var next = String(channel || '').toLowerCase() === 'preview' ? 'preview' : 'stable';
              post('setPackChannel', { channel: next });
              return next;
            },
            setKeepScreenOn: function(enabled) { post('setKeepScreenOn', { enabled: Boolean(enabled) }); },
            getRemoteOrigin: function() { return cachedRemoteOrigin; },
            refreshEndpointsAsync: function() { post('refreshEndpointsAsync', {}); }
          };
          try {
            Object.defineProperty(window.SeeBibleNative, 'remoteOrigin', {
              get: function() { return cachedRemoteOrigin; },
              enumerable: true,
              configurable: true
            });
          } catch (e) {
            window.SeeBibleNative.remoteOrigin = cachedRemoteOrigin;
          }
        })();
        """
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "SeeBibleNative",
              let body = message.body as? [String: Any],
              let method = body["method"] as? String else {
            return
        }
        let args = body["args"] as? [String: Any] ?? [:]

        switch method {
        case "haptic":
            handleHaptic(kind: args["kind"] as? String ?? "selection")
        case "setStatusBarStyle":
            handleSetStatusBarStyle(
                style: args["style"] as? String ?? "light",
                bgHex: args["bgHex"] as? String ?? ""
            )
        case "share":
            handleShare(jsonPayload: args["jsonPayload"] as? String ?? "{}")
        case "openExternalUrl":
            handleOpenExternalUrl(urlStr: args["url"] as? String ?? "")
        case "syncAudioPlayback":
            handleSyncAudioPlayback(jsonPayload: args["jsonPayload"] as? String ?? "{}")
        case "checkPackUpdateAsync":
            handleCheckPackUpdateAsync()
        case "commitPendingSwap":
            handleCommitPendingSwap()
        case "reportBootHealthy":
            didReceiveBootHealthy = true
            cancelBootWatchdog()
            _ = PackStore.shared.markCurrentBundleHealthy()
            syncCachedPackStatusToWeb()
        case "reportBootFailed":
            handleKernelBootFailed(reason: args["reason"] as? String ?? "kernel_boot_failed")
        case "setPackChannel":
            _ = PackStore.shared.setChannel(args["channel"] as? String ?? "stable")
            syncCachedPackStatusToWeb()
            handleCheckPackUpdateAsync()
        case "setKeepScreenOn":
            let keepOn = (args["enabled"] as? Bool) ?? false
            UIApplication.shared.isIdleTimerDisabled = keepOn
        case "refreshEndpointsAsync":
            EndpointsStore.shared.refreshAsync(force: true)
        case "clearDlcCache":
            DispatchQueue.global(qos: .utility).async { [weak self] in
                DlcStore.shared.clearCache()
                self?.syncCachedDlcStatusToWeb()
            }
        case "resetPackToBuiltin":
            if PackStore.shared.resetToBuiltin() {
                syncCachedPackStatusToWeb()
                loadEntryPage()
            }
        case "syncPassportSession":
            SharedPassportKeychain.writeSessionJson(args["sessionJson"] as? String)
            refreshBridgeUserScript()
        default:
            break
        }
    }

    private func handleKernelBootFailed(reason: String) {
        guard !didReceiveBootHealthy, PackStore.shared.needsBootHealthCheck() else { return }
        cancelBootWatchdog()
        if PackStore.shared.rollbackUnhealthyActiveBundle(reason: "boot_failed:\(reason)") {
            syncCachedPackStatusToWeb()
            loadEntryPage()
        }
    }

    // MARK: - Bridge Actions

    private func handleHaptic(kind: String) {
        switch kind.lowercased() {
        case "selection":
            let gen = UISelectionFeedbackGenerator()
            gen.prepare()
            gen.selectionChanged()
        case "light":
            let gen = UIImpactFeedbackGenerator(style: .light)
            gen.prepare()
            gen.impactOccurred()
        case "medium":
            let gen = UIImpactFeedbackGenerator(style: .medium)
            gen.prepare()
            gen.impactOccurred()
        case "success":
            let gen = UINotificationFeedbackGenerator()
            gen.prepare()
            gen.notificationOccurred(.success)
        default:
            let gen = UIImpactFeedbackGenerator(style: .light)
            gen.impactOccurred()
        }
    }

    private func handleSetStatusBarStyle(style: String, bgHex: String) {
        let nextStyle: UIStatusBarStyle = style.lowercased() == "dark" ? .darkContent : .lightContent
        if statusBarStyle != nextStyle {
            statusBarStyle = nextStyle
            setNeedsStatusBarAppearanceUpdate()
        }
        if let color = UIColor(hexString: bgHex) {
            view.backgroundColor = color
            webView.backgroundColor = color
            webView.scrollView.backgroundColor = color
        }
    }

    private func handleShare(jsonPayload: String) {
        guard let data = jsonPayload.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return
        }
        let title = (obj["title"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let text = (obj["text"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let urlStr = (obj["url"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let imageDataUrl = (obj["imageDataUrl"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)

        var items: [Any] = []
        if let image = decodeSharedImage(imageDataUrl) {
            items.append(image)
        }
        if !text.isEmpty {
            items.append(text)
        } else if !title.isEmpty {
            items.append(title)
        }
        if let url = URL(string: urlStr), !urlStr.isEmpty {
            items.append(url)
        }
        guard !items.isEmpty else { return }

        let vc = UIActivityViewController(activityItems: items, applicationActivities: nil)
        if let pop = vc.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(vc, animated: true)
    }

    private func decodeSharedImage(_ dataUrl: String) -> UIImage? {
        guard dataUrl.lowercased().hasPrefix("data:image/"),
              let commaIdx = dataUrl.firstIndex(of: ",") else {
            return nil
        }
        let header = dataUrl[..<commaIdx].lowercased()
        guard header.contains(";base64") else { return nil }
        let base64Str = String(dataUrl[dataUrl.index(after: commaIdx)...])
        guard let rawData = Data(base64Encoded: base64Str, options: .ignoreUnknownCharacters),
              !rawData.isEmpty,
              rawData.count <= 12 * 1024 * 1024 else {
            return nil
        }
        return UIImage(data: rawData)
    }

    private func handleOpenExternalUrl(urlStr: String) {
        let trimmed = urlStr.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed),
              let scheme = url.scheme?.lowercased(),
              Self.allowedExternalSchemes.contains(scheme) else {
            return
        }
        UIApplication.shared.open(url)
    }

    private func handleSyncAudioPlayback(jsonPayload: String) {
        guard let data = jsonPayload.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return
        }
        let playing = obj["playing"] as? Bool ?? false
        let title = obj["title"] as? String ?? ""
        let subtitle = obj["subtitle"] as? String ?? ""
        let pos = obj["positionSec"] as? Double ?? 0
        let dur = obj["durationSec"] as? Double ?? 0
        audioBridge.syncPlayback(playing: playing, title: title, subtitle: subtitle, positionSec: pos, durationSec: dur)
    }

    private func handleCheckPackUpdateAsync() {
        PackStore.shared.checkUpdateAsync(force: true) { [weak self] res in
            guard let self else { return }
            self.syncCachedPackStatusToWeb()
            self.dispatchNativeEvent(
                type: "packCheckResult",
                payload: [
                    "checked": res.checked,
                    "reachable": res.reachable,
                    "updated": res.updated,
                    "readyToSwap": res.readyToSwap,
                    "bundleId": res.bundleId,
                ]
            )
            if res.readyToSwap {
                self.dispatchNativeEvent(type: "packReadyToSwap", payload: ["bundleId": res.bundleId])
            }
        }
    }

    private func handleCommitPendingSwap() {
        if PackStore.shared.commitPendingSwap() {
            syncCachedPackStatusToWeb()
            loadEntryPage()
        }
    }

    private func syncCachedPackStatusToWeb() {
        let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.2.0"
        let statusJson = makePackStatusJson(appVersion: appVersion)
        let escaped = jsEscape(statusJson)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__seebibleUpdateCachedPackStatus&&window.__seebibleUpdateCachedPackStatus(\"\(escaped)\");",
                completionHandler: nil
            )
        }
    }

    private func syncCachedDlcStatusToWeb() {
        let escaped = jsEscape(DlcStore.shared.getStatusJson())
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__seebibleUpdateCachedDlcStatus&&window.__seebibleUpdateCachedDlcStatus(\"\(escaped)\");",
                completionHandler: nil
            )
        }
    }

    private func syncSharedPassportToWebView() {
        guard let raw = SharedPassportKeychain.readRawJson(),
              let d = raw.data(using: .utf8),
              let obj = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return }
        if (obj["signedOut"] as? Bool) == true {
            webView?.evaluateJavaScript("window.postMessage({ type: 'askbible:auth-sync', session: null }, '*');", completionHandler: nil)
        } else if obj["sessionToken"] != nil {
            let escaped = jsEscape(raw)
            webView?.evaluateJavaScript(
                "try { window.postMessage({ type: 'askbible:auth-sync', session: JSON.parse(\"\(escaped)\") }, '*'); } catch(e) {}",
                completionHandler: nil
            )
        }
    }

    private func makePackStatusJson(appVersion: String) -> String {
        let status = PackStore.shared.getStatus()
        var dict: [String: Any] = [
            "platform": "ios",
            "appVersion": appVersion,
            "bundleId": status.bundleId,
            "isHotPack": status.isHotPack,
            "readyToSwap": status.readyToSwap,
            "verified": status.verified,
            "channel": status.channel,
            "shellProtocolVersion": status.shellProtocolVersion,
            "quarantinedCount": status.quarantinedCount,
            "remoteOrigin": EndpointsStore.shared.activeOrigin,
        ]
        if let prev = status.previousBundleId { dict["previousBundleId"] = prev }
        if let err = status.lastError { dict["lastError"] = err }
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let str = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return str
    }

    func dispatchNativeEvent(type: String, payload: [String: Any]?) {
        var event: [String: Any] = ["type": type]
        if let payload { event["payload"] = payload }
        guard let data = try? JSONSerialization.data(withJSONObject: event),
              let json = String(data: data, encoding: .utf8) else {
            return
        }
        let js = "try{window.__seebibleDispatchNativeEvent&&window.__seebibleDispatchNativeEvent(\(json));}catch(e){}"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    // MARK: - WKNavigationDelegate & WKUIDelegate

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let url = navigationAction.request.url {
            if url.scheme?.lowercased() == PackSchemeHandler.scheme || url.absoluteString == "about:blank" {
                decisionHandler(.allow)
                return
            }
            let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
            if isMainFrame {
                if let scheme = url.scheme?.lowercased(),
                   Self.allowedExternalSchemes.contains(scheme) {
                    UIApplication.shared.open(url)
                }
                decisionHandler(.cancel)
                return
            }
        }
        decisionHandler(.allow)
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url,
           let scheme = url.scheme?.lowercased(),
           Self.allowedExternalSchemes.contains(scheme) {
            UIApplication.shared.open(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        navRetryCount = 0
        navRetryScheduled = false
        injectSafeAreaCssVars()
        syncCachedPackStatusToWeb()
        syncCachedDlcStatusToWeb()
        scheduleBootWatchdogIfNeeded()
        if let pending = pendingDeepLinkUrl {
            pendingDeepLinkUrl = nil
            dispatchNativeEvent(type: "deepLink", payload: ["url": pending])
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        handleNavigationFailure(webView, error: error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        handleNavigationFailure(webView, error: error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        resetBootHealthForReload()
        let now = Date().timeIntervalSince1970
        crashReloadTimestamps = crashReloadTimestamps.filter { now - $0 < 30 }
        crashReloadTimestamps.append(now)
        if crashReloadTimestamps.count >= 2,
           PackStore.shared.rollbackUnhealthyActiveBundle(reason: "webkit_crash_loop", force: true) {
            crashReloadTimestamps.removeAll()
            syncCachedPackStatusToWeb()
            loadEntryPage()
            return
        }
        guard crashReloadTimestamps.count <= 3 else { return }
        loadEntryPage()
    }

    private func handleNavigationFailure(_ webView: WKWebView, error: Error) {
        let nsErr = error as NSError
        if nsErr.domain == NSURLErrorDomain && nsErr.code == NSURLErrorCancelled { return }
        let failingURL = nsErr.userInfo[NSURLErrorFailingURLErrorKey] as? URL ?? webView.url
        guard failingURL?.scheme?.lowercased() == PackSchemeHandler.scheme, !navRetryScheduled else { return }
        if navRetryCount >= 2 {
            if PackStore.shared.needsBootHealthCheck() {
                handleKernelBootFailed(reason: "nav_retry_exhausted")
            }
            return
        }
        navRetryCount += 1
        navRetryScheduled = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            self?.reloadCurrentEntryKeepingWatchdog()
        }
    }

    private func jsEscape(_ str: String) -> String {
        str
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\"", with: "\\\"")
            .replacingOccurrences(of: "\n", with: "\\n")
            .replacingOccurrences(of: "\r", with: "")
    }
}

private extension UIColor {
    convenience init?(hexString: String) {
        let cleaned = hexString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard cleaned.hasPrefix("#") else { return nil }
        let hex = String(cleaned.dropFirst())
        guard hex.count == 6 || hex.count == 8, let val = UInt64(hex, radix: 16) else { return nil }
        if hex.count == 6 {
            self.init(
                red: CGFloat((val >> 16) & 0xFF) / 255,
                green: CGFloat((val >> 8) & 0xFF) / 255,
                blue: CGFloat(val & 0xFF) / 255,
                alpha: 1
            )
        } else {
            self.init(
                red: CGFloat((val >> 24) & 0xFF) / 255,
                green: CGFloat((val >> 16) & 0xFF) / 255,
                blue: CGFloat((val >> 8) & 0xFF) / 255,
                alpha: CGFloat(val & 0xFF) / 255
            )
        }
    }
}
