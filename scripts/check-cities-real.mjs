/**
 * check:cities 第二部分：真实比例耶路撒冷（D-355）引擎布局门禁。
 * 1. 时代分期神学红线：第二圣殿期（尼希米、希律）零约柜 / 零铜海；圣殿坐西朝东 rotDeg 90±5；王上 6 章前无圣殿王宫
 * 2. 房屋：在外城墙内、不压街（按街宽缓冲）、不压地标、不压城门
 * 3. 人物：沿街路线逐 1 米不穿房屋、不穿实心地标；出城只走城门；驻足点不压房
 * 4. 城中生活场景（D-357）：每个时代派生出的场景不压房 / 街 / 地标 / 城门驻足点，行人路线不穿场地，人在场地内，殿院场景在殿院内，分期不串
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
export async function checkRealJerusalem(loadTsModule, enginePath) {
  const m = await loadTsModule(enginePath);
  const life = await loadTsModule(join(dirname(enginePath), 'cityLifeAnchors.ts'));
  const fails = [];
  const ph = /export const PERSON_HEIGHT = ([\d.]+)/.exec(readFileSync(join(dirname(enginePath), 'cityPeoplePlan.ts'), 'utf8'));
  if (!ph || Number(ph[1]) !== life.REAL_PERSON_HEIGHT) fails.push(`realJerusalem 生活场景人物身高 ${life.REAL_PERSON_HEIGHT} 与 cityPeople.PERSON_HEIGHT ${ph?.[1]} 不一致`);
  let lifeScenes = 0;
  const rectHit = (h, x, z, margin) => {
    const c = Math.cos(h.rotY);
    const s = Math.sin(h.rotY);
    const dx = x - h.x;
    const dz = z - h.z;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < h.w / 2 + margin && Math.abs(lz) < h.d / 2 + margin;
  };
  const SOLID = new Set(['temple_house', 'altar', 'fortress', 'tower', 'palace']);
  const segCross = (a, b, c, d) => {
    const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  };
  let houses = 0;
  let routes = 0;
  const cases = [
    ['solomon', 'standing'], ['solomon', 'none'], ['solomon', 'building'], ['hezekiah', 'standing'], ['hezekiah', 'ruins'],
    ['nehemiah', 'building'], ['nehemiah', 'standing'], ['herod', 'standing'],
  ];
  for (const [era, state] of cases) {
    const built = state !== 'none';
    const tag = `realJerusalem[${era}:${state}]`;
    const plan = m.planForEra(era, state);
    const L = m.buildCityLayout(plan);
    for (const mon of plan.monuments) {
      const txt = `${mon.id}${mon.name}`;
      if ((era === 'nehemiah' || era === 'herod') && /ark|约柜|sea\b|-sea|铜海/.test(txt)) fails.push(`${tag} 第二圣殿期出现第一圣殿圣物 [${mon.id}]`);
      if (mon.kind === 'temple_house' && Math.abs(mon.rotDeg - 90) > 5) fails.push(`${tag} 圣殿未坐西朝东 rotDeg=${mon.rotDeg}`);
      // 大石结构（大卫宫两说，撒下 5:11）标 predatesTemple，圣殿建成前就在，不算所罗门王宫区（D-390）
      const solPalace = mon.kind === 'palace' && !mon.predatesTemple;
      if (!built && (mon.kind === 'temple_house' || solPalace)) fails.push(`${tag} 圣殿未建时出现 [${mon.id}]`);
      if (state === 'building' && (solPalace || mon.kind === 'colonnade')) fails.push(`${tag} 圣殿在建时出现王宫区地标 [${mon.id}]`);
    }
    for (const h of L.houses) {
      for (const s of L.streets) {
        const n = m.nearestOnPolylineForCheck(h.x, h.z, s.line);
        if (n < s.width / 2 + 0.5) fails.push(`${tag} 房屋 (${h.x.toFixed(0)},${h.z.toFixed(0)}) 压到街道 ${s.id}`);
      }
      for (const mon of L.monuments) if (m.pointInPolygonForCheck(h.x, h.z, mon.footprint)) fails.push(`${tag} 房屋压到地标 ${mon.src.id}`);
      if (!m.pointInPolygonForCheck(h.x, h.z, L.outer)) fails.push(`${tag} 房屋在城墙外`);
    }
    houses += L.houses.length;
    const solids = L.monuments.filter((x) => SOLID.has(x.src.kind));
    for (const r of m.deriveWalkRoutes(L)) {
      routes++;
      const pts = r.points;
      let bad = null;
      for (let i = 0; i < pts.length - 1 && !bad; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
        for (let k = 0; k <= steps && !bad; k++) {
          const x = ax + ((bx - ax) * k) / steps;
          const z = az + ((bz - az) * k) / steps;
          const hh = L.houses.find((h) => rectHit(h, x, z, 0.3));
          if (hh) bad = `穿入房屋 (${hh.x.toFixed(0)},${hh.z.toFixed(0)})`;
          const sm = solids.find((s) => m.pointInPolygonForCheck(x, z, s.footprint));
          if (sm) bad = `穿入实心地标 ${sm.src.id}`;
        }
        // 穿外城墙只许在城门 25 米内
        for (let j = 0; j < L.outer.length - 1 && !bad; j++) {
          if (segCross(pts[i], pts[i + 1], L.outer[j], L.outer[j + 1])) {
            const near = L.gates.some((g) => m.distToSegmentForCheck(g.x, g.z, pts[i], pts[i + 1]) < 25 && m.distToSegmentForCheck(g.x, g.z, L.outer[j], L.outer[j + 1]) < 25);
            if (!near) bad = `段#${i} 不经城门翻越外城墙`;
          }
        }
      }
      if (bad) fails.push(`${tag} 行人路线 ${r.streetId} ${bad}`);
    }
    // 4. 城中生活场景
    const placed = life.deriveRealCityLife(L, era, built);
    lifeScenes += placed.length;
    if (placed.length < 8) fails.push(`${tag} 城中生活场景只摆下 ${placed.length} 处（应 ≥ 8）`);
    const routesAll = m.deriveWalkRoutes(L);
    const platform = L.monuments.find((x) => x.src.kind === 'temple_platform');
    for (const { scene, rect } of placed) {
      const lt = `${tag} 生活场景 ${scene.id}`;
      if ((scene.kind === 'money_changers' || scene.kind === 'temple_beggar') && era !== 'herod') fails.push(`${lt} 新约场景出现在 ${era}`);
      if (scene.kind === 'levite_music' && !(era === 'solomon' && built)) fails.push(`${lt} 利未人随约柜入殿只属所罗门建殿后`);
      if (scene.eraPhases.length === 1 && scene.eraPhases[0] !== life.lifePhaseForRealEra(era)) fails.push(`${lt} 分期不符`);
      const temple = scene.anchorKind === 'temple_court' || scene.anchorKind === 'temple_gate';
      for (const [x, z] of life.rectSamples(rect, 0)) {
        if (!m.pointInPolygonForCheck(x, z, L.outer)) { fails.push(`${lt} 出了外城墙`); break; }
        const hh = L.houses.find((h) => rectHit(h, x, z, 0.3));
        if (hh) { fails.push(`${lt} 压到房屋 (${hh.x.toFixed(0)},${hh.z.toFixed(0)})`); break; }
        const st = L.streets.find((s2) => m.nearestOnPolylineForCheck(x, z, s2.line) < s2.width / 2 + 0.5);
        if (st) { fails.push(`${lt} 占了街道 ${st.id}`); break; }
        const mon = L.monuments.find((x2) => x2 !== platform && m.pointInPolygonForCheck(x, z, x2.footprint));
        if (mon && !(temple && mon === platform)) { fails.push(`${lt} 压到地标 ${mon.src.id}`); break; }
        if (temple && platform && !m.pointInPolygonForCheck(x, z, platform.footprint)) { fails.push(`${lt} 殿院场景出了圣殿平台`); break; }
        if (!temple && platform && m.pointInPolygonForCheck(x, z, platform.footprint)) { fails.push(`${lt} 街市场景上了圣殿平台`); break; }
        const sp = m.deriveIdleSpots(L).find((q) => Math.hypot(q.x - x, q.z - z) < q.radius);
        if (sp) { fails.push(`${lt} 压到 ${sp.kind} 驻足人群`); break; }
      }
      for (const r of routesAll) {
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
        if (hit) fails.push(`${lt} 被行人路线 ${r.streetId} 穿过`);
      }
      for (const p of scene.people) if (!life.pointInRect(p.at[0], p.at[1], rect, 0.3)) fails.push(`${lt} 有人站在场地外 (${p.at[0].toFixed(1)},${p.at[1].toFixed(1)})`);
      for (const p of scene.props ?? []) if (!life.pointInRect(p.at[0], p.at[1], rect, 0.3)) fails.push(`${lt} 道具 ${p.kind} 在场地外`);
    }
    for (const sp of m.deriveIdleSpots(L)) {
      const hh = L.houses.find((h) => rectHit(h, sp.x, sp.z, sp.radius));
      if (hh) fails.push(`${tag} 驻足点 ${sp.kind} (${sp.x.toFixed(0)},${sp.z.toFixed(0)}) 压到房屋`);
    }
  }
  return { fails, summary: `真实耶路撒冷 ${cases.length} 个时代版本 ${houses} 栋房 / ${routes} 条行人路线 / ${lifeScenes} 处城中生活场景` };
}

/**
 * 城外农田带（D-350）：每个时代 ≥ 12 块；田块四角在外城墙外且离墙 ≥ 40 米；不压城外地标；田块互不重叠；
 * 行人路线不穿田；每块写出处与确定度。
 */
export async function checkRealFarmBelt(loadTsModule, layoutPath, farmPath) {
  const L0 = await loadTsModule(layoutPath);
  const F = await loadTsModule(farmPath);
  const fails = [];
  const corners = (f) => {
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const u = (a * f.w) / 2;
      const v = (b * f.d) / 2;
      return [f.x + u * c - v * s, f.z + u * s + v * c];
    });
  };
  const inField = (f, x, z) => {
    const dx = x - f.x;
    const dz = z - f.z;
    const u = dx * Math.cos(f.rot) + dz * Math.sin(f.rot);
    const v = -dx * Math.sin(f.rot) + dz * Math.cos(f.rot);
    return Math.abs(u) < f.w / 2 && Math.abs(v) < f.d / 2;
  };
  let total = 0;
  for (const era of ['solomon', 'hezekiah', 'nehemiah', 'herod']) {
    const L = L0.buildCityLayout(L0.planForEra(era, true));
    const fields = F.planFarmBelt(L, era);
    total += fields.length;
    const tag = `农田[${era}]`;
    if (fields.length < 12) fails.push(`${tag} 只有 ${fields.length} 块（应 ≥ 12）`);
    for (const f of fields) {
      if (!f.sourceRef || !f.certainty) fails.push(`${tag} ${f.id} 缺出处或确定度`);
      for (const [x, z] of [[f.x, f.z], ...corners(f)]) {
        if (L0.pointInPolygonForCheck(x, z, L.outer)) fails.push(`${tag} ${f.id} 进了城墙`);
        for (let j = 0; j < L.outer.length - 1; j++) {
          if (L0.distToSegmentForCheck(x, z, L.outer[j], L.outer[j + 1]) < 40) {
            fails.push(`${tag} ${f.id} 离城墙不足 40 米`);
            break;
          }
        }
        for (const mon of L.monuments) if (L0.pointInPolygonForCheck(x, z, mon.footprint)) fails.push(`${tag} ${f.id} 压到地标 ${mon.src.id}`);
        for (const g of fields) if (g !== f && inField(g, x, z)) fails.push(`${tag} ${f.id} 与 ${g.id} 重叠`);
      }
    }
    for (const r of L0.deriveWalkRoutes(L)) {
      for (const [x, z] of r.points) {
        const hit = fields.find((f) => inField(f, x, z));
        if (hit) fails.push(`${tag} 行人路线 ${r.streetId} 穿过 ${hit.id}`);
      }
    }
  }
  return { fails, summary: `城外农田 4 个时代共 ${total} 块` };
}
