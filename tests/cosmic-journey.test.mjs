/**
 * 宇宙之旅单测（事项 216）：
 * 1. 经文逐字比对：界面上的每一行连起来，必须等于冻结文本里的和合本 / KJV 原文（只允许去题注、去开头引号、去节末逗号）。
 * 2. 镜头脚本：时间线单调、层级只往外走、每节经文停留够长、经文 id 都存在、总时长在 75–110 秒、入口层级与拉杆交接点一致。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSrc } from './_load.mjs';

const script = await loadSrc('src/data/cosmicJourney/script.ts');
const { JOURNEY_VERSES } = await loadSrc('src/data/cosmicJourney/verses.ts');
const rail = await loadSrc('src/data/scaleRulerSpec.ts');
const frozen = JSON.parse(readFileSync(new URL('../docs/cosmic-journey/verses-frozen.json', import.meta.url), 'utf8'));

const frozenOf = (v) => frozen.verses.find((f) => f.book === v.book && f.chapter === v.chapter && f.verses.join() === v.verses.join());

test('经文逐字：中文各行相连等于和合本原文（只去题注、开头引号、节末逗号）', () => {
  for (const v of Object.values(JOURNEY_VERSES)) {
    const f = frozenOf(v);
    assert.ok(f, `冻结文本里没有 ${v.refZh}`);
    const want = f.cuv
      .join('')
      .replace(/^（[^）]*）/, '')
      .replace(/^「/, '')
      .replace(/，$/, '');
    assert.equal(v.linesZh.join(''), want, v.refZh);
  }
});

test('经文逐字：英文各行相连等于 KJV 原文', () => {
  for (const v of Object.values(JOURNEY_VERSES)) {
    const f = frozenOf(v);
    assert.equal(v.linesEn.join(' '), f.kjv.join(' '), v.refEn);
  }
});

test('经文出处写法与冻结文本的章节一致', () => {
  for (const v of Object.values(JOURNEY_VERSES)) {
    const tail = v.verses.length > 1 ? `${v.chapter}:${v.verses[0]}-${v.verses.at(-1)}` : `${v.chapter}:${v.verses[0]}`;
    assert.ok(v.refZh.endsWith(tail), v.refZh);
    assert.ok(v.refEn.endsWith(tail), v.refEn);
  }
});

test('镜头脚本：8 到 12 节经文，id 都存在且不重复，中英小字成对', () => {
  const shots = script.JOURNEY_SHOTS;
  assert.ok(shots.length >= 8 && shots.length <= 12, `停靠点 ${shots.length} 个`);
  const ids = shots.map((s) => s.verseId);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of shots) {
    assert.ok(JOURNEY_VERSES[s.verseId], `${s.id} 的经文 ${s.verseId} 不存在`);
    assert.equal(Boolean(s.captionZh), Boolean(s.captionEn), `${s.id} 的尺度小字中英不成对`);
  }
});

test('镜头脚本：层级只往外走、中途不停，起点是拉杆交进太空的那一级，终点是「无限」', () => {
  for (const tl of [script.JOURNEY_TIMELINE, script.JOURNEY_TIMELINE_PORTRAIT]) {
    let prevT = -1;
    for (const seg of tl.segments) {
      assert.ok(seg.tArrive > prevT, seg.shot.id);
      prevT = seg.tArrive;
    }
    let prevLevel = script.JOURNEY_START_LEVEL;
    const lastKey = tl.totalSec - script.JOURNEY_END_HOLD_SEC;
    for (let t = 0.1; t <= tl.totalSec; t += 0.1) {
      const s = script.sampleJourney(t, tl);
      assert.ok(s.level >= prevLevel - 1e-9, `t=${t.toFixed(1)} 层级回退 ${prevLevel} → ${s.level}`);
      assert.ok(s.level - prevLevel < 0.012, `t=${t.toFixed(1)} 一步跳了 ${(s.level - prevLevel).toFixed(3)} 级（硬切）`);
      // 连续飞行：除了刚起步和最后收住，途中没有停下来的时候
      if (t > 3 && t < lastKey - 4) assert.ok(s.level - prevLevel > 0.0003, `t=${t.toFixed(1)} 几乎停住了`);
      prevLevel = s.level;
    }
  }
  assert.equal(script.JOURNEY_START_LEVEL, Number(rail.RAIL_SPACE_ENTRY_LEVEL.toFixed(4)));
  assert.equal(script.JOURNEY_SHOTS[0].level, script.JOURNEY_START_LEVEL);
  assert.equal(script.JOURNEY_SHOTS.at(-1).level, script.JOURNEY_END_LEVEL);
  assert.equal(rail.cosmicLevelToRulerU(script.JOURNEY_END_LEVEL), 1);
  assert.equal(rail.getCosmicBandLabel(script.JOURNEY_END_LEVEL).label, '无限');
});

test('镜头脚本：全程 3 到 4 分半；每节经文显示 6–10 秒，前后两节之间留白（终幕不收走）', () => {
  const tl = script.JOURNEY_TIMELINE;
  assert.ok(tl.totalSec >= 180 && tl.totalSec <= 270, `总时长 ${tl.totalSec.toFixed(1)} 秒`);
  tl.segments.forEach((seg, i) => {
    if (i === tl.segments.length - 1) {
      assert.equal(seg.verseOut, Infinity);
      return;
    }
    const shown = seg.verseOut - seg.verseIn;
    assert.ok(shown >= 6 && shown <= 10.01, `${seg.shot.id} 经文显示 ${shown.toFixed(1)} 秒`);
    // 经文落在路上：快到站时开始显示
    assert.ok(seg.verseIn <= Math.max(1.2, seg.tArrive) && seg.verseIn >= seg.tArrive - 2, seg.shot.id);
    assert.ok(tl.segments[i + 1].verseIn >= seg.verseOut + 1.5, `${seg.shot.id} 与下一节经文之间没有留白`);
  });
});

test('经文字数表与经文原文一致（显示时长按它算；脚本不引入经文全文）', () => {
  for (const [id, v] of Object.entries(JOURNEY_VERSES)) assert.equal(script.VERSE_CHARS[id], v.linesZh.join('').length, `${id} 的字数没同步`);
  assert.ok(!/import \{[^}]*JOURNEY_VERSES/.test(readFileSync(new URL('../src/data/cosmicJourney/script.ts', import.meta.url), 'utf8')), 'script.ts 不应引入经文全文（会被打进引擎的包）');
});

test('从半路接着飞：松手处在哪一级就从哪里接上；跳到下一站（含火星、木星等掠过点）', () => {
  for (const lv of [1.7, 1.9, 2.12, 2.45, 3.0, 3.45, 4.6, 5.9, 7.0]) {
    const t = script.timeForLevel(lv);
    assert.ok(Math.abs(script.sampleJourney(t).level - lv) < 0.002, `层级 ${lv} 对位到 ${script.sampleJourney(t).level}`);
  }
  assert.equal(script.timeForLevel(1.66), 0);
  const tl = script.JOURNEY_TIMELINE;
  const stopIds = tl.stops.map((s) => s.id);
  for (const id of ['moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'solar', 'infinity']) assert.ok(stopIds.includes(id), `跳站里缺 ${id}`);
  assert.equal(script.nextArrivalTime(0), tl.stops[1].t);
  const jup = tl.stops.find((s) => s.id === 'jupiter');
  assert.equal(script.nextArrivalTime(jup.t - 5), jup.t);
  assert.equal(script.nextArrivalTime(tl.totalSec - 1), tl.totalSec);
});

// ---- 第二轮：手动模式与自动飞行同一套排版；「巡礼」只剩新长镜头 ----

test('手动模式：拉杆五个太空档各配哪一站的经文（取层级最近的一站）', () => {
  const idOf = (level) => script.JOURNEY_SHOTS[script.nearestShotIndex(level)].id;
  assert.equal(idOf(rail.RAIL_SPACE_ENTRY_LEVEL), 'earth');
  const want = { solar: 'solar', milkyway: 'milkyway', nebula: 'galaxies', infinity: 'infinity' };
  for (const stop of rail.SCALE_RULER_STOPS) {
    if (stop.level === undefined || !(stop.id in want)) continue;
    assert.equal(idOf(stop.level), want[stop.id], `拉杆「${stop.id}」档（层级 ${stop.level}）配的经文不对`);
  }
  // 每一站自己的层级必须落回自己，否则拖到那一站会出别处的经文
  script.JOURNEY_SHOTS.forEach((shot, i) => assert.equal(script.nearestShotIndex(shot.level), i, shot.id));
  assert.equal(idOf(0), 'earth');
  assert.equal(idOf(99), 'infinity');
});

test('手动模式：「资料」默认收起；开始请求只被取走一次，拉回地面后作废', async () => {
  const state = await loadSrc('src/state/cosmicJourney.ts');
  assert.equal(state.cosmicDetailsOpen.value, false, '太空段默认应是干净画面，资料点一下才出');
  assert.equal(state.takeJourneyRequest(), null);
  const before = state.journeyStartRequest.value;
  state.requestJourney(true);
  assert.equal(state.journeyStartRequest.value, before + 1);
  assert.deepEqual(state.takeJourneyRequest(), { fromStart: true });
  assert.equal(state.takeJourneyRequest(), null, '同一个请求不能被取走两次');
  state.requestJourney(false);
  state.disarmJourney();
  assert.equal(state.takeJourneyRequest(), null, '拉回地面后，没来得及执行的请求应作废');
  state.armJourney();
  state.noteRailRelease();
  assert.deepEqual(state.takeJourneyRequest(), { fromStart: false }, '从地面拖进太空松手 = 从当前位置接着飞');
  assert.equal(state.isJourneyArmed(), false);
});

test('旧的匀速巡礼与旧星云代码已清掉；太空预热清单里的图都在', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  for (const p of ['src/engine/BibleWorldScene.ts', 'src/engine/bibleWorld/storyActions.ts', 'src/features/shell/SandtableStageHud.tsx']) {
    assert.ok(!/toggleVoyagePlayback/.test(read(p)), `${p} 里还有旧的匀速巡礼`);
  }
  assert.throws(() => read('src/engine/cosmic/NebulaDeepFieldRenderer.ts'), '旧星云渲染器应已删除');
  const hud = read('src/features/shell/SandtableStageHud.tsx');
  assert.match(hud, /armJourney\(true\)/, '「巡礼」按钮应启动新的长镜头');
  assert.match(hud, /requestJourney\(true\)/, '左上角「宇宙尺度巡礼」应从地球开始新的长镜头');
  const prewarm = read('src/features/shell/deepSpacePrewarm.ts');
  const urls = [...prewarm.matchAll(/'(\/(?:cosmic|dem)\/[^'?]+)/g)].map((m) => m[1]);
  assert.ok(urls.includes('/cosmic/earth_night_lights.webp'), '预热清单应含地球夜面灯光');
  assert.ok(!urls.includes('/cosmic/nebula_pillars_atlas.webp'), '太空段已不用星云图，不该再预热');
  for (const u of urls) assert.doesNotThrow(() => readFileSync(new URL(`../public${u}`, import.meta.url)), `预热清单里的 ${u} 不存在`);
});

// ── 第三轮 A：经文以屏幕正中为轴，尽量不断行 ─────────────────────────────
const layout = await loadSrc('src/data/cosmicJourney/verseLayout.ts');

test('经文分行：小句连成行后文字一字不动，只在标点后换行', () => {
  for (const [id, v] of Object.entries(JOURNEY_VERSES)) {
    for (const w of [1440, 834, 390]) {
      const zh = layout.layoutVerse(v.linesZh, 'zh', w);
      assert.equal(zh.join(''), v.linesZh.join(''), `${id} 中文 ${w}`);
      zh.slice(0, -1).forEach((l) => assert.match(l, /[，；。：？！]$/, `${id} ${w} 行尾不是标点：${l}`));
      const en = layout.layoutVerse(v.linesEn, 'en', w);
      assert.equal(en.join(' '), v.linesEn.join(' '), `${id} 英文 ${w}`);
      en.slice(0, -1).forEach((l) => assert.match(l, /[,;:.?!]$/, `${id} ${w} 行尾不是标点：${l}`));
    }
  }
});

test('经文分行：1440 宽中文每节 1 到 2 行；390 宽每行放得下、行数不超过原来的分行', () => {
  for (const [id, v] of Object.entries(JOURNEY_VERSES)) {
    const wide = layout.layoutVerse(v.linesZh, 'zh', 1440);
    assert.ok(wide.length <= 2, `${id} 桌面排了 ${wide.length} 行`);
    wide.forEach((l) => assert.ok(l.length <= layout.verseMaxUnits(1440, 'zh'), `${id} 桌面超宽：${l}`));
    const wideEn = layout.layoutVerse(v.linesEn, 'en', 1440);
    assert.ok(wideEn.length <= 3, `${id} 桌面英文排了 ${wideEn.length} 行`);
    const narrow = layout.layoutVerse(v.linesZh, 'zh', 390);
    assert.ok(narrow.length <= v.linesZh.length, `${id} 手机 ${narrow.length} 行，比原分行 ${v.linesZh.length} 还多`);
    const max = layout.verseMaxUnits(390, 'zh');
    narrow.forEach((l) => assert.ok(l.length <= max, `${id} 手机超宽（${l.length} > ${max}）：${l}`));
    // 手机一行最宽时，离右边拉杆细线（距右缘 26px 内）至少 8px
    assert.ok(max * layout.VERSE_BOX.stepNarrow.zh <= 390 - 2 * layout.VERSE_BOX.narrowSidePx, '手机行宽超出经文块');
  }
});

test('经文分行：不出孤字行（中文每行至少 5 个字，英文每行至少 2 个词）', () => {
  for (const [id, v] of Object.entries(JOURNEY_VERSES)) {
    for (const w of [1440, 390]) {
      layout.layoutVerse(v.linesZh, 'zh', w).forEach((l) => assert.ok(l.length >= 5, `${id} ${w} 孤字行：${l}`));
      layout.layoutVerse(v.linesEn, 'en', w).forEach((l) => assert.ok(l.split(' ').length >= 2, `${id} ${w} 孤词行：${l}`));
    }
  }
});

// ── 第三轮 C：连续飞行、距离读数 ───────────────────────────────────────
const distance = await loadSrc('src/data/cosmicJourney/distance.ts');
const flight = await loadSrc('src/engine/cosmic/flightPath.ts');

test('仪表：距离随层级只增不减、数字连续；单位自动切换；起步速度是真实航天器的量级', () => {
  let prev = 0;
  for (let L = 1.7; L <= distance.DISTANCE_END_LEVEL; L += 0.002) {
    const km = distance.distanceKmAt(L);
    assert.ok(km > prev, `层级 ${L.toFixed(3)} 距离回退`);
    if (prev > 0) assert.ok(km / prev < 1.2, `层级 ${L.toFixed(3)} 距离一步涨了 ${(km / prev).toFixed(2)} 倍`);
    prev = km;
  }
  assert.equal(distance.formatDistance(distance.distanceKmAt(1.8), true), '38.4 万公里');
  assert.equal(distance.formatDistance(distance.distanceKmAt(2.12), true), '6.3 亿公里');
  assert.equal(distance.formatDistance(distance.distanceKmAt(2.86), true), '4.3 光年');
  assert.equal(distance.formatDistance(distance.distanceKmAt(3.45), true), '10.9 万光年');
  assert.equal(distance.formatDistance(distance.distanceKmAt(4.25), true), '248 万光年');
  assert.equal(distance.formatDistance(distance.distanceKmAt(4.25), false), '2.5 million light-years');
  assert.equal(distance.formatLightTime(distance.distanceKmAt(1.8), true), '1.3 秒');
  assert.equal(distance.formatLightTime(4.65e10 * distance.KM_PER_LIGHT_YEAR, true), '', '超过宇宙年龄的光行时间不显示');
  assert.equal(distance.formatSpeed(11.2, true), '每秒 11.2 公里');
  assert.match(distance.formatSpeed(0.2 * distance.LIGHT_SPEED_KM_S, true), /^光速的 20%$/);
  assert.match(distance.formatSpeed(1000 * distance.LIGHT_SPEED_KM_S, true), /^光速的 1,000 倍$/);
  // 刚出发的头半秒：读数涨得还很慢（每秒几十到几百公里），不是一上来就超光速
  const v0 = (distance.distanceKmAt(script.sampleJourney(0.2).level) - distance.distanceKmAt(script.sampleJourney(0.1).level)) / 0.1;
  assert.ok(v0 < 1000, `起步速度 ${v0.toFixed(0)} 公里每秒`);
});

test('仪表：「前方」按路标依次换，到了就换下一个，剩余距离倒数', () => {
  assert.equal(distance.aheadAt(1.72).nameZh, '月球');
  assert.equal(distance.aheadAt(1.9).nameZh, '火星');
  assert.equal(distance.aheadAt(2.08).nameZh, '木星');
  assert.equal(distance.aheadAt(2.13).nameZh, '土星');
  assert.equal(distance.aheadAt(2.6).nameZh, '比邻星');
  assert.equal(distance.aheadAt(3.0).nameZh, '蛇夫座 ρ 云');
  assert.equal(distance.aheadAt(3.03).nameZh, '心宿二');
  assert.equal(distance.aheadAt(3.08).nameZh, '托勒密星团');
  assert.equal(distance.aheadAt(3.15).nameZh, '礁湖星云与三叶星云');
  assert.equal(distance.aheadAt(3.28).nameZh, '人马臂');
  assert.equal(distance.aheadAt(3.4).nameZh, '银河系全貌');
  assert.equal(distance.aheadAt(4.0).nameZh, '仙女座星系');
  assert.equal(distance.aheadAt(5.8).nameZh, '可观测宇宙的边缘');
  assert.equal(distance.aheadAt(6.31), null);
  assert.ok(distance.aheadAt(2.05).remainKm > distance.aheadAt(2.1).remainKm);
});

test('路标对齐：掠过点的层级在脚本、飞行路径、距离表、配乐里是同一组数', async () => {
  const score = await loadSrc('src/audio/cosmicJourneyScore.ts');
  for (const pass of script.JOURNEY_PASSES) {
    if (pass.id === 'sunrise') continue;
    assert.equal(flight.FLIGHT_PASS_LEVEL[pass.id], pass.level, `${pass.id} 飞行路径的层级不一致`);
    assert.ok(distance.DISTANCE_MARKS.some((m) => m.level === pass.level), `${pass.id} 距离表里没有这一级`);
    if (pass.id !== 'belt') assert.ok(score.SCORE_PASSES.some((m) => m.level === pass.level), `${pass.id} 配乐里没有掠过声`);
  }
  for (const shot of script.JOURNEY_SHOTS) {
    if (shot.level > distance.DISTANCE_END_LEVEL || shot.id === 'earth') continue;
    assert.ok(distance.DISTANCE_MARKS.some((m) => m.level === shot.level), `${shot.id} 距离表里没有这一级`);
  }
});

test('飞行路径：位置和朝向随层级连续（没有单帧跳变），从每颗行星旁边掠过而不穿过', async () => {
  const THREE = await import('three');
  const path = new flight.SolarFlightPath();
  const at = (r, ph) => new THREE.Vector3(Math.cos(ph) * r, 0, Math.sin(ph) * r);
  const bodies = { earth: at(13.8, 0.42), mars: at(18, 0.77), jupiter: at(26.8, 1.17), saturn: at(35, 1.57), uranus: at(42.2, 1.92), neptune: at(48.8, 2.27) };
  const radius = { mars: 0.106, jupiter: 2.24, saturn: 1.89, uranus: 0.8, neptune: 0.78 };
  for (const portrait of [false, true]) {
    path.rebuild(bodies, portrait);
    const pos = new THREE.Vector3();
    const prevPos = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const prevDir = new THREE.Vector3();
    const nearest = { mars: Infinity, jupiter: Infinity, saturn: Infinity, uranus: Infinity, neptune: Infinity };
    let maxStep = 0;
    let maxTurn = 0;
    const dL = 0.0002; // 约等于 60 帧时一帧走的层级（最快每秒 0.01 级）
    for (let L = 1.9; L <= 2.45; L += dL) {
      path.positionAt(L, pos);
      path.directionAt(L, pos, dir);
      if (L > 1.9) {
        maxStep = Math.max(maxStep, pos.distanceTo(prevPos));
        maxTurn = Math.max(maxTurn, (Math.acos(Math.min(1, dir.dot(prevDir))) * 180) / Math.PI);
      }
      prevPos.copy(pos);
      prevDir.copy(dir);
      for (const id of Object.keys(nearest)) nearest[id] = Math.min(nearest[id], pos.distanceTo(bodies[id]));
    }
    assert.ok(maxStep < 0.08, `单帧最大位移 ${maxStep.toFixed(3)}`);
    assert.ok(maxTurn < 1.6, `单帧最大转角 ${maxTurn.toFixed(2)} 度`);
    for (const id of Object.keys(nearest)) {
      assert.ok(nearest[id] > radius[id] * 2.2, `${id} 离得太近（${nearest[id].toFixed(2)}），会穿进去`);
      assert.ok(nearest[id] < radius[id] * 9, `${id} 离得太远（${nearest[id].toFixed(2)}），看不出掠过`);
    }
  }
  // 两端与全景镜头接上：权重在两端为 0，中段为 1，变化连续
  assert.equal(flight.flightWeight(1.9), 0);
  assert.equal(flight.flightWeight(2.45), 0);
  assert.equal(flight.flightWeight(2.2), 1);
  for (let L = 1.85; L < 2.5; L += 0.001) assert.ok(Math.abs(flight.flightWeight(L + 0.001) - flight.flightWeight(L)) < 0.04);
  // 远处的行星画小，到掠过点正好原大
  assert.equal(flight.approachScale('jupiter', flight.PASS_DISTANCE.jupiter), 1);
  assert.ok(flight.approachScale('jupiter', 20) < 0.2);
  assert.equal(flight.approachScale('venus', 3), 1);
});

// ── 第三轮 D：无感继续 ───────────────────────────────────────────────
test('无感继续：拖拉杆松手后自己接着飞、拖画面只减速不抢视角、读资料停住、暂停键硬停；全程无跳变', async () => {
  const { JourneyDirector, RESUME_DELAY_SEC, RAMP_UP_SEC, RAMP_DOWN_SEC } = await loadSrc('src/features/cosmic-journey/journeyDirector.ts');
  const world = {
    level: 1.7, phi: 1.0, az: 0.6, levelBusy: false, pointerDown: false, poseWrites: 0, levelWrites: 0,
    setJourneyPose(level, phi, az) { this.level = level; this.phi = phi; this.az = az; this.poseWrites++; },
    setJourneyLevel(level) { this.level = level; this.levelWrites++; },
    getJourneyPose() { return { level: this.level, phi: this.phi, az: this.az, levelBusy: this.levelBusy, pointerDown: this.pointerDown }; },
    resetJourneyStage() {}, setCosmicLevel() {}, setIdleSpinPaused() {}, setJourneyOrbitTarget() {},
  };
  const d = new JourneyDirector(() => world, false);
  const dt = 1 / 60;
  let maxStep = 0;
  let maxAccel = 0;
  let prevLevel = world.level;
  let prevSpeed = 0;
  const run = (sec, input = {}, track = true) => {
    for (let i = 0; i < Math.round(sec / dt); i++) {
      d.step(dt, { railHeld: false, reading: false, paused: false, ...input });
      if (track) {
        const step = Math.abs(world.level - prevLevel);
        maxStep = Math.max(maxStep, step);
        maxAccel = Math.max(maxAccel, Math.abs(step / dt - prevSpeed));
        prevSpeed = step / dt;
      }
      prevLevel = world.level;
    }
  };
  d.begin(false);
  run(RAMP_UP_SEC + 0.2);
  assert.equal(d.phase, 'flying');
  assert.equal(d.speedFactor, 1);
  run(30);
  const before = world.level;
  assert.ok(before > 1.9, `飞了 32 秒才到 ${before}`);

  // 1. 按住拉杆拖到别处：导演不再写层级
  const writes = world.poseWrites;
  world.level = 2.6;
  run(1.5, { railHeld: true }, false);
  assert.equal(d.speedFactor, 0);
  assert.equal(d.phase, 'manual');
  assert.equal(world.level, 2.6, '按住拉杆时导演还在改层级');
  assert.equal(world.poseWrites, writes);
  // 松手不到 1 秒：还没动
  prevLevel = world.level;
  prevSpeed = 0;
  run(RESUME_DELAY_SEC - 0.2);
  assert.equal(world.level, 2.6);
  // 过了 1 秒：从 2.6 平滑起步，约 2 秒回到原速
  run(0.5);
  assert.equal(d.phase, 'resuming');
  assert.ok(world.level > 2.6 && world.level < 2.61, `起步太猛：${world.level}`);
  run(RAMP_UP_SEC);
  assert.equal(d.phase, 'flying');

  // 2. 手按在画面上转着看：前进在约 0.4 秒里减到停，方位不被改写
  world.pointerDown = true;
  const pw = world.poseWrites;
  run(RAMP_DOWN_SEC + 0.1);
  assert.equal(d.speedFactor, 0);
  assert.equal(world.poseWrites, pw, '人转着画面时导演改了方位');
  assert.ok(world.levelWrites > 0);
  world.az += 0.8; // 他把视角转开了
  world.pointerDown = false;
  run(RESUME_DELAY_SEC + RAMP_UP_SEC + 3.5);
  assert.equal(d.phase, 'flying');
  const scripted = script.sampleJourney(d.timeSec);
  assert.ok(Math.abs(world.az - scripted.az) < 0.02, `视角没回到脚本方向：差 ${(world.az - scripted.az).toFixed(3)}`);

  // 3. 读资料：停住；收起后过一会儿继续
  run(2, { reading: true });
  assert.equal(d.speedFactor, 0);
  const held = world.level;
  run(RESUME_DELAY_SEC + 1);
  assert.ok(world.level > held);

  // 4. 暂停键：一直停着；再按继续才走
  run(1, { paused: true });
  const paused = world.level;
  run(20, { paused: true });
  assert.equal(world.level, paused);
  assert.equal(d.phase, 'paused');
  run(1);
  assert.ok(world.level > paused);

  // 5. 点了档位（层级被别的操作改）：让位，落定后从新位置接着飞
  world.levelBusy = true;
  world.level = 3.45;
  run(1, {}, false);
  world.levelBusy = false;
  prevLevel = world.level;
  prevSpeed = 0;
  run(RESUME_DELAY_SEC + RAMP_UP_SEC + 1);
  assert.ok(world.level > 3.45 && world.level < 3.6, `没有从 3.45 接着飞：${world.level}`);

  // 全程（不含人自己把层级拖走的那几下）：单帧层级最大变化、单帧速度最大变化
  assert.ok(maxStep < 0.003, `单帧层级跳了 ${maxStep.toFixed(5)}`);
  assert.ok(maxAccel < 0.012, `单帧速度跳了 ${maxAccel.toFixed(5)} 级每秒`);
});

// ── T9：飞到某一级是真飞行（时间加速），不瞬移 ─────────────────────────────
test('飞到这里：12 到 18 秒、缓加速缓减速、无跳变、到了不停接着飞；点档位短程同一套；往回飞也平滑；减少动态走淡入淡出', async () => {
  const { JourneyDirector, RESUME_DELAY_SEC } = await loadSrc('src/features/cosmic-journey/journeyDirector.ts');
  const mk = (level) => ({
    level, phi: 1.0, az: 0.6, levelBusy: false, pointerDown: false,
    setJourneyPose(l, phi, az) { this.level = l; this.phi = phi; this.az = az; },
    setJourneyLevel(l) { this.level = l; },
    getJourneyPose() { return { level: this.level, phi: this.phi, az: this.az, levelBusy: this.levelBusy, pointerDown: this.pointerDown }; },
    resetJourneyStage() {}, setCosmicLevel() {}, setIdleSpinPaused() {}, setJourneyOrbitTarget() {},
  });
  const dt = 1 / 60;
  const fly = (startLevel, target, opts, input = {}) => {
    const world = mk(startLevel);
    const d = new JourneyDirector(() => world, false);
    d.begin(startLevel <= 1.71);
    d.flyTo(target, opts);
    const levels = [world.level];
    const rates = [];
    let arrive = null;
    let tNow = 0;
    for (let i = 0; i < 60 * 40; i++) {
      d.step(dt, { railHeld: false, reading: false, paused: false, ...input });
      tNow += dt;
      levels.push(world.level);
      rates.push(d.warpRate);
      if (arrive === null && !d.warping) arrive = tNow;
    }
    return { world, d, levels, rates, arrive };
  };
  const steps = (lv) => lv.slice(1).map((v, i) => v - lv[i]);
  const check = (name, r, target) => {
    // 1. 逐帧：没有任何一帧比前后几帧的平均大 4 倍
    const st = steps(r.levels);
    for (let i = 8; i < st.length - 8; i++) {
      let sum = 0;
      for (let k = -6; k <= 6; k++) if (k) sum += st[i + k];
      const avg = sum / 12;
      if (avg > 1e-6) assert.ok(st[i] < avg * 4 + 1e-5, `${name}：第 ${i} 帧跳了 ${st[i].toFixed(5)}，邻近平均 ${avg.toFixed(5)}`);
    }
    // 2. 到了之后继续单调往前（不停）
    const after = r.levels.slice(Math.round((r.arrive + 1) * 60), Math.round((r.arrive + 11) * 60));
    for (let i = 1; i < after.length; i++) assert.ok(after[i] >= after[i - 1] - 1e-9, `${name}：到站后层级回退`);
    assert.ok(after[after.length - 1] > after[0], `${name}：到站后停住了`);
    assert.ok(Math.abs(r.levels[Math.round(r.arrive * 60)] - target) < 0.08, `${name}：到站点离目标 ${r.levels[Math.round(r.arrive * 60)]}`);
  };

  for (const [name, target] of [['蛇夫座', 3.0], ['银心', 3.42], ['仙女座', 4.17]]) {
    const r = fly(1.7, target, { minSec: 12, maxSec: 18 });
    assert.ok(r.arrive >= 11.9 && r.arrive <= 18.2, `${name} 飞了 ${r.arrive.toFixed(1)} 秒`);
    check(name, r, target);
    const peak = Math.max(...r.rates);
    assert.ok(peak > 4 && peak < 40, `${name} 峰值倍率 ${peak}`);
    // 加速段缓：头 1 秒速率还没到峰值的三成；到站前最后一帧速率落回接近 1
    assert.ok(r.rates[60] < 1 + (peak - 1) * 0.3, `${name} 起步太猛`);
    const end = r.rates[Math.round(r.arrive * 60) - 2];
    assert.ok(end < 1.2, `${name} 到站时速率还有 ${end}`);
  }
  // 点档位（短程）：同一套，几秒到
  const tap = fly(2.45, 3.45, {});
  assert.ok(tap.arrive > 3 && tap.arrive < 12, `点档位飞了 ${tap.arrive}`);
  check('点档位', tap, 3.45);
  // 往回飞：平滑，到了从停住重新起步接着往前
  const back = fly(4.85, 2.45, {});
  const bs = steps(back.levels);
  assert.ok(back.levels.at(-1) > 2.4, '往回飞后没有接着往前');
  assert.ok(Math.min(...bs) < 0, '往回飞没倒着走');
  for (let i = 8; i < bs.length - 8; i++) {
    let sum = 0;
    for (let k = -6; k <= 6; k++) if (k) sum += Math.abs(bs[i + k]);
    const avg = sum / 12;
    if (avg > 1e-5) assert.ok(Math.abs(bs[i]) < avg * 4 + 1e-5, `往回飞第 ${i} 帧跳了`);
  }
  // 读资料不打断飞向目标；到站后才停住
  const reading = fly(1.7, 3.0, { minSec: 12, maxSec: 18 }, { reading: true });
  assert.ok(reading.arrive <= 18.2, '读资料时没飞到');
  assert.ok(Math.abs(reading.levels[Math.round(reading.arrive * 60)] - 3.0) < 0.08);
  assert.ok(Math.abs(reading.levels.at(-1) - reading.levels[Math.round((reading.arrive + 3) * 60)]) < 1e-9, '读资料时到站后没停住');
  // 人动手（暂停）就不再替他飞
  const paused = fly(1.7, 3.0, { minSec: 12, maxSec: 18 }, { paused: true });
  assert.ok(!paused.d.warping && paused.levels.at(-1) < 1.8);
  // 减少动态：不加速、不出星线，淡出换位淡入，之后接着飞
  const world = mk(1.7);
  const dr = new JourneyDirector(() => world, true);
  dr.begin(true);
  dr.flyTo(3.0, { minSec: 12, maxSec: 18 });
  assert.equal(dr.warpAmount, 0);
  let maxCurtain = 0;
  for (let i = 0; i < 60 * 6; i++) maxCurtain = Math.max(maxCurtain, dr.step(dt, { railHeld: false, reading: false, paused: false }).curtain);
  assert.ok(maxCurtain > 0.95, '减少动态没有淡到全黑再换位');
  assert.ok(world.level > 2.5, `减少动态后没到目标：${world.level}`);
  assert.ok(RESUME_DELAY_SEC > 0);
});

// ── 第三轮 E：配乐（现场合成）──────────────────────────────────────────
test('配乐：各声部音量随层级连续变化、都在 0 到 1 之间；经文在场时让位；停下来声音收拢', async () => {
  const { scoreMix } = await loadSrc('src/audio/cosmicJourneyScore.ts');
  let prev = scoreMix(1.7, 1, false);
  for (let L = 1.7; L <= 7.2; L += 0.002) {
    const m = scoreMix(L, 1, false);
    for (const k of ['earthPad', 'air', 'sun', 'whoosh', 'glint', 'choir', 'deep', 'far']) {
      assert.ok(m[k] >= 0 && m[k] <= 1.0001, `${k} 在层级 ${L.toFixed(3)} 是 ${m[k]}`);
      // 掠过声本来就是一阵（约两秒起落），容许变得快些
      assert.ok(Math.abs(m[k] - prev[k]) < (k === 'whoosh' || k === 'glint' ? 0.12 : 0.06), `${k} 在层级 ${L.toFixed(3)} 跳了 ${(m[k] - prev[k]).toFixed(3)}`);
    }
    assert.ok(m.cutoff > 400 && m.cutoff < 6000);
    prev = m;
  }
  assert.ok(scoreMix(1.7, 1, false).air > 0.9 && scoreMix(2.0, 1, false).air === 0, '空气感应在离开大气层后褪去');
  assert.ok(scoreMix(2.12, 1, false).whoosh > 0.9, '掠过木星应有掠过声');
  assert.ok(scoreMix(2.17, 1, false).whoosh < 0.05, '两颗行星之间不该一直有掠过声');
  assert.ok(scoreMix(3.45, 1, false).choir > 0.9);
  assert.ok(scoreMix(7.2, 1, false).far < 0.35 && scoreMix(7.2, 1, false).deep === 0, '「无限」只剩一个渐逝的长音');
  assert.ok(scoreMix(3, 1, true).duck < scoreMix(3, 1, false).duck, '经文在场时应让位');
  const duckDb = 20 * Math.log10(scoreMix(3, 1, true).duck);
  assert.ok(duckDb <= -3 && duckDb >= -6, `让位 ${duckDb.toFixed(1)} dB，应在 3 到 6 dB 之间`);
  assert.ok(scoreMix(3, 0, false).cutoff < scoreMix(3, 1, false).cutoff, '停下来滤波应收拢');
});

test('第四轮·银河坐标：太阳的位置与银河模型一致；银道坐标的三个轴互相垂直；银河面与黄道面成 60 度', async () => {
  const gal = await loadSrc('src/data/cosmicJourney/galactic.ts');
  const mw = readFileSync(new URL('../src/engine/cosmic/MilkyWayRenderer.ts', import.meta.url), 'utf8');
  assert.ok(mw.includes(`solarAnchorLocal = new THREE.Vector3(${gal.SOLAR_ANCHOR.join(', ')})`), '太阳的位置与 MilkyWayRenderer.solarAnchorLocal 不一致');
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const c = gal.galacticDir(0, 0);
  const e = gal.galacticDir(90, 0);
  const n = gal.galacticDir(0, 90);
  for (const [a, b] of [[c, e], [c, n], [e, n]]) assert.ok(Math.abs(dot(a, b)) < 1e-9);
  // 银心方向从太阳指向模型原点
  const toCenter = gal.SOLAR_ANCHOR.map((v) => -v);
  assert.ok(dot(c, toCenter) / Math.hypot(...toCenter) > 0.999, '银经 0 度应指向银心');
  // 太阳到银心约 2.6 万光年
  const sunToCenterLy = Math.hypot(gal.SOLAR_ANCHOR[0], gal.SOLAR_ANCHOR[2]) * gal.LY_PER_UNIT;
  assert.ok(Math.abs(sunToCenterLy - 26000) < 800, `太阳到银心 ${Math.round(sunToCenterLy)} 光年`);
  // 倾角四元数：银道北极转到世界里与竖直方向成 60.2 度，银心方向在水平面下 5.5 度
  const q = gal.galacticTiltQuat(1.2);
  const rot = (v) => {
    const [x, y, z, w] = q;
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  };
  assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-9);
  assert.ok(Math.abs((Math.acos(rot(n)[1]) * 180) / Math.PI - 60.2) < 0.01, '银河面与黄道面的夹角应是 60.2 度');
  assert.ok(Math.abs((Math.asin(rot(c)[1]) * 180) / Math.PI + 5.5) < 0.01, '银心方向应在黄道面下 5.5 度');
  // 本星系群：仙女座约 254 万光年，方向在银道南（模型的 +y 一侧）
  assert.ok(Math.abs(Math.hypot(...gal.ANDROMEDA_POS.map((v, i) => v - gal.SOLAR_ANCHOR[i])) * gal.LY_PER_UNIT - 2.54e6) < 1e3);
  assert.ok(gal.ANDROMEDA_POS[1] > 0);
});

test('第四轮·星表：近邻恒星的方向和距离与通行数值一致，比邻星最近', async () => {
  const cat = await loadSrc('src/data/cosmicJourney/nearStarCatalog.ts');
  const stars = cat.decodeNearStars();
  assert.equal(stars.length, cat.NEAR_STAR_COUNT);
  for (let i = 1; i < stars.length; i++) assert.ok(stars[i].ly >= stars[i - 1].ly - 1e-6, '应按距离从近到远排列');
  const want = { proxima: [313.9, -1.9, 4.24], alphaCen: [315.7, -0.7, 4.37], sirius: [227.2, -8.9, 8.6], barnard: [31.0, 14.1, 5.96], antares: [351.9, 15.1, 554] };
  for (const [key, [l, b, ly]] of Object.entries(want)) {
    const s = stars[cat.NAMED_STAR_INDEX[key]];
    assert.ok(Math.abs(s.l - l) < 0.2 && Math.abs(s.b - b) < 0.2, `${key} 的银道坐标 ${s.l.toFixed(2)}, ${s.b.toFixed(2)}`);
    assert.ok(Math.abs(s.ly / ly - 1) < 0.02, `${key} 的距离 ${s.ly.toFixed(2)} 光年`);
  }
  assert.equal(cat.NAMED_STAR_INDEX.proxima, 0);
});

test('第四轮·深空路径：位置随层级连续、离太阳只远不近；掠过双星与仙女座的时刻和距离对得上；各站是环绕镜头', async () => {
  const path = await loadSrc('src/data/cosmicJourney/deepPath.ts');
  const gal = await loadSrc('src/data/cosmicJourney/galactic.ts');
  const cat = await loadSrc('src/data/cosmicJourney/nearStarCatalog.ts');
  const start = gal.galacticDir(40, 30);
  const at = (L) => path.deepPathPos(L, start, [0, 0, 0]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // 各站：飞行权重为 0（太阳系全景、银河全景），站与站之间为 1；第五轮起结尾一直朝前飞到「无限」，不再回头
  for (const L of [2.45, 3.45]) assert.equal(path.deepFlightWeight(L), 0, `层级 ${L} 应是环绕镜头`);
  for (const L of [2.7, 3.0, 3.3, 3.8, 4.25, 5.0, 5.7, 6.4, 7.2]) assert.equal(path.deepFlightWeight(L), 1, `层级 ${L} 应是飞行镜头`);
  // 第一段终点 = 银河全景镜头的位置；第二段从同一点出发
  assert.ok(dist(at(3.45), gal.PANORAMA_POS) < 0.05);
  assert.ok(dist(at(3.4501), gal.PANORAMA_POS) < 0.2);
  // 连续：每走 0.001 级，移动不超过当前离太阳（或离银河）距离的 12%
  let prev = at(2.45);
  let prevLy = path.pathSunDistanceLy(2.45);
  for (let L = 2.451; L <= 7.2; L += 0.001) {
    const p = at(L);
    const scale = Math.max(dist(p, gal.SOLAR_ANCHOR), 1e-9);
    assert.ok(dist(p, prev) <= scale * 0.12 + 1e-12, `层级 ${L.toFixed(3)} 位置跳了 ${(dist(p, prev) / scale).toFixed(3)}`);
    const ly = path.pathSunDistanceLy(L);
    assert.ok(ly >= prevLy - 1e-9, `层级 ${L.toFixed(3)} 读数回退`);
    prev = p;
    prevLy = ly;
  }
  // 朝向连续：每 0.001 级转不过 4 度
  let look = path.deepLookDir(2.45, start, [0, 0, 0]).slice();
  for (let L = 2.451; L <= 7.2; L += 0.001) {
    const d = path.deepLookDir(L, start, [0, 0, 0]);
    const ang = (Math.acos(Math.max(-1, Math.min(1, d[0] * look[0] + d[1] * look[1] + d[2] * look[2]))) * 180) / Math.PI;
    // 银河全景那一刻（3.45）两段的朝向不同，但那里飞行镜头的权重是 0（是环绕镜头），按权重算
    const shown = ang * Math.max(path.deepFlightWeight(L), path.deepFlightWeight(L - 0.001));
    assert.ok(shown < 4, `层级 ${L.toFixed(3)} 朝向一下转了 ${shown.toFixed(1)} 度`);
    look = d.slice();
  }
  // 2.86：离太阳约 4.3 光年，从双星一侧 0.7 光年处掠过，比邻星比半人马座 α 近
  const stars = cat.decodeNearStars();
  const starLy = (i) => gal.galacticDir(stars[i].l, stars[i].b).map((v) => v * stars[i].ly);
  const hereLy = at(2.86).map((v, i) => (v - gal.SOLAR_ANCHOR[i]) * gal.LY_PER_UNIT);
  const toProxima = dist(hereLy, starLy(cat.NAMED_STAR_INDEX.proxima));
  const toAlpha = dist(hereLy, starLy(cat.NAMED_STAR_INDEX.alphaCen));
  assert.ok(toProxima > 0.5 && toProxima < 0.7 && toAlpha > 0.7 && toAlpha < 0.9, `掠过双星：比邻星 ${toProxima.toFixed(2)}、半人马座 α ${toAlpha.toFixed(2)} 光年`);
  // 4.25：离仙女座中心约 230 个单位（盘面半径 50），读数约 250 万光年
  const toAndromeda = dist(at(4.25), gal.ANDROMEDA_POS);
  assert.ok(toAndromeda > 200 && toAndromeda < 260, `掠过仙女座时离它 ${toAndromeda.toFixed(0)}`);
  assert.ok(Math.abs(path.pathSunDistanceLy(4.25) / 2.5e6 - 1) < 0.03);
  // 人马臂、心宿二的层级在双星与银河全景之间，先后分明
  assert.ok(path.DEEP_PATH_FACTS.antaresLevel > 2.95 && path.DEEP_PATH_FACTS.antaresLevel < path.DEEP_PATH_FACTS.armLevel - 0.1);
  assert.ok(path.DEEP_PATH_FACTS.armLevel < 3.4);
  // 主场景包用的数字（galacticMain.ts，同一个生成脚本写出）必须与 galactic.ts 的公式一致
  const main = await loadSrc('src/data/cosmicJourney/galacticMain.ts');
  const regen = '重跑 node scripts/gen-cosmic-path-table.mjs';
  const near = (got, want, what) => got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= 1e-6 * Math.max(1, Math.abs(want[i])), `${what} 与 galactic.ts 不一致：${regen}`));
  assert.equal(main.WEB_UNIT, gal.WEB_UNIT);
  assert.equal(main.WEB_LOCAL_HOLE, gal.WEB_LOCAL_HOLE);
  near(main.GAL_TILT, gal.galacticTiltQuat(gal.GALACTIC_CENTER_THETA), '银河面的转角');
  near(main.PANORAMA_POS, gal.PANORAMA_POS, '全景点');
  near(main.EXIT_DIR, gal.EXIT_DIR, '出口方向');
  near([main.ANDROMEDA_ALONG], [gal.ANDROMEDA_ALONG], '到仙女座旁的距离');
  assert.equal(main.LOCAL_GROUP_PLACED.length, gal.LOCAL_GROUP_PLACES.length);
  gal.LOCAL_GROUP_PLACES.forEach((place, i) => {
    const placed = main.LOCAL_GROUP_PLACED[i];
    const pos = gal.galacticPos(place.l, place.b, place.ly);
    assert.equal(placed.id, place.id);
    assert.equal(placed.radius, place.radius);
    near(placed.pos, pos, `${place.id} 的位置`);
    near(placed.normal, gal.galaxyNormal(pos, place.incl), `${place.id} 的盘面朝向`);
  });
  // 太阳方位：galactic.ts 里写的要与引擎一致（迦南经度 35.51 度，太阳在它西边 0.6 弧度）
  const shared = readFileSync(new URL('../src/engine/cosmic/cosmicShared.ts', import.meta.url), 'utf8');
  const engine = readFileSync(new URL('../src/engine/CosmicUniverseSystem.ts', import.meta.url), 'utf8');
  assert.ok(shared.includes('CANAAN_LON_RAD = (35.51 * Math.PI) / 180') && shared.includes('CANAAN_DEFAULT_THETA = Math.PI * 0.5 + CANAAN_LON_RAD'));
  assert.ok(engine.includes('const SUN_THETA = CANAAN_DEFAULT_THETA - 0.6;'));
  assert.ok(Math.abs(gal.SUN_THETA - (Math.PI * 0.5 + (35.51 * Math.PI) / 180 - 0.6)) < 1e-12);
  // 界面读数查的表（pathDistanceTable.ts，由 scripts/gen-cosmic-path-table.mjs 生成）必须与路径一致：
  // 改了路径忘了重跑生成脚本，这里会拦下。表上的点差不过千分之一，点与点之间差不过 1%，且只涨不退
  const table = await loadSrc('src/data/cosmicJourney/pathDistanceTable.ts');
  assert.ok(Math.abs(table.PATH_ANTARES_LEVEL - path.DEEP_PATH_FACTS.antaresLevel) < 1e-3, '心宿二的层级与路径不一致：重跑 node scripts/gen-cosmic-path-table.mjs');
  assert.ok(Math.abs(table.PATH_ARM_LEVEL - path.DEEP_PATH_FACTS.armLevel) < 1e-3, '人马臂的层级与路径不一致：重跑 node scripts/gen-cosmic-path-table.mjs');
  let prevTable = 0;
  for (let i = 0; i <= 3600; i++) {
    const L = 2.45 + i * 0.0005;
    const want = path.pathSunDistanceLy(L);
    const got = table.tableSunDistanceLy(L);
    const tol = i % 20 === 0 ? 1e-3 : 1e-2;
    assert.ok(Math.abs(got / want - 1) < tol, `层级 ${L.toFixed(4)} 表 ${got} 与路径 ${want} 不一致：重跑 node scripts/gen-cosmic-path-table.mjs`);
    assert.ok(got >= prevTable, `层级 ${L.toFixed(4)} 查表读数回退`);
    prevTable = got;
  }
  // 镜头脚本：银河全景与结尾回望的方位与路径一致（太阳方位 1.5906）
  const SUN_THETA = Math.PI * 0.5 + (35.51 * Math.PI) / 180 - 0.6;
  const shot = (id) => script.JOURNEY_SHOTS.find((s) => s.id === id);
  const wrap = (a) => Math.abs(a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI);
  assert.ok(wrap(shot('milkyway').az + SUN_THETA - gal.PANORAMA_THETA) < 0.01 && shot('milkyway').phi === gal.PANORAMA_PHI);
  assert.ok(wrap(shot('web').az + SUN_THETA - gal.EXIT_THETA) < 0.01 && Math.abs(shot('web').phi - gal.EXIT_PHI) < 0.01);
});

test('第五轮·星云星团：坐标是真实的，路径从旁边擦过而不穿心，先后次序对，查表的层级与路径一致', async () => {
  const path = await loadSrc('src/data/cosmicJourney/deepPath.ts');
  const cat = await loadSrc('src/data/cosmicJourney/nebulaCatalog.ts');
  const table = await loadSrc('src/data/cosmicJourney/pathDistanceTable.ts');
  // 赤经赤纬换成银道坐标：与通行数值一致（M8 l 6.0 b −1.2；M20 l 7.0 b −0.3；M7 l 355.9 b −4.5；M4 l 351.0 b +16.0）
  const want = { m8: [5.96, -1.17], m20: [7.0, -0.25], m7: [355.86, -4.5], m4: [350.97, 15.97], rhoOph: [353.3, 17.0] };
  for (const o of cat.DEEP_OBJECTS) {
    const [l, b] = cat.equatorialToGalactic(o.ra, o.dec);
    const w = want[o.id];
    assert.ok(Math.abs(((l - w[0] + 540) % 360) - 180) < 0.7 && Math.abs(b - w[1]) < 0.7, `${o.id} 银道坐标 ${l.toFixed(2)}, ${b.toFixed(2)}`);
    assert.ok(o.zh && o.en, `${o.id} 名称要中英成对`);
  }
  const f = path.DEEP_PATH_FACTS;
  const pass = Object.fromEntries(f.passes.map((p) => [p.id, p]));
  // 擦过而不穿心：侧向距离
  assert.ok(pass.rhoOph.side > 40 && pass.rhoOph.side < 90, `ρ 云 ${pass.rhoOph.side.toFixed(0)} 光年`);
  assert.ok(pass.m7.side > 20 && pass.m7.side < 45, `M7 ${pass.m7.side.toFixed(0)} 光年`);
  assert.ok(pass.m8.side > 25 && pass.m8.side < 70 && pass.m20.side > 25 && pass.m20.side < 80, `礁湖 ${pass.m8.side.toFixed(0)}、三叶 ${pass.m20.side.toFixed(0)} 光年`);
  // 次序：比邻星 → ρ 云 → 心宿二 → M7 → 礁湖与三叶 → 人马臂 → 银河全貌
  const order = [2.86, pass.rhoOph.level, f.antaresLevel, pass.m7.level, pass.m8.level, f.armLevel, 3.45];
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1] + 0.01, `第 ${i} 个目标的层级 ${order[i].toFixed(3)} 不在前一个之后`);
  // 界面读数与脚本用的层级（pathDistanceTable.ts）必须与路径一致
  const regen = '重跑 node scripts/gen-cosmic-path-table.mjs';
  assert.ok(Math.abs(table.PATH_RHO_OPH_LEVEL - pass.rhoOph.level) < 1e-3, regen);
  assert.ok(Math.abs(table.PATH_M7_LEVEL - pass.m7.level) < 1e-3, regen);
  assert.ok(Math.abs(table.PATH_NEBULAE_LEVEL - pass.m8.level) < 1e-3, regen);
  assert.ok(Math.abs(table.PATH_ANTARES_LEVEL - f.antaresLevel) < 1e-3, regen);
  // 结尾一直朝前：5.7 以后镜头朝向与前进方向的夹角不超过 25 度（人没拖画面时）
  const start = [0, 0, 1];
  for (let L = 5.4; L <= 7.2; L += 0.05) {
    const look = path.deepLookDir(L, start, [0, 0, 0]);
    const dot = look[0] * path.EXIT_DIR[0] + look[1] * path.EXIT_DIR[1] + look[2] * path.EXIT_DIR[2];
    assert.ok(dot > Math.cos((25 * Math.PI) / 180), `层级 ${L.toFixed(2)} 镜头没朝前`);
  }
  assert.ok(path.exitAlong(7.2) > path.exitAlong(5.7) * 5 && path.exitAlong(7.2) < 4e6, '结尾继续往前飞，但不超出远裁面');
  // 终点微光从主场景包挪进了飞行包
  const deepSrc = readFileSync(new URL('../src/engine/cosmic/DeepCosmosRenderer.ts', import.meta.url), 'utf8');
  assert.ok(!/finalLight/.test(deepSrc), '主场景包里不该再有终点微光');
  // 全程不超过约 270 秒，结尾三站的方位都朝飞出去的方向（拖画面转头从这里算起）
  assert.ok(script.JOURNEY_TOTAL_SEC <= 270, `全程 ${script.JOURNEY_TOTAL_SEC} 秒`);
  const shot = (id) => script.JOURNEY_SHOTS.find((s) => s.id === id);
  for (const id of ['beyond', 'infinity']) assert.ok(shot(id).az === shot('web').az && shot(id).phi === shot('web').phi, id);
});

test('「资料」选星体的镜头层级表：与飞行包 FLIGHT_PASS_LEVEL 对齐，太阳、水星、金星用全景，2.43 到 2.92 默认太阳', async () => {
  const scr = await loadSrc('src/data/cosmicScriptures.ts');
  for (const id of ['mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
    assert.equal(scr.SOLAR_BODY_LEVEL[id], flight.FLIGHT_PASS_LEVEL[id], `${id} 与飞行包层级不一致`);
  }
  for (const id of ['sun', 'mercury', 'venus']) assert.equal(scr.SOLAR_BODY_LEVEL[id], flight.FLIGHT_END_LEVEL);
  for (const id of scr.SOLAR_BODY_ORDER) assert.ok(scr.SOLAR_BODY_LEVEL[id] !== undefined, `${id} 没有镜头层级`);
  assert.equal(scr.getDefaultCosmicBodyForLevel(2.45), 'sun');
  assert.equal(scr.getDefaultCosmicBodyForLevel(2.43), 'sun');
  assert.equal(scr.getDefaultCosmicBodyForLevel(2.42), 'earth');
  assert.equal(scr.getDefaultCosmicBodyForLevel(1.5), 'earth');
  assert.equal(scr.getDefaultCosmicBodyForLevel(3.0), 'galaxy');
});

test('外壳偏移：嵌入且偏移>0 才抬（底栏+播放坞76+间距8），单独打开恒为 0', async () => {
  const m = await loadSrc('src/features/shell/cosmicShellInset.ts');
  assert.equal(m.shellLiftPx(false, 68), 0);
  assert.equal(m.shellLiftPx(true, 0), 0);
  assert.equal(m.shellLiftPx(true, 68), 152);
});
