/**
 * 耶路撒冷城中「过日子的人」（D-357，对标《帝国时代 2》城里有人在过日子，不只是走路）
 * - 数据真源：jerusalemCityLifeSpec.ts（出处 / 时代 / footprint 防穿模由 check:cities 把关）。
 * - 人：两张按时代烘焙的立牌图集各 1 个 InstancedMesh（每人一格、轻度染色、身高随机、坐姿裁下半身）
 *   + 面朝摊位的买家用 8 向图集 3 个 InstancedMesh；动作只用小幅缩放 / 摆动 / 位移表达（呼吸、点头、前倾、蹦跳、绕圈追跑）。
 * - 动物：驴（身 + 可摆的头）、山羊、狗、鸽子各 1 个 InstancedMesh；静态道具按时代 ≤3 个 Mesh；脚影 1 个。
 * - 全部确定性动画（按索引取相位，不每帧随机）；远景 tActive=0 时定格，跟随现有休眠。
 */

import * as THREE from 'three';
import { type AnchorBuildContext } from '../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { computeEightDirCell, patchInstancedDirectionalMaterial } from '../../spectacle/directionalSpriteSheet';
import { loadCityTexture } from './cityTextureCache';
import { PERSON_FOOT_SHADOW_OPACITY } from './livingCityPrimitives';
import { buildMarketAoe } from './judeanCompoundKit';
import { buildDonkeyHeadGeometry, buildPackDonkeyGeometry, DONKEY_HEAD_PIVOT, mergeTinted, part } from './livingCityGeo';
import type { CityEraPhase } from './livingCityTypes';
import {
  CITY_LIFE_ATLAS,
  CITY_LIFE_DIR8,
  JERUSALEM_CITY_LIFE,
  LIFE_ROLE_HEIGHT,
  type CityLifeScene,
  type LifeAnimal,
  type LifePose,
  type LifeProp,
} from './jerusalemCityLifeSpec';

/** 真实地形贴地：at(x, z) 返回该点站立面本地 y（平台上取平台顶面）；version 变了就重贴静态道具 */
export interface CityLifeGround {
  at: (x: number, z: number) => number;
  version: number;
}

export interface CityLifeHandle {
  group: THREE.Group;
  /** ground 不给时按场景 baseY 摆（旧沙盘）；给了就逐人逐物贴真实地形（真实比例新城） */
  update: (tActive: number, bearingRad: number, phase: CityEraPhase, ground?: CityLifeGround) => void;
}

type Eras = CityEraPhase[];
type MeshKey = 'ot' | 'nt' | 'man' | 'woman' | 'elder';

interface PersonInst {
  mesh: MeshKey;
  slot: number;
  eras: Eras;
  x: number;
  y: number;
  z: number;
  /** 可见部分的高（坐姿只露上半身） */
  h: number;
  w: number;
  pose: LifePose;
  faceX: number;
  faceZ: number;
  ph: number;
  /** 所在场景的 baseY（贴真实地形时减掉再加地面高） */
  b: number;
  /** 场景尺寸倍数（CITY_LIFE_FIGURE_SCALE） */
  s: number;
  ring?: { cx: number; cz: number; r: number; a0: number };
}

interface Slotted {
  mesh: THREE.InstancedMesh;
  eras: Eras[];
}

const dummy = new THREE.Object3D();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const ATLAS_INSET = 0.004;
/** 坐姿 / 推磨 / 乞讨：露出比例与坐面高度 */
const SEATED: Partial<Record<LifePose, { show: number; seat: number }>> = {
  sit: { show: 0.58, seat: 0.62 },
  grind: { show: 0.5, seat: 0.18 },
  beg: { show: 0.52, seat: 0.06 },
  rest: { show: 0.55, seat: 0.06 },
};

/** 确定性 0..1 哈希 */
function h01(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function eraKey(eras: Eras): 'both' | CityEraPhase {
  return eras.length >= 2 ? 'both' : eras[0];
}

function slotted(geo: THREE.BufferGeometry, mat: THREE.Material, eras: Eras[], name: string, parent: THREE.Group): Slotted {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, eras.length));
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = eras.length;
  for (let i = 0; i < eras.length; i++) mesh.setMatrixAt(i, ZERO);
  parent.add(mesh);
  return { mesh, eras };
}

/** 立牌图集材质：每实例 aCell = (u0, v0, uScale, vScale)，坐姿只取图格上半截 */
function patchAtlasCellMaterial(mat: THREE.MeshBasicMaterial): void {
  mat.customProgramCacheKey = () => 'city-life-atlas-cell';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nattribute vec4 aCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aCell.xy + uv * aCell.zw;\n#endif');
  };
  mat.needsUpdate = true;
}

export function buildJerusalemCityLife(ctx: AnchorBuildContext, scenes: CityLifeScene[] = JERUSALEM_CITY_LIFE): CityLifeHandle {
  const group = new THREE.Group();
  group.name = 'jerusalem-city-life';

  const col = (token: string) => new THREE.Color(readTokenColor(token));
  const cStone = col('--arch-limestone-shade');
  const cStoneLight = col('--arch-limestone');
  const cBasalt = col('--arch-basalt');
  const cWood = col('--arch-acacia');
  const cCedar = col('--arch-cedar');
  const cTerra = col('--map-settlement-roof');
  const cLinen = col('--arch-linen');
  const cScarlet = col('--arch-scarlet');
  const cBlue = col('--arch-blue');
  const cGold = col('--arch-gold');
  const cGoldBright = col('--arch-gold-bright');
  const cBronze = col('--arch-bronze');
  const cBronzeDark = col('--arch-bronze-dark');
  const cSilver = col('--arch-silver');
  const cMud = col('--world-mudbrick');
  const cRockDeep = col('--world-rock-deep');
  const cDonkey = col('--world-rock-basalt');
  const cSand = col('--world-rock-sand');
  const cOchre = col('--world-rock-ochre');
  const cOlive = col('--flora-olive-canopy');
  const white = new THREE.Color(1, 1, 1);
  /** 衣色轻染：乘在立牌上，只偏 10–22%，避免同一张脸成排 */
  const dyes = [cLinen, cScarlet, cBlue, cOchre, cOlive, cSand, cTerra, cStoneLight];

  // ———— 人 ————
  const persons: PersonInst[] = [];
  const counts: Record<MeshKey, number> = { ot: 0, nt: 0, man: 0, woman: 0, elder: 0 };
  const cellAttr: Record<'ot' | 'nt', number[]> = { ot: [], nt: [] };
  const tintOf: Record<MeshKey, THREE.Color[]> = { ot: [], nt: [], man: [], woman: [], elder: [] };

  const pickTint = (seed: number) => {
    const d = dyes[Math.floor(h01(seed, 3) * dyes.length) % dyes.length];
    const c = white.clone().lerp(d, 0.1 + h01(seed, 5) * 0.12);
    return c.multiplyScalar(0.93 + h01(seed, 7) * 0.09);
  };

  let seq = 0;
  for (const scene of scenes) {
    for (let pi = 0; pi < scene.people.length; pi++) {
      const p = scene.people[pi];
      const eras = p.eraPhases ?? scene.eraPhases;
      const seed = ++seq;
      const face = p.faceTo ? [p.faceTo[0] - p.at[0], p.faceTo[1] - p.at[1]] : [h01(seed, 11) - 0.5, 0.5];
      const fl = Math.hypot(face[0], face[1]) || 1;
      const seated = SEATED[p.pose];
      const sc = scene.scale;
      const baseH = LIFE_ROLE_HEIGHT[p.role] * sc * (0.94 + h01(seed, 13) * 0.1);
      const common = {
        eras,
        x: p.at[0],
        y: scene.baseY + (seated?.seat ?? 0.02) * sc,
        s: sc,
        b: scene.baseY,
        z: p.at[1],
        pose: p.pose,
        faceX: face[0] / fl,
        faceZ: face[1] / fl,
        ph: h01(seed, 17),
        ring:
          p.pose === 'run' && scene.ring
            ? {
                cx: scene.ring.center[0],
                cz: scene.ring.center[1],
                r: scene.ring.radius,
                a0: Math.atan2(p.at[1] - scene.ring.center[1], p.at[0] - scene.ring.center[0]),
              }
            : undefined,
      };
      if (p.dir8 && (p.role === 'man' || p.role === 'woman' || p.role === 'elder')) {
        // 8 向图集格内人物约占 0.89 格高：格高 = 身高 / 0.89
        const cellH = baseH / 0.89;
        persons.push({ ...common, mesh: p.role, slot: counts[p.role]++, h: cellH, w: cellH });
        tintOf[p.role].push(pickTint(seed));
        continue;
      }
      for (const era of eras) {
        const key = era === 'first_temple' ? 'ot' : 'nt';
        const atlas = CITY_LIFE_ATLAS[era];
        const pool = atlas.roles[p.role];
        const cell = pool[Math.floor(h01(seed, era === 'first_temple' ? 19 : 23) * pool.length) % pool.length];
        const cc = cell % atlas.cols;
        const rr = Math.floor(cell / atlas.cols);
        const show = seated?.show ?? 1;
        const cw = 1 / atlas.cols;
        const chh = 1 / atlas.rows;
        cellAttr[key].push(cc * cw + ATLAS_INSET, 1 - (rr + 1) * chh + (1 - show) * chh, cw - ATLAS_INSET * 2, chh * show - ATLAS_INSET);
        persons.push({ ...common, eras: [era], mesh: key, slot: counts[key]++, h: baseH * show, w: baseH * (160 / 372) });
        tintOf[key].push(pickTint(seed + (key === 'nt' ? 101 : 0)));
      }
    }
  }

  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  const spriteMeshes: Partial<Record<MeshKey, { mesh: THREE.InstancedMesh; dir?: THREE.InstancedBufferAttribute; row?: THREE.InstancedBufferAttribute }>> = {};
  const atlasMats: Partial<Record<CityEraPhase, { mat: THREE.MeshBasicMaterial; requested: boolean }>> = {};

  for (const key of ['ot', 'nt'] as const) {
    const n = counts[key];
    if (!n) continue;
    const geo = quad.clone();
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cellAttr[key]), 4));
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.42, side: THREE.DoubleSide, forceSinglePass: true, color: ctx.palette.spriteTint });
    patchAtlasCellMaterial(mat);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.name = `city-life-${key}`;
    mesh.frustumCulled = false;
    mesh.visible = false;
    for (let i = 0; i < n; i++) mesh.setColorAt(i, tintOf[key][i]);
    group.add(mesh);
    spriteMeshes[key] = { mesh };
    atlasMats[key === 'ot' ? 'first_temple' : 'second_temple'] = { mat, requested: false };
  }

  for (const kind of ['man', 'woman', 'elder'] as const) {
    const n = counts[kind];
    if (!n) continue;
    const geo = quad.clone();
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.36, side: THREE.DoubleSide, forceSinglePass: true, color: ctx.palette.spriteTint });
    mat.map = loadCityTexture(ctx, CITY_LIFE_DIR8[kind], { noMipmap: true, transparentPlaceholder: true }, (t) => {
      mat.map = t;
      mat.needsUpdate = true;
    });
    patchInstancedDirectionalMaterial(mat, 5, 4);
    const dir = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    dir.setUsage(THREE.DynamicDrawUsage);
    const row = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute('aDirCell', dir);
    geo.setAttribute('aAnimRow', row);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.name = `city-life-dir8-${kind}`;
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) mesh.setColorAt(i, tintOf[kind][i]);
    group.add(mesh);
    spriteMeshes[kind] = { mesh, dir, row };
  }

  /** 立牌图集按时代首次用到才下载（两张合计约 340KB） */
  const ensureAtlas = (phase: CityEraPhase) => {
    const a = atlasMats[phase];
    if (!a || a.requested) return;
    a.requested = true;
    a.mat.map = loadCityTexture(ctx, CITY_LIFE_ATLAS[phase].url, { noMipmap: true, transparentPlaceholder: true }, (t) => {
      a.mat.map = t;
      a.mat.needsUpdate = true;
    });
    a.mat.needsUpdate = true;
    const m = spriteMeshes[phase === 'first_temple' ? 'ot' : 'nt']?.mesh;
    if (m) m.visible = true;
  };

  // ———— 动物 ————
  interface AnimalInst {
    a: LifeAnimal;
    eras: Eras;
    slot: number;
    y: number;
    yaw: number;
    ph: number;
    s: number;
    b: number;
    ring?: { cx: number; cz: number; r: number; a0: number };
  }
  const animals: Record<LifeAnimal['kind'], AnimalInst[]> = { donkey: [], goat: [], dog: [], pigeon: [] };
  for (const scene of scenes) {
    for (const a of scene.animals ?? []) {
      const list = animals[a.kind];
      const yaw = Math.atan2(a.faceTo[0] - a.at[0], a.faceTo[1] - a.at[1]);
      list.push({
        a,
        eras: scene.eraPhases,
        slot: list.length,
        y: a.perchY ?? scene.baseY,
        yaw,
        ph: h01(++seq, 29),
        s: scene.scale,
        b: scene.baseY,
        ring:
          a.followRing && scene.ring
            ? { cx: scene.ring.center[0], cz: scene.ring.center[1], r: scene.ring.radius + 0.55 * scene.scale, a0: Math.atan2(a.at[1] - scene.ring.center[1], a.at[0] - scene.ring.center[0]) }
            : undefined,
      });
    }
  }

  const warmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });
  const donkeyColors = { coat: cDonkey, belly: cSand, tail: cRockDeep, basket: cWood, goodsA: cOlive, goodsB: cTerra, blanket: cBlue };
  const donkeyEras = animals.donkey.map((d) => d.eras);
  const donkeyBody = slotted(buildPackDonkeyGeometry(donkeyColors, true), warmMat, donkeyEras, 'city-life-donkeys', group);
  const donkeyHead = slotted(buildDonkeyHeadGeometry(donkeyColors), warmMat, donkeyEras, 'city-life-donkey-heads', group);

  const goatGeo = mergeTinted([
    part(new THREE.BoxGeometry(0.34, 0.34, 0.78), cLinen, 0, 0.62, 0),
    part(new THREE.BoxGeometry(0.08, 0.46, 0.08), cRockDeep, -0.11, 0.23, 0.28),
    part(new THREE.BoxGeometry(0.08, 0.46, 0.08), cRockDeep, 0.11, 0.23, 0.28),
    part(new THREE.BoxGeometry(0.08, 0.46, 0.08), cRockDeep, -0.11, 0.23, -0.28),
    part(new THREE.BoxGeometry(0.08, 0.46, 0.08), cRockDeep, 0.11, 0.23, -0.28),
    part(new THREE.BoxGeometry(0.2, 0.24, 0.3), cBasalt, 0, 0.86, 0.48, 0, 0.35),
    part(new THREE.BoxGeometry(0.04, 0.2, 0.04), cStone, -0.06, 1.04, 0.42, 0, -0.5),
    part(new THREE.BoxGeometry(0.04, 0.2, 0.04), cStone, 0.06, 1.04, 0.42, 0, -0.5),
    part(new THREE.BoxGeometry(0.06, 0.14, 0.06), cBasalt, 0, 0.78, -0.42, 0, 0.6),
  ]);
  const goatMesh = slotted(goatGeo, warmMat, animals.goat.map((g) => g.eras), 'city-life-goats', group);

  const dogGeo = mergeTinted([
    part(new THREE.BoxGeometry(0.26, 0.26, 0.7), cOchre, 0, 0.5, 0),
    part(new THREE.BoxGeometry(0.07, 0.38, 0.07), cOchre, -0.09, 0.19, 0.25),
    part(new THREE.BoxGeometry(0.07, 0.38, 0.07), cOchre, 0.09, 0.19, 0.25),
    part(new THREE.BoxGeometry(0.07, 0.38, 0.07), cOchre, -0.09, 0.19, -0.25),
    part(new THREE.BoxGeometry(0.07, 0.38, 0.07), cOchre, 0.09, 0.19, -0.25),
    part(new THREE.BoxGeometry(0.2, 0.2, 0.28), cOchre, 0, 0.68, 0.44),
    part(new THREE.BoxGeometry(0.1, 0.1, 0.14), cSand, 0, 0.64, 0.62),
    part(new THREE.BoxGeometry(0.05, 0.12, 0.05), cMud, -0.06, 0.82, 0.4),
    part(new THREE.BoxGeometry(0.05, 0.12, 0.05), cMud, 0.06, 0.82, 0.4),
    part(new THREE.BoxGeometry(0.05, 0.05, 0.3), cOchre, 0, 0.62, -0.45, 0, 0.6),
  ]);
  const dogMesh = slotted(dogGeo, warmMat, animals.dog.map((d) => d.eras), 'city-life-dogs', group);

  const pigeonGeo = mergeTinted([
    part(new THREE.BoxGeometry(0.13, 0.12, 0.24), cStoneLight, 0, 0.1, 0),
    part(new THREE.BoxGeometry(0.09, 0.09, 0.09), cSilver, 0, 0.19, 0.11),
    part(new THREE.BoxGeometry(0.03, 0.03, 0.05), cScarlet, 0, 0.18, 0.17),
    part(new THREE.BoxGeometry(0.1, 0.03, 0.12), cStone, 0, 0.12, -0.15),
  ]);
  const pigeonMesh = slotted(pigeonGeo, warmMat, animals.pigeon.map((p) => p.eras), 'city-life-pigeons', group);

  // ———— 道具：静态合批 + 动画实例（石磨上扇、钹） ————
  /** 静态道具零件：记住所属道具的落脚点与场景 baseY，贴地形时整件平移 */
  type StaticPart = { geo: THREE.BufferGeometry; x: number; z: number; b: number };
  const staticParts: Record<'both' | CityEraPhase, StaticPart[]> = { both: [], first_temple: [], second_temple: [] };
  const millTops: Array<{ eras: Eras; x: number; y: number; z: number; rotary: boolean; ph: number; s: number; b: number }> = [];
  const cymbals: Array<{ eras: Eras; x: number; y: number; z: number; ph: number; s: number; b: number }> = [];

  const addProp = (scene: CityLifeScene, pr: LifeProp, pi: number) => {
    const eras = pr.eraPhases ?? scene.eraPhases;
    const sp = staticParts[eraKey(eras)];
    const [x, z] = pr.at;
    const y0 = scene.baseY;
    const r = pr.rotY ?? 0;
    const S = scene.scale;
    const L = pr.len ?? 1.6;
    const off = (lx: number, lz: number): [number, number] => [x + S * (lx * Math.cos(r) + lz * Math.sin(r)), z + S * (-lx * Math.sin(r) + lz * Math.cos(r))];
    const at = (geo: THREE.BufferGeometry, c: THREE.Color, lx: number, yy: number, lz: number, rx = 0, rz = 0) => {
      const [wx, wz] = off(lx, lz);
      if (S !== 1) geo.scale(S, S, S);
      sp.push({ geo: part(geo, c, wx, y0 + yy * S, wz, r, rx, rz), x, z, b: y0 });
    };
    switch (pr.kind) {
      case 'bench':
        at(new THREE.BoxGeometry(L, 0.14, 0.58), cStoneLight, 0, 0.55, 0);
        at(new THREE.BoxGeometry(L - 0.1, 0.46, 0.12), cStone, 0, 0.24, 0.24);
        for (const s of [-1, 1]) at(new THREE.BoxGeometry(0.34, 0.48, 0.5), cStone, s * (L * 0.5 - 0.24), 0.24, 0);
        break;
      case 'table':
        at(new THREE.BoxGeometry(L, 0.08, 0.78), cCedar, 0, 0.84, 0);
        at(new THREE.BoxGeometry(L - 0.06, 0.06, 0.8), cScarlet, 0, 0.89, 0);
        for (const s of [-1, 1]) at(new THREE.BoxGeometry(0.1, 0.8, 0.6), cWood, s * (L * 0.5 - 0.12), 0.4, 0);
        break;
      case 'coins':
        for (let k = 0; k < 4; k++) at(new THREE.CylinderGeometry(0.07, 0.07, 0.05 + k * 0.03, 8), k % 2 ? cSilver : cGoldBright, (k - 1.5) * 0.17, 0.95 + k * 0.015, ((k * 7) % 3) * 0.08 - 0.08);
        break;
      case 'scales':
        at(new THREE.BoxGeometry(0.04, 0.42, 0.04), cBronzeDark, 0, 1.12, 0);
        at(new THREE.BoxGeometry(0.46, 0.03, 0.03), cBronze, 0, 1.32, 0);
        for (const s of [-1, 1]) at(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 8), cBronze, s * 0.22, 1.12, 0);
        break;
      case 'cage':
        at(new THREE.BoxGeometry(0.6, 0.46, 0.5), cWood, 0, 0.23, 0);
        at(new THREE.BoxGeometry(0.64, 0.05, 0.54), cCedar, 0, 0.48, 0);
        for (let k = 0; k < 3; k++) at(new THREE.BoxGeometry(0.12, 0.12, 0.18), k === 1 ? cSilver : cLinen, (k - 1) * 0.17, 0.56, 0.02);
        break;
      case 'basket':
        at(new THREE.CylinderGeometry(0.3, 0.24, 0.4, 9), cWood, 0, 0.2, 0);
        at(new THREE.DodecahedronGeometry(0.22, 0), pi % 2 ? cOlive : cGold, 0, 0.42, 0);
        break;
      case 'jar':
        at(new THREE.CylinderGeometry(0.2, 0.27, 0.5, 9), cTerra, 0, 0.25, 0);
        at(new THREE.CylinderGeometry(0.1, 0.18, 0.16, 9), cTerra, 0, 0.56, 0);
        break;
      case 'mat':
        for (let k = 0; k < 4; k++) at(new THREE.BoxGeometry(1.3, 0.04, 0.22), k % 2 ? cLinen : cScarlet, 0, 0.02, (k - 1.5) * 0.22);
        break;
      case 'bowl':
        at(new THREE.CylinderGeometry(0.16, 0.1, 0.1, 9), cTerra, 0, 0.06, 0);
        at(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6), cSilver, 0.03, 0.11, 0.02);
        break;
      case 'harp':
        // 基诺尔琴：两臂 + 横梁 + 共鸣箱，举在胸前
        at(new THREE.BoxGeometry(0.5, 0.3, 0.12), cCedar, 0, 1.35, 0);
        at(new THREE.BoxGeometry(0.07, 0.9, 0.07), cWood, -0.2, 1.9, 0, 0, 0.12);
        at(new THREE.BoxGeometry(0.07, 0.9, 0.07), cWood, 0.2, 1.9, 0, 0, -0.12);
        at(new THREE.BoxGeometry(0.62, 0.07, 0.08), cWood, 0, 2.36, 0);
        for (let k = 0; k < 4; k++) at(new THREE.BoxGeometry(0.015, 0.84, 0.015), cLinen, -0.12 + k * 0.08, 1.92, 0);
        break;
      case 'trumpet':
        at(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), cSilver, 0, 2.75, 0, 0.6);
        at(new THREE.CylinderGeometry(0.15, 0.03, 0.2, 8), cSilver, 0, 3.15, 0.52, 0.6);
        break;
      case 'cymbals':
        cymbals.push({ eras, x, y: y0 + 2.15 * S, z, ph: pi * 0.37, s: S, b: y0 });
        break;
      case 'post':
        at(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 7), cWood, 0, 0.65, 0);
        at(new THREE.TorusGeometry(0.13, 0.03, 4, 8), cOchre, 0, 1.0, 0, Math.PI / 2);
        break;
      case 'bundle':
        at(new THREE.BoxGeometry(0.7, 0.38, 0.45), cOchre, 0, 0.19, 0);
        at(new THREE.BoxGeometry(0.72, 0.06, 0.08), cMud, 0, 0.3, 0);
        break;
      case 'trough':
        at(new THREE.BoxGeometry(1.4, 0.42, 0.5), cStone, 0, 0.21, 0);
        at(new THREE.BoxGeometry(1.2, 0.08, 0.34), cGold, 0, 0.42, 0);
        break;
      case 'yoke':
        at(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), cWood, 0, 0.06, 0, 0, Math.PI / 2);
        break;
      case 'rotary_mill':
        at(new THREE.CylinderGeometry(0.46, 0.5, 0.24, 12), cBasalt, 0, 0.12, 0);
        at(new THREE.CylinderGeometry(0.62, 0.66, 0.04, 12), cLinen, 0, 0.02, 0);
        millTops.push({ eras, x, y: y0 + 0.24 * S, z, rotary: true, ph: pi, s: S, b: y0 });
        break;
      case 'saddle_quern':
        at(new THREE.BoxGeometry(0.95, 0.2, 0.46), cBasalt, 0, 0.1, 0);
        at(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 9), cLinen, 0.62, 0.025, 0);
        millTops.push({ eras, x, y: y0 + 0.2 * S, z, rotary: false, ph: pi, s: S, b: y0 });
        break;
    }
  };
  for (const scene of scenes) (scene.props ?? []).forEach((pr, i) => addProp(scene, pr, i));

  // 自带布篷摊（真实比例新城没有蓝图摊位时）：与旧沙盘 / 城郊集市同一套 buildMarketAoe 外观，按未放大尺寸搭再整体乘 scale
  scenes.forEach((scene, si) => {
    const st = scene.stall;
    if (!st) return;
    const S = scene.scale;
    const sp = staticParts[eraKey(scene.eraPhases)];
    const c = Math.cos(st.rotY);
    const sn = Math.sin(st.rotY);
    const push = (w: number, h: number, d: number, ox: number, oy: number, oz: number, color: THREE.Color) => {
      const lx = ox * S;
      const lz = oz * S;
      const g = new THREE.BoxGeometry(w * S, h * S, d * S);
      sp.push({ geo: part(g, color, st.at[0] + lx * c + lz * sn, scene.baseY + oy * S, st.at[1] - lx * sn + lz * c, st.rotY), x: st.at[0], z: st.at[1], b: scene.baseY });
    };
    buildMarketAoe({ stone: push, plaster: push, accent: push }, { w: (st.w / S) * 0.94, h: st.h / S, d: (st.d / S) * 0.9 }, si * 11 + 4);
  });

  const staticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.03 });
  const staticMeshes: Array<{ mesh: THREE.Mesh; key: 'both' | CityEraPhase }> = [];
  for (const key of ['both', 'first_temple', 'second_temple'] as const) {
    if (!staticParts[key].length) continue;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), staticMat);
    mesh.name = `city-life-props-${key}`;
    mesh.frustumCulled = false;
    group.add(mesh);
    staticMeshes.push({ mesh, key });
  }
  /** 合批静态道具；ground 给了就每件按自己落脚点的地面高度平移（地形网格更新时重做，平时不动） */
  let staticVersion = Number.NaN;
  const rebuildStatic = (ground?: CityLifeGround) => {
    const ver = ground ? ground.version : -1;
    if (ver === staticVersion) return;
    staticVersion = ver;
    for (const sm of staticMeshes) {
      const parts = staticParts[sm.key].map((sp) => {
        const g = sp.geo.clone();
        const lift = ground ? ground.at(sp.x, sp.z) - sp.b : 0;
        if (lift) g.translate(0, lift, 0);
        return g;
      });
      sm.mesh.geometry.dispose();
      sm.mesh.geometry = mergeTinted(parts);
    }
  };

  const millGeo = mergeTinted([
    part(new THREE.CylinderGeometry(0.44, 0.44, 0.18, 12), cBasalt, 0, 0.09, 0),
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 6), cWood, 0.32, 0.3, 0),
  ]);
  const rubGeo = mergeTinted([part(new THREE.BoxGeometry(0.34, 0.12, 0.3), cBasalt, 0, 0.06, 0)]);
  const millMesh = slotted(millGeo, warmMat, millTops.filter((m) => m.rotary).map((m) => m.eras), 'city-life-mill', group);
  const rubMesh = slotted(rubGeo, warmMat, millTops.filter((m) => !m.rotary).map((m) => m.eras), 'city-life-quern', group);
  const cymbalGeo = mergeTinted([part(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 12), cGoldBright, 0, 0, 0, 0, 0, Math.PI / 2)]);
  const cymbalEras: Eras[] = [];
  for (const c of cymbals) cymbalEras.push(c.eras, c.eras);
  const cymbalMesh = slotted(cymbalGeo, warmMat, cymbalEras, 'city-life-cymbals', group);

  // 脚底接触阴影：人 + 动物（栖在墙头的鸽子不投地影）1 个 DrawCall
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ map: ctx.shadowTex, transparent: true, opacity: PERSON_FOOT_SHADOW_OPACITY, depthWrite: false });
  const groundAnimals = [...animals.donkey, ...animals.goat, ...animals.dog, ...animals.pigeon.filter((p) => p.a.perchY === undefined)];
  const shadows = slotted(shadowGeo, shadowMat, [...persons.map((p) => p.eras), ...groundAnimals.map((a) => a.eras)], 'city-life-shadows', group);

  const put = (s: Slotted, i: number, phase: CityEraPhase) => {
    if (!s.eras[i].includes(phase)) {
      s.mesh.setMatrixAt(i, ZERO);
      return;
    }
    dummy.updateMatrix();
    s.mesh.setMatrixAt(i, dummy.matrix);
  };
  const ringPos = (rg: NonNullable<PersonInst['ring']>, t: number, speed: number) => {
    const a = rg.a0 + t * speed;
    return { x: rg.cx + Math.cos(a) * rg.r, z: rg.cz + Math.sin(a) * rg.r, dx: -Math.sin(a), dz: Math.cos(a) };
  };

  const update = (t: number, bearingRad: number, phase: CityEraPhase, ground?: CityLifeGround) => {
    ensureAtlas(phase);
    rebuildStatic(ground);
    /** 贴真实地形时的抬升量：该点地面高 − 场景 baseY */
    const lift = (x: number, z: number, b: number) => (ground ? ground.at(x, z) - b : 0);
    for (const sm of staticMeshes) sm.mesh.visible = sm.key === 'both' || sm.key === phase;
    const toCamX = Math.sin(bearingRad);
    const toCamZ = Math.cos(bearingRad);
    const rightX = Math.cos(bearingRad);
    const rightZ = -Math.sin(bearingRad);

    for (let pi = 0; pi < persons.length; pi++) {
      const p = persons[pi];
      const sm = spriteMeshes[p.mesh];
      if (!sm) continue;
      const w = p.ph * 6.283;
      let x = p.x;
      let z = p.z;
      let y = p.y;
      let fx = p.faceX;
      let fz = p.faceZ;
      let sy = 1;
      let lean = 0;
      switch (p.pose) {
        case 'run': {
          if (p.ring) {
            const s = ringPos(p.ring, t, 1.25);
            x = s.x;
            z = s.z;
            fx = s.dx;
            fz = s.dz;
          }
          y += Math.abs(Math.sin(t * 7.6 + w)) * 0.16 * p.s;
          lean = 0.08;
          break;
        }
        case 'hop':
          y += Math.abs(Math.sin(t * 4.2 + w)) * 0.34 * p.s;
          break;
        case 'lean':
          lean = 0.07 + 0.035 * Math.sin(t * 1.3 + w);
          sy = 1 - 0.01 * Math.sin(t * 1.9 + w);
          break;
        case 'haggle':
          // 掏钱袋：上下一点一点 + 小幅前倾
          y += Math.max(0, Math.sin(t * 2.4 + w)) * 0.05 * p.s;
          lean = 0.035 + 0.02 * Math.sin(t * 2.4 + w);
          break;
        case 'nod':
        case 'music':
          sy = 1 - 0.018 * (0.5 + 0.5 * Math.sin(t * (p.pose === 'music' ? 3.4 : 2.6) + w));
          lean = 0.025 * Math.sin(t * (p.pose === 'music' ? 1.7 : 1.1) + w);
          break;
        case 'grind':
          lean = 0.06 + 0.06 * Math.sin(t * 2.4 + w);
          break;
        case 'beg':
          lean = 0.04 + 0.03 * Math.sin(t * 0.9 + w);
          sy = 1 - 0.01 * Math.sin(t * 1.4 + w);
          break;
        default:
          sy = 1 - 0.008 * (0.5 + 0.5 * Math.sin(t * 1.5 + w));
      }
      const side = fx * rightX + fz * rightZ >= 0 ? 1 : -1;
      const groundLift = lift(x, z, p.b);
      const active = p.eras.includes(phase);
      if (sm.dir && sm.row) {
        const cell = computeEightDirCell(fx, fz, toCamX, toCamZ);
        sm.dir.setXY(p.slot, cell.col, cell.flipX);
        sm.row.setX(p.slot, 0);
      }
      if (active) {
        dummy.position.set(x, y + groundLift, z);
        dummy.rotation.set(0, bearingRad, -side * lean);
        dummy.scale.set(p.w * (sm.dir ? 1 : side), p.h * sy, 1);
        dummy.updateMatrix();
        sm.mesh.setMatrixAt(p.slot, dummy.matrix);
      } else {
        sm.mesh.setMatrixAt(p.slot, ZERO);
      }
      dummy.position.set(x + 0.26, p.y + groundLift - (SEATED[p.pose]?.seat ?? 0) * p.s + 0.04, z + 0.2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(p.mesh === 'ot' || p.mesh === 'nt' ? p.w / 1.4 : p.w / 3.2);
      put(shadows, pi, phase);
    }
    for (const key of Object.keys(spriteMeshes) as MeshKey[]) {
      const sm = spriteMeshes[key];
      if (!sm) continue;
      sm.mesh.instanceMatrix.needsUpdate = true;
      if (sm.dir) sm.dir.needsUpdate = true;
      if (sm.row) sm.row.needsUpdate = true;
    }

    // 动物
    let si = persons.length;
    for (const d of animals.donkey) {
      const [x, z] = d.a.at;
      const dl = d.y + lift(x, z, d.b);
      dummy.position.set(x, dl, z);
      dummy.rotation.set(0, d.yaw, 0);
      dummy.scale.setScalar(d.s);
      put(donkeyBody, d.slot, phase);
      // 摆头：慢慢低头吃草料，再抬头甩一下
      const u = (t * 0.16 + d.ph) % 1;
      const pitch = u < 0.55 ? 0.55 * Math.sin((u / 0.55) * Math.PI) : -0.12 * Math.sin(((u - 0.55) / 0.45) * Math.PI * 3);
      const c = Math.cos(d.yaw);
      const s = Math.sin(d.yaw);
      const [hx, hy, hz] = DONKEY_HEAD_PIVOT;
      dummy.position.set(x + d.s * (hx * c + hz * s), dl + hy * d.s, z + d.s * (-hx * s + hz * c));
      dummy.rotation.set(pitch, d.yaw, 0, 'YXZ');
      put(donkeyHead, d.slot, phase);
      dummy.rotation.order = 'XYZ';
      dummy.position.set(x + 0.3, dl + 0.05, z + 0.22);
      dummy.rotation.set(0, d.yaw, 0);
      dummy.scale.set(d.s, 1, 1.6 * d.s);
      put(shadows, si++, phase);
    }
    donkeyBody.mesh.instanceMatrix.needsUpdate = true;
    donkeyHead.mesh.instanceMatrix.needsUpdate = true;

    for (const g of animals.goat) {
      const graze = Math.max(0, Math.sin(t * 0.7 + g.ph * 6.28));
      const gl = g.y + lift(g.a.at[0], g.a.at[1], g.b);
      dummy.position.set(g.a.at[0], gl, g.a.at[1]);
      dummy.rotation.set(graze * 0.16, g.yaw + Math.sin(t * 0.21 + g.ph * 9) * 0.5, 0, 'YXZ');
      dummy.scale.setScalar(g.s);
      put(goatMesh, g.slot, phase);
      dummy.rotation.order = 'XYZ';
      dummy.position.set(g.a.at[0] + 0.2, gl + 0.04, g.a.at[1] + 0.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.5 * g.s, 1, 0.6 * g.s);
      put(shadows, si++, phase);
    }
    goatMesh.mesh.instanceMatrix.needsUpdate = true;

    for (const d of animals.dog) {
      let x = d.a.at[0];
      let z = d.a.at[1];
      let yaw = d.yaw;
      let y = d.y;
      if (d.ring) {
        const s = ringPos(d.ring, t, 1.15);
        x = s.x;
        z = s.z;
        yaw = Math.atan2(s.dx, s.dz);
        y += Math.abs(Math.sin(t * 9 + d.ph * 6)) * 0.08 * d.s;
      }
      const dgl = lift(x, z, d.b);
      dummy.position.set(x, y + dgl, z);
      dummy.rotation.set(0, yaw + (d.ring ? 0 : Math.sin(t * 0.5 + d.ph * 7) * 0.25), 0);
      dummy.scale.set(d.s, d.s * (d.ring ? 1 : 1 - 0.03 * Math.sin(t * 2.2 + d.ph * 5)), d.s);
      put(dogMesh, d.slot, phase);
      dummy.position.set(x + 0.2, d.y + dgl + 0.04, z + 0.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.45 * d.s, 1, 0.6 * d.s);
      put(shadows, si++, phase);
    }
    dogMesh.mesh.instanceMatrix.needsUpdate = true;

    for (const p of animals.pigeon) {
      // 啄食：低头点几下；每隔约 9 秒扑一下翅膀跳起再落回原处
      const peck = Math.max(0, Math.sin(t * 5.1 + p.ph * 6.28)) * (p.a.perchY === undefined ? 0.5 : 0.2);
      const f = (t * 0.11 + p.ph) % 1;
      const hopUp = f < 0.06 ? Math.sin((f / 0.06) * Math.PI) * 0.45 : 0;
      dummy.position.set(p.a.at[0], p.y + lift(p.a.at[0], p.a.at[1], p.b) + hopUp * p.s, p.a.at[1]);
      dummy.rotation.set(peck, p.yaw + (f < 0.06 ? f * 30 : 0), 0, 'YXZ');
      dummy.scale.setScalar(p.s);
      put(pigeonMesh, p.slot, phase);
      dummy.rotation.order = 'XYZ';
    }
    for (const p of animals.pigeon) {
      if (p.a.perchY !== undefined) continue;
      dummy.position.set(p.a.at[0] + 0.05, p.y + lift(p.a.at[0], p.a.at[1], p.b) + 0.03, p.a.at[1] + 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.16 * p.s, 1, 0.2 * p.s);
      put(shadows, si++, phase);
    }
    pigeonMesh.mesh.instanceMatrix.needsUpdate = true;
    shadows.mesh.instanceMatrix.needsUpdate = true;

    // 石磨上扇转动（第二圣殿手推转磨）/ 磨石前后推（第一圣殿鞍形磨）
    let mi = 0;
    let ri = 0;
    for (const m of millTops) {
      if (m.rotary) {
        dummy.position.set(m.x, m.y + lift(m.x, m.z, m.b), m.z);
        dummy.rotation.set(0, t * 1.2 + m.ph, 0);
        dummy.scale.setScalar(m.s);
        put(millMesh, mi++, phase);
      } else {
        dummy.position.set(m.x + Math.sin(t * 2.4 + m.ph) * 0.26 * m.s, m.y + lift(m.x, m.z, m.b), m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(m.s);
        put(rubMesh, ri++, phase);
      }
    }
    millMesh.mesh.instanceMatrix.needsUpdate = true;
    rubMesh.mesh.instanceMatrix.needsUpdate = true;

    // 钹：两片面朝镜头左右分开再相击
    for (let ci = 0; ci < cymbals.length; ci++) {
      const c = cymbals[ci];
      const u = (t * 1.1 + c.ph) % 1;
      const gap = c.s * (0.04 + (u < 0.8 ? (u / 0.8) * 0.36 : (1 - (u - 0.8) / 0.2) * 0.36));
      for (const sgn of [-1, 1]) {
        dummy.position.set(c.x + rightX * sgn * gap, c.y + lift(c.x, c.z, c.b) + (u > 0.8 ? 0.06 * c.s : 0), c.z + rightZ * sgn * gap);
        dummy.rotation.set(0, bearingRad, 0);
        dummy.scale.setScalar(c.s);
        put(cymbalMesh, ci * 2 + (sgn > 0 ? 1 : 0), phase);
      }
    }
    cymbalMesh.mesh.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}
