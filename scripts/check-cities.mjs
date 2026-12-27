#!/usr/bin/env node
/**
 * 活主城自动反审硬门禁（check:cities）。2026-12-09 起只审真实比例耶路撒冷（D-358），22 倍旧沙盘蓝图已删除：
 * 1. 新城人群规格（cityPeoplePlan）：出处、8 向步态图集、混编图集分期（旧约城不混罗马服饰）、成员规划（孩子占比、身高、步速、停留、折返、染色）
 * 2. 360° 地图旋转 8 向防倒跑：每条真实行人路线的每一段都做互逆校验
 * 3. 干活的人模板（jerusalemWorkSitesSpec）：出处 / 确定度 / 分期 / 精灵存在 / 站定工人在占地内 / 走动折线不出外接盒
 * 4. 城中生活场景模板（jerusalemCityLifeSpec）：出处 / 分期红线 / 锚点类型 / 图集 / 人与动物道具在场地或自带摊位内
 * 5. 干活的人在新城的选址（workSiteAnchors）：每个时代版本逐 1.5 米采样，不出城、不压房 / 街 / 地标 / 驻足人群 / 生活场景 / 别的工作点，
 *    行人路线不穿工作点，铜匠只在第一圣殿期
 * 6. 真实比例城布局、生活场景、城外农田：见 check-cities-real.mjs
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { checkRealJerusalem } from './check-cities-real.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const citiesDir = join(root, 'src/engine/seamless/cities');
const realDir = join(citiesDir, 'realJerusalem');
const dirSheetTs = join(root, 'src/engine/spectacle/directionalSpriteSheet.ts');

async function loadTsModule(tsPath) {
  const res = await esbuild.build({
    entryPoints: [tsPath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    external: ['three', 'maplibre-gl', 'pmtiles'],
  });
  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const VALID_CERTAINTIES = new Set(['考古确凿', '主流拟定', '两说并陈']);
const ERAS = ['solomon', 'hezekiah', 'nehemiah', 'herod'];
const publicExists = (u) => existsSync(join(root, 'public', u.replace(/^\//, '')));

function polyLen(pts) {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
  return len;
}

/** 8 向取帧互逆：镜头转 180° 后列号必须互补（0↔4、1↔3、2↔2），flipX 只能 ±1 */
function checkEightDir(computeEightDirCell, dx, dz, tag, fails) {
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = (deg * Math.PI) / 180;
    const oppRad = ((deg + 180) * Math.PI) / 180;
    const c1 = computeEightDirCell(dx, dz, Math.sin(rad), Math.cos(rad));
    const c2 = computeEightDirCell(dx, dz, Math.sin(oppRad), Math.cos(oppRad));
    if (Number.isNaN(c1.col) || c1.col < 0 || c1.col >= 5 || (c1.flipX !== 1 && c1.flipX !== -1)) {
      fails.push(`${tag} 8向角度计算异常 deg=${deg}`);
      return;
    }
    if (c1.col + c2.col !== 4) {
      fails.push(`${tag} 180°旋转反转不对称: deg=${deg} col=${c1.col}, opp=${c2.col}`);
      return;
    }
  }
}

/** 1 + 2：新城人群规格与成员规划、每段路线 8 向互逆 */
async function checkRealCrowds(computeEightDirCell, fails) {
  const L0 = await loadTsModule(join(realDir, 'cityLayout.ts'));
  const P = await loadTsModule(join(realDir, 'cityPeoplePlan.ts'));
  const plan = await loadTsModule(join(citiesDir, 'crowdMemberPlan.ts'));
  let specsN = 0;
  let folkTotal = 0;
  let segs = 0;
  for (const era of ERAS) {
    const L = L0.buildCityLayout(L0.planForEra(era, 'standing'));
    const specs = P.planCityPeople(L, era);
    specsN += specs.length;
    const tag = `新城人群[${era}]`;
    if (specs.length < 10) fails.push(`${tag} 只有 ${specs.length} 组人（应 ≥ 10）`);
    const ids = new Set();
    let folkN = 0;
    let kidN = 0;
    specs.forEach((cr, ci) => {
      const ct = `${tag}/${cr.id}`;
      if (ids.has(cr.id)) fails.push(`${ct}: id 重复`);
      ids.add(cr.id);
      if (!cr.sourceRef?.trim()) fails.push(`${ct}: 缺少出处 sourceRef`);
      if (!(cr.count > 0)) fails.push(`${ct}: 人数 count 非法 (${cr.count})`);
      if (!(cr.height > 0)) fails.push(`${ct}: 身高 height 非法 (${cr.height})`);
      if (cr.attireEra === 'livestock' && cr.allowBounce) fails.push(`${ct}: 牲畜严禁配置垂直弹跳 allowBounce=true`);
      if (cr.dirCols !== 5) fails.push(`${ct}: 必须接入 5 列 8 方向图集（防横走螃蟹步），当前 dirCols=${cr.dirCols}`);
      if (!cr.animRows || cr.animRows < 4) fails.push(`${ct}: 必须具备 >=4 帧步态序列（防纸片滑行），当前 animRows=${cr.animRows ?? 1}`);
      if (!publicExists(cr.url)) fails.push(`${ct}: 精灵图集不存在 public${cr.url}`);
      if (!/_8dir\.webp$/.test(cr.url)) fails.push(`${ct}: 主图集必须是 8 向步态图集 (${cr.url})`);
      for (const u of cr.mix ?? []) {
        if (!/_8dir\.webp$/.test(u)) fails.push(`${ct}: 混编图集必须是 8 向步态图集 (${u})`);
        if (!publicExists(u)) fails.push(`${ct}: 混编图集不存在 public${u}`);
        if (/israel_warrior|egypt_guard|camel/.test(u)) fails.push(`${ct}: 百姓混编不得混入兵丁/牲口 (${u})`);
        if (era !== 'herod' && /greco_roman|galilee/.test(u)) fails.push(`${ct}: 时代穿帮！旧约城混入新约罗马/加利利服饰 (${u})`);
      }
      if (era !== 'herod' && /greco_roman|galilee/.test(cr.url)) fails.push(`${ct}: 时代穿帮！旧约城主图集是新约服饰`);
      if (cr.waypoints.length < 2) fails.push(`${ct}: 路线少于 2 个点`);
      const len = polyLen(cr.waypoints);
      const ms = plan.planCrowdMembers(cr, ci, len);
      if (ms.length !== cr.count) fails.push(`${ct}: 成员规划数 ${ms.length} ≠ count ${cr.count}`);
      if (plan.isFolkCrowd(cr)) {
        for (const mm of ms) {
          folkN++;
          if (mm.isChild) kidN++;
          if (!mm.isChild && (mm.scale < 0.9 || mm.scale > 1.08)) fails.push(`${ct}: 成人身高倍率越界 ${mm.scale}`);
          if (mm.speedMul < 0.75 || mm.speedMul > 1.25) fails.push(`${ct}: 步速倍率越界 ${mm.speedMul}`);
          if (mm.stopSec && (mm.stopSec < 2 || mm.stopSec > 8)) fails.push(`${ct}: 停留时长越界 ${mm.stopSec}s`);
          if (!cr.gather && mm.paceSpan > len * 0.5) fails.push(`${ct}: 折返段 ${mm.paceSpan}m 超过半条路`);
          if (mm.tintIndex >= 0 && (mm.tintMix < 0.3 || mm.tintMix > 0.45)) fails.push(`${ct}: 衣服染色比例越界 ${mm.tintMix}`);
        }
      }
      if (cr.speed > 0) {
        for (let i = 0; i < cr.waypoints.length - 1; i++) {
          const dx = cr.waypoints[i + 1][0] - cr.waypoints[i][0];
          const dz = cr.waypoints[i + 1][2] - cr.waypoints[i][2];
          if (Math.hypot(dx, dz) < 0.05) continue;
          segs++;
          checkEightDir(computeEightDirCell, dx, dz, `${ct} 段#${i}`, fails);
        }
      }
    });
    folkTotal += folkN;
    if (folkN > 0) {
      const kidRatio = kidN / folkN;
      if (kidRatio < 0.05 || kidRatio > 0.16) fails.push(`${tag}: 孩子占比 ${(kidRatio * 100).toFixed(1)}% 不在 5–16%`);
    } else {
      fails.push(`${tag}: 没有百姓`);
    }
  }
  return `新城人群 4 个时代 ${specsN} 组 / 百姓 ${folkTotal} 人 / ${segs} 段路线 8 向互逆`;
}

/** 3：干活的人模板 */
async function checkWorkSiteTemplates(fails) {
  const wm = await loadTsModule(join(citiesDir, 'jerusalemWorkSitesSpec.ts'));
  const sites = wm.JERUSALEM_WORK_SITES ?? [];
  const sprites = wm.WORK_SITE_SPRITES ?? {};
  if (sites.length < 6) fails.push(`干活的人模板只有 ${sites.length} 处（应 ≥ 6）`);
  const KINDS = new Set(['draw_water', 'donkey_haul', 'weaving', 'smithing', 'winnowing', 'pottery']);
  const ids = new Set();
  for (const ws of sites) {
    const tag = `干活的人/${ws.id}`;
    if (ids.has(ws.id)) fails.push(`${tag}: id 重复`);
    ids.add(ws.id);
    if (!KINDS.has(ws.kind)) fails.push(`${tag}: 工作类型非法 (${ws.kind})`);
    if (!ws.sourceRef?.trim()) fails.push(`${tag}: 工作点缺少经文出处 sourceRef`);
    if (!VALID_CERTAINTIES.has(ws.certainty)) fails.push(`${tag}: certainty 非法 (${ws.certainty})`);
    if (!ws.eraPhases?.length) fails.push(`${tag}: 工作点缺少 eraPhases`);
    if (ws.id.includes('bronze') && ws.eraPhases.includes('second_temple')) fails.push(`${tag}: 铜匠作坊（王上 7:13–14 户兰）只属第一圣殿期`);
    if (ws.kind === 'smithing' && !ws.workers.length) fails.push(`${tag}: 铁匠铺没有铁匠`);
    const kinds = [...ws.workers.map((w) => w.sprite), ...(ws.walkers ?? []).map((w) => w.sprite)];
    for (const k of kinds) {
      const u = sprites[k];
      if (!u || !publicExists(u)) fails.push(`${tag}: 工人精灵不存在 (${k})`);
    }
    const b = ws.footprint;
    const [px, , pz] = ws.pos;
    if (px < b.minX - 0.5 || px > b.maxX + 0.5 || pz < b.minZ - 0.5 || pz > b.maxZ + 0.5) fails.push(`${tag}: 主道具中心不在占地内`);
    for (const w of ws.workers) {
      const [x, z] = w.at;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) fails.push(`${tag}: 站定工人 (${x},${z}) 不在 footprint 内`);
      if (Math.hypot(w.faceTo[0] - x, w.faceTo[1] - z) < 0.05) fails.push(`${tag}: 站定工人朝向点与站位重合`);
    }
    for (const wk of ws.walkers ?? []) {
      if (!(wk.speed > 0 && wk.speed < 2)) fails.push(`${tag}/${wk.id}: 走动速度越界 ${wk.speed}`);
      if (wk.waypoints.length < 2) fails.push(`${tag}/${wk.id}: 走动折线少于 2 点`);
      const first = wk.waypoints[0];
      const last = wk.waypoints[wk.waypoints.length - 1];
      if (Math.hypot(first[0] - last[0], first[2] - last[2]) > 0.05) fails.push(`${tag}/${wk.id}: 往返折线首尾不相接`);
    }
  }
  return sites.length;
}

/** 4：城中生活场景模板（不带宿主摊位，摊位一律自带） */
async function checkLifeTemplates(fails) {
  const lm = await loadTsModule(join(citiesDir, 'jerusalemCityLifeSpec.ts'));
  const scenes = lm.JERUSALEM_CITY_LIFE ?? [];
  const atlas = lm.CITY_LIFE_ATLAS ?? {};
  const dir8 = lm.CITY_LIFE_DIR8 ?? {};
  if (scenes.length < 10) fails.push(`城中生活场景模板只有 ${scenes.length} 个（应 ≥ 10）`);
  for (const u of [...Object.values(atlas).map((a) => a.url), ...Object.values(dir8)]) {
    if (!publicExists(u)) fails.push(`城中生活: 图集不存在 public${u}`);
  }
  const ERA_ONLY = { levite_music: 'first_temple', money_changers: 'second_temple', temple_beggar: 'second_temple' };
  const ANCHOR_KINDS = ['market_stall', 'gate_inner', 'street_open', 'courtyard', 'temple_court', 'temple_gate', 'wall_foot'];
  const inside = (x, z, b, m = 0) => x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m;
  const inStall = (x, z, st) => {
    if (!st) return false;
    const c = Math.cos(st.rotY);
    const s = Math.sin(st.rotY);
    const dx = x - st.at[0];
    const dz = z - st.at[1];
    return Math.abs(dx * c - dz * s) <= st.w / 2 + 0.3 && Math.abs(dx * s + dz * c) <= st.d / 2 + 0.3;
  };
  for (const sc of scenes) {
    const tag = `城中生活/${sc.id}`;
    if (!sc.sourceRef?.trim()) fails.push(`${tag}: 生活场景缺少经文出处 sourceRef`);
    if (!VALID_CERTAINTIES.has(sc.certainty)) fails.push(`${tag}: certainty 非法 (${sc.certainty})`);
    if (!sc.eraPhases?.length) fails.push(`${tag}: 生活场景缺少 eraPhases`);
    const only = ERA_ONLY[sc.kind];
    if (only && sc.eraPhases.some((e) => e !== only)) fails.push(`${tag}: 时代穿帮！${sc.kind} 只能出现在 ${only}`);
    if (Math.abs(sc.footprint.minY - sc.baseY) > 0.05) fails.push(`${tag}: footprint.minY 与 baseY 不一致`);
    if (!ANCHOR_KINDS.includes(sc.anchorKind)) fails.push(`${tag}: 锚点类型非法 (${sc.anchorKind})`);
    if (!(sc.scale > 0)) fails.push(`${tag}: 人物尺寸常量 scale 非法 (${sc.scale})`);
    if (!sc.people?.length) fails.push(`${tag}: 场景里没有人`);
    for (const p of sc.people ?? []) {
      const [x, z] = p.at;
      if (!inside(x, z, sc.footprint) && !inStall(x, z, sc.stall)) fails.push(`${tag}: 人 (${x},${z}) 不在占地/自带摊位内`);
      if (!atlas.first_temple?.roles?.[p.role]) fails.push(`${tag}: 未知身份 ${p.role}`);
      if (p.dir8 && !dir8[p.role]) fails.push(`${tag}: ${p.role} 没有 8 向图集`);
      if (p.dir8 && ['sit', 'grind', 'beg', 'rest', 'run'].includes(p.pose)) fails.push(`${tag}: 8 向图集不能做坐姿/跑圈 (${p.pose})`);
      if (p.pose === 'run' && !sc.ring) fails.push(`${tag}: 跑圈的孩子缺少 ring`);
    }
    if (sc.ring) {
      const {
        center: [cx, cz],
        radius: r,
      } = sc.ring;
      if (!inside(cx - r - 0.3, cz - r - 0.3, sc.footprint) || !inside(cx + r + 0.3, cz + r + 0.3, sc.footprint)) fails.push(`${tag}: 孩子绕圈超出占地`);
    }
    for (const a of sc.animals ?? []) {
      if (a.perchY !== undefined) continue;
      const reach = a.kind === 'donkey' ? 0.85 : a.kind === 'pigeon' ? 0.1 : 0.42;
      const [x, z] = a.at;
      if (!inside(x - reach, z - reach, sc.footprint) || !inside(x + reach, z + reach, sc.footprint)) fails.push(`${tag}: ${a.kind} (${x},${z}) 超出占地`);
    }
    for (const pr of sc.props ?? []) {
      const [x, z] = pr.at;
      if (!inside(x, z, sc.footprint)) fails.push(`${tag}: 道具 ${pr.kind} (${x},${z}) 不在占地内`);
    }
  }
  return scenes.length;
}

/** 5：干活的人在新城的选址 */
async function checkRealWorkSites(fails) {
  const L0 = await loadTsModule(join(realDir, 'cityLayout.ts'));
  const life = await loadTsModule(join(realDir, 'cityLifeAnchors.ts'));
  const W = await loadTsModule(join(realDir, 'workSiteAnchors.ts'));
  const S = W.REAL_WORK_SCALE;
  if (!(S > 1.2 && S < 2.2)) fails.push(`干活的人放大倍率 ${S} 越界（新城人高 / 模板人高应约 1.6）`);
  const houseHit = (h, x, z, margin) => {
    const c = Math.cos(h.rotY);
    const s = Math.sin(h.rotY);
    const dx = x - h.x;
    const dz = z - h.z;
    return Math.abs(dx * c - dz * s) < h.w / 2 + margin && Math.abs(dx * s + dz * c) < h.d / 2 + margin;
  };
  let total = 0;
  const cases = [
    ['solomon', 'standing'],
    ['solomon', 'none'],
    ['hezekiah', 'standing'],
    ['hezekiah', 'ruins'],
    ['nehemiah', 'standing'],
    ['herod', 'standing'],
  ];
  for (const [era, state] of cases) {
    const tag = `干活的人[${era}:${state}]`;
    const L = L0.buildCityLayout(L0.planForEra(era, state));
    const lifePlaced = life.deriveRealCityLife(L, era, state !== 'none');
    const placed = W.deriveRealWorkSites(L, era, lifePlaced.map((p) => p.rect));
    total += placed.length;
    if (placed.length < 5) fails.push(`${tag} 只摆下 ${placed.length} 处（应 ≥ 5）`);
    const phase = life.lifePhaseForRealEra(era);
    const kinds = new Set(placed.map((p) => p.spec.kind));
    for (const k of ['draw_water', 'smithing', 'pottery']) if (!kinds.has(k)) fails.push(`${tag} 缺少 ${k}`);
    const idle = L0.deriveIdleSpots(L);
    const routes = L0.deriveWalkRoutes(L);
    for (const { spec, rect } of placed) {
      const wt = `${tag} ${spec.id}`;
      if (!spec.eraPhases.includes(phase)) fails.push(`${wt} 分期不符（${phase}）`);
      if (spec.id.includes('bronze') && phase !== 'first_temple') fails.push(`${wt} 铜匠出现在第二圣殿期`);
      if (Math.abs(rect.rotY) > 1e-9) fails.push(`${wt} 工作点不得旋转（道具按轴向排布）`);
      for (const [x, z] of life.rectSamples(rect, 0)) {
        if (!L0.pointInPolygonForCheck(x, z, L.outer)) {
          fails.push(`${wt} 出了外城墙`);
          break;
        }
        const hh = L.houses.find((h) => houseHit(h, x, z, 0.3));
        if (hh) {
          fails.push(`${wt} 压到房屋 (${hh.x.toFixed(0)},${hh.z.toFixed(0)})`);
          break;
        }
        const st = L.streets.find((s2) => L0.nearestOnPolylineForCheck(x, z, s2.line) < s2.width / 2 + 0.5);
        if (st) {
          fails.push(`${wt} 占了街道 ${st.id}`);
          break;
        }
        const mon = L.monuments.find((m2) => L0.pointInPolygonForCheck(x, z, m2.footprint));
        if (mon) {
          fails.push(`${wt} 压到地标 ${mon.src.id}`);
          break;
        }
        const sp = idle.find((q) => Math.hypot(q.x - x, q.z - z) < q.radius);
        if (sp) {
          fails.push(`${wt} 压到 ${sp.kind} 驻足人群`);
          break;
        }
        const lp = lifePlaced.find((q) => life.pointInRect(x, z, q.rect, 0));
        if (lp) {
          fails.push(`${wt} 压到生活场景 ${lp.scene.id}`);
          break;
        }
        const other = placed.find((q) => q.spec !== spec && life.pointInRect(x, z, q.rect, 0));
        if (other) {
          fails.push(`${wt} 与 ${other.spec.id} 重叠`);
          break;
        }
      }
      // 人与走动折线换算到世界米后必须在占地矩形内
      for (const w of spec.workers) {
        if (!life.pointInRect(w.at[0] * S, w.at[1] * S, rect, 0.3)) fails.push(`${wt} 站定工人在占地外`);
      }
      for (const wk of spec.walkers ?? []) {
        for (const p of wk.waypoints) {
          if (!life.pointInRect(p[0] * S, p[2] * S, rect, 0.3)) {
            fails.push(`${wt}/${wk.id} 走动折线出了占地`);
            break;
          }
        }
      }
      for (const r of routes) {
        const pts = r.points;
        let hit = false;
        for (let i = 0; i < pts.length - 1 && !hit; i++) {
          const steps = Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])));
          for (let k = 0; k <= steps && !hit; k++) {
            const x = pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / steps;
            const z = pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / steps;
            if (life.pointInRect(x, z, rect, 0.3)) hit = true;
          }
        }
        if (hit) fails.push(`${wt} 被行人路线 ${r.streetId} 穿过`);
      }
    }
  }
  return `干活的人 ${cases.length} 个时代版本共 ${total} 处`;
}

async function main() {
  const dirMod = await loadTsModule(dirSheetTs);
  const computeEightDirCell = dirMod.computeEightDirCell;
  if (typeof computeEightDirCell !== 'function') {
    throw new Error('未能加载 computeEightDirCell');
  }
  const fails = [];

  const crowdSummary = await checkRealCrowds(computeEightDirCell, fails);
  const workN = await checkWorkSiteTemplates(fails);
  const lifeN = await checkLifeTemplates(fails);
  const workSummary = await checkRealWorkSites(fails);

  const real = await checkRealJerusalem(loadTsModule, join(realDir, 'cityLayout.ts'));
  fails.push(...real.fails);
  // 城外农田带已按 JOSHUA 2026-12-15 决定下线，不再校验 farmBeltPlan

  if (fails.length > 0) {
    console.error(`[check:cities] 发现 ${fails.length} 处硬伤：\n - ` + fails.slice(0, 80).join('\n - '));
    process.exit(1);
  }
  console.log(
    `[check:cities] 通过（${crowdSummary}；干活的人模板 ${workN} 处、生活场景模板 ${lifeN} 个；${workSummary}；${real.summary}；0 违规）`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
