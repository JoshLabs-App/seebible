/**
 * 全圣经 3D 球面历史地理与 32 条曲折古道/海航系统（MiddleEastAtlasSystem · 全圣经 66 卷总装版）
 *
 * 覆盖整个大中东、地中海、埃及、阿拉伯、两河、波斯、小亚细亚、希腊、马耳他至意大利罗马（8°E..68°E, 8°N..47°N）：
 * 1. 32 条全圣经曲折球面丝带（含创世记 10 条、出埃及与进迦南 5 条、王国先知与被掳归回 7 条、四福音耶稣生平 4 条、使徒行传保罗四次旅行与启示录七教会 6 条）；
 * 2. 博物图册级双描边丝带着色器：按五大圣经时代分色，海路航线呈现航海虚线人字标，陆路呈现古商道双描边人字标，选中单条路线时沿真实经文行进方向派出流光方向标；
 * 3. 111 处全圣经真实经纬度地标 + 同时期世界主要文明（中国/印度/埃及/希腊/罗马/波斯/赫梯/佩特拉等）全球球面标注，带屏幕空间智能防重叠筛选与点击详情考据；
 * 4. 预留球面 2.5D 《帝国时代》古文明地标精灵挂载点（Phase 2 资产画完即自动落位）。
 */

import * as THREE from 'three';
import {
  ALL_BIBLE_LANDMARKS,
  ALL_BIBLE_ROUTES,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from '../../data/bibleAllRoutes';
import { GLOBE_MONUMENTS } from '../../data/worldMonumentAssets';
import { RouteNavigationBeacon } from '../routeBeaconVisual';
import { ME_GLSL_1, ME_GLSL_2 } from './MiddleEastAtlasShaders';

import {
  LANDMARK_SCENE_MAP,
  SEA_LABELS,
  latLonToSphereVec3,
  createRoundDotTexture,
  type AtlasProjectedPin,
  type PickedGlobeMonument,
  type WorldCivPinInput,
  type BibleEraPalette,
  type SphericalRouteEntry,
  type GlobeMonumentEntry,
} from './MiddleEastAtlasTypes';
export { ME_FULL_BOUNDS, LANDMARK_SCENE_MAP, latLonToSphereVec3 } from './MiddleEastAtlasTypes';
export type { MiniSceneId, AtlasProjectedPin, PickedGlobeMonument, WorldCivPinInput, BibleEraPalette } from './MiddleEastAtlasTypes';


export class MiddleEastAtlasSystem {
  public readonly group = new THREE.Group();

  private readonly routes: SphericalRouteEntry[] = [];
  private readonly monuments: GlobeMonumentEntry[] = [];
  private readonly monumentTextures = new Map<string, THREE.Texture>();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly onTextureReady?: () => void;
  private readonly hubDotsMesh: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly civDotsMesh: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly activeBeacon: RouteNavigationBeacon;
  private readonly earthRadius: number;
  private readonly eraPalette: BibleEraPalette;

  private activeEra: BibleEraId | 'all' = 'all';
  private activeRouteId: string | null = null;
  private selectedLandmarkId: string | null = null;
  private selectedCivId: string | null = null;
  private showAllRoutes = false;
  private showCivilizations = true;
  private civilizations: WorldCivPinInput[] = [];
  private lastVisibilityOpacity = 1;

  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpCamNorm = new THREE.Vector3();
  private readonly tmpWorldPos = new THREE.Vector3();
  private readonly tmpSpotDir = new THREE.Vector3();
  private readonly tmpBeaconPt = new THREE.Vector3();
  private readonly tmpBeaconTan = new THREE.Vector3();
  private readonly tmpBeaconNorm = new THREE.Vector3();

  constructor(
    earthRadius: number,
    eraPalette: BibleEraPalette,
    onTextureReady?: () => void,
  ) {
    this.earthRadius = earthRadius;
    this.onTextureReady = onTextureReady;
    this.eraPalette = {
      genesis: eraPalette.genesis.clone(),
      exodus: eraPalette.exodus.clone(),
      kingdom: eraPalette.kingdom.clone(),
      gospels: eraPalette.gospels.clone(),
      actsPaul: eraPalette.actsPaul.clone(),
      chevronTint: eraPalette.chevronTint.clone(),
    };

    this.buildAllSphericalRoutes();
    this.buildSphericalMonuments();

    const dotTex = createRoundDotTexture();

    // 全圣经 111 处真实经纬度锚点微圆珠（固定屏幕像素圆点，贴地低空绝不放大成方块！）
    const lmPos: number[] = [];
    const markerR = earthRadius * 1.0055;
    for (const sp of ALL_BIBLE_LANDMARKS) {
      const p = latLonToSphereVec3(sp.lat, sp.lon, markerR);
      lmPos.push(p.x, p.y, p.z);
    }
    const lmGeo = new THREE.BufferGeometry();
    lmGeo.setAttribute('position', new THREE.Float32BufferAttribute(lmPos, 3));
    this.hubDotsMesh = new THREE.Points(
      lmGeo,
      new THREE.PointsMaterial({
        color: this.eraPalette.genesis.clone(),
        map: dotTex,
        size: 5.5,
        sizeAttenuation: false,
        transparent: true,
        alphaTest: 0.15,
        opacity: 0.86,
        depthWrite: false,
      }),
    );
    this.group.add(this.hubDotsMesh);

    // 世界同期文明锚点微圆珠（挂载后自动填充）
    const civGeo = new THREE.BufferGeometry();
    civGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    this.civDotsMesh = new THREE.Points(
      civGeo,
      new THREE.PointsMaterial({
        color: this.eraPalette.actsPaul.clone(),
        map: dotTex,
        size: 6.5,
        sizeAttenuation: false,
        transparent: true,
        alphaTest: 0.15,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.group.add(this.civDotsMesh);

    // 选中单条全圣经路线时的球面切向博物方向导航标（高 DPI 抗锯齿燕尾箭头，贴合 4K 地球曲面精准指向航向）
    this.activeBeacon = new RouteNavigationBeacon(this.eraPalette.chevronTint);
    this.group.add(this.activeBeacon.group);
  }

  /** 奇观贴图按需下载；返回是否已可显示（未就绪时保持隐藏，避免出现纯色方块） */
  private readonly monumentTexReady = new Set<string>();
  private ensureMonumentTexture(m: { spec: { spriteUrl: string }; sprite: THREE.Sprite }): boolean {
    const url = m.spec.spriteUrl;
    let tex = this.monumentTextures.get(url);
    if (!tex) {
      tex = this.textureLoader.load(url, () => {
        this.monumentTexReady.add(url);
        this.onTextureReady?.();
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.monumentTextures.set(url, tex);
    }
    if (!this.monumentTexReady.has(url)) return false;
    if (m.sprite.material.map !== tex) {
      m.sprite.material.map = tex;
      m.sprite.material.needsUpdate = true;
    }
    return true;
  }

  private buildSphericalMonuments(): void {
    const surfaceR = this.earthRadius * 1.007;
    for (const spec of GLOBE_MONUMENTS) {
      // 贴图懒加载：第一次需要显示时才下载（ensureMonumentTexture），首屏不再拉 10 张奇观图
      const mat = new THREE.SpriteMaterial({
        map: null,
        color: this.eraPalette.chevronTint.clone(),
        transparent: true,
        opacity: 0,
        alphaTest: 0.12,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      // 底部对齐实测经纬点，确保罗马斗兽场、帕特农神庙、所罗门圣殿与周汉宫阙牢牢扎根于 4K 地球表面！
      sprite.center.set(0.5, 0.08);
      const localPos = latLonToSphereVec3(spec.lat, spec.lon, surfaceR);
      sprite.position.copy(localPos);
      sprite.renderOrder = 9;
      sprite.visible = false;
      this.group.add(sprite);

      this.monuments.push({ spec, sprite, localPos });
    }
  }

  public setCivilizations(list: WorldCivPinInput[]): void {
    this.civilizations = list;
    const pos: number[] = [];
    const r = this.earthRadius * 1.0062;
    for (const civ of list) {
      const p = latLonToSphereVec3(civ.lat, civ.lon, r);
      pos.push(p.x, p.y, p.z);
    }
    this.civDotsMesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.civDotsMesh.geometry.computeBoundingSphere();
  }

  public setFilter(
    eraId: BibleEraId | 'all',
    activeRouteId: string | null,
    showAllRoutes: boolean,
    showCivilizations = true,
    selectedLandmarkId: string | null = null,
    selectedCivId: string | null = null,
  ): void {
    this.activeEra = eraId;
    this.activeRouteId = activeRouteId;
    this.showAllRoutes = showAllRoutes;
    this.showCivilizations = showCivilizations;
    this.selectedLandmarkId = selectedLandmarkId;
    this.selectedCivId = selectedCivId;
  }

  private getColorForEra(eraId: BibleEraId): THREE.Color {
    switch (eraId) {
      case 'before_creation':
        return this.eraPalette.chevronTint;
      case 'genesis':
        return this.eraPalette.genesis;
      case 'exodus_conquest':
        return this.eraPalette.exodus;
      case 'kingdom_exile':
        return this.eraPalette.kingdom;
      case 'gospels':
        return this.eraPalette.gospels;
      case 'acts_paul':
        return this.eraPalette.actsPaul;
      case 'revelation':
        return this.eraPalette.chevronTint;
    }
  }

  private buildSphericalRibbonGeometry(pts: THREE.Vector3[]): THREE.BufferGeometry {
    const count = pts.length;
    const positions = new Float32Array(count * 2 * 3);
    const sides = new Float32Array(count * 2 * 3);
    const uvs = new Float32Array(count * 2 * 2);
    const indices: number[] = [];

    let dist = 0;
    const normal = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const side = new THREE.Vector3();
    const prevSide = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < count; i++) {
      const cur = pts[i];
      if (i > 0) dist += cur.distanceTo(pts[i - 1]);

      normal.copy(cur).normalize();
      if (i === 0) {
        tan.subVectors(pts[1], cur);
      } else if (i === count - 1) {
        tan.subVectors(cur, pts[i - 1]);
      } else {
        tan.subVectors(pts[i + 1], pts[i - 1]);
      }
      // 投影切线到球面切平面
      tan.addScaledVector(normal, -tan.dot(normal));
      if (tan.lengthSq() > 1e-10) {
        tan.normalize();
        side.crossVectors(normal, tan).normalize();
        prevSide.copy(side);
      } else {
        side.copy(prevSide);
      }

      const vBase = i * 2;
      positions[vBase * 3] = cur.x;
      positions[vBase * 3 + 1] = cur.y;
      positions[vBase * 3 + 2] = cur.z;
      sides[vBase * 3] = -side.x;
      sides[vBase * 3 + 1] = -side.y;
      sides[vBase * 3 + 2] = -side.z;
      uvs[vBase * 2] = dist;
      uvs[vBase * 2 + 1] = 0;

      positions[(vBase + 1) * 3] = cur.x;
      positions[(vBase + 1) * 3 + 1] = cur.y;
      positions[(vBase + 1) * 3 + 2] = cur.z;
      sides[(vBase + 1) * 3] = side.x;
      sides[(vBase + 1) * 3 + 1] = side.y;
      sides[(vBase + 1) * 3 + 2] = side.z;
      uvs[(vBase + 1) * 2] = dist;
      uvs[(vBase + 1) * 2 + 1] = 1;

      if (i < count - 1) {
        const a = vBase;
        const b = vBase + 1;
        const c = vBase + 2;
        const d = vBase + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSide', new THREE.BufferAttribute(sides, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  }

  private buildAllSphericalRoutes(): void {
    const baseSurfaceR = this.earthRadius * 1.0038;

    for (const spec of ALL_BIBLE_ROUTES) {
      if (spec.wayPoints.length < 2) continue;
      // 微小半径分层避免重叠航线闪烁，全部紧贴 4K 地球表皮
      const layerLift = baseSurfaceR + (spec.order % 5) * 0.0018;
      const ctrl = spec.wayPoints.map(([la, lo]) => latLonToSphereVec3(la, lo, layerLift));
      const rawCurve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.5);
      const segments = Math.max(88, Math.min(220, spec.wayPoints.length * 7));
      const pts = rawCurve
        .getPoints(segments)
        .map((v) => v.normalize().multiplyScalar(layerLift));
      const curve = new THREE.CatmullRomCurve3(pts);
      const labelU = spec.labelU ?? 0.5;
      const labelAnchor = curve.getPointAt(labelU).normalize().multiplyScalar(layerLift + 0.006);

      const color = this.getColorForEra(spec.eraId);
      const geo = this.buildSphericalRibbonGeometry(pts);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: color.clone() },
          uCasingColor: { value: color.clone().multiplyScalar(0.22) },
          uChevronTint: { value: this.eraPalette.chevronTint.clone() },
          uHalfWidth: { value: 0.022 },
          uOpacity: { value: 0.8 },
          uTime: { value: 0 },
          uFlowSpeed: { value: 0.25 },
          uChevronStrength: { value: 0.55 },
          uIsMaritime: { value: spec.isMaritime ? 1.0 : 0.0 },
          uIsActive: { value: 0.0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: ME_GLSL_1,
        fragmentShader: ME_GLSL_2,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = spec.isPrimaryTrunk ? 2 : 1;
      mesh.frustumCulled = false;
      this.group.add(mesh);

      this.routes.push({
        spec,
        curve,
        labelAnchor,
        mesh,
        spotSet: new Set(spec.spotIds),
        color,
      });
    }
  }

  public update(
    elapsedSec: number,
    cosmicLevel: number,
    opacity: number,
    camera?: THREE.Camera,
    earthMatrixWorld?: THREE.Matrix4,
  ): void {
    const clamped = Math.max(0, Math.min(1, opacity));
    this.lastVisibilityOpacity = clamped;
    this.group.visible = clamped > 0.004;
    if (!this.group.visible) return;

    // 随相机真实离地高度自适应球面丝带半宽（拉近到低空看保罗克里特/雅典/加利利变极细腻丝线，拉远看全地中海清晰醒目！）
    const camAlt = camera
      ? Math.max(0.38, camera.position.length() - this.earthRadius)
      : Math.max(0.42, (cosmicLevel - 0.06) * 4.2);
    const baseHalfW = Math.max(0.002, Math.min(0.0185, 0.0012 + camAlt * 0.0029));

    let activeEntry: SphericalRouteEntry | null = null;

    for (const r of this.routes) {
      const inEra = this.activeEra === 'all' || r.spec.eraId === this.activeEra;
      const isActive = this.activeRouteId === r.spec.id;
      if (isActive) activeEntry = r;

      let targetOp = 0;
      if (this.activeRouteId) {
        targetOp = isActive ? 0.98 : inEra && r.spec.isPrimaryTrunk ? 0.16 : 0;
      } else if (this.activeEra !== 'all') {
        targetOp = inEra ? (r.spec.isPrimaryTrunk ? 0.9 : 0.72) : 0;
      } else if (this.showAllRoutes) {
        targetOp = r.spec.isPrimaryTrunk ? 0.86 : 0.54;
      } else {
        targetOp = r.spec.isPrimaryTrunk ? 0.84 : 0;
      }

      const finalOp = targetOp * clamped;
      r.mesh.visible = finalOp > 0.015;
      if (!r.mesh.visible) continue;

      const u = r.mesh.material.uniforms;
      u.uOpacity.value = finalOp;
      u.uHalfWidth.value = isActive
        ? baseHalfW * 1.24
        : r.spec.isPrimaryTrunk
          ? baseHalfW * 0.88
          : baseHalfW * 0.72;
      u.uTime.value = elapsedSec;
      u.uFlowSpeed.value = isActive ? 0.18 : 0.06;
      u.uChevronStrength.value = isActive ? 0.9 : 0.46;
      u.uIsActive.value = isActive ? 1.0 : 0.0;
      r.mesh.renderOrder = isActive ? 2 : 1;
    }

    if (activeEntry && clamped > 0.05) {
      const u = (elapsedSec * 0.022) % 1;
      activeEntry.curve.getPointAt(u, this.tmpBeaconPt);
      activeEntry.curve.getTangentAt(u, this.tmpBeaconTan);
      this.tmpBeaconNorm.copy(this.tmpBeaconPt).normalize();
      // 沿球面法线微微托起，杜绝与球面丝带深度冲突
      this.tmpBeaconPt.addScaledVector(this.tmpBeaconNorm, 0.0045);
      const planeScale = Math.max(0.044, Math.min(0.22, baseHalfW * 13.0));
      this.activeBeacon.updatePose(
        this.tmpBeaconPt,
        this.tmpBeaconTan,
        this.tmpBeaconNorm,
        activeEntry.color,
        planeScale,
        clamped,
        elapsedSec,
        u,
      );
    } else {
      this.activeBeacon.hide();
    }

    this.hubDotsMesh.material.opacity = 0.78 * clamped;
    this.civDotsMesh.visible = this.showCivilizations && clamped > 0.01;
    this.civDotsMesh.material.opacity = 0.92 * clamped;

    // 4K 地球表面 19 座《帝国时代》圣经与世界同期文明奇观精灵调度：
    // 解锁低空近赏（cosmicLevel 0.06..1.25 全程清晰可见！拉近时建筑在画面中自然舒展放大至 160–230px，纤毫毕现可点可赏！）
    const monumentGlobalVis =
      clamped *
      Math.max(0, Math.min(1, (cosmicLevel - 0.04) / 0.04)) *
      (1 - Math.max(0, Math.min(1, (cosmicLevel - 1.08) / 0.24)));

    if (camera && earthMatrixWorld && monumentGlobalVis > 0.01) {
      this.tmpCamNorm.copy(camera.position).normalize();
      const baseSpriteSize =
        this.earthRadius * (0.0085 + Math.pow(Math.min(7.5, camAlt) / 6.7, 0.74) * 0.044);

      for (const m of this.monuments) {
        // 同坐标双时代奇观自动互斥，绝不叠影（如巴比伦：创世用巴别塔，王国/全部用伊什塔尔蓝门；中国：福音用长安，其余用洛阳/殷墟）
        if (this.activeEra === 'all') {
          if (m.spec.id === 'mon_tower_babel' || m.spec.id === 'mon_china_changan_palace') {
            m.sprite.visible = false;
            continue;
          }
        }
        if (m.spec.isCivilization && !this.showCivilizations && !m.spec.linkedLandmarkIds?.length) {
          m.sprite.visible = false;
          continue;
        }

        const inEra = this.activeEra === 'all' || m.spec.eraIds.includes(this.activeEra);
        const isLinkedSel = Boolean(
          (this.selectedLandmarkId && m.spec.linkedLandmarkIds?.includes(this.selectedLandmarkId)) ||
            (this.selectedCivId && m.spec.linkedCivIds?.includes(this.selectedCivId)),
        );
        if (!inEra && !isLinkedSel) {
          m.sprite.visible = false;
          continue;
        }

        this.tmpWorldPos.copy(m.localPos).applyMatrix4(earthMatrixWorld);
        this.tmpSpotDir.copy(this.tmpWorldPos).normalize();
        const facing = this.tmpSpotDir.dot(this.tmpCamNorm);
        const horizonFade = Math.max(0, Math.min(1, (facing - 0.14) / 0.22));
        const finalAlpha = monumentGlobalVis * horizonFade * (isLinkedSel ? 1.0 : 0.96);

        m.sprite.visible = finalAlpha > 0.03 && this.ensureMonumentTexture(m);
        if (!m.sprite.visible) continue;

        const sz = baseSpriteSize * m.spec.scale * (isLinkedSel ? 1.24 : 1.0);
        m.sprite.scale.set(sz, sz, 1);
        m.sprite.material.opacity = finalAlpha;
        m.sprite.renderOrder = isLinkedSel ? 14 : 9;
      }
    } else {
      for (const m of this.monuments) {
        m.sprite.visible = false;
      }
    }
  }

  public pickMonument(raycaster: THREE.Raycaster): PickedGlobeMonument | null {
    if (!this.group.visible) return null;
    const visibleSprites = this.monuments.filter((m) => m.sprite.visible).map((m) => m.sprite);
    if (visibleSprites.length === 0) return null;
    const hits = raycaster.intersectObjects(visibleSprites, false);
    if (hits.length === 0) return null;
    const hitSprite = hits[0].object;
    const entry = this.monuments.find((m) => m.sprite === hitSprite);
    if (!entry) return null;
    return {
      monumentId: entry.spec.id,
      label: entry.spec.label,
      lat: entry.spec.lat,
      lon: entry.spec.lon,
      landmarkId: entry.spec.linkedLandmarkIds?.[0],
      civId: entry.spec.linkedCivIds?.[0],
    };
  }

  public setVisibility(opacity: number): void {
    this.update(performance.now() * 0.001, 0.5, opacity);
  }

  public projectPins(
    camera: THREE.Camera,
    earthMatrixWorld: THREE.Matrix4,
    cosmicLevel: number,
    viewportW: number,
    viewportH: number,
  ): AtlasProjectedPin[] {
    if (viewportW <= 0 || viewportH <= 0 || this.lastVisibilityOpacity <= 0.01) return [];

    this.tmpCamNorm.copy(camera.position).normalize();
    const halfW = viewportW * 0.5;
    const halfH = viewportH * 0.5;
    const maxCenterDist = Math.hypot(halfW, halfH) || 1;
    const zoomCloseFactor = Math.max(0, Math.min(1, (0.62 - cosmicLevel) / 0.52));
    const boxScale = 1 - zoomCloseFactor * 0.24;

    const activeRouteEntry = this.activeRouteId
      ? this.routes.find((r) => r.spec.id === this.activeRouteId) ?? null
      : null;

    interface CandidatePin {
      pin: AtlasProjectedPin;
      score: number;
      w: number;
      h: number;
    }
    const candidates: CandidatePin[] = [];

    const projectToScreen = (worldPos: THREE.Vector3, minFacing = 0.22): { x: number; y: number } | null => {
      this.tmpSpotDir.copy(worldPos).normalize();
      if (this.tmpSpotDir.dot(this.tmpCamNorm) <= minFacing) return null;
      this.tmpVec.copy(worldPos).project(camera);
      if (this.tmpVec.z <= -1 || this.tmpVec.z >= 1) return null;
      const x = (this.tmpVec.x * 0.5 + 0.5) * viewportW;
      const y = (-this.tmpVec.y * 0.5 + 0.5) * viewportH;
      if (x < 68 || x > viewportW - 96 || y < 86 || y > viewportH - 46) return null;
      return { x, y };
    };

    // 1. 圣经 111 处实测地标（选中路线经停城邑拥有最高优先权，保罗各站/出埃及各站即时清晰浮现！）
    for (const sp of ALL_BIBLE_LANDMARKS) {
      const inEra = this.activeEra === 'all' || sp.eraIds.includes(this.activeEra);
      const onActiveRoute = Boolean(activeRouteEntry && activeRouteEntry.spotSet.has(sp.id));
      const isSelected = this.selectedLandmarkId === sp.id;
      if (!inEra && !onActiveRoute && !isSelected) continue;

      this.tmpWorldPos
        .copy(latLonToSphereVec3(sp.lat, sp.lon, this.earthRadius))
        .applyMatrix4(earthMatrixWorld);
      const scr = projectToScreen(this.tmpWorldPos);
      if (!scr) continue;

      const distNorm = Math.hypot(scr.x - halfW, scr.y - halfH) / maxCenterDist;
      const centerBonus = (1 - Math.min(1, distNorm)) * 24;
      const sceneId = LANDMARK_SCENE_MAP[sp.id];
      const score =
        (isSelected ? 2000 : 0) +
        (onActiveRoute ? 900 : 0) +
        (sceneId ? 155 : 0) +
        (sp.tier === 1 ? 110 : 16 + zoomCloseFactor * 96) +
        sp.weight +
        centerBonus;

      candidates.push({
        score,
        w: 98 * boxScale,
        h: 34 * boxScale,
        pin: {
          id: `blm_${sp.id}`,
          landmarkId: sp.id,
          kind: 'landmark',
          eraId: sp.eraIds[0],
          sceneId,
          label: sp.name.split(' · ')[0],
          subLabel: sceneId ? `${sp.bookTag} · 3D实景` : sp.bookTag,
          targetLevel: cosmicLevel,
          isPrimary: onActiveRoute || isSelected || Boolean(sceneId),
          isSelected,
          x: scr.x,
          y: scr.y,
          visible: true,
        },
      });
    }

    // 2. 同时期世界主要文明地标（拖动地球向东看中国夏商周汉、印度，向西看希腊罗马、佩特拉实时对照！）
    if (this.showCivilizations) {
      for (const civ of this.civilizations) {
        const inEra = this.activeEra === 'all' || civ.eraIds.includes(this.activeEra);
        const isSelected = this.selectedCivId === civ.id;
        if (!inEra && !isSelected) continue;

        this.tmpWorldPos
          .copy(latLonToSphereVec3(civ.lat, civ.lon, this.earthRadius))
          .applyMatrix4(earthMatrixWorld);
        const scr = projectToScreen(this.tmpWorldPos, 0.18);
        if (!scr) continue;

        const score = (isSelected ? 2200 : 0) + 185;
        candidates.push({
          score,
          w: 118,
          h: 36,
          pin: {
            id: `civ_${civ.id}`,
            civilizationId: civ.id,
            kind: 'civilization',
            eraId: civ.eraIds[0],
            label: civ.landmarkName,
            subLabel: `${civ.civilization.split(' · ')[0]} · ${civ.yearSpan}`,
            targetLevel: cosmicLevel,
            isSelected,
            x: scr.x,
            y: scr.y,
            visible: true,
          },
        });
      }
    }

    // 3. 直接印在 3D 球面古道/海航上的可点击路线名（如「29 保罗第二次宣教」「31 保罗押解赴罗马」）
    for (const r of this.routes) {
      if (!r.mesh.visible) continue;
      const isActive = this.activeRouteId === r.spec.id;
      if (this.activeRouteId && !isActive) continue;

      this.tmpWorldPos.copy(r.labelAnchor).applyMatrix4(earthMatrixWorld);
      const scr = projectToScreen(this.tmpWorldPos, 0.24);
      if (!scr) continue;

      candidates.push({
        score: (isActive ? 1600 : 0) + (r.spec.isPrimaryTrunk ? 160 : 90),
        w: 116,
        h: 24,
        pin: {
          id: `broute_${r.spec.id}`,
          routeId: r.spec.id,
          kind: 'route',
          eraId: r.spec.eraId,
          label: `${String(r.spec.order).padStart(2, '0')} ${r.spec.shortLabel}`,
          subLabel: r.spec.bookTag,
          targetLevel: cosmicLevel,
          isCompact: true,
          isSelected: isActive,
          x: scr.x,
          y: scr.y,
          visible: true,
        },
      });
    }

    // 4. 大海域微水印（仅在视野空旷时点缀）
    if (cosmicLevel >= 0.42 && !activeRouteEntry) {
      for (const sea of SEA_LABELS) {
        this.tmpWorldPos
          .copy(latLonToSphereVec3(sea.lat, sea.lon, this.earthRadius))
          .applyMatrix4(earthMatrixWorld);
        const scr = projectToScreen(this.tmpWorldPos, 0.26);
        if (!scr) continue;
        candidates.push({
          score: 55,
          w: 96,
          h: 28,
          pin: {
            id: sea.id,
            kind: 'sea',
            label: sea.label,
            subLabel: sea.sub,
            targetLevel: cosmicLevel,
            isCompact: true,
            x: scr.x,
            y: scr.y,
            visible: true,
          },
        });
      }
    }

    // 地名卡不压建筑（JOSHUA 2026-12-05 三星实测）：建筑从脚点往上长，卡片若落在建筑画面里就挪到建筑脚下方
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const monumentBoxes: { x: number; top: number; foot: number; halfW: number }[] = [];
    for (const m of this.monuments) {
      if (!m.sprite.visible) continue;
      const footW = m.sprite.getWorldPosition(new THREE.Vector3());
      const topW = footW.clone().addScaledVector(camUp, m.sprite.scale.y * 0.92);
      const f = footW.project(camera);
      const t = topW.project(camera);
      const foot = (-f.y * 0.5 + 0.5) * viewportH;
      const top = (-t.y * 0.5 + 0.5) * viewportH;
      const hPx = foot - top;
      if (hPx < 14) continue;
      monumentBoxes.push({ x: (f.x * 0.5 + 0.5) * viewportW, top, foot, halfW: hPx * 0.5 });
    }
    for (const c of candidates) {
      for (const b of monumentBoxes) {
        const overlapX = Math.abs(c.pin.x - b.x) < b.halfW + c.w * 0.5;
        const overlapY = c.pin.y + c.h * 0.5 > b.top && c.pin.y - c.h * 0.5 < b.foot;
        if (overlapX && overlapY) c.pin.y = b.foot + c.h * 0.5 + 4;
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const accepted: AtlasProjectedPin[] = [];

    for (const c of candidates) {
      const overlaps = placed.some(
        (p) => Math.abs(p.x - c.pin.x) < (p.w + c.w) * 0.5 && Math.abs(p.y - c.pin.y) < (p.h + c.h) * 0.58,
      );
      if (overlaps && !c.pin.isSelected) continue;
      placed.push({ x: c.pin.x, y: c.pin.y, w: c.w, h: c.h });
      accepted.push(c.pin);
    }

    return accepted;
  }

  public dispose(): void {
    for (const r of this.routes) {
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    this.routes.length = 0;
    for (const m of this.monuments) {
      m.sprite.material.dispose();
    }
    this.monuments.length = 0;
    for (const tex of this.monumentTextures.values()) {
      tex.dispose();
    }
    this.monumentTextures.clear();
    this.hubDotsMesh.geometry.dispose();
    this.hubDotsMesh.material.dispose();
    this.civDotsMesh.geometry.dispose();
    this.civDotsMesh.material.dispose();
    this.activeBeacon.dispose();
  }
}

export type { BibleLandmarkSpec, BibleRouteSpec };
