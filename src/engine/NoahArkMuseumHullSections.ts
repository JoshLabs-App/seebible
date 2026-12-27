/** 挪亚方舟博物馆模型：船台、船壳、首尾鳍、舱门与屋顶分段构建（自 NoahArkMuseumBuilder 原样拆出）。 */
import * as THREE from 'three';
import { swapInArkHullGlb } from './NoahArkHullGlb';
import { buildLoftedHullSide, buildContouredDeck, buildLoftedGableRoof } from './NoahArkHullGeometry';
import type { NoahArkMuseumContext } from './NoahArkMuseumBuilder';

export function buildArkDryDockAndKeel(c: NoahArkMuseumContext) {
  const { root, track, hullRoofMat, timberDarkMat, bronzeMat, L, halfL, halfW, keelH, baseY } = c;
  // ── 1) 博物馆木质龙骨船台枕木（Dry-Dock Timber Cribbing） ──
  const cribGeo = track(new THREE.BoxGeometry(2.0, keelH, 12.6));
  for (let x = -38; x <= 38; x += 9.5) {
    const crib = new THREE.Mesh(cribGeo, timberDarkMat);
    crib.position.set(x, keelH * 0.5, 0);
    crib.castShadow = true;
    crib.receiveShadow = true;
    root.add(crib);
  }

  // 主龙骨通长巨木（Keel）
  const mainKeel = new THREE.Mesh(track(new THREE.BoxGeometry(L - 4, 0.75, 1.4)), hullRoofMat);
  mainKeel.position.set(0, keelH - 0.12, 0);
  mainKeel.castShadow = true;
  root.add(mainKeel);

  // 平底船底板
  const bottomGeo = track(buildContouredDeck(halfL, halfW, 0.6, 0.45, 0.4));
  const bottomMesh = new THREE.Mesh(bottomGeo, hullRoofMat);
  bottomMesh.position.y = baseY;
  bottomMesh.receiveShadow = true;
  root.add(bottomMesh);

  // 博物馆展台地面 300 肘黄铜比例刻度标尺（0 / 100 / 200 / 300 肘标桩）
  const scaleRail = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.08, 0.24)), bronzeMat);
  scaleRail.position.set(0, 0.04, halfW + 4.4);
  root.add(scaleRail);
  const scaleTickGeo = track(new THREE.BoxGeometry(0.28, 0.22, 0.9));
  for (const tx of [-halfL, -halfL / 3, halfL / 3, halfL]) {
    const tick = new THREE.Mesh(scaleTickGeo, bronzeMat);
    tick.position.set(tx, 0.11, halfW + 4.4);
    root.add(tick);
  }
  return {};
}

export function buildArkHullShell(c: NoahArkMuseumContext) {
  const { root, track, hullOuterMat, hullRoofMat, timberDarkMat, halfL, halfW, hullH, baseY, starboardCutawayGroup } = c;
  // ── 2) 流畅三维曲面船壳（左舷整片 + 右舷首尾保留端段 + 右舷中段可剖切外壳） ──
  const portHullGeo = track(buildLoftedHullSide(-halfL, halfL, 48, 12, -1, halfL, halfW, hullH, baseY));
  const portHull = new THREE.Mesh(portHullGeo, hullOuterMat);
  portHull.castShadow = true;
  portHull.receiveShadow = true;
  root.add(portHull);

  // 右舷船艉段（-50 到 -31）与船艏段（+31 到 +50）：剖面时常驻保留，完整定格方舟经典船形！
  const stbdSternGeo = track(buildLoftedHullSide(-halfL, -31, 14, 12, 1, halfL, halfW, hullH, baseY));
  const stbdStern = new THREE.Mesh(stbdSternGeo, hullOuterMat);
  stbdStern.castShadow = true;
  stbdStern.receiveShadow = true;
  root.add(stbdStern);

  const stbdBowGeo = track(buildLoftedHullSide(31, halfL, 14, 12, 1, halfL, halfW, hullH, baseY));
  const stbdBow = new THREE.Mesh(stbdBowGeo, hullOuterMat);
  stbdBow.castShadow = true;
  stbdBow.receiveShadow = true;
  root.add(stbdBow);

  // 右舷中段外壳（-31 到 +31）：整装模式显示，剖面/拆解时优雅打开！
  const stbdMidGeo = track(buildLoftedHullSide(-31, 31, 24, 12, 1, halfL, halfW, hullH, baseY));
  const stbdMid = new THREE.Mesh(stbdMidGeo, hullOuterMat);
  stbdMid.castShadow = true;
  stbdMid.receiveShadow = true;
  starboardCutawayGroup.add(stbdMid);

  swapInArkHullGlb({ root, cutawayGroup: starboardCutawayGroup, codeMeshes: [portHull, stbdStern, stbdBow, stbdMid], track });

  // 外舷纵向防撞护木带（Wales：沿中段甲板高度压实木板接缝，提升巨舰肌肉感）
  const waleGeo = track(new THREE.BoxGeometry(62.4, 0.42, 0.34));
  for (const wy of [baseY + 3.05, baseY + 6.05]) {
    const portWale = new THREE.Mesh(waleGeo, hullRoofMat);
    portWale.position.set(0, wy, -halfW * 0.975);
    root.add(portWale);
    const stbdWale = new THREE.Mesh(waleGeo, hullRoofMat);
    stbdWale.position.set(0, wy, halfW * 0.975);
    starboardCutawayGroup.add(stbdWale);
  }

  // 左舷内壁弧形船肋骨骼（Curved Hull Ribs + 肘形托架，剖面透视一览无余！）
  const ribCurvePts = [
    new THREE.Vector2(-halfW * 0.58, baseY + 0.35),
    new THREE.Vector2(-halfW * 0.84, baseY + 1.4),
    new THREE.Vector2(-halfW * 0.94, baseY + 4.8),
    new THREE.Vector2(-halfW * 0.89, baseY + hullH - 0.3),
  ];
  const ribShape = new THREE.Shape();
  ribShape.moveTo(ribCurvePts[0].x, ribCurvePts[0].y);
  for (let k = 1; k < ribCurvePts.length; k++) ribShape.lineTo(ribCurvePts[k].x, ribCurvePts[k].y);
  for (let k = ribCurvePts.length - 1; k >= 0; k--) {
    ribShape.lineTo(ribCurvePts[k].x + 0.42, ribCurvePts[k].y);
  }
  ribShape.closePath();
  const hullRibGeo = track(
    new THREE.ExtrudeGeometry(ribShape, { depth: 0.38, bevelEnabled: false }),
  );
  hullRibGeo.rotateY(Math.PI * 0.5); // 使截面落在 YZ 平面
  for (let x = -30; x <= 30; x += 6) {
    const hRib = new THREE.Mesh(hullRibGeo, timberDarkMat);
    hRib.position.set(x - 0.19, 0, 0);
    hRib.castShadow = true;
    root.add(hRib);
  }
  return {};
}

export function buildArkBowSternFins(c: NoahArkMuseumContext) {
  const { root, track, timberDarkMat, hullH, baseY } = c;
  // ── 3) 标志性船艏防浪首鳍（Stempost Wind-Fin）与船艉稳流鳍（Stern Skeg Fin） ──
  // 船艏斜倾龙骨与高耸稳浪首鳍（+X 端）
  const bowShape = new THREE.Shape();
  bowShape.moveTo(46.5, baseY);
  bowShape.lineTo(50.2, baseY + 0.6);
  bowShape.quadraticCurveTo(53.2, baseY + 5.2, 54.4, baseY + hullH + 4.4);
  bowShape.lineTo(51.4, baseY + hullH + 4.0);
  bowShape.quadraticCurveTo(49.2, baseY + hullH + 1.4, 46.8, baseY + hullH + 0.6);
  bowShape.closePath();
  const bowFinGeo = track(
    new THREE.ExtrudeGeometry(bowShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 2,
    }),
  );
  bowFinGeo.translate(0, 0, -0.75);
  const bowFin = new THREE.Mesh(bowFinGeo, timberDarkMat);
  bowFin.castShadow = true;
  bowFin.receiveShadow = true;
  root.add(bowFin);

  // 船艉斜倾稳流尾鳍（-X 端）
  const sternShape = new THREE.Shape();
  sternShape.moveTo(-46.8, baseY);
  sternShape.lineTo(-52.2, baseY + 0.4);
  sternShape.quadraticCurveTo(-53.4, baseY + 5.5, -52.0, baseY + hullH + 2.4);
  sternShape.lineTo(-47.2, baseY + hullH + 1.1);
  sternShape.closePath();
  const sternFinGeo = track(
    new THREE.ExtrudeGeometry(sternShape, {
      depth: 1.3,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 2,
    }),
  );
  sternFinGeo.translate(0, 0, -0.65);
  const sternFin = new THREE.Mesh(sternFinGeo, timberDarkMat);
  sternFin.castShadow = true;
  sternFin.receiveShadow = true;
  root.add(sternFin);
  return {};
}

export function buildArkDoorAndRamp(c: NoahArkMuseumContext) {
  const { root, track, timberDarkMat, cedarDeckMat, bronzeMat, halfW, baseY, starboardCutawayGroup } = c;
  // ── 4) 船旁唯一密封大门（创 6:16, 7:16）与宽大木质登船坡道 + 1.75m 挪亚 ──
  const doorX = -15;
  const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 5.2, 0.9)), timberDarkMat);
  doorFrame.position.set(doorX, baseY + 2.9, halfW - 0.1);
  starboardCutawayGroup.add(doorFrame);

  const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 4.4, 0.32)), cedarDeckMat);
  doorLeaf.position.set(doorX, baseY + 2.8, halfW + 0.28);
  starboardCutawayGroup.add(doorLeaf);

  const hingeGeo = track(new THREE.BoxGeometry(3.3, 0.22, 0.38));
  for (const hy of [baseY + 1.5, baseY + 2.8, baseY + 4.1]) {
    const h = new THREE.Mesh(hingeGeo, bronzeMat);
    h.position.set(doorX, hy, halfW + 0.32);
    starboardCutawayGroup.add(h);
  }

  // 登船宽木坡（常驻，清晰标示入口方位）
  const rampGroup = new THREE.Group();
  rampGroup.position.set(doorX, 0, halfW + 0.1);
  root.add(rampGroup);
  const rampDeck = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, 0.28, 8.2)), cedarDeckMat);
  rampDeck.position.set(0, baseY * 0.5 + 0.55, 4.0);
  rampDeck.rotation.x = 0.24;
  rampDeck.castShadow = true;
  rampDeck.receiveShadow = true;
  rampGroup.add(rampDeck);
  const railGeo = track(new THREE.BoxGeometry(0.15, 0.15, 8.2));
  const rPostGeo = track(new THREE.BoxGeometry(0.16, 1.15, 0.16));
  for (const rx of [-1.88, 1.88]) {
    const rail = new THREE.Mesh(railGeo, timberDarkMat);
    rail.position.set(rx, baseY * 0.5 + 1.55, 4.0);
    rail.rotation.x = 0.24;
    rampGroup.add(rail);
    for (const rz of [0.9, 4.0, 7.1]) {
      const rp = new THREE.Mesh(rPostGeo, timberDarkMat);
      rp.position.set(rx, baseY * 0.5 + 0.85 - rz * 0.13, rz);
      rampGroup.add(rp);
    }
  }
  return { doorX };
}

export function buildArkRoofAndTsohar(c: NoahArkMuseumContext) {
  const { track, hullRoofMat, timberDarkMat, cedarDeckMat, linenMat, clerestoryGlowMat, halfL, halfW, hullH, baseY, roofGroup } = c;
  // ── 5) 缓坡人字防雨木顶 + 中央通长「一肘透光通风脊楼（Tsohar）」+ 观测天窗 ──
  const eaveY = baseY + hullH;
  const ridgeRise = 1.65;

  const portRoofGeo = track(buildLoftedGableRoof(halfL, halfW, eaveY, ridgeRise, -1));
  const portRoof = new THREE.Mesh(portRoofGeo, hullRoofMat);
  portRoof.castShadow = true;
  portRoof.receiveShadow = true;
  roofGroup.add(portRoof);

  const stbdRoofGeo = track(buildLoftedGableRoof(halfL, halfW, eaveY, ridgeRise, 1));
  const stbdRoof = new THREE.Mesh(stbdRoofGeo, hullRoofMat);
  stbdRoof.castShadow = true;
  stbdRoof.receiveShadow = true;
  roofGroup.add(stbdRoof);

  // 中央通长一肘采光通风脊楼（长 76 单位，居中贯通，带百叶柱、透光暖窗与小人字盖顶）
  const monLen = 74;
  const monY = eaveY + ridgeRise;
  const monH = 1.35;
  const monW = 3.2;

  // 脊楼发光透光内芯（夜间/室内油灯透出柔和金光）
  const monGlow = new THREE.Mesh(track(new THREE.BoxGeometry(monLen - 0.6, monH - 0.15, monW - 0.3)), clerestoryGlowMat);
  monGlow.position.set(0, monY + monH * 0.5, 0);
  roofGroup.add(monGlow);

  // 脊楼两侧细密木百叶立柱
  const louverGeo = track(new THREE.BoxGeometry(0.28, monH, 0.24));
  for (let x = -monLen * 0.5 + 1; x <= monLen * 0.5 - 1; x += 2.2) {
    for (const lz of [-monW * 0.5, monW * 0.5]) {
      const lp = new THREE.Mesh(louverGeo, timberDarkMat);
      lp.position.set(x, monY + monH * 0.5, lz);
      roofGroup.add(lp);
    }
  }
  // 脊楼前后封端
  const monEndGeo = track(new THREE.BoxGeometry(0.45, monH + 0.3, monW + 0.2));
  for (const mx of [-monLen * 0.5, monLen * 0.5]) {
    const me = new THREE.Mesh(monEndGeo, timberDarkMat);
    me.position.set(mx, monY + monH * 0.5, 0);
    roofGroup.add(me);
  }
  // 脊楼防雨悬挑小人字盖顶
  const capSlopeGeo = track(new THREE.BoxGeometry(monLen + 1.8, 0.26, 2.45));
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(capSlopeGeo, hullRoofMat);
    cap.position.set(0, monY + monH + 0.22, side * 1.05);
    cap.rotation.x = side * 0.26;
    cap.castShadow = true;
    roofGroup.add(cap);
  }
  const ridgeBeam = new THREE.Mesh(track(new THREE.BoxGeometry(monLen + 2.2, 0.32, 0.45)), timberDarkMat);
  ridgeBeam.position.set(0, monY + monH + 0.54, 0);
  roofGroup.add(ridgeBeam);

  // 创 8:6 观测天窗与栖息白鸽（设于脊楼东段屋坡旁）
  const hatchBase = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.55, 2.8)), cedarDeckMat);
  hatchBase.position.set(22, eaveY + 1.15, 4.2);
  hatchBase.rotation.x = 0.2;
  roofGroup.add(hatchBase);
  const hatchLid = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.18, 2.6)), timberDarkMat);
  hatchLid.position.set(22, eaveY + 2.05, 3.3);
  hatchLid.rotation.x = -0.52;
  roofGroup.add(hatchLid);
  const doveBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), linenMat);
  doveBody.scale.set(1.3, 0.85, 0.8);
  doveBody.position.set(23.2, eaveY + 1.62, 5.2);
  roofGroup.add(doveBody);
  return { eaveY };
}
