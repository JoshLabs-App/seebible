/**
 * 地图页切书/切章/搜索选定后不被外壳旧书章拉回（回归）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const { decideShellSync } = await loadSrc('src/features/seamless/shellSyncDecision.ts');

test('外壳首次报书章：拉过去一次', () => {
  const d = decideShellSync('', { active: true, bookId: 'GEN', chapter: 1 });
  assert.deepEqual(d, { nextKey: 'GEN|1', apply: true });
});

test('地图自己切到别的书后外壳还报旧书章：不再拉回', () => {
  const d = decideShellSync('GEN|1', { active: true, bookId: 'GEN', chapter: 1 });
  assert.equal(d.apply, false);
});

test('外壳换章：照常跟随', () => {
  assert.equal(decideShellSync('GEN|1', { active: true, bookId: 'EXO', chapter: 3 }).apply, true);
});

test('外壳关闭后重置，再次激活同一书章会重新对齐', () => {
  const off = decideShellSync('GEN|1', { active: false, bookId: 'GEN', chapter: 1 });
  assert.deepEqual(off, { nextKey: '', apply: false });
  assert.equal(decideShellSync(off.nextKey, { active: true, bookId: 'GEN', chapter: 1 }).apply, true);
});
