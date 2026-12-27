/**
 * 3D 实景锚点基础材质、立牌精灵、羽化土石底盘与 GPU InstancedMesh 群体原语
 */

import * as THREE from 'three';
import type * as maplibregl from 'maplibre-gl';
import {
  type AnchorBuildContext,
  type AnchorPalette,
} from './typesAndTargets';
import { readSceneTokenColor as readTokenColor } from './sceneTokens';

interface SharedSpriteTex {
  tex: THREE.Texture;
  loaded: boolean;
  listeners: Array<() => void>;
}

const spriteTexCacheByLoader = new WeakMap<THREE.TextureLoader, Map<string, SharedSpriteTex>>();

function loadSharedSpriteTexture(ctx: AnchorBuildContext, cleanUrl: string): THREE.Texture {
  let cache = spriteTexCacheByLoader.get(ctx.texLoader);
  if (!cache) {
    cache = new Map();
    spriteTexCacheByLoader.set(ctx.texLoader, cache);
  }
  const hit = cache.get(cleanUrl);
  if (hit) {
    if (!hit.loaded) hit.listeners.push(ctx.onTextureReady);
    return hit.tex;
  }
  const entry: SharedSpriteTex = { tex: null as unknown as THREE.Texture, loaded: false, listeners: [ctx.onTextureReady] };
  entry.tex = ctx.texLoader.load(cleanUrl, () => {
    entry.loaded = true;
    for (const fn of entry.listeners.splice(0)) fn();
  });
  entry.tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(cleanUrl, entry);
  return entry.tex;
}

export function isAnchorWithinViewport(
  map: maplibregl.Map,
  lat: number,
  lon: number,
  zoom: number,
  maxDistSq: number,
): boolean {
  const c = map.getCenter();
  if ((lat - c.lat) ** 2 + (lon - c.lng) ** 2 >= maxDistSq) return false;
  if (zoom < 11.2) return true;
  try {
    const b = map.getBounds();
    const south = b.getSouth();
    const north = b.getNorth();
    const west = b.getWest();
    const east = b.getEast();
    const padLat = Math.max(0.035, (north - south) * 0.45);
    const padLng = Math.max(0.035, (east - west) * 0.45);
    return lat >= south - padLat && lat <= north + padLat && lon >= west - padLng && lon <= east + padLng;
  } catch {
    return true;
  }
}

export function readAnchorPalette(): AnchorPalette {
  const c = (name: string) => new THREE.Color(readTokenColor(name));
  return {
    limestone: c('--arch-limestone'),
    limestoneShade: c('--arch-limestone-shade'),
    basalt: c('--arch-basalt'),
    gold: c('--arch-gold'),
    cedar: c('--arch-cedar'),
    olive: c('--world-riparian-lush'),
    rockDeep: c('--world-rock-deep'),
    spriteTint: c('--world-sprite-tint'),
    groundSand: readTokenColor('--world-rock-sand'),
    groundOchre: readTokenColor('--world-rock-ochre'),
    basaltCss: readTokenColor('--arch-basalt'),
    stoneHighlightCss: readTokenColor('--arch-limestone-shade'),
    shadowCore: readTokenColor('--world-shadow-core'),
    shadowMid: readTokenColor('--world-shadow-mid'),
    shadowEdge: readTokenColor('--world-shadow-edge'),
  };
}

export function createSoftShadowTexture(p: AnchorPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    grad.addColorStop(0, p.shadowCore);
    grad.addColorStop(0.55, p.shadowMid);
    grad.addColorStop(1, p.shadowEdge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 方案 2 核心：程序化生成径向羽化古土石过渡底盘，消除建筑与地形的“浮贴感”
 */
export function createBlendedGroundTexture(p: AnchorPalette): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, p.groundSand);
    grad.addColorStop(0.55, p.groundOchre);
    grad.addColorStop(1, p.shadowEdge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 180; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = Math.sqrt(i / 180) * 96;
      const x = 128 + Math.cos(angle) * r;
      const y = 128 + Math.sin(angle) * r;
      ctx.fillStyle = i % 2 === 0 ? p.stoneHighlightCss : p.basaltCss;
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 程序化生成古玄武岩石块砌缝码头纹理（替代生硬灰方块）
 */
export function createStonePierTexture(p: AnchorPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = p.basaltCss;
    ctx.fillRect(0, 0, 128, 256);
    const rows = 14;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 18;
      for (let c = -1; c < 4; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? p.stoneHighlightCss : p.groundOchre;
        ctx.globalAlpha = (r + c) % 2 === 0 ? 0.22 : 0.12;
        ctx.fillRect(c * 36 + offset + 2, r * rowH + 2, 32, rowH - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 确定性伪随机（确保千只牲畜与 400 家丁布局每次加载 100% 稳定可复现）
 */
export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * GPU InstancedMesh 批量渲染百人/千畜高清精灵群（1 种动物/壮丁仅 1 次 Draw Call，满帧不卡）
 */
export function addInstancedSpriteCrowd(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  url: string,
  baseWidth: number,
  baseHeight: number,
  items: Array<{ x: number; y: number; z: number; sx: number; sy: number }>,
): void {
  if (items.length === 0) return;
  const tex = loadSharedSpriteTexture(ctx, url);

  const geo = new THREE.PlaneGeometry(baseWidth, baseHeight);
  geo.translate(0, baseHeight * 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.22,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: ctx.palette.spriteTint,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.frustumCulled = false;

  const stored = items.map((it) => ({ ...it, baseY: it.y }));
  const dummy = new THREE.Object3D();
  stored.forEach((it, idx) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(it.sx, it.sy, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;

  parent.add(mesh);
  ctx.crowds.push({ mesh, items: stored, lastBearingRad: Number.NaN, dirtyTerrain: true });
}

export function addBlendedGroundPad(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  width: number,
  depth: number,
  x: number,
  z: number,
  opacity = 0.72,
): void {
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    map: ctx.groundPadTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.04, z);
  parent.add(mesh);
}

export function addSpriteBillboard(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  url: string,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  shadowScale = 0.56,
): THREE.Group {
  const holder = new THREE.Group();
  const cleanUrl = url.includes('/sprites/scenes/') ? `${url}?v=clean3` : url;
  const tex = loadSharedSpriteTexture(ctx, cleanUrl);

  const geo = new THREE.PlaneGeometry(width, height);
  geo.translate(0, height * 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.16,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: ctx.palette.spriteTint,
  });
  const mesh = new THREE.Mesh(geo, mat);
  holder.add(mesh);

  if (shadowScale > 0) {
    const shGeo = new THREE.PlaneGeometry(width * shadowScale, width * shadowScale * 0.44);
    shGeo.rotateX(-Math.PI * 0.5);
    const shMat = new THREE.MeshBasicMaterial({
      map: ctx.shadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.position.y = 0.08;
    holder.add(shMesh);
  }

  holder.position.set(x, y, z);
  holder.userData.baseY = y;
  parent.add(holder);
  ctx.billboards.push(holder);
  return holder;
}

export function addOliveTrees(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  spots: Array<[number, number, number]>,
): void {
  const trunkMat = new THREE.MeshStandardMaterial({ color: ctx.palette.rockDeep, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: ctx.palette.olive, roughness: 0.88 });
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.46, 2.0, 6);
  trunkGeo.translate(0, 1.0, 0);
  const crownGeo = new THREE.DodecahedronGeometry(1.9, 1);
  crownGeo.scale(1.15, 0.72, 1.15);

  for (const [x, z, sc] of spots) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = 2.5;
    tree.add(trunk, crown);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(sc);
    parent.add(tree);
  }
}
