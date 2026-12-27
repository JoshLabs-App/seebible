/**
 * 博物馆「十二使徒」专辑：入口数据与地图机位换算（纯数据）。
 *
 * 十二人照《使徒行传》1:13 的顺序，加略人犹大留一页（只有新约记载，没有传道区域），
 * 马提亚补上犹大的职分（徒 1:26）列在最后，所以有传道区域的使徒仍是十二位。
 * 界面：features/seamless/ApostlesAlbum.tsx；地图图层：engine/seamless/apostleMissionLayer.ts。
 */

import { APOSTLES_PART1 } from './apostlesPart1';
import { APOSTLES_PART2 } from './apostlesPart2';
import type { ApostleProfile } from './types';

export * from './types';

export const APOSTLES_ALBUM = {
  titleZh: '十二使徒',
  subtitleZh: '他们后来去了哪里',
  introZh:
    '新约只记下少数几位使徒后来的去向，比如雅各在耶路撒冷殉道、彼得和约翰在犹太与撒玛利亚传道。其余大多出自二世纪以后的教会传统，各地教会说法不一，有的彼此矛盾。每一页都把「新约记载」「早期传统」「后期传说」分开标出，并写明出处。',
  mapNoteZh: '地图上的传道区域是按古地名画出的大概范围，不是确切疆界；实线是新约记载，虚线是传统。',
} as const;

export const TWELVE_APOSTLES: readonly ApostleProfile[] = [...APOSTLES_PART1, ...APOSTLES_PART2];

export function findApostle(id: string | null | undefined): ApostleProfile | undefined {
  return id ? TWELVE_APOSTLES.find((a) => a.id === id) : undefined;
}

/** 某位使徒所有传道区域与地点的经纬度外包框 [[west, south], [east, north]] */
export function apostleBounds(apostle: ApostleProfile): [[number, number], [number, number]] {
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  const add = (lat: number, lon: number) => {
    w = Math.min(w, lon);
    e = Math.max(e, lon);
    s = Math.min(s, lat);
    n = Math.max(n, lat);
  };
  for (const r of apostle.regions) for (const [lat, lon] of r.ring) add(lat, lon);
  for (const p of apostle.sites) add(p.lat, p.lon);
  return [[w, s], [e, n]];
}

/**
 * 地图机位：外包框中心 + 能装下整个框的缩放级（按手机竖屏约 300px 可视宽估算），俯视、正北。
 * 只有一个地点时（如加略人犹大的血田）拉近到城市级。
 */
export function apostleCamera(apostle: ApostleProfile): { lat: number; lon: number; zoom: number } {
  const [[w, s], [e, n]] = apostleBounds(apostle);
  const lat = (s + n) / 2;
  const lon = (w + e) / 2;
  const spanLon = Math.max(0.01, e - w);
  const spanLat = Math.max(0.01, n - s) / Math.max(0.3, Math.cos((lat * Math.PI) / 180));
  const span = Math.max(spanLon, spanLat * 1.4);
  const zoom = Math.log2(200 / span);
  return { lat, lon, zoom: Math.max(1.6, Math.min(apostle.regions.length ? 7.2 : 13, zoom)) };
}
