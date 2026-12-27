import * as THREE from 'three';
import type { PickedGlobeMonument } from '../cosmic/MiddleEastAtlasSystem';
import type { GenesisRealmId, GenesisRouteTone } from '../../data/genesisWorldAtlas';
import type { CosmicAnchorPin } from '../CosmicUniverseSystem';

export interface WorldPalette {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  rockDeep: THREE.Color;
  rockBasalt: THREE.Color;
  rockOchre: THREE.Color;
  rockSand: THREE.Color;
  rockCrest: THREE.Color;
  riparianLush: THREE.Color;
  riparianReed: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterFoam: THREE.Color;
  trailActive: THREE.Color;
  trailSeir: THREE.Color;
  altarStone: THREE.Color;
}

export function readPaletteFromTokens(): WorldPalette {
  const cs = getComputedStyle(document.documentElement);
  const pick = (name: string) => new THREE.Color(cs.getPropertyValue(name).trim());
  return {
    skyTop: pick('--world-sky-top'),
    skyHorizon: pick('--world-sky-horizon'),
    fog: pick('--world-fog'),
    sun: pick('--world-sun'),
    hemiSky: pick('--world-hemi-sky'),
    hemiGround: pick('--world-hemi-ground'),
    rockDeep: pick('--world-rock-deep'),
    rockBasalt: pick('--world-rock-basalt'),
    rockOchre: pick('--world-rock-ochre'),
    rockSand: pick('--world-rock-sand'),
    rockCrest: pick('--world-rock-crest'),
    riparianLush: pick('--world-riparian-lush'),
    riparianReed: pick('--world-riparian-reed'),
    waterDeep: pick('--world-water-deep'),
    waterShallow: pick('--world-water-shallow'),
    waterFoam: pick('--world-water-foam'),
    trailActive: pick('--world-trail-active'),
    trailSeir: pick('--world-trail-seir'),
    altarStone: pick('--world-altar-stone'),
  };
}

/**
 * 程序化生成柔和接地暗晕贴图（Contact Shadow Blob）与水草簇贴图（Alpha Foliage Tuft）
 */
export function createSoftBlobTexture(): THREE.CanvasTexture {
  const cs = getComputedStyle(document.documentElement);
  const c0 = cs.getPropertyValue('--world-shadow-core').trim();
  const c1 = cs.getPropertyValue('--world-shadow-mid').trim();
  const c2 = cs.getPropertyValue('--world-shadow-edge').trim();

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, c0);
  g.addColorStop(0.55, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createFoliageTuftTexture(): THREE.CanvasTexture {
  const cs = getComputedStyle(document.documentElement);
  const maskStroke = cs.getPropertyValue('--world-tuft-mask').trim();

  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 96, 96);

  // 绘制 16 根自然散开的芦苇/柽柳细叶簇，统一读取令牌颜色并由 globalAlpha 控制深浅层次
  ctx.strokeStyle = maskStroke;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const baseX = 28 + t * 40;
    const tipX = 10 + t * 76 + Math.sin(i * 2.1) * 6;
    const tipY = 14 + Math.abs(t - 0.5) * 32 + (i % 3) * 6;
    ctx.globalAlpha = 0.72 + (i % 4) * 0.08;
    ctx.beginPath();
    ctx.moveTo(baseX, 92);
    ctx.quadraticCurveTo((baseX + tipX) * 0.5, 52, tipX, tipY);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ProjectedPin {
  id: string;
  label?: string;
  subTag?: string;
  featureTag?: string;
  isMacro?: boolean;
  isSelected?: boolean;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedRealmLabel {
  id: GenesisRealmId;
  name: string;
  ancientTitle: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedRouteLabel {
  id: string;
  order: number;
  shortLabel: string;
  eraTag: string;
  tone: GenesisRouteTone;
  isActive: boolean;
  x: number;
  y: number;
  visible: boolean;
}

export interface WorldCallbacks {
  onSelectLandmark?: (id: string) => void;
  onSelectGenesisSpot?: (spotId: string) => void;
  onAutoEnterNearestScene?: (lat: number, lon: number) => void;
  onReturnToSeamlessFromSpace?: () => void;
  onPickGlobeMonument?: (mon: PickedGlobeMonument) => void;
  onTapActor?: (actorId: string) => void;
  onPinsProject?: (
    pins: ProjectedPin[],
    realms: ProjectedRealmLabel[],
    routeLabels?: ProjectedRouteLabel[],
  ) => void;
  onCosmicChange?: (level: number, cosmicPins: CosmicAnchorPin[], isFlying: boolean, isGenesisMacro: boolean) => void;
}
