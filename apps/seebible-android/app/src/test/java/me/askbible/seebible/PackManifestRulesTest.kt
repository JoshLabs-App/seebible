package me.askbible.seebible

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PackManifestRulesTest {

    private fun sampleManifestJson(
        bundleId: String = "abc123def456",
        shellProtocol: Int = 1,
        hostProtocol: Int = 1,
    ): String {
        val sha = "a".repeat(64)
        return """
            {
              "schemaVersion": 1,
              "shellProtocolVersion": $shellProtocol,
              "hostProtocol": $hostProtocol,
              "entry": "index.html",
              "bundleId": "$bundleId",
              "builtAt": "2026-12-09T12:00:00Z",
              "files": [
                { "path": "index.html", "size": 100, "sha256": "$sha" },
                { "path": "assets/app.js", "size": 200, "sha256": "${"b".repeat(64)}" }
              ]
            }
        """.trimIndent()
    }

    @Test
    fun protocolGateAcceptsV1AndSkipsFutureVersions() {
        val v1 = PackManifestRules.parseManifestJson(sampleManifestJson(shellProtocol = 1))
        assertNotNull(v1)
        assertTrue(PackManifestRules.isCompatibleProtocol(v1!!))

        val v2 = PackManifestRules.parseManifestJson(sampleManifestJson(shellProtocol = 2))
        assertNotNull(v2)
        assertFalse(PackManifestRules.isCompatibleProtocol(v2!!))

        // 兼容旧版仅写 hostProtocol 的清单
        val legacy = PackManifestRules.parseManifestJson(
            """
            {
              "schemaVersion": 1,
              "hostProtocol": 1,
              "entry": "index.html",
              "bundleId": "legacy001",
              "files": [
                { "path": "index.html", "size": 10, "sha256": "${"c".repeat(64)}" }
              ]
            }
            """.trimIndent(),
        )
        assertNotNull(legacy)
        assertTrue(PackManifestRules.isCompatibleProtocol(legacy!!))
    }

    @Test
    fun incrementalPlanReusesMatchingFiles() {
        val m = PackManifestRules.parseManifestJson(sampleManifestJson())!!
        val plan = PackManifestRules.planIncrementalFiles(m) { path, _ ->
            path == "index.html"
        }
        assertEquals(listOf("index.html"), plan.reusablePaths)
        assertEquals(listOf("assets/app.js"), plan.downloadPaths)
    }

    @Test
    fun activeRecordSerializationAndBuiltinPurge() {
        val rec = PackManifestRules.ActivePackRecord(
            bundleId = "new123",
            installedOnBuiltinId = "2:1000:base1",
            activatedAt = 123456L,
            previousBundleId = "prev000",
            verified = false,
            channel = "preview",
        )
        val json = PackManifestRules.serializeActiveJson(rec)
        val decoded = PackManifestRules.parseActiveJson(json)
        assertNotNull(decoded)
        assertEquals("new123", decoded!!.bundleId)
        assertEquals("prev000", decoded.previousBundleId)
        assertFalse(decoded.verified)
        assertEquals("preview", decoded.channel)

        assertFalse(PackManifestRules.shouldPurgeSandboxForNewBuiltin(decoded, "2:1000:base1"))
        assertTrue(PackManifestRules.shouldPurgeSandboxForNewBuiltin(decoded, "3:2000:base2"))
    }

    @Test
    fun deepLinkSanitizerBlocksOpenRedirects() {
        assertEquals(
            "/web?book=gen&ch=3",
            PackManifestRules.sanitizeDeepLinkRoute("seebible://open?route=%2Fweb%3Fbook%3Dgen%26ch%3D3"),
        )
        assertEquals(
            "/museum?city=jerusalem",
            PackManifestRules.sanitizeDeepLinkRoute("https://kd.askbible.me/museum?city=jerusalem"),
        )
        assertNull(PackManifestRules.sanitizeDeepLinkRoute("seebible://open?route=//evil.com/phish"))
        assertNull(PackManifestRules.sanitizeDeepLinkRoute("javascript:alert(1)"))
        assertNull(PackManifestRules.sanitizeDeepLinkRoute("/../../etc/passwd"))
    }

    @Test
    fun builtinOriginsIncludeRedundantFallback() {
        assertTrue(EndpointsStore.BUILTIN_ORIGINS.size >= 2)
        assertTrue(EndpointsStore.BUILTIN_ORIGINS.contains("https://kd.askbible.me"))
        assertTrue(EndpointsStore.BUILTIN_ORIGINS.contains("https://kandao-web.josh-zeng.workers.dev"))
        assertEquals("https://kd.askbible.me", EndpointsStore.BUILTIN_ORIGINS.first())
    }

    @Test
    fun normalizeRelativePathHandlesSpacesAndBlocksTraversal() {
        assertEquals(
            "fonts/Noto Sans Regular/0-255.pbf",
            PackManifestRules.normalizeRelativePath("/fonts/Noto Sans Regular/0-255.pbf?v=1", "index.html"),
        )
        assertNull(PackManifestRules.normalizeRelativePath("../secret.txt", "index.html"))
        assertNull(PackManifestRules.normalizeRelativePath("foo\\bar.js", "index.html"))
    }
}
