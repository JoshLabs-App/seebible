import Foundation

/// 防封动态线路探测与管理（仅依赖 Foundation，支持独立 swiftc 单测）：
/// - 内置不可删兜底源 `https://kd.askbible.me`；
/// - 后台每 10 分钟静默探测 `/healthz.txt` 并拉取 `/endpoints.json` 缓存可用候选域。
final class EndpointsStore {
    static let shared = EndpointsStore()
    static let didChangeNotification = Notification.Name("seebible.endpoints.didChange")

    static let builtinOrigins = [
        "https://kd.askbible.me",
        "https://kandao-web.josh-zeng.workers.dev",
    ]
    private let activeKey = "seebible.endpoints.active_origin"
    private let remoteKey = "seebible.endpoints.remote_origins"
    private let lastRefreshKey = "seebible.endpoints.last_refresh_ts"
    private let refreshInterval: TimeInterval = 10 * 60

    private let lock = NSLock()
    private let defaults: UserDefaults
    private let session: URLSession
    private let queue = DispatchQueue(label: "com.seebible.atlas.endpoints", qos: .utility)
    private var isRefreshing = false

    init(defaults: UserDefaults = .standard, session: URLSession = .shared) {
        self.defaults = defaults
        self.session = session
    }

    var activeOrigin: String {
        lock.lock()
        defer { lock.unlock() }
        if let cached = Self.normalizeOrigin(defaults.string(forKey: activeKey)) {
            return cached
        }
        return Self.builtinOrigins[0]
    }

    func candidateOrigins() -> [String] {
        lock.lock()
        let active = Self.normalizeOrigin(defaults.string(forKey: activeKey))
        let remote = (defaults.stringArray(forKey: remoteKey) ?? []).compactMap(Self.normalizeOrigin)
        lock.unlock()

        var seen = Set<String>()
        var result: [String] = []
        for raw in ([active].compactMap { $0 } + remote + Self.builtinOrigins) {
            if seen.insert(raw).inserted {
                result.append(raw)
            }
        }
        return result
    }

    /// 探测顺序：远端配置 + 内置主备源（不将活跃源提前，保证主域恢复时自动回切）。
    func probeOrderOrigins() -> [String] {
        lock.lock()
        let remote = (defaults.stringArray(forKey: remoteKey) ?? []).compactMap(Self.normalizeOrigin)
        lock.unlock()

        var seen = Set<String>()
        var result: [String] = []
        for raw in (remote + Self.builtinOrigins) {
            if seen.insert(raw).inserted {
                result.append(raw)
            }
        }
        return result
    }

    func refreshAsync(force: Bool = false) {
        let now = Date().timeIntervalSince1970
        lock.lock()
        if isRefreshing {
            lock.unlock()
            return
        }
        if !force && now - defaults.double(forKey: lastRefreshKey) < refreshInterval {
            lock.unlock()
            return
        }
        isRefreshing = true
        lock.unlock()

        queue.async { [weak self] in
            guard let self else { return }
            defer {
                self.lock.lock()
                self.isRefreshing = false
                self.lock.unlock()
            }
            self.refreshSync()
        }
    }

    /// 运行态某源探测或下载失败时，立即切换至下一个候选源并触发后台复核，避免并发请求重复超时。
    func reportOriginFailure(_ failedOrigin: String) {
        guard let normFailed = Self.normalizeOrigin(failedOrigin) else { return }
        lock.lock()
        let current = Self.normalizeOrigin(defaults.string(forKey: activeKey)) ?? Self.builtinOrigins[0]
        guard current == normFailed else {
            lock.unlock()
            return
        }
        let remote = (defaults.stringArray(forKey: remoteKey) ?? []).compactMap(Self.normalizeOrigin)
        var seen = Set<String>()
        let all = (remote + Self.builtinOrigins).filter { seen.insert($0).inserted }
        guard let nextOrigin = all.first(where: { $0 != normFailed }) else {
            lock.unlock()
            return
        }
        defaults.set(nextOrigin, forKey: activeKey)
        lock.unlock()

        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            NotificationCenter.default.post(
                name: Self.didChangeNotification,
                object: self,
                userInfo: ["origin": nextOrigin]
            )
        }
        refreshAsync(force: true)
    }

    private func refreshSync() {
        let prevOrigin = activeOrigin
        let candidates = probeOrderOrigins()
        var picked: String?
        for origin in candidates {
            if let url = URL(string: "\(origin)/healthz.txt"), probe(url: url) {
                picked = origin
                break
            }
        }
        guard let liveOrigin = picked else { return }
        defaults.set(Date().timeIntervalSince1970, forKey: lastRefreshKey)

        lock.lock()
        defaults.set(liveOrigin, forKey: activeKey)
        lock.unlock()
        if liveOrigin != prevOrigin {
            DispatchQueue.main.async {
                NotificationCenter.default.post(
                    name: Self.didChangeNotification,
                    object: self,
                    userInfo: ["origin": liveOrigin]
                )
            }
        }

        guard let endpointsURL = URL(string: "\(liveOrigin)/endpoints.json"),
              let data = fetchSync(url: endpointsURL, timeout: 6),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let rawOrigins = json["origins"] as? [String] else {
            return
        }
        let cleanOrigins = rawOrigins.compactMap(Self.normalizeOrigin)
        if !cleanOrigins.isEmpty {
            lock.lock()
            defaults.set(cleanOrigins, forKey: remoteKey)
            lock.unlock()
        }
    }

    private func probe(url: URL) -> Bool {
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
        req.httpMethod = "GET"
        req.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        let sem = DispatchSemaphore(value: 0)
        var ok = false
        let task = session.dataTask(with: req) { data, resp, err in
            defer { sem.signal() }
            if err == nil,
               let http = resp as? HTTPURLResponse,
               (200..<300).contains(http.statusCode),
               let data,
               let body = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines),
               body == "ok" {
                ok = true
            }
        }
        task.resume()
        if sem.wait(timeout: .now() + 6) == .timedOut {
            task.cancel()
        }
        return ok
    }

    private func fetchSync(url: URL, timeout: TimeInterval) -> Data? {
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: timeout)
        req.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        let sem = DispatchSemaphore(value: 0)
        var out: Data?
        let task = session.dataTask(with: req) { data, resp, err in
            defer { sem.signal() }
            if err == nil, let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode), let data {
                out = data
            }
        }
        task.resume()
        if sem.wait(timeout: .now() + timeout + 1) == .timedOut {
            task.cancel()
        }
        return out
    }

    static func normalizeOrigin(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard trimmed.lowercased().hasPrefix("https://"),
              let comps = URLComponents(string: trimmed),
              comps.scheme?.lowercased() == "https",
              comps.user == nil,
              comps.password == nil,
              let host = comps.host?.lowercased(),
              !host.isEmpty,
              comps.path.isEmpty,
              comps.query == nil,
              comps.fragment == nil else {
            return nil
        }
        let portStr = comps.port.map { ":\($0)" } ?? ""
        return "https://\(host)\(portStr)"
    }
}
