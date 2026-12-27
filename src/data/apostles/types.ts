/**
 * 博物馆「十二使徒」专辑的数据类型与几何小工具（纯数据，不引用 engine / 界面层）。
 *
 * 史料分三级，界面与地图都按这三级分色、分线型：
 * - nt：新约明文记载（直读）
 * - early：早期教父与二至五世纪著作的传统（如优西比乌《教会史》、爱任纽、《多马行传》）
 * - late：六世纪以后才出现、或各地教会各说各话的传说
 * 传道区域一律是按古地名画的大概范围，不是确切疆界。坐标 WGS84 [lat, lon]（纬度在前）。
 */

export type ApostleClaimKind = 'nt' | 'early' | 'late';

export interface ApostleClaim {
  kind: ApostleClaimKind;
  text: string;
  /** 经文出处或史料出处 */
  refs: string[];
}

export interface ApostleRegion {
  id: string;
  /** 古地名（地图标签用短名） */
  nameZh: string;
  /** 今天大致在哪里 */
  modernZh: string;
  kind: ApostleClaimKind;
  /** 外圈 [lat, lon]，首尾不必重复 */
  ring: [number, number][];
}

export interface ApostleSite {
  id: string;
  nameZh: string;
  lat: number;
  lon: number;
  kind: ApostleClaimKind;
  /** 地图上与名称一起显示的一句话 */
  note: string;
}

export interface ApostleProfile {
  id: string;
  /** 和合本名字 */
  nameZh: string;
  nameEn: string;
  /** 别名 / 全称 */
  alsoCalled?: string;
  /** 一句话概括 */
  tagline: string;
  /** 专属立牌（一世纪门徒常服通用形象，经文未记相貌衣着） */
  portraitUrl: string;
  /** 新约里关于他的记载 */
  ntRecord: ApostleClaim[];
  /** 后来的去向与故事（早期传统 + 后期传说） */
  traditions: ApostleClaim[];
  /** 结局（多半出自传统，按 kind 标注） */
  ending: ApostleClaim;
  /** 各种说法彼此不合的地方 */
  disagreement?: string;
  regions: ApostleRegion[];
  sites: ApostleSite[];
  /** 「读经文」打开的章 */
  read: { bookId: string; chapter: number; label: string };
}

export const CLAIM_KIND_LABEL: Record<ApostleClaimKind, string> = {
  nt: '新约记载',
  early: '早期传统',
  late: '后期传说',
};

/** 以某点为中心、半径 km 的近似圆（地图上的小块区域，比如一座城及其周边） */
export function circleRing(lat: number, lon: number, km: number, n = 18): [number, number][] {
  const dLat = km / 111;
  const dLon = km / (111 * Math.cos((lat * Math.PI) / 180));
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([+(lat + dLat * Math.sin(a)).toFixed(4), +(lon + dLon * Math.cos(a)).toFixed(4)]);
  }
  return out;
}
