/**
 * 通用无缝地球舞台导演（StageDirector）
 *
 * 将「30m 真实地球舞台」与「章节剧本（StageManifest）」彻底解耦：
 * - 根据 ChapterCartridge.stage 动态拼装可复用古近东道具（黑帐棚、石圈水井、橡树、石坛）、演员精灵与牧群；
 * - 支持同一章内多幕剧情（ChapterAct.actorMoves）平滑插值走位，无需重载 3D 场景。
 */

import * as THREE from 'three';
import { addWorldSunRig } from './seamless/worldSunRig';
import type {
  ChapterAct,
  ClothingEraStage,
  StageActorSpec,
  StageManifest,
  StagePropKind,
} from '../cartridges/types';
import { resolvePersonSprite } from '../data/personAssets';
import { shouldFlipSprite } from '../data/person-assets/spriteFacing';

/** 人物立像只在媒体栏展示，地图里不再显示（JOSHUA 2026-12-06） */
const SHOW_ACTORS_ON_MAP = false;

export interface StagePropAssets {
  spriteUrl: string;
  shadowScale: number;
}

const PROP_SPRITE_MAP: Record<StagePropKind, StagePropAssets> = {
  patriarch_tent: { spriteUrl: '/sprites/nomad_tent_black.webp', shadowScale: 0.62 },
  shepherd_tent: { spriteUrl: '/sprites/shepherd_tent_side.webp', shadowScale: 0.58 },
  stone_well: { spriteUrl: '/sprites/genesis/stone_well.webp', shadowScale: 0.52 },
  stone_altar: { spriteUrl: '/sprites/stone_altar.webp', shadowScale: 0.54 },
  sacred_oak: { spriteUrl: '/sprites/sacred_oak.webp', shadowScale: 0.6 },
  covenant_pillar: { spriteUrl: '/sprites/covenant_pillar.webp', shadowScale: 0.45 },
};

export interface StageActorRuntime {
  spec: StageActorSpec;
  holder: THREE.Group;
  spriteMesh: THREE.Mesh;
  resolvedUrl: string;
  targetX: number;
  targetZ: number;
  targetVisible: boolean;
}

export interface StageCrowdItem {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  baseY: number;
}

export interface StageCrowdRuntime {
  mesh: THREE.InstancedMesh;
  items: StageCrowdItem[];
  lastBearingRad: number;
  dirtyTerrain: boolean;
}

export interface StageBuildEnv {
  texLoader: THREE.TextureLoader;
  shadowTex: THREE.Texture;
  groundPadTex: THREE.Texture;
  spriteTint: THREE.Color;
  onTextureReady: () => void;
}

export interface MountedStageRuntime {
  manifest: StageManifest;
  scene: THREE.Scene;
  root: THREE.Group;
  billboards: THREE.Object3D[];
  crowds: StageCrowdRuntime[];
  actors: Map<string, StageActorRuntime>;
  lastTerrainSampleZoom: number;
  lastTerrainSampleTime: number;
  step?: (nowMs: number) => boolean;
  setFocusVerse?: (verse: number) => void;
  dispose?: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createBillboardNode(
  env: StageBuildEnv,
  url: string,
  size: number,
  x: number,
  z: number,
  shadowScale: number,
  flipX = false,
): { holder: THREE.Group; spriteMesh: THREE.Mesh } {
  const holder = new THREE.Group();
  const tex = env.texLoader.load(url, () => env.onTextureReady());
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.PlaneGeometry(size, size);
  geo.translate(0, size * 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.16,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: env.spriteTint,
  });
  const spriteMesh = new THREE.Mesh(geo, mat);
  spriteMesh.scale.x = flipX ? -1 : 1;
  holder.add(spriteMesh);

  if (shadowScale > 0) {
    const shGeo = new THREE.PlaneGeometry(size * shadowScale, size * shadowScale * 0.44);
    shGeo.rotateX(-Math.PI * 0.5);
    const shMat = new THREE.MeshBasicMaterial({
      map: env.shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.position.y = 0.08;
    holder.add(shMesh);
  }

  holder.position.set(x, 0, z);
  holder.userData.baseY = 0;
  return { holder, spriteMesh };
}

/** 立牌头顶的名牌（颜色取自设计令牌，随立牌一起朝向镜头） */
function createNameTag(text: string, actorSize: number): THREE.Mesh {
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue('--bg-sheet').trim();
  const fg = styles.getPropertyValue('--text-primary').trim();
  const border = styles.getPropertyValue('--accent-ochre').trim();
  const canvas = document.createElement('canvas');
  const fontPx = 52;
  const pad = 26;
  const ctx = canvas.getContext('2d');
  const font = `700 ${fontPx}px ${styles.getPropertyValue('--font-sans-body').trim() || 'sans-serif'}`;
  let textW = fontPx * text.length;
  if (ctx) {
    ctx.font = font;
    textW = ctx.measureText(text).width;
  }
  canvas.width = Math.ceil(textW + pad * 2);
  canvas.height = fontPx + pad;
  const c2 = canvas.getContext('2d');
  if (c2) {
    const r = canvas.height / 2;
    c2.beginPath();
    c2.roundRect(3, 3, canvas.width - 6, canvas.height - 6, r);
    c2.fillStyle = bg;
    c2.fill();
    c2.lineWidth = 5;
    c2.strokeStyle = border;
    c2.stroke();
    c2.font = font;
    c2.fillStyle = fg;
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const h = actorSize * 0.24;
  const w = (h * canvas.width) / canvas.height;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  mesh.position.y = actorSize * 1.04 + h * 0.5;
  mesh.renderOrder = 10;
  return mesh;
}

export function buildStageRuntime(
  manifest: StageManifest,
  env: StageBuildEnv,
  sunColor: THREE.ColorRepresentation,
  hemiSky: THREE.ColorRepresentation,
  hemiGround: THREE.ColorRepresentation,
  eraStage: ClothingEraStage = 'stage2_patriarch_wool',
): MountedStageRuntime {
  const scene = new THREE.Scene();
  addWorldSunRig(scene, sunColor, hemiSky, hemiGround);

  const root = new THREE.Group();
  const billboards: THREE.Object3D[] = [];
  const crowds: StageCrowdRuntime[] = [];
  const actors = new Map<string, StageActorRuntime>();

  // 1. 径向羽化古土石基底
  const [padW, padD] = manifest.groundPadSize ?? [52, 40];
  const padGeo = new THREE.PlaneGeometry(padW, padD);
  padGeo.rotateX(-Math.PI * 0.5);
  const padMat = new THREE.MeshBasicMaterial({
    map: env.groundPadTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(0, 0.04, 0);
  root.add(padMesh);

  // 2. 通用道具原语（帐棚、水井、橡树、石坛）
  for (const prop of manifest.props) {
    const meta = PROP_SPRITE_MAP[prop.kind];
    const { holder: node } = createBillboardNode(
      env,
      prop.spriteUrl ?? meta.spriteUrl,
      prop.size,
      prop.x,
      prop.z,
      meta.shadowScale,
    );
    root.add(node);
    billboards.push(node);
  }

  // 3. 演员立牌（多人同场自动面向中心「相向站立」，支持多幕走位与标准人物注册表解析）
  const visibleActors = manifest.actors.filter((a) => a.visible !== false);
  const centerX =
    visibleActors.length >= 2
      ? visibleActors.reduce((sum, a) => sum + a.x, 0) / visibleActors.length
      : 0;
  for (const actor of manifest.actors) {
    const resolvedUrl = actor.personId
      ? resolvePersonSprite(actor.personId, eraStage, {
          lifeStage: actor.lifeStage,
          variantId: actor.variantId,
          pose: actor.pose,
        }).spriteUrl
      : actor.spriteUrl;
    const autoFlip =
      actor.flipX !== undefined
        ? actor.flipX
        : visibleActors.length >= 2 && Math.abs(actor.x - centerX) > 0.8
          ? shouldFlipSprite(resolvedUrl, actor.x < centerX ? 'right' : 'left')
          : false;
    const { holder, spriteMesh } = createBillboardNode(
      env,
      resolvedUrl,
      actor.size,
      actor.x,
      actor.z,
      0.44,
      autoFlip,
    );
    if (manifest.nameTags && actor.label) holder.add(createNameTag(actor.label, actor.size));
    // 人物已在媒体栏展示，地图里不再立人物像（JOSHUA 2026-12-06）
    holder.visible = SHOW_ACTORS_ON_MAP && actor.visible !== false;
    root.add(holder);
    billboards.push(holder);
    actors.set(actor.id, {
      spec: actor,
      holder,
      spriteMesh,
      resolvedUrl,
      targetX: actor.x,
      targetZ: actor.z,
      targetVisible: actor.visible !== false,
    });
  }

  // 4. 可选牲畜群（GPU InstancedMesh 1 Draw Call）
  if (manifest.herds?.length) {
    const rand = seededRand(2701);
    for (const herd of manifest.herds) {
      const tex = env.texLoader.load(herd.spriteUrl, () => env.onTextureReady());
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.PlaneGeometry(herd.size, herd.size);
      geo.translate(0, herd.size * 0.5, 0);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.22,
        side: THREE.DoubleSide, forceSinglePass: true,
        color: env.spriteTint,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, herd.count);
      mesh.frustumCulled = false;

      const items: StageCrowdItem[] = [];
      const dummy = new THREE.Object3D();
      for (let i = 0; i < herd.count; i++) {
        const a = rand() * Math.PI * 2;
        const rad = Math.sqrt(rand());
        const sc = 0.86 + rand() * 0.24;
        const x = herd.cx + Math.cos(a) * herd.rx * rad;
        const z = herd.cz + Math.sin(a) * herd.rz * rad;
        items.push({ x, y: 0, z, sx: sc, sy: sc, baseY: 0 });
        dummy.position.set(x, 0, z);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      root.add(mesh);
      crowds.push({ mesh, items, lastBearingRad: Number.NaN, dirtyTerrain: true });
    }
  }

  scene.add(root);
  return {
    manifest,
    scene,
    root,
    billboards,
    crowds,
    actors,
    lastTerrainSampleZoom: -1,
    lastTerrainSampleTime: 0,
  };
}

export function applyActToMountedStage(stage: MountedStageRuntime, act: ChapterAct): void {
  if (!act.actorMoves) return;
  for (const [actorId, move] of Object.entries(act.actorMoves)) {
    const actor = stage.actors.get(actorId);
    if (!actor) continue;
    actor.targetX = move.x;
    actor.targetZ = move.z;
    actor.targetVisible = move.visible !== false;
    actor.holder.visible = SHOW_ACTORS_ON_MAP && actor.targetVisible;
  }
  const vis = [...stage.actors.values()].filter((a) => a.targetVisible);
  if (vis.length >= 2) {
    const cx = vis.reduce((s, a) => s + a.targetX, 0) / vis.length;
    for (const a of vis) {
      if (a.spec.flipX !== undefined || Math.abs(a.targetX - cx) <= 0.8) continue;
      const flip = shouldFlipSprite(a.resolvedUrl, a.targetX < cx ? 'right' : 'left');
      a.spriteMesh.scale.x = flip ? -1 : 1;
    }
  }
}

/**
 * 逐帧平滑走位插值：返回 true 表示仍在移动，需要继续触发地图重绘
 */
export function stepStageActors(stage: MountedStageRuntime): boolean {
  let moving = false;
  for (const actor of stage.actors.values()) {
    const dx = actor.targetX - actor.holder.position.x;
    const dz = actor.targetZ - actor.holder.position.z;
    if (Math.abs(dx) > 0.04 || Math.abs(dz) > 0.04) {
      actor.holder.position.x += dx * 0.14;
      actor.holder.position.z += dz * 0.14;
      moving = true;
    } else if (dx !== 0 || dz !== 0) {
      actor.holder.position.x = actor.targetX;
      actor.holder.position.z = actor.targetZ;
    }
  }
  return moving;
}
