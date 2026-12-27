import CryptoKit
import Foundation
import Network

/// 扩展资源整本离线（D-334 / O-31）：
/// - Wi-Fi / 不计流量网络下后台静默按 `dlc-manifest.json` 下载全部扩展资源；
/// - 任何网络下启动/切回前台先比对远端清单，删除远端已删文件并立刻作废 sha256 变更的本地旧文件；
/// - 仅在满足 `isUnmetered`（非蜂窝计费、非省流量模式）时顺序下载并校验 SHA-256；
/// - 未命中本机时交由 `PackSchemeHandler` 透明回源 `https://kd.askbible.me/...`。
final class DlcStore {
    static let shared = DlcStore()

    private let lock = NSLock()
    private let queue = DispatchQueue(label: "com.seebible.atlas.dlcstore", qos: .utility)
    private let monitorQueue = DispatchQueue(label: "com.seebible.atlas.dlcmonitor", qos: .utility)
    private let minFreeBytes: Int64 = 500 * 1024 * 1024
    private var monitor: NWPathMonitor?
    private var isUnmetered = false
    private var isSyncing = false
    private var lowStoragePaused = false
    private var totalRemoteCount = 0
    private var index: [String: String] = [:]

    private struct DlcEntry: Decodable {
        let path: String
        let sha256: String
        let size: Int64?
    }

    private struct DlcManifest: Decodable {
        let files: [DlcEntry]
    }

    private var rootDir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("dlc", isDirectory: true)
    }

    private var filesDir: URL { rootDir.appendingPathComponent("files", isDirectory: true) }
    private var indexFileURL: URL { rootDir.appendingPathComponent("index.json") }

    private init() {}

    func prepareOnLaunch() {
        ensureExcludedFromBackup(rootDir)
        loadIndexFromDisk()
        startNetworkMonitor()
    }

    func getStatusJson() -> String {
        lock.lock()
        let cachedCount = index.count
        let totalCount = totalRemoteCount
        let syncing = isSyncing
        let lowStorage = lowStoragePaused
        let unmetered = isUnmetered
        lock.unlock()

        let dict: [String: Any] = [
            "cachedCount": cachedCount,
            "totalCount": totalCount,
            "syncing": syncing,
            "lowStoragePaused": lowStorage,
            "unmetered": unmetered,
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let str = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return str
    }

    func clearCache() {
        lock.lock()
        index = [:]
        lowStoragePaused = false
        lock.unlock()
        try? FileManager.default.removeItem(at: filesDir)
        try? FileManager.default.removeItem(at: indexFileURL)
    }

    /// 读取本机已校验的扩展文件；未命中返回 nil，交由回源代理
    func readFile(relPath: String) -> (Data, String)? {
        guard let clean = normalizeRelPath(relPath) else { return nil }
        lock.lock()
        let hasEntry = index[clean] != nil
        lock.unlock()
        guard hasEntry,
              let fileURL = resolveContainedURL(base: filesDir, rel: clean),
              let data = try? Data(contentsOf: fileURL) else {
            return nil
        }
        return (data, PackStore.inferMimeType(clean))
    }

    func syncInBackground() {
        lock.lock()
        if isSyncing {
            lock.unlock()
            return
        }
        isSyncing = true
        lock.unlock()

        queue.async { [weak self] in
            guard let self else { return }
            defer {
                self.lock.lock()
                self.isSyncing = false
                self.lock.unlock()
            }
            self.performSync()
        }
    }

    private func startNetworkMonitor() {
        lock.lock()
        let alreadyStarted = monitor != nil
        lock.unlock()
        if alreadyStarted { return }

        let mon = NWPathMonitor()
        mon.pathUpdateHandler = { [weak self] path in
            guard let self else { return }
            let unmetered = path.status == .satisfied && !path.isExpensive && !path.isConstrained
            self.lock.lock()
            let becameUnmetered = !self.isUnmetered && unmetered
            self.isUnmetered = unmetered
            self.lock.unlock()
            if becameUnmetered {
                self.syncInBackground()
            }
        }
        lock.lock()
        monitor = mon
        lock.unlock()
        mon.start(queue: monitorQueue)
    }

    private func currentUnmetered() -> Bool {
        lock.lock()
        let val = isUnmetered
        lock.unlock()
        return val
    }

    private func loadIndexFromDisk() {
        guard let data = try? Data(contentsOf: indexFileURL),
              let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: String] else {
            return
        }
        lock.lock()
        index = parsed
        lock.unlock()
    }

    private func saveIndex(_ next: [String: String]) {
        lock.lock()
        index = next
        lock.unlock()
        guard let encoded = try? JSONSerialization.data(withJSONObject: next) else { return }
        try? FileManager.default.createDirectory(at: rootDir, withIntermediateDirectories: true)
        ensureExcludedFromBackup(rootDir)
        let tmp = rootDir.appendingPathComponent("index.json.tmp")
        do {
            try encoded.write(to: tmp, options: .atomic)
            if FileManager.default.fileExists(atPath: indexFileURL.path) {
                _ = try? FileManager.default.replaceItemAt(indexFileURL, withItemAt: tmp)
            } else {
                try FileManager.default.moveItem(at: tmp, to: indexFileURL)
            }
        } catch {
            try? FileManager.default.removeItem(at: tmp)
        }
    }

    private func performSync() {
        let origins = EndpointsStore.shared.candidateOrigins()
        var fetchedManifest: (Data, DlcManifest, String)?
        for origin in origins {
            guard let url = URL(string: "\(origin)/dlc-manifest.json") else { continue }
            var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
            req.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
            if let body = fetchSync(request: req),
               let parsed = try? JSONDecoder().decode(DlcManifest.self, from: body) {
                fetchedManifest = (body, parsed, origin)
                break
            }
        }
        guard let (_, manifest, preferredOrigin) = fetchedManifest else {
            return
        }

        var remote: [String: String] = [:]
        var orderedPaths: [String] = []
        for entry in manifest.files {
            guard let clean = normalizeRelPath(entry.path) else { continue }
            let sha = entry.sha256.lowercased()
            guard sha.count == 64 else { continue }
            remote[clean] = sha
            orderedPaths.append(clean)
        }
        lock.lock()
        totalRemoteCount = orderedPaths.count
        lock.unlock()

        lock.lock()
        var next = index
        lock.unlock()

        var mutated = false
        for existingPath in Array(next.keys) {
            let remoteSha = remote[existingPath]
            if remoteSha == nil || remoteSha != next[existingPath] {
                if let obsoleteURL = resolveContainedURL(base: filesDir, rel: existingPath) {
                    try? FileManager.default.removeItem(at: obsoleteURL)
                }
                next.removeValue(forKey: existingPath)
                mutated = true
            }
        }
        if mutated {
            saveIndex(next)
        }

        guard currentUnmetered() else { return }
        guard hasEnoughDiskSpace() else {
            lock.lock()
            lowStoragePaused = true
            lock.unlock()
            return
        }
        lock.lock()
        lowStoragePaused = false
        lock.unlock()

        let orderedOrigins = [preferredOrigin] + origins.filter { $0 != preferredOrigin }
        var done = 0
        for rel in orderedPaths {
            guard let expectedSha = remote[rel] else { continue }
            if next[rel] == expectedSha { continue }
            if !currentUnmetered() { break }
            if done % 20 == 0 && !hasEnoughDiskSpace() {
                lock.lock()
                lowStoragePaused = true
                lock.unlock()
                break
            }

            guard let dest = resolveContainedURL(base: filesDir, rel: rel) else {
                continue
            }
            for origin in orderedOrigins {
                guard let remoteURL = encodedRemoteURL(origin: origin, relPath: rel) else { continue }
                if downloadAndVerify(url: remoteURL, dest: dest, expectedSha: expectedSha) {
                    next[rel] = expectedSha
                    done += 1
                    if done % 50 == 0 {
                        saveIndex(next)
                    }
                    break
                }
            }
        }
        if done > 0 {
            saveIndex(next)
        }
    }

    private func encodedRemoteURL(origin: String, relPath: String) -> URL? {
        let encoded = relPath
            .split(separator: "/")
            .map { seg in
                String(seg).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? String(seg)
            }
            .joined(separator: "/")
        return URL(string: "\(origin)/\(encoded)")
    }

    private func downloadAndVerify(url: URL, dest: FileManagerURL, expectedSha: String) -> Bool {
        let req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 45)
        guard let data = fetchSync(request: req) else { return false }
        let digest = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
        guard digest == expectedSha else { return false }

        let parent = dest.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: parent, withIntermediateDirectories: true)
        let tmp = parent.appendingPathComponent("\(dest.lastPathComponent).tmp")
        do {
            try data.write(to: tmp, options: .atomic)
            if FileManager.default.fileExists(atPath: dest.path) {
                _ = try FileManager.default.replaceItemAt(dest, withItemAt: tmp)
            } else {
                try FileManager.default.moveItem(at: tmp, to: dest)
            }
            return true
        } catch {
            try? FileManager.default.removeItem(at: tmp)
            return false
        }
    }

    private func fetchSync(request: URLRequest) -> Data? {
        let sem = DispatchSemaphore(value: 0)
        var resultData: Data?
        let task = URLSession.shared.dataTask(with: request) { data, response, error in
            defer { sem.signal() }
            guard error == nil,
                  let http = response as? HTTPURLResponse,
                  (200..<300).contains(http.statusCode),
                  let data else {
                return
            }
            resultData = data
        }
        task.resume()
        if sem.wait(timeout: .now() + 45) == .timedOut {
            task.cancel()
        }
        return resultData
    }

    private func ensureExcludedFromBackup(_ dir: URL) {
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var target = dir
        var rv = URLResourceValues()
        rv.isExcludedFromBackup = true
        try? target.setResourceValues(rv)
    }

    private func hasEnoughDiskSpace() -> Bool {
        let probeURL = FileManager.default.fileExists(atPath: rootDir.path)
            ? rootDir
            : (FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first ?? rootDir)
        if let vals = try? probeURL.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]),
           let importantAvail = vals.volumeAvailableCapacityForImportantUsage {
            return importantAvail >= minFreeBytes
        }
        if let vals = try? probeURL.resourceValues(forKeys: [.volumeAvailableCapacityKey]),
           let avail = vals.volumeAvailableCapacity {
            return Int64(avail) >= minFreeBytes
        }
        return true
    }

    private func normalizeRelPath(_ raw: String) -> String? {
        let stripped = raw.split(separator: "?", maxSplits: 1).first.map(String.init) ?? raw
        let trimmed = stripped.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        if trimmed.isEmpty || trimmed.contains("..") || trimmed.contains("\\") {
            return nil
        }
        return trimmed
    }

    private func resolveContainedURL(base: URL, rel: String) -> URL? {
        let candidate = base.appendingPathComponent(rel).standardizedFileURL
        let baseStd = base.standardizedFileURL.path
        if candidate.path.hasPrefix(baseStd + "/") {
            return candidate
        }
        return nil
    }
}

private typealias FileManagerURL = URL
