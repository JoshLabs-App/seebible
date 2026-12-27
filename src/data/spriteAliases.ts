/**
 * 精灵图去重（单一来源）：下列 genesis/ 文件与根目录同名文件字节完全相同。
 * 统一指向根目录版本——根目录在原生 Core Pack 内（本地 0ms），浏览器也只下载一份。
 * genesis/ 下这 9 个重复文件已于 2026-12-05 删除（D-323），本表保证旧文件名仍解析到根目录。
 */
const GENESIS_DUPES = new Set([
  'sacred_oak.webp',
  'mudbrick_homestead.webp',
  'covenant_pillar.webp',
  'nomad_tent_black.webp',
  'stone_altar.webp',
  'walled_city.webp',
  'bedouin_tent.webp',
  'city_gatehouse.webp',
  'shepherd_tent_side.webp',
]);

export function genesisSpriteUrl(filename: string): string {
  return GENESIS_DUPES.has(filename) ? `/sprites/${filename}` : `/sprites/genesis/${filename}`;
}
