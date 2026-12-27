/**
 * 行程包的书卷写法要和应用内书卷表对得上（D-551）：
 * 出埃及记在应用内是 exod、行程包里是 exo，原先直接拿应用内写法去查，出埃及记的行程动画一直不出现。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadSrc } from './_load.mjs';

const { makeJourneyKey } = await loadSrc('src/data/journeys/loadJourneys.ts');
const { BIBLE_BOOKS_66 } = await loadSrc('src/data/bibleBooks66.ts');
const pack = JSON.parse(readFileSync(new URL('../public/data/packs/journey-transitions.json', import.meta.url), 'utf8'));

test('行程包里每一条都能用应用内的书卷写法查到', () => {
  const lost = pack.entries.filter((e) => !BIBLE_BOOKS_66.some((b) => makeJourneyKey(b.id, e.chapter, e.beatIndex) === makeJourneyKey(e.bookId, e.chapter, e.beatIndex)));
  assert.deepEqual(lost.map((e) => e.id), []);
});

test('出埃及记：应用内写法 exod 查得到行程包里的 exo', () => {
  assert.equal(makeJourneyKey('exod', 12, 2), makeJourneyKey('exo', 12, 2));
  assert.ok(pack.entries.some((e) => e.bookId === 'exo'), '行程包里应有出埃及记的行程');
});

test('迦南到埃及的行程走北西奈内陆，不压在沿海潟湖和海面上（D-551）', () => {
  // 巴达维尔潟湖到培琉喜阿姆海湾一带：东经 32.4–33.6、北纬 30.97 以北在底图上是水面
  const wet = pack.entries.filter((e) => (e.waypoints ?? []).some(([lon, lat]) => lon > 32.4 && lon < 33.6 && lat > 30.97 && lat < 31.4));
  assert.deepEqual(wet.map((e) => e.id), []);
});

test('王下 3 三王绕以东旷野：不离开约旦河谷两侧去埃及（D-551）', () => {
  const leg = pack.entries.find((e) => e.id === '2kgs_3_00');
  assert.ok(leg.waypoints.every(([lon]) => lon > 34.9), '王下 3 的行程不应往西越过东经 34.9');
});
