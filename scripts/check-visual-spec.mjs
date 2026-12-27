#!/usr/bin/env node
/**
 * 视觉标准门禁（D-370，四步法第三步）：3D 是否照「照片转数据」的标准建出来，程序逐项核对，不靠人眼。
 * 标准：src/data/archaeology/visualSpecs/*.json。目前接入：herod_temple（希律圣殿与内院）、herod_walls（耶稣时代城墙，D-377）、antonia_fortress（安东尼亚堡，D-379）、judean_house（典型民居，D-380）、siloam_pool（西罗亚池，D-387）、city_of_david（大卫城阶梯石结构与大石结构，D-387）、herod_palace（希律王宫与三塔，D-395）。
 *  ① 构件：真的调用建模函数，拿它返回的 built（实际建了什么）和标准逐项比——数量、每边门数、柱廊几面；
 *  ② 尺寸：规划数据里的内院、圣所、祭坛尺寸与标准的肘数一致，肘长与规划共用同一个值；
 *  ③ 材质：尼迦挪门用铜色、圣所正面用金色（按 palette 对象逐件数）；
 *  ④ 颜色：「令牌主色 × 贴图均色」的色相与「参考照片石灰岩色 − 地图暖光偏移」的差距不超过标准写的容差。
 * 用法：node scripts/check-visual-spec.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { pythonBin } from './py-bin.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const fails = [];
const notes = [];

/** stubTokens：外观套件取色要读 DOM 里的 CSS 令牌，形制核对不看颜色，换成固定色的桩 */
const tokenStub = {
  name: 'token-stub',
  setup(b) {
    b.onResolve({ filter: /\/sceneTokens$/ }, () => ({ path: 'sceneTokens', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: "export const readSceneTokenColor = () => '#cccccc';", loader: 'js' }));
  },
};

async function loadTs(rel, { stubTokens = false } = {}) {
  const res = await esbuild.build({ entryPoints: [join(ROOT, rel)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', plugins: stubTokens ? [tokenStub] : [] });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
}

function srgbToLab([r, g, b]) {
  const lin = (v) => {
    v /= 255;
    return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function tokenRgb(name) {
  const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const m = new RegExp(`${name}:\\s*#([0-9a-fA-F]{6})`).exec(css);
  if (!m) throw new Error(`tokens.css 找不到 ${name}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
}

async function checkHerod() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/herod_temple.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const herod = await loadTs('src/engine/seamless/cities/realJerusalem/herodCourts.ts');
  const plans = await loadTs('src/data/jerusalem/realCityPlans.ts');
  const shared = await loadTs('src/data/jerusalem/realCityShared.ts');
  const THREE = await import('three');
  const tag = '[herod_temple]';

  // ② 尺寸
  if (Math.abs(shared.CUBIT_M - spec.cubitM) > 1e-9) fails.push(`${tag} 肘长不一致：规划 ${shared.CUBIT_M} 米，标准 ${spec.cubitM} 米`);
  const plan = plans.REAL_JERUSALEM_PLANS.herod ?? Object.values(plans.REAL_JERUSALEM_PLANS).find((p) => p.monuments?.some((m) => m.id === 'her-temple'));
  const mon = (id) => plan?.monuments.find((m) => m.id === id);
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.05, b * 0.02);
  const courts = mon('her-inner-courts');
  const temple = mon('her-temple');
  const altar = mon('her-altar');
  if (!courts || !temple || !altar) fails.push(`${tag} 规划里缺 her-inner-courts / her-temple / her-altar`);
  else {
    if (!near(courts.size[0], 135 * spec.cubitM)) fails.push(`${tag} 内院宽 ${courts.size[0]} 米，标准 135 肘 = ${(135 * spec.cubitM).toFixed(2)} 米`);
    if (!near(courts.size[1], 322 * spec.cubitM)) fails.push(`${tag} 内院长 ${courts.size[1]} 米，标准 322 肘 = ${(322 * spec.cubitM).toFixed(2)} 米`);
    const f = C.sanctuary_facade;
    if (!near(temple.size[0], f.widthCubits * spec.cubitM)) fails.push(`${tag} 圣所正面宽 ${temple.size[0]} 米，标准 ${f.widthCubits} 肘`);
    if (!near(temple.size[2], f.heightCubits * spec.cubitM)) fails.push(`${tag} 圣所高 ${temple.size[2]} 米，标准 ${f.heightCubits} 肘`);
    if (!near(altar.size[0], C.altar.baseCubits * spec.cubitM)) fails.push(`${tag} 祭坛底边 ${altar.size[0]} 米，标准 ${C.altar.baseCubits} 肘`);
  }

  // ②b 东西轴间距（《米多》5:1）：用规划经纬度换算成米
  const sp = spec.spacingCubits;
  if (sp && courts && temple && altar) {
    const mPerLon = 111320 * Math.cos((courts.at[1] * Math.PI) / 180);
    const east = (m) => (m.at[0] - courts.at[0]) * mPerLon; // 相对内院中心，向东为正
    const courtE = courts.size[1] / 2;
    const nicanor = courtE - (C.women_court.sizeCubits?.[1] ?? 135) * spec.cubitM;
    const altarE = east(altar) + altar.size[0] / 2;
    const altarW = east(altar) - altar.size[0] / 2;
    const porch = east(temple) + temple.size[1] / 2;
    const back = east(temple) - temple.size[1] / 2;
    const chk = (name, got, cubits) => {
      const want = cubits * spec.cubitM;
      notes.push(`${name} ${got.toFixed(1)}/${want.toFixed(1)} 米`);
      if (Math.abs(got - want) > sp.toleranceM) fails.push(`${tag} ${name} ${got.toFixed(1)} 米，标准 ${cubits} 肘 = ${want.toFixed(1)} 米（《米多》5:1）`);
    };
    chk('尼迦挪门到祭坛', nicanor - altarE, sp.nicanorToAltar);
    chk('祭坛到殿廊', altarW - porch, sp.altarToPorch);
    chk('殿后到内院西墙', back - -courtE, sp.behindTemple);
  }

  // ① 构件 + ③ 材质：真跑建模函数
  const col = (n) => Object.assign(new THREE.Color(), { _name: n });
  const pal = Object.fromEntries(['stone', 'stoneShade', 'rubble', 'rubbleShade', 'linen', 'plaster', 'gold', 'bronze', 'cedar', 'deep', 'water'].map((n) => [n, col(n)]));
  const size = courts?.size ?? [70.88, 169.05, 12];
  const m = { x: 0, z: 0, footprint: [], src: { id: 'her-inner-courts', kind: 'other', rotDeg: 90, size } };
  const res = herod.buildHerodCourts(m, pal, () => 0);
  const boxCalls = [];
  const box = (...a) => boxCalls.push({ color: a[6]._name });
  const tw = temple?.size ?? [52.5, 52.5, 52.5];
  const sanct = herod.buildHerodSanctuary(box, tw[0], tw[1], tw[2], pal);
  const altarCalls = [];
  const aw = altar?.size ?? [16.8, 16.8, 5.25];
  const altarBuilt = herod.buildHerodAltar((...a) => altarCalls.push(a), aw[0], aw[1], aw[2], pal);
  const built = { ...res.built };
  for (const src of [sanct, altarBuilt]) for (const [k, v] of Object.entries(src)) built[k] = (built[k] ?? 0) + v;
  // 坡道朝向：按祭坛方位角把本地坐标转成世界（x 东、z 南），坡道中心应落在标准写的那一侧
  if (C.altar_ramp && altar) {
    const rot = (-altar.rotDeg * Math.PI) / 180;
    const ramp = altarCalls.filter((a) => Math.abs(a[2] - C.altar_ramp.widthCubits * spec.cubitM) < 0.01);
    const southward = ramp.length && ramp.every((a) => -a[3] * Math.sin(rot) + a[5] * Math.cos(rot) > 0);
    const wantSouth = C.altar_ramp.side === 'south';
    if (!ramp.length) fails.push(`${tag} 燔祭坛坡道没建或宽度不是 ${C.altar_ramp.widthCubits} 肘`);
    else if (Boolean(southward) !== wantSouth) fails.push(`${tag} 燔祭坛坡道应在${wantSouth ? '南' : '北'}面（${C.altar_ramp.source}）`);
    if (C.altar_horns?.material === 'stone' && altarCalls.some((a) => a[6]._name === 'bronze')) fails.push(`${tag} 第二圣殿石坛不该有铜件（${C.altar_horns.source}）`);
  }
  const DIM_ONLY = new Set(['women_court', 'altar']);
  for (const c of spec.components) {
    if (DIM_ONLY.has(c.id)) continue;
    const got = built[c.id] ?? 0;
    const want = c.count ?? (c.countPerSide ? c.countPerSide * 2 : c.sides ?? null);
    if (want !== null && got !== want) fails.push(`${tag} 构件「${c.zh}」应为 ${want}，3D 实际 ${got}（出处：${c.source}）`);
    else if (want === null && got < 1) fails.push(`${tag} 构件「${c.zh}」3D 里没有（出处：${c.source}）`);
  }
  // ①b 上层院子柱廊（D-386）：南北各一排，柱真的立在抬高的院面上、高度读标准，门楼处留空
  const ucc = C.upper_court_colonnades;
  if (ucc) {
    const lift = herod.HEROD_TERRACE_LIFT;
    const cols = res.parts
      .map((p) => {
        p.geo.computeBoundingBox();
        return p.geo.boundingBox;
      })
      .filter((b) => Math.abs(b.min.y - lift) < 1e-6 && Math.abs(b.max.y - b.min.y - ucc.columnHeightM) < 1e-6);
    if (cols.length < 2 * 8) fails.push(`${tag} 上层院子柱廊的柱只有 ${cols.length} 根（两侧至少各 8 根，${ucc.source}）`);
    const mid = cols.map((b) => (b.min.x + b.max.x) / 2);
    if (new Set(mid.map((x) => Math.round(x))).size < 2) fails.push(`${tag} 上层院子柱廊没分南北两侧建`);
    notes.push(`上层院子柱廊 ${cols.length} 根`);
  }
  // ①c 博物馆配图渲染脚本（O-39，D-386）：标准里写了固定机位与输出路径，脚本与现有图片都在
  const ms = spec.museumSprite;
  if (ms) {
    if (!existsSync(join(ROOT, ms.script))) fails.push(`${tag} 博物馆配图渲染脚本不存在：${ms.script}`);
    const cam = ms.camera ?? {};
    if (!['lat', 'lon', 'zoom', 'pitch', 'bearing'].every((k) => Number.isFinite(cam[k]))) fails.push(`${tag} museumSprite.camera 缺 lat/lon/zoom/pitch/bearing`);
    if (ms.background !== 'transparent') fails.push(`${tag} museumSprite.background 应为 transparent`);
    const img = join(ROOT, ms.output);
    if (!existsSync(img)) fails.push(`${tag} 博物馆配图不存在：${ms.output}`);
    else {
      const head = readFileSync(img).subarray(0, 12);
      if (head.toString('latin1', 0, 4) !== 'RIFF' || head.toString('latin1', 8, 12) !== 'WEBP') fails.push(`${tag} 博物馆配图不是 WebP：${ms.output}`);
    }
  }
  const partColors = res.parts.map((p) => p.color._name);
  if (C.nicanor_gate.material === 'bronze' && !partColors.includes('bronze')) fails.push(`${tag} 尼迦挪门应为铜色（${C.nicanor_gate.source}）`);
  if (C.facade_gold.material === 'gold' && !boxCalls.some((b) => b.color === 'gold')) fails.push(`${tag} 圣所正面缺金饰（${C.facade_gold.source}）`);
  if (Math.abs(herod.HEROD_TERRACE_LIFT - C.upper_court_lift.riseCubits * spec.cubitM) > 1e-6) fails.push(`${tag} 上层院子抬高与标准不符`);

  // ④ 颜色
  const lim = spec.colors.limestone;
  const tex = JSON.parse(execFileSync(pythonBin(), [join(ROOT, 'scripts/visual-spec/texture-mean.py'), join(ROOT, 'public/textures/city/jerusalem_dressed_limestone.webp')], { encoding: 'utf8' }));
  for (const tok of ['--arch-linen', '--arch-limestone']) {
    const rgb = tokenRgb(tok).map((v, i) => (v * tex[i]) / 255);
    const lab = srgbToLab(rgb);
    const [sa, sb] = lim.lightingShiftAb ?? [0, 0]; // 地图暖光偏移：材质色 = 照片色 − 偏移，拍出来才等于照片色
    const dab = Math.hypot(lab[1] - (lim.lab[1] - sa), lab[2] - (lim.lab[2] - sb));
    notes.push(`${tok}×贴图 Lab(${lab.map((v) => v.toFixed(1)).join(',')}) 与照片色相差 ${dab.toFixed(1)}`);
    if (dab > lim.toleranceAb) fails.push(`${tag} 石灰岩颜色 ${tok}×贴图 与参考照片色相差 ${dab.toFixed(1)}，超过容差 ${lim.toleranceAb}`);
  }
  notes.push(`构件 ${Object.keys(built).length} 类已核对`);
}

async function checkWalls() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/herod_walls.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[herod_walls]';
  const cu = (n) => Math.round(n * spec.cubitM * 100) / 100;
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.05, b * 0.02);
  const shared = await loadTs('src/data/jerusalem/realCityShared.ts');
  if (Math.abs(shared.CUBIT_M - spec.cubitM) > 1e-9) fails.push(`${tag} 肘长不一致：规划 ${shared.CUBIT_M}，标准 ${spec.cubitM}`);
  const L = await loadTs('src/engine/seamless/cities/realJerusalem/cityLayout.ts');
  const W = await loadTs('src/engine/seamless/cities/realJerusalem/wallBuilder.ts');
  const geo = await loadTs('src/engine/seamless/cities/realJerusalem/geo.ts');
  const THREE = await import('three');
  const lay = L.buildCityLayout(L.planForEra('herod', 'standing'));
  const plan = lay.plan;

  // ② 尺寸：外廓与第一城墙北段的墙身高、墙厚；塔、垛口、门楼尺寸
  for (const w of [plan.outerWall, ...plan.innerWalls.filter((x) => x.id === 'her-first-north')]) {
    if (!near(w.height, cu(spec.wall.bodyCubits))) fails.push(`${tag} ${w.name} 墙身高 ${w.height} 米，标准 ${spec.wall.bodyCubits} 肘（${spec.wall.source}）`);
    if (!near(w.thickness, cu(spec.wall.thicknessCubits))) fails.push(`${tag} ${w.name} 墙厚 ${w.thickness} 米，标准 ${spec.wall.thicknessCubits} 肘`);
  }
  const st = lay.wallStyle;
  const want = {
    towerSizeM: cu(C.towers.sizeCubits),
    towerRiseM: cu(C.towers.riseAboveWallCubits),
    merlonHeightM: cu(C.merlons.heightCubits),
    gateTowerSizeM: cu(C.gatehouses.towerSizeCubits),
    gateTowerRiseM: cu(C.gatehouses.riseAboveWallCubits),
  };
  for (const [k, v] of Object.entries(want)) if (!(st[k] > 0) || !near(st[k], v)) fails.push(`${tag} 城墙外观 ${k} = ${st[k]}，标准 ${v} 米`);
  if (!st.plainNear?.length) fails.push(`${tag} 没有把圣殿山围墙标成平墙（${C.temple_mount_plain_wall.source}）`);

  // 希律三塔
  for (const t of C.herod_towers.items) {
    const m = plan.monuments.find((x) => x.id === t.monumentId);
    if (!m) fails.push(`${tag} 规划里缺 ${t.zh}`);
    else if (!near(m.size[0], cu(t.sizeCubits)) || !near(m.size[2], cu(t.heightCubits))) fails.push(`${tag} ${t.zh} ${m.size[0]}×${m.size[2]} 米，标准 ${t.sizeCubits} 肘见方、高 ${t.heightCubits} 肘（${C.herod_towers.source}）`);
  }

  // ① 构件：真跑建模函数
  const c = new THREE.Color();
  const res = W.buildCityWalls(
    [{ spec: plan.outerWall, line: lay.outer, ring: lay.outer }, ...plan.innerWalls.map((spec, i) => ({ spec, line: lay.inner[i] }))],
    lay.gates,
    { stone: c, stoneShade: c, gate: c },
    new THREE.MeshBasicMaterial(),
    false,
    st,
  );
  const b = res.built;
  const T = C.towers;
  if (Math.abs(b.towers - T.countTotal) > T.countTotal * T.toleranceRatio) fails.push(`${tag} 城墙方塔 ${b.towers} 座，标准 ${T.countTotal} 座 ±${Math.round(T.toleranceRatio * 100)}%（${T.source}）`);
  if (b.merlons < 1) fails.push(`${tag} 墙头没有垛口（${C.merlons.source}）`);
  // 独立算：哪些门在圣殿山平墙上（不该有门楼），其余每道门恰好一座双塔门楼
  const ring = shared.HEROD_MOUNT.map((p) => geo.toLocal(L.REAL_JERUSALEM_FRAME, p)); // 不用建模传进来的区域，独立算
  const within = C.temple_mount_plain_wall.withinM;
  const onPlain = (x, z) => ring.some((p, i) => i < ring.length - 1 && geo.distToSegment(x, z, p, ring[i + 1]) < within);
  const wallLines = [lay.outer, ...lay.inner];
  const gatesOnWall = lay.gates.filter((g) => wallLines.some((l) => geo.nearestOnPolyline(g.x, g.z, l).dist < 14));
  const wantGatehouses = gatesOnWall.filter((g) => !onPlain(g.x, g.z)).length;
  if (b.gatehouses !== wantGatehouses) fails.push(`${tag} 城门门楼 ${b.gatehouses} 座，应为 ${wantGatehouses} 座（每道城门一座，圣殿山上的门不建；${C.gatehouses.source}）`);
  if (b.gateTowers !== b.gatehouses * C.gatehouses.towersPerGate) fails.push(`${tag} 门楼塔 ${b.gateTowers} 座，应为每门 ${C.gatehouses.towersPerGate} 座`);
  const badTowers = b.towerAt.filter(([x, z]) => onPlain(x, z)).length;
  if (badTowers) fails.push(`${tag} 圣殿山平墙上建了 ${badTowers} 座塔（${C.temple_mount_plain_wall.source}）`);
  if (b.plainPieces < 1) fails.push(`${tag} 圣殿山平墙段一段也没识别到`);

  // ④ 颜色：与圣殿同一张凿石贴图（颜色只在 herod_temple 记一份，那边已核对）
  const ref = JSON.parse(readFileSync(join(ROOT, `src/data/archaeology/visualSpecs/${spec.colorRef.spec}.json`), 'utf8'));
  if (!ref.colors?.[spec.colorRef.key]) fails.push(`${tag} 颜色引用 ${spec.colorRef.spec}.${spec.colorRef.key} 不存在`);
  const city = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/realJerusalemCity.ts'), 'utf8');
  if (!/buildCityWalls\([\s\S]{0,400}?dressedMat,/.test(city)) fails.push(`${tag} 城墙没用按参考照片取色的凿石材质 dressedMat`);

  notes.push(`城墙：塔 ${b.towers}/${T.countTotal}、门楼 ${b.gatehouses}、圣殿山平墙 ${b.plainPieces} 段`);
}

async function checkAntonia() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/antonia_fortress.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[antonia_fortress]';
  const cu = (n) => n * spec.cubitM;
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.05, b * 0.02);
  const A = await loadTs('src/engine/seamless/cities/realJerusalem/antoniaFortress.ts');
  const plans = await loadTs('src/data/jerusalem/realCityPlans.ts');
  const shared = await loadTs('src/data/jerusalem/realCityShared.ts');
  const L = await loadTs('src/engine/seamless/cities/realJerusalem/cityLayout.ts');
  const geo = await loadTs('src/engine/seamless/cities/realJerusalem/geo.ts');
  const THREE = await import('three');
  const mon = plans.REAL_JERUSALEM_PLANS.herod.monuments.find((m) => m.id === spec.monumentId);
  if (!mon) return void fails.push(`${tag} 规划里缺 ${spec.monumentId}`);
  if (!near(mon.size[2], cu(C.curtain_walls.heightCubits))) fails.push(`${tag} 规划高 ${mon.size[2]} 米，标准堡身 ${C.curtain_walls.heightCubits} 肘（${C.curtain_walls.source}）`);
  if (!near(A.ANTONIA_BODY_H, cu(C.curtain_walls.heightCubits))) fails.push(`${tag} 建模堡身高 ${A.ANTONIA_BODY_H} 米，标准 ${C.curtain_walls.heightCubits} 肘`);

  // ① 真跑建模函数，记下每个盒子
  const col = (n) => Object.assign(new THREE.Color(), { _name: n });
  const pal = Object.fromEntries(['stone', 'stoneShade', 'rubble', 'rubbleShade', 'linen', 'plaster', 'gold', 'bronze', 'cedar', 'deep', 'water'].map((n) => [n, col(n)]));
  const boxes = [];
  const [w, d] = mon.size;
  const res = A.buildAntonia((...a) => boxes.push(a), w, d, mon.rotDeg, pal);
  for (const c of spec.components) {
    const got = res.built[c.id] ?? 0;
    const want = c.count ?? c.sides ?? null;
    if (want !== null && got !== want) fails.push(`${tag} 构件「${c.zh}」应为 ${want}，3D 实际 ${got}（出处：${c.source}）`);
    else if (want === null && got < 1) fails.push(`${tag} 构件「${c.zh}」3D 里没有（出处：${c.source}）`);
  }
  // 世界方位：与 monuments.ts place() 同一套旋转（x 东、z 南）
  const r = geo.bearingToRotY(mon.rotDeg);
  const toW = (lx, lz) => ({ east: lx * Math.cos(r) + lz * Math.sin(r), south: -lx * Math.sin(r) + lz * Math.cos(r) });
  const tallest = res.towers.reduce((a, b) => (b.h > a.h ? b : a));
  const seCorner = res.towers.reduce((a, b) => { const A1 = toW(a.lx, a.lz), B1 = toW(b.lx, b.lz); return B1.east + B1.south > A1.east + A1.south ? b : a; });
  if (tallest !== seCorner) { const t = toW(tallest.lx, tallest.lz); fails.push(`${tag} 最高的塔在${t.east > 0 ? '东' : '西'}${t.south > 0 ? '南' : '北'}角，应在东南角（${C.se_tower.source}）`); }
  if (!near(tallest.h, cu(C.se_tower.heightCubits))) fails.push(`${tag} 东南塔高 ${tallest.h.toFixed(1)} 米，标准 ${C.se_tower.heightCubits} 肘`);
  for (const t of res.towers) if (t !== tallest && !near(t.h, cu(C.corner_towers.heightCubits))) fails.push(`${tag} 角塔高 ${t.h.toFixed(1)} 米，标准 ${C.corner_towers.heightCubits} 肘`);
  // 独立核对：所有盒子里最高的顶 = 东南塔（不信 res.towers）
  const topOf = (a) => a[4] + a[1] / 2;
  const maxTop = Math.max(...boxes.map(topOf));
  const top = boxes.find((a) => topOf(a) === maxTop);
  const tw = toW(top[3], top[5]);
  if (!(tw.east > 0 && tw.south > 0)) fails.push(`${tag} 全堡最高点不在东南角（${C.se_tower.source}）`);
  // 矮墙 3 肘
  const lowH = cu(C.outer_low_wall.heightCubits);
  if (boxes.filter((a) => near(a[1], lowH)).length < 4) fails.push(`${tag} 堡前矮墙不是 ${C.outer_low_wall.heightCubits} 肘高（${C.outer_low_wall.source}）`);
  // 护坡是光滑石（linen 浅色），不是普通墙石
  if (!boxes.some((a) => a[6]._name === 'linen' && a[2] > w)) fails.push(`${tag} 岩基护坡没用光滑石板（${C.rock_facing.source}）`);
  // 中央院子露天：堡中心上方不能有墙体盖住
  if (boxes.some((a) => Math.abs(a[3]) < 1 && Math.abs(a[5]) < 1 && a[1] > 5)) fails.push(`${tag} 堡中心被实心体块盖住，应为露天院子（${C.open_court.source}）`);
  // 台阶朝圣殿：在堡南面，且落在圣殿山平台旁（≤25 米）
  const f = L.REAL_JERUSALEM_FRAME;
  const [cx, cz] = geo.toLocal(f, mon.at);
  const mount = shared.HEROD_MOUNT.map((p) => geo.toLocal(f, p));
  for (const s of res.stairs) {
    const v = toW(s.lx, s.lz);
    const x = cx + v.east, z = cz + v.south;
    const dist = geo.pointInPolygon(x, z, mount) ? 0 : Math.min(...mount.slice(1).map((p, i) => geo.distToSegment(x, z, mount[i], p)));
    if (v.south <= 0 || dist > 25) fails.push(`${tag} 台阶不在朝圣殿的一面（离圣殿山 ${dist.toFixed(0)} 米；${C.stairs_to_cloisters.source}）`);
  }
  const city = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/realJerusalemCity.ts'), 'utf8');
  if (!/buildMonuments\([^)]*dressedMat/.test(city)) fails.push(`${tag} 堡体没用按参考照片取色的凿石材质 dressedMat`);
  notes.push(`安东尼亚堡：东南塔 ${tallest.h.toFixed(1)} 米、角塔 ${res.towers.length} 座、台阶 ${res.stairs.length} 道`);
}

async function checkHouses() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/judean_house.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[judean_house]';
  const HF = await loadTs('src/engine/seamless/cities/realJerusalem/houseVariants.ts', { stubTokens: true });
  const kinds = new Set(HF.VARIANTS.map((v) => v.kind));
  for (const k of ['dwelling', 'courtyard', 'market']) if (!kinds.has(k)) fails.push(`${tag} 母版里缺 ${k}`);
  const near = (a, b, t = 0.06) => Math.abs(a - b) <= t;
  let dwellings = 0, dwellStairs = 0, slabsTotal = 0;
  HF.VARIANTS.forEach((v, vi) => {
    const B = [];
    HF.emitVariant(v, (b, w, h, d, x, y, z) => B.push({ b, w, h, d, x, y, z, bot: y - h / 2, top: y + h / 2 }));
    const name = `${v.kind}#${vi}`;
    // 房顶：灰泥薄板（平顶）
    const slabs = B.filter((o) => o.b === 'plaster' && o.h < 0.25 && o.w > 2 && o.d > 2);
    slabsTotal += slabs.length;
    // 栏杆：每块房顶四边都有 ≥ minHeight 的矮墙，紧贴板顶
    for (const s of slabs) {
      const rails = B.filter((o) => o.b === 'plaster' && o.h >= C.parapet.minHeightM && near(o.bot, s.y - 0.024, 0.1) &&
        Math.abs(o.x - s.x) <= s.w / 2 + 0.6 && Math.abs(o.z - s.z) <= s.d / 2 + 0.6);
      const side = (f) => rails.some(f);
      const ok = side((o) => o.z > s.z + s.d / 2 - 0.8 && o.w > s.w * 0.8) && side((o) => o.z < s.z - s.d / 2 + 0.8 && o.w > s.w * 0.8) &&
        side((o) => o.x > s.x + s.w / 2 - 0.8 && o.d > s.d * 0.8) && side((o) => o.x < s.x - s.w / 2 + 0.8 && o.d > s.d * 0.8);
      if (!ok) fails.push(`${tag} ${name} 有一块房顶（高 ${s.top.toFixed(1)} 米）四围栏杆不全（${C.parapet.source}）`);
    }
    if (v.kind !== 'market' && slabs.length === 0) fails.push(`${tag} ${name} 没有平顶（${C.flat_roof.source}）`);
    // 层数：墙体最高点（不含屋顶上的布篷、陶罐）
    const mass = B.filter((o) => o.b !== 'accent');
    const maxTop = Math.max(...mass.map((o) => o.top));
    const limit = C.storeys.maxStoreys * spec.storeyM + 1.2 + 0.75;
    if (maxTop > limit) fails.push(`${tag} ${name} 墙体高 ${maxTop.toFixed(1)} 米，超过 ${C.storeys.maxStoreys} 层上限 ${limit.toFixed(1)} 米（${C.storeys.source}）`);
    // 上房顶的梯：≥3 级窄石块，从地面/院子起，级高各不相同，最高一级够到最低那块房顶
    const minRoof = slabs.length ? Math.min(...slabs.map((s) => s.top)) : Infinity;
    const steps = B.filter((o) => o.b === 'stone' && o.bot <= 0.8 && o.h >= 1 && Math.min(o.w, o.d) <= 1.5);
    const hs = [...new Set(steps.map((o) => Math.round(o.h * 3)))];
    const hasStair = hs.length >= 3 && Math.max(...steps.map((o) => o.top)) >= minRoof * 0.9;
    if (v.kind === 'dwelling') { dwellings++; if (hasStair) dwellStairs++; }
    if (v.kind === 'courtyard' && !hasStair) fails.push(`${tag} ${name} 合院里没有上房顶的梯（${C.roof_access_courtyard.source}）`);
    // 合院：中央露天
    if (v.kind === 'courtyard') {
      const cz = v.d * 0.16;
      if (B.some((o) => o.b !== 'accent' && o.top > 1.5 && o.w > 2 && o.d > 2 && Math.abs(o.x) < o.w / 2 && Math.abs(o.z - cz) < o.d / 2)) fails.push(`${tag} ${name} 院子中央被屋顶盖住（${C.open_court.source}）`);
      // 正门：前墙两段之间留门口
      const front = B.filter((o) => o.b === 'plaster' && o.z > v.d / 2 - 0.8 && o.h > 1.5);
      const gap = front.length >= 2 && !front.some((o) => Math.abs(o.x) < o.w / 2);
      if (!gap) fails.push(`${tag} ${name} 院门前墙没留门口（${C.front_door.source}）`);
    }
    if (v.kind === 'dwelling' && !B.some((o) => o.b === 'accent' && o.h >= 1.8 && o.d <= 0.4 && o.z > v.d / 2 - 0.3)) fails.push(`${tag} ${name} 正面没有门（${C.front_door.source}）`);
  });
  if (dwellings && dwellStairs / dwellings < C.roof_access_dwelling.minShare) fails.push(`${tag} 单户屋外挂石梯只有 ${dwellStairs}/${dwellings}，标准至少 ${C.roof_access_dwelling.minShare * 100}%（${C.roof_access_dwelling.source}）`);
  const city = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/realJerusalemCity.ts'), 'utf8');
  if (!/buildHouseField\([^)]*stone:\s*dressedMat,\s*plaster:\s*dressedMat/.test(city)) fails.push(`${tag} 民居墙面没用按参考照片取色的凿石材质 dressedMat（D-374）`);
  notes.push(`民居：母版 ${HF.VARIANTS.length} 个、房顶 ${slabsTotal} 块带栏杆、单户屋外挂梯 ${dwellStairs}/${dwellings}`);
}

/** 两件新标准共用：按标准的 eras 逐时代核对规划里有哪些地标，并核对石色与圣殿石灰岩色的色相差 */
async function checkEraList(tag, spec, plans, isMine) {
  for (const [era, ids] of Object.entries(spec.eras)) {
    const got = plans.REAL_JERUSALEM_PLANS[era].monuments.filter((m) => isMine(m)).map((m) => m.id).sort();
    if (JSON.stringify(got) !== JSON.stringify([...ids].sort())) fails.push(`${tag} ${era} 时代规划里应有 [${ids}]，实际 [${got}]（圣经时序见标准 notes）`);
  }
  for (const [id, v] of Object.entries(spec.monumentVariants)) {
    const m = Object.values(plans.REAL_JERUSALEM_PLANS).flatMap((p) => p.monuments).find((x) => x.id === id);
    if (!m) fails.push(`${tag} 规划里缺 ${id}（${v}）`);
  }
}

function checkStoneColor(tag, spec) {
  const lim = spec.colors.limestone;
  const ref = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/herod_temple.json'), 'utf8')).colors.limestone;
  if (!lim.lab || lim.lab.length !== 3 || /待/.test(lim.method)) fails.push(`${tag} 颜色还没用 sample-colors.py 取色写回`);
  else {
    const dab = Math.hypot(lim.lab[1] - ref.lab[1], lim.lab[2] - ref.lab[2]);
    notes.push(`${tag} 石色与圣殿石灰岩色相差 ${dab.toFixed(1)}`);
    if (dab > lim.toleranceAb) fails.push(`${tag} 照片石色与圣殿石灰岩色相差 ${dab.toFixed(1)}，超过容差 ${lim.toleranceAb}，共用同一张凿石贴图不再成立`);
  }
}

async function checkSiloam() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/siloam_pool.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[siloam_pool]';
  const near = (a, b, t = 0.15) => Math.abs(a - b) <= Math.max(t, b * 0.02);
  const S = await loadTs('src/engine/seamless/cities/realJerusalem/siloamPool.ts');
  const plans = await loadTs('src/data/jerusalem/realCityPlans.ts');
  const THREE = await import('three');
  // 时序：所罗门时代没有，水道自希西家才有
  await checkEraList(tag, spec, plans, (m) => m.kind === 'pool' && spec.monumentVariants[m.id]);
  const sol = plans.REAL_JERUSALEM_PLANS.solomon.monuments.filter((m) => /西罗亚|西拉|水道/.test(m.name) || /siloam|shelah|tunnel/.test(m.id));
  if (sol.length) fails.push(`${tag} 所罗门时代不该有西罗亚池 / 水道：${sol.map((m) => m.id)}（水道始于希西家，王下 20:20）`);
  const col = (n) => Object.assign(new THREE.Color(), { _name: n });
  const pal = Object.fromEntries(['stone', 'stoneShade', 'rubble', 'rubbleShade', 'linen', 'plaster', 'gold', 'bronze', 'cedar', 'deep', 'water'].map((n) => [n, col(n)]));
  const find = (id) => Object.values(plans.REAL_JERUSALEM_PLANS).flatMap((p) => p.monuments).find((x) => x.id === id);
  const sum = {};
  for (const [id, v] of Object.entries(spec.monumentVariants)) {
    const mon = find(id);
    if (!mon) continue;
    const [w, d, h] = mon.size;
    const want = C.pool_basin.dimsM[v];
    if (!near(w, want[0], 0.05) || !near(d, want[1], 0.05) || !near(h, want[2], 0.05)) fails.push(`${tag} ${id} 规划 ${mon.size} 米，标准 ${v} 为 ${want} 米（${C.pool_basin.source}）`);
    const boxes = [];
    const waters = [];
    const res = S.buildSiloam((...a) => boxes.push({ bw: a[0], bh: a[1], bd: a[2], x: a[3], y: a[4], z: a[5], c: a[6]._name }), (...a) => waters.push(a), w, d, v, pal);
    sum[v] = res.built;
    for (const c of spec.components) {
      if (!c.variants.includes(v)) {
        if ((res.built[c.id] ?? 0) > 0) fails.push(`${tag} ${v} 不该有「${c.zh}」（${c.source}）`);
        continue;
      }
      const wantN = c.countByVariant?.[v] ?? c.count;
      const got = res.built[c.id] ?? 0;
      if (got !== wantN) fails.push(`${tag} ${id} 构件「${c.zh}」应为 ${wantN}，3D 实际 ${got}（出处：${c.source}）`);
    }
    // 水面：恰好一块，落在池沿以内，不盖台阶
    if (waters.length !== 1) fails.push(`${tag} ${id} 水面应为一块，实际 ${waters.length}`);
    else {
      const [pw, pd, lx, lz] = waters[0];
      if (lx - pw / 2 < -w / 2 || lx + pw / 2 > w / 2 || lz - pd / 2 < -d / 2 || lz + pd / 2 > d / 2) fails.push(`${tag} ${id} 水面超出池沿`);
    }
    // 供水口：深色、高 / 宽读标准
    const mouth = boxes.find((b) => b.c === 'deep');
    if (!mouth || !near(mouth.bh, C.tunnel_mouth.heightM, 0.01)) fails.push(`${tag} ${id} 供水口缺失或高度不是 ${C.tunnel_mouth.heightM} 米（${C.tunnel_mouth.source}）`);
    if (v === 'stepped_pool') {
      const F = C.stair_flights;
      const steps = boxes.filter((b) => b.c === 'linen').sort((a, b) => a.z - b.z); // 台阶与平台，由北往南
      const n = F.count * F.stepsPerFlight + C.landings.count;
      if (steps.length !== n) fails.push(`${tag} 台阶与平台共 ${steps.length} 块，标准 ${F.count} 段 × ${F.stepsPerFlight} 级 + ${C.landings.count} 块平台 = ${n}`);
      const tops = steps.map((b) => b.y + b.bh / 2);
      for (let i = 1; i < tops.length; i++) if (!(tops[i] < tops[i - 1] - 0.01)) fails.push(`${tag} 台阶不是由北往南逐级下降（第 ${i} 块 ${tops[i].toFixed(2)} 米，前一块 ${tops[i - 1].toFixed(2)} 米）`);
      for (let i = 1; i < tops.length; i++) if (!near(tops[i - 1] - tops[i], F.stepRiseM, 0.01)) fails.push(`${tag} 第 ${i} 级落差 ${(tops[i - 1] - tops[i]).toFixed(2)} 米，标准级高 ${F.stepRiseM} 米`);
      if (steps.some((b) => b.z >= 0)) fails.push(`${tag} 台阶应全在池北半边（接阶梯街，${F.source}）`);
      if (!near(tops[0], h, 0.2)) fails.push(`${tag} 台阶总高 ${tops[0].toFixed(2)} 米，应约等于池深 ${h} 米`);
      const lands = steps.filter((b) => near(b.bd, C.landings.widthM, 0.01));
      if (lands.length !== C.landings.count) fails.push(`${tag} 平台宽 ${C.landings.widthM} 米的有 ${lands.length} 块，标准 ${C.landings.count} 块`);
      notes.push(`西罗亚大池：${F.count} 段 ${F.stepsPerFlight} 级 + ${lands.length} 平台，台阶总高 ${tops[0].toFixed(1)} 米`);
    }
  }
  // 时序：凿岩小池不带台阶
  if (sum.outlet_pool?.stair_flights) fails.push(`${tag} 希西家 / 尼希米时代的凿岩小池不该有台阶段（第二圣殿大池才有）`);
  // 接线：monuments.ts 真的走标准
  const mon = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/monuments.ts'), 'utf8');
  if (!/SILOAM_VARIANTS\[m\.src\.id\][\s\S]{0,200}buildSiloam\(/.test(mon)) fails.push(`${tag} monuments.ts 没有按标准调用 buildSiloam`);
  checkStoneColor(tag, spec);
}

async function checkCityOfDavid() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/city_of_david.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[city_of_david]';
  const near = (a, b, t = 0.05) => Math.abs(a - b) <= Math.max(t, b * 0.02);
  const D = await loadTs('src/engine/seamless/cities/realJerusalem/cityOfDavid.ts');
  const plans = await loadTs('src/data/jerusalem/realCityPlans.ts');
  const THREE = await import('three');
  await checkEraList(tag, spec, plans, (m) => spec.monumentVariants[m.id]);
  const col = (n) => Object.assign(new THREE.Color(), { _name: n });
  const pal = Object.fromEntries(['stone', 'stoneShade', 'rubble', 'rubbleShade', 'linen', 'plaster', 'gold', 'bronze', 'cedar', 'deep', 'water'].map((n) => [n, col(n)]));
  const find = (id) => Object.values(plans.REAL_JERUSALEM_PLANS).flatMap((p) => p.monuments).find((x) => x.id === id);
  for (const [id, v] of Object.entries(spec.monumentVariants)) {
    const mon = find(id);
    if (!mon) continue;
    const [w, d, h] = mon.size;
    const boxes = [];
    const rec = (...a) => boxes.push({ bw: a[0], bh: a[1], bd: a[2], x: a[3], y: a[4], z: a[5], c: a[6]._name });
    const res = v === 'stepped_structure' ? D.buildSteppedStructure(rec, w, d, h, pal) : D.buildLargeStone(rec, w, d, h, pal);
    for (const c of spec.components.filter((x) => x.variant === v)) {
      const wantN = c.count ?? c.sides;
      const got = res.built[c.id] ?? 0;
      if (got !== wantN) fails.push(`${tag} ${id} 构件「${c.zh}」应为 ${wantN}，3D 实际 ${got}（出处：${c.source}）`);
    }
    if (v === 'stepped_structure') {
      // 最高点 = 规划高；由东往西只升不降；斜坡石衣的坡角在标准范围内；下段占高 / 占宽读标准
      const top = Math.max(...boxes.map((b) => b.y + b.bh / 2));
      if (!near(top, h)) fails.push(`${tag} ${id} 最高 ${top.toFixed(1)} 米，规划高 ${h} 米`);
      const bl = [...res.blocks].sort((a, b) => b.eastX - a.eastX);
      for (let i = 1; i < bl.length; i++) if (bl[i].top < bl[i - 1].top - 1e-6) fails.push(`${tag} ${id} 由东往西高度不是只升不降（${C.terraces.source}）`);
      const terr = res.blocks.filter((b) => b.kind === 'terrace');
      const tTop = Math.max(...terr.map((b) => b.top));
      if (!near(tTop, h * C.terraces.shareOfHeight, 0.1)) fails.push(`${tag} ${id} 下段退台高 ${tTop.toFixed(1)} 米，标准占总高 ${C.terraces.shareOfHeight}`);
      const tops = new Set(terr.map((b) => b.top.toFixed(2)));
      if (tops.size !== C.terraces.count) fails.push(`${tag} ${id} 退台应有 ${C.terraces.count} 种不同高度，实际 ${tops.size}`);
      const glac = res.blocks.filter((b) => b.kind === 'glacis' && b.top < h);
      if (glac.length !== D.GLACIS_SLICES - 1 && glac.length !== D.GLACIS_SLICES) fails.push(`${tag} ${id} 斜坡石衣层数不对 ${glac.length}`);
      const run = w * C.glacis.shareOfWidth;
      const ang = (Math.atan((h - tTop) / run) * 180) / Math.PI;
      notes.push(`阶梯石结构 ${id}：退台 ${terr.length} 级、坡角 ${ang.toFixed(0)} 度、高 ${top.toFixed(0)} 米`);
      if (ang < C.glacis.angleDegRange[0] || ang > C.glacis.angleDegRange[1]) fails.push(`${tag} ${id} 斜坡石衣坡角 ${ang.toFixed(0)} 度，标准 ${C.glacis.angleDegRange.join('–')} 度（${C.glacis.source}）`);
      const sw = C.terraces.shareOfWidth + C.glacis.shareOfWidth + C.top_plateau.shareOfWidth;
      if (Math.abs(sw - 1) > 1e-6) fails.push(`${tag} 退台、斜坡、平台占宽合计 ${sw}，应为 1`);
    } else {
      const walls = boxes.filter((b) => near(b.bh, h) && (near(b.bd, C.large_walls.thicknessM, 0.01) || near(b.bw, C.large_walls.thicknessM, 0.01)));
      if (walls.length !== C.large_walls.sides) fails.push(`${tag} ${id} 墙厚 ${C.large_walls.thicknessM} 米的墙应有 ${C.large_walls.sides} 面，实际 ${walls.length}（${C.large_walls.source}）`);
      // 室内露天格局未全清：地面之上不得凭空多出隔墙
      if (boxes.filter((b) => b.bh > 1).length !== C.large_walls.sides) fails.push(`${tag} ${id} 多出了标准没写的隔墙（${C.large_floor.source}）`);
      notes.push(`大石结构 ${id}：四面墙厚 ${C.large_walls.thicknessM} 米、高 ${h} 米`);
    }
  }
  const mon = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/monuments.ts'), 'utf8');
  if (!/buildSteppedStructure\(/.test(mon) || !/buildLargeStone\(/.test(mon)) fails.push(`${tag} monuments.ts 没有按标准调用 buildSteppedStructure / buildLargeStone`);
  checkStoneColor(tag, spec);
  // 乱石色（D-387 本机对拍）：大卫城石构用 --arch-rubble×凿石贴图，扣掉地图暖光后要贴近照片的灰色乱石
  {
    const lim = spec.colors.limestone;
    const tex = JSON.parse(execFileSync(pythonBin(), [join(ROOT, 'scripts/visual-spec/texture-mean.py'), join(ROOT, 'public/textures/city/jerusalem_dressed_limestone.webp')], { encoding: 'utf8' }));
    const lab = srgbToLab(tokenRgb('--arch-rubble').map((v, i) => (v * tex[i]) / 255));
    const [sa, sb] = lim.lightingShiftAb ?? [0, 0];
    const dab = Math.hypot(lab[1] - (lim.lab[1] - sa), lab[2] - (lim.lab[2] - sb));
    notes.push(`${tag} --arch-rubble×贴图与照片色相差 ${dab.toFixed(1)}`);
    if (dab > lim.toleranceAb) fails.push(`${tag} 乱石色 --arch-rubble×贴图 与参考照片色相差 ${dab.toFixed(1)}，超过容差 ${lim.toleranceAb}`);
  }
}

async function checkHerodPalace() {
  const spec = JSON.parse(readFileSync(join(ROOT, 'src/data/archaeology/visualSpecs/herod_palace.json'), 'utf8'));
  const C = Object.fromEntries(spec.components.map((c) => [c.id, c]));
  const tag = '[herod_palace]';
  const cu = (n) => n * spec.cubitM;
  const near = (a, b, t = 0.05) => Math.abs(a - b) <= Math.max(t, b * 0.02);
  const P = await loadTs('src/engine/seamless/cities/realJerusalem/herodPalace.ts');
  const plans = await loadTs('src/data/jerusalem/realCityPlans.ts');
  const THREE = await import('three');
  const all = plans.REAL_JERUSALEM_PLANS;
  const ids = [spec.monumentIds.palace, ...spec.monumentIds.towers];
  // 时序：只在希律时代出现
  for (const [era, plan] of Object.entries(all)) {
    const got = plan.monuments.filter((m) => ids.includes(m.id)).map((m) => m.id).sort();
    const want = era === spec.era ? [...ids].sort() : [];
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${tag} ${era} 时代规划里应有 [${want}]，实际 [${got}]（王宫与三塔只在希律时代）`);
  }
  const herod = all[spec.era].monuments;
  const pal = Object.fromEntries(['stone', 'stoneShade', 'linen', 'plaster', 'gold', 'bronze', 'cedar', 'deep', 'water'].map((n) => Object.assign(new THREE.Color(), { _name: n })).map((c) => [c._name, c]));

  // 王宫：真跑建模，记下每个盒子
  const mon = herod.find((m) => m.id === spec.monumentIds.palace);
  if (!mon) return void fails.push(`${tag} 规划里缺 ${spec.monumentIds.palace}`);
  const [w, d, h] = mon.size;
  if (!near(h, cu(C.palace_wall.heightCubits))) fails.push(`${tag} 规划高 ${h} 米，标准外墙 ${C.palace_wall.heightCubits} 肘（${C.palace_wall.source}）`);
  if (!near(P.PALACE_WALL_H, cu(C.palace_wall.heightCubits))) fails.push(`${tag} 建模外墙高 ${P.PALACE_WALL_H} 米，标准 ${C.palace_wall.heightCubits} 肘`);
  const boxes = [];
  const res = P.buildHerodPalace((...a) => boxes.push({ bw: a[0], bh: a[1], bd: a[2], x: a[3], y: a[4], z: a[5], c: a[6]._name }), w, d, pal);
  for (const [id, want] of [['palace_wall', C.palace_wall.sides], ['great_halls', C.great_halls.count], ['colonnades', C.colonnades.rows], ['ponds', C.ponds.count], ['groves', C.groves.count]]) {
    if ((res.built[id] ?? 0) !== want) fails.push(`${tag} 构件「${C[id].zh}」应为 ${want}，3D 实际 ${res.built[id] ?? 0}（出处：${C[id].source}）`);
  }
  // 外墙：四块高 30 肘的墙围合，院子露天（中心上方没有高体块）
  const wallBoxes = boxes.filter((b) => near(b.bh, cu(C.palace_wall.heightCubits)) && b.c === 'stone');
  if (wallBoxes.length < 4) fails.push(`${tag} 找不到四面 ${C.palace_wall.heightCubits} 肘高的外墙`);
  if (boxes.some((b) => Math.abs(b.x) < 1 && Math.abs(b.z) < 1 && b.y + b.bh / 2 > 3)) fails.push(`${tag} 院子中心被体块盖住，应为露天大院`);
  // 墙上小塔：比墙高、同一边等距
  const th = cu(C.wall_towers.totalHeightCubits);
  if (!res.wallTowers.length) fails.push(`${tag} 外墙上没有等距小塔（${C.wall_towers.source}）`);
  for (const t of res.wallTowers) if (!near(t.h, th) || t.h <= P.PALACE_WALL_H) fails.push(`${tag} 墙上小塔高 ${t.h.toFixed(1)} 米，应为 ${th.toFixed(1)} 米且高过外墙`);
  for (const side of ['w', 'e', 'n', 's']) {
    const pts = res.wallTowers.filter((t) => t.side === side).map((t) => (side === 'w' || side === 'e' ? t.lz : t.lx)).sort((a, b) => a - b);
    const gaps = pts.slice(1).map((v, i) => v - pts[i]);
    if (gaps.length && Math.max(...gaps) - Math.min(...gaps) > 0.5) fails.push(`${tag} ${side} 边小塔间距不相等：${gaps.map((g) => g.toFixed(1))}（${C.wall_towers.source}）`);
  }
  // 两座大厅：低于外墙，不出院、互不重叠
  for (const hl of res.halls) {
    if (hl.h >= P.PALACE_WALL_H) fails.push(`${tag} 大厅高 ${hl.h.toFixed(1)} 米，不该高过外墙（标准估值 ${C.great_halls.heightCubits} 肘）`);
    if (Math.abs(hl.lx) + hl.w / 2 > w / 2 || Math.abs(hl.lz) + hl.d / 2 > d / 2) fails.push(`${tag} 大厅伸出了外墙`);
  }
  if (res.halls.length === 2 && Math.abs(res.halls[0].lz - res.halls[1].lz) < (res.halls[0].d + res.halls[1].d) / 2) fails.push(`${tag} 两座大厅重叠`);
  // 水池里要有水色板
  if (!boxes.some((b) => b.c === 'water')) fails.push(`${tag} 水池没用水色（${C.ponds.source}）`);

  // 三塔：规划尺寸 + 分节堆叠 + 通高
  for (const id of spec.monumentIds.towers) {
    const def = spec.components.find((c) => c.monumentId === id);
    const m = herod.find((x) => x.id === id);
    if (!def || !m) { fails.push(`${tag} 标准或规划里缺 ${id}`); continue; }
    if (!near(m.size[0], cu(def.sizeCubits)) || !near(m.size[2], cu(def.totalHeightCubits))) fails.push(`${tag} ${def.zh} 规划 ${m.size[0]}×${m.size[2]} 米，标准 ${def.sizeCubits} 肘见方、通高 ${def.totalHeightCubits} 肘（${def.source}）`);
    const tb = [];
    const r = P.buildHerodTower((...a) => tb.push({ h: a[1], y: a[4], c: a[6]._name, bw: a[0] }), id, m.size[0], pal);
    const sum = def.sections.reduce((a, s) => a + s.heightCubits, 0);
    if (sum !== def.totalHeightCubits) fails.push(`${tag} ${def.zh} 各节高之和 ${sum} 肘，不等于通高 ${def.totalHeightCubits} 肘（标准自洽）`);
    if (!near(r.top, cu(def.totalHeightCubits))) fails.push(`${tag} ${def.zh} 建模通高 ${r.top.toFixed(2)} 米，标准 ${def.totalHeightCubits} 肘 = ${cu(def.totalHeightCubits).toFixed(2)} 米（${def.source}）`);
    for (const s of def.sections) {
      const got = r.sections.find((x) => x.id === s.id);
      if (!got) fails.push(`${tag} ${def.zh} 缺「${s.zh}」一节`);
      else if (!near(got.top - got.bottom, cu(s.heightCubits))) fails.push(`${tag} ${def.zh}「${s.zh}」高 ${(got.top - got.bottom).toFixed(2)} 米，标准 ${s.heightCubits} 肘`);
    }
    // 独立核对：所有盒子里最高的顶 = 通高（不信 r.top）
    const maxTop = Math.max(...tb.map((b) => b.y + b.h / 2));
    if (!near(maxTop, cu(def.totalHeightCubits))) fails.push(`${tag} ${def.zh} 盒子最高点 ${maxTop.toFixed(2)} 米，标准通高 ${cu(def.totalHeightCubits).toFixed(2)} 米`);
    notes.push(`${def.zh} ${r.top.toFixed(1)} 米`);
  }
  // 颜色引用圣殿石灰岩，不另取色
  if (spec.colorRef?.spec !== 'herod_temple') fails.push(`${tag} 颜色没引用 herod_temple 的石灰岩色`);
  // 参考照片：有就必须真存在；没有就必须写明原因
  for (const p of spec.referencePhotos) if (!existsSync(join(ROOT, 'public', p))) fails.push(`${tag} 参考照片不存在：${p}`);
  if (!spec.referencePhotos.length && !spec.noPhotoReason) fails.push(`${tag} 没有参考照片也没写原因（noPhotoReason）`);
  // 建模只经 monuments.ts 的分派
  const monSrc = readFileSync(join(ROOT, 'src/engine/seamless/cities/realJerusalem/monuments.ts'), 'utf8');
  if (!/buildHerodPalace\(/.test(monSrc) || !/buildHerodTower\(/.test(monSrc)) fails.push(`${tag} monuments.ts 没有按标准调用 buildHerodPalace / buildHerodTower`);
  if (spec.cameras.length < 2) fails.push(`${tag} 对拍机位不足 2 个`);
  notes.push(`王宫外墙 ${P.PALACE_WALL_H.toFixed(1)} 米、墙上小塔 ${res.wallTowers.length} 座`);
}

await checkHerod();
await checkWalls();
await checkAntonia();
await checkHouses();
await checkSiloam();
await checkCityOfDavid();
await checkHerodPalace();
if (fails.length) {
  console.error('[visual-spec] 未通过：');
  for (const f of fails) console.error('  - ' + f);
  process.exit(1);
}
console.log(`[visual-spec] 通过（${notes.join('；')}）`);
