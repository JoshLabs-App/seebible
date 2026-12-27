/**
 * 真实比例耶路撒冷（D-355）总装：1 单位 = 1 米，贴 DEM，按时代挂一套 plan（城墙 / 房屋 / 地标 / 人物），
 * 远近 LOD：zoom < 15.6 只画城墙、地标、房屋低模；近景出房屋细节；≥ 15.8 出人物。
 * 由 dioramaSiteBuilders 的 jerusalem 站点（trueScale）异步加载；threeCustomLayer 每帧调用 trueScaleStep 喂地形查询。
 */
import * as THREE from 'three';
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { AnchorBuildContext } from '../../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../../sceneTokens';
import { loadCityTexture } from '../cityTextureCache';
import { getAshlarBumpTexture, getTerracottaRoofBumpTexture } from '../aoeProceduralTextures';
import { buildCirclingBirds, type CirclingBirdsHandle } from '../circlingBirds';
import { texturedMaterial } from './anchoredBatch';
import {
  buildCityLayout,
  planForEra,
  REAL_JERUSALEM_FRAME,
  resolveRealEra,
  templeStateAt,
  type CityLayout,
  type LocalMonument,
} from './cityLayout';
import type { RealTempleState } from '../../../../data/jerusalem/realCityEra';
import { getReadingChapter } from '../../readingChapter';
import { buildCityPeople, PERSON_HEIGHT, type CityPeopleHandle } from './cityPeople';
import {
  createCrowdMotionLodState,
  estimatePersonScreenPx,
  stepCrowdMotionLod,
} from '../../crowdMotionLod';
import { buildHouseField, type HouseFieldHandle } from './houseField';
import { buildMonuments, type MonumentBuild } from './monuments';
import { TerrainGrid, type ElevQuery } from './terrainGrid';
import { buildCityWalls } from './wallBuilder';
import type { AnchoredBatch } from './anchoredBatch';
import type { CityLifeHandle } from '../jerusalemCityLife';
import type { RealWorkSitesHandle } from './nearLife';

const LOD_NEAR_ZOOM = 14.5;
const IS_COMPACT = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const MAX_NEAR = IS_COMPACT ? 320 : 650;

interface EraBuild {
  group: THREE.Group;
  layout: CityLayout;
  era: RealJerusalemEra;
  walls: AnchoredBatch;
  monuments: MonumentBuild;
  houses: HouseFieldHandle;
  peopleGroup: THREE.Group;
  people?: CityPeopleHandle;
  birds?: CirclingBirdsHandle;
  /** D-357 城中过日子的人（近景按需加载） */
  life?: CityLifeHandle;
  lifeRequested?: boolean;
  /** D-349 干活的人（打水、驴驮、织布、打铁、扬场、制陶），与生活场景同批加载 */
  work?: RealWorkSitesHandle;
  snappedVersion: number;
}

/**
 * 调试出图「只显示某几件地标」（D-386 圣殿配图，D-390 推广到对拍）：页面加载前设
 * window.__jlmOnlyMonuments = ['sol-stepped', 'hez-stepped', …]（规划里的地标 id），耶路撒冷只画这几件，城墙民居人群全藏；
 * '@temple' 代表圣所、内院、祭坛与金饰。旧开关 window.__jlmTempleOnly = true 等于 ['@temple']。
 * render-compare.py 按视觉标准自动设（monumentVariants 的键 / monumentId，希律圣殿用 '@temple'）。
 */
const onlyMonuments = (): Set<string> | null => {
  const g = globalThis as { __jlmTempleOnly?: boolean; __jlmOnlyMonuments?: string[] };
  if (Array.isArray(g.__jlmOnlyMonuments) && g.__jlmOnlyMonuments.length) return new Set(g.__jlmOnlyMonuments);
  return g.__jlmTempleOnly === true ? new Set(['@temple']) : null;
};
const isTempleProper = (m: LocalMonument): boolean =>
  m.src.kind === 'temple_house' || m.src.kind === 'altar' || m.src.id === 'her-inner-courts';
const onlyFilter = (ids: Set<string>) => (m: LocalMonument): boolean => ids.has(m.src.id) || (ids.has('@temple') && isTempleProper(m));

export interface RealJerusalemStats {
  era: RealJerusalemEra;
  houses: number;
  people: number;
  /** 干活的人工作点数（近景加载后才有） */
  workSites: number;
  houseVertices: number;
  nearHouses: number;
  houseDrawCalls: number;
  gridIdle: boolean;
  base: number | null;
  crowdMode: string;
  peopleVisible: boolean;
  sampleRows: number[];
}

export function hydrateRealJerusalem(root: THREE.Group, ctx: AnchorBuildContext): void {
  root.name = 'real-jerusalem-city';
  const grid = new TerrainGrid(REAL_JERUSALEM_FRAME, 1300, IS_COMPACT ? 20 : 12);
  const c = (v: string) => new THREE.Color(readTokenColor(v));
  // 城墙与地标（圣殿山、圣殿、王宫、塔楼）：对齐博物馆复原图的米白凿石——浅色灰泥底图 + 方石凹缝凹凸，
  // 不再用深色方石贴图（平均亮度低、256px 无 mipmap 远看成深褐噪点）。民居仍用方石贴图保留层次。
  const dressedMat = texturedMaterial(null, 0.78);
  dressedMat.side = THREE.DoubleSide;
  dressedMat.bumpMap = getAshlarBumpTexture();
  dressedMat.bumpScale = 0.3;
  // 阴面抬亮：博物馆图里背光墙仍是浅米色，不发黑
  dressedMat.emissive = new THREE.Color(readTokenColor('--arch-linen')).multiplyScalar(0.3); // 补光用最中性的亮石色，不再把阴面拉黄（D-370 对拍）
  dressedMat.map = loadCityTexture(
    ctx,
    '/textures/city/jerusalem_dressed_limestone.webp', // 色相按参考照片取色生成（D-370，scripts/visual-spec/make-dressed-texture.py）
    { wrap: true, maxDim: 256 },
    (t) => {
      dressedMat.map = t;
      dressedMat.needsUpdate = true;
    },
  );
  // 金饰（圣所正面、各门楼金门、屋顶尖钉）：不贴凿石图、不吃石材的整体自发光（它会把金色洗成灰白，D-386），
  // 只带一点金色自发光保证背光面仍是金色
  const goldMat = texturedMaterial(null, 0.38);
  goldMat.metalness = 0.12;
  goldMat.emissive = new THREE.Color(readTokenColor('--arch-gold-bright')).multiplyScalar(0.22);
  const accentMat = texturedMaterial(null, 0.76);
  accentMat.bumpMap = getTerracottaRoofBumpTexture();
  accentMat.bumpScale = 0.22;
  const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 });
  const stone = c('--arch-limestone');
  const stoneShade = c('--arch-limestone-shade');
  const pal = {
    stone,
    stoneShade,
    rubble: c('--arch-rubble'),
    rubbleShade: c('--arch-rubble-shade'),
    gate: c('--arch-cedar'),
    linen: c('--arch-linen'),
    plaster: stone.clone().lerp(c('--world-mudbrick'), 0.25),
    gold: c('--arch-gold-bright'),
    bronze: c('--arch-bronze'),
    cedar: c('--arch-cedar'),
    deep: c('--world-rock-deep'),
    water: c('--world-water-shallow'),
  };

  const builds = new Map<string, EraBuild>();
  const lifePhase = new Map<string, 'first_temple' | 'second_temple'>();
  const ensure = (key: string): EraBuild => {
    const hit = builds.get(key);
    if (hit) return hit;
    const era = key.split(':')[0] as RealJerusalemEra;
    const state = key.split(':')[1] as RealTempleState;
    const layout = buildCityLayout(planForEra(era, state));
    const group = new THREE.Group();
    group.name = `real-jlm-era-${era}`;
    const walls = buildCityWalls(
      [
        { spec: layout.plan.outerWall, line: layout.outer, ring: layout.outer },
        ...layout.plan.innerWalls.map((spec, i) => ({ spec, line: layout.inner[i] })),
      ],
      layout.gates,
      pal,
      dressedMat,
      state === 'ruins',
      layout.wallStyle,
    );
    const only = onlyMonuments();
    const monuments = buildMonuments(layout.monuments, pal, dressedMat, waterMat, state, goldMat, only ? onlyFilter(only) : null);
    const houses = buildHouseField(layout.houses, { stone: dressedMat, plaster: dressedMat, accent: accentMat }) // 民居墙面与城墙同一凿石（远近统一上色）;
    const peopleGroup = new THREE.Group();
    peopleGroup.name = 'real-jlm-people';
    peopleGroup.visible = false;
    group.add(walls.mesh, monuments.stone.mesh, houses.near, houses.far, peopleGroup);
    if (monuments.gold) group.add(monuments.gold.mesh);
    if (monuments.water) group.add(monuments.water.mesh);
    if (monuments.fillLight) {
      monuments.fillLight.light.color.copy(c('--world-sun'));
      group.add(monuments.fillLight.group);
    }
    root.add(group);
    const b: EraBuild = {
      group,
      layout,
      era,
      walls,
      monuments,
      houses,
      peopleGroup,
      snappedVersion: -1,
    };
    builds.set(key, b);
    return b;
  };

  let current = 'solomon:standing';
  let lastZoom = -1;
  let lastCenter: [number, number] = [0, 0];
  let focusX = 0;
  let focusZ = 0;
  // 地形瓦片陆续到达时版本号连跳，每跳全城重贴地在手机上会连续卡帧：加载中最多每 SNAP_GAP_MS 贴一次，静下来再补最后一次
  const SNAP_GAP_MS = IS_COMPACT ? 1100 : 700;
  let lastSnapAt = -Infinity;
  const snap = (b: EraBuild) => {
    if (b.snappedVersion === grid.version) return;
    const now = performance.now();
    if (b.snappedVersion >= 0 && !grid.isIdle && now - lastSnapAt < SNAP_GAP_MS) return;
    lastSnapAt = now;
    b.snappedVersion = grid.version;
    b.walls.resnap(grid);
    b.monuments.stone.resnap(grid);
    b.monuments.gold?.resnap(grid);
    b.monuments.water?.resnap(grid);
    b.monuments.fillLight?.resnap(grid);
    b.houses.resnap(grid);
    b.work?.resnap(grid);
  };

  /** 每帧由地图层调用：喂地形、返回本地 y 零点（米，含夸张）；未就绪返回 null 不渲染 */
  root.userData.trueScaleStep = (query: ElevQuery, zoom: number, center: [number, number]): number | null => {
    const moved = Math.hypot((center[0] - lastCenter[0]) * REAL_JERUSALEM_FRAME.mPerDegLon, (center[1] - lastCenter[1]) * REAL_JERUSALEM_FRAME.mPerDegLat);
    if (moved > 250 || Math.abs(zoom - lastZoom) > 0.6) {
      lastCenter = center;
      lastZoom = zoom;
      grid.wake();
    }
    focusX = (center[0] - REAL_JERUSALEM_FRAME.lon0) * REAL_JERUSALEM_FRAME.mPerDegLon;
    focusZ = -(center[1] - REAL_JERUSALEM_FRAME.lat0) * REAL_JERUSALEM_FRAME.mPerDegLat;
    grid.step(query, IS_COMPACT ? 9 : 16);
    if (grid.base === null) return null;
    const b = ensure(current);
    snap(b);
    return grid.base;
  };

  const crowdLod = createCrowdMotionLodState();

  root.userData.livingUpdate = (_r: THREE.Group, t: number, bearing = 0, zoom = 16, era?: string, pitchDeg = 54): boolean => {
    const reading = getReadingChapter();
    current = `${resolveRealEra(reading, era)}:${templeStateAt(reading)}`;
    const b = ensure(current);
    for (const [k, v] of builds) v.group.visible = k === current;
    if (onlyMonuments()) {
      // 出图 / 对拍（render-museum-sprite.py、render-compare.py）：只留选中的地标，城墙民居人群全藏
      const keep = new Set<THREE.Object3D | undefined>([b.monuments.stone.mesh, b.monuments.gold?.mesh, b.monuments.fillLight?.group]);
      for (const ch of b.group.children) ch.visible = keep.has(ch);
      return true;
    }
    // 精模只给镜头附近：半径随缩放收放，最多 MAX_NEAR 栋（手机减半）
    const radius = 420 * Math.pow(2, 17.5 - zoom);
    // 调试 / 自检：window.__jlmForceLod = 'near' | 'far' 强制全部精模或全部方块（远近同色自检用）
    const force = (globalThis as { __jlmForceLod?: string }).__jlmForceLod;
    if (force === 'near') b.houses.focus(true, focusX, focusZ, 1e6, 1e6);
    else if (force === 'far') b.houses.focus(false, focusX, focusZ, radius, MAX_NEAR);
    else b.houses.focus(zoom >= LOD_NEAR_ZOOM, focusX, focusZ, radius, MAX_NEAR);
    const personPx = estimatePersonScreenPx(zoom, REAL_JERUSALEM_FRAME.lat0, pitchDeg, 1, PERSON_HEIGHT);
    const lod = stepCrowdMotionLod(crowdLod, personPx, t);
    if (lod.visible && !b.people) {
      b.people = buildCityPeople(ctx, b.layout, b.era);
      b.birds = buildCirclingBirds({
        count: 14,
        radiusMin: 35,
        radiusMax: 110,
        altitudeMin: 30,
        altitudeMax: 48,
        birdScale: 0.72,
        seed: b.era.length * 97 + 13,
        centerX: 40,
        centerZ: -80,
      });
      b.peopleGroup.add(b.people.group, b.birds.mesh);
    }
    if (lod.visible && !b.lifeRequested) {
      b.lifeRequested = true;
      void import('./nearLife').then(({ buildRealNearLife }) => {
        const near = buildRealNearLife(ctx, b.layout, b.era, !current.endsWith(':pre'));
        b.life = near.life;
        b.work = near.work;
        b.peopleGroup.add(near.life.group, near.work.handle.group);
        if (grid.base !== null) near.work.resnap(grid);
        lifePhase.set(current, near.phase);
        ctx.onTextureReady();
      });
    }
    b.peopleGroup.visible = lod.visible;
    if (b.birds) b.birds.mesh.visible = lod.walking;
    if (lod.visible && b.people) {
      const topAt = (x: number, z: number) => b.monuments.platformTopAt(grid, x, z);
      b.people.update(lod.animClockSec, bearing, grid, topAt, lod);
      if (lod.walking && b.birds) b.birds.update(lod.animClockSec, grid.heightAt(40, -80));
      const ph = lifePhase.get(current);
      if (b.life && ph) {
        b.life.update(lod.animClockSec, bearing, ph, {
          at: (x, z) => topAt(x, z) ?? grid.heightAt(x, z),
          version: grid.version,
        });
        b.work?.handle.update(lod.walking ? lod.animClockSec : 0, bearing, ph);
      }
    }
    return lod.walking || (lod.visible && lod.opacity < 0.995) || !grid.isIdle;
  };

  root.userData.realJerusalemStats = (): RealJerusalemStats => {
    const b = ensure(current);
    const sampleRows: number[] = [];
    if (b.people) {
      for (const ch of b.people.group.children) {
        const im = ch as THREE.InstancedMesh;
        const attr = im.geometry?.getAttribute?.('aAnimRow') as THREE.InstancedBufferAttribute | undefined;
        if (attr && sampleRows.length === 0) {
          const arr = attr.array as Float32Array;
          for (let i = 0; i < Math.min(12, arr.length); i++) sampleRows.push(arr[i]);
        }
      }
    }
    return {
      era: current.split(':')[0] as RealJerusalemEra,
      houses: b.houses.far.count + b.houses.nearStats().houses,
      people: b.people?.count ?? 0,
      workSites: b.work?.count ?? 0,
      houseVertices: b.houses.nearStats().vertices,
      nearHouses: b.houses.nearStats().houses,
      houseDrawCalls: b.houses.drawCalls,
      gridIdle: grid.isIdle,
      base: grid.base,
      crowdMode: crowdLod.mode,
      peopleVisible: b.peopleGroup.visible,
      sampleRows,
    };
  };
  // 调试 / 出图探针：一行 JSON 读当前时代、房屋数、人物数、顶点数
  (globalThis as { __realJerusalemStats?: () => RealJerusalemStats }).__realJerusalemStats = root.userData.realJerusalemStats;
  ctx.onTextureReady();
}
