/** 《创世记》1–50 章古商道地形丝带构建（自 GenesisLandmarksBuilder 拆出，逻辑原样）。 */
import * as THREE from 'three';
import { GENESIS_ROUTES, type GenesisRouteTone } from '../data/genesisWorldAtlas';
import { latLonToWorld, sampleLevantElevation } from './levantTerrain';
import { RouteNavigationBeacon } from './routeBeaconVisual';
import { clamp01, type GenesisAtlasPalette, type PlacedLandmarkEntry } from './GenesisLandmarksBlueprints';

export interface GenesisRouteLine {
    id: string;
    order: number;
    shortLabel: string;
    eraTag: string;
    tone: GenesisRouteTone;
    isDefaultTrunk: boolean;
    spotSet: Set<string>;
    curve: THREE.CatmullRomCurve3;
    labelAnchor: THREE.Vector3;
    mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    baseOpacity: number;
    color: THREE.Color;
}

export interface GenesisRouteBuildContext {
  palette: GenesisAtlasPalette;
  group: THREE.Group;
  landmarks: Map<string, PlacedLandmarkEntry>;
  routeLines: GenesisRouteLine[];
}

export function buildGenesisMigrationRoutes(ctx: GenesisRouteBuildContext): RouteNavigationBeacon {
    const toneColorMap = {
      primeval: ctx.palette.routePrimeval,
      abraham: ctx.palette.routeAbraham,
      jacob: ctx.palette.routeJacob,
      esau: ctx.palette.routeEsau,
      joseph: ctx.palette.routeJoseph,
    } as const;

    const buildRibbonGeometry = (pts: THREE.Vector3[]): THREE.BufferGeometry => {
      const count = pts.length;
      const positions = new Float32Array(count * 2 * 3);
      const sides = new Float32Array(count * 2 * 3);
      const uvs = new Float32Array(count * 2 * 2);
      const indices: number[] = [];

      let dist = 0;
      const prevTan = new THREE.Vector3(1, 0, 0);
      const tan = new THREE.Vector3();
      const side = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        const cur = pts[i];
        if (i > 0) {
          dist += cur.distanceTo(pts[i - 1]);
        }

        if (i === 0) {
          tan.subVectors(pts[1], cur);
        } else if (i === count - 1) {
          tan.subVectors(cur, pts[i - 1]);
        } else {
          tan.subVectors(pts[i + 1], pts[i - 1]);
        }
        tan.y = 0;
        if (tan.lengthSq() < 1e-6) {
          tan.copy(prevTan);
        } else {
          tan.normalize();
          prevTan.copy(tan);
        }

        // 水平切线法向 (-tz, 0, tx)，左右两侧分别采样真实高程让丝带如绸缎般紧贴山坡与河谷绝不半埋穿模！
        side.set(-tan.z, 0, tan.x);
        const edgeProbe = 15.0;
        const leftY = Math.max(
          cur.y,
          sampleLevantElevation(cur.x - side.x * edgeProbe, cur.z - side.z * edgeProbe) + 4.4,
        );
        const rightY = Math.max(
          cur.y,
          sampleLevantElevation(cur.x + side.x * edgeProbe, cur.z + side.z * edgeProbe) + 4.4,
        );

        const baseV = i * 2;
        positions[baseV * 3] = cur.x;
        positions[baseV * 3 + 1] = leftY;
        positions[baseV * 3 + 2] = cur.z;
        sides[baseV * 3] = -side.x;
        sides[baseV * 3 + 1] = 0;
        sides[baseV * 3 + 2] = -side.z;
        uvs[baseV * 2] = dist;
        uvs[baseV * 2 + 1] = 0;

        positions[(baseV + 1) * 3] = cur.x;
        positions[(baseV + 1) * 3 + 1] = rightY;
        positions[(baseV + 1) * 3 + 2] = cur.z;
        sides[(baseV + 1) * 3] = side.x;
        sides[(baseV + 1) * 3 + 1] = 0;
        sides[(baseV + 1) * 3 + 2] = side.z;
        uvs[(baseV + 1) * 2] = dist;
        uvs[(baseV + 1) * 2 + 1] = 1;

        if (i < count - 1) {
          const a = baseV;
          const b = baseV + 1;
          const c = baseV + 2;
          const d = baseV + 3;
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
    };

    const createRouteRibbonMaterial = (
      color: THREE.Color,
      baseOpacity: number,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: color.clone() },
          uCasingColor: { value: color.clone().multiplyScalar(0.24) },
          uChevronTint: { value: ctx.palette.spriteTint.clone() },
          uHalfWidth: { value: 14.0 },
          uOpacity: { value: baseOpacity },
          uTime: { value: 0 },
          uFlowSpeed: { value: 0.16 },
          uChevronStrength: { value: 0.42 },
          uIsActive: { value: 0.0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        vertexShader: /* glsl */ `
          attribute vec3 aSide;
          uniform float uHalfWidth;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 worldOffset = position + aSide * uHalfWidth;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(worldOffset, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform vec3 uCasingColor;
          uniform vec3 uChevronTint;
          uniform float uHalfWidth;
          uniform float uOpacity;
          uniform float uTime;
          uniform float uFlowSpeed;
          uniform float uChevronStrength;
          uniform float uIsActive;
          varying vec2 vUv;

          void main() {
            float across = abs(vUv.y - 0.5) * 2.0;

            // 外缘柔化投影与博物图册暗色双描边，确保在沙漠亮沙与绿洲河谷之上都具备电影级清晰度
            float outerAlpha = 1.0 - smoothstep(0.74, 1.0, across);
            if (outerAlpha < 0.01) discard;

            float coreMask = 1.0 - smoothstep(0.50, 0.62, across);
            float casingRim = smoothstep(0.46, 0.58, across) * (1.0 - smoothstep(0.76, 0.90, across));
            float shadowHalo = smoothstep(0.72, 0.98, across);

            // 沿古道行进方向雕刻出纤细利落的向前人字纹（>>>），中心尖端领跑两翼，清晰克制不臃肿
            float dashUnit = max(9.5, uHalfWidth * 5.0);
            float chevronPhase = fract(vUv.x / dashUnit - uTime * uFlowSpeed + abs(vUv.y - 0.5) * 1.08);
            float chevronBand = smoothstep(0.06, 0.12, chevronPhase) * (1.0 - smoothstep(0.18, 0.25, chevronPhase));
            float chevronMask = (1.0 - smoothstep(0.32, 0.50, across)) * chevronBand * uChevronStrength;

            // 中心微脊高光与微弱古纸纹理，呈现手绘历史考察图册的温润质感
            float ridgeHighlight = 1.0 + 0.18 * (1.0 - across) + 0.12 * uIsActive;
            vec3 coreCol = mix(uColor * ridgeHighlight, uChevronTint, chevronMask * (0.62 + 0.22 * uIsActive));
            vec3 finalCol = mix(uCasingColor, coreCol, coreMask);
            finalCol = mix(finalCol, uCasingColor * 0.72, shadowHalo * 0.55);

            float alphaWeight = max(coreMask * 0.96, max(casingRim * 0.88, shadowHalo * 0.34));
            gl_FragColor = vec4(finalCol, outerAlpha * alphaWeight * uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });

    for (const route of GENESIS_ROUTES) {
      const anchorPositions: THREE.Vector3[] = [];
      for (const sid of route.spotIds) {
        const entry = ctx.landmarks.get(sid);
        if (entry) {
          anchorPositions.push(new THREE.Vector3(entry.wx, 0, entry.wz));
        }
      }

      const nodes: THREE.Vector3[] = [];
      if (route.wayPoints && route.wayPoints.length >= 2) {
        for (const [lat, lon] of route.wayPoints) {
          const [wx, wz] = latLonToWorld(lat, lon);
          nodes.push(new THREE.Vector3(wx, sampleLevantElevation(wx, wz) + 3.8, wz));
        }
      } else {
        for (const sid of route.spotIds) {
          const entry = ctx.landmarks.get(sid);
          if (entry) {
            nodes.push(new THREE.Vector3(entry.wx, entry.groundY + 3.8, entry.wz));
          }
        }
      }
      if (nodes.length < 2) continue;

      // 向心 Catmull-Rom 曲线杜绝急弯甩尾，随后叠加地形谷地自适应微蜿蜒（城邦经停站处平滑归零确保精准入城！）
      const rawCurve = new THREE.CatmullRomCurve3(nodes, false, 'centripetal', 0.5);
      const sampleCount = 340;
      const basePts = rawCurve.getPoints(sampleCount);
      const liftBase = 1.15 + (route.order % 4) * 0.28;
      const shapedPts: THREE.Vector3[] = [];
      const seed = route.order * 1.93;
      let accDist = 0;

      for (let i = 0; i < basePts.length; i++) {
        const p = basePts[i].clone();
        if (i > 0) accDist += p.distanceTo(basePts[i - 1]);

        // 距离经停城邦或起终点越近，微曲权重平滑衰减至 0，确保每条路线精准抵达每座古城门前
        const edgeFade = Math.min(1, i / 12, (basePts.length - 1 - i) / 12);
        let nearestAnchorSq = Infinity;
        for (const a of anchorPositions) {
          const dx = p.x - a.x;
          const dz = p.z - a.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < nearestAnchorSq) nearestAnchorSq = d2;
        }
        const cityFade = clamp01((Math.sqrt(nearestAnchorSq) - 18) / 36);
        const meanderWeight = edgeFade * cityFade;

        if (meanderWeight > 0.01 && i > 0 && i < basePts.length - 1) {
          const tx = basePts[i + 1].x - basePts[i - 1].x;
          const tz = basePts[i + 1].z - basePts[i - 1].z;
          const tLen = Math.hypot(tx, tz) || 1;
          const sx = -tz / tLen;
          const sz = tx / tLen;

          // 柔和古道蛇行 + 沿真实山坡顺势微绕低谷
          const organic =
            Math.sin(accDist * 0.036 + seed) * 5.8 +
            Math.cos(accDist * 0.079 - seed * 1.4) * 2.9;
          const ePlus = sampleLevantElevation(p.x + sx * 14, p.z + sz * 14);
          const eMinus = sampleLevantElevation(p.x - sx * 14, p.z - sz * 14);
          const valleyNudge = Math.max(-6.5, Math.min(6.5, (eMinus - ePlus) * 0.32));
          const offset = (organic + valleyNudge) * meanderWeight;
          p.x += sx * offset;
          p.z += sz * offset;
        }

        p.y = sampleLevantElevation(p.x, p.z) + liftBase;
        shapedPts.push(p);
      }

      // 轻微高度滑动平滑（绝不低于真实地表 + 3.2，消除陡崖锯齿同时永不穿模）
      for (let i = 1; i < shapedPts.length - 1; i++) {
        const avgY = (shapedPts[i - 1].y + shapedPts[i].y * 2 + shapedPts[i + 1].y) * 0.25;
        shapedPts[i].y = Math.max(shapedPts[i].y, avgY);
      }

      const groundedCurve = new THREE.CatmullRomCurve3(shapedPts);
      const labelFractions: Record<string, number> = {
        route_noah_babel: 0.48,
        route_abraham_call: 0.34,
        route_abraham_egypt: 0.46,
        route_abraham_rescue: 0.58,
        route_abraham_moriah: 0.52,
        route_rebekah_bride: 0.32,
        route_isaac_negev: 0.44,
        route_jacob_odyssey: 0.62,
        route_esau_seir: 0.58,
        route_joseph_egypt: 0.54,
      };
      const labelU = labelFractions[route.id] ?? 0.5;
      const labelAnchor = groundedCurve.getPointAt(labelU);
      const color = toneColorMap[route.tone] ?? ctx.palette.routeAbraham;
      const isTrunk = Boolean(route.isDefaultTrunk);
      const baseOpacity = isTrunk ? 0.72 : 0.0;
      const ribbonGeo = buildRibbonGeometry(shapedPts);
      const ribbonMat = createRouteRibbonMaterial(color, baseOpacity);

      const mesh = new THREE.Mesh(ribbonGeo, ribbonMat);
      mesh.renderOrder = isTrunk ? 2 : 1;
      mesh.visible = baseOpacity > 0.01;
      mesh.frustumCulled = false;
      ctx.group.add(mesh);
      ctx.routeLines.push({
        id: route.id,
        order: route.order,
        shortLabel: route.shortLabel,
        eraTag: route.eraTag,
        tone: route.tone,
        isDefaultTrunk: isTrunk,
        spotSet: new Set(route.spotIds),
        curve: groundedCurve,
        labelAnchor,
        mesh,
        baseOpacity,
        color,
      });
    }

    // 选中路线时沿古道切线平滑行进的博物图册级釉面方向导航标（高 DPI 抗锯齿燕尾箭头 + 纤细象牙外框 + 静谧呼吸波纹）
    const beacon = new RouteNavigationBeacon(ctx.palette.spriteTint);
    ctx.group.add(beacon.group);
    return beacon;
}
