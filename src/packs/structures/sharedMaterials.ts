/**
 * 圣经建筑 3D 共享程序化纹理与 PBR 材质库（零外部贴图请求、100% 令牌色板驱动）
 */

import * as THREE from 'three';
import type { ArchColorPalette } from '../../engine/BiblicalStructures3D';

export function createWovenTapestryTexture(
  pal: ArchColorPalette,
  withCherubMotif: boolean,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const linenCss = pal.linen.getStyle();
  const blueCss = pal.blue.getStyle();
  const purpleCss = pal.purple.getStyle();
  const scarletCss = pal.scarlet.getStyle();
  const goldCss = pal.gold.getStyle();

  ctx.fillStyle = linenCss;
  ctx.fillRect(0, 0, 256, 256);

  const stripes = [blueCss, linenCss, purpleCss, linenCss, scarletCss, linenCss, blueCss, purpleCss];
  const sw = 256 / stripes.length;
  stripes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * sw, 0, sw, 256);
  });

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = linenCss;
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  if (withCherubMotif) {
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = goldCss;
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 3; row++) {
      const cy = 48 + row * 80;
      for (let col = 0; col < 3; col++) {
        const cx = 44 + col * 84;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy + 4);
        ctx.quadraticCurveTo(cx - 12, cy - 18, cx, cy - 4);
        ctx.quadraticCurveTo(cx + 12, cy - 18, cx + 24, cy + 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx, cy + 16);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createAshlarStoneTexture(
  base: THREE.Color,
  shade: THREE.Color,
  rows = 8,
  cols = 4,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, 256, 256);

  const rh = 256 / rows;
  const cw = 256 / cols;
  const tmp = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const jitter = (((r * 17 + c * 31) & 15) / 15) * 0.22;
      tmp.copy(base).lerp(shade, jitter);
      ctx.fillStyle = tmp.getStyle();
      ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }

  ctx.strokeStyle = shade.getStyle();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rh);
    ctx.lineTo(256, r * rh);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWoodPlankTexture(base: THREE.Color, dark: THREE.Color): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, 256, 256);

  const tmp = new THREE.Color();
  for (let i = 0; i < 12; i++) {
    const y = (i / 12) * 256;
    const h = 256 / 12;
    tmp.copy(base).lerp(dark, ((i * 7) % 5) * 0.08);
    ctx.fillStyle = tmp.getStyle();
    ctx.fillRect(0, y + 1, 256, h - 2);
  }
  ctx.strokeStyle = dark.getStyle();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const y = (i / 12) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface MaterialKit {
  gold: THREE.MeshStandardMaterial;
  goldBright: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  bronzeDark: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  linen: THREE.MeshStandardMaterial;
  tapestry: THREE.MeshStandardMaterial;
  tapestryVeil: THREE.MeshStandardMaterial;
  goatHair: THREE.MeshStandardMaterial;
  ramSkin: THREE.MeshStandardMaterial;
  badgerSkin: THREE.MeshStandardMaterial;
  acacia: THREE.MeshStandardMaterial;
  cedar: THREE.MeshStandardMaterial;
  pitch: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  limestoneShade: THREE.MeshStandardMaterial;
  basalt: THREE.MeshStandardMaterial;
  ember: THREE.MeshStandardMaterial;
  smoke: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  shekinah: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialKit(pal: ArchColorPalette): MaterialKit {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const tapestryTex = createWovenTapestryTexture(pal, true);
  if (tapestryTex) track(tapestryTex);
  const stoneTex = createAshlarStoneTexture(pal.limestone, pal.limestoneShade, 8, 4);
  if (stoneTex) {
    stoneTex.repeat.set(3, 2);
    track(stoneTex);
  }
  const basaltTex = createAshlarStoneTexture(pal.basalt, pal.pitch, 6, 4);
  if (basaltTex) {
    basaltTex.repeat.set(2.5, 1.5);
    track(basaltTex);
  }
  const woodTex = createWoodPlankTexture(pal.cedar, pal.acacia);
  if (woodTex) {
    woodTex.repeat.set(2, 2);
    track(woodTex);
  }

  return {
    gold: track(new THREE.MeshStandardMaterial({ color: pal.gold, metalness: 0.86, roughness: 0.24 })),
    goldBright: track(
      new THREE.MeshStandardMaterial({
        color: pal.goldBright,
        emissive: pal.gold,
        emissiveIntensity: 0.16,
        metalness: 0.9,
        roughness: 0.18,
      }),
    ),
    bronze: track(new THREE.MeshStandardMaterial({ color: pal.bronze, metalness: 0.78, roughness: 0.34 })),
    bronzeDark: track(new THREE.MeshStandardMaterial({ color: pal.bronzeDark, metalness: 0.72, roughness: 0.44 })),
    silver: track(new THREE.MeshStandardMaterial({ color: pal.silver, metalness: 0.86, roughness: 0.22 })),
    linen: track(
      new THREE.MeshStandardMaterial({ color: pal.linen, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide }),
    ),
    tapestry: track(
      new THREE.MeshStandardMaterial({
        color: pal.linen,
        map: tapestryTex ?? undefined,
        roughness: 0.82,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
    ),
    tapestryVeil: track(
      new THREE.MeshStandardMaterial({
        color: pal.linen,
        map: tapestryTex ?? undefined,
        roughness: 0.8,
        metalness: 0.08,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
      }),
    ),
    goatHair: track(
      new THREE.MeshStandardMaterial({ color: pal.goatHair, roughness: 0.95, metalness: 0.02, side: THREE.DoubleSide }),
    ),
    ramSkin: track(
      new THREE.MeshStandardMaterial({ color: pal.ramSkin, roughness: 0.84, metalness: 0.04, side: THREE.DoubleSide }),
    ),
    badgerSkin: track(
      new THREE.MeshStandardMaterial({ color: pal.badgerSkin, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide }),
    ),
    acacia: track(
      new THREE.MeshStandardMaterial({ color: pal.acacia, map: woodTex ?? undefined, roughness: 0.78, metalness: 0.05 }),
    ),
    cedar: track(
      new THREE.MeshStandardMaterial({ color: pal.cedar, map: woodTex ?? undefined, roughness: 0.74, metalness: 0.06 }),
    ),
    pitch: track(
      new THREE.MeshStandardMaterial({ color: pal.pitch, map: woodTex ?? undefined, roughness: 0.68, metalness: 0.08 }),
    ),
    limestone: track(
      new THREE.MeshStandardMaterial({ color: pal.limestone, map: stoneTex ?? undefined, roughness: 0.84, metalness: 0.03 }),
    ),
    limestoneShade: track(
      new THREE.MeshStandardMaterial({
        color: pal.limestoneShade,
        map: stoneTex ?? undefined,
        roughness: 0.88,
        metalness: 0.03,
      }),
    ),
    basalt: track(
      new THREE.MeshStandardMaterial({ color: pal.basalt, map: basaltTex ?? undefined, roughness: 0.9, metalness: 0.04 }),
    ),
    ember: track(
      new THREE.MeshStandardMaterial({ color: pal.ember, emissive: pal.ember, emissiveIntensity: 1.4, roughness: 0.4 }),
    ),
    smoke: track(
      new THREE.MeshStandardMaterial({
        color: pal.smoke,
        transparent: true,
        opacity: 0.34,
        roughness: 1,
        depthWrite: false,
      }),
    ),
    water: track(new THREE.MeshStandardMaterial({ color: pal.water, roughness: 0.14, metalness: 0.28 })),
    shekinah: track(
      new THREE.MeshBasicMaterial({ color: pal.goldBright, transparent: true, opacity: 0.24, depthWrite: false }),
    ),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
