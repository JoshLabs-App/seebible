/**
 * 按章运镜（D-539）：使徒行传与四福音各章数据自洽，主要事件地落点、单章定制（航行分幕）、
 * 换章拉高规则符合 JOSHUA 定的四档。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const { ACTS_SHOTS } = await loadSrc('src/data/chapterShots/acts.ts');
const { MATT_SHOTS, MARK_SHOTS, LUKE_SHOTS, JOHN_SHOTS } = await loadSrc('src/data/chapterShots/gospels.ts');
const { GEN_SHOTS, RUTH_SHOTS } = await loadSrc('src/data/chapterShots/genesis.ts');
const { LEV_SHOTS, DEUT_SHOTS } = await loadSrc('src/data/chapterShots/torah.ts');
const { CHR1_SHOTS, CHR2_SHOTS } = await loadSrc('src/data/chapterShots/chronicles.ts');
const { EZRA_SHOTS, NEH_SHOTS, ESTH_SHOTS } = await loadSrc('src/data/chapterShots/postexile.ts');
const { PROPHET_SHOTS } = await loadSrc('src/data/chapterShots/prophets.ts');
const { EXOD_SHOTS, NUM_SHOTS } = await loadSrc('src/data/chapterShots/wilderness.ts');
const { JOSH_SHOTS, JUDG_SHOTS } = await loadSrc('src/data/chapterShots/conquest.ts');
const { SAM1_SHOTS, SAM2_SHOTS } = await loadSrc('src/data/chapterShots/samuel.ts');
const { KGS1_SHOTS, KGS2_SHOTS } = await loadSrc('src/data/chapterShots/kings.ts');
const { STATIONARY_SHOTS } = await loadSrc('src/data/chapterShots/stationary.ts');
const { chapterShotMode } = await loadSrc('src/data/chapterShots/index.ts');
const { currentDrawMs, walkedDrawMs } = await loadSrc('src/data/chapterShots/drawPace.ts');
const { pathKm } = await loadSrc('src/data/chapterShots/shotPlanner.ts');
const { chapterShotCustom } = await loadSrc('src/data/chapterShots/custom.ts');
const { stopForVerse } = await loadSrc('src/data/chapterShots/shotPlanner.ts');
const { buildShotPlan, journeyStops, planShotMove, regionBoundsFor, HOLY_LAND_BOUNDS, pathUpTo, kmBetween } = await loadSrc('src/data/chapterShots/shotPlanner.ts');

const BOOKS = [
  { name: '以赛亚书', shots: PROPHET_SHOTS.isa, chapters: 66, ref: /^赛 \d+:\d+/ },
  { name: '耶利米书', shots: PROPHET_SHOTS.jer, chapters: 52, ref: /^耶 \d+:\d+/ },
  { name: '耶利米哀歌', shots: PROPHET_SHOTS.lam, chapters: 5, ref: /^哀 \d+:\d+/ },
  { name: '以西结书', shots: PROPHET_SHOTS.ezek, chapters: 48, ref: /^结 \d+:\d+/ },
  { name: '但以理书', shots: PROPHET_SHOTS.dan, chapters: 12, ref: /^但 \d+:\d+/ },
  { name: '何西阿书', shots: PROPHET_SHOTS.hos, chapters: 14, ref: /^何 \d+:\d+/ },
  { name: '约珥书', shots: PROPHET_SHOTS.joel, chapters: 3, ref: /^珥 \d+:\d+/ },
  { name: '阿摩司书', shots: PROPHET_SHOTS.amos, chapters: 9, ref: /^摩 \d+:\d+/ },
  { name: '俄巴底亚书', shots: PROPHET_SHOTS.obad, chapters: 1, ref: /^俄 \d+:\d+/ },
  { name: '约拿书', shots: PROPHET_SHOTS.jonah, chapters: 4, ref: /^拿 \d+:\d+/ },
  { name: '弥迦书', shots: PROPHET_SHOTS.mic, chapters: 7, ref: /^弥 \d+:\d+/ },
  { name: '那鸿书', shots: PROPHET_SHOTS.nah, chapters: 3, ref: /^鸿 \d+:\d+/ },
  { name: '哈巴谷书', shots: PROPHET_SHOTS.hab, chapters: 3, ref: /^哈 \d+:\d+/ },
  { name: '西番雅书', shots: PROPHET_SHOTS.zeph, chapters: 3, ref: /^番 \d+:\d+/ },
  { name: '哈该书', shots: PROPHET_SHOTS.hag, chapters: 2, ref: /^该 \d+:\d+/ },
  { name: '撒迦利亚书', shots: PROPHET_SHOTS.zech, chapters: 14, ref: /^亚 \d+:\d+/ },
  { name: '玛拉基书', shots: PROPHET_SHOTS.mal, chapters: 4, ref: /^玛 \d+:\d+/ },
  { name: '启示录', shots: PROPHET_SHOTS.rev, chapters: 22, ref: /^启 \d+:\d+/ },
  { name: '历代志上', shots: CHR1_SHOTS, chapters: 29, ref: /^代上 \d+:\d+/ },
  { name: '历代志下', shots: CHR2_SHOTS, chapters: 36, ref: /^代下 \d+:\d+/ },
  { name: '以斯拉记', shots: EZRA_SHOTS, chapters: 10, ref: /^拉 \d+:\d+/ },
  { name: '尼希米记', shots: NEH_SHOTS, chapters: 13, ref: /^尼 \d+:\d+/ },
  { name: '以斯帖记', shots: ESTH_SHOTS, chapters: 10, ref: /^斯 \d+:\d+/ },
  { name: '创世记', shots: GEN_SHOTS, chapters: 50, ref: /^创 \d+:\d+/ },
  { name: '路得记', shots: RUTH_SHOTS, chapters: 4, ref: /^得 \d+:\d+/ },
  { name: '利未记', shots: LEV_SHOTS, chapters: 27, ref: /^利 \d+:\d+/ },
  { name: '申命记', shots: DEUT_SHOTS, chapters: 34, ref: /^申 \d+:\d+/ },
  { name: '出埃及记', shots: EXOD_SHOTS, chapters: 40, ref: /^出 \d+:\d+/ },
  { name: '民数记', shots: NUM_SHOTS, chapters: 36, ref: /^民 \d+:\d+/ },
  { name: '约书亚记', shots: JOSH_SHOTS, chapters: 24, ref: /^书 \d+:\d+/ },
  { name: '士师记', shots: JUDG_SHOTS, chapters: 21, ref: /^士 \d+:\d+/ },
  { name: '撒母耳记上', shots: SAM1_SHOTS, chapters: 31, ref: /^撒上 \d+:\d+/ },
  { name: '撒母耳记下', shots: SAM2_SHOTS, chapters: 24, ref: /^撒下 \d+:\d+/ },
  { name: '列王纪上', shots: KGS1_SHOTS, chapters: 22, ref: /^王上 \d+:\d+/ },
  { name: '列王纪下', shots: KGS2_SHOTS, chapters: 25, ref: /^王下 \d+:\d+/ },
  { name: '使徒行传', shots: ACTS_SHOTS, chapters: 28, ref: /^徒 \d+:\d+/ },
  { name: '马太福音', shots: MATT_SHOTS, chapters: 28, ref: /^太 \d+:\d+/ },
  { name: '马可福音', shots: MARK_SHOTS, chapters: 16, ref: /^可 \d+:\d+/ },
  { name: '路加福音', shots: LUKE_SHOTS, chapters: 24, ref: /^路 \d+:\d+/ },
  { name: '约翰福音', shots: JOHN_SHOTS, chapters: 21, ref: /^约 \d+:\d+/ },
];

for (const { name, shots, chapters, ref } of BOOKS) {
  test(`${name}：${chapters} 章都有落点，每一站都挂经文出处`, () => {
    assert.equal(Object.keys(shots.chapters).length, chapters);
    for (let ch = 1; ch <= chapters; ch++) {
      const shot = shots.chapters[ch];
      assert.ok(shot, `第 ${ch} 章没有数据`);
      assert.match(shot.at.ref, ref, `第 ${ch} 章落点没有经文出处`);
    }
    for (const j of Object.values(shots.journeys)) {
      for (const stop of journeyStops(j)) assert.match(stop.ref, ref, `${j.id} · ${stop.name} 没有经文出处`);
    }
  });

  test(`${name}：有行程的章，镜头落在本章主要事件地（在本章这一段上），同一行程前后两章首尾相接`, () => {
    let prev = null;
    const used = new Set();
    for (let ch = 1; ch <= chapters; ch++) {
      const shot = shots.chapters[ch];
      const plan = buildShotPlan(shots, ch);
      assert.ok(plan, `第 ${ch} 章排不出运镜`);
      if (!shot.journey) { prev = null; continue; }
      used.add(shot.journey.id);
      assert.ok(plan.route, `第 ${ch} 章行程排不出来`);
      const focus = shot.journey.focus ?? shot.journey.to;
      assert.ok(focus >= shot.journey.from && focus <= shot.journey.to, `第 ${ch} 章主要事件地不在本章这一段上`);
      assert.equal(plan.route.focus.name, shot.at.name, `第 ${ch} 章落点和主要事件地那一站对不上`);
      assert.ok(kmBetween(plan.route.focus, shot.at) < 1, `第 ${ch} 章落点坐标和主要事件地那一站对不上`);
      assert.ok(kmBetween(plan.rest, shot.at) < 1, `第 ${ch} 章镜头没停在主要事件地`);
      assert.equal(plan.route.to.name, journeyStops(shots.journeys[shot.journey.id])[shot.journey.to].name, `第 ${ch} 章线没画到章末那一站`);
      assert.ok(plan.route.current.length >= 2, `第 ${ch} 章本章这一段是空的`);
      assert.ok(plan.route.focusT >= 0 && plan.route.focusT <= 1);
      if (prev && prev.id === shot.journey.id) assert.equal(shot.journey.from, prev.to, `第 ${ch} 章起点没接上一章终点`);
      prev = shot.journey;
    }
    for (const id of Object.keys(shots.journeys)) assert.ok(used.has(id), `行程 ${id} 没有哪一章用到`);
  });
}

test('主要事件地：徒 18 镜头停在哥林多，线仍画到安提阿；金色的点在半路停下', () => {
  const plan = buildShotPlan(ACTS_SHOTS, 18);
  assert.equal(plan.route.focus.name, '哥林多');
  assert.equal(plan.route.to.name, '安提阿');
  assert.ok(plan.route.focusT > 0 && plan.route.focusT < 0.2, '哥林多离雅典很近，应在这一段的开头附近');
  assert.equal(plan.route.frame, null, '停在半路：对准哥林多，不把整段框进来');
  assert.ok(kmBetween(plan.rest, { lat: 37.9056, lon: 22.8789 }) < 1);
  const start = buildShotPlan(ACTS_SHOTS, 23);
  assert.equal(start.route.focusT, 0);
  assert.equal(start.route.frame, null);
  const end = buildShotPlan(ACTS_SHOTS, 16).route;
  assert.equal(end.focusT, 1);
  assert.deepEqual(end.frame, end.current, '停在章末那一站：本章这一段整段框进来');
});

test('带节号进入一章：镜头对准那一节所在的那一站，线照样画全；不带节号按默认落点', () => {
  const whole = buildShotPlan(JOHN_SHOTS, 2);
  assert.deepEqual(whole.route.frame, whole.route.current, '约 2 不带节号：整段框进来');
  const cana = buildShotPlan(JOHN_SHOTS, 2, 5);
  assert.equal(cana.route.focus.name, '迦拿');
  assert.ok(kmBetween(cana.rest, { lat: 32.7472, lon: 35.3391 }) < 1);
  assert.equal(buildShotPlan(JOHN_SHOTS, 2, 12).route.focus.name, '迦百农');
  const jer = buildShotPlan(JOHN_SHOTS, 2, 13);
  assert.equal(jer.route.focus.name, '耶路撒冷');
  assert.equal(jer.route.frame, null, '约 2:13 对准耶路撒冷，不是把整段框进来');
  assert.ok(kmBetween(jer.rest, { lat: 31.7781, lon: 35.2354 }) < 1);
  assert.equal(jer.route.to.name, '耶路撒冷');
  assert.equal(jer.route.current.length, whole.route.current.length, '线照样画全');
  assert.equal(buildShotPlan(ACTS_SHOTS, 18, 19).route.focus.name, '以弗所');
  assert.equal(buildShotPlan(ACTS_SHOTS, 18, 5).route.focus.name, '哥林多');
  assert.deepEqual(buildShotPlan(ACTS_SHOTS, 18, 1).rest, buildShotPlan(ACTS_SHOTS, 18).rest);
  assert.deepEqual(buildShotPlan(ACTS_SHOTS, 2, 14).rest, buildShotPlan(ACTS_SHOTS, 2).rest, '不移动的章不受节号影响');
});

test('单章定制：登记了航行分幕的章镜头交回分幕，其余走通用运镜；没数据的书卷不管', () => {
  assert.equal(chapterShotMode('acts', 27), 'voyage');
  assert.equal(chapterShotMode('acts', 28), 'voyage');
  assert.equal(chapterShotMode('acts', 26), 'shot');
  for (const [b, chs] of [['acts', [13, 14, 16, 18, 20, 21]], ['mark', [4, 5, 6, 8]], ['luke', [8]], ['john', [6]], ['matt', [8, 14]]]) {
    for (const ch of chs) assert.equal(chapterShotMode(b, ch), 'voyage', `${b} ${ch} 有一幕在船上，要出船`);
  }
  assert.equal(chapterShotMode('matt', 9), 'shot');
  for (const [b, c] of [['exod', 12], ['exod', 16], ['num', 10], ['num', 20]]) assert.equal(chapterShotMode(b, c), 'voyage', `${b} ${c} 应保留队伍行进`);
  assert.equal(chapterShotMode('exod', 14), 'shot');
  assert.equal(chapterShotMode('john', 2), 'shot');
  assert.equal(chapterShotMode('romans', 1), null);
  assert.equal(buildShotPlan(ACTS_SHOTS, 27).custom.voyage, true);
  assert.equal(buildShotPlan(ACTS_SHOTS, 26).custom, null);
  for (const [bookId, ch] of [['acts', 27], ['acts', 28]]) {
    const plan = buildShotPlan(ACTS_SHOTS, ch);
    assert.ok(plan.route, `${bookId} ${ch} 登记了航行分幕却没有行程`);
  }
});

test('停留拉远：圣地里的章看整个圣地，圣地外的看清该地区', () => {
  assert.deepEqual(buildShotPlan(ACTS_SHOTS, 2).region, HOLY_LAND_BOUNDS);
  assert.deepEqual(buildShotPlan(ACTS_SHOTS, 10).region, HOLY_LAND_BOUNDS);
  const rome = regionBoundsFor([[12.4853, 41.8925]]);
  assert.ok(rome[0][0] < 12.4853 && rome[1][0] > 12.4853 && rome[1][1] - rome[0][1] > 3);
  const j1 = buildShotPlan(ACTS_SHOTS, 13).region;
  assert.ok(j1[0][0] < 31.2 && j1[1][0] > 36.1, '第 13 章要能同时看见安提阿和彼西底');
});

test('换章四档：同地不重飞、邻近稍抬高、跨地区看见两地、换书卷回地球', () => {
  const jer = { lat: 31.7767, lon: 35.2345, zoom: 13.2 };
  const same = planShotMove({ from: jer, to: jer, changedBookOrEra: false, reentry: false });
  assert.equal(same.kind, 'same');
  assert.equal(same.durationMs, 0);
  const near = planShotMove({ from: jer, to: { lat: 32.5008, lon: 34.8906, zoom: 13.2 }, changedBookOrEra: false, reentry: false });
  assert.equal(near.kind, 'near');
  const cross = planShotMove({ from: jer, to: { lat: 41.8925, lon: 12.4853, zoom: 13.2 }, changedBookOrEra: false, reentry: false });
  assert.equal(cross.kind, 'cross');
  assert.ok(cross.peakZoom < near.peakZoom && cross.peakZoom >= 2.6);
  const globe = planShotMove({ from: jer, to: jer, changedBookOrEra: true, reentry: false });
  assert.equal(globe.kind, 'globe');
  for (const m of [near, cross, globe]) assert.ok(m.durationMs >= 3000 && m.durationMs <= 6000, `${m.kind} 单次运镜要在 3–6 秒`);
  const again = planShotMove({ from: jer, to: { lat: 41.8925, lon: 12.4853, zoom: 13.2 }, changedBookOrEra: false, reentry: true });
  assert.ok(again.durationMs < cross.durationMs, '同一章再次进入要缩短');
});

test('路线一段段画：画到一半时末点在线上，画完等于整条线', () => {
  const path = [[0, 0], [2, 0], [2, 2]];
  assert.deepEqual(pathUpTo(path, 0.25), [[0, 0], [1, 0]]);
  assert.deepEqual(pathUpTo(path, 0.75), [[0, 0], [2, 0], [2, 1]]);
  assert.deepEqual(pathUpTo(path, 1), path);
});

test('路线走得慢：本章这一段最短 8 秒、长路线更久但不超过 24 秒；走过的路 1–3 秒带过', () => {
  assert.ok(currentDrawMs(0) >= 8000);
  assert.ok(currentDrawMs(300) > currentDrawMs(30));
  assert.equal(currentDrawMs(5000), 24000);
  assert.ok(walkedDrawMs(10) >= 1200 && walkedDrawMs(5000) === 3000);
  for (const [shots, n] of [[ACTS_SHOTS, 28], [MATT_SHOTS, 28], [MARK_SHOTS, 16], [LUKE_SHOTS, 24], [JOHN_SHOTS, 21]]) {
    for (let ch = 1; ch <= n; ch++) {
      const route = buildShotPlan(shots, ch).route;
      if (!route) continue;
      const ms = currentDrawMs(pathKm(route.current));
      assert.ok(ms >= 8000 && ms <= 24000, `${shots.bookId} ${ch} 画线 ${ms} 毫秒`);
    }
  }
});

test('诗歌、智慧书、书信：每章停在作者或收信人所在地，不画路线，章数齐全，都挂经文出处', () => {
  const CHAPTERS = {
    job: [42, '伯'], ps: [150, '诗'], prov: [31, '箴'], eccl: [12, '传'], song: [8, '歌'], rom: [16, '罗'], '1cor': [16, '林前'], '2cor': [13, '林后'],
    gal: [6, '加'], eph: [6, '弗'], phil: [4, '腓'], col: [4, '西'], '1thess': [5, '帖前'], '2thess': [3, '帖后'], '1tim': [6, '提前'], '2tim': [4, '提后'],
    titus: [3, '多'], phlm: [1, '门'], heb: [13, '来'], jas: [5, '雅'], '1pet': [5, '彼前'], '2pet': [3, '彼后'], '1john': [5, '约一'], '2john': [1, '约二'],
    '3john': [1, '约三'], jude: [1, '犹'],
  };
  assert.deepEqual(Object.keys(STATIONARY_SHOTS).sort(), Object.keys(CHAPTERS).sort());
  for (const [id, [n, abbr]] of Object.entries(CHAPTERS)) {
    const shots = STATIONARY_SHOTS[id];
    assert.equal(shots.bookId, id);
    assert.equal(Object.keys(shots.chapters).length, n, `${id} 章数不对`);
    assert.equal(Object.keys(shots.journeys).length, 0, `${id} 不该有行程`);
    assert.equal(chapterShotMode(id, 1), 'shot');
    for (let ch = 1; ch <= n; ch++) {
      const shot = shots.chapters[ch];
      assert.ok(shot && !shot.journey, `${id} ${ch} 不该画路线`);
      assert.match(shot.at.ref, new RegExp(`^${abbr} \\d+:\\d+`), `${id} ${ch} 落点没有经文出处`);
      const plan = buildShotPlan(shots, ch);
      assert.ok(plan && !plan.route && kmBetween(plan.rest, shot.at) < 1, `${id} ${ch} 镜头没停在落点`);
    }
  }
  // JOSHUA 2026-12-20：罗马书停罗马（收信人所在地）
  assert.equal(STATIONARY_SHOTS.rom.chapters[1].at.name, '罗马');
  assert.equal(STATIONARY_SHOTS.rom.chapters[1].basis, 'recipient');
  assert.equal(STATIONARY_SHOTS.ps.chapters[137].at.name, '巴比伦河边');
});

test('启示录二、三章：七个教会逐城连线，读到哪一封信金点就在哪座城', () => {
  const two = buildShotPlan(PROPHET_SHOTS.rev, 2);
  const three = buildShotPlan(PROPHET_SHOTS.rev, 3);
  assert.deepEqual(two.route.stops.map((x) => x.name), ['以弗所', '士每拿', '别迦摩', '推雅推喇']);
  assert.deepEqual(three.route.stops.map((x) => x.name), ['以弗所', '士每拿', '别迦摩', '推雅推喇', '撒狄', '非拉铁非', '老底嘉']);
  assert.equal(two.route.focus.name, '以弗所');
  assert.equal(three.route.focus.name, '撒狄');
  const j = PROPHET_SHOTS.rev.journeys['rev-seven-churches'];
  const names = journeyStops(j).map((x) => x.name);
  const at = (ch, v) => names[stopForVerse(j, PROPHET_SHOTS.rev.chapters[ch].journey, ch, v)];
  assert.equal(at(2, 1), '以弗所');
  assert.equal(at(2, 9), '士每拿');
  assert.equal(at(2, 13), '别迦摩');
  assert.equal(at(2, 20), '推雅推喇');
  assert.equal(at(3, 2), '撒狄');
  assert.equal(at(3, 8), '非拉铁非');
  assert.equal(at(3, 20), '老底嘉');
  assert.equal(chapterShotCustom('rev', 2).followVerse, true);
});
