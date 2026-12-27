/**
 * Three.js 与 3D 舞台按需桥接层：从 SeamlessAtlasEngine 首屏剥离 ~149 KB gzip Three.js，
 * 仅在缩放 >= 7.5、进入创世/伊甸 3D 舞台或挂载章节 3D 舞台时动态加载。
 */

import type * as THREE from 'three';
import type * as maplibregl from 'maplibre-gl';
import {
  applyActToMountedStage,
  buildStageRuntime,
  type MountedStageRuntime,
  type StageBuildEnv,
} from '../StageDirector';
import {
  createAnchorBuildEnvironment,
  createBibleThreeCustomLayer,
} from './threeCustomLayer';
import type { CreationPrimevalMapRuntime } from '../creation/CreationPrimevalMapStage';
import type { EdenGardenMapRuntime } from '../creation/EdenGardenMapStage';
import type { CreationMapPhase } from '../../data/creationChapterSpec';
import type { EdenMapPhase } from '../../data/edenChapterSpec';
import type { BibleEraId } from '../../data/bibleAllRoutes';
import type { TimelineStopId } from '../../data/eraRulerSpec';
import type { ActiveAnchorRuntime, AnchorBuildEnv, SeamlessBasemapStyle } from './typesAndTargets';
import type { VoyageFrameMatrixInput } from './voyageVehicleRuntime';
import { raiseLabelsAboveThree } from './cityNearLabels';

export interface ThreeStageContext {
  env: StageBuildEnv;
  sunColor: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
}

export interface ThreeStageHost {
  map: maplibregl.Map;
  isDisposed: () => boolean;
  getCurrentEra: () => BibleEraId | 'all';
  getTimelineStop?: () => TimelineStopId | null;
  getBasemapStyle: () => SeamlessBasemapStyle;
  getChapterFocusIds: () => ReadonlySet<string> | null;
  getCreationPhase: () => CreationMapPhase | EdenMapPhase;
  getAnimStartMs: () => number;
  getGenericCache: () => Map<string, ActiveAnchorRuntime>;
  getMountedStage: () => MountedStageRuntime | null;
  onSetRenderer: (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void;
  onSetAnchorRuntimes: (runtimes: ActiveAnchorRuntime[]) => void;
  getAnchorRuntimes: () => ActiveAnchorRuntime[];
  onMounted: (ctx: ThreeStageContext, env: AnchorBuildEnv) => void;
  isViewportOccluded?: () => boolean;
  isActiveMotionWindow?: () => boolean;
  isShowcaseClean?: () => boolean;
  renderVoyageVehicle?: (ctx: VoyageFrameMatrixInput) => boolean;
}

export interface ThreeStageController {
  mountLayer: (host: ThreeStageHost) => void;
  syncCreationPhase: (phase: CreationMapPhase | EdenMapPhase) => void;
  buildStageRuntime: typeof buildStageRuntime;
  applyActToMountedStage: typeof applyActToMountedStage;
  dispose: () => void;
}

export function createThreeStageController(): ThreeStageController {
  let anchorEnv: AnchorBuildEnv | null = null;
  let stageCtx: ThreeStageContext | null = null;
  let creationStage: CreationPrimevalMapRuntime | null = null;
  let edenStage: EdenGardenMapRuntime | null = null;
  let creationLoading = false;
  let edenLoading = false;
  let currentPhase: CreationMapPhase | EdenMapPhase = 'off';
  let disposed = false;
  let triggerRepaint: (() => void) | null = null;

  const ensureCreationStage = (): CreationPrimevalMapRuntime | null => {
    if (creationStage) return creationStage;
    if (!anchorEnv || creationLoading || disposed) return null;
    creationLoading = true;
    void import('../creation/CreationPrimevalMapStage')
      .then(({ createCreationPrimevalMapStage }) => {
        const stage = createCreationPrimevalMapStage(
          anchorEnv!.texLoader,
          anchorEnv!.shadowTex,
          () => {
            if (!disposed) triggerRepaint?.();
          },
        );
        if (disposed) {
          stage.dispose();
          return;
        }
        creationStage = stage;
        if (currentPhase !== 'off' && !currentPhase.startsWith('eden_')) {
          stage.setPhase(currentPhase as CreationMapPhase);
        }
        triggerRepaint?.();
      })
      .finally(() => {
        creationLoading = false;
      });
    return null;
  };

  const ensureEdenStage = (): EdenGardenMapRuntime | null => {
    if (edenStage) return edenStage;
    if (!stageCtx || edenLoading || disposed) return null;
    edenLoading = true;
    void import('../creation/EdenGardenMapStage')
      .then(({ createEdenGardenMapStage }) => {
        const stage = createEdenGardenMapStage(
          stageCtx!.env.texLoader,
          stageCtx!.env.shadowTex,
          () => {
            if (!disposed) triggerRepaint?.();
          },
        );
        if (disposed) {
          stage.dispose();
          return;
        }
        edenStage = stage;
        if (currentPhase.startsWith('eden_')) {
          stage.setPhase(currentPhase as EdenMapPhase);
        }
        triggerRepaint?.();
      })
      .finally(() => {
        edenLoading = false;
      });
    return null;
  };

  const syncCreationPhase = (phase: CreationMapPhase | EdenMapPhase) => {
    currentPhase = phase;
    const isEden = phase.startsWith('eden_');
    if (!isEden && phase !== 'off') ensureCreationStage()?.setPhase(phase as CreationMapPhase);
    else creationStage?.setPhase('off');
    if (isEden) ensureEdenStage()?.setPhase(phase as EdenMapPhase);
    else edenStage?.setPhase('off');
  };

  return {
    syncCreationPhase,
    buildStageRuntime,
    applyActToMountedStage,
    mountLayer: (host) => {
      triggerRepaint = () => {
        if (!host.isDisposed()) host.map.triggerRepaint();
      };
      const env = createAnchorBuildEnvironment();
      anchorEnv = env;
      stageCtx = {
        env: {
          texLoader: env.texLoader,
          shadowTex: env.shadowTex,
          groundPadTex: env.groundPadTex,
          spriteTint: env.palette.spriteTint,
          onTextureReady: () => {
            if (!host.isDisposed()) host.map.triggerRepaint();
          },
        },
        sunColor: env.sunColor,
        hemiSky: env.hemiSky,
        hemiGround: env.hemiGround,
      };
      host.onMounted(stageCtx, env);
      syncCreationPhase(host.getCreationPhase());

      const customLayer = createBibleThreeCustomLayer({
        map: host.map,
        isDisposed: host.isDisposed,
        getZoom: () => host.map.getZoom(),
        getCurrentEra: host.getCurrentEra,
        getTimelineStop: host.getTimelineStop,
        getBasemapStyle: host.getBasemapStyle,
        getChapterFocusIds: host.getChapterFocusIds,
        getCreationPhase: host.getCreationPhase,
        getAnimStartMs: host.getAnimStartMs,
        getAnchorBuildEnv: () => anchorEnv,
        getGenericCache: host.getGenericCache,
        getMountedStage: host.getMountedStage,
        getCreationStage: () => creationStage,
        ensureCreationStage,
        getEdenStage: () => edenStage,
        ensureEdenStage,
        onSetRenderer: host.onSetRenderer,
        onSetAnchorRuntimes: host.onSetAnchorRuntimes,
        getAnchorRuntimes: host.getAnchorRuntimes,
        isViewportOccluded: host.isViewportOccluded,
        isActiveMotionWindow: host.isActiveMotionWindow,
        isShowcaseClean: host.isShowcaseClean,
        renderVoyageVehicle: host.renderVoyageVehicle,
      });
      host.map.addLayer(customLayer);
      // 地名、路线名画在 3D 之上，不被城墙建筑挡住（D-386）
      raiseLabelsAboveThree(host.map);
      host.map.once('idle', () => raiseLabelsAboveThree(host.map));
    },
    dispose: () => {
      disposed = true;
      triggerRepaint = null;
      creationStage?.dispose();
      creationStage = null;
      edenStage?.dispose();
      edenStage = null;
      anchorEnv = null;
      stageCtx = null;
    },
  };
}
