/**
 * 挪亚方舟 · 博物馆级主流巨舰工程 1:1 3D 精雕模型（NoahArkMuseumBuilder）
 *
 * 严格遵循《创世记》6:14–16、7:16、8:6–12 并对标主流圣经工程博物馆（Ark Encounter / Tim Lovett 考据）：
 * - 严格 300 × 50 × 30 肘比例（长 100 × 宽 16.67 × 高 10 场景单位，1 单位 = 3 肘，长宽比 6:1）
 * - 无风帆、无桅杆、无船舵：依靠长宽比、深水龙骨与首尾稳浪鳍在巨浪中自动顺浪稳船
 * - 真实三维曲面放样船身（平底圆舭 + 微倾船舷 + 首尾弧形收束 + 标志性船艏防浪首鳍与船艉稳流鳍）
 * - 横向歌斐木叠板 + 水线以下深褐松香防水涂层（程序化 CanvasTexture，100% 令牌驱动零硬编码）
 * - 缓坡人字防暴雨木顶 + 贯通全船的「顶下一肘透光通风脊楼（Tsohar）」+ 创 8:6 天窗与白鸽
 * - 剖面透视保留完整首尾船形轮廓，优雅敞开右舷中段展示弧形内肋骨与上中下三层甲板生态
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from './BiblicalStructures3D';

import { createArkPlankingTexture } from './NoahArkHullGeometry';
import { buildArkDryDockAndKeel, buildArkHullShell, buildArkBowSternFins, buildArkDoorAndRamp, buildArkRoofAndTsohar } from './NoahArkMuseumHullSections';
import { buildArkInteriorDecks, buildArkFamilyAndScale } from './NoahArkMuseumInteriorSections';

/** 构建主流博物馆级 1:1 挪亚方舟 3D 模型 */
function createNoahArkMuseumContext(pal: ArchColorPalette) {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const flames: THREE.Mesh[] = [];

  // ── 材质库（全部读取 tokens.css 色板，零硬编码） ──
  const plankTex = createArkPlankingTexture(pal);
  if (plankTex) track(plankTex);

  const hullOuterMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.linen,
      map: plankTex ?? undefined,
      bumpMap: plankTex ?? undefined,
      bumpScale: 0.14,
      roughness: 0.74,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const hullRoofMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.pitch,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const timberDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.acacia,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const cedarDeckMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.cedar,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.bronze,
      roughness: 0.36,
      metalness: 0.78,
    }),
  );
  const goldStrawMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.gold,
      roughness: 0.85,
      metalness: 0.06,
    }),
  );
  const linenMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.linen,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.limestoneShade,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const emberMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.ember,
      emissive: pal.ember,
      emissiveIntensity: 1.45,
      roughness: 0.35,
    }),
  );
  const clerestoryGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.goldBright,
      emissive: pal.gold,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      transparent: true,
      opacity: 0.78,
    }),
  );

  // ── 尺寸参数（严格 300 × 50 × 30 肘 = 100 × 16.67 × 10 场景单位） ──
  const L = 100.0;
  const halfL = L * 0.5; // 50
  const halfW = 16.67 * 0.5; // 8.335
  const hullH = 9.4;
  const keelH = 0.9;
  const baseY = keelH;

  const starboardCutawayGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  const upperDeckGroup = new THREE.Group();
  const middleDeckGroup = new THREE.Group();
  root.add(starboardCutawayGroup, roofGroup, upperDeckGroup, middleDeckGroup);
  return { pal, root, disposables, track, flames, plankTex, hullOuterMat, hullRoofMat, timberDarkMat, cedarDeckMat, bronzeMat, goldStrawMat, linenMat, stoneMat, emberMat, clerestoryGlowMat, L, halfL, halfW, hullH, keelH, baseY, starboardCutawayGroup, roofGroup, upperDeckGroup, middleDeckGroup };
}
export type NoahArkMuseumContext = ReturnType<typeof createNoahArkMuseumContext>;

export function buildNoahArkMuseum3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const c0 = createNoahArkMuseumContext(pal);
  buildArkDryDockAndKeel(c0);
  buildArkHullShell(c0);
  buildArkBowSternFins(c0);
  const c4 = { ...c0, ...buildArkDoorAndRamp(c0) };
  const c5 = { ...c4, ...buildArkRoofAndTsohar(c4) };
  const c6 = { ...c5, ...buildArkInteriorDecks(c5) };
  buildArkFamilyAndScale(c6);
  const { root, disposables, flames, starboardCutawayGroup, roofGroup, upperDeckGroup, middleDeckGroup, guideGroup } = c6;

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      starboardCutawayGroup.visible = true;
      roofGroup.visible = true;
      guideGroup.visible = false;
      roofGroup.position.set(0, 0, 0);
      upperDeckGroup.position.set(0, 0, 0);
      middleDeckGroup.position.set(0, 0, 0);
    } else if (mode === 'cutaway') {
      starboardCutawayGroup.visible = false;
      roofGroup.visible = true;
      guideGroup.visible = false;
      roofGroup.position.set(0, 0, 0);
      upperDeckGroup.position.set(0, 0, 0);
      middleDeckGroup.position.set(0, 0, 0);
    } else {
      starboardCutawayGroup.visible = false;
      roofGroup.visible = true;
      guideGroup.visible = true;
      roofGroup.position.set(0, 11.2, 0);
      upperDeckGroup.position.set(0, 5.8, 0);
      middleDeckGroup.position.set(0, 2.6, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [36, 17, 50],
      target: [-4, 5.2, 2],
    },
    hotspotCameras: {
      ark_hull: { pos: [52, 20, 52], target: [0, 5.4, 1], preferCutaway: false },
      ark_window: { pos: [36, 19, 26], target: [10, 11.2, 0], preferCutaway: false },
      ark_upper_deck: { pos: [20, 13, 24], target: [22, 8.2, -1], preferCutaway: true },
      ark_middle_deck: { pos: [4, 10, 25], target: [2, 5.2, -2], preferCutaway: true },
      ark_lower_door: { pos: [-12, 4.8, 28], target: [-13, 2.2, 13], preferCutaway: false },
    },
    setViewMode,
    update: (t: number) => {
      flames.forEach((f, idx) => {
        f.scale.setScalar(1 + Math.sin(t * 6.4 + idx * 1.9) * 0.14);
      });
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
