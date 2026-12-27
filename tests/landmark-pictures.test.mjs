/**
 * 地图地名图片登记表：不同地点不共用同一张图（已登记的同地 / 待画除外），登记的图文件都在。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadSrc } from './_load.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { LANDMARK_PICTURES, LANDMARK_PICTURES_SHARED } = await loadSrc('src/data/landmarkPictures.ts');

test('地名图片：共用同一张图的地点都登记在 LANDMARK_PICTURES_SHARED，且登记与实际一致', () => {
  const users = {};
  for (const [id, pic] of Object.entries(LANDMARK_PICTURES)) (users[pic] ??= []).push(id);
  const shared = Object.fromEntries(Object.entries(users).filter(([, ids]) => ids.length > 1).map(([pic, ids]) => [pic, ids.sort()]));
  const listed = Object.fromEntries(Object.entries(LANDMARK_PICTURES_SHARED).map(([pic, ids]) => [pic, [...ids].sort()]));
  assert.deepEqual(shared, listed);
});

test('地名图片：登记的小图文件都存在', () => {
  const missing = [...new Set(Object.values(LANDMARK_PICTURES))].filter((pic) => !existsSync(join(ROOT, 'public/sprites/map', `${pic}.webp`)));
  assert.deepEqual(missing, []);
});
