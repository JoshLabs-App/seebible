import * as THREE from 'three';
import type {
  ActAuditMetrics,
  ProjectedFocusBox,
  SpecialActSpec,
  SpecialChapterSpec,
} from '../../data/specials/types';
import type { AuditableEntity } from './castAndPropsPrimitive';
import { footprintGroundY } from './footprintGround';

export interface AuditContext {
  spec: SpecialChapterSpec;
  act: SpecialActSpec;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  terrainMesh: THREE.Mesh;
  entities: Map<string, AuditableEntity>;
  loadErrors: string[];
  runtimeErrors: string[];
  getTerrainHeight: (x: number, z: number) => number;
  getWaterHeight: (x: number, z: number, waterLevel: number, storm: number, parting: number, timeSec: number) => number;
  pillarAnchor: [number, number, number];
  worldState: {
    waterLevel: number;
    stormIntensity: number;
    seaParting: number;
    rainbowVisibility: number;
    timeSec: number;
    gestureProgress: number;
  };
  viewportWidth: number;
  viewportHeight: number;
}

const MAX_TERRAIN_PEAK_APPROX = 12.2;

export function runActAudit(ctx: AuditContext): ActAuditMetrics {
  const { act, camera, renderer, terrainMesh, entities, worldState } = ctx;
  const errors = [...ctx.loadErrors, ...ctx.runtimeErrors];

  // 1. 贴地与浮水误差检测
  let maxGroundError = 0;
  for (const ent of entities.values()) {
    if (!ent.visible || ent.kind === 'crowd' || ent.placement === 'air') continue;
    const pos = ent.object.position;
    const halfW = ent.groundHalfW ?? 0;
    const tY =
      ent.placement === 'ground' && halfW > 0
        ? footprintGroundY(ctx.getTerrainHeight, pos.x, pos.z, halfW, camera.position.x, camera.position.z)
        : ctx.getTerrainHeight(pos.x, pos.z);
    const expectedY =
      (ent.placement === 'float'
        ? Math.max(
            tY,
            ctx.getWaterHeight(
              pos.x,
              pos.z,
              worldState.waterLevel,
              worldState.stormIntensity,
              worldState.seaParting,
              worldState.timeSec,
            ),
          )
        : tY) + ent.deckHeight;
    const err = Math.abs(pos.y - expectedY);
    if (err > maxGroundError) maxGroundError = err;
  }
  const groundingPass = maxGroundError <= 0.12;

  // 2. 3D AABB 穿模检测（同层非船载模型与主要立牌之间）
  const activeBoxes: Array<{ id: string; box: THREE.Box3; placement: string; kind: string }> = [];
  for (const ent of entities.values()) {
    if (!ent.visible || ent.kind === 'crowd') continue;
    const b = ent.getBox();
    if (!b.isEmpty()) {
      // 稍微内收 12% 容差，允许立牌底座柔边轻触但绝不允许实体穿插
      b.expandByScalar(-0.18);
      activeBoxes.push({ id: ent.id, box: b, placement: ent.placement, kind: ent.kind });
    }
  }
  const overlapPairs: Array<[string, string]> = [];
  for (let i = 0; i < activeBoxes.length; i++) {
    for (let j = i + 1; j < activeBoxes.length; j++) {
      const a = activeBoxes[i];
      const b = activeBoxes[j];
      // 船上的人允许位于船体包围盒内部
      if ((a.kind === 'model' && b.placement === 'float') || (b.kind === 'model' && a.placement === 'float')) {
        continue;
      }
      if (a.box.intersectsBox(b.box)) {
        overlapPairs.push([a.id, b.id]);
      }
    }
  }
  const overlapsPass = overlapPairs.length === 0;

  // 3. 相机向焦点对象的地形遮挡检测 + 2D 安全区投影
  const raycaster = new THREE.Raycaster();
  const focusBoxes: ProjectedFocusBox[] = [];
  let occludedCount = 0;

  const projectPoint = (v: THREE.Vector3): { x: number; y: number; inFront: boolean } => {
    const p = v.clone().project(camera);
    return {
      x: (p.x + 1) * 0.5,
      y: (1 - p.y) * 0.5,
      inFront: p.z >= -1 && p.z <= 1,
    };
  };

  const evaluateBox = (id: string, box: THREE.Box3): void => {
    const center = box.getCenter(new THREE.Vector3());
    const dir = center.clone().sub(camera.position);
    const dist = dir.length();
    let occluded = false;
    if (dist > 0.2) {
      raycaster.set(camera.position, dir.normalize());
      raycaster.far = dist - 0.8;
      const hits = raycaster.intersectObject(terrainMesh, false);
      if (hits.length > 0) {
        occluded = true;
      }
    }
    if (occluded) occludedCount++;

    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.max.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.max.y, box.min.z),
      new THREE.Vector3(box.max.x, box.max.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    ];

    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    let anyInFront = false;
    for (const c of corners) {
      const p = projectPoint(c);
      if (p.inFront) anyInFront = true;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const cProj = projectPoint(center);
    const clampedMinX = Math.max(0, minX);
    const clampedMaxX = Math.min(1, maxX);
    const clampedMinY = Math.max(0, minY);
    const clampedMaxY = Math.min(1, maxY);
    const spanX = clampedMaxX - clampedMinX;
    const spanY = clampedMaxY - clampedMinY;
    const areaRatio = Math.max(0, spanX) * Math.max(0, spanY);
    // 防撑爆裁切：单个焦点不能同时把屏幕左右切死
    const clippedBothSides = spanX > 0.90 && minX <= 0.01 && maxX >= 0.99;
    const inSafeZone =
      anyInFront &&
      !clippedBothSides &&
      cProj.x >= 0.10 &&
      cProj.x <= 0.90 &&
      cProj.y >= 0.16 &&
      cProj.y <= 0.72;

    focusBoxes.push({
      id,
      visible: anyInFront,
      occluded,
      centerX: cProj.x,
      centerY: cProj.y,
      minX: clampedMinX,
      maxX: clampedMaxX,
      minY: clampedMinY,
      maxY: clampedMaxY,
      areaRatio,
      inSafeZone,
    });
  };

  for (const tid of act.focusTargets) {
    const ent = entities.get(tid);
    if (ent && ent.visible) {
      const box = ent.getBox();
      if (!box.isEmpty()) evaluateBox(tid, box);
    }
  }
  for (const fp of act.focusPoints ?? []) {
    const center = new THREE.Vector3(...fp.position);
    const r = fp.radius;
    const box = new THREE.Box3(
      new THREE.Vector3(center.x - r, center.y - r * 0.5, center.z - r),
      new THREE.Vector3(center.x + r, center.y + r * 0.8, center.z + r),
    );
    evaluateBox(fp.id, box);
  }

  const occlusionRate = focusBoxes.length > 0 ? occludedCount / focusBoxes.length : 0;
  const occlusionPass = occlusionRate <= 0.15;
  const primarySafe = focusBoxes.length > 0 && focusBoxes.some((b) => b.inSafeZone && !b.occluded);
  const allReasonable = focusBoxes.every(
    (b) =>
      b.visible &&
      !(b.maxX - b.minX > 0.92 && b.minX <= 0.01 && b.maxX >= 0.99) &&
      b.centerX >= 0.05 &&
      b.centerX <= 0.95 &&
      b.centerY >= 0.12 &&
      b.centerY <= 0.74,
  );
  const compositionPass = primarySafe && allReasonable;

  // 4. 神学与画面禁忌门禁（absenceGuard）
  const absenceViolations: string[] = [];
  for (const tag of act.absenceGuard) {
    if (tag === 'rainbow' && worldState.rainbowVisibility > 0.05) {
      absenceViolations.push('违反 absenceGuard[rainbow]：彩虹不应在本幕出现');
    }
    if (tag === 'land' && worldState.waterLevel < MAX_TERRAIN_PEAK_APPROX + 0.5) {
      absenceViolations.push(
        `违反 absenceGuard[land]：水位 (${worldState.waterLevel.toFixed(1)}) 未能完全淹没最高山脊 (${MAX_TERRAIN_PEAK_APPROX})`,
      );
    }
    if (tag === 'dry_path' && worldState.seaParting > 0.05) {
      absenceViolations.push('违反 absenceGuard[dry_path]：海面尚未分开，禁止提前出现干地通道');
    }
    if (tag === 'water_walls' && worldState.seaParting > 0.05) {
      absenceViolations.push('违反 absenceGuard[water_walls]：禁止提前立起水墙');
    }
    if (tag === 'chariots_in_sea') {
      const cLead = entities.get('chariot_lead');
      if (cLead && cLead.visible && cLead.object.position.x > -108 && cLead.object.position.x < 260) {
        absenceViolations.push('违反 absenceGuard[chariots_in_sea]：本幕战车不得仍留在海中');
      }
    }
    if (ctx.spec.id === 'exo-redsea' && (act.index === 0 || act.index === 1)) {
      const moses = entities.get('moses');
      const cLead = entities.get('chariot_lead');
      if (moses && moses.visible && cLead && cLead.visible) {
        const sepX = Math.abs(moses.object.position.x - cLead.object.position.x);
        if (sepX < 25) {
          absenceViolations.push(
            `追兵未拉开纵深距离：埃及战车与摩西 X 轴间距仅 ${sepX.toFixed(1)}m (< 25m)，不得与以色列民站在一起`,
          );
        }
      }
    }
    if (tag === 'storm_waves') {
      // 若本幕含交互减浪（如平静风浪），在触发完成后才检查静水禁忌
      const isMiracleEnd = !act.interactiveDelta || worldState.gestureProgress >= 0.9;
      if (isMiracleEnd && worldState.stormIntensity > 0.2) {
        absenceViolations.push('违反 absenceGuard[storm_waves]：当前应为平静海面，波浪强度超标');
      }
    }
    if (tag === 'calm_mirror' && worldState.stormIntensity < 0.45) {
      absenceViolations.push('违反 absenceGuard[calm_mirror]：当前处于暴风狂浪幕，浪强过低');
    }
  }
  const absencePass = absenceViolations.length === 0;

  // 5. 渲染性能指标
  const drawCalls = renderer.info.render.calls;
  const triangles = renderer.info.render.triangles;
  const performancePass = drawCalls <= 95 && triangles <= 280_000;

  // 6. 视口横向溢出检测
  const docEl = document.documentElement;
  const viewportOverflowPx = Math.max(0, docEl.scrollWidth - window.innerWidth);
  const viewportPass = viewportOverflowPx <= 1;

  // 7. 门禁 10 · 载具/移动体物理航向对齐 + 群像防倒跑硬校验（严禁车马横着走、人物背朝目标倒着跑）
  const headingViolations: string[] = [];
  for (const ent of entities.values()) {
    if (!ent.visible || !ent.moveDir) continue;
    if (ent.kind === 'model') {
      ent.object.updateMatrixWorld();
      const worldFwd = ent.localForward.clone().applyQuaternion(ent.object.quaternion);
      worldFwd.y = 0;
      if (worldFwd.lengthSq() > 1e-6) worldFwd.normalize();
      const moveXZ = ent.moveDir.clone();
      moveXZ.y = 0;
      if (moveXZ.lengthSq() > 1e-6) moveXZ.normalize();
      const dot = worldFwd.dot(moveXZ);
      if (dot < 0.85) {
        headingViolations.push(
          `HEADING_MISALIGNED[${ent.id}]: 车头朝向与行进向量点积仅 ${dot.toFixed(2)} (< 0.85)，涉嫌横走或倒行`,
        );
      }
    } else if (ent.kind === 'crowd' && ent.chaseSpeed > 0 && !ent.hasDirectionalSheet) {
      const box = ent.getBox();
      const center = box.isEmpty() ? ent.object.position.clone() : box.getCenter(new THREE.Vector3());
      const toCam = camera.position.clone().sub(center);
      toCam.y = 0;
      if (toCam.lengthSq() > 1e-6) toCam.normalize();
      const mv = ent.moveDir.clone();
      mv.y = 0;
      if (mv.lengthSq() > 1e-6) mv.normalize();
      if (mv.dot(toCam) < -0.25) {
        headingViolations.push(
          `MOONWALK_SPRITE[${ent.id}]: 镜头位于追击队列后方（dot=${mv.dot(toCam).toFixed(2)}），但缺少 8 方向图集，人物正面向镜头倒跑`,
        );
      }
    }
  }
  const headingPass = headingViolations.length === 0;

  // 8. 门禁 11 · 空间追击拓扑硬校验（严禁追兵与主角并排站一起、火柱须立于两军隔离带内）
  const topologyViolations: string[] = [];
  if (ctx.spec.id === 'exo-redsea' && (act.index === 0 || act.index === 1)) {
    const moses = entities.get('moses');
    const cLead = entities.get('chariot_lead');
    if (moses && moses.visible && cLead && cLead.visible) {
      const sepX = moses.object.position.x - cLead.object.position.x;
      const sepZ = Math.abs(moses.object.position.z - cLead.object.position.z);
      if (sepX < 25) {
        topologyViolations.push(`两军未拉开纵深分离：追兵在摩西后方仅 ${sepX.toFixed(1)}m (< 25m)`);
      }
      if (sepZ > sepX * 0.75) {
        topologyViolations.push(`阵营偏于旁侧并排：横向差 ${sepZ.toFixed(1)}m 过大，不像从后方追来`);
      }
      if (cLead.chaseSpeed <= 0 || !cLead.moveDir) {
        topologyViolations.push('追兵战车缺少动态追击位移向量 (chaseFrom / chaseSpeed)');
      }
      if (act.index === 1) {
        const px = ctx.pillarAnchor[0];
        if (!(px > cLead.object.position.x + 4 && px < moses.object.position.x - 4)) {
          topologyViolations.push(`火柱 X=${px.toFixed(1)} 未落在追兵与以色列营之间`);
        }
      }
    }
  }
  const topologyPass = topologyViolations.length === 0;

  // 9. 门禁 12 · 地理体裁（海 vs 河）与人群规模校验
  const scaleHorizonViolations: string[] = [];
  if (ctx.spec.scaleRules?.minCrowdInstances) {
    const totalCount = ctx.spec.crowds.reduce((sum, c) => sum + c.count, 0);
    if (totalCount < ctx.spec.scaleRules.minCrowdInstances) {
      scaleHorizonViolations.push(
        `群像规模 ${totalCount} 低于章节规则要求 ${ctx.spec.scaleRules.minCrowdInstances}`,
      );
    }
  }
  if (ctx.spec.scaleRules?.waterBody === 'ocean') {
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const westShore = new THREE.Vector3(-108, 0, 0);
    const eastShore = new THREE.Vector3(260, 0, 0);
    // 有效可视距：雾效与地平线内的岸边（< 320m 且在视锥中）才构成视觉“对岸入画”
    const westVisible = frustum.containsPoint(westShore) && camera.position.distanceTo(westShore) < 320;
    const eastVisible = frustum.containsPoint(eastShore) && camera.position.distanceTo(eastShore) < 320;
    if (westVisible && eastVisible) {
      scaleHorizonViolations.push('海洋镜头同时框入西岸与东岸，造成“小河沟”尺度错觉');
    }
  }
  // 门禁 12b · 船载人物防落水门禁：所有 float 人物必须严格位于主船船壳安全包络内
  const mainBoat = entities.get('main_boat');
  if (mainBoat && mainBoat.visible) {
    const bc = mainBoat.object.position;
    const yaw = mainBoat.object.rotation.y;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (const ent of entities.values()) {
      if (!ent.visible || ent.kind !== 'sprite' || ent.placement !== 'float') continue;
      const dx = ent.object.position.x - bc.x;
      const dz = ent.object.position.z - bc.z;
      const dLong = dx * cosY - dz * sinY;
      const dLat = dx * sinY + dz * cosY;
      if (Math.abs(dLong) > 3.25 || Math.abs(dLat) > 0.78) {
        scaleHorizonViolations.push(
          `船员落水越界[${ent.id}]: 相对主船纵偏 ${dLong.toFixed(2)}m、横偏 ${dLat.toFixed(2)}m，已偏离船甲板站在水面上`,
        );
      }
    }
  }
  const scaleHorizonPass = scaleHorizonViolations.length === 0;

  const pass =
    errors.length === 0 &&
    groundingPass &&
    overlapsPass &&
    occlusionPass &&
    compositionPass &&
    absencePass &&
    performancePass &&
    viewportPass &&
    headingPass &&
    topologyPass &&
    scaleHorizonPass;

  return {
    actIndex: act.index,
    actId: act.id,
    title: act.title,
    fromVerse: act.fromVerse,
    toVerse: act.toVerse,
    pass,
    errors,
    maxGroundError: Number(maxGroundError.toFixed(3)),
    groundingPass,
    overlapPairs,
    overlapsPass,
    occlusionRate: Number(occlusionRate.toFixed(3)),
    occlusionPass,
    focusBoxes,
    compositionPass,
    absenceViolations,
    absencePass,
    drawCalls,
    triangles,
    performancePass,
    viewportOverflowPx,
    viewportPass,
    headingViolations,
    headingPass,
    topologyViolations,
    topologyPass,
    scaleHorizonViolations,
    scaleHorizonPass,
  };
}
