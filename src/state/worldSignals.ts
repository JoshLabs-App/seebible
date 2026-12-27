/**
 * 圣经世界全局响应式信号状态（@preact/signals）
 * 驱动 3D 镜头联动、AskBible 真人朗读逐节高亮、三段抽屉高度与微玩法进度。
 */

import { computed, signal } from '@preact/signals';
import { INITIAL_CARTRIDGE_STUB } from '../cartridges/loadCartridge';
import type { SceneId } from '../cartridges/types';
import type { BibleEraId } from '../data/bibleWorldTypes';
import type { CosmicBodyId } from '../data/cosmicScriptures';
import type { ThematicLayerFlags } from '../engine/cosmic/ThematicMapOverlay';
import type { GenesisRealmId } from '../data/genesisWorldAtlas';
import type {
  ProjectedPin,
  ProjectedRealmLabel,
  ProjectedRouteLabel,
} from '../engine/BibleWorldScene';
import type { CosmicAnchorPin } from '../engine/CosmicUniverseSystem';

export type SheetSnap = 'peek' | 'half' | 'full';
export type DrawerTab = 'scripture' | 'study' | 'landmarks';

export const activeCartridge = signal(INITIAL_CARTRIDGE_STUB);
export const currentVerseNum = signal<number>(1);
export const isPlayingAudio = signal<boolean>(false);
export const isLoadingAudio = signal<boolean>(false);
export const audioErrorMsg = signal<string>('');
export const audioCurrentTime = signal<number>(0);

export const sheetSnap = signal<SheetSnap>('half');
export const activeTab = signal<DrawerTab>('scripture');
export const selectedLandmarkId = signal<string>('moriah_summit');
export const projectedPins = signal<ProjectedPin[]>([]);
export const projectedRealms = signal<ProjectedRealmLabel[]>([]);
export const projectedRouteLabels = signal<ProjectedRouteLabel[]>([]);
export const selectedGenesisSpotId = signal<string | null>(null);
export const activeGenesisRealmId = signal<GenesisRealmId | null>(null);
export const activeGenesisRouteId = signal<string | null>(null);
export const showAllGenesisRoutes = signal<boolean>(true);
export const genesisRoutesPanelOpen = signal<boolean>(false);
export const cosmicScaleLevel = signal<number>(0);
export const cosmicAnchorPins = signal<CosmicAnchorPin[]>([]);
export const isGenesisPanoramaMode = signal<boolean>(false);
export const cosmicPhysicsVisible = signal<boolean>(false);
export const selectedCosmicBodyId = signal<CosmicBodyId | null>(null);
export const cosmicScripturePanelOpen = signal<boolean>(true);

// 全圣经路线（创世记至启示录含保罗四次旅行）+ 同时期世界文明对照状态
export const activeBibleEra = signal<BibleEraId | 'all'>('all');
export const activeBibleRouteId = signal<string | null>(null);
export const selectedBibleLandmarkId = signal<string | null>(null);
export const selectedWorldCivId = signal<string | null>(null);
export const showAllBibleRoutes = signal<boolean>(false);
export const showWorldCivilizations = signal<boolean>(true);
export const bibleLegendOpen = signal<boolean>(false);

// 全圣经 66 卷书卷找地图与历史年代排布状态
export type BibleBookSortMode = 'chronological' | 'canonical';
export const bibleBooksPanelOpen = signal<boolean>(false);
export const bibleBookSortMode = signal<BibleBookSortMode>('chronological');
export const selectedBibleBookId = signal<string | null>(null);

// O-4 圣经人物馆（27+ 核心足迹 + 104 AskBible 全量人物）
export const charactersDrawerOpen = signal<boolean>(false);
export const selectedCharacterId = signal<string | null>(null);
export const characterStopIndex = signal<number>(0);

// O-5 建筑比例对比实验室与剖面解剖馆
export const architectureLabOpen = signal<boolean>(false);
export const architectureLabTab = signal<'scale' | 'cutaway'>('scale');
export const architectureLabBuilding = signal<
  'tabernacle' | 'noah_ark' | 'solomon_vs_herod' | 'capernaum_synagogue'
>('noah_ark');
export const architectureLabViewMode = signal<'exterior' | 'cutaway' | 'exploded'>('cutaway');

// O-6 / O-7 古帝国两约历史、耶路撒冷千年切片与圣地海拔剖面仪
export const historyPanelOpen = signal<boolean>(false);
export const historyPanelTab = signal<'empires' | 'jerusalem' | 'elevation'>('empires');

// 微互动状态（覆盖从创世之前到启示录新约完成全 7 大时代 3D 实景）
export const rankOrderState = signal<'scripture' | 'reversed'>('scripture');
export const sevenBowsCount = signal<number>(0);
export const altarStonesBuilt = signal<number>(0);
export const creationDayStep = signal<number>(0);
export const exodusNightFire = signal<boolean>(false);
export const templeGloryActive = signal<boolean>(false);
export const galileeStormCalm = signal<boolean>(true);
export const athensAltarFocused = signal<boolean>(false);
export const patmosLampsLit = signal<boolean>(false);

// 世界文明与圣经奇观高清建筑放大近赏弹窗状态
export interface MonumentInspectData {
  title: string;
  subtitle: string;
  spriteUrl: string;
  syncNote?: string;
  detail: string;
  sceneId?: SceneId;
}

// 圣经专题地图图层开关（十二支派分地 · 六座逃城 · 古商道）
export const thematicLayerFlags = signal<ThematicLayerFlags>({
  tribes: false,
  refuge: false,
  roads: false,
});
export const inspectedMonument = signal<MonumentInspectData | null>(null);

function resolvePreferredThemeMode(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('seebible:theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // 忽略无痕模式读取限制
  }
  try {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // 忽略不支持 matchMedia 的环境
  }
  return 'light';
}

function loadInitialThemeMode(): 'light' | 'dark' {
  const resolved = resolvePreferredThemeMode();
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

// 主题、操控模式与设置抽屉（版本号统一收进设置内，主界面零外露）
export const themeMode = signal<'light' | 'dark'>(loadInitialThemeMode());

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemThemeChange = () => {
    try {
      const saved = window.localStorage.getItem('seebible:theme');
      if (saved === 'dark' || saved === 'light') return;
    } catch {
      // 忽略读取失败
    }
    const resolved: 'light' | 'dark' = mq.matches ? 'dark' : 'light';
    themeMode.value = resolved;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.style.colorScheme = resolved;
    }
  };
  mq.addEventListener?.('change', onSystemThemeChange);
}

export function applyThemeMode(next: 'light' | 'dark'): void {
  themeMode.value = next;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('seebible:theme', next);
    } catch {
      // 忽略无痕模式写入限制
    }
  }
}
export const dragControlMode = signal<'pan' | 'orbit'>('pan');
export const settingsOpen = signal<boolean>(false);
export interface PendingSeamlessZoomTarget {
  zoom: number;
  pitch: number;
  resumeFocus?: boolean;
}

export const exploreMenuOpen = signal<boolean>(false);
export const cosmicRailExpanded = signal<boolean>(false);
export const seamlessAtlasOpen = signal<boolean>(false);
export const pendingSeamlessZoom = signal<PendingSeamlessZoomTarget | null>(null);

export const currentVerseCue = computed(() => {
  const c = activeCartridge.value;
  return c.verses.find((v) => v.verse === currentVerseNum.value) ?? c.verses[0];
});

export const currentAct = computed(() => {
  const c = activeCartridge.value;
  const cue = currentVerseCue.value;
  return c.acts.find((a) => a.id === cue.actId) ?? c.acts[0];
});

export const selectedLandmark = computed(() => {
  const c = activeCartridge.value;
  return c.landmarks.find((l) => l.id === selectedLandmarkId.value) ?? c.landmarks[0];
});
