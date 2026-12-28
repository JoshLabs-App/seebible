/**
 * 3D 地图点建筑 / 地标，弹出对应博物馆展品（D-382）：地图到博物馆的反向入口。
 *
 * 每件展品在真实比例耶路撒冷里有一块地面范围（中心经纬度 + 东西 / 南北半宽，米）。
 * 点地图时取点中的地面坐标，落在哪块范围里就弹哪件展品；几块重叠时取面积最小的（祭坛优先于殿院、安东尼亚堡优先于圣殿山）。
 * 展品按当前读经章节的时代过滤（所罗门殿 / 所罗巴伯殿 / 希律殿不会同时出现）；圣殿未建的章节不弹圣殿类展品。
 * 坐标取自 src/data/jerusalem/realCityPlan*.ts 的同名建筑，范围比建筑略大，手指点得中。
 * 城墙与城门是线和点，不是矩形：希律时代按墙线两侧 WALL_HIT_M 米、城门点 GATE_HIT_M 米内算点中，优先于上面的矩形范围。
 * 墙线和城门坐标取自 realCityPlanSecondTemple.ts 的 her-outer / her-first-north 与 gates（门禁核对二者一致）。
 * 其余 9 座展馆没有真实比例城，按 museumSiteCameras.ts 的展品机位就近匹配：点击处离机位中心不超过约 70 屏幕像素才算点中。
 */

import { listCardDetailCameras } from './museumSiteCameras';
import { eraForChapter, templeStateForChapter } from '../jerusalem/realCityEra';
import type { RealJerusalemEra } from '../jerusalem/realCityTypes';

export interface MuseumMapPick {
  cityId: string;
  cardId: string;
}

interface PickZone {
  cardId: string;
  lon: number;
  lat: number;
  /** 东西半宽、南北半宽（米） */
  halfEw: number;
  halfNs: number;
  eras: readonly RealJerusalemEra[];
  /** 圣殿类：圣殿未建的章节不弹 */
  needsTemple?: boolean;
}

const FIRST: readonly RealJerusalemEra[] = ['solomon', 'hezekiah'];
const ALL: readonly RealJerusalemEra[] = ['solomon', 'hezekiah', 'nehemiah', 'herod'];

const JERUSALEM_ZONES: readonly PickZone[] = [
  // 圣殿与殿院（坐标同 realCityPlanFirstTemple / SecondTemple 的 temple / platform）
  { cardId: 'solomon_temple_complex', lon: 35.2357, lat: 31.778, halfEw: 110, halfNs: 130, eras: FIRST, needsTemple: true },
  { cardId: 'solomon_bronze_altar_and_sea', lon: 35.23595, lat: 31.77801, halfEw: 16, halfNs: 16, eras: FIRST, needsTemple: true },
  { cardId: 'zerubbabel_return_temple', lon: 35.2357, lat: 31.778, halfEw: 110, halfNs: 130, eras: ['nehemiah'], needsTemple: true },
  { cardId: 'second_temple_unhewn_stone_altar', lon: 35.23595, lat: 31.77801, halfEw: 16, halfNs: 16, eras: ['nehemiah'], needsTemple: true },
  { cardId: 'herod_temple_platform_and_stoa', lon: 35.23576, lat: 31.77818, halfEw: 165, halfNs: 250, eras: ['herod'], needsTemple: true },
  { cardId: 'second_temple_unhewn_stone_altar', lon: 35.236052, lat: 31.77801, halfEw: 14, halfNs: 14, eras: ['herod'], needsTemple: true },
  // 城中其他展品
  { cardId: 'antonia_fortress', lon: 35.2344, lat: 31.7807, halfEw: 70, halfNs: 60, eras: ['herod'] },
  { cardId: 'pool_of_bethesda', lon: 35.236, lat: 31.7814, halfEw: 45, halfNs: 60, eras: ['herod'] },
  { cardId: 'pool_of_siloam', lon: 35.23545, lat: 31.76995, halfEw: 45, halfNs: 50, eras: ALL },
  { cardId: 'golgotha_outside_wall', lon: 35.2296, lat: 31.77845, halfEw: 40, halfNs: 40, eras: ['herod'] },
  { cardId: 'gihon_spring_and_hezekiah_tunnel', lon: 35.236383, lat: 31.772919, halfEw: 28, halfNs: 28, eras: ALL },
  { cardId: 'iron_age_four_room_house', lon: 35.2354, lat: 31.7732, halfEw: 30, halfNs: 30, eras: ['solomon', 'hezekiah', 'nehemiah'] },
  { cardId: 'city_of_david_ridge', lon: 35.2355, lat: 31.7738, halfEw: 95, halfNs: 230, eras: ALL },
  { cardId: 'kidron_wadi_and_olives', lon: 35.2392, lat: 31.777, halfEw: 75, halfNs: 420, eras: ALL },
];

const WALLS_CARD = 'second_temple_walls_and_gates';
/** 点城墙线的容差（米）与点城门的容差（米） */
const WALL_HIT_M = 12;
const GATE_HIT_M = 20;

/** 希律时代城墙线（经度、纬度），同 HEROD.outerWall 与第一城墙北段 */
export const HEROD_WALL_LINES: readonly (readonly (readonly [number, number])[])[] = [
  [
    [35.2279, 31.7762], [35.2292, 31.7766], [35.2301, 31.7776], [35.2304, 31.7787], [35.2309, 31.7798],
    [35.2317, 31.7806], [35.2328, 31.781], [35.2335, 31.7809], [35.23515, 31.78095], [35.2352, 31.78033],
    [35.23724, 31.7804], [35.23741, 31.77616], [35.2372, 31.7756], [35.2368, 31.7745], [35.23645, 31.7734],
    [35.23615, 31.772], [35.2359, 31.7706], [35.23565, 31.7693], [35.2348, 31.76895], [35.2338, 31.76935],
    [35.2325, 31.76985], [35.2311, 31.77035], [35.2298, 31.77095], [35.2288, 31.77195], [35.228, 31.7733],
    [35.2277, 31.7747], [35.2279, 31.7762],
  ],
  [[35.2279, 31.7762], [35.2292, 31.7766], [35.231, 31.7769], [35.2325, 31.7772], [35.23433, 31.77705]],
];

/** 希律时代城门点（经度、纬度），同 HEROD.gates */
export const HEROD_GATE_POINTS: readonly (readonly [number, number])[] = [
  [35.2292, 31.7766], [35.2317, 31.7806], [35.2362, 31.78038], [35.23731, 31.7787], [35.2355, 31.77599],
  [35.2363, 31.77606], [35.23441, 31.7765], [35.2343, 31.7774], [35.2293, 31.7713], [35.235, 31.769],
];

/** 耶路撒冷只在城内近景（真实比例城出现的缩放）才接点击 */
const JERUSALEM_PICK_MIN_ZOOM = 15;
/** 其余展馆的展品机位多在 zoom 13.4–14.1，略远一点也接 */
export const MUSEUM_PICK_MIN_ZOOM = 12.8;
/** 就近匹配的屏幕半径（像素） */
const NEAREST_PICK_PX = 70;
/** 耶路撒冷城的范围（米）：落在这里只走上面的地面范围，不走就近匹配 */
const JERUSALEM_CENTER = { lat: 31.7768, lon: 35.2352, radiusM: 2500 };

const M_PER_DEG_LAT = 110_950;

export function pickMuseumCardAt(
  lat: number,
  lon: number,
  zoom: number,
  reading: { bookId: string; chapter: number } | null,
): MuseumMapPick | null {
  if (zoom < MUSEUM_PICK_MIN_ZOOM) return null;
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  const distM = (aLat: number, aLon: number) => Math.hypot((lon - aLon) * mPerDegLon, (lat - aLat) * M_PER_DEG_LAT);
  if (distM(JERUSALEM_CENTER.lat, JERUSALEM_CENTER.lon) < JERUSALEM_CENTER.radiusM) {
    return zoom < JERUSALEM_PICK_MIN_ZOOM ? null : pickJerusalem(lat, lon, mPerDegLon, reading);
  }
  // MapLibre 512 像素瓦片：每像素多少米
  const mPerPx = (40_075_016 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
  const maxM = NEAREST_PICK_PX * mPerPx;
  let best: MuseumMapPick | null = null;
  let bestD = Infinity;
  for (const { cityId, cardId, cam } of listCardDetailCameras()) {
    if (cityId === 'jerusalem') continue;
    const d = distM(cam.lat, cam.lon);
    if (d <= maxM && d < bestD) {
      bestD = d;
      best = { cityId, cardId };
    }
  }
  return best;
}

function pickJerusalem(
  lat: number,
  lon: number,
  mPerDegLon: number,
  reading: { bookId: string; chapter: number } | null,
): MuseumMapPick | null {
  const era = reading ? eraForChapter(reading.bookId, reading.chapter) : 'herod';
  const temple = reading ? templeStateForChapter(reading.bookId, reading.chapter) : 'standing';
  if (era === 'herod' && hitsWallOrGate(lat, lon, mPerDegLon)) return { cityId: 'jerusalem', cardId: WALLS_CARD };
  let best: PickZone | null = null;
  for (const z of JERUSALEM_ZONES) {
    if (!z.eras.includes(era)) continue;
    if (z.needsTemple && temple === 'none') continue;
    const dx = Math.abs(lon - z.lon) * mPerDegLon;
    const dy = Math.abs(lat - z.lat) * M_PER_DEG_LAT;
    if (dx > z.halfEw || dy > z.halfNs) continue;
    if (!best || z.halfEw * z.halfNs < best.halfEw * best.halfNs) best = z;
  }
  return best ? { cityId: 'jerusalem', cardId: best.cardId } : null;
}

function hitsWallOrGate(lat: number, lon: number, mPerDegLon: number): boolean {
  const px = lon * mPerDegLon;
  const py = lat * M_PER_DEG_LAT;
  for (const [gLon, gLat] of HEROD_GATE_POINTS) {
    if (Math.hypot(px - gLon * mPerDegLon, py - gLat * M_PER_DEG_LAT) <= GATE_HIT_M) return true;
  }
  for (const line of HEROD_WALL_LINES) {
    for (let i = 0; i + 1 < line.length; i++) {
      const ax = line[i][0] * mPerDegLon;
      const ay = line[i][1] * M_PER_DEG_LAT;
      const dx = line[i + 1][0] * mPerDegLon - ax;
      const dy = line[i + 1][1] * M_PER_DEG_LAT - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      if (Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= WALL_HIT_M) return true;
    }
  }
  return false;
}

/** 门禁用：耶路撒冷地面范围引用到的展品 id */
export function jerusalemPickCardIds(): string[] {
  return [...new Set([...JERUSALEM_ZONES.map((z) => z.cardId), WALLS_CARD])];
}
