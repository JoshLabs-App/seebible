/**
 * 圣经核心建筑 1:1 圣经肘制精美 3D 引擎（轻量异步入口）
 *
 * - 同步区仅保留类型定义、令牌色板读取与按需动态加载分发器（<= 150 行）
 * - 真实 3D 几何体与材质按建筑拆入 `src/packs/structures/*` 微包，用到哪座才加载哪座
 */

import * as THREE from 'three';

export type StructureViewMode = 'exterior' | 'cutaway' | 'exploded';

export type BiblicalStructureModelId =
  | 'tabernacle'
  | 'solomon_temple'
  | 'herod_temple'
  | 'noah_ark'
  | 'noah_ark_box'
  | 'capernaum_synagogue';

export interface ArchColorPalette {
  gold: THREE.Color;
  goldBright: THREE.Color;
  bronze: THREE.Color;
  bronzeDark: THREE.Color;
  silver: THREE.Color;
  linen: THREE.Color;
  blue: THREE.Color;
  purple: THREE.Color;
  scarlet: THREE.Color;
  goatHair: THREE.Color;
  ramSkin: THREE.Color;
  badgerSkin: THREE.Color;
  acacia: THREE.Color;
  cedar: THREE.Color;
  pitch: THREE.Color;
  limestone: THREE.Color;
  limestoneShade: THREE.Color;
  basalt: THREE.Color;
  ember: THREE.Color;
  smoke: THREE.Color;
  water: THREE.Color;
  olive: THREE.Color;
  stageBg: THREE.Color;
  stageFloor: THREE.Color;
  stageGrid: THREE.Color;
}

export interface BuiltBiblicalStructure {
  group: THREE.Group;
  defaultCamera: { pos: [number, number, number]; target: [number, number, number] };
  hotspotCameras: Record<
    string,
    { pos: [number, number, number]; target: [number, number, number]; preferCutaway?: boolean }
  >;
  setViewMode: (mode: StructureViewMode) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
  /** 可选（所罗门圣殿导览）：幔子展开/合上 */
  setVeilOpen?: (open: boolean) => void;
  /** 可选（所罗门圣殿导览）：按导览分区按需生成内部陈设 */
  setZone?: (zone: 'courtyard' | 'holy' | 'mostHoly') => void;
}

export interface BuildStructureOptions {
  palette?: ArchColorPalette;
  signal?: AbortSignal;
}

export type BuiltStructureResult = BuiltBiblicalStructure;

function readCssColor(varName: string, fallback: number): THREE.Color {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return new THREE.Color(fallback);
  }
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return new THREE.Color(fallback);
  try {
    return new THREE.Color(raw);
  } catch {
    return new THREE.Color(fallback);
  }
}

export function readArchPalette(): ArchColorPalette {
  return {
    gold: readCssColor('--arch-gold', 0xd8a83e),
    goldBright: readCssColor('--arch-gold-bright', 0xf4d378),
    bronze: readCssColor('--arch-bronze', 0xb36b38),
    bronzeDark: readCssColor('--arch-bronze-dark', 0x6b3d1e),
    silver: readCssColor('--arch-silver', 0xcfd4dc),
    linen: readCssColor('--arch-linen', 0xf2ead8),
    blue: readCssColor('--arch-blue', 0x244b7a),
    purple: readCssColor('--arch-purple', 0x612c5f),
    scarlet: readCssColor('--arch-scarlet', 0xa12924),
    goatHair: readCssColor('--arch-goat-hair', 0x383028),
    ramSkin: readCssColor('--arch-ram-skin', 0x8e3123),
    badgerSkin: readCssColor('--arch-badger-skin', 0x4c4036),
    acacia: readCssColor('--arch-acacia', 0x7d4e29),
    cedar: readCssColor('--arch-cedar', 0x996034),
    pitch: readCssColor('--arch-pitch', 0x2e241d),
    limestone: readCssColor('--arch-limestone', 0xeae0cc),
    limestoneShade: readCssColor('--arch-limestone-shade', 0xc7b99e),
    basalt: readCssColor('--arch-basalt', 0x423e3a),
    ember: readCssColor('--arch-ember', 0xf06524),
    smoke: readCssColor('--arch-smoke', 0xded9cf),
    water: readCssColor('--arch-water', 0x2e788a),
    olive: readCssColor('--world-riparian-lush', 0x587843),
    stageBg: readCssColor('--arch-stage-bg', 0x1c1814),
    stageFloor: readCssColor('--arch-stage-floor', 0x2c251e),
    stageGrid: readCssColor('--arch-stage-grid', 0x4a3e33),
  };
}

/** 统一异步按需加载构建入口（各建筑独立微包，零首包阻塞） */
export async function buildBiblicalStructureAsync(
  buildingId: BiblicalStructureModelId,
  options?: BuildStructureOptions,
): Promise<BuiltStructureResult> {
  if (options?.signal?.aborted) {
    throw new DOMException('Structure build aborted', 'AbortError');
  }
  const palette = options?.palette ?? readArchPalette();
  switch (buildingId) {
    case 'tabernacle': {
      const { buildTabernacleMuseum3D } = await import('./TabernacleMuseumBuilder');
      return buildTabernacleMuseum3D(palette);
    }
    case 'noah_ark': {
      const { buildNoahArkMuseum3D } = await import('./NoahArkMuseumBuilder');
      return buildNoahArkMuseum3D(palette);
    }
    case 'noah_ark_box': {
      const { buildNoahArk3D } = await import('../packs/structures/noahArkBox');
      return buildNoahArk3D(palette);
    }
    case 'solomon_temple': {
      const { buildSolomonTemple3D } = await import('../packs/structures/solomonTemple');
      return buildSolomonTemple3D(palette);
    }
    case 'herod_temple': {
      const { buildHerodTemple3D } = await import('../packs/structures/herodTemple');
      return buildHerodTemple3D(palette);
    }
    case 'capernaum_synagogue': {
      const { buildCapernaumSynagogue3D } = await import('../packs/structures/synagogueAndCivic');
      return buildCapernaumSynagogue3D(palette);
    }
  }
}
