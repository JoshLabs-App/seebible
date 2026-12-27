import CryptoKit
import Foundation

private func fail(_ msg: String) -> Never {
    fputs("FAIL: \(msg)\n", stderr)
    exit(1)
}

private func assertTrue(_ cond: Bool, _ msg: String) {
    if !cond { fail(msg) }
}

private func sha256Hex(_ data: Data) -> String {
    SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
}

private func makeBundleFiles(
    in dir: URL,
    bundleId: String,
    shellProtocolVersion: Int,
    hostProtocol: Int = 1,
    filesMap: [String: String]
) throws -> Data {
    let fm = FileManager.default
    try fm.createDirectory(at: dir, withIntermediateDirectories: true)
    var entries: [[String: Any]] = []
    for (rel, content) in filesMap.sorted(by: { $0.key < $1.key }) {
        let fileURL = dir.appendingPathComponent(rel)
        try fm.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        let data = Data(content.utf8)
        try data.write(to: fileURL)
        entries.append([
            "path": rel,
            "size": data.count,
            "sha256": sha256Hex(data),
        ])
    }
    let manifestObj: [String: Any] = [
        "schemaVersion": 1,
        "shellProtocolVersion": shellProtocolVersion,
        "hostProtocol": hostProtocol,
        "entry": "index.html",
        "bundleId": bundleId,
        "builtAt": "2026-12-09T12:00:00Z",
        "files": entries,
    ]
    let manifestData = try JSONSerialization.data(withJSONObject: manifestObj, options: [.sortedKeys])
    try manifestData.write(to: dir.appendingPathComponent("pack-manifest.json"))
    return manifestData
}

private final class StubURLProtocol: URLProtocol {
    static var handler: ((URLRequest) -> (Int, Data))?

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        let (code, body) = Self.handler?(request) ?? (404, Data())
        let resp = HTTPURLResponse(
            url: request.url ?? URL(string: "https://kd.askbible.me")!,
            statusCode: code,
            httpVersion: "HTTP/1.1",
            headerFields: nil
        )!
        client?.urlProtocol(self, didReceive: resp, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: body)
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}

@main
struct PackStoreTestRunner {
    static func main() throws {
        let fm = FileManager.default
        let tempRoot = fm.temporaryDirectory.appendingPathComponent("seebible-packstore-test-\(UUID().uuidString)", isDirectory: true)
        defer { try? fm.removeItem(at: tempRoot) }

        let builtinDir = tempRoot.appendingPathComponent("builtin", isDirectory: true)
        let sandboxDir = tempRoot.appendingPathComponent("sandbox", isDirectory: true)
        let remoteDir = tempRoot.appendingPathComponent("remote", isDirectory: true)

        _ = try makeBundleFiles(
            in: builtinDir,
            bundleId: "builtin_v1",
            shellProtocolVersion: 1,
            filesMap: [
                "index.html": "<html>builtin</html>",
                "assets/shared.js": "console.log('shared');",
            ]
        )

        let defaultsSuite = "seebible.test.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: defaultsSuite)!
        defer { defaults.removePersistentDomain(forName: defaultsSuite) }

        let sessionCfg = URLSessionConfiguration.ephemeral
        sessionCfg.protocolClasses = [StubURLProtocol.self]
        let session = URLSession(configuration: sessionCfg)

        // 1. 增量拉取并复用未变文件 -> 原子晋升 -> 置 verified=false
        let v2RemoteDir = remoteDir.appendingPathComponent("v2", isDirectory: true)
        let v2ManifestData = try makeBundleFiles(
            in: v2RemoteDir,
            bundleId: "bundle_v2",
            shellProtocolVersion: 1,
            filesMap: [
                "index.html": "<html>v2</html>",
                "assets/shared.js": "console.log('shared');",
                "assets/v2-chunk.js": "console.log('v2-only');",
            ]
        )

        var requestedPaths: [String] = []
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            requestedPaths.append(p)
            if p == "pack-manifest.json" { return (200, v2ManifestData) }
            let fileURL = v2RemoteDir.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }

        let store = PackStore(
            rootDir: sandboxDir,
            builtinDir: builtinDir,
            currentBuiltinIdOverride: "1.1.0+2:builtin_v1",
            originProvider: { ["https://kd.askbible.me"] },
            defaults: defaults,
            session: session
        )
        store.prepareOnLaunch()

        let r1 = store.performCheckSync()
        assertTrue(r1.reachable && r1.updated && r1.readyToSwap && r1.bundleId == "bundle_v2", "Case 1 check failed")
        assertTrue(!requestedPaths.contains("assets/shared.js"), "Case 1 did not reuse identical shared.js")
        assertTrue(store.commitPendingSwap(), "Case 1 commitPendingSwap failed")
        assertTrue(store.needsBootHealthCheck(), "Case 1 expected unverified bundle")
        assertTrue(store.markCurrentBundleHealthy(), "Case 1 markCurrentBundleHealthy failed")
        assertTrue(!store.needsBootHealthCheck(), "Case 1 expected verified bundle")

        // 2. 切第三代并保留 previous/ 供懒分包兜底
        let v3RemoteDir = remoteDir.appendingPathComponent("v3", isDirectory: true)
        let v3ManifestData = try makeBundleFiles(
            in: v3RemoteDir,
            bundleId: "bundle_v3",
            shellProtocolVersion: 1,
            filesMap: [
                "index.html": "<html>v3</html>",
                "assets/shared.js": "console.log('shared');",
            ]
        )
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if p == "pack-manifest.json" { return (200, v3ManifestData) }
            let fileURL = v3RemoteDir.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }
        let r2 = store.performCheckSync()
        assertTrue(r2.readyToSwap && r2.bundleId == "bundle_v3", "Case 2 check v3 failed")
        assertTrue(store.commitPendingSwap(), "Case 2 commit v3 failed")
        let fallbackPrev = store.readFile(relPath: "assets/v2-chunk.js")
        assertTrue(fallbackPrev != nil && String(data: fallbackPrev!.0, encoding: .utf8) == "console.log('v2-only');", "Case 2 previous fallback failed")

        // 3. 看门狗超时自动回滚至 previous (bundle_v2) 并拉黑 bundle_v3
        assertTrue(store.needsBootHealthCheck(), "Case 3 v3 should need boot health check")
        assertTrue(store.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout"), "Case 3 rollback failed")
        let stAfterRollback = store.getStatus()
        assertTrue(stAfterRollback.bundleId == "bundle_v2", "Case 3 expected rollback to bundle_v2, got \(stAfterRollback.bundleId)")
        assertTrue(stAfterRollback.verified && stAfterRollback.quarantinedCount == 1, "Case 3 expected verified=true and quarantinedCount=1")

        // 已拉黑的 v3 不得再下载
        let rQuarantined = store.performCheckSync()
        assertTrue(!rQuarantined.updated && !rQuarantined.readyToSwap, "Case 3 quarantined bundle should be skipped")

        // 4. markCurrentBundleHealthy 后非强制回滚不再触发
        assertTrue(!store.rollbackUnhealthyActiveBundle(reason: "noop", force: false), "Case 4 verified bundle should not rollback unless forced")

        // 5. 高 shellProtocolVersion (2 > 1) 安全跳过
        let v4FutureDir = remoteDir.appendingPathComponent("v4", isDirectory: true)
        let v4ManifestData = try makeBundleFiles(
            in: v4FutureDir,
            bundleId: "bundle_v4_future",
            shellProtocolVersion: 2,
            hostProtocol: 2,
            filesMap: ["index.html": "<html>v4</html>"]
        )
        StubURLProtocol.handler = { _ in (200, v4ManifestData) }
        let rFuture = store.performCheckSync()
        assertTrue(rFuture.reachable && !rFuture.updated && !rFuture.readyToSwap, "Case 5 high protocol version must be skipped")

        // 6. 重装新版原生壳自动清沙盒并清黑名单
        let upgradedStore = PackStore(
            rootDir: sandboxDir,
            builtinDir: builtinDir,
            currentBuiltinIdOverride: "1.2.0+3:builtin_v2",
            originProvider: { ["https://kd.askbible.me"] },
            defaults: defaults,
            session: session
        )
        upgradedStore.prepareOnLaunch()
        let stUpgraded = upgradedStore.getStatus()
        assertTrue(!stUpgraded.isHotPack && stUpgraded.bundleId == "builtin_v1" && stUpgraded.quarantinedCount == 0, "Case 6 upgraded builtin must purge sandbox & quarantine")

        // 7. 通用安全深链防开放重定向校验
        assertTrue(PackStore.sanitizeDeepLinkRoute("seebible://open?route=%2Fweb%3Fbook%3Dgen") == "/web?book=gen", "Case 7 valid open route failed")
        assertTrue(PackStore.sanitizeDeepLinkRoute("https://kd.askbible.me/museum?city=jerusalem") == "/museum?city=jerusalem", "Case 7 valid https route failed")
        assertTrue(PackStore.sanitizeDeepLinkRoute("seebible://open?route=//evil.com") == nil, "Case 7 //evil.com must be rejected")
        assertTrue(PackStore.sanitizeDeepLinkRoute("javascript:alert(1)") == nil, "Case 7 javascript scheme must be rejected")

        // 8. 断点续传复用 staging 中已下载文件，晋升后清理 staging
        let v5Dir = remoteDir.appendingPathComponent("v5", isDirectory: true)
        let v5ManifestData = try makeBundleFiles(
            in: v5Dir,
            bundleId: "bundle_v5_resume",
            shellProtocolVersion: 1,
            filesMap: [
                "index.html": "<html>v5</html>",
                "assets/part1.js": "console.log('p1');",
                "assets/part2.js": "console.log('p2');",
            ]
        )
        var part1Requests = 0
        var failPart2Once = true
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if p == "pack-manifest.json" { return (200, v5ManifestData) }
            if p == "assets/part1.js" { part1Requests += 1 }
            if p == "assets/part2.js" && failPart2Once {
                failPart2Once = false
                return (500, Data())
            }
            let fileURL = v5Dir.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }
        let rPartial = upgradedStore.performCheckSync()
        assertTrue(!rPartial.readyToSwap && part1Requests == 1, "Case 8 first pass should fail at part2 after saving part1")
        let rResume = upgradedStore.performCheckSync()
        assertTrue(rResume.readyToSwap && part1Requests == 1, "Case 8 resume should reuse staged part1 without re-downloading")
        assertTrue(upgradedStore.commitPendingSwap(), "Case 8 commitPendingSwap failed")
        let leftoverStaging = (try? fm.contentsOfDirectory(atPath: sandboxDir.appendingPathComponent("staging").path)) ?? []
        assertTrue(leftoverStaging.isEmpty, "Case 8 staging should be pruned after swap, got \(leftoverStaging)")

        // 9. EndpointsStore 至少内置 2 条独立根域防封活源
        assertTrue(EndpointsStore.builtinOrigins.count >= 2, "Case 9 expected >= 2 builtin origins")
        assertTrue(EndpointsStore.builtinOrigins.contains("https://kandao-web.josh-zeng.workers.dev"), "Case 9 missing workers.dev fallback origin")

        // 10. 已有 pending.json 就绪包时，新版本下载中断不得误删旧 pending staging 目录
        let v6PendingDir = remoteDir.appendingPathComponent("v6_pending", isDirectory: true)
        let v6ManifestData = try makeBundleFiles(
            in: v6PendingDir,
            bundleId: "bundle_v6_pending",
            shellProtocolVersion: 1,
            filesMap: ["index.html": "<html>v6</html>"]
        )
        let v7Dir = remoteDir.appendingPathComponent("v7_abort", isDirectory: true)
        let v7ManifestData = try makeBundleFiles(
            in: v7Dir,
            bundleId: "bundle_v7_abort",
            shellProtocolVersion: 1,
            filesMap: [
                "index.html": "<html>v7</html>",
                "assets/missing.js": "console.log('x');",
            ]
        )
        var serveV7 = false
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if p == "pack-manifest.json" {
                return (200, serveV7 ? v7ManifestData : v6ManifestData)
            }
            if p == "assets/missing.js" {
                return (500, Data())
            }
            let base = serveV7 ? v7Dir : v6PendingDir
            let fileURL = base.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }
        let rV6 = upgradedStore.performCheckSync()
        assertTrue(rV6.readyToSwap && rV6.bundleId == "bundle_v6_pending", "Case 10 should stage v6_pending")
        serveV7 = true
        let rV7 = upgradedStore.performCheckSync()
        assertTrue(!rV7.readyToSwap, "Case 10 v7 should fail download")
        assertTrue(upgradedStore.commitPendingSwap(), "Case 10 preserved v6_pending should still swap cleanly")
        assertTrue(upgradedStore.getStatus().bundleId == "bundle_v6_pending", "Case 10 active bundle should become v6_pending")

        // 11. EndpointsStore probeOrderOrigins 主域优先与恢复回切
        let epSuite = "com.seebible.tests.endpoints.\(UUID().uuidString)"
        let epDefaults = UserDefaults(suiteName: epSuite)!
        let epStore = EndpointsStore(defaults: epDefaults, session: session)
        var primaryHealthy = false
        StubURLProtocol.handler = { req in
            let host = req.url?.host ?? ""
            let p = req.url?.path ?? ""
            if p == "/endpoints.json" {
                let json = """
                {"schemaVersion":1,"origins":["https://kd.askbible.me","https://kandao-web.josh-zeng.workers.dev"]}
                """
                return (200, Data(json.utf8))
            }
            if host == "kd.askbible.me" {
                return (primaryHealthy ? 200 : 503, primaryHealthy ? Data("ok".utf8) : Data())
            }
            return (200, Data("ok".utf8))
        }
        epStore.refreshAsync(force: true)
        let deadline1 = Date().addingTimeInterval(2.0)
        while epStore.activeOrigin == "https://kd.askbible.me" && Date() < deadline1 {
            Thread.sleep(forTimeInterval: 0.02)
        }
        assertTrue(epStore.activeOrigin == "https://kandao-web.josh-zeng.workers.dev", "Case 11 should fail over to fallback origin")
        assertTrue(epStore.probeOrderOrigins().first == "https://kd.askbible.me", "Case 11 probeOrderOrigins must still prioritize primary origin")
        primaryHealthy = true
        epStore.refreshAsync(force: true)
        let deadline2 = Date().addingTimeInterval(2.0)
        while epStore.activeOrigin != "https://kd.askbible.me" && Date() < deadline2 {
            Thread.sleep(forTimeInterval: 0.02)
        }
        assertTrue(epStore.activeOrigin == "https://kd.askbible.me", "Case 11 must recover back to primary origin")

        // 12. 服务端回滚到 currentId / 切回 stable 渠道时自动清理残留 staging/pending.json
        let previewDir = remoteDir.appendingPathComponent("v8_preview", isDirectory: true)
        let previewManifestData = try makeBundleFiles(
            in: previewDir,
            bundleId: "bundle_v8_preview",
            shellProtocolVersion: 1,
            filesMap: ["index.html": "<html>v8-preview</html>"]
        )
        let currentActiveId = upgradedStore.getStatus().bundleId
        let currentRecallDir = remoteDir.appendingPathComponent("recall_cur", isDirectory: true)
        let recallManifestData = try makeBundleFiles(
            in: currentRecallDir,
            bundleId: currentActiveId,
            shellProtocolVersion: 1,
            filesMap: ["index.html": "<html>recalled</html>"]
        )
        var serveRecall = false
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if p == "pack-manifest-preview.json" || p == "pack-manifest.json" {
                return (200, serveRecall ? recallManifestData : previewManifestData)
            }
            let base = serveRecall ? currentRecallDir : previewDir
            let fileURL = base.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }
        _ = upgradedStore.setChannel("preview")
        let rPreview = upgradedStore.performCheckSync()
        assertTrue(rPreview.readyToSwap && upgradedStore.getStatus().readyToSwap, "Case 12 preview should be readyToSwap")
        serveRecall = true
        _ = upgradedStore.performCheckSync()
        assertTrue(!upgradedStore.getStatus().readyToSwap, "Case 12 recall to currentId must clear stale pending.json")
        serveRecall = false
        _ = upgradedStore.performCheckSync()
        assertTrue(upgradedStore.getStatus().readyToSwap, "Case 12 re-stage preview should be readyToSwap")
        _ = upgradedStore.setChannel("stable")
        assertTrue(!upgradedStore.getStatus().readyToSwap, "Case 12 switching channel must clear stale pending.json")

        // 13. 无 active.json 仅有旧 staging/pending.json 时，原生升版后不得误切换旧热更包
        let orphanSandbox = tempRoot.appendingPathComponent("orphan_sandbox", isDirectory: true)
        let orphanSuite = "seebible.test.orphan.\(UUID().uuidString)"
        let orphanDefaults = UserDefaults(suiteName: orphanSuite)!
        let oldShellStore = PackStore(
            rootDir: orphanSandbox,
            builtinDir: builtinDir,
            currentBuiltinIdOverride: "1.1.0+2:builtin_v1",
            originProvider: { ["https://kd.askbible.me"] },
            defaults: orphanDefaults,
            session: session
        )
        oldShellStore.prepareOnLaunch()
        StubURLProtocol.handler = { req in
            let p = (req.url?.path ?? "").trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if p == "pack-manifest.json" { return (200, v2ManifestData) }
            let fileURL = v2RemoteDir.appendingPathComponent(p)
            if let data = try? Data(contentsOf: fileURL) { return (200, data) }
            return (404, Data())
        }
        let rOrphan = oldShellStore.performCheckSync()
        assertTrue(rOrphan.readyToSwap, "Case 13 old shell should stage v2 without active.json")
        let newShellStore = PackStore(
            rootDir: orphanSandbox,
            builtinDir: builtinDir,
            currentBuiltinIdOverride: "1.1.0+3:builtin_v1",
            originProvider: { ["https://kd.askbible.me"] },
            defaults: orphanDefaults,
            session: session
        )
        newShellStore.prepareOnLaunch()
        let stNewShell = newShellStore.getStatus()
        assertTrue(!stNewShell.isHotPack && !stNewShell.readyToSwap && stNewShell.bundleId == "builtin_v1", "Case 13 upgraded native shell must purge orphan staging/pending.json")
        orphanDefaults.removePersistentDomain(forName: orphanSuite)

        // 14. EndpointsStore 校验 healthz 必须为 "ok"（拒绝 200 HTML 劫持页），且全败不写 10 分钟冷却
        let portalSuite = "com.seebible.tests.portal.\(UUID().uuidString)"
        let portalDefaults = UserDefaults(suiteName: portalSuite)!
        let portalStore = EndpointsStore(defaults: portalDefaults, session: session)
        StubURLProtocol.handler = { req in
            let host = req.url?.host ?? ""
            if req.url?.path == "/endpoints.json" {
                return (200, Data(#"{"schemaVersion":1,"origins":["https://kd.askbible.me","https://kandao-web.josh-zeng.workers.dev"]}"#.utf8))
            }
            if host == "kd.askbible.me" {
                return (200, Data("<html>Wi-Fi Login</html>".utf8))
            }
            return (200, Data("ok".utf8))
        }
        portalStore.refreshAsync(force: true)
        let deadline3 = Date().addingTimeInterval(2.0)
        while portalStore.activeOrigin == "https://kd.askbible.me" && Date() < deadline3 {
            Thread.sleep(forTimeInterval: 0.02)
        }
        assertTrue(portalStore.activeOrigin == "https://kandao-web.josh-zeng.workers.dev", "Case 14 captive portal 200 HTML must be rejected")
        portalDefaults.removePersistentDomain(forName: portalSuite)

        // 15. resetToBuiltin 一键回退内置包
        assertTrue(upgradedStore.getStatus().isHotPack, "Case 15 pre-condition expected hot pack")
        assertTrue(upgradedStore.resetToBuiltin(), "Case 15 resetToBuiltin failed")
        let stReset = upgradedStore.getStatus()
        assertTrue(!stReset.isHotPack && stReset.bundleId == "builtin_v1" && stReset.quarantinedCount == 0, "Case 15 resetToBuiltin must restore builtin")

        epDefaults.removePersistentDomain(forName: epSuite)

        print("PackStoreTests ALL 15 CASES PASSED")
    }
}
