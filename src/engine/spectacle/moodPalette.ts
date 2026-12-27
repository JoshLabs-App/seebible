import * as THREE from 'three';
import type { SpecialMoodId } from '../../data/specials/types';

export interface SpecialMoodPalette {
  id: SpecialMoodId;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  foam: THREE.Color;
  rock: THREE.Color;
  accent: THREE.Color;
}

export interface SpecialRainbowTokens {
  bands: THREE.Color[];
}

export interface SpecialLookDevLock {
  toneMapping: THREE.ToneMapping;
  exposureMin: number;
  exposureMax: number;
  maxDirectionalIntensity: number;
}

export const SPECIAL_LOOK_DEV_LOCK: SpecialLookDevLock = {
  toneMapping: THREE.ACESFilmicToneMapping,
  exposureMin: 0.90,
  exposureMax: 1.14,
  maxDirectionalIntensity: 2.2,
};

function cssTokenToKebab(id: SpecialMoodId): string {
  return id.replace(/_/g, '-');
}

function readColorVar(cs: CSSStyleDeclaration, varName: string): THREE.Color {
  const raw = cs.getPropertyValue(varName).trim();
  const c = new THREE.Color();
  if (raw) {
    c.set(raw);
  }
  return c;
}

export function readMoodPaletteFromTokens(id: SpecialMoodId): SpecialMoodPalette {
  const cs = getComputedStyle(document.documentElement);
  const k = cssTokenToKebab(id);
  const prefix = `--sp-mood-${k}`;
  return {
    id,
    skyTop: readColorVar(cs, `${prefix}-sky-top`),
    skyHorizon: readColorVar(cs, `${prefix}-sky-horizon`),
    fog: readColorVar(cs, `${prefix}-fog`),
    sun: readColorVar(cs, `${prefix}-sun`),
    hemiSky: readColorVar(cs, `${prefix}-hemi-sky`),
    hemiGround: readColorVar(cs, `${prefix}-hemi-ground`),
    waterDeep: readColorVar(cs, `${prefix}-water-deep`),
    waterShallow: readColorVar(cs, `${prefix}-water-shallow`),
    foam: readColorVar(cs, `${prefix}-foam`),
    rock: readColorVar(cs, `${prefix}-rock`),
    accent: readColorVar(cs, `${prefix}-accent`),
  };
}

export function readAllMoodPalettes(): Record<SpecialMoodId, SpecialMoodPalette> {
  return {
    primeval_dawn: readMoodPaletteFromTokens('primeval_dawn'),
    eden_morning: readMoodPaletteFromTokens('eden_morning'),
    deluge_slate: readMoodPaletteFromTokens('deluge_slate'),
    exodus_amber_night: readMoodPaletteFromTokens('exodus_amber_night'),
    wilderness_ochre: readMoodPaletteFromTokens('wilderness_ochre'),
    carmel_ember: readMoodPaletteFromTokens('carmel_ember'),
    galilee_mist: readMoodPaletteFromTokens('galilee_mist'),
    patmos_gold: readMoodPaletteFromTokens('patmos_gold'),
  };
}

export function readRainbowColorsFromTokens(): SpecialRainbowTokens {
  const cs = getComputedStyle(document.documentElement);
  return {
    bands: [1, 2, 3, 4, 5, 6].map((n) => readColorVar(cs, `--sp-rainbow-${n}`)),
  };
}

export function lerpMoodPalette(
  out: SpecialMoodPalette,
  a: SpecialMoodPalette,
  b: SpecialMoodPalette,
  t: number,
): void {
  const k = Math.max(0, Math.min(1, t));
  out.id = k < 0.5 ? a.id : b.id;
  out.skyTop.copy(a.skyTop).lerp(b.skyTop, k);
  out.skyHorizon.copy(a.skyHorizon).lerp(b.skyHorizon, k);
  out.fog.copy(a.fog).lerp(b.fog, k);
  out.sun.copy(a.sun).lerp(b.sun, k);
  out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, k);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, k);
  out.waterDeep.copy(a.waterDeep).lerp(b.waterDeep, k);
  out.waterShallow.copy(a.waterShallow).lerp(b.waterShallow, k);
  out.foam.copy(a.foam).lerp(b.foam, k);
  out.rock.copy(a.rock).lerp(b.rock, k);
  out.accent.copy(a.accent).lerp(b.accent, k);
}
