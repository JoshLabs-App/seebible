/**
 * 嵌入路线图的整条背景路线（事项 45，D-578）：本章没有命名路线时，AskBible 读经页的路线图在本章几段之下
 * 再画一条淡色的整条路，看得出本章是这件事的哪一段。
 * 本章在一条按章运镜行程里的，背景就是那条行程的全程（shotPlanner 的 plan.whole，不用在这里写）；
 * 只有按章运镜没有行程、或经文里这件事比行程长的，才在这里补整条路。折点是通行推定，依据登记在 docs/CHAPTER-SHOTS.md。
 */
import { ridge, toEgypt, reversed } from './corridors';
import type { ShotVia } from './types';

type LonLat = [number, number];
const ll = (pts: readonly (readonly [number, number])[]): LonLat[] => pts.map(([lat, lon]) => [lon, lat]);
const viaLl = (vias: readonly ShotVia[]): LonLat[] => vias.map((p) => [p.lon, p.lat]);

/** 山脊大道上两处之间的折点（经纬度顺序反过来，给嵌入图用） */
const ridgeLl = (a: Parameters<typeof ridge>[0], b: Parameters<typeof ridge>[1]): LonLat[] => viaLl(ridge(a, b));

/** 亚述大军 701 年南下：尼尼微、哈兰、亚勒坡，沿腓尼基海岸（贴岸内侧）南下，到非利士地的拉吉，再上耶路撒冷 */
const SENNACHERIB: LonLat[] = ll([
  [36.359, 43.153], [36.32, 41.87], [37.07, 41.22], [36.867, 39.027], [36.85, 38.0], [36.2, 37.15], [35.64, 36.68], [35.1, 36.75], [34.455, 36.565],
  [34.4, 35.88], [33.56, 35.4], [33.27, 35.22], [32.92, 35.12], [32.5, 34.95], [32.05, 34.8], [31.8, 34.68], [31.565, 34.849],
  [31.64, 34.92], [31.7, 34.99], [31.74, 35.08], [31.778, 35.235],
]);

/** 大卫数点民数：从亚嫩河边的亚罗珥起，过约旦河东到但，转西顿、推罗，沿山地下到别是巴，九个多月后回耶路撒冷（撒下 24:5–8） */
const CENSUS: LonLat[] = [
  ...ll([[31.46, 35.79], [31.93, 35.77], [32.5, 35.9], [32.9, 35.85], [33.249, 35.652], [33.56, 35.4], [33.27, 35.22], [32.9, 35.12], [32.6, 35.2], [32.2137, 35.2818]]),
  ...ridgeLl('shechem', 'hebron'), ...ll([[31.53, 35.1], [31.245, 34.84]]),
  ...ll([[31.53, 35.1]]), ...ridgeLl('hebron', 'jerusalem'), ...ll([[31.778, 35.235]]),
];

/** 尼哥王从埃及北上到米吉多、利比拉：埃及、北西奈内陆、别是巴，沿非利士平原内侧上米吉多，再往幼发拉底去（王下 23:29–35） */
const NECHO: LonLat[] = [
  ...ll([[30.82, 31.82]]), ...reversed(viaLl(toEgypt('goshen'))), ...ll([[31.245, 34.84], [31.52, 34.6], [31.8, 34.75], [32.1, 34.95], [32.45, 35.05], [32.585, 35.184]]),
  ...ll([[32.72, 35.4], [33.0, 35.55], [33.35, 35.6], [33.8, 35.85], [34.0, 36.21], [34.3, 36.4], [34.455, 36.565]]),
];

const BACKDROPS: Record<string, LonLat[]> = {
  '2kgs.18': SENNACHERIB,
  '2kgs.19': SENNACHERIB,
  'isa.36': SENNACHERIB,
  '2sam.24': CENSUS,
  '1chr.21': CENSUS,
  '2kgs.23': NECHO,
};

/** 这一章的整条背景路线（[经度, 纬度]）；没有登记的返回 null，由行程全程顶上 */
export const chapterBackdrop = (bookId: string, chapter: number): LonLat[] | null => BACKDROPS[`${bookId}.${chapter}`] ?? null;
