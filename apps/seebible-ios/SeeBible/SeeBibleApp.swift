import SwiftUI

extension Notification.Name {
    static let seebibleOpenDeepLink = Notification.Name("seebible.openDeepLink")
}

/// 缓存冷启动阶段在视图挂载前到达的深链/Universal Link，避免 NotificationCenter 广播早发丢失。
final class DeepLinkInbox {
    static let shared = DeepLinkInbox()
    private let lock = NSLock()
    private var pendingUrl: String?

    private init() {}

    func enqueue(_ rawUrl: String) {
        let trimmed = rawUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        lock.lock()
        pendingUrl = trimmed
        lock.unlock()
        NotificationCenter.default.post(name: .seebibleOpenDeepLink, object: trimmed)
    }

    func consume() -> String? {
        lock.lock()
        let out = pendingUrl
        pendingUrl = nil
        lock.unlock()
        return out
    }
}

@main
struct SeeBibleApp: App {
    @UIApplicationDelegateAdaptor(SeeBibleAppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            WebShellContainerView()
                .ignoresSafeArea()
                .onOpenURL { url in
                    DeepLinkInbox.shared.enqueue(url.absoluteString)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL {
                        DeepLinkInbox.shared.enqueue(url.absoluteString)
                    }
                }
        }
    }
}

final class SeeBibleAppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        PackStore.shared.prepareOnLaunch()
        DlcStore.shared.prepareOnLaunch()
        EndpointsStore.shared.refreshAsync(force: false)
        return true
    }
}

struct WebShellContainerView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebShellViewController {
        WebShellViewController()
    }

    func updateUIViewController(_ uiViewController: WebShellViewController, context: Context) {}
}
