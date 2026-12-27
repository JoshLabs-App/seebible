import CryptoKit
import Foundation

/// 看到（SeeBible）iOS 终极不死壳 `pack-manifest.json` 增量热更引擎：
/// - 内置 `Bundle.main/app-pack/` 0ms 冷启读取；
/// - 沙盒 `Application Support/app-pack/` 支持 `active.json`、`bundles/<bundleId>/`、`staging/`，保留 `previousBundleId` 供懒分包兜底与回滚；
/// - 运行期绝不原地删包：仅写 `staging/`，冷启动或退入后台时原子切换；
/// - `shellProtocolVersion` 协议代际锁 + 坏包隔离黑名单 + 6 秒看门狗自愈回滚 + 30 分钟静默巡检 + 多源容灾。
final class PackStore {
    static let shared = PackStore()
    static let supportedShellProtocolVersion = 1
    static let didSwapNotification = Notification.Name("seebible.pack.didSwap")

    private let manifestName = "pack-manifest.json"
    private let previewManifestName = "pack-manifest-preview.json"
    private let defaultEntry = "index.html"
    private let checkIntervalSec: TimeInterval = 30 * 60
    private let lastCheckKey = "seebible_pack_last_check_ts"
    private let channelKey = "seebible_pack_channel"
    private let quarantineKey = "seebible_pack_quarantined_bundles"
    private let lastBuiltinIdKey = "seebible_pack_last_builtin_id"
    private let lastErrorKey = "seebible_pack_last_error"

    private let lock = NSLock()
    private let queue = DispatchQueue(label: "com.seebible.atlas.packstore", qos: .utility)
    private let rootDirectoryOverride: URL?
    private let builtinDirectoryOverride: URL?
    private let currentBuiltinIdOverride: String?
    private let originProvider: (() -> [String])?
    private let defaults: UserDefaults
    private let session: URLSession

    private var cachedSnapshot: PackSnapshot?
    private var isChecking = false
    private var periodicTimer: DispatchSourceTimer?

    struct ManifestEntry: Codable {
        let path: String
        let sha256: String
        let size: Int64
    }

    struct PackManifest: Codable {
        let schemaVersion: Int
        let shellProtocolVersion: Int?
        let hostProtocol: Int?
        let bundleId: String
        let builtAt: String?
        let entry: String
        let files: [ManifestEntry]

        var effectiveProtocolVersion: Int {
            shellProtocolVersion ?? hostProtocol ?? 1
        }

        var isCompatibleProtocol: Bool {
            schemaVersion == 1 &&
                (1...PackStore.supportedShellProtocolVersion).contains(effectiveProtocolVersion) &&
                !files.isEmpty
        }
    }

    struct ActiveRecord: Codable {
        let bundleId: String
        let installedOnBuiltinId: String
        let activatedAt: Int64
        let previousBundleId: String?
        let verified: Bool?
        let channel: String?

        var isVerified: Bool { verified ?? true }
    }

    struct PendingRecord: Codable {
        let bundleId: String
        let stagedAt: Int64?
    }

    struct PackSnapshot {
        let bundleId: String
        let entry: String
        let isHotPack: Bool
        let bundleDir: URL?
        let activeRecord: ActiveRecord?
    }

    struct PackStatus {
        let bundleId: String
        let isHotPack: Bool
        let readyToSwap: Bool
        let verified: Bool
        let channel: String
        let shellProtocolVersion: Int
        let quarantinedCount: Int
        let previousBundleId: String?
        let lastError: String?
    }

    struct CheckResult {
        let checked: Bool
        let reachable: Bool
        let updated: Bool
        let readyToSwap: Bool
        let bundleId: String
    }

    private var builtinDir: URL? {
        if let builtinDirectoryOverride { return builtinDirectoryOverride }
        return Bundle.main.resourceURL?.appendingPathComponent("app-pack", isDirectory: true)
    }

    private var rootDir: URL {
        if let rootDirectoryOverride { return rootDirectoryOverride }
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("app-pack", isDirectory: true)
    }

    private var activeJsonURL: URL { rootDir.appendingPathComponent("active.json") }
    private var bundlesDirURL: URL { rootDir.appendingPathComponent("bundles", isDirectory: true) }
    private var stagingDirURL: URL { rootDir.appendingPathComponent("staging", isDirectory: true) }
    private var pendingJsonURL: URL { stagingDirURL.appendingPathComponent("pending.json") }

    init(
        rootDir: URL? = nil,
        builtinDir: URL? = nil,
        currentBuiltinIdOverride: String? = nil,
        originProvider: (() -> [String])? = nil,
        defaults: UserDefaults = .standard,
        session: URLSession = .shared
    ) {
        self.rootDirectoryOverride = rootDir
        self.builtinDirectoryOverride = builtinDir
        self.currentBuiltinIdOverride = currentBuiltinIdOverride
        self.originProvider = originProvider
        self.defaults = defaults
        self.session = session
    }

    // MARK: - 生命周期与渠道

    func prepareOnLaunch() {
        lock.lock()
        ensureBuiltinFreshnessLocked()
        _ = commitPendingSwapLocked()
        _ = activeSnapshotLocked()
        ensureExcludedFromBackup(rootDir)
        lock.unlock()
    }

    @discardableResult
    func resetToBuiltin() -> Bool {
        lock.lock()
        let builtinId = currentBuiltinIdLocked()
        try? FileManager.default.removeItem(at: rootDir)
        cachedSnapshot = nil
        pruneQuarantineMapLocked(keepingBuiltinId: builtinId)
        var map = loadQuarantineMapLocked()
        map.removeValue(forKey: builtinId)
        defaults.set(map, forKey: quarantineKey)
        defaults.removeObject(forKey: lastErrorKey)
        defaults.set(builtinId, forKey: lastBuiltinIdKey)
        _ = activeSnapshotLocked()
        lock.unlock()
        return true
    }

    func getChannel() -> String {
        lock.lock()
        defer { lock.unlock() }
        return getChannelLocked()
    }

    @discardableResult
    func setChannel(_ raw: String) -> String {
        let next = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "preview" ? "preview" : "stable"
        lock.lock()
        let prev = getChannelLocked()
        defaults.set(next, forKey: channelKey)
        if prev != next {
            clearPendingStagingLocked()
        }
        lock.unlock()
        return next
    }

    private func getChannelLocked() -> String {
        let raw = defaults.string(forKey: channelKey)?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return raw == "preview" ? "preview" : "stable"
    }

    private func manifestFileNameLocked() -> String {
        getChannelLocked() == "preview" ? previewManifestName : manifestName
    }

    func getEntryPath() -> String {
        lock.lock()
        defer { lock.unlock() }
        return activeSnapshotLocked()?.entry ?? defaultEntry
    }

    func getStatus() -> PackStatus {
        lock.lock()
        defer { lock.unlock() }
        ensureBuiltinFreshnessLocked()
        let snap = activeSnapshotLocked()
        let pending = pendingBundleIdLocked()
        let builtinId = currentBuiltinIdLocked()
        return PackStatus(
            bundleId: snap?.bundleId ?? "builtin",
            isHotPack: snap?.isHotPack ?? false,
            readyToSwap: pending != nil,
            verified: snap?.isHotPack == true ? (snap?.activeRecord?.isVerified ?? true) : true,
            channel: getChannelLocked(),
            shellProtocolVersion: Self.supportedShellProtocolVersion,
            quarantinedCount: quarantinedBundleIdsLocked(builtinId: builtinId).count,
            previousBundleId: snap?.activeRecord?.previousBundleId,
            lastError: defaults.string(forKey: lastErrorKey)
        )
    }

    // MARK: - 健康上报与自愈回滚

    func needsBootHealthCheck() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        guard let snap = activeSnapshotLocked(), snap.isHotPack, let rec = snap.activeRecord else {
            return false
        }
        return !rec.isVerified
    }

    @discardableResult
    func markCurrentBundleHealthy() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        guard let activeData = try? Data(contentsOf: activeJsonURL),
              let current = try? JSONDecoder().decode(ActiveRecord.self, from: activeData) else {
            return false
        }
        if current.isVerified { return true }
        let next = ActiveRecord(
            bundleId: current.bundleId,
            installedOnBuiltinId: current.installedOnBuiltinId,
            activatedAt: current.activatedAt,
            previousBundleId: current.previousBundleId,
            verified: true,
            channel: current.channel
        )
        guard let encoded = try? JSONEncoder().encode(next),
              (try? encoded.write(to: activeJsonURL, options: .atomic)) != nil else {
            return false
        }
        if let snap = cachedSnapshot, snap.isHotPack, snap.bundleId == next.bundleId {
            cachedSnapshot = PackSnapshot(
                bundleId: snap.bundleId,
                entry: snap.entry,
                isHotPack: true,
                bundleDir: snap.bundleDir,
                activeRecord: next
            )
        }
        return true
    }

    @discardableResult
    func rollbackUnhealthyActiveBundle(reason: String, force: Bool = false) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        guard let activeData = try? Data(contentsOf: activeJsonURL),
              let current = try? JSONDecoder().decode(ActiveRecord.self, from: activeData) else {
            return false
        }
        guard force || !current.isVerified else { return false }

        let builtinId = currentBuiltinIdLocked()
        addQuarantinedBundleLocked(current.bundleId, builtinId: builtinId)
        defaults.set("rolled_back:\(reason)", forKey: lastErrorKey)

        let badBundleDir = bundlesDirURL.appendingPathComponent(current.bundleId, isDirectory: true)
        try? FileManager.default.removeItem(at: badBundleDir)

        let quarantined = Set(quarantinedBundleIdsLocked(builtinId: builtinId))
        if let prevId = current.previousBundleId,
           isValidId(prevId),
           prevId != current.bundleId,
           !quarantined.contains(prevId) {
            let prevDir = bundlesDirURL.appendingPathComponent(prevId, isDirectory: true)
            let prevManifestURL = prevDir.appendingPathComponent(manifestName)
            if let mData = try? Data(contentsOf: prevManifestURL),
               let prevManifest = try? JSONDecoder().decode(PackManifest.self, from: mData),
               prevManifest.bundleId == prevId,
               prevManifest.isCompatibleProtocol,
               let entryURL = resolveContainedURL(base: prevDir, rel: prevManifest.entry),
               FileManager.default.fileExists(atPath: entryURL.path) {
                let restored = ActiveRecord(
                    bundleId: prevManifest.bundleId,
                    installedOnBuiltinId: builtinId,
                    activatedAt: Int64(Date().timeIntervalSince1970 * 1000),
                    previousBundleId: nil,
                    verified: true,
                    channel: current.channel
                )
                if let encoded = try? JSONEncoder().encode(restored),
                   (try? encoded.write(to: activeJsonURL, options: .atomic)) != nil {
                    cachedSnapshot = PackSnapshot(
                        bundleId: prevManifest.bundleId,
                        entry: prevManifest.entry,
                        isHotPack: true,
                        bundleDir: prevDir,
                        activeRecord: restored
                    )
                    return true
                }
            }
        }

        try? FileManager.default.removeItem(at: activeJsonURL)
        cachedSnapshot = nil
        return true
    }

    // MARK: - 0ms 读包（active -> previous 懒分包兜底 -> builtin）

    func readFile(relPath: String) -> (Data, String)? {
        lock.lock()
        let snap = activeSnapshotLocked()
        lock.unlock()

        let fallback = snap?.entry ?? defaultEntry
        guard let clean = normalizeRelPath(relPath, fallback: fallback) else { return nil }
        let mime = Self.inferMimeType(clean)

        if let snap = snap, snap.isHotPack, let dir = snap.bundleDir {
            if let fileURL = resolveContainedURL(base: dir, rel: clean),
               let data = try? Data(contentsOf: fileURL) {
                return (data, mime)
            }
            if let prevId = snap.activeRecord?.previousBundleId,
               clean != snap.entry && clean != defaultEntry {
                let prevDir = bundlesDirURL.appendingPathComponent(prevId, isDirectory: true)
                if let prevURL = resolveContainedURL(base: prevDir, rel: clean),
                   let data = try? Data(contentsOf: prevURL) {
                    return (data, mime)
                }
            }
        }

        if let builtin = builtinDir,
           let fileURL = resolveContainedURL(base: builtin, rel: clean),
           let data = try? Data(contentsOf: fileURL) {
            return (data, mime)
        }

        return nil
    }

    // MARK: - 30 分钟后台定期巡检与增量下载

    func startPeriodicChecks() {
        lock.lock()
        if periodicTimer != nil {
            lock.unlock()
            return
        }
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + checkIntervalSec, repeating: checkIntervalSec)
        timer.setEventHandler { [weak self] in
            self?.checkUpdateAsync(force: false, retryOnUnreachable: false, completion: nil)
        }
        periodicTimer = timer
        lock.unlock()
        timer.resume()
    }

    func stopPeriodicChecks() {
        lock.lock()
        let t = periodicTimer
        periodicTimer = nil
        lock.unlock()
        t?.cancel()
    }

    func checkUpdateAsync(
        force: Bool = false,
        retryOnUnreachable: Bool = false,
        completion: ((CheckResult) -> Void)? = nil
    ) {
        let now = Date().timeIntervalSince1970
        if !force {
            let last = defaults.double(forKey: lastCheckKey)
            if now - last < checkIntervalSec {
                return
            }
        }

        queue.async { [weak self] in
            guard let self else { return }
            var result = self.performCheckSync()
            if retryOnUnreachable && !result.reachable {
                Thread.sleep(forTimeInterval: 6.0)
                result = self.performCheckSync()
            }
            completion?(result)
        }
    }

    @discardableResult
    func commitPendingSwap() -> Bool {
        lock.lock()
        let swapped = commitPendingSwapLocked()
        let swappedId = cachedSnapshot?.bundleId
        lock.unlock()
        if swapped, let swappedId {
            DispatchQueue.main.async {
                NotificationCenter.default.post(
                    name: Self.didSwapNotification,
                    object: self,
                    userInfo: ["bundleId": swappedId]
                )
            }
        }
        return swapped
    }

    private func commitPendingSwapLocked() -> Bool {
        ensureBuiltinFreshnessLocked()

        guard let pendingId = pendingBundleIdLocked(), isValidId(pendingId) else {
            try? FileManager.default.removeItem(at: pendingJsonURL)
            return false
        }

        let stagedBundle = stagingDirURL.appendingPathComponent(pendingId, isDirectory: true)
        let stagedManifestURL = stagedBundle.appendingPathComponent(manifestName)
        guard let data = try? Data(contentsOf: stagedManifestURL),
              let manifest = try? JSONDecoder().decode(PackManifest.self, from: data),
              manifest.bundleId == pendingId else {
            try? FileManager.default.removeItem(at: stagedBundle)
            try? FileManager.default.removeItem(at: pendingJsonURL)
            return false
        }

        let builtinId = currentBuiltinIdLocked()
        let quarantined = Set(quarantinedBundleIdsLocked(builtinId: builtinId))
        guard manifest.isCompatibleProtocol, !quarantined.contains(manifest.bundleId) else {
            try? FileManager.default.removeItem(at: stagedBundle)
            try? FileManager.default.removeItem(at: pendingJsonURL)
            defaults.set("rejected_swap:\(manifest.bundleId)", forKey: lastErrorKey)
            return false
        }

        for entry in manifest.files {
            guard let target = resolveContainedURL(base: stagedBundle, rel: entry.path),
                  let attrs = try? FileManager.default.attributesOfItem(atPath: target.path),
                  let fsize = attrs[.size] as? Int64,
                  fsize == entry.size else {
                return false
            }
        }
        guard let entryFile = resolveContainedURL(base: stagedBundle, rel: manifest.entry),
              FileManager.default.fileExists(atPath: entryFile.path) else {
            return false
        }

        try? FileManager.default.createDirectory(at: bundlesDirURL, withIntermediateDirectories: true)
        let destBundle = bundlesDirURL.appendingPathComponent(manifest.bundleId, isDirectory: true)
        if FileManager.default.fileExists(atPath: destBundle.path) {
            try? FileManager.default.removeItem(at: destBundle)
        }

        do {
            try FileManager.default.moveItem(at: stagedBundle, to: destBundle)
        } catch {
            return false
        }

        let prevHotId = activeSnapshotLocked()
            .flatMap { ($0.isHotPack && $0.bundleId != manifest.bundleId && !quarantined.contains($0.bundleId)) ? $0.bundleId : nil }

        let record = ActiveRecord(
            bundleId: manifest.bundleId,
            installedOnBuiltinId: builtinId,
            activatedAt: Int64(Date().timeIntervalSince1970 * 1000),
            previousBundleId: prevHotId,
            verified: false,
            channel: getChannelLocked()
        )
        guard let encoded = try? JSONEncoder().encode(record) else {
            return false
        }
        do {
            try FileManager.default.createDirectory(at: rootDir, withIntermediateDirectories: true)
            ensureExcludedFromBackup(rootDir)
            try encoded.write(to: activeJsonURL, options: .atomic)
        } catch {
            return false
        }
        try? FileManager.default.removeItem(at: pendingJsonURL)
        cachedSnapshot = PackSnapshot(
            bundleId: manifest.bundleId,
            entry: manifest.entry,
            isHotPack: true,
            bundleDir: destBundle,
            activeRecord: record
        )
        var keepIds: Set<String> = [manifest.bundleId]
        if let prevHotId { keepIds.insert(prevHotId) }
        pruneOldBundlesLocked(keeping: keepIds)
        pruneStagingLocked()
        return true
    }

    func performCheckSync() -> CheckResult {
        lock.lock()
        if isChecking {
            let statusBundle = cachedSnapshot?.bundleId ?? "builtin"
            let ready = pendingBundleIdLocked() != nil
            lock.unlock()
            return CheckResult(checked: false, reachable: true, updated: false, readyToSwap: ready, bundleId: statusBundle)
        }
        isChecking = true
        ensureBuiltinFreshnessLocked()
        let currentSnap = activeSnapshotLocked()
        let manifestFile = manifestFileNameLocked()
        let builtinId = currentBuiltinIdLocked()
        let quarantined = Set(quarantinedBundleIdsLocked(builtinId: builtinId))
        lock.unlock()

        defer {
            lock.lock()
            isChecking = false
            lock.unlock()
        }

        let currentId = currentSnap?.bundleId ?? "builtin"
        let origins = resolveCandidateOrigins()
        let bust = Int(Date().timeIntervalSince1970)
        var fetched: (manifestData: Data, manifest: PackManifest, origin: String)?

        for origin in origins {
            guard let remoteURL = URL(string: "\(origin)/\(manifestFile)?t=\(bust)") else { continue }
            var req = URLRequest(url: remoteURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
            req.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
            guard let data = fetchSync(request: req),
                  let manifest = try? JSONDecoder().decode(PackManifest.self, from: data),
                  isValidId(manifest.bundleId) else {
                continue
            }
            fetched = (data, manifest, origin)
            break
        }

        defaults.set(Date().timeIntervalSince1970, forKey: lastCheckKey)

        guard let (manifestData, remoteManifest, preferredOrigin) = fetched else {
            defaults.set("manifest_unreachable", forKey: lastErrorKey)
            return CheckResult(checked: true, reachable: false, updated: false, readyToSwap: pendingBundleIdSafe() != nil, bundleId: currentId)
        }

        defaults.removeObject(forKey: lastErrorKey)

        guard remoteManifest.isCompatibleProtocol else {
            lock.lock()
            clearPendingStagingLocked()
            lock.unlock()
            defaults.set("incompatible_protocol:\(remoteManifest.effectiveProtocolVersion)", forKey: lastErrorKey)
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
        }

        if quarantined.contains(remoteManifest.bundleId) {
            lock.lock()
            clearPendingStagingLocked()
            lock.unlock()
            defaults.set("quarantined:\(remoteManifest.bundleId)", forKey: lastErrorKey)
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
        }

        if remoteManifest.bundleId == currentId {
            lock.lock()
            clearPendingStagingLocked()
            lock.unlock()
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
        }

        if pendingBundleIdSafe() == remoteManifest.bundleId {
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: true, bundleId: remoteManifest.bundleId)
        }

        let stagedDir = stagingDirURL.appendingPathComponent(remoteManifest.bundleId, isDirectory: true)
        lock.lock()
        var keepStaging: Set<String> = [remoteManifest.bundleId]
        if let currentPending = pendingBundleIdLocked() {
            keepStaging.insert(currentPending)
        }
        pruneStagingLocked(keeping: keepStaging)
        lock.unlock()
        do {
            try FileManager.default.createDirectory(at: stagedDir, withIntermediateDirectories: true)
            ensureExcludedFromBackup(rootDir)
        } catch {
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
        }

        let localDir = currentSnap?.isHotPack == true ? currentSnap?.bundleDir : builtinDir
        let prevDir = currentSnap?.activeRecord?.previousBundleId.map { bundlesDirURL.appendingPathComponent($0, isDirectory: true) }
        let orderedOrigins = [preferredOrigin] + origins.filter { $0 != preferredOrigin }

        for entry in remoteManifest.files {
            guard let dst = resolveContainedURL(base: stagedDir, rel: entry.path) else {
                try? FileManager.default.removeItem(at: stagedDir)
                return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
            }
            try? FileManager.default.createDirectory(at: dst.deletingLastPathComponent(), withIntermediateDirectories: true)

            // 断点续传优先检查 stagedDir 内已下好的完好文件
            if isVerifiedDiskFile(dst, entry: entry) {
                continue
            }

            if copyIfVerified(fromDirs: [localDir, prevDir, builtinDir], rel: entry.path, entry: entry, to: dst) {
                continue
            }

            var downloadedOK = false
            for origin in orderedOrigins {
                guard let fileURL = encodedRemoteFileURL(origin: origin, relPath: entry.path),
                      let downloaded = fetchSync(request: URLRequest(url: fileURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)),
                      Int64(downloaded.count) == entry.size,
                      sha256Hex(downloaded) == entry.sha256.lowercased() else {
                    continue
                }
                do {
                    try downloaded.write(to: dst, options: .atomic)
                    downloadedOK = true
                    break
                } catch {
                    continue
                }
            }

            if !downloadedOK {
                // 保留已成功下载的 stagedDir 文件，下次检查自动断点续传
                defaults.set("file_failed:\(entry.path)", forKey: lastErrorKey)
                return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
            }
        }

        let stagedManifestURL = stagedDir.appendingPathComponent(manifestName)
        do {
            try manifestData.write(to: stagedManifestURL, options: .atomic)
            let pending = PendingRecord(bundleId: remoteManifest.bundleId, stagedAt: Int64(Date().timeIntervalSince1970 * 1000))
            let pendingData = try JSONEncoder().encode(pending)
            try FileManager.default.createDirectory(at: stagingDirURL, withIntermediateDirectories: true)
            try pendingData.write(to: pendingJsonURL, options: .atomic)
        } catch {
            try? FileManager.default.removeItem(at: stagedDir)
            return CheckResult(checked: true, reachable: true, updated: false, readyToSwap: false, bundleId: currentId)
        }

        if preferredOrigin != origins.first {
            EndpointsStore.shared.refreshAsync(force: true)
        }

        return CheckResult(checked: true, reachable: true, updated: true, readyToSwap: true, bundleId: remoteManifest.bundleId)
    }

    private func resolveCandidateOrigins() -> [String] {
        if let originProvider {
            let custom = originProvider().compactMap(EndpointsStore.normalizeOrigin)
            if !custom.isEmpty { return custom }
        }
        return EndpointsStore.shared.candidateOrigins()
    }

    private func encodedRemoteFileURL(origin: String, relPath: String) -> URL? {
        let encoded = relPath
            .split(separator: "/")
            .map { seg in
                String(seg).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? String(seg)
            }
            .joined(separator: "/")
        return URL(string: "\(origin)/\(encoded)")
    }

    private func isVerifiedDiskFile(_ fileURL: URL, entry: ManifestEntry) -> Bool {
        guard let data = try? Data(contentsOf: fileURL),
              Int64(data.count) == entry.size,
              sha256Hex(data) == entry.sha256.lowercased() else {
            return false
        }
        return true
    }

    private func clearPendingStagingLocked() {
        try? FileManager.default.removeItem(at: pendingJsonURL)
        pruneStagingLocked(keeping: [])
    }

    private func ensureExcludedFromBackup(_ dir: URL) {
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var target = dir
        var rv = URLResourceValues()
        rv.isExcludedFromBackup = true
        try? target.setResourceValues(rv)
    }

    private func pruneStagingLocked(keeping keepBundleIds: Set<String> = []) {
        guard let items = try? FileManager.default.contentsOfDirectory(at: stagingDirURL, includingPropertiesForKeys: nil) else { return }
        for item in items {
            let name = item.lastPathComponent
            if name == "pending.json" { continue }
            if keepBundleIds.contains(name) { continue }
            try? FileManager.default.removeItem(at: item)
        }
    }

    private func copyIfVerified(fromDirs: [URL?], rel: String, entry: ManifestEntry, to dst: URL) -> Bool {
        let expectedSha = entry.sha256.lowercased()
        for baseOpt in fromDirs {
            guard let base = baseOpt,
                  let candidate = resolveContainedURL(base: base, rel: rel),
                  let data = try? Data(contentsOf: candidate),
                  Int64(data.count) == entry.size,
                  sha256Hex(data) == expectedSha else {
                continue
            }
            if (try? data.write(to: dst, options: .atomic)) != nil {
                return true
            }
        }
        return false
    }

    private func fetchSync(request: URLRequest) -> Data? {
        let sem = DispatchSemaphore(value: 0)
        var resultData: Data?
        var req = request
        req.setValue("1", forHTTPHeaderField: "X-PackStore")
        let task = session.dataTask(with: req) { data, response, error in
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
        if sem.wait(timeout: .now() + 25) == .timedOut {
            task.cancel()
        }
        return resultData
    }

    // MARK: - 内部状态与黑名单

    private func currentBuiltinIdLocked() -> String {
        if let currentBuiltinIdOverride, !currentBuiltinIdOverride.isEmpty {
            return currentBuiltinIdOverride
        }
        let info = Bundle.main.infoDictionary ?? [:]
        let shortVer = (info["CFBundleShortVersionString"] as? String) ?? "0"
        let buildVer = (info["CFBundleVersion"] as? String) ?? "0"
        let builtinVer = readBuiltinManifest()?.bundleId ?? "none"
        return "\(shortVer)+\(buildVer):\(builtinVer)"
    }

    private func ensureBuiltinFreshnessLocked() {
        let builtinId = currentBuiltinIdLocked()
        let recordedBuiltin = defaults.string(forKey: lastBuiltinIdKey)
        let activeMismatch: Bool = {
            guard let activeData = try? Data(contentsOf: activeJsonURL),
                  let active = try? JSONDecoder().decode(ActiveRecord.self, from: activeData) else {
                return false
            }
            return active.installedOnBuiltinId != builtinId
        }()
        if (recordedBuiltin != nil && recordedBuiltin != builtinId) || activeMismatch {
            try? FileManager.default.removeItem(at: rootDir)
            cachedSnapshot = nil
            pruneQuarantineMapLocked(keepingBuiltinId: builtinId)
        }
        if recordedBuiltin != builtinId {
            defaults.set(builtinId, forKey: lastBuiltinIdKey)
        }
    }

    private func loadQuarantineMapLocked() -> [String: [String]] {
        (defaults.dictionary(forKey: quarantineKey) as? [String: [String]]) ?? [:]
    }

    private func quarantinedBundleIdsLocked(builtinId: String) -> [String] {
        loadQuarantineMapLocked()[builtinId] ?? []
    }

    private func addQuarantinedBundleLocked(_ bundleId: String, builtinId: String) {
        var map = loadQuarantineMapLocked()
        var list = map[builtinId] ?? []
        if !list.contains(bundleId) {
            list.append(bundleId)
            if list.count > 20 { list.removeFirst(list.count - 20) }
        }
        map[builtinId] = list
        defaults.set(map, forKey: quarantineKey)
    }

    private func pruneQuarantineMapLocked(keepingBuiltinId builtinId: String) {
        var map = loadQuarantineMapLocked()
        let kept = map[builtinId]
        map.removeAll()
        if let kept { map[builtinId] = kept }
        defaults.set(map, forKey: quarantineKey)
    }

    private func activeSnapshotLocked() -> PackSnapshot? {
        if let snap = cachedSnapshot { return snap }

        let builtinId = currentBuiltinIdLocked()
        let quarantined = Set(quarantinedBundleIdsLocked(builtinId: builtinId))

        if let activeData = try? Data(contentsOf: activeJsonURL),
           let active = try? JSONDecoder().decode(ActiveRecord.self, from: activeData),
           isValidId(active.bundleId),
           !quarantined.contains(active.bundleId) {
            let dir = bundlesDirURL.appendingPathComponent(active.bundleId, isDirectory: true)
            let manifestURL = dir.appendingPathComponent(manifestName)
            if let data = try? Data(contentsOf: manifestURL),
               let manifest = try? JSONDecoder().decode(PackManifest.self, from: data),
               manifest.bundleId == active.bundleId,
               manifest.isCompatibleProtocol,
               let entryURL = resolveContainedURL(base: dir, rel: manifest.entry),
               FileManager.default.fileExists(atPath: entryURL.path) {
                let snap = PackSnapshot(
                    bundleId: manifest.bundleId,
                    entry: manifest.entry,
                    isHotPack: true,
                    bundleDir: dir,
                    activeRecord: active
                )
                cachedSnapshot = snap
                return snap
            }
        }

        if let builtin = readBuiltinManifest() {
            let snap = PackSnapshot(
                bundleId: builtin.bundleId,
                entry: builtin.entry,
                isHotPack: false,
                bundleDir: builtinDir,
                activeRecord: nil
            )
            cachedSnapshot = snap
            return snap
        }

        return PackSnapshot(
            bundleId: "builtin",
            entry: defaultEntry,
            isHotPack: false,
            bundleDir: builtinDir,
            activeRecord: nil
        )
    }

    private func readBuiltinManifest() -> PackManifest? {
        guard let dir = builtinDir else { return nil }
        let url = dir.appendingPathComponent(manifestName)
        guard let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(PackManifest.self, from: data)
    }

    private func pendingBundleIdSafe() -> String? {
        lock.lock()
        defer { lock.unlock() }
        return pendingBundleIdLocked()
    }

    private func pendingBundleIdLocked() -> String? {
        guard let data = try? Data(contentsOf: pendingJsonURL),
              let rec = try? JSONDecoder().decode(PendingRecord.self, from: data),
              isValidId(rec.bundleId) else {
            return nil
        }
        let manifestURL = stagingDirURL
            .appendingPathComponent(rec.bundleId, isDirectory: true)
            .appendingPathComponent(manifestName)
        return FileManager.default.fileExists(atPath: manifestURL.path) ? rec.bundleId : nil
    }

    private func pruneOldBundlesLocked(keeping keepIds: Set<String>) {
        guard let items = try? FileManager.default.contentsOfDirectory(at: bundlesDirURL, includingPropertiesForKeys: nil) else { return }
        for item in items where !keepIds.contains(item.lastPathComponent) {
            try? FileManager.default.removeItem(at: item)
        }
    }

    // MARK: - 通用安全深链与工具函数

    static func sanitizeDeepLinkRoute(_ rawUrl: String) -> String? {
        let trimmed = rawUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return nil }
        if trimmed.hasPrefix("/") {
            return sanitizeRelativeRoute(trimmed)
        }
        guard let comps = URLComponents(string: trimmed),
              let scheme = comps.scheme?.lowercased() else {
            return nil
        }
        switch scheme {
        case "seebible":
            if comps.host?.lowercased() == "open",
               let routeParam = comps.queryItems?.first(where: { $0.name == "route" })?.value,
               !routeParam.isEmpty {
                return sanitizeRelativeRoute(routeParam)
            }
            let path = comps.path.isEmpty ? "/" : comps.path
            let query = comps.percentEncodedQuery.map { "?\($0)" } ?? ""
            let frag = comps.percentEncodedFragment.map { "#\($0)" } ?? ""
            return sanitizeRelativeRoute("\(path)\(query)\(frag)")
        case "https", "http":
            let path = comps.path.isEmpty ? "/" : comps.path
            let query = comps.percentEncodedQuery.map { "?\($0)" } ?? ""
            let frag = comps.percentEncodedFragment.map { "#\($0)" } ?? ""
            return sanitizeRelativeRoute("\(path)\(query)\(frag)")
        default:
            return nil
        }
    }

    private static func sanitizeRelativeRoute(_ candidate: String) -> String? {
        let clean = candidate.trimmingCharacters(in: .whitespacesAndNewlines)
        guard clean.hasPrefix("/"), !clean.hasPrefix("//") else { return nil }
        if clean.contains("\r") || clean.contains("\n") || clean.contains("\\") || clean.contains("\0") {
            return nil
        }
        if clean.lowercased().contains("javascript:") { return nil }
        let pathOnly = clean.split(separator: "?", maxSplits: 1).first
            .flatMap { $0.split(separator: "#", maxSplits: 1).first }
            .map(String.init) ?? clean
        if pathOnly.split(separator: "/").contains("..") { return nil }
        return clean
    }

    private func isValidId(_ id: String) -> Bool {
        !id.isEmpty && id.count <= 96 && !id.contains("..") &&
            id.allSatisfy { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" || $0 == "." }
    }

    private func normalizeRelPath(_ raw: String, fallback: String) -> String? {
        let stripped = raw.split(separator: "?", maxSplits: 1).first.map(String.init) ?? raw
        let trimmed = stripped.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        let chosen = trimmed.isEmpty ? fallback : trimmed
        if chosen.contains("..") || chosen.contains("\\") { return nil }
        return chosen
    }

    private func resolveContainedURL(base: URL, rel: String) -> URL? {
        let candidate = base.appendingPathComponent(rel).standardizedFileURL
        let baseStd = base.standardizedFileURL.path
        if candidate.path.hasPrefix(baseStd + "/") || candidate.path == baseStd {
            return candidate
        }
        return nil
    }

    private func sha256Hex(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    static func inferMimeType(_ relPath: String) -> String {
        let ext = (relPath as NSString).pathExtension.lowercased()
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "webp": return "image/webp"
        case "jpg", "jpeg": return "image/jpeg"
        case "ico": return "image/x-icon"
        case "wasm": return "application/wasm"
        case "bin": return "application/octet-stream"
        case "glb": return "model/gltf-binary"
        case "gltf": return "model/gltf+json"
        case "mp3": return "audio/mpeg"
        case "m4a": return "audio/mp4"
        case "ogg": return "audio/ogg"
        case "wav": return "audio/wav"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        default: return "application/octet-stream"
        }
    }
}
