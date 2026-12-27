import type { RefObject } from 'preact';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import {
  altarStonesBuilt,
  athensAltarFocused,
  creationDayStep,
  exodusNightFire,
  galileeStormCalm,
  patmosLampsLit,
  rankOrderState,
  sevenBowsCount,
  templeGloryActive,
} from '../../state/worldSignals';

export interface WorldStageActions {
  jumpToVerse: (v: number, seekAudio?: boolean) => void;
  toggleRanks: () => void;
  stepBow: () => void;
  buildAltarStone: () => void;
  stepCreationDay: () => void;
  toggleExodusPillar: () => void;
  toggleTempleGlory: () => void;
  togglePatmosLamps: () => void;
  toggleGalileeStorm: () => void;
  stepGalileeBoat: () => void;
  toggleAthensAltar: () => void;
}

export function createWorldStageActions(
  worldRef: RefObject<BibleWorldScene | null>,
  jumpToVerse: (v: number, seekAudio?: boolean) => void,
): WorldStageActions {
  return {
    jumpToVerse,
    toggleRanks: () => {
      const world = worldRef.current;
      if (!world) return;
      rankOrderState.value = world.toggleRankOrder();
      world.flyToLandmark('penuel_jabbok');
    },
    stepBow: () => {
      const world = worldRef.current;
      if (!world) return;
      if (sevenBowsCount.value >= 7) {
        world.resetSevenBows();
        sevenBowsCount.value = 0;
        return;
      }
      const next = world.stepSevenBows();
      sevenBowsCount.value = next;
      if (next === 7) jumpToVerse(4, false);
    },
    buildAltarStone: () => {
      const world = worldRef.current;
      if (!world) return;
      altarStonesBuilt.value = world.addAltarStone();
      world.flyToLandmark('shechem');
    },
    stepCreationDay: () => {
      if (worldRef.current) creationDayStep.value = worldRef.current.stepCreationDay();
    },
    toggleExodusPillar: () => {
      const world = worldRef.current;
      if (!world) return;
      exodusNightFire.value = world.toggleExodusPillar();
      world.flyToLandmark('sinai_tabernacle');
    },
    toggleTempleGlory: () => {
      const world = worldRef.current;
      if (!world) return;
      templeGloryActive.value = world.toggleTempleGlory();
      world.flyToLandmark('solomon_temple_main');
    },
    togglePatmosLamps: () => {
      const world = worldRef.current;
      if (!world) return;
      patmosLampsLit.value = world.togglePatmosLamps();
      world.flyToLandmark('seven_lampstands');
    },
    toggleGalileeStorm: () => {
      const world = worldRef.current;
      if (!world) return;
      galileeStormCalm.value = world.toggleGalileeStorm();
      world.flyToLandmark('galilee_midlake');
    },
    stepGalileeBoat: () => {
      const world = worldRef.current;
      if (!world) return;
      const nextProg = world.stepGalileeBoat();
      world.flyToLandmark(nextProg >= 0.6 ? 'galilee_midlake' : 'capernaum_shore');
    },
    toggleAthensAltar: () => {
      if (worldRef.current) athensAltarFocused.value = worldRef.current.toggleAthensAltarView();
    },
  };
}
