// 由 MiddleEastAtlasSystem.ts 原样搬出的类型、常量与辅助函数
import * as THREE from 'three';
import type { BibleEraId, BibleRouteSpec } from '../../data/bibleAllRoutes';
import type { GlobeMonumentSpec } from '../../data/worldMonumentAssets';
import type { SceneId } from '../../cartridges/types';

export const ME_FULL_BOUNDS = {
  lonMin: 8.0,
  lonMax: 68.0,
  latMin: 8.0,
  latMax: 47.0,
} as const;


export type MiniSceneId = SceneId;

export interface AtlasProjectedPin {
  id: string;
  label: string;
  subLabel: string;
  targetLevel: number;
  isPrimary?: boolean;
  isCompact?: boolean;
  isBelow?: boolean;
  isSelected?: boolean;
  kind?: 'landmark' | 'route' | 'civilization' | 'sea';
  eraId?: BibleEraId;
  routeId?: string;
  landmarkId?: string;
  civilizationId?: string;
  sceneId?: MiniSceneId;
  x: number;
  y: number;
  visible: boolean;
}

export interface PickedGlobeMonument {
  monumentId: string;
  label: string;
  lat: number;
  lon: number;
  landmarkId?: string;
  civId?: string;
}

export const LANDMARK_SCENE_MAP: Record<string, MiniSceneId> = {
  gen_penuel_shechem: 'ch33',
  ex_sinai: 'exodus',
  ke_jerusalem_temple: 'kingdom',
  gp_capernaum: 'galilee',
  gp_sea_galilee: 'galilee',
  ap_athens: 'athens',
  ap_patmos: 'patmos',
};

export interface WorldCivPinInput {
  id: string;
  eraIds: BibleEraId[];
  civilization: string;
  landmarkName: string;
  yearSpan: string;
  lat: number;
  lon: number;
}

export interface BibleEraPalette {
  genesis: THREE.Color;
  exodus: THREE.Color;
  kingdom: THREE.Color;
  gospels: THREE.Color;
  actsPaul: THREE.Color;
  chevronTint: THREE.Color;
}

export interface SphericalRouteEntry {
  spec: BibleRouteSpec;
  curve: THREE.CatmullRomCurve3;
  labelAnchor: THREE.Vector3;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  spotSet: Set<string>;
  color: THREE.Color;
}

export interface GlobeMonumentEntry {
  spec: GlobeMonumentSpec;
  sprite: THREE.Sprite;
  localPos: THREE.Vector3;
}

export const SEA_LABELS: { id: string; label: string; sub: string; lat: number; lon: number }[] = [
  { id: 'sea_med', label: '地中海', sub: '使徒航海大道', lat: 34.4, lon: 19.8 },
  { id: 'sea_red', label: '红海', sub: '芦苇海与亚喀巴湾', lat: 21.8, lon: 38.0 },
  { id: 'sea_persian', label: '波斯湾', sub: '两河入海古湾', lat: 26.8, lon: 51.6 },
  { id: 'sea_black', label: '黑海', sub: '小亚细亚北岸', lat: 43.2, lon: 34.5 },
  { id: 'sea_caspian', label: '里海', sub: '米底亚东北内海', lat: 41.5, lon: 50.8 },
];

export function latLonToSphereVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  );
}

export function createRoundDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const fg =
    getComputedStyle(document.documentElement).getPropertyValue('--world-tuft-mask').trim() ||
    'white';
  ctx.clearRect(0, 0, 32, 32);
  ctx.beginPath();
  ctx.arc(16, 16, 11, 0, Math.PI * 2);
  ctx.fillStyle = fg;
  ctx.fill();
  return new THREE.CanvasTexture(c);
}
