import { SCENE_META_BY_ID } from '../../cartridges/loadCartridge';
import type { SceneId } from '../../cartridges/types';
import { ARCHITECTURE_CUTAWAYS, type CutawayBuildingId } from '../../data/architectureLab';
import type { BiblicalStructureModelId } from '../../engine/BiblicalStructures3D';
import type { SandboxPackDescriptor } from '../types';

declare global {
  interface Window {
    __sandboxReady?: boolean;
    __sandboxPackId?: string;
  }
}

export interface SandboxPackEntry extends SandboxPackDescriptor {
  kind: 'structure' | 'cartridge';
  buildingId?: BiblicalStructureModelId;
  cutawaySpecId?: CutawayBuildingId;
  sceneId?: SceneId;
  badgeText: string;
}

interface StructureSeed {
  buildingId: BiblicalStructureModelId;
  cutawaySpecId: CutawayBuildingId;
  title: string;
  subtitle: string;
  badgeText: string;
}

const STRUCTURE_SEEDS: StructureSeed[] = [
  {
    buildingId: 'tabernacle',
    cutawaySpecId: 'tabernacle',
    title: '西奈旷野会幕 1:1',
    subtitle: '外院 100×50 肘 · 圣幕 30×10×10 肘 · 四重顶幔与约柜',
    badgeText: '出埃及记 25–27',
  },
  {
    buildingId: 'noah_ark',
    cutawaySpecId: 'noah_ark',
    title: '挪亚方舟 · 主流巨舰工程还原',
    subtitle: '300×50×30 肘 · 曲面船体 · 三层甲板与天窗脊楼',
    badgeText: '创世记 6–8',
  },
  {
    buildingId: 'noah_ark_box',
    cutawaySpecId: 'noah_ark',
    title: '挪亚方舟 · 字面平顶木箱 Tebah',
    subtitle: '300×50×30 肘 · 平底箱型 · 顶下一肘透光带',
    badgeText: '创世记 6:14–16',
  },
  {
    buildingId: 'solomon_temple',
    cutawaySpecId: 'solomon_vs_herod',
    title: '所罗门第一圣殿 1:1',
    subtitle: '主殿 60×20×30 肘 · 雅斤波阿斯双铜柱 · 十二铜牛铸铜海',
    badgeText: '王上 6–7 章',
  },
  {
    buildingId: 'herod_temple',
    cutawaySpecId: 'solomon_vs_herod',
    title: '希律第二圣殿',
    subtitle: '圣殿山巨台 · 百肘白石贴金立面 · 裂开幔子与空至圣所',
    badgeText: '约 2:20 · 太 27:51',
  },
  {
    buildingId: 'capernaum_synagogue',
    cutawaySpecId: 'capernaum_synagogue',
    title: '迦百农第一世纪会堂',
    subtitle: '一世纪黑色玄武岩原基 · 三面石阶长凳 · 妥拉经柜',
    badgeText: '可 1:21 · 路 7:5',
  },
];

function noopMount(id: string): SandboxPackDescriptor['mount'] {
  return async () => ({
    dispose: () => {
      if (window.__sandboxPackId === id) {
        window.__sandboxReady = false;
      }
    },
  });
}

export const SANDBOX_STRUCTURE_PACKS: SandboxPackEntry[] = STRUCTURE_SEEDS.map((s) => ({
  id: `structure:${s.buildingId}`,
  category: 'structure',
  kind: 'structure',
  buildingId: s.buildingId,
  cutawaySpecId: s.cutawaySpecId,
  title: s.title,
  subtitle: s.subtitle,
  badgeText: s.badgeText,
  mount: noopMount(`structure:${s.buildingId}`),
}));

export const SANDBOX_CARTRIDGE_PACKS: SandboxPackEntry[] = (
  Object.keys(SCENE_META_BY_ID) as SceneId[]
).map((sceneId) => {
  const meta = SCENE_META_BY_ID[sceneId];
  return {
    id: `cartridge:${sceneId}`,
    category: 'cartridge',
    kind: 'cartridge',
    sceneId,
    title: meta.title,
    subtitle: `${meta.shortLabel} · GPS ${meta.returnLatLon[0].toFixed(2)}, ${meta.returnLatLon[1].toFixed(2)}`,
    badgeText: meta.stageKey ?? sceneId,
    mount: noopMount(`cartridge:${sceneId}`),
  };
});

export const ALL_SANDBOX_PACKS: SandboxPackEntry[] = [
  ...SANDBOX_STRUCTURE_PACKS,
  ...SANDBOX_CARTRIDGE_PACKS,
];

const STRUCTURE_ALIASES: Record<string, BiblicalStructureModelId> = {
  solomon_vs_herod: 'solomon_temple',
};

export function resolveSandboxPack(rawParam: string): SandboxPackEntry | null {
  const trimmed = rawParam.trim();
  if (!trimmed || trimmed === 'list' || trimmed === '1') return null;

  const direct = ALL_SANDBOX_PACKS.find((p) => p.id === trimmed);
  if (direct) return direct;

  if (trimmed.startsWith('structure:')) {
    const rawId = trimmed.slice('structure:'.length);
    const aliased = STRUCTURE_ALIASES[rawId];
    if (aliased) {
      return SANDBOX_STRUCTURE_PACKS.find((p) => p.buildingId === aliased) ?? null;
    }
  }
  return null;
}

export function getCutawaySpecForPack(cutawaySpecId?: CutawayBuildingId) {
  if (!cutawaySpecId) return null;
  return ARCHITECTURE_CUTAWAYS.find((c) => c.id === cutawaySpecId) ?? null;
}

export function getSandboxParamFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('sandbox');
}

export function markSandboxReady(packId: string): void {
  if (typeof window === 'undefined') return;
  window.__sandboxPackId = packId;
  window.__sandboxReady = true;
}
