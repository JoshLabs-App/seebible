/**
 * 《创世记》1–50 章《帝国时代 II: 决定版》风格 HD-2D 复合古文明建筑群与分级大小比例引擎
 *
 * 视觉与比例核心法则（大小比例铁律 + 历史考据铁律 + 零硬编码色值）：
 * 1. 全境 19 处古邦名城采用 23 张统一画风的高精 2.5D 等轴测手绘古建筑透明精灵（/sprites/genesis/*.webp）：
 *    - 18 张精选复用自 01圣经游戏 博物馆级建筑精灵（吉萨金字塔神庙、吾珥南纳大塔庙、巴别塔、平顶方舟 Tebah、围墙城邦、埃及大粮仓、所多玛废墟、迦南城门楼、泥砖集市/院落/民居、石圈井、原石祭坛、浇油石柱、黑山羊绒帐棚、圣橡）；
 *    - 5 张同笔触补绘专属文明奇观（哈兰蜂巢泥砖村落、尼尼微亚述双塔要塞、歌珊尼罗河农庄绿洲、西珥山玫瑰红岩以东山寨、撒冷摩利亚山城与岭巅祭坛）。
 * 2. 三级文明体量 + 真实地理间距硬上限（严格防碰撞比例体系）：
 *    - 帝都奇观（wonder, 1.02–1.12x）：孟菲斯金字塔、巴别塔、吾珥大塔庙、尼尼微要塞、亚拉腊平顶方舟、哈兰蜂巢古城；
 *    - 区域名城（city, 0.70–0.86x）：大马士革、西珥红岩山寨、歌珊农庄、撒冷摩利亚、示剑城门、希伯仑幔利、非利士基拉耳、但古城门；
 *    - 圣迹井坛（site, 0.58–0.74x）：所多玛废墟、别是巴盟约石井、书珥旷野泉井、多坍牧营、伯特利天梯石柱；
 *    - 每城按真实地理最近邻距离设定 maxWorldSize 硬上限，并对迦南超密区（间距仅 23–54 单位的伯特利/希伯仑/基拉耳/多坍/但）实施高空渐进显隐与拉近绽放，彻底杜绝建筑重叠挤压。
 * 3. 主次错落的《帝国时代》城邦聚落编组（动态高度 LOD）：
 *    - 高空创世全图（r > 1350）突出清爽大气的主奇观剪影，零杂乱小点；
 *    - 推进至古邦区览与名城特写（r < 1350）时，周边附属泥砖屋、国家大粮仓、集市、黑毛帐棚、石圈井、原石坛与圣橡按真实建筑主次比例（主建筑 1.0x / 附属建筑 0.36–0.56x / 帐棚水井 0.28–0.42x）丝滑生长而出。
 * 4. 相机俯仰角补偿等轴测投影：
 *    - 高空俯视（phi=0.25）时自动温和仰角面向视点，保证金字塔、巴别塔与城垣立体舒展绝不压扁；
 *    - 地面铺设柔和椭圆接触暗晕，彻底取代僵硬圆饼底盘，让古文明建筑如自然生长于真实圣地山川之上。
 */

import { genesisSpriteUrl } from '../data/spriteAliases';
import * as THREE from 'three';
import {
  GENESIS_LANDMARK_SPOTS,
  GENESIS_REALMS,
  type GenesisRouteTone,
} from '../data/genesisWorldAtlas';
import { latLonToWorld, sampleLevantElevation } from './levantTerrain';
import { RouteNavigationBeacon } from './routeBeaconVisual';

import { SETTLEMENT_BLUEPRINTS, clamp01, type GenesisAtlasPalette, type SpritePartInstance, type BuildingPartSpec, type PlacedLandmarkEntry, type PlacedRealmEntry } from './GenesisLandmarksBlueprints';
import { buildGenesisMigrationRoutes, type GenesisRouteLine } from './GenesisLandmarksRoutes';
export type { GenesisAtlasPalette, PlacedLandmarkEntry, PlacedRealmEntry } from './GenesisLandmarksBlueprints';

export class GenesisWorldLandmarksSystem {
  public readonly group = new THREE.Group();
  public readonly landmarks = new Map<string, PlacedLandmarkEntry>();
  public readonly realms = new Map<string, PlacedRealmEntry>();
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  private readonly texCache = new Map<string, THREE.Texture>();
  private readonly spriteMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly sharedUnitPlane: THREE.PlaneGeometry;
  private readonly sharedShadowPlane: THREE.PlaneGeometry;

  private readonly routeLines: GenesisRouteLine[] = [];
  private activeRouteBeacon?: RouteNavigationBeacon;
  private readonly tmpBeaconPos = new THREE.Vector3();
  private readonly tmpBeaconTan = new THREE.Vector3();
  private readonly tmpWorldUp = new THREE.Vector3(0, 1, 0);

  private selectedSpotId: string | null = null;
  private activeRealmFilter: string | null = null;
  private activeRouteId: string | null = null;
  private showAllRoutes = false;

  constructor(
    private readonly palette: GenesisAtlasPalette,
    private readonly loader: THREE.TextureLoader,
    private readonly shadowBlobTex: THREE.Texture,
    private readonly onTextureReady?: () => void,
  ) {
    // 所有帝国时代建筑精灵统一基线：底部紧贴 y=0，向上挺立，绝无漂浮或埋地偏差！
    this.sharedUnitPlane = new THREE.PlaneGeometry(1, 1);
    this.sharedUnitPlane.translate(0, 0.48, 0);

    this.sharedShadowPlane = new THREE.PlaneGeometry(1, 0.7);
    this.sharedShadowPlane.rotateX(-Math.PI * 0.5);

    this.buildRealmBoundaries();
    this.buildAllLandmarkDioramas();
    this.buildGenesisMigrationRoutes();
  }

  private loadSpriteTexture(filename: string): THREE.Texture {
    const cached = this.texCache.get(filename);
    if (cached) return cached;

    const tex = this.loader.load(genesisSpriteUrl(filename), () => {
      this.onTextureReady?.();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.texCache.set(filename, tex);
    return tex;
  }

  private createPartInstance(spec: BuildingPartSpec, isHero: boolean): SpritePartInstance {
    const anchor = new THREE.Group();
    anchor.position.set(spec.offsetX, 0.03, spec.offsetZ);

    // 柔和椭圆贴地暗影（替代僵硬圆饼基座，让古建筑宛如原生坐落于中东实景山川之上！）
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowBlobTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      opacity: isHero ? 0.56 : 0.46,
    });
    const shadowMesh = new THREE.Mesh(this.sharedShadowPlane, shadowMat);
    const shScale = spec.relScale * (spec.shadowScale ?? 1.0);
    shadowMesh.scale.set(shScale, 1, shScale);
    shadowMesh.position.y = 0.01;
    shadowMesh.renderOrder = 3;
    anchor.add(shadowMesh);

    const holder = new THREE.Group();
    const tex = this.loadSpriteTexture(spec.sprite);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: this.palette.spriteTint.clone(),
      transparent: true,
      alphaTest: 0.2,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.spriteMaterials.push(spriteMat);

    const spriteMesh = new THREE.Mesh(this.sharedUnitPlane, spriteMat);
    spriteMesh.scale.setScalar(spec.relScale);
    spriteMesh.renderOrder = 5;
    holder.add(spriteMesh);
    anchor.add(holder);

    return { spec, isHero, anchor, holder, spriteMesh, shadowMesh };
  }

  /**
   * 1. 七大古邦国疆域柔和地形等高边界环
   */
  private buildRealmBoundaries(): void {
    for (const realm of GENESIS_REALMS) {
      const [cwx, cwz] = latLonToWorld(realm.lat, realm.lon);
      const groundY = sampleLevantElevation(cwx, cwz);

      const segs = 72;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = 1.0 + 0.06 * Math.sin(a * 3 + realm.lon) + 0.04 * Math.cos(a * 5 - realm.lat);
        const lat = realm.lat + Math.sin(a) * realm.radiusLat * wobble;
        const lon = realm.lon + Math.cos(a) * realm.radiusLon * wobble;
        const [wx, wz] = latLonToWorld(lat, lon);
        const y = sampleLevantElevation(wx, wz) + 3.4;
        pts.push(new THREE.Vector3(wx, y, wz));
      }

      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: this.palette.realmBorder,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const borderLine = new THREE.LineLoop(geo, mat);
      this.group.add(borderLine);

      this.realms.set(realm.id, { realm, wx: cwx, wz: cwz, groundY, borderLine });
    }
  }

  /**
   * 2. 为 19 处《创世记》城邑、古邦与圣迹构建《帝国时代》风格主次复合 HD-2D 聚落
   */
  private buildAllLandmarkDioramas(): void {
    for (const spot of GENESIS_LANDMARK_SPOTS) {
      const blueprint = SETTLEMENT_BLUEPRINTS[spot.id] ?? SETTLEMENT_BLUEPRINTS.gen_damascus;
      const [wx, wz] = latLonToWorld(spot.lat, spot.lon);
      const groundY = sampleLevantElevation(wx, wz);

      const root = new THREE.Group();
      root.position.set(wx, groundY + 0.35, wz);

      // 极克制的聚焦指示细环（平日隐藏，仅在选中该城或 33 章入口时柔亮提示，绝不变成僵硬棋子圆盘！）
      const ringGeo = new THREE.RingGeometry(0.56, 0.63, 40);
      ringGeo.rotateX(-Math.PI * 0.5);
      const ringMat = new THREE.MeshBasicMaterial({
        color: spot.isCh33Entry ? this.palette.routeAbraham : this.palette.realmBorder,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });
      const selectionRing = new THREE.Mesh(ringGeo, ringMat);
      selectionRing.position.y = 0.025;
      selectionRing.renderOrder = 3;
      root.add(selectionRing);

      const parts: SpritePartInstance[] = [];
      const heroInst = this.createPartInstance(blueprint.hero, true);
      root.add(heroInst.anchor);
      parts.push(heroInst);

      for (const comp of blueprint.companions) {
        const compInst = this.createPartInstance(comp, false);
        root.add(compInst.anchor);
        parts.push(compInst);
      }

      // 透明射线点击碰撞体（支持直接点击全图建筑飞抵并弹出帝国时代城邦详情卡）
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.0, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.y = 0.45;
      hitMesh.userData = { genesisSpotId: spot.id };
      root.add(hitMesh);
      this.interactiveMeshes.push(hitMesh);

      this.group.add(root);
      this.landmarks.set(spot.id, {
        spot,
        blueprint,
        wx,
        wz,
        groundY,
        dioramaGroup: root,
        selectionRing,
        parts,
        isVisible: true,
        currentHeroSize: 60,
      });
    }
  }

  /**
   * 3. 铺设《创世记》1–50 章全部 10 条真实古商道地形丝带（沿真实河谷/山口/海道自然曲折 + 博物图册双描边 + 行进方向人字标 + 视距自适应线宽）
   */
  private buildGenesisMigrationRoutes(): void {
    this.activeRouteBeacon = buildGenesisMigrationRoutes({
      palette: this.palette,
      group: this.group,
      landmarks: this.landmarks,
      routeLines: this.routeLines,
    });
  }

  public setSelection(spotId: string | null, realmFilter: string | null): void {
    this.selectedSpotId = spotId;
    this.activeRealmFilter = realmFilter;
  }

  public setRouteSelection(routeId: string | null, showAll: boolean): void {
    this.activeRouteId = routeId;
    this.showAllRoutes = showAll;
  }

  public getRouteLabelAnchors(): {
    id: string;
    order: number;
    shortLabel: string;
    eraTag: string;
    tone: GenesisRouteTone;
    isActive: boolean;
    isTrunk: boolean;
    worldPos: THREE.Vector3;
  }[] {
    const out: {
      id: string;
      order: number;
      shortLabel: string;
      eraTag: string;
      tone: GenesisRouteTone;
      isActive: boolean;
      isTrunk: boolean;
      worldPos: THREE.Vector3;
    }[] = [];
    for (const rl of this.routeLines) {
      if (!rl.mesh.visible) continue;
      const isActive = this.activeRouteId === rl.id;
      if (this.activeRouteId && !isActive && !rl.isDefaultTrunk) continue;
      out.push({
        id: rl.id,
        order: rl.order,
        shortLabel: rl.shortLabel,
        eraTag: rl.eraTag,
        tone: rl.tone,
        isActive,
        isTrunk: rl.isDefaultTrunk,
        worldPos: rl.labelAnchor,
      });
    }
    return out;
  }

  public updateThemeTint(tintColor: THREE.Color): void {
    this.palette.spriteTint.copy(tintColor);
    for (const mat of this.spriteMaterials) {
      mat.color.copy(tintColor);
    }
  }

  /**
   * 随相机视距、方位角与俯仰角动态调度建筑体量比例、渐进聚落绽放与等轴测仰角补偿：
   * - 创世全图（r=3240）：帝都奇观 ~76–85px，区域城邦 ~42–48px，迦南/旷野核心 ~30–34px，全图零压叠；
   * - 迦南/古邦拉近（r < 1450）：超密区邻城（伯特利/希伯仑/基拉耳/多坍/但）丝滑显现；
   * - 城邦特写（r ≈ 185）：附属泥砖屋/大粮仓/黑帐棚/石井/圣橡按真实主次比例环绕绽放，宛如《帝国时代 II》实景微缩！
   */
  public update(
    cameraRadius: number,
    cameraTheta: number,
    cameraPhi: number,
    elapsedSec: number,
  ): void {
    const macroVis = clamp01((cameraRadius - 58) / 88);
    this.group.visible = macroVis > 0.01;
    if (!this.group.visible) return;

    // 连续平滑自适应基准体量：特写 (r=185) 约 27 世界单位（屏幕 ~180–210px）；全图 (r=3240) 上限 262 世界单位（屏幕 ~95px）
    const adaptiveRaw = Math.max(20, Math.min(262, cameraRadius * 0.075 + 14));
    // 等轴测俯仰补偿：高空俯拍时（phi=0.25）温和向相机后仰 57°，杜绝建筑压扁成纸条；特写斜拍（phi=0.86）保持自然立体直立
    const pitchTilt = Math.max(0.06, Math.min(1.06, (Math.PI * 0.5 - cameraPhi) * 0.76));
    // 附属城邦建筑群（民居/粮仓/黑帐棚/水井/圣橡）在 r < 1350 时随推进丝滑绽放
    const globalCompanionBloom = clamp01((1380 - cameraRadius) / 680);

    const activeRouteObj = this.activeRouteId
      ? this.routeLines.find((r) => r.id === this.activeRouteId) ?? null
      : null;

    for (const entry of this.landmarks.values()) {
      const bp = entry.blueprint;
      const isSelected = entry.spot.id === this.selectedSpotId;
      const isRealmFocused =
        Boolean(this.activeRealmFilter) && entry.spot.realmId === this.activeRealmFilter;
      const onActiveRoute = Boolean(activeRouteObj && activeRouteObj.spotSet.has(entry.spot.id));
      const inFocusScope = activeRouteObj
        ? onActiveRoute || isSelected
        : !this.activeRealmFilter || isRealmFocused;

      // 33 章近景实景核区自动退让，避免与真实 30m 示剑城门重复
      const hideCh33Close = Boolean(entry.spot.isCh33Entry) && cameraRadius < 132;

      // 高密度迦南邻城渐进显隐（选中、筛选所属古邦、或位于当前高亮路线上时立刻清晰显现！）
      let densityReveal = 1;
      if (Number.isFinite(bp.revealBelowRadius) && !isSelected && !isRealmFocused && !onActiveRoute) {
        densityReveal = clamp01((bp.revealBelowRadius - cameraRadius) / 280);
      }

      const spotVis = macroVis * densityReveal * (hideCh33Close ? 0 : 1);
      entry.isVisible = spotVis > 0.04;
      entry.dioramaGroup.visible = entry.isVisible;
      if (!entry.isVisible) {
        entry.currentHeroSize = 0;
        continue;
      }

      // 严格按文明层级缩放，同时用真实地理最近邻 maxWorldSize 硬限幅，数学杜绝城邦互相踩踏！
      const focusScaleBoost = isSelected ? 1.12 : onActiveRoute ? 1.06 : inFocusScope ? 1.0 : 0.72;
      const clampedHeroSize = Math.min(
        adaptiveRaw * bp.statureScale * focusScaleBoost,
        bp.maxWorldSize * (isSelected ? 1.1 : 1.0),
      );
      const finalGroupScale = clampedHeroSize * (0.45 + 0.55 * densityReveal);
      entry.currentHeroSize = finalGroupScale;
      entry.dioramaGroup.scale.setScalar(finalGroupScale);

      // 附属建筑显现权重：选中该城立即展开全城聚落；其余城邦在拉近推进时自然绽放
      const compBloom = isSelected ? 1.0 : globalCompanionBloom;
      const dimAlpha = inFocusScope ? 1.0 : activeRouteObj ? 0.42 : 0.58;

      for (const part of entry.parts) {
        if (part.isHero) {
          part.anchor.visible = true;
          part.holder.rotation.y = cameraTheta;
          part.spriteMesh.rotation.x = -pitchTilt;
          part.spriteMesh.material.opacity = spotVis * dimAlpha;
          part.shadowMesh.material.opacity = 0.54 * spotVis * dimAlpha;
        } else {
          const cAlpha = spotVis * compBloom * dimAlpha;
          part.anchor.visible = cAlpha > 0.04;
          if (part.anchor.visible) {
            const bloomScale = part.spec.relScale * (0.42 + 0.58 * compBloom);
            part.holder.rotation.y = cameraTheta;
            part.spriteMesh.rotation.x = -pitchTilt;
            part.spriteMesh.scale.setScalar(bloomScale);
            part.spriteMesh.material.opacity = cAlpha;
            const sh = bloomScale * (part.spec.shadowScale ?? 0.9);
            part.shadowMesh.scale.set(sh, 1, sh);
            part.shadowMesh.material.opacity = 0.44 * cAlpha;
          }
        }
      }

      // 仅在选中、当前路线经停站或 33 章入口时呈现极雅致的指示细环
      const ringAlpha = isSelected
        ? (0.48 + 0.14 * Math.sin(elapsedSec * 4.0)) * spotVis
        : onActiveRoute
          ? (0.36 + 0.1 * Math.sin(elapsedSec * 3.0)) * spotVis
          : entry.spot.isCh33Entry && inFocusScope
            ? 0.24 * spotVis
            : 0;
      entry.selectionRing.visible = ringAlpha > 0.02;
      if (entry.selectionRing.visible) {
        entry.selectionRing.material.opacity = ringAlpha;
        entry.selectionRing.material.color.copy(
          onActiveRoute && activeRouteObj
            ? activeRouteObj.color
            : isSelected || entry.spot.isCh33Entry
              ? this.palette.routeAbraham
              : this.palette.realmBorder,
        );
      }
    }

    for (const rEntry of this.realms.values()) {
      const focused = !this.activeRealmFilter || rEntry.realm.id === this.activeRealmFilter;
      rEntry.borderLine.material.opacity =
        (focused ? (this.activeRealmFilter ? 0.46 : 0.14) : 0.04) * macroVis;
    }

    // 10 条古商道丝带动态显隐、视距自适应纤细宽幅、方向人字标流动与导航标调度
    const routeNearAtten = clamp01((cameraRadius - 120) / 480);
    const adaptiveHalfW = Math.max(1.6, Math.min(10.8, cameraRadius * 0.0032));

    for (const rl of this.routeLines) {
      const isFocusedRoute = Boolean(activeRouteObj && rl.id === activeRouteObj.id);
      let targetOp = 0;
      if (activeRouteObj) {
        targetOp = isFocusedRoute
          ? 0.96
          : this.showAllRoutes
            ? 0.28
            : rl.isDefaultTrunk
              ? 0.14
              : 0;
      } else if (this.showAllRoutes) {
        targetOp = rl.isDefaultTrunk ? 0.86 : 0.56;
      } else {
        targetOp = rl.baseOpacity;
      }
      const finalOp =
        targetOp *
        macroVis *
        (isFocusedRoute ? 1.0 : 0.24 + 0.76 * routeNearAtten);
      rl.mesh.visible = finalOp > 0.015;
      if (!rl.mesh.visible) continue;

      const u = rl.mesh.material.uniforms;
      u.uOpacity.value = finalOp;
      u.uHalfWidth.value = isFocusedRoute
        ? adaptiveHalfW * 1.24
        : this.showAllRoutes
          ? adaptiveHalfW * 0.88
          : adaptiveHalfW * 0.8;
      u.uTime.value = elapsedSec;
      u.uFlowSpeed.value = isFocusedRoute ? 0.16 : 0.05;
      u.uChevronStrength.value = isFocusedRoute ? 0.88 : 0.42;
      u.uIsActive.value = isFocusedRoute ? 1.0 : 0.0;
      rl.mesh.renderOrder = isFocusedRoute ? 2 : 1;
    }

    if (this.activeRouteBeacon) {
      if (activeRouteObj && macroVis > 0.05) {
        const u = (elapsedSec * 0.022) % 1;
        activeRouteObj.curve.getPointAt(u, this.tmpBeaconPos);
        activeRouteObj.curve.getTangentAt(u, this.tmpBeaconTan);
        this.tmpBeaconPos.y += 2.4;
        const planeScale = Math.max(19, Math.min(104, adaptiveHalfW * 12.0));
        this.activeRouteBeacon.updatePose(
          this.tmpBeaconPos,
          this.tmpBeaconTan,
          this.tmpWorldUp,
          activeRouteObj.color,
          planeScale,
          macroVis,
          elapsedSec,
          u,
        );
      } else {
        this.activeRouteBeacon.hide();
      }
    }
  }

  public dispose(): void {
    this.activeRouteBeacon?.dispose();
    this.sharedUnitPlane.dispose();
    this.sharedShadowPlane.dispose();
    for (const tex of this.texCache.values()) {
      tex.dispose();
    }
    this.texCache.clear();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        if (obj.geometry !== this.sharedUnitPlane && obj.geometry !== this.sharedShadowPlane) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
