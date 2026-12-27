import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTerrainAmbient, isCityLabel } from '../scripts/sound-script/terrain-ambient.mjs';

const run = (book, ch, beat, amb, pinned = []) => {
  const text = `${beat.title || ''} ${beat.event || ''} ${beat.placeLabel || ''}`;
  applyTerrainAmbient(book, ch, beat, text, amb, new Set(pinned));
  return amb;
};

test('城里垫古城石门风声，旷野和路上垫旷野风', () => {
  assert.equal(isCityLabel('耶路撒冷圣殿'), true);
  assert.equal(isCityLabel('往耶路撒冷途中'), false);
  assert.equal(isCityLabel('犹大旷野'), false);
  assert.deepEqual(run('acts', 15, { placeLabel: '耶路撒冷', event: '使徒和长老聚会商议' }, { desert_wind: 0.14 }), { ancient_city_gate: 0.15 });
  assert.deepEqual(run('matt', 4, { placeLabel: '犹大旷野', event: '耶稣受试探' }, { desert_wind: 0.14 }), { desert_wind: 0.14 });
});

test('约 10 好牧人是在耶路撒冷讲的比喻：不放牧场声', () => {
  assert.deepEqual(run('john', 10, { placeLabel: '耶路撒冷', event: '好牧人为羊群舍命' }, { pasture_flock_loop: 0.17 }), { ancient_city_gate: 0.15 });
});

test('只是提到洪水不放雨声，挪亚洪水照放', () => {
  assert.deepEqual(run('nah', 1, { placeLabel: '犹大（论尼尼微）', event: '以涨溢的洪水淹没' }, { rain_deluge: 0.22 }), { ancient_city_gate: 0.15 });
  assert.deepEqual(run('gen', 7, { placeLabel: '洪水以前', event: '洪水泛滥在地上' }, { rain_deluge: 0.22 }), { rain_deluge: 0.22 });
});

test('书信里的关键词是比喻；写着监牢的留石室回声', () => {
  assert.deepEqual(run('jas', 4, { placeLabel: '耶路撒冷（拟）', event: '往某城去作买卖得利' }, { bazaar_workshops: 0.18 }), { ancient_city_gate: 0.15 });
  assert.deepEqual(run('phil', 1, { placeLabel: '罗马监中', event: '我受的捆锁' }, { cave_tomb_echo: 0.19 }), { cave_tomb_echo: 0.19 });
});

test('逐卷逐章专门规则定的声不动', () => {
  assert.deepEqual(run('john', 10, { placeLabel: '耶路撒冷', event: '好牧人' }, { pasture_flock_loop: 0.17 }, ['pasture_flock_loop']), { pasture_flock_loop: 0.17 });
});
