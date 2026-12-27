/**
 * 耶路撒冷城内「干活的人」（D-349，对标《帝国时代 2》村民劳作）
 * - 数据真源：jerusalemWorkSitesSpec.ts（模板）；真实比例新城由 realJerusalem/workSiteAnchors.ts 选址后传入（D-358）。
 * - 打水（陶罐起落 + 头顶水罐往返）、赶驴驮货、立式织机梭子、铁匠锤击 + 炉火余烬火星、禾场扬谷抛物线、窑匠转轮。
 * - 合批：静态道具按时代 ≤3 个 Mesh；动画道具每类 1 个 InstancedMesh；工人按图集 3 个 InstancedMesh；脚影 1 个。
 * - 每个工作点整组贴地：resnap(groundAt) 按工作点中心取地面高度，静态道具逐顶点平移，人物与动画道具每帧加同一高度。
 * - 远景 tActive=0 时全部定格。
 */

import * as THREE from 'three';
import { type AnchorBuildContext } from '../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { computeEightDirCell, patchInstancedDirectionalMaterial } from '../../spectacle/directionalSpriteSheet';
import { buildPathSegments, PERSON_FOOT_SHADOW_OPACITY, samplePolyline } from './livingCityPrimitives';
import { loadCityTexture } from './cityTextureCache';
import { buildPackDonkeyGeometry, mergeTinted, part } from './livingCityGeo';
import type { CityEraPhase } from './livingCityTypes';
import {
  WORK_SITE_SPRITES,
  WORK_SPRITE_HEIGHT,
  type WorkSiteSpec,
  type WorkSpriteKind,
} from './jerusalemWorkSitesSpec';

export interface WorkSitesHandle {
  group: THREE.Group;
  update: (tActive: number, bearingRad: number, phase: CityEraPhase) => void;
  /** 地形更新后重算每个工作点的地面高度（模板单位） */
  resnap: (groundAt: (x: number, z: number) => number) => void;
}

type Eras = CityEraPhase[];

interface PersonInst {
  si: number;
  kind: WorkSpriteKind;
  slot: number;
  eras: Eras;
  x: number;
  z: number;
  faceX: number;
  faceZ: number;
  bobAmp: number;
  bobRate: number;
  bobPhase: number;
  walk?: { segments: ReturnType<typeof buildPathSegments>['segments']; totalLen: number; speed: number; phase: number };
  /** 每帧写回：当前世界位置与朝向 */
  cx: number;
  cy: number;
  cz: number;
  dx: number;
  dz: number;
}

interface Slotted {
  mesh: THREE.InstancedMesh;
  eras: Eras[];
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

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

export function buildJerusalemWorkSites(ctx: AnchorBuildContext, sites: readonly WorkSiteSpec[], name = 'jerusalem-work-sites'): WorkSitesHandle {
  const group = new THREE.Group();
  group.name = name;
  /** 每个工作点的地面高度（resnap 写入） */
  const base = new Float32Array(sites.length);

  const col = (token: string) => new THREE.Color(readTokenColor(token));
  const cStone = col('--arch-limestone-shade');
  const cStoneLight = col('--arch-limestone');
  const cBasalt = col('--arch-basalt');
  const cWood = col('--arch-acacia');
  const cCedar = col('--arch-cedar');
  const cPitch = col('--arch-pitch');
  const cTerra = col('--map-settlement-roof');
  const cLinen = col('--arch-linen');
  const cScarlet = col('--arch-scarlet');
  const cBlue = col('--arch-blue');
  const cWater = col('--arch-water');
  const cEmber = col('--arch-ember');
  const cGoldBright = col('--arch-gold-bright');
  const cGold = col('--arch-gold');
  const cBronze = col('--arch-bronze');
  const cBronzeDark = col('--arch-bronze-dark');
  const cMud = col('--world-mudbrick');
  const cRockDeep = col('--world-rock-deep');
  const cDonkey = col('--world-rock-basalt');
  const cDonkeyBelly = col('--world-rock-sand');
  const cThreshing = col('--world-rock-ochre');

  const staticParts: Record<'both' | CityEraPhase, THREE.BufferGeometry[]> = { both: [], first_temple: [], second_temple: [] };
  /** 静态道具每块属于哪个工作点（与 staticParts 同序） */
  const staticSite: Record<'both' | CityEraPhase, number[]> = { both: [], first_temple: [], second_temple: [] };

  const persons: PersonInst[] = [];
  const kindCount: Record<WorkSpriteKind, number> = { man: 0, woman: 0, elder: 0 };
  let curSite = 0;
  const addPerson = (
    kind: WorkSpriteKind,
    eras: Eras,
    x: number,
    z: number,
    faceX: number,
    faceZ: number,
    bob: [number, number, number],
    walk?: PersonInst['walk'],
  ): PersonInst => {
    const p: PersonInst = {
      si: curSite,
      kind,
      slot: kindCount[kind]++,
      eras,
      x,
      z,
      faceX,
      faceZ,
      bobAmp: bob[0],
      bobRate: bob[1],
      bobPhase: bob[2],
      walk,
      cx: x,
      cy: 0,
      cz: z,
      dx: faceX,
      dz: faceZ,
    };
    persons.push(p);
    return p;
  };

  // 动画道具槽位（按出现顺序登记，最后统一建 InstancedMesh）
  const dipJars: Array<{ si: number; eras: Eras; x: number; z: number; top: number; bottom: number; phase: number }> = [];
  const headJars: Array<{ eras: Eras; who: PersonInst }> = [];
  const donkeys: Array<{ eras: Eras; leader: PersonInst; lag: number }> = [];
  const shuttles: Array<{ si: number; eras: Eras; x: number; y: number; z: number; half: number; rotY: number; phase: number }> = [];
  const hammers: Array<{ si: number; eras: Eras; px: number; py: number; pz: number; yaw: number; phase: number; anvil: [number, number, number] }> = [];
  const forges: Array<{ si: number; eras: Eras; mouth: [number, number, number]; phase: number }> = [];
  const winnows: Array<{ si: number; eras: Eras; from: [number, number, number]; to: [number, number, number]; phase: number }> = [];
  const wheels: Array<{ si: number; eras: Eras; x: number; y: number; z: number; phase: number }> = [];

  const faceOf = (at: [number, number], to: [number, number]): [number, number] => {
    const dx = to[0] - at[0];
    const dz = to[1] - at[1];
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };

  const buildSite = (s: WorkSiteSpec, si: number) => {
    const key = eraKey(s.eraPhases);
    const sp = staticParts[key];
    const spBefore = sp.length;
    const [x, , z] = s.pos;
    const ph = si * 0.37;
    curSite = si;

    for (let wi = 0; wi < s.workers.length; wi++) {
      const w = s.workers[wi];
      const [fx, fz] = faceOf(w.at, w.faceTo);
      const bob: [number, number, number] =
        s.kind === 'smithing' ? [0.035, 0.9, ph] : s.kind === 'winnowing' ? [0.06, 0.5, ph + wi * 0.5] : [0.02, 0.45, ph + wi];
      const p = addPerson(w.sprite, s.eraPhases, w.at[0], w.at[1], fx, fz, bob);
      if (w.headJar) headJars.push({ eras: s.eraPhases, who: p });
    }
    for (const wk of s.walkers ?? []) {
      const { segments, totalLen } = buildPathSegments(wk.waypoints);
      const p = addPerson(wk.sprite, s.eraPhases, wk.waypoints[0][0], wk.waypoints[0][2], 1, 0, [0, 0, 0], {
        segments,
        totalLen,
        speed: wk.speed,
        phase: (si * 0.29) % 1,
      });
      if (wk.carry === 'head_jar') headJars.push({ eras: s.eraPhases, who: p });
      else donkeys.push({ eras: s.eraPhases, leader: p, lag: 2.1 });
    }

    switch (s.kind) {
      case 'draw_water': {
        if (s.id.includes('siloam')) {
          // 池沿石阶踏板 + 一只放在地上的备用陶罐
          sp.push(part(new THREE.BoxGeometry(2.2, 0.22, 0.9), cStone, x, 0.11, z - 0.1));
          sp.push(part(new THREE.CylinderGeometry(0.2, 0.28, 0.62, 8), cTerra, x + 1.6, 0.31, z - 0.7));
          dipJars.push({ si, eras: s.eraPhases, x, z: z + 0.25, top: 1.35, bottom: -0.35, phase: ph });
        } else {
          // 圆井口石栏 + 木架横梁 + 井绳
          sp.push(part(new THREE.CylinderGeometry(0.95, 1.05, 0.85, 14, 1, true), cStone, x, 0.42, z));
          sp.push(part(new THREE.TorusGeometry(0.98, 0.13, 6, 16), cStoneLight, x, 0.86, z, 0, Math.PI / 2));
          sp.push(part(new THREE.CircleGeometry(0.86, 14), cWater, x, 0.38, z, 0, -Math.PI / 2));
          sp.push(part(new THREE.BoxGeometry(0.16, 2.3, 0.16), cWood, x - 1.05, 1.15, z));
          sp.push(part(new THREE.BoxGeometry(0.16, 2.3, 0.16), cWood, x + 1.05, 1.15, z));
          sp.push(part(new THREE.BoxGeometry(2.4, 0.16, 0.18), cCedar, x, 2.3, z));
          sp.push(part(new THREE.BoxGeometry(0.03, 1.0, 0.03), cPitch, x, 1.8, z));
          dipJars.push({ si, eras: s.eraPhases, x, z, top: 1.25, bottom: 0.2, phase: ph });
        }
        break;
      }
      case 'weaving': {
        // 两台立式坠重织机（考古常见陶坠）+ 晾布绳
        const looms: Array<[number, number]> = [
          [x, z],
          [x, z + 3.4],
        ];
        for (let li = 0; li < looms.length; li++) {
          const [lx, lz] = looms[li];
          sp.push(part(new THREE.BoxGeometry(0.16, 2.7, 0.16), cWood, lx, 1.35, lz - 1.05, 0, 0.12));
          sp.push(part(new THREE.BoxGeometry(0.16, 2.7, 0.16), cWood, lx, 1.35, lz + 1.05, 0, 0.12));
          sp.push(part(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 8), cCedar, lx + 0.16, 2.62, lz, 0, Math.PI / 2));
          // 已织成的布（上半）+ 经线（下半）+ 底部一排陶坠
          const cloth = li === 0 ? cScarlet : cBlue;
          sp.push(part(new THREE.BoxGeometry(0.05, 1.05, 1.9), cloth, lx + 0.1, 2.02, lz));
          sp.push(part(new THREE.BoxGeometry(0.04, 0.12, 1.9), cLinen, lx + 0.09, 1.86, lz));
          for (let k = 0; k < 9; k++) {
            const wz = lz - 0.86 + k * 0.215;
            sp.push(part(new THREE.BoxGeometry(0.02, 1.3, 0.025), cLinen, lx + 0.02, 0.88, wz, 0, 0.1));
            sp.push(part(new THREE.SphereGeometry(0.075, 6, 4), cMud, lx - 0.04, 0.24, wz));
          }
          shuttles.push({ si, eras: s.eraPhases, x: lx + 0.16, y: 1.46, z: lz, half: 0.82, rotY: Math.PI / 2, phase: ph + li * 1.3 });
        }
        // 晾布杆
        sp.push(part(new THREE.BoxGeometry(0.1, 1.8, 0.1), cWood, x - 1.9, 0.9, z + 0.3));
        sp.push(part(new THREE.BoxGeometry(0.1, 1.8, 0.1), cWood, x - 1.9, 0.9, z + 3.1));
        sp.push(part(new THREE.BoxGeometry(0.04, 0.05, 2.8), cPitch, x - 1.9, 1.78, z + 1.7));
        sp.push(part(new THREE.BoxGeometry(0.03, 1.0, 2.2), cLinen, x - 1.88, 1.26, z + 1.7));
        break;
      }
      case 'smithing': {
        const isBronze = s.id.includes('bronze');
        // 砧台（木墩 + 铁砧）、泥砖熔炉、炭堆、成品
        const anvilX = x;
        const anvilZ = z;
        sp.push(part(new THREE.CylinderGeometry(0.38, 0.45, 0.62, 10), cWood, anvilX, 0.31, anvilZ));
        sp.push(part(new THREE.BoxGeometry(0.9, 0.3, 0.46), isBronze ? cBronzeDark : cBasalt, anvilX, 0.74, anvilZ));
        const fx = x - 1.3;
        const fz = z - 1.9;
        sp.push(part(new THREE.CylinderGeometry(0.62, 0.85, 1.35, 12), cMud, fx, 0.68, fz));
        sp.push(part(new THREE.SphereGeometry(0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cMud, fx, 1.35, fz));
        sp.push(part(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8), cRockDeep, fx, 1.9, fz));
        sp.push(part(new THREE.BoxGeometry(0.62, 0.46, 0.12), cRockDeep, fx, 0.55, fz + 0.8));
        // 皮风箱
        sp.push(part(new THREE.BoxGeometry(0.55, 0.22, 0.75), cPitch, fx + 0.95, 0.2, fz + 0.1));
        // 炭堆 + 成品（犁头 / 铜盆）
        sp.push(part(new THREE.DodecahedronGeometry(0.32, 0), cRockDeep, fx - 0.9, 0.18, fz + 0.6));
        if (isBronze) {
          sp.push(part(new THREE.CylinderGeometry(0.5, 0.3, 0.26, 12), cBronze, x + 0.4, 0.13, z + 1.25));
          sp.push(part(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 10), cBronze, x - 1.5, 0.7, z + 1.4, 0, 0, Math.PI / 2));
        } else {
          sp.push(part(new THREE.ConeGeometry(0.22, 0.55, 4), cBasalt, x + 0.3, 0.12, z + 1.3, 0.5, Math.PI / 2));
          sp.push(part(new THREE.BoxGeometry(0.08, 0.08, 1.2), cWood, x - 0.4, 0.06, z + 1.3, 0.3));
        }
        forges.push({ si, eras: s.eraPhases, mouth: [fx, 0.55, fz + 0.88], phase: ph });
        const smith = s.workers[0];
        const yaw = Math.atan2(-(anvilZ - smith.at[1]), anvilX - smith.at[0]);
        const reach = Math.max(0, 1 - 0.62 / Math.max(0.7, Math.hypot(anvilX - smith.at[0], anvilZ - smith.at[1])));
        hammers.push({
          si,
          eras: s.eraPhases,
          px: smith.at[0] + (anvilX - smith.at[0]) * reach,
          py: 1.6,
          pz: smith.at[1] + (anvilZ - smith.at[1]) * reach,
          yaw,
          phase: ph,
          anvil: [anvilX, 0.86, anvilZ],
        });
        break;
      }
      case 'winnowing': {
        // 夯实圆禾场 + 石缘 + 中心谷堆 + 簸箕 + 叉
        sp.push(part(new THREE.CylinderGeometry(2.15, 2.2, 0.08, 24), cThreshing, x, 0.04, z));
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          sp.push(part(new THREE.DodecahedronGeometry(0.2, 0), cStone, x + Math.cos(a) * 2.25, 0.1, z + Math.sin(a) * 2.25));
        }
        sp.push(part(new THREE.ConeGeometry(0.95, 0.75, 14), cGold, x, 0.45, z));
        sp.push(part(new THREE.ConeGeometry(0.55, 0.4, 10), cGold, x + 0.95, 0.28, z - 0.7));
        sp.push(part(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12), cWood, x - 1.2, 0.1, z - 1.2));
        for (let wi = 0; wi < s.workers.length; wi++) {
          const w = s.workers[wi];
          const [fx, fz] = faceOf(w.at, w.faceTo);
          winnows.push({
            si,
            eras: s.eraPhases,
            from: [w.at[0] + fx * 0.55, 1.4, w.at[1] + fz * 0.55 + 0.12],
            to: [x + (w.at[0] - x) * 0.2, 0.75, z + (w.at[1] - z) * 0.2],
            phase: ph + wi * 0.47,
          });
        }
        break;
      }
      case 'pottery': {
        // 窑匠转轮（下石盘）+ 一排晾干的陶罐 + 泥料堆 + 小窑
        sp.push(part(new THREE.CylinderGeometry(0.5, 0.55, 0.4, 12), cStone, x, 0.2, z));
        sp.push(part(new THREE.BoxGeometry(0.9, 0.16, 0.5), cWood, x + 0.95, 0.38, z));
        for (let k = 0; k < 5; k++) {
          const r = 0.22 + (k % 2) * 0.06;
          sp.push(part(new THREE.CylinderGeometry(r * 0.7, r, 0.55 + (k % 3) * 0.1, 9), cTerra, x - 0.4 + k * 0.55, 0.3, z + 0.95));
        }
        sp.push(part(new THREE.DodecahedronGeometry(0.42, 0), cMud, x - 1.25, 0.25, z - 0.55));
        sp.push(part(new THREE.CylinderGeometry(0.62, 0.78, 1.05, 12), cMud, x + 2.6, 0.52, z - 0.4));
        sp.push(part(new THREE.SphereGeometry(0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cMud, x + 2.6, 1.05, z - 0.4));
        wheels.push({ si, eras: s.eraPhases, x, y: 0.46, z, phase: ph });
        break;
      }
      case 'donkey_haul':
        // 驴道两端的货堆（起点卸货 / 终点装货）
        sp.push(part(new THREE.CylinderGeometry(0.26, 0.34, 0.72, 8), cTerra, x - 2.9, 0.36, z - 4.2));
        sp.push(part(new THREE.DodecahedronGeometry(0.4, 0), cLinen, x - 3.3, 0.36, z - 3.7));
        sp.push(part(new THREE.DodecahedronGeometry(0.38, 0), cGold, x + 2.7, 0.34, z + 4.1));
        break;
    }
    for (let k = spBefore; k < sp.length; k++) staticSite[key].push(si);
  };

  sites.forEach(buildSite);

  // —— 静态道具：按时代各 1 个 Mesh ——
  const staticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.03 });
  const staticMeshes: Array<{ mesh: THREE.Mesh; key: 'both' | CityEraPhase; vSite: Uint16Array; y0: Float32Array }> = [];
  for (const key of ['both', 'first_temple', 'second_temple'] as const) {
    if (staticParts[key].length === 0) continue;
    const counts = staticParts[key].map((g) => g.getAttribute('position').count);
    const vSite = new Uint16Array(counts.reduce((a, b) => a + b, 0));
    let off = 0;
    counts.forEach((c, i) => {
      vSite.fill(staticSite[key][i], off, off + c);
      off += c;
    });
    const mesh = new THREE.Mesh(mergeTinted(staticParts[key]), staticMat);
    mesh.name = `work-sites-static-${key}`;
    group.add(mesh);
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const y0 = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) y0[i] = pos.getY(i);
    staticMeshes.push({ mesh, key, vSite, y0 });
  }

  // —— 工人精灵：每个图集 1 个 InstancedMesh（5 列 8 向 × 4 行步态） ——
  const spriteMeshes = {} as Record<WorkSpriteKind, { mesh: THREE.InstancedMesh; dir: THREE.InstancedBufferAttribute; row: THREE.InstancedBufferAttribute } | null>;
  for (const kind of ['man', 'woman', 'elder'] as const) {
    const n = kindCount[kind];
    if (n === 0) {
      spriteMeshes[kind] = null;
      continue;
    }
    const geo = new THREE.PlaneGeometry(WORK_SPRITE_HEIGHT, WORK_SPRITE_HEIGHT);
    geo.translate(0, WORK_SPRITE_HEIGHT * 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.36, side: THREE.DoubleSide, forceSinglePass: true, color: ctx.palette.spriteTint });
    mat.map = loadCityTexture(ctx, WORK_SITE_SPRITES[kind], { noMipmap: true, transparentPlaceholder: true }, (t) => {
      mat.map = t;
      mat.needsUpdate = true;
    });
    patchInstancedDirectionalMaterial(mat, 5, 4);
    const dir = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    dir.setUsage(THREE.DynamicDrawUsage);
    const row = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    row.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDirCell', dir);
    geo.setAttribute('aAnimRow', row);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.name = `work-sites-${kind}`;
    mesh.frustumCulled = false;
    group.add(mesh);
    spriteMeshes[kind] = { mesh, dir, row };
  }

  // —— 脚底接触阴影（工人 + 驴）1 个 DrawCall ——
  const shadowGeo = new THREE.PlaneGeometry(2.4, 1.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ map: ctx.shadowTex, transparent: true, opacity: PERSON_FOOT_SHADOW_OPACITY, depthWrite: false });
  const shadows = slotted(shadowGeo, shadowMat, [...persons.map((p) => p.eras), ...donkeys.map((d) => d.eras)], 'work-sites-shadows', group);

  // —— 动画道具：每类 1 个 InstancedMesh ——
  const warmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
  const jarGeo = mergeTinted([
    part(new THREE.CylinderGeometry(0.2, 0.27, 0.5, 9), cTerra, 0, 0.25, 0),
    part(new THREE.CylinderGeometry(0.1, 0.18, 0.16, 9), cTerra, 0, 0.56, 0),
  ]);
  const jars = slotted(jarGeo, warmMat, [...dipJars.map((j) => j.eras), ...headJars.map((j) => j.eras)], 'work-sites-jars', group);

  // 驴：身体 / 颈 / 头 / 耳 / 四腿 / 尾 + 两侧驮筐与货
  const donkeyGeo = buildPackDonkeyGeometry({
    coat: cDonkey,
    belly: cDonkeyBelly,
    tail: cRockDeep,
    basket: cWood,
    goodsA: cGold,
    goodsB: cTerra,
    blanket: cScarlet,
  });
  const donkeyMesh = slotted(donkeyGeo, warmMat, donkeys.map((d) => d.eras), 'work-sites-donkeys', group);

  const shuttleGeo = mergeTinted([part(new THREE.BoxGeometry(0.42, 0.08, 0.1), cCedar, 0, 0, 0), part(new THREE.BoxGeometry(0.1, 0.1, 0.12), cLinen, 0, 0, 0)]);
  const shuttleMesh = slotted(shuttleGeo, warmMat, shuttles.map((s) => s.eras), 'work-sites-shuttles', group);

  // 锤：枢轴在手部，柄沿 +X 伸出，锤头在末端
  const hammerGeo = mergeTinted([
    part(new THREE.BoxGeometry(0.98, 0.1, 0.1), cWood, 0.47, 0, 0),
    part(new THREE.BoxGeometry(0.28, 0.44, 0.26), cBasalt, 0.95, 0, 0),
  ]);
  const hammerMesh = slotted(hammerGeo, warmMat, hammers.map((h) => h.eras), 'work-sites-hammers', group);

  const wheelGeo = mergeTinted([
    part(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 14), cWood, 0, 0, 0),
    part(new THREE.CylinderGeometry(0.17, 0.22, 0.36, 10), cTerra, 0, 0.22, 0),
    part(new THREE.BoxGeometry(0.1, 0.1, 0.12), cPitch, 0.4, 0.05, 0),
    part(new THREE.BoxGeometry(0.08, 0.14, 0.08), cMud, 0.17, 0.3, 0),
  ]);
  const wheelMesh = slotted(wheelGeo, warmMat, wheels.map((w) => w.eras), 'work-sites-wheels', group);

  // 炉口余烬（闪烁）+ 火星上飘 + 扬谷颗粒：自发光 MeshBasic + per-instance 颜色
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const emberMesh = slotted(new THREE.BoxGeometry(0.5, 0.36, 0.1), glowMat, forges.map((f) => f.eras), 'work-sites-embers', group);
  const SPARKS_PER_FORGE = 9;
  const sparkEras: Eras[] = [];
  for (const f of forges) for (let k = 0; k < SPARKS_PER_FORGE; k++) sparkEras.push(f.eras);
  const sparkMesh = slotted(new THREE.BoxGeometry(0.07, 0.07, 0.07), glowMat.clone(), sparkEras, 'work-sites-sparks', group);
  const GRAINS_PER_TOSS = 16;
  const grainEras: Eras[] = [];
  for (const w of winnows) for (let k = 0; k < GRAINS_PER_TOSS; k++) grainEras.push(w.eras);
  const grainMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const grainMesh = slotted(new THREE.BoxGeometry(0.07, 0.07, 0.07), grainMat, grainEras, 'work-sites-grain', group);
  for (let i = 0; i < grainEras.length; i++) grainMesh.mesh.setColorAt(i, i % 3 === 0 ? cLinen : cGoldBright);
  for (let i = 0; i < sparkEras.length; i++) sparkMesh.mesh.setColorAt(i, i % 2 === 0 ? cGoldBright : cEmber);
  for (let i = 0; i < forges.length; i++) emberMesh.mesh.setColorAt(i, cEmber);

  const put = (s: Slotted, i: number, phase: CityEraPhase, lift = 0) => {
    if (!s.eras[i].includes(phase)) {
      s.mesh.setMatrixAt(i, ZERO);
      return false;
    }
    dummy.position.y += lift;
    dummy.updateMatrix();
    s.mesh.setMatrixAt(i, dummy.matrix);
    return true;
  };

  const update = (t: number, bearingRad: number, phase: CityEraPhase) => {
    for (const sm of staticMeshes) sm.mesh.visible = sm.key === 'both' || sm.key === phase;
    const toCamX = Math.sin(bearingRad);
    const toCamZ = Math.cos(bearingRad);

    // 工人：站定的用静帧 + 轻起伏；走动的沿往返折线迈步
    for (let pi = 0; pi < persons.length; pi++) {
      const p = persons[pi];
      const sm = spriteMeshes[p.kind];
      if (!sm) continue;
      const active = p.eras.includes(phase);
      let x = p.x;
      let z = p.z;
      let y = base[p.si];
      let dx = p.faceX;
      let dz = p.faceZ;
      let frame = p.slot % 4;
      let squash = 1;
      if (p.walk) {
        const dist = p.walk.phase * p.walk.totalLen + t * p.walk.speed;
        const s = samplePolyline(p.walk.segments, p.walk.totalLen, dist);
        x = s.x;
        y = s.y + base[p.si];
        z = s.z;
        dx = s.dx;
        dz = s.dz;
        frame = t > 0 ? Math.floor(dist / 0.56) % 4 : 0;
      } else {
        squash = 1 - p.bobAmp * (0.5 + 0.5 * Math.sin(t * p.bobRate * Math.PI * 2 + p.bobPhase * 6.28));
      }
      p.cx = x;
      p.cy = y;
      p.cz = z;
      p.dx = dx;
      p.dz = dz;
      const cell = computeEightDirCell(dx, dz, toCamX, toCamZ);
      sm.dir.setXY(p.slot, cell.col, cell.flipX);
      sm.row.setX(p.slot, frame);
      if (active) {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, bearingRad, 0);
        dummy.scale.set(1, squash, 1);
        dummy.updateMatrix();
        sm.mesh.setMatrixAt(p.slot, dummy.matrix);
      } else {
        sm.mesh.setMatrixAt(p.slot, ZERO);
      }
      dummy.position.set(x + 0.34, y + 0.05, z + 0.26);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.45, 1, 1.45);
      put(shadows, pi, phase);
    }
    for (const kind of ['man', 'woman', 'elder'] as const) {
      const sm = spriteMeshes[kind];
      if (!sm) continue;
      sm.mesh.instanceMatrix.needsUpdate = true;
      sm.dir.needsUpdate = true;
      sm.row.needsUpdate = true;
    }

    // 陶罐：井边起落 + 头顶水罐跟人走
    let ji = 0;
    for (const j of dipJars) {
      const u = 0.5 + 0.5 * Math.sin(t * 1.15 + j.phase * 6.28);
      dummy.position.set(j.x, j.bottom + (j.top - j.bottom) * u, j.z);
      dummy.rotation.set(0, 0, (1 - u) * 0.35);
      dummy.scale.setScalar(1);
      put(jars, ji++, phase, base[j.si]);
    }
    for (const h of headJars) {
      const w = h.who;
      dummy.position.set(w.cx + toCamX * 0.12, w.cy + WORK_SPRITE_HEIGHT * 0.79, w.cz + toCamZ * 0.12);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.92);
      put(jars, ji++, phase);
    }
    jars.mesh.instanceMatrix.needsUpdate = true;

    // 驴：跟在牵驴人身后 lag 米，朝路径切线方向，蹄步轻颠
    for (let di = 0; di < donkeys.length; di++) {
      const d = donkeys[di];
      const w = d.leader.walk;
      if (!w) continue;
      const dist = w.phase * w.totalLen + t * w.speed - d.lag;
      const s = samplePolyline(w.segments, w.totalLen, dist);
      const bounce = t > 0 ? Math.abs(Math.sin(dist * Math.PI * 1.6)) * 0.05 : 0;
      dummy.position.set(s.x, s.y + bounce, s.z);
      dummy.rotation.set(0, Math.atan2(s.dx, s.dz), 0);
      dummy.scale.setScalar(1);
      put(donkeyMesh, di, phase, base[d.leader.si]);
      dummy.position.set(s.x + 0.34, s.y + 0.05, s.z + 0.26);
      dummy.rotation.set(0, Math.atan2(s.dx, s.dz), 0);
      dummy.scale.set(1.1, 1, 1.5);
      put(shadows, persons.length + di, phase, base[d.leader.si]);
    }
    donkeyMesh.mesh.instanceMatrix.needsUpdate = true;
    shadows.mesh.instanceMatrix.needsUpdate = true;

    // 梭子沿织口来回
    for (let i = 0; i < shuttles.length; i++) {
      const s = shuttles[i];
      const off = Math.sin(t * 1.7 + s.phase) * s.half;
      dummy.position.set(s.x, s.y, s.z + off);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(1);
      put(shuttleMesh, i, phase, base[s.si]);
    }
    shuttleMesh.mesh.instanceMatrix.needsUpdate = true;

    // 锤：慢抬快落，落点砸在砧面；落下瞬间砧面迸火星（与炉口火星共用）
    const hammerHit: number[] = [];
    for (let i = 0; i < hammers.length; i++) {
      const h = hammers[i];
      const u = (t * 0.95 + h.phase) % 1;
      const k = u < 0.7 ? u / 0.7 : 1 - (u - 0.7) / 0.3;
      const swing = -0.95 + 1.95 * (u < 0.7 ? k * k * (3 - 2 * k) : k);
      dummy.position.set(h.px, h.py, h.pz);
      dummy.rotation.set(0, h.yaw, swing);
      dummy.scale.setScalar(1);
      put(hammerMesh, i, phase, base[h.si]);
      hammerHit.push(t > 0 ? u : 0.5);
    }
    hammerMesh.mesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < forges.length; i++) {
      const f = forges[i];
      const flick = 0.78 + 0.22 * Math.sin(t * 11.3 + i * 2.1) * Math.sin(t * 6.7 + i);
      dummy.position.set(f.mouth[0], f.mouth[1], f.mouth[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, flick, 1);
      put(emberMesh, i, phase, base[f.si]);
      emberMesh.mesh.setColorAt(i, tmpColor.copy(cEmber).lerp(cGoldBright, 0.5 + 0.5 * Math.sin(t * 9.1 + i * 3)));
      const anvil = hammers[i]?.anvil;
      const hitU = hammerHit[i] ?? 0.5;
      for (let k = 0; k < SPARKS_PER_FORGE; k++) {
        const si = i * SPARKS_PER_FORGE + k;
        if (k < 3 && anvil) {
          // 砧面迸溅（只在锤落下后 0.12 周期内可见）
          const burst = hitU < 0.12 ? hitU / 0.12 : -1;
          if (burst < 0) {
            sparkMesh.mesh.setMatrixAt(si, ZERO);
            continue;
          }
          const a = k * 2.1 + f.phase * 6.28;
          dummy.position.set(anvil[0] + Math.cos(a) * burst * 0.6, anvil[1] + burst * 0.5 - burst * burst * 0.35, anvil[2] + Math.sin(a) * burst * 0.6);
          dummy.scale.setScalar(1 - burst * 0.6);
        } else {
          const r = (k / SPARKS_PER_FORGE + t * 0.42 + f.phase) % 1;
          dummy.position.set(
            f.mouth[0] + Math.sin(k * 1.7 + t * 2.3) * 0.2 * r + 0.1,
            1.95 + r * 2.4,
            f.mouth[2] - 0.88 + Math.cos(k * 2.3 + t * 1.9) * 0.2 * r + 0.3 * r,
          );
          dummy.scale.setScalar(Math.max(0.05, 1 - r));
        }
        put(sparkMesh, si, phase, base[f.si]);
      }
    }
    emberMesh.mesh.instanceMatrix.needsUpdate = true;
    if (emberMesh.mesh.instanceColor) emberMesh.mesh.instanceColor.needsUpdate = true;
    sparkMesh.mesh.instanceMatrix.needsUpdate = true;

    // 扬场：谷粒抛物线落回谷堆，糠秕随风飘向东南
    for (let wi = 0; wi < winnows.length; wi++) {
      const w = winnows[wi];
      const c = (t * 0.5 + w.phase) % 1;
      for (let k = 0; k < GRAINS_PER_TOSS; k++) {
        const gi = wi * GRAINS_PER_TOSS + k;
        const p = c / 0.6;
        if (t <= 0 || p > 1) {
          grainMesh.mesh.setMatrixAt(gi, ZERO);
          continue;
        }
        const spread = (k - GRAINS_PER_TOSS / 2) / GRAINS_PER_TOSS;
        const chaff = k % 3 === 0;
        const drift = chaff ? p * 1.4 : 0;
        dummy.position.set(
          w.from[0] + (w.to[0] - w.from[0]) * p + spread * 0.5 * p + drift,
          w.from[1] + (w.to[1] - w.from[1]) * p + 4 * p * (1 - p) * (chaff ? 1.6 : 1.2) + spread * 0.12,
          w.from[2] + (w.to[2] - w.from[2]) * p + Math.sin(k * 2.4) * 0.3 * p + drift * 0.4,
        );
        dummy.rotation.set(0, k, 0);
        dummy.scale.setScalar(chaff ? 1.3 : 1);
        put(grainMesh, gi, phase, base[w.si]);
      }
    }
    grainMesh.mesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, t * 4.2 + w.phase, 0);
      dummy.scale.setScalar(1);
      put(wheelMesh, i, phase, base[w.si]);
    }
    wheelMesh.mesh.instanceMatrix.needsUpdate = true;
  };

  let lastT = 0;
  let lastBearing = 0;
  let lastPhase: CityEraPhase = 'first_temple';
  const resnap = (groundAt: (x: number, z: number) => number) => {
    sites.forEach((st, i) => (base[i] = groundAt(st.pos[0], st.pos[2])));
    for (const sm of staticMeshes) {
      const pos = sm.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, sm.y0[i] + base[sm.vSite[i]]);
      pos.needsUpdate = true;
      sm.mesh.geometry.computeBoundingSphere();
    }
    update(lastT, lastBearing, lastPhase);
  };
  const trackedUpdate: WorkSitesHandle['update'] = (t, bearingRad, phase) => {
    lastT = t;
    lastBearing = bearingRad;
    lastPhase = phase;
    update(t, bearingRad, phase);
  };

  return { group, update: trackedUpdate, resnap };
}
