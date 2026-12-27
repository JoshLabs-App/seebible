/**
 * 事项 45（D-578）：118 章路线图每一章都要有整条背景——命名路线、本章所在行程的全程、或 backdrops.ts 里补的整条路。
 * 不是这三种之一，AskBible 读经页的路线图就只剩本章那几段。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';
import { buildPlan } from '../scripts/route-shots/plan.mjs';

// 整件事就是本章这一趟（没有更长的行程可画）：背景和本章那几段是同一条线，不用另补。新增的章不许悄悄加进来，加之前要先想有没有更长的背景可画
const SELF_CONTAINED = new Set([
  'josh.22', 'judg.4', 'judg.16', 'judg.18', 'judg.21', 'ruth.1', '1sam.1', '2sam.14', '1kgs.2', '1kgs.5', '1kgs.7', '1kgs.15', '2kgs.2', '2kgs.3',
  '2kgs.5', '2kgs.6', '2kgs.14', '2kgs.16', '1chr.14', '1chr.18', '2chr.1', '2chr.22', '2chr.25', '2chr.35', 'jer.43',
]);

test('有行程的章都有整条背景路线（命名路线、行程全程或补的背景）', async () => {
  const [{ chapterBackdrop }, { loadChapterShots }, { buildShotPlan }] = await Promise.all([
    loadSrc('src/data/chapterShots/backdrops.ts'),
    loadSrc('src/data/chapterShots/index.ts'),
    loadSrc('src/data/chapterShots/shotPlanner.ts'),
  ]);
  const plan = await buildPlan();
  const missing = [];
  for (const c of plan) {
    if (c.namedRoutes.length > 0 || chapterBackdrop(c.book, c.chapter)) continue;
    const shots = await loadChapterShots(c.book).catch(() => null);
    const route = shots ? buildShotPlan(shots, c.chapter)?.route : null;
    if (!route || route.whole.length <= route.current.length) missing.push(c.key);
  }
  assert.deepEqual(missing.filter((k) => !SELF_CONTAINED.has(k)), []);
  assert.deepEqual([...SELF_CONTAINED].filter((k) => !missing.includes(k)), [], '这些章现在有背景了，从 SELF_CONTAINED 里删掉');
});

test('补的背景路线与走陆路的行程一样不压在水面上', async () => {
  const { chapterBackdrop } = await loadSrc('src/data/chapterShots/backdrops.ts');
  for (const k of ['2kgs.18', '2kgs.19', 'isa.36', '2sam.24', '1chr.21', '2kgs.23']) {
    const [b, c] = k.split('.');
    const path = chapterBackdrop(b, Number(c));
    assert.ok(path && path.length > 5, k);
    for (const [lon, lat] of path) assert.ok(lon > 30 && lon < 45 && lat > 29 && lat < 38, `${k} 点位越界 ${lon},${lat}`);
  }
});
