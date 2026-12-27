#!/usr/bin/env node
/**
 * 圣经世界「生态真实度 · 动态步态 · 跨尺度状态机 · 界面通透度」四合一静态与像素级自审硬门禁（check:realism，< 0.8s）
 * 直接并入 npm run fast 与 npm run build，无需等人工肉眼挑错，AI 提交前自动硬阻断：
 *
 * 1. 【圣地海拔气候带 × 植物生态矩阵】
 *    - 犹大山地（海拔 650–950m：耶路撒冷、希伯仑、伯利恒、伯特利、示罗）严禁混入低地炎热裂谷椰枣林（date_palm）、
 *      西奈/东非荒漠平顶伞状金合欢（acacia_shrub）、粉花盆景树或平视歪脖子植物标本贴图克隆林；
 *    - 活主城 3D 植被必须使用真 3D 立体树种枚举（olive / cypress / fig / scrub）且高度 <= 9.5m（不压过 10m 主城墙）。
 * 2. 【移动生灵防横走螃蟹步 + 像素级四肢步态帧差核验】
 *    - 所有移动生灵（speed > 0 && !grazeMode）必须具备 dirCols === 5（8 方向切面）与 animRows >= 4；
 *    - 物理读取 WebP 图集真实宽高与每一列（含 0° 正面与 180° 背面）下半身腿部像素 Alpha 帧间变化率，
 *      若拿单行图冒充多行或某方向腿部静止不动（变化率 < 5%），直接 exit 1 阻断！
 * 3. 【跨尺度无缝地球 ⇄ 太空系防劫持状态机契约】
 *    - 校验进入太空必同步置 cosmicScaleLevel >= 1.24 且 setCosmicLevel(..., true) 瞬时直达轨道；
 *    - 校验异步高程加载 initWorldFromRealDemImpl 必判 targetCosmicLevel 与 flightAnim，杜绝 100ms 竞态跳回创 33；
 *    - 校验从太空双指/滚轮/按钮放大必走 onReturnToSeamlessFromSpace 直回无缝三维地球。
 * 4. 【顶栏无框天际柔雾字幕通透度契约】
 *    - 校验 .stage-map-caption 保持 background: transparent、border: none、box-shadow: none，禁止回退实色突兀白框。
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pythonBin } from './py-bin.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const fails = [];

function readText(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    fails.push(`缺失核心文件: ${rel}`);
    return '';
  }
  return fs.readFileSync(abs, 'utf8');
}

// ============================================================================
// 1. 圣地海拔气候带 × 植物生态真实度核验
// ============================================================================
// 真实比例耶路撒冷（D-358）：新城与城外农田全部源码一起审（22 倍旧沙盘蓝图已删）
const REAL_JLM_DIR = 'src/engine/seamless/cities/realJerusalem';
const jerusalemBp = fs
  .readdirSync(path.join(ROOT, REAL_JLM_DIR))
  .filter((f) => f.endsWith('.ts'))
  .map((f) => readText(`${REAL_JLM_DIR}/${f}`))
  .join('\n');
if (!/buildRealFarmBelt|planFarmBelt/.test(jerusalemBp)) fails.push('缺失核心模块 [realJerusalem]: 未找到城外农田带构建');
const livingPrims = readText('src/engine/seamless/cities/livingCityPrimitives.ts');
const genesisSites = readText('src/engine/seamless/genesisSites.ts');

if (/buildDistantValleyGrove|\/sprites\/flora\//.test(jerusalemBp) || /buildDistantValleyGrove/.test(livingPrims)) {
  fails.push(
    '生态违规 [耶路撒冷活主城]: 严禁在 55° 俯视三维主城使用 0° 平视植物图鉴贴图 (/sprites/flora/*) 或克隆林 buildDistantValleyGrove，必须使用 judeanFoliage3d 真 3D 立体树种',
  );
}

const HIGHLAND_SITE_KEYS = ['gen_hebron', 'gen_bethel', 'gen_shechem', 'gen_moriah', 'gen_damascus'];
for (const key of HIGHLAND_SITE_KEYS) {
  const blockMatch = genesisSites.match(new RegExp(`${key}:\\s*\\{[\\s\\S]*?\\n\\s*\\},`));
  if (blockMatch) {
    const block = blockMatch[0];
    if (/date_palm\.webp|acacia_shrub\.webp|olive_tree\.webp/.test(block)) {
      fails.push(
        `生态违规 [genesisSites/${key}]: 高海拔山地/内陆城邑严禁混入低地热带椰枣(date_palm)、荒漠平顶伞树(acacia_shrub)或平视歪脖子盆景标本图(olive_tree.webp)`,
      );
    }
  }
}

const chapterSceneLoader = readText('src/features/seamless/useChapterSceneLoader.ts');
const seamlessHelpers = readText('src/features/seamless/seamlessHelpers.ts');
if (!/!isInsideLiving3DCity\(castPlace\)/.test(chapterSceneLoader) || !/isInsideLiving3DCity\(castPlace\)/.test(seamlessHelpers)) {
  fails.push(
    '生态与防穿模违规 [3D活主城叠挂防护]: useChapterSceneLoader 与 buildCastStageManifest 必须拦截 isInsideLiving3DCity(castPlace)，严禁在真 3D 耶路撒冷城内重复叠挂 2D 纸片圣殿或植物立牌',
  );
}

// ============================================================================
// 2. 移动生灵 5x4 图集物理尺寸与逐方向腿部步态像素帧差硬核验
// ============================================================================
const REQUIRED_WALK_SHEETS = [
  'public/sprites/crowd/camel_8dir.webp',
  'public/sprites/crowd/israel_warrior_8dir.webp',
  'public/sprites/crowd/ot_man_1_8dir.webp',
  'public/sprites/crowd/ot_woman_1_8dir.webp',
  'public/sprites/crowd/ot_elder_8dir.webp',
  'public/sprites/crowd/shepherd_8dir.webp',
  'public/sprites/crowd/galilee_fisherman_8dir.webp',
  'public/sprites/crowd/meso_citizen_8dir.webp',
  'public/sprites/crowd/greco_roman_citizen_8dir.webp',
];

const pyScript = `
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

paths = sys.argv[1:]
issues = []
for rel in paths:
    p = Path(rel)
    if not p.exists():
        issues.append(f"缺失动态步态图集: {rel}")
        continue
    im = Image.open(p).convert("RGBA")
    w, h = im.size
    cols, rows = 5, 4
    if w % cols != 0 or h % rows != 0 or abs((h / rows) - (w / cols)) > 2:
        issues.append(f"{rel}: 图集尺寸 {w}x{h} 不符合 5列x4行 正方格规格")
        continue
    cw, ch = w // cols, h // rows
    arr = np.array(im)[:, :, 3] > 24
    for c in range(cols):
        # 取每格下半身腿足运动区 (56%..99% 格高) 检验 4 帧之间真实迈步轮廓变化率
        y0, y1 = int(ch * 0.56), int(ch * 0.99)
        leg_frames = [arr[r * ch + y0 : r * ch + y1, c * cw : (c + 1) * cw] for r in range(rows)]
        fg_union = np.logical_or.reduce(leg_frames).sum()
        if fg_union < 40:
            issues.append(f"{rel} col={c}: 下半身腿部像素为空")
            continue
        diffs = []
        for r in range(rows):
            rn = (r + 1) % rows
            xor_px = np.logical_xor(leg_frames[r], leg_frames[rn]).sum()
            diffs.append(float(xor_px) / float(fg_union))
        max_diff = max(diffs)
        if max_diff < 0.08:
            issues.append(f"{rel} col={c}: 腿部 4 帧轮廓变化率仅 {max_diff:.1%} (<8%)，存在无手脚动作站桩滑行！")
print(json.dumps(issues, ensure_ascii=False))
`;

try {
  const pyOut = execFileSync(
    pythonBin(),
    ['-c', pyScript, ...REQUIRED_WALK_SHEETS.map((p) => path.join(ROOT, p))],
    { encoding: 'utf8' },
  );
  const sheetIssues = JSON.parse(pyOut.trim());
  for (const iss of sheetIssues) fails.push(`动态步态违规: ${iss}`);
} catch (err) {
  fails.push(`动态步态像素自检执行失败: ${String(err)}`);
}

// ============================================================================
// 3. 跨尺度状态机（无缝三维地球 ⇄ 太空系）防竞态跳回创33硬契约
// ============================================================================
const appTsx = readText('src/App.tsx');
const mountTs = readText('src/features/shell/useWorldSceneMount.ts');
const terrainTs = readText('src/engine/bibleWorld/terrainBuild.ts');
const inputTs = readText('src/engine/bibleWorld/inputEvents.ts');

if (!/onEnterDeepSpaceFromSeamless[\s\S]{0,360}cosmicScaleLevel\.value\s*=\s*1\.5/.test(appTsx)) {
  fails.push('状态机违规 [src/App.tsx]: onEnterDeepSpaceFromSeamless 必须在切换前同步锁定 cosmicScaleLevel.value = 1.5，防止首帧闪现旧版创 33 HUD');
}
if (!/setCosmicLevel\(\s*targetLevel\s*,\s*true\s*\)/.test(mountTs)) {
  fails.push('状态机违规 [useWorldSceneMount.ts]: 进入太空挂载时必须调用 setCosmicLevel(targetLevel, true) 瞬时直达轨道，严禁从地面 0 慢飞引发触屏中断');
}
if (!/bw\.targetCosmicLevel\s*<\s*0\.01\s*&&\s*!bw\.flightAnim/.test(terrainTs)) {
  fails.push('状态机违规 [terrainBuild.ts]: initWorldFromRealDemImpl 必须校验 targetCosmicLevel < 0.01 && !bw.flightAnim，防止异步 DEM 回调把太空镜头劫持回创 33');
}
if (!/onReturnToSeamlessFromSpace/.test(inputTs)) {
  fails.push('状态机违规 [inputEvents.ts]: 从太空滚轮/双指放大过近地阈值时必须触发 onReturnToSeamlessFromSpace 直回无缝地球，严禁漏回旧沙盘');
}

// ============================================================================
// 4. 顶栏经文字幕无框天际柔雾通透度契约
// ============================================================================
const stagePlayCss = readText('src/styles/seamless/stage-play.css');
const captionRuleMatch = stagePlayCss.match(/\.stage-map-caption\s*\{([\s\S]*?)\}/);
if (!captionRuleMatch) {
  fails.push('UI 契约违规 [stage-play.css]: 未找到 .stage-map-caption 样式定义');
} else {
  const body = captionRuleMatch[1];
  if (!/background:\s*transparent/.test(body) || !/border:\s*none/.test(body) || !/box-shadow:\s*none/.test(body)) {
    fails.push('UI 契约违规 [stage-play.css]: .stage-map-caption 必须保持无框透明悬浮 (background: transparent; border: none; box-shadow: none)');
  }
}
if (!/\.stage-caption-top-mist/.test(stagePlayCss)) {
  fails.push('UI 契约违规 [stage-play.css]: 缺失顶部天际柔雾渐隐层 .stage-caption-top-mist');
}

const scaleRulerSpec = readText('src/data/scaleRulerSpec.ts');
if (!/DEFAULT_STAGE_SPAN_KM\s*=\s*5/.test(scaleRulerSpec) || !/id:\s*'focus'[\s\S]{0,80}zoom:\s*13\.23/.test(scaleRulerSpec)) {
  fails.push('默认视距契约违规 [scaleRulerSpec.ts]: 舞台剧默认现场视距必须锁定为 DEFAULT_STAGE_SPAN_KM = 5（约 5.0 km，zoom=13.23）');
}

// ============================================================================
// 5. 真实比例耶路撒冷城内外生活完整度门禁（D-358 取代 22 倍沙盘的 5–11km 双环生活圈）：
//    城外农田带 + 城中生活场景 + 干活的人（打水 / 驴驮 / 织布 / 打铁 / 扬场 / 制陶）三样都挂在新城上
// ============================================================================
const realCityTs = readText(`${REAL_JLM_DIR}/realJerusalemCity.ts`);
const workSpecTs = readText('src/engine/seamless/cities/jerusalemWorkSitesSpec.ts');
const lifeSpecTs = readText('src/engine/seamless/cities/jerusalemCityLifeSpec.ts');
const workKinds = new Set([...workSpecTs.matchAll(/kind:\s*'(draw_water|donkey_haul|weaving|smithing|winnowing|pottery)'/g)].map((m) => m[1]));
const lifeTemplates = (lifeSpecTs.match(/id:\s*'life_/g) ?? []).length;
const nearLifeTs = readText(`${REAL_JLM_DIR}/nearLife.ts`);
// 城外农田带已按 JOSHUA 2026-12-15 决定下线（「一块一块不好看，去掉」），只校验 nearLife 挂载
const mounted = ['./nearLife'].filter((m) => !realCityTs.includes(`import('${m}')`));
if (!/buildJerusalemWorkSites/.test(nearLifeTs) || !/buildJerusalemCityLife/.test(nearLifeTs)) mounted.push('nearLife 未同时构建生活场景与干活的人');
if (mounted.length || workKinds.size < 6 || lifeTemplates < 10) {
  fails.push(
    `真实耶路撒冷城内外生活不完整: 未挂载=${mounted.join(',') || '无'}, 干活种类=${workKinds.size}(须=6), 生活场景模板=${lifeTemplates}(须>=10)`,
  );
}

// ============================================================================
// 6. 《帝国时代 II》级纯净双层声景硬门禁（1 轨器乐 BGM + 1 轨真实自然声，零异调假音效打架）
// ============================================================================
const soundEngineTs = readText('src/audio/worldSoundscapeEngine.ts');
if (!/MAX_CONCURRENT_AMBIENT_LOOPS\s*=\s*1\b/.test(soundEngineTs)) {
  fails.push('声景混音违规 [worldSoundscapeEngine.ts]: 必须锁定 MAX_CONCURRENT_AMBIENT_LOOPS = 1，严禁多条环境循环声叠压混战');
}
if (!/AMB_TO_BGM_MAX_RATIO\s*=\s*0\.5[0-9]\b/.test(soundEngineTs)) {
  fails.push('声景混音违规 [worldSoundscapeEngine.ts]: 自然环境声增益必须压在 BGM 约 0.5x~0.58x 以下，严禁环境底噪盖过主配乐');
}
if (/scheduleNextCreatureCall|ONE_SHOT_SFX_URLS\[/.test(soundEngineTs)) {
  fails.push('声景纯净度违规 [worldSoundscapeEngine.ts]: 严禁在后台自动轮播或切幕插播由配乐模型生成的 10 秒假动物/号角短曲');
}

// ============================================================================
// 7. 古沙盘零首屏卫星 + 纯矢量海洋海岸层契约（防回退首屏加载 ArcGIS 卫星底图）
// ============================================================================
const basemapBuilderTs = readText('src/engine/seamless/basemapStyleBuilder.ts');
const basemapBuilderFnMatch = basemapBuilderTs.match(
  /export function buildSeamlessBasemapStyle[\s\S]*?(?=export function ensureSatelliteImageryLayer|$)/,
);
if (!basemapBuilderFnMatch || /ancient-earth-raster|ancient-imagery/.test(basemapBuilderFnMatch[0])) {
  fails.push(
    '底图契约违规 [basemapStyleBuilder.ts]: buildSeamlessBasemapStyle 严禁预置 ancient-earth-raster 或 ancient-imagery，必须通过 ensureSatelliteImageryLayer 按需延迟挂载',
  );
}
const modernRefTs =
  readText('src/engine/seamless/modernReferenceLayers.ts') +
  '\n' +
  readText('src/engine/seamless/oceanWaveStyle.ts');
if (
  !/ancient-ocean-vector/.test(modernRefTs) ||
  !/ancient-ocean-shore/.test(modernRefTs) ||
  !/'ocean'/.test(modernRefTs)
) {
  fails.push(
    '矢量海洋契约违规 [modernReferenceLayers.ts]: 必须挂载 ancient-ocean-vector 与 ancient-ocean-shore，并严格过滤 class == ocean',
  );
}
const seamlessEngineTs = readText('src/engine/SeamlessAtlasEngine.ts');
if (!/ancient-ocean-vector/.test(seamlessEngineTs) || !/ancient-ocean-shore/.test(seamlessEngineTs)) {
  fails.push(
    '底图切换契约违规 [SeamlessAtlasEngine.ts]: setBasemapStyle 必须同步切换 ancient-ocean-vector 与 ancient-ocean-shore 显隐',
  );
}

// ============================================================================
// 8. 圣经全域视野流式城邑生态带与性能池硬门禁
// ============================================================================
const villageCatalog = readText('src/data/israelSettlementCatalog.ts');
const villageGen = readText('src/engine/seamless/villages/israelVillageGenerator.ts');
const villageStreamer = readText('src/engine/seamless/villages/israelVillageStreamer.ts');
const villageBuilder = readText('src/engine/seamless/villages/israelVillageBuilder.ts');

const highlandFnMatch = villageGen.match(/function pickFoliageKind[\s\S]*?\n\}/);
if (!highlandFnMatch) {
  fails.push('圣经全域村庄生态违规 [israelVillageGenerator.ts]: 缺失 pickFoliageKind 生态带树种映射');
} else {
  const afterHighland = highlandFnMatch[0].split("if (biome === 'galilee_basalt')")[1] ?? '';
  const grecoTail = afterHighland.split("if (biome === 'greco_roman')")[1] ?? '';
  const highlandTail = afterHighland.split('// judean_highland')[1] ?? '';
  if (/'palm'/.test(highlandTail) || /'palm'/.test(grecoTail)) {
    fails.push('圣经全域村庄生态违规 [israelVillageGenerator.ts]: judean_highland 与 greco_roman 严禁混入低地绿洲树种 palm');
  }
}

const maxActiveM = villageStreamer.match(/MAX_ACTIVE_VILLAGES\s*=\s*(\d+)/);
const maxCachedM = villageStreamer.match(/MAX_CACHED_VILLAGES\s*=\s*(\d+)/);
if (!maxActiveM || Number(maxActiveM[1]) > 8) {
  fails.push(`圣经全域村庄性能违规 [israelVillageStreamer.ts]: 同屏村庄上限 MAX_ACTIVE_VILLAGES 必须 <= 8 (当前=${maxActiveM?.[1] ?? 'missing'})`);
}
if (!maxCachedM || Number(maxCachedM[1]) > 16) {
  fails.push(`圣经全域村庄性能违规 [israelVillageStreamer.ts]: LRU 缓存上限 MAX_CACHED_VILLAGES 必须 <= 16 (当前=${maxCachedM?.[1] ?? 'missing'})`);
}
if (!/victim\.dispose\(\)/.test(villageStreamer) || !/dispose\s*=\s*\(\)/.test(villageBuilder)) {
  fails.push('圣经全域村庄显存违规: israelVillageStreamer 与 israelVillageBuilder 必须保留滑出视野后的 dispose() 回收链路');
}
if (!/ISRAEL_NAMED_SETTLEMENTS/.test(villageCatalog)) {
  fails.push('圣经全域村庄目录缺失 ISRAEL_NAMED_SETTLEMENTS 导出');
}

if (fails.length > 0) {
  console.error(`[check:realism] 发现 ${fails.length} 项自审未达标硬伤：\n - ` + fails.join('\n - '));
  process.exit(1);
}

console.log(
  `[check:realism] 通过（圣地海拔生态矩阵 · ${REQUIRED_WALK_SHEETS.length} 套 5x4 步态像素帧差 · 太空跨尺度防竞态 · 无框天际字幕契约 0 违规）`,
);
