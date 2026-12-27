#!/usr/bin/env node
/**
 * 圣经世界静态契约门禁（< 1 秒硬阻断）：
 * 1. 除 src/styles/tokens.css 外，严禁业务 CSS / TS / TSX 硬编码 #hex / rgb() / hsl()、backdrop-filter 或外链 @import 字体
 * 2. 校验业务 CSS 引用的 var(--*) 100% 在 tokens.css 中有定义（零幽灵 CSS 变量）
 * 3. 全平台 UI 源码零系统彩色 Emoji 或禁用裸 Unicode 充当图标
 * 4. 严禁主界面外露版本号胶囊或定位探针标记
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TOKEN_REL_PATHS = new Set(['src/styles/tokens.css', 'src/styles/special-tokens.css', 'src/styles/tribe-tokens.css', 'src/styles/bible-catalog-theme.css', 'src/shared/bible-catalog/bible-catalog-colors.css']);
const TOKENS_PATH = path.join(ROOT, 'src/styles/tokens.css');

const errors = [];

if (!fs.existsSync(TOKENS_PATH)) {
  console.error('缺少唯一令牌真源 src/styles/tokens.css');
  process.exit(1);
}

const definedVars = new Set();
for (const relToken of TOKEN_REL_PATHS) {
  const absToken = path.join(ROOT, relToken);
  if (!fs.existsSync(absToken)) continue;
  const txt = fs.readFileSync(absToken, 'utf8');
  for (const m of txt.matchAll(/(--[a-zA-Z0-9-_]+)\s*:/g)) {
    definedVars.add(m[1]);
  }
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|css|html)$/.test(ent.name)) out.push(full);
  }
  return out;
}

const files = [...walk(path.join(ROOT, 'src')), path.join(ROOT, 'index.html')].filter((f) =>
  fs.existsSync(f),
);

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g;
const EMOJI_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u2190\u2192\u2039\u203A\u2630\u270E\u25B6\u275A\u22EF\u2605\u2606]/gu;

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    // 跳过注释行检查裸符号
    const stripped = line.replace(/\/\/.*$/, '');

    if (!TOKEN_REL_PATHS.has(rel)) {
      if (COLOR_RE.test(stripped)) {
        errors.push(`${rel}:${lineNo} 禁止脱离 tokens.css 硬编码颜色值: ${stripped.trim()}`);
      }
      COLOR_RE.lastIndex = 0;

      if (/backdrop-filter\s*:/.test(stripped)) {
        errors.push(`${rel}:${lineNo} 禁止未授权 backdrop-filter: ${stripped.trim()}`);
      }
      // O-38 / D-373：电脑网页手机框与真机同一套规则——断点按 App 视口容器、单位用 cqh/cqw、安全区走令牌
      if (rel.endsWith('.css') && rel !== 'src/styles/platform-gate.css') {
        if (/@media\s*\((max-width|min-width|max-height|min-height|orientation)/.test(stripped)) {
          errors.push(`${rel}:${lineNo} 宽高断点请写 @container app (...)，@media 会按电脑窗口算、手机框里不准: ${stripped.trim()}`);
        }
        if (/(^|[^\w-])\d*\.?\d+[dsl]?v(h|w|min|max)\b/.test(stripped)) {
          errors.push(`${rel}:${lineNo} 视口单位请用 cqh / cqw（跟手机框走）: ${stripped.trim()}`);
        }
        if (/env\(\s*safe-area-inset/.test(stripped)) {
          errors.push(`${rel}:${lineNo} 安全区请用 var(--safe-top|bottom|left|right) 令牌: ${stripped.trim()}`);
        }
      }
      if (/@import\s+url/.test(stripped)) {
        errors.push(`${rel}:${lineNo} 禁止外链 @import 字体: ${stripped.trim()}`);
      }
    }

    if (EMOJI_RE.test(stripped)) {
      errors.push(`${rel}:${lineNo} 禁止使用系统 Emoji 或禁用裸 Unicode 图标符号: ${stripped.trim()}`);
    }
    EMOJI_RE.lastIndex = 0;

    for (const m of stripped.matchAll(/var\(\s*(--[a-zA-Z0-9-_]+)/g)) {
      if (!definedVars.has(m[1])) {
        errors.push(`${rel}:${lineNo} 引用了未在 tokens.css 定义的幽灵变量 ${m[1]}`);
      }
    }
  });
}

const NATIVE_BRIDGE_TS = path.join(ROOT, 'src/utils/nativeBridge.ts');
const NATIVE_BRIDGE_KT = path.join(
  ROOT,
  'apps/seebible-android/app/src/main/java/me/askbible/seebible/NativeBridge.kt',
);
const NATIVE_BRIDGE_SWIFT = path.join(
  ROOT,
  'apps/seebible-ios/SeeBible/WebShellViewController.swift',
);
const REQUIRED_BRIDGE_METHODS = [
  'haptic',
  'setStatusBarStyle',
  'share',
  'openExternalUrl',
  'syncAudioPlayback',
  'getPackStatusJson',
  'checkPackUpdateAsync',
  'commitPendingSwap',
  'reportBootHealthy',
  'reportBootFailed',
  'setPackChannel',
  'setKeepScreenOn',
  'getRemoteOrigin',
  'refreshEndpointsAsync',
  'getDlcStatusJson',
  'clearDlcCache',
  'resetPackToBuiltin',
];

if (fs.existsSync(NATIVE_BRIDGE_KT)) {
  const ktText = fs.readFileSync(NATIVE_BRIDGE_KT, 'utf8');
  if (!fs.existsSync(NATIVE_BRIDGE_TS)) {
    errors.push('缺少 Web 端桥接契约文件 src/utils/nativeBridge.ts');
  } else {
    const tsText = fs.readFileSync(NATIVE_BRIDGE_TS, 'utf8');
    const swiftText = fs.existsSync(NATIVE_BRIDGE_SWIFT) ? fs.readFileSync(NATIVE_BRIDGE_SWIFT, 'utf8') : '';
    for (const method of REQUIRED_BRIDGE_METHODS) {
      const tsRe = new RegExp(`\\b${method}\\s*\\??\\s*[:(]`);
      const ktRe = new RegExp(`\\bfun\\s+${method}\\s*\\(`);
      const swiftRe = new RegExp(`${method}\\s*:\\s*function\\s*\\(`);
      if (!tsRe.test(tsText)) {
        errors.push(`src/utils/nativeBridge.ts 缺少原生桥接方法 ${method}`);
      }
      if (!ktRe.test(ktText)) {
        errors.push(`NativeBridge.kt 缺少原生桥接方法 ${method}`);
      }
      if (swiftText && !swiftRe.test(swiftText)) {
        errors.push(`WebShellViewController.swift 缺少原生桥接方法 ${method}`);
      }
    }
  }
}

// 4.5 终极不死壳契约硬校验（运行不删包 + 协议锁 + 6 秒看门狗 + 崩溃自愈）
const MANIFEST_GEN_PATH = path.join(ROOT, 'scripts/gen-pack-manifest.mjs');
if (fs.existsSync(MANIFEST_GEN_PATH)) {
  const mgText = fs.readFileSync(MANIFEST_GEN_PATH, 'utf8');
  if (!mgText.includes('shellProtocolVersion') || !mgText.includes('hostProtocol')) {
    errors.push('scripts/gen-pack-manifest.mjs 必须同时输出 shellProtocolVersion 与 hostProtocol');
  }
  if (!mgText.includes("'warm.html'")) {
    errors.push('scripts/gen-pack-manifest.mjs 必须将 warm.html 排除出 Core Pack');
  }
}
const ANDROID_PACK_STORE = path.join(ROOT, 'apps/seebible-android/app/src/main/java/me/askbible/seebible/PackStore.kt');
const IOS_PACK_STORE = path.join(ROOT, 'apps/seebible-ios/SeeBible/PackStore.swift');
for (const [label, storePath] of [['Android PackStore.kt', ANDROID_PACK_STORE], ['iOS PackStore.swift', IOS_PACK_STORE]]) {
  if (fs.existsSync(storePath)) {
    const storeText = fs.readFileSync(storePath, 'utf8');
    for (const fn of ['needsBootHealthCheck', 'markCurrentBundleHealthy', 'rollbackUnhealthyActiveBundle']) {
      if (!storeText.includes(fn)) {
        errors.push(`${label} 缺少不死壳自愈方法 ${fn}`);
      }
    }
  }
}
const ANDROID_MAIN = path.join(ROOT, 'apps/seebible-android/app/src/main/java/me/askbible/seebible/MainActivity.kt');
if (fs.existsSync(ANDROID_MAIN)) {
  const amText = fs.readFileSync(ANDROID_MAIN, 'utf8');
  if (!amText.includes('onRenderProcessGone') || !amText.includes('override fun onStop(')) {
    errors.push('MainActivity.kt 必须实现 onRenderProcessGone 与 onStop 后台切包');
  }
  if (!amText.includes('needsForegroundReloadAfterSwap')) {
    errors.push('MainActivity.kt 必须使用 needsForegroundReloadAfterSwap 延后后台切包重载至前台');
  }
  if (amText.includes('reloadOnReady = true')) {
    errors.push('MainActivity.kt 禁止运行期 reloadOnReady = true 强刷中断用户');
  }
  if (!amText.includes('onShowFileChooser') || !amText.includes('isCurrentlyPlaying')) {
    errors.push('MainActivity.kt 必须预埋 onShowFileChooser 文件选择且 onPause 按播音状态保活');
  }
}
const ANDROID_GRADLE = path.join(ROOT, 'apps/seebible-android/app/build.gradle.kts');
if (fs.existsSync(ANDROID_GRADLE)) {
  const agText = fs.readFileSync(ANDROID_GRADLE, 'utf8');
  if (!agText.includes('signingConfigs') || !agText.includes('create("upload")')) {
    errors.push('apps/seebible-android/app/build.gradle.kts 必须配置 upload 正式签名配置');
  }
  if (agText.includes('?: signingConfigs.getByName("debug")')) {
    errors.push('apps/seebible-android/app/build.gradle.kts 禁止在 release 构建中静默回退 debug 签名');
  }
}
const ANDROID_MANIFEST = path.join(ROOT, 'apps/seebible-android/app/src/main/AndroidManifest.xml');
if (fs.existsSync(ANDROID_MANIFEST)) {
  const amManifest = fs.readFileSync(ANDROID_MANIFEST, 'utf8');
  if (!amManifest.includes('FOREGROUND_SERVICE_MEDIA_PLAYBACK') || !amManifest.includes('autoVerify="true"')) {
    errors.push('AndroidManifest.xml 必须包含 FOREGROUND_SERVICE_MEDIA_PLAYBACK 与 autoVerify="true"');
  }
}
if (fs.existsSync(ANDROID_MAIN)) {
  const amText = fs.readFileSync(ANDROID_MAIN, 'utf8');
  if (!amText.includes('Accept-Ranges') || !amText.includes('206')) {
    errors.push('MainActivity.kt 必须为本地离线文件支持 Accept-Ranges 与 206 Partial Content');
  }
}
const IOS_PRIVACY = path.join(ROOT, 'apps/seebible-ios/SeeBible/PrivacyInfo.xcprivacy');
if (!fs.existsSync(IOS_PRIVACY)) {
  errors.push('apps/seebible-ios/SeeBible/PrivacyInfo.xcprivacy 隐私清单缺失（ITMS-91053 必拒）');
}
const IOS_PBXPROJ = path.join(ROOT, 'apps/seebible-ios/SeeBible.xcodeproj/project.pbxproj');
if (fs.existsSync(IOS_PBXPROJ) && !fs.readFileSync(IOS_PBXPROJ, 'utf8').includes('PrivacyInfo.xcprivacy in Resources')) {
  errors.push('apps/seebible-ios/SeeBible.xcodeproj/project.pbxproj 必须将 PrivacyInfo.xcprivacy 纳入 Resources 打包段');
}
const IOS_PROJECT_YML = path.join(ROOT, 'apps/seebible-ios/project.yml');
if (fs.existsSync(IOS_PROJECT_YML)) {
  const ymlText = fs.readFileSync(IOS_PROJECT_YML, 'utf8');
  if (!ymlText.includes('NSPhotoLibraryAddUsageDescription')) {
    errors.push('apps/seebible-ios/project.yml 必须声明 NSPhotoLibraryAddUsageDescription');
  }
}
const IOS_DLC_STORE = path.join(ROOT, 'apps/seebible-ios/SeeBible/DlcStore.swift');
for (const [label, p] of [['PackStore.swift', IOS_PACK_STORE], ['DlcStore.swift', IOS_DLC_STORE]]) {
  if (fs.existsSync(p) && !fs.readFileSync(p, 'utf8').includes('isExcludedFromBackup')) {
    errors.push(`${label} 必须设置 isExcludedFromBackup 排除 iCloud 备份（Apple 2.23）`);
  }
}
if (fs.existsSync(NATIVE_BRIDGE_SWIFT)) {
  const swText = fs.readFileSync(NATIVE_BRIDGE_SWIFT, 'utf8');
  if (!swText.includes('webViewWebContentProcessDidTerminate')) {
    errors.push('WebShellViewController.swift 必须实现 webViewWebContentProcessDidTerminate 崩溃自愈');
  }
  if (!swText.includes('needsForegroundReloadAfterSwap') || !swText.includes('removeAllUserScripts')) {
    errors.push('WebShellViewController.swift 必须包含后台切包延迟前台重载与 removeAllUserScripts 刷新逻辑');
  }
  if (!swText.includes("location.protocol !== 'seebible:'")) {
    errors.push('WebShellViewController.swift 注入脚本必须守卫 seebible: 协议防止凭据外泄');
  }
}
const IOS_SCHEME_HANDLER = path.join(ROOT, 'apps/seebible-ios/SeeBible/PackSchemeHandler.swift');
if (fs.existsSync(IOS_SCHEME_HANDLER)) {
  const shText = fs.readFileSync(IOS_SCHEME_HANDLER, 'utf8');
  if (!shText.includes('getEntryPath') || !shText.includes('candidateOrigins')) {
    errors.push('PackSchemeHandler.swift 必须包含 SPA 路由回落与多源 DLC 回退');
  }
  if (!shText.includes('stoppedTasks') || !shText.includes('DispatchQueue.main.async') || !shText.includes('Accept-Ranges')) {
    errors.push('PackSchemeHandler.swift 必须具备 stoppedTasks 主线程安全收口与 Accept-Ranges 206 支持');
  }
}
const ANDROID_ENDPOINTS = path.join(ROOT, 'apps/seebible-android/app/src/main/java/me/askbible/seebible/EndpointsStore.kt');
const IOS_ENDPOINTS = path.join(ROOT, 'apps/seebible-ios/SeeBible/EndpointsStore.swift');
for (const [label, epPath] of [['Android EndpointsStore.kt', ANDROID_ENDPOINTS], ['iOS EndpointsStore.swift', IOS_ENDPOINTS]]) {
  if (fs.existsSync(epPath)) {
    const epText = fs.readFileSync(epPath, 'utf8');
    if (!epText.includes('kandao-web.josh-zeng.workers.dev')) {
      errors.push(`${label} 必须内置备用防封源 kandao-web.josh-zeng.workers.dev`);
    }
    if (!epText.includes('probeOrderOrigins')) {
      errors.push(`${label} 必须实现 probeOrderOrigins 防止永久粘滞备源`);
    }
    if (!epText.includes('"ok"')) {
      errors.push(`${label} 的 healthz 探测必须校验响应正文 "ok" 防认证页劫持`);
    }
  }
}
const BOOT_HEALTH_PATH = path.join(ROOT, 'src/utils/bootHealth.ts');
if (fs.existsSync(BOOT_HEALTH_PATH)) {
  const bhText = fs.readFileSync(BOOT_HEALTH_PATH, 'utf8');
  if (!bhText.includes('STABLE_SETTLE_MS')) {
    errors.push('src/utils/bootHealth.ts 必须包含 STABLE_SETTLE_MS 防 80ms 假阳性窗口');
  }
}
const SOUND_CATALOG_PATH = path.join(ROOT, 'src/audio/soundCatalog.ts');
if (fs.existsSync(SOUND_CATALOG_PATH)) {
  const scText = fs.readFileSync(SOUND_CATALOG_PATH, 'utf8');
  if (scText.includes('https://kd.askbible.me')) {
    errors.push('src/audio/soundCatalog.ts 禁止写死单域名，必须调用 getRemoteCdnOrigin()');
  }
}
const MAIN_TSX_PATH = path.join(ROOT, 'src/main.tsx');
if (fs.existsSync(MAIN_TSX_PATH)) {
  const mainText = fs.readFileSync(MAIN_TSX_PATH, 'utf8');
  if (!mainText.includes('installBootHealthGuard')) {
    errors.push('src/main.tsx 必须挂载 installBootHealthGuard');
  }
}
const SEAMLESS_ROOT_PATH = path.join(ROOT, 'src/features/seamless/SeamlessRoot.tsx');
if (fs.existsSync(SEAMLESS_ROOT_PATH)) {
  const srText = fs.readFileSync(SEAMLESS_ROOT_PATH, 'utf8');
  if (!srText.includes('ShellErrorBoundary')) {
    errors.push('src/features/seamless/SeamlessRoot.tsx 必须挂载 ShellErrorBoundary');
  }
}

// 5. 标准圣经人物库、66 卷按章倒排索引、微包数据与单文件行数硬门禁
const PERSON_ASSETS_DIR = path.join(ROOT, 'src/data/person-assets');
const PERSON_ASSETS_ENTRY = path.join(ROOT, 'src/data/personAssets.ts');
const PERSON_INDEX_PATH = path.join(ROOT, 'public/data/persons/persons-index.json');
const BOOKS_DIR = path.join(ROOT, 'src/data/books');
const BOOKS_66_ENTRY = path.join(ROOT, 'src/data/bibleBooks66.ts');
const PERSON_PROMPTS_PATH = path.join(ROOT, 'docs/person-prompts-plan.json');
const PACKS_FIGURES_PATH = path.join(ROOT, 'public/data/packs/askbible-figures.json');
const PACKS_CHARACTERS_PATH = path.join(ROOT, 'public/data/packs/bible-characters.json');

const personSpriteSources = [
  ...(fs.existsSync(PERSON_ASSETS_ENTRY) ? [PERSON_ASSETS_ENTRY] : []),
  ...walk(PERSON_ASSETS_DIR),
];
for (const pFile of personSpriteSources) {
  const paText = fs.readFileSync(pFile, 'utf8');
  const relPa = path.relative(ROOT, pFile);
  for (const m of paText.matchAll(/['"](\/sprites\/[^'"]+\.webp)['"]/g)) {
    const diskPath = path.join(ROOT, 'public', m[1].slice(1));
    if (!fs.existsSync(diskPath)) {
      errors.push(`${relPa} 引用的贴图不存在: public${m[1]}`);
    }
  }
}

if (!fs.existsSync(PACKS_FIGURES_PATH)) {
  errors.push('缺少外置人物图鉴微包 public/data/packs/askbible-figures.json（请运行 node scripts/extract-data-packs.mjs）');
}
if (!fs.existsSync(PACKS_CHARACTERS_PATH)) {
  errors.push('缺少外置核心足迹人物微包 public/data/packs/bible-characters.json（请运行 node scripts/extract-data-packs.mjs）');
}
if (!fs.existsSync(PERSON_INDEX_PATH)) {
  errors.push('缺少全本圣经人物索引 public/data/persons/persons-index.json（请运行 node scripts/build-canonical-persons.mjs）');
}

const bookSources = fs.existsSync(BOOKS_DIR) ? walk(BOOKS_DIR) : [BOOKS_66_ENTRY];
const booksCombined = bookSources
  .filter((f) => fs.existsSync(f))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');
const bookIds = [...booksCombined.matchAll(/\{\s*id:\s*'([^']+)',\s*canonOrder:/g)].map((m) => m[1]);
if (bookIds.length !== 66) {
  errors.push(`66 卷书元数据条数异常：期望 66，实测 ${bookIds.length}`);
}
for (const bId of bookIds) {
  if (!fs.existsSync(path.join(ROOT, 'public/data/persons/by-book', `${bId}.json`))) {
    errors.push(`缺少书卷人物档案分片: public/data/persons/by-book/${bId}.json`);
  }
  if (!fs.existsSync(path.join(ROOT, 'public/data/persons/by-chapter', `${bId}.json`))) {
    errors.push(`缺少书卷按章出场倒排: public/data/persons/by-chapter/${bId}.json`);
  }
}
if (!fs.existsSync(PERSON_PROMPTS_PATH)) {
  errors.push('缺少人物 Prompt 规划清单 docs/person-prompts-plan.json（请运行 node scripts/build-person-prompts.mjs）');
}

// 6. AI 可理解性单文件行数硬门禁（防巨石文件死灰复燃，存量只减不增，新模块严控 ≤ 800 行）
const DEFAULT_MAX_LINES = 800;
const FILE_LINE_BUDGETS = {
  'src/App.tsx': 580,
  'src/components/SeamlessAtlasView.tsx': 620,
  'src/engine/SeamlessAtlasEngine.ts': 760,
  'src/styles/app.css': 80,
  'src/styles/seamless-atlas.css': 40,
  // 存量独立懒加载单场景/构建器封顶预算（只许拆分减少，严禁继续膨胀）
  'src/engine/BibleWorldScene.ts': 3230,
  'src/components/GenesisCreationCanvas.tsx': 1750,
  'src/engine/MiniDioramaRenderer.ts': 1665,
  'src/styles/characters.css': 1360,
  'src/engine/cosmic/SolarRenderer.ts': 1220,
  'src/engine/NoahArkMuseumBuilder.ts': 1100,
  'src/engine/GenesisLandmarksBuilder.ts': 1100,
  'src/engine/creation/CreationCosmicSolarMoonBuilder.ts': 1030,
  'src/engine/CosmicUniverseSystem.ts': 1020,
  'src/data/routes/actsPaul.ts': 960,
  'src/data/genesisWorldAtlas.ts': 930,
  'src/components/BibleCharactersDrawer.tsx': 900,
  'src/engine/cosmic/MiddleEastAtlasSystem.ts': 890,
  'src/engine/cosmic/MilkyWayRenderer.ts': 880,
  'src/engine/creation/CreationEdenSanctuaryBuilder.ts': 870,
  'src/engine/TabernacleMuseumBuilder.ts': 825,
};

for (const file of files) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  if (!rel.startsWith('src/')) continue;
  const lineCount = fs.readFileSync(file, 'utf8').split('\n').length;
  const budget = FILE_LINE_BUDGETS[rel] ?? DEFAULT_MAX_LINES;
  if (lineCount > budget) {
    errors.push(
      `${rel} 行数超标 (${lineCount} > ${budget} 行)：请拆分为职责单一的微模块以保障 AI 可理解性与低冲突并发`,
    );
  }
}

if (errors.length > 0) {
  console.error('静态契约门禁未通过：\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

// 7. 启动性能硬门禁（2026-12-06 D-340：锁死核心提速成果，严禁回退）
const headersTxt = fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8');
if (!/\/assets\/\*[\s\S]*immutable/.test(headersTxt)) {
  errors.push('启动红线：public/_headers 缺少 /assets/* 的 immutable 强缓存头');
}
if (!/\/dem-tiles\/\*[\s\S]*immutable/.test(headersTxt)) {
  errors.push('启动红线：public/_headers 缺少 /dem-tiles/* 的 immutable 强缓存头');
}
const basemapTxt = fs.readFileSync(path.join(ROOT, 'src/engine/seamless/basemapStyleBuilder.ts'), 'utf8');
const demSourceCount = (basemapTxt.match(/type:\s*['"]raster-dem['"]/g) ?? []).length;
if (demSourceCount > 1) {
  errors.push(`启动红线：basemapStyleBuilder.ts 中 raster-dem 源不得超过 1 个（当前 ${demSourceCount} 个）`);
}
const playbackTxt = fs.readFileSync(path.join(ROOT, 'src/hooks/useChapterPlayback.ts'), 'utf8');
if (/preload\s*=\s*['"]metadata['"]/.test(playbackTxt)) {
  errors.push('启动红线：useChapterPlayback.ts 严禁设置 preload = "metadata"（防止未点播放偷跑下载 MP3）');
}
const swRegisterTxt = fs.readFileSync(path.join(ROOT, 'src/utils/registerServiceWorker.ts'), 'utf8');
if (!/if \(localStorage\.getItem\(DLC_AUTO_SYNC_KEY\) !== '1'\) return;[\s\S]*SYNC_DLC/.test(swRegisterTxt)) {
  errors.push('启动红线：registerServiceWorker.ts 触发 SYNC_DLC 必须受 DLC_AUTO_SYNC_KEY 用户显式开关守卫');
}
if (!fs.existsSync(path.join(ROOT, 'public/fonts/Noto Sans Regular/8192-8447.pbf'))) {
  errors.push('启动红线：缺少本地字形分片 public/fonts/Noto Sans Regular/8192-8447.pbf');
}
if (!basemapTxt.includes('dempack://')) {
  errors.push('启动红线：basemapStyleBuilder.ts 必须使用单包协议 dempack://');
}
const coldStyleSection = basemapTxt.split('ensureSatelliteImageryLayer')[0] ?? basemapTxt;
if (coldStyleSection.includes("'ancient-imagery'")) {
  errors.push('启动红线：冷启 buildSeamlessBasemapStyle 不得静态挂载 ancient-imagery 卫星源');
}
const timingsTxt = fs.readFileSync(path.join(ROOT, 'src/utils/verseTimings.ts'), 'utf8');
if (!timingsTxt.includes('GEN1_TIMINGS_CUV')) {
  errors.push('启动红线：verseTimings.ts 必须内置创 1 朗读时间轴 GEN1_TIMINGS_CUV');
}
const syncTxt = fs.readFileSync(path.join(ROOT, 'src/features/seamless/useAskBibleSync.ts'), 'utf8');
if (!syncTxt.includes('scheduleAfterMapReady')) {
  errors.push('启动红线：useAskBibleSync.ts 必须包含首帧就绪延迟守卫 scheduleAfterMapReady');
}
const workerJsTxt = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
if (!workerJsTxt.includes('application/x-protobuf')) {
  errors.push('启动红线：worker/index.js 对 /fonts/*.pbf 必须设置 Content-Type: application/x-protobuf 以开启边缘压缩');
}
const targetsTxt = fs.readFileSync(path.join(ROOT, 'src/engine/seamless/typesAndTargets.ts'), 'utf8');
if (!targetsTxt.includes('warmMaplibreWorkerBlobUrl')) {
  errors.push('启动红线：typesAndTargets.ts 必须保留 warmMaplibreWorkerBlobUrl 零重复预热通道');
}
if (!/\/fonts\/\*[\s\S]*Content-Type:\s*application\/x-protobuf/i.test(headersTxt)) {
  errors.push('启动红线：public/_headers 的 /fonts/* 段必须设置 Content-Type: application/x-protobuf 以开启边缘压缩');
}
if (basemapTxt.includes('modernReferenceLayers') || basemapTxt.includes('settlementLayers')) {
  errors.push('启动红线：basemapStyleBuilder.ts 严禁静态引入 modernReferenceLayers 或 settlementLayers');
}
const seamlessEngineTxt = fs.readFileSync(path.join(ROOT, 'src/engine/SeamlessAtlasEngine.ts'), 'utf8');
for (const modName of ['vectorLayersBuilder', 'bookChapterOverlay', 'settlementLayers']) {
  if (new RegExp(`from\\s+['"][^'"]*${modName}['"]`).test(seamlessEngineTxt)) {
    errors.push(`启动红线：SeamlessAtlasEngine.ts 严禁静态导入 ${modName}（请改用 postBootLayers 懒加载）`);
  }
}
if (!seamlessEngineTxt.includes("import('./seamless/postBootLayers')")) {
  errors.push("启动红线：SeamlessAtlasEngine.ts 必须通过 import('./seamless/postBootLayers') 延迟加载后置图层");
}
if (!fs.existsSync(path.join(ROOT, 'src/data/beats/gen1InlineBeats.ts'))) {
  errors.push('启动红线：缺少创 1 内联分幕真源 src/data/beats/gen1InlineBeats.ts');
}
const seamlessEffectsTxt = fs.readFileSync(path.join(ROOT, 'src/features/seamless/useSeamlessEffects.ts'), 'utf8');
if (!seamlessEffectsTxt.includes('GEN1_INLINE_BOOK_BEATS')) {
  errors.push('启动红线：useSeamlessEffects.ts 必须优先使用内联创 1 分幕 GEN1_INLINE_BOOK_BEATS');
}
if (/from\s+['"]pmtiles['"]/.test(targetsTxt)) {
  errors.push("启动红线：typesAndTargets.ts 不得再引入死依赖 pmtiles");
}
if (basemapTxt.includes('waterwaysGeoJson') || basemapTxt.includes('addAncientWaterwaysLayers')) {
  errors.push('启动红线：basemapStyleBuilder.ts 不得包含 waterwaysGeoJson 或 addAncientWaterwaysLayers（已迁至 postBootLayers）');
}
const askSyncTxt = fs.readFileSync(path.join(ROOT, 'src/features/seamless/useAskBibleSync.ts'), 'utf8');
if (/^\s*import\s+(?!type\b)[^;]*\bfrom\s+['"][^'"]*askbibleAuth['"]/m.test(askSyncTxt)) {
  errors.push('启动红线：useAskBibleSync.ts 不得静态导入 askbibleAuth（仅允许 import type 与动态 import()）');
}
const helpersTxt = fs.readFileSync(path.join(ROOT, 'src/features/seamless/seamlessHelpers.ts'), 'utf8');
if (/from\s+['"][^'"]*sceneKinds['"]/.test(helpersTxt)) {
  errors.push('启动红线：seamlessHelpers.ts 不得静态导入 sceneKinds（请改用 warmSceneKinds 懒加载）');
}

// 半透明双面材质必须写明画几遍（D-517）：three 默认拆成两遍、每帧重查整套材质；平面立牌写 forceSinglePass: true，真有厚度的（云柱等）写 false
const engineDir = path.join(ROOT, 'src/engine/seamless');
for (const rel of fs.readdirSync(engineDir, { recursive: true }).map(String).filter((p) => p.endsWith('.ts'))) {
  for (const m of fs.readFileSync(path.join(engineDir, rel), 'utf8').matchAll(/new THREE\.\w*Material\(\{[^{}]*\}/g)) {
    if (/transparent: true/.test(m[0]) && /THREE\.DoubleSide/.test(m[0]) && !/forceSinglePass/.test(m[0])) errors.push(`src/engine/seamless/${rel}：半透明双面材质要写明 forceSinglePass（平面写 true）`);
  }
}

// 8. 底色与字色要能一起换明暗（D-570）：固定深底配了会变黑的字，深色模式下就看不见
const themeVars = { light: {}, dark: {} };
for (const relToken of TOKEN_REL_PATHS) {
  const absToken = path.join(ROOT, relToken);
  if (!fs.existsSync(absToken)) continue;
  const txt = fs.readFileSync(absToken, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, sel, body] of txt.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const bucket = /\[data-theme=['"]dark['"]\]/.test(sel) ? themeVars.dark : themeVars.light;
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) bucket[name] = value.trim();
  }
}
themeVars.dark = { ...themeVars.light, ...themeVars.dark };
function tokenRgba(value, vars) {
  let v = (value ?? '').trim();
  for (let i = 0; i < 6 && /^var\((--[\w-]+)\)$/.test(v); i += 1) v = vars[v.slice(4, -1)] ?? '';
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
  const fn = /^rgba?\(([^)]+)\)$/.exec(v);
  return fn ? [...fn[1].split(',').map(Number), 1].slice(0, 4) : null;
}
const blend = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const MIN_PAIR_CONTRAST = 3;
// 父级已经是强调色实底的子元素，字色单写在自己这条里
const ON_ACCENT_CHILDREN = ['.sb-btn-primary:hover', '.cosmic-anchor-pin.is-primary .cosmic-anchor-copy span', '.world-pin.is-genesis-pin.is-active .world-pin-elev'];
for (const file of files.filter((f) => f.endsWith('.css'))) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  if (TOKEN_REL_PATHS.has(rel)) continue;
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, rawSel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = rawSel.trim().replace(/\s+/g, ' ');
    const bg = /(?:^|[;\s])background(?:-color)?:\s*(var\(--[\w-]+\));/.exec(body)?.[1];
    const fg = /(?:^|[;\s])color:\s*(var\(--[\w-]+\));/.exec(body)?.[1];
    if (fg === 'var(--text-on-accent)' && !bg && !ON_ACCENT_CHILDREN.includes(sel)) {
      errors.push(`${rel} ${sel}：--text-on-accent 只给强调色实底上的字用（深色模式下它是近黑色），压在地图上的字用 --text-primary 加字晕`);
    }
    if (!bg || !fg) continue;
    for (const [mode, vars] of Object.entries(themeVars)) {
      const back = tokenRgba(bg, vars);
      const ink = tokenRgba(fg, vars);
      if (!back || !ink || back[3] < 0.4) continue; // 很淡的底色看的是它下面那层，这里算不准
      const surface = blend(back, tokenRgba(/--(cosmic|sp)-/.test(bg) ? 'var(--cosmic-void)' : 'var(--bg-sheet)', vars));
      const [hi, lo] = [luminance(surface), luminance(blend(ink, surface))].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < MIN_PAIR_CONTRAST) {
        errors.push(`${rel} ${sel}：${mode === 'dark' ? '深色' : '浅色'}模式下字和底只有 ${ratio.toFixed(1)}:1（至少 ${MIN_PAIR_CONTRAST}:1）：${bg} 配 ${fg}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('静态契约门禁未通过：\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`check:style 通过 (${files.length} 个文件，${definedVars.size} 个令牌，0 违规)`);
