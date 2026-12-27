import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSrc } from './_load.mjs';

// 北西奈到加沙一带的海岸（东经、北纬）：潟湖南缘接地中海岸。迦南到埃及的陆路要离它至少 6 公里（D-554）
const COAST = [[32.3, 31.27], [32.45, 31.06], [32.8, 31.06], [33.2, 31.05], [33.5, 31.08], [33.8, 31.12], [34.22, 31.3], [34.45, 31.52], [34.55, 31.67], [34.64, 31.8]];
const kx = Math.cos((31 * Math.PI) / 180) * 111;
const ky = 111;
function km(p, a, b) {
  const [px, py, ax, ay, bx, by] = [p[0] * kx, p[1] * ky, a[0] * kx, a[1] * ky, b[0] * kx, b[1] * ky];
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
}
const coastKm = (p) => Math.min(...COAST.slice(1).map((b, i) => km(p, COAST[i], b)));
function worst(pts, east = 34.7) {
  let min = Infinity;
  for (let i = 1; i < pts.length; i++) {
    for (let k = 0; k < 20; k++) {
      const p = [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * k) / 20, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * k) / 20];
      if (p[0] > 32.3 && p[0] < east && p[1] < 31.9) min = Math.min(min, coastKm(p));
    }
  }
  return min;
}

test('迦南到埃及的命名路线离北西奈海岸至少 6 公里', async () => {
  const { ALL_BIBLE_ROUTES } = await loadSrc('src/data/bibleAllRoutesData.ts');
  for (const id of ['route_abraham_egypt', 'route_joseph_egypt', 'route_jesus_nativity_egypt']) {
    const r = ALL_BIBLE_ROUTES.find((x) => x.id === id);
    assert.ok(worst(r.wayPoints.map(([la, lo]) => [lo, la])) >= 6, `${id} 贴海岸`);
  }
});

test('行程包里入埃及、回迦南的行程离海岸至少 6 公里', () => {
  const pack = JSON.parse(readFileSync(new URL('../public/data/packs/journey-transitions.json', import.meta.url), 'utf8'));
  for (const e of pack.entries.filter((x) => Array.isArray(x.waypoints) && x.waypoints.length > 1)) {
    assert.ok(worst(e.waypoints, 34.3) >= 6, `${e.id} 贴海岸`);
  }
});

test('太 2 按章运镜的入埃及折点离海岸至少 6 公里', async () => {
  const { MATT_SHOTS } = await loadSrc('src/data/chapterShots/gospels.ts');
  const pts = MATT_SHOTS.journeys.infancy.points.filter((p) => p.lat != null).map((p) => [p.lon, p.lat]);
  assert.ok(worst(pts) >= 6);
});
