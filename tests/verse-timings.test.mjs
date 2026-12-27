/**
 * 逐节朗读时间轴纯函数单测。
 * 覆盖：估算的边界/单调/总时长、二分查找 verseAtTime 的首尾与间隙行为。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const { estimateVerseTimings, verseAtTime } = await loadSrc('src/utils/verseTimings.ts');

const verses = [
  { verse: 1, text: '太初有道' },
  { verse: 2, text: '这道太初与神同在，万物是藉着他造的' },
  { verse: 3, text: '凡被造的，没有一样不是藉着他造的' },
];

test('estimateVerseTimings：空经文/非法时长返回 null', () => {
  assert.equal(estimateVerseTimings([], 100), null);
  assert.equal(estimateVerseTimings(verses, 0), null);
  assert.equal(estimateVerseTimings(verses, -5), null);
  assert.equal(estimateVerseTimings(verses, NaN), null);
});

test('estimateVerseTimings：节号守恒、连续无缝、末节止于总时长', () => {
  const out = estimateVerseTimings(verses, 120);
  assert.equal(out.length, verses.length);
  assert.deepEqual(out.map((r) => r.verse), [1, 2, 3]);
  const lead = Math.min(5, 120 * 0.04);
  assert.ok(Math.abs(out[0].start - lead) < 1e-9);
  for (let i = 1; i < out.length; i++) {
    assert.ok(Math.abs(out[i].start - out[i - 1].end) < 1e-9, '相邻节首尾相接');
    assert.ok(out[i].end > out[i].start, '每节时长为正');
  }
  assert.ok(Math.abs(out.at(-1).end - 120) < 1e-9, '末节止于总时长');
});

test('estimateVerseTimings：字数多的节分到更长时间', () => {
  const out = estimateVerseTimings(verses, 100);
  const span = (r) => r.end - r.start;
  assert.ok(span(out[1]) > span(out[0]));
  assert.ok(span(out[1]) >= span(out[2]));
});

test('verseAtTime：空表 / 早于开头返回 null', () => {
  assert.equal(verseAtTime([], 10), null);
  const t = [{ verse: 1, start: 5, end: 10 }, { verse: 2, start: 10, end: 20 }];
  assert.equal(verseAtTime(t, 4.9), null);
});

test('verseAtTime：精确命中每节起点返回对应节号', () => {
  const t = [
    { verse: 1, start: 0, end: 10 },
    { verse: 2, start: 10, end: 20 },
    { verse: 3, start: 20, end: 30 },
  ];
  assert.equal(verseAtTime(t, 0), 1);
  assert.equal(verseAtTime(t, 10), 2);
  assert.equal(verseAtTime(t, 20), 3);
  assert.equal(verseAtTime(t, 29.9), 3);
});

test('verseAtTime：二分查找在长表上不越界、单调', () => {
  const t = Array.from({ length: 1000 }, (_, i) => ({ verse: i + 1, start: i * 2, end: i * 2 + 2 }));
  for (const sec of [0, 1, 500, 1001, 1998, 1999]) {
    const got = verseAtTime(t, sec);
    assert.ok(got !== null && got >= 1 && got <= 1000);
  }
  assert.equal(verseAtTime(t, 1998), 1000);
  assert.equal(verseAtTime(t, 0), 1);
});
