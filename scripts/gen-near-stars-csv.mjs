#!/usr/bin/env node
/**
 * 把内置的近邻恒星星表（src/data/cosmicJourney/nearStarCatalog.ts，取自 HYG v4.1）导出成可下载的 CSV：
 * public/data/packs/cosmos/near-stars-hyg41.csv。来源页（「图片与数据来源」）写明「我们改过的星表文件同样按
 * CC BY-SA 4.0 提供」，并给出这个文件的线上地址。星表改了就重新跑一次；tests/cosmos-sources.test.mjs 会核对两者一致。
 * 用法：node scripts/gen-near-stars-csv.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CSV_PATH = join(ROOT, 'public/data/packs/cosmos/near-stars-hyg41.csv');

async function loadCatalog() {
  const r = await esbuild.build({
    entryPoints: [join(ROOT, 'src/data/cosmicJourney/nearStarCatalog.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
}

const HEADER = [
  '# Nearby stars used by Living Bible World (SeeBible), derived from the HYG star database v4.1 (https://codeberg.org/astronexus/hyg).',
  '# HYG Database: David Nash (astronexus); compiled from the Hipparcos, Yale Bright Star and Gliese catalogs.',
  '# Modified by us: 271 stars (within 20 light-years, plus stars brighter than magnitude 3.0; companions at the same position keep the brightest),',
  '# converted to galactic coordinates and quantized (16-bit angles, log distance, 0.1 mag absolute magnitude, 0.01 colour index).',
  '# This modified file is licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), the same licence as HYG v4.1.',
  '# Columns: index (nearest first), galactic longitude (deg), galactic latitude (deg), distance (light-years), absolute magnitude, colour index B-V, tag.',
  'index,gal_lon_deg,gal_lat_deg,distance_ly,abs_mag,color_index_bv,tag',
];

export async function buildNearStarsCsv() {
  const m = await loadCatalog();
  const stars = m.decodeNearStars();
  const tagOf = new Map(Object.entries(m.NAMED_STAR_INDEX).map(([k, v]) => [v, k]));
  const rows = stars.map((s, i) =>
    [i, s.l.toFixed(3), s.b.toFixed(3), s.ly < 100 ? s.ly.toFixed(3) : s.ly.toFixed(1), s.absMag.toFixed(1), s.colorIndex.toFixed(2), tagOf.get(i) ?? ''].join(','),
  );
  return `${[...HEADER, ...rows].join('\n')}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const csv = await buildNearStarsCsv();
  writeFileSync(CSV_PATH, csv);
  console.log(`写入 ${CSV_PATH}（${csv.length} 字节）`);
}
