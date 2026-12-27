import Foundation
import WebKit

/// 拦截 `seebible://app/...`（Core Pack）与 `seebible://dlc/...`（整本离线或透明回源）。
final class PackSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "seebible"
    static let host = "app"
    static let dlcHost = "dlc"

    private let lock = NSLock()
    private var activeTasks: [ObjectIdentifier: URLSessionDataTask] = [:]
    private var stoppedTasks = Set<ObjectIdentifier>()

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let key = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        stoppedTasks.remove(key)
        lock.unlock()

        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "SeeBiblePack", code: 400))
            return
        }

        let rangeHeader = urlSchemeTask.request.value(forHTTPHeaderField: "Range")
        let relPath = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if url.host == Self.dlcHost {
            handleDlcRequest(urlSchemeTask, url: url, relPath: relPath, rangeHeader: rangeHeader)
            return
        }

        let effectivePath = relPath.isEmpty ? PackStore.shared.getEntryPath() : relPath

        var resolved = PackStore.shared.readFile(relPath: effectivePath)
        if resolved == nil {
            let cleanPath = effectivePath.split(separator: "?").first.map(String.init) ?? effectivePath
            let lastSeg = (cleanPath as NSString).lastPathComponent
            if !lastSeg.contains(".") {
                resolved = PackStore.shared.readFile(relPath: PackStore.shared.getEntryPath())
            }
        }

        guard let (data, mime) = resolved else {
            sendNotFound(urlSchemeTask, url: url)
            return
        }

        sendDataResponse(
            urlSchemeTask,
            url: url,
            statusCode: 200,
            mime: mime,
            cacheControl: "no-store, no-cache, must-revalidate",
            data: data,
            rangeHeader: rangeHeader
        )
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        let key = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        stoppedTasks.insert(key)
        let task = activeTasks.removeValue(forKey: key)
        lock.unlock()
        task?.cancel()
    }

    private func completeOnMain(
        _ urlSchemeTask: WKURLSchemeTask,
        key: ObjectIdentifier,
        _ block: @escaping () -> Void
    ) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.lock.lock()
            let wasStopped = self.stoppedTasks.contains(key)
            self.activeTasks.removeValue(forKey: key)
            self.stoppedTasks.remove(key)
            self.lock.unlock()
            guard !wasStopped else { return }
            block()
        }
    }

    private func handleDlcRequest(
        _ urlSchemeTask: WKURLSchemeTask,
        url: URL,
        relPath: String,
        rangeHeader: String?
    ) {
        if relPath.isEmpty || relPath.contains("..") || relPath.contains("\\") {
            sendNotFound(urlSchemeTask, url: url)
            return
        }

        if let (data, mime) = DlcStore.shared.readFile(relPath: relPath) {
            let cacheControl = relPath.hasSuffix(".json")
                ? "no-cache"
                : "public, max-age=31536000, immutable"
            sendDataResponse(
                urlSchemeTask,
                url: url,
                statusCode: 200,
                mime: mime,
                cacheControl: cacheControl,
                data: data,
                rangeHeader: rangeHeader
            )
            return
        }

        let origins = EndpointsStore.shared.candidateOrigins()
        guard !origins.isEmpty else {
            sendNotFound(urlSchemeTask, url: url)
            return
        }
        fetchDlcWithFallback(
            urlSchemeTask: urlSchemeTask,
            url: url,
            relPath: relPath,
            rangeHeader: rangeHeader,
            origins: origins,
            index: 0
        )
    }

    private func fetchDlcWithFallback(
        urlSchemeTask: WKURLSchemeTask,
        url: URL,
        relPath: String,
        rangeHeader: String?,
        origins: [String],
        index: Int
    ) {
        let key = ObjectIdentifier(urlSchemeTask)
        guard index < origins.count else {
            completeOnMain(urlSchemeTask, key: key) { [weak self] in
                self?.sendNotFound(urlSchemeTask, url: url)
            }
            return
        }
        let remoteOrigin = origins[index]
        let encodedRelPath = relPath
            .split(separator: "/")
            .map { seg in
                String(seg).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? String(seg)
            }
            .joined(separator: "/")
        guard var comps = URLComponents(string: "\(remoteOrigin)/\(encodedRelPath)") else {
            fetchDlcWithFallback(
                urlSchemeTask: urlSchemeTask,
                url: url,
                relPath: relPath,
                rangeHeader: rangeHeader,
                origins: origins,
                index: index + 1
            )
            return
        }
        if let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedQuery, !query.isEmpty {
            comps.percentEncodedQuery = query
        }
        guard let remoteURL = comps.url else {
            fetchDlcWithFallback(
                urlSchemeTask: urlSchemeTask,
                url: url,
                relPath: relPath,
                rangeHeader: rangeHeader,
                origins: origins,
                index: index + 1
            )
            return
        }

        let req = URLRequest(url: remoteURL, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 25)
        let task = URLSession.shared.dataTask(with: req) { [weak self] data, response, error in
            guard let self else { return }
            self.lock.lock()
            let isStopped = self.stoppedTasks.contains(key)
            if isStopped {
                self.activeTasks.removeValue(forKey: key)
                self.stoppedTasks.remove(key)
            }
            self.lock.unlock()
            guard !isStopped else { return }

            let http = response as? HTTPURLResponse
            let statusCode = http?.statusCode ?? 0
            if error != nil || statusCode >= 500 || statusCode == 0 {
                if index == 0 && origins.count > 1 {
                    EndpointsStore.shared.reportOriginFailure(remoteOrigin)
                }
                if index + 1 < origins.count {
                    self.fetchDlcWithFallback(
                        urlSchemeTask: urlSchemeTask,
                        url: url,
                        relPath: relPath,
                        rangeHeader: rangeHeader,
                        origins: origins,
                        index: index + 1
                    )
                    return
                }
                if let error {
                    self.completeOnMain(urlSchemeTask, key: key) {
                        urlSchemeTask.didFailWithError(error)
                    }
                    return
                }
            }

            if index > 0 && (200..<300).contains(statusCode) {
                EndpointsStore.shared.refreshAsync(force: true)
            }

            let finalCode = statusCode > 0 ? statusCode : 200
            let mime = http?.value(forHTTPHeaderField: "Content-Type") ?? PackStore.inferMimeType(relPath)
            let body = data ?? Data()
            let cacheControl = http?.value(forHTTPHeaderField: "Cache-Control") ?? "public, max-age=3600"
            self.completeOnMain(urlSchemeTask, key: key) { [weak self] in
                self?.sendDataResponse(
                    urlSchemeTask,
                    url: url,
                    statusCode: finalCode,
                    mime: mime,
                    cacheControl: cacheControl,
                    data: body,
                    rangeHeader: rangeHeader
                )
            }
        }

        lock.lock()
        if stoppedTasks.contains(key) {
            stoppedTasks.remove(key)
            lock.unlock()
            return
        }
        activeTasks[key] = task
        lock.unlock()
        task.resume()
    }

    private func sendNotFound(_ urlSchemeTask: WKURLSchemeTask, url: URL) {
        let notFound = HTTPURLResponse(
            url: url,
            statusCode: 404,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-store, no-cache",
                "Access-Control-Allow-Origin": "*",
            ]
        )!
        urlSchemeTask.didReceive(notFound)
        urlSchemeTask.didReceive(Data("Not Found".utf8))
        urlSchemeTask.didFinish()
    }

    private func sendDataResponse(
        _ urlSchemeTask: WKURLSchemeTask,
        url: URL,
        statusCode: Int,
        mime: String,
        cacheControl: String,
        data: Data,
        rangeHeader: String? = nil
    ) {
        var outCode = statusCode
        var outData = data
        var headers: [String: String] = [
            "Content-Type": mime,
            "Accept-Ranges": "bytes",
            "Cache-Control": cacheControl,
            "Access-Control-Allow-Origin": "*",
        ]

        if statusCode == 200,
           !data.isEmpty,
           let rangeHeader,
           let (lower, upper) = parseByteRange(rangeHeader, totalLength: data.count) {
            outCode = 206
            outData = data.subdata(in: lower..<(upper + 1))
            headers["Content-Range"] = "bytes \(lower)-\(upper)/\(data.count)"
        }
        headers["Content-Length"] = "\(outData.count)"

        let response = HTTPURLResponse(
            url: url,
            statusCode: outCode,
            httpVersion: "HTTP/1.1",
            headerFields: headers
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(outData)
        urlSchemeTask.didFinish()
    }

    private func parseByteRange(_ header: String, totalLength: Int) -> (Int, Int)? {
        let clean = header.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard clean.hasPrefix("bytes="), totalLength > 0 else { return nil }
        let spec = String(clean.dropFirst("bytes=".count)).split(separator: ",").first.map(String.init) ?? ""
        let parts = spec.split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 2 else { return nil }
        if parts[0].isEmpty {
            guard let suffixLen = Int(parts[1]), suffixLen > 0 else { return nil }
            let start = max(0, totalLength - suffixLen)
            return (start, totalLength - 1)
        }
        guard let start = Int(parts[0]), start >= 0, start < totalLength else { return nil }
        if parts[1].isEmpty {
            return (start, totalLength - 1)
        }
        guard let endRaw = Int(parts[1]), endRaw >= start else { return nil }
        return (start, min(endRaw, totalLength - 1))
    }
}
