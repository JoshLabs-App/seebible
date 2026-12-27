import * as THREE from 'three';
import { SOLAR_EARTH_RADIUS, type SolarPlanetSpecId } from './SolarRenderer';

/** 从 CosmicUniverseSystem 原样搬出的共享常量与工具函数 */
export interface CosmicPalette {
  voidBg: THREE.Color;
  abyssBg: THREE.Color;
  routeGold: THREE.Color;
  earthDeep: THREE.Color;
  earthShallow: THREE.Color;
  earthSand: THREE.Color;
  earthOchre: THREE.Color;
  earthLush: THREE.Color;
  earthSnow: THREE.Color;
  atmo: THREE.Color;
  sunCore: THREE.Color;
  sunCorona: THREE.Color;
  orbitLine: THREE.Color;
  galaxyCore: THREE.Color;
  galaxyArm: THREE.Color;
  nebulaRose: THREE.Color;
  nebulaCyan: THREE.Color;
  nebulaGold: THREE.Color;
  eraGenesis: THREE.Color;
  eraExodus: THREE.Color;
  eraKingdom: THREE.Color;
  eraGospels: THREE.Color;
  eraActsPaul: THREE.Color;
  spriteTint: THREE.Color;
}

export function readCosmicPalette(): CosmicPalette {
  const s = getComputedStyle(document.documentElement);
  const c = (name: string) => new THREE.Color(s.getPropertyValue(name).trim());
  return {
    voidBg: c('--cosmic-void'),
    abyssBg: c('--cosmic-abyss'),
    routeGold: c('--cosmic-route-gold'),
    earthDeep: c('--cosmic-earth-deep'),
    earthShallow: c('--cosmic-earth-shallow'),
    earthSand: c('--cosmic-earth-sand'),
    earthOchre: c('--cosmic-earth-ochre'),
    earthLush: c('--cosmic-earth-lush'),
    earthSnow: c('--cosmic-earth-snow'),
    atmo: c('--cosmic-atmo'),
    sunCore: c('--cosmic-sun-core'),
    sunCorona: c('--cosmic-sun-corona'),
    orbitLine: c('--cosmic-orbit-line'),
    galaxyCore: c('--cosmic-galaxy-core'),
    galaxyArm: c('--cosmic-galaxy-arm'),
    nebulaRose: c('--cosmic-nebula-rose'),
    nebulaCyan: c('--cosmic-nebula-cyan'),
    nebulaGold: c('--cosmic-nebula-gold'),
    eraGenesis: c('--world-route-abraham'),
    eraExodus: c('--world-route-esau'),
    eraKingdom: c('--world-route-primeval'),
    eraGospels: c('--world-route-jacob'),
    eraActsPaul: c('--world-route-joseph'),
    spriteTint: c('--world-sprite-tint'),
  };
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smooth01(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export function latLonToSphereVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  );
}

export const CANAAN_LAT_RAD = (32.15 * Math.PI) / 180;
export const CANAAN_LON_RAD = (35.51 * Math.PI) / 180;
export const CANAAN_DEFAULT_PHI = Math.PI * 0.5 - CANAAN_LAT_RAD;
export const CANAAN_DEFAULT_THETA = Math.PI * 0.5 + CANAAN_LON_RAD;

export const EARTH_RADIUS = 6.0;
export const SOLAR_TO_EARTH_SCALE = SOLAR_EARTH_RADIUS / EARTH_RADIUS;

export const SOLAR_PLANET_LABELS: Record<SolarPlanetSpecId, { name: string; sub: string; priority: number }> = {
  earth: { name: '地球', sub: '第三轨道 · 点击沿轨道飞近', priority: 10 },
  saturn: { name: '土星', sub: '冰环奇观 · 点击查经文', priority: 8 },
  jupiter: { name: '木星', sub: '气态巨星 · 点击查经文', priority: 8 },
  mars: { name: '火星', sub: '赤沙行星 · 点击查经文', priority: 6 },
  venus: { name: '金星', sub: '启明晨星 · 点击查经文', priority: 6 },
  uranus: { name: '天王星', sub: '倾轴冰巨星 · 点击查经文', priority: 5 },
  neptune: { name: '海王星', sub: '远疆深蓝 · 点击查经文', priority: 5 },
  mercury: { name: '水星', sub: '近日首星 · 点击查经文', priority: 4 },
};
