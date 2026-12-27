/**
 * 露天台口留白区：分幕写了露天台口（StageManifest.clearKm）时，台口周围这一圈
 * 不画自动村庄、古迹立牌与村民驼队，免得湖岸早饭被村子和骆驼盖住（D-400）。
 * 村庄连同城外耕地、牛犁和走动的村民一起算占地：只要占地边缘伸进这一圈就不画（D-403）。
 */
import type { MountedStageRuntime } from '../StageDirector';

export interface StageClearZone {
  lat: number;
  lon: number;
  km: number;
}

/** 古迹立牌连人群、牲畜的占地半径：边缘伸进台口留白圈也不画（D-403） */
export const ANCHOR_FOOTPRINT_KM = 0.5;

export function resolveStageClearZone(st: MountedStageRuntime | null): StageClearZone | null {
  const km = st?.manifest.clearKm;
  return st && km && km > 0 ? { lat: st.manifest.lat, lon: st.manifest.lon, km } : null;
}

export function isInClearZone(zone: StageClearZone | null, lat: number, lon: number, footprintKm = 0): boolean {
  if (!zone) return false;
  const cosLat = Math.max(0.2, Math.cos((zone.lat * Math.PI) / 180));
  return Math.hypot((lat - zone.lat) * 111.32, (lon - zone.lon) * 111.32 * cosLat) - Math.max(0, footprintKm) < zone.km;
}
