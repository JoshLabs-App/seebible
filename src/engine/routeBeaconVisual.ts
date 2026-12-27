/**
 * 博物图册级路线动态方向导航标（RouteNavigationBeacon）
 *
 * 彻底取代旧版粗糙低模棱锥 + 生硬实心圆环，统一服务《创世记》3D 沙盘古道与 4K 地球全圣经球面航线：
 * 1. 4 层高 DPI（256×256）抗锯齿程序纹理：柔和接触投影 + 静谧呼吸微光涟漪 + 温润立体釉面圆徽与前向导航柔光 + 极细象牙描边与 Apple Maps 级流畅燕尾导航箭头；
 * 2. 100% 读取 tokens.css 设计令牌（零硬编码 #hex / rgb / hsl），釉面与涟漪随当前路线时代色动态染色；
 * 3. 支持平面地形与 3D 球面双坐标正交切平面定姿（+Y 沿地表法线，+Z 精准沿行进切线方向），起终点平滑淡入淡出杜绝突兀瞬移。
 */

import * as THREE from 'three';

interface SharedBeaconTextures {
  shadowTex: THREE.CanvasTexture;
  rippleTex: THREE.CanvasTexture;
  enamelTex: THREE.CanvasTexture;
  glyphTex: THREE.CanvasTexture;
}

let cachedTextures: SharedBeaconTextures | null = null;

function readCssToken(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function configureTexture(tex: THREE.CanvasTexture): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedNavigationChevron(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  // 光学居中修长燕尾导航镖（Apple Maps / SF Symbols location.north.fill 黄金比例）
  // 尖端 (0, -44)，修长双翼 (-29, +32) / (+29, +32)，深邃利落内切尾槽 (0, +10)，外接圆对称半径 ~43.5px
  const tipX = cx;
  const tipY = cy - 44;
  const leftX = cx - 29;
  const rightX = cx + 29;
  const wingY = cy + 32;
  const notchY = cy + 10;

  ctx.beginPath();
  // 利落圆润前尖
  ctx.moveTo(tipX + 2.6, tipY + 6.8);
  ctx.quadraticCurveTo(tipX, tipY - 0.8, tipX - 2.6, tipY + 6.8);
  // 左侧修长直斜翼至左翼尖
  ctx.lineTo(leftX + 2.2, wingY - 6.0);
  ctx.quadraticCurveTo(leftX - 1.6, wingY + 2.6, leftX + 6.4, wingY - 2.6);
  // 深邃干净的内切 V 形燕尾槽（一眼锁定前进方向，绝不混淆成等边播放三角）
  ctx.lineTo(cx - 3.6, notchY + 2.7);
  ctx.quadraticCurveTo(cx, notchY - 0.6, cx + 3.6, notchY + 2.7);
  // 右侧燕尾至右翼尖并闭合
  ctx.lineTo(rightX - 6.4, wingY - 2.6);
  ctx.quadraticCurveTo(rightX + 1.6, wingY + 2.6, rightX - 2.2, wingY - 6.0);
  ctx.closePath();
}

function getSharedBeaconTextures(): SharedBeaconTextures {
  if (cachedTextures) return cachedTextures;

  const maskWhite = readCssToken('--world-tuft-mask', 'white');
  const maskWhiteClear = readCssToken('--world-tuft-mask-clear', 'transparent');
  const shadowCore = readCssToken('--world-shadow-core', 'black');
  const shadowMid = readCssToken('--world-shadow-mid', 'black');
  const shadowEdge = readCssToken('--world-shadow-edge', 'transparent');

  // 1. 柔和接触投影（轻微向后下方偏移，托起立体悬浮质感）
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 68, 8, 64, 68, 56);
  sGrad.addColorStop(0, shadowCore);
  sGrad.addColorStop(0.55, shadowMid);
  sGrad.addColorStop(1, shadowEdge);
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);

  // 2. 静谧外扩呼吸细波纹（极纤细高抗锯齿柔光环，杜绝笨重厚圆环）
  const rippleCanvas = document.createElement('canvas');
  rippleCanvas.width = 256;
  rippleCanvas.height = 256;
  const rCtx = rippleCanvas.getContext('2d')!;
  rCtx.clearRect(0, 0, 256, 256);
  // 柔和外光晕带
  rCtx.save();
  rCtx.beginPath();
  rCtx.arc(128, 128, 88, 0, Math.PI * 2);
  rCtx.strokeStyle = maskWhite;
  rCtx.lineWidth = 10;
  rCtx.globalAlpha = 0.22;
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.arc(128, 128, 88, 0, Math.PI * 2);
  rCtx.lineWidth = 3.2;
  rCtx.globalAlpha = 0.92;
  rCtx.stroke();
  rCtx.restore();

  // 3. 立体釉面徽章底盘 + 轻柔前向航向光锥（由材质 color 动态染上各时代古道主色）
  const enamelCanvas = document.createElement('canvas');
  enamelCanvas.width = 256;
  enamelCanvas.height = 256;
  const eCtx = enamelCanvas.getContext('2d')!;
  eCtx.clearRect(0, 0, 256, 256);

  // 3a. 柔和前向航向探照光扇（向前方 y- 温柔舒展，纯白透明渐隐零发灰）
  eCtx.save();
  eCtx.beginPath();
  eCtx.moveTo(128, 128);
  eCtx.arc(128, 128, 120, -Math.PI * 0.5 - 0.42, -Math.PI * 0.5 + 0.42);
  eCtx.closePath();
  const coneGrad = eCtx.createRadialGradient(128, 128, 56, 128, 128, 120);
  coneGrad.addColorStop(0, maskWhite);
  coneGrad.addColorStop(0.45, maskWhite);
  coneGrad.addColorStop(1, maskWhiteClear);
  eCtx.globalAlpha = 0.3;
  eCtx.fillStyle = coneGrad;
  eCtx.fill();
  eCtx.restore();

  // 3b. 主圆徽饱满底盘
  eCtx.save();
  eCtx.beginPath();
  eCtx.arc(128, 128, 66, 0, Math.PI * 2);
  eCtx.fillStyle = maskWhite;
  eCtx.fill();

  // 利用 source-atop + 令牌暗晕与柔光叠加微妙穹顶明暗立体感（0 硬编码色值）
  eCtx.globalCompositeOperation = 'source-atop';
  const domeGrad = eCtx.createRadialGradient(128, 108, 10, 128, 134, 72);
  domeGrad.addColorStop(0, shadowEdge);
  domeGrad.addColorStop(0.65, shadowEdge);
  domeGrad.addColorStop(1, shadowCore);
  eCtx.fillStyle = domeGrad;
  eCtx.fillRect(58, 58, 140, 140);

  // 顶部极淡高光柔晕（呈现博物馆景泰蓝/珐琅罗盘微章温润光泽）
  const sheenGrad = eCtx.createRadialGradient(128, 92, 4, 128, 98, 46);
  sheenGrad.addColorStop(0, maskWhite);
  sheenGrad.addColorStop(1, maskWhiteClear);
  eCtx.globalAlpha = 0.22;
  eCtx.fillStyle = sheenGrad;
  eCtx.fillRect(60, 60, 136, 92);
  eCtx.restore();

  // 4. 极细纯净象牙外框 + 高精燕尾导航镖（由材质 color 染成温润羊皮象牙白）
  const glyphCanvas = document.createElement('canvas');
  glyphCanvas.width = 256;
  glyphCanvas.height = 256;
  const gCtx = glyphCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 256, 256);

  // 4a. 外环微暗对比轮廓线（确保在沙漠亮沙、浅海与金色古道上都纤毫毕现）
  gCtx.save();
  gCtx.beginPath();
  gCtx.arc(128, 128, 69.2, 0, Math.PI * 2);
  gCtx.strokeStyle = shadowCore;
  gCtx.lineWidth = 4.0;
  gCtx.globalAlpha = 0.72;
  gCtx.stroke();
  gCtx.restore();

  // 4b. 精致纯净纤细象牙外框（无多余外凸毛刺，仅 5.2px 细环）
  gCtx.save();
  gCtx.beginPath();
  gCtx.arc(128, 128, 66.5, 0, Math.PI * 2);
  gCtx.strokeStyle = maskWhite;
  gCtx.lineWidth = 5.2;
  gCtx.stroke();
  gCtx.restore();

  // 4c. 中心深切燕尾导航镖（自带极淡投影浮雕感，利落锋锐一眼识别航向）
  gCtx.save();
  gCtx.shadowColor = shadowCore;
  gCtx.shadowBlur = 6;
  gCtx.shadowOffsetX = 0;
  gCtx.shadowOffsetY = 2.5;
  drawRoundedNavigationChevron(gCtx, 128, 131);
  gCtx.fillStyle = maskWhite;
  gCtx.fill();
  gCtx.restore();

  cachedTextures = {
    shadowTex: configureTexture(new THREE.CanvasTexture(shadowCanvas)),
    rippleTex: configureTexture(new THREE.CanvasTexture(rippleCanvas)),
    enamelTex: configureTexture(new THREE.CanvasTexture(enamelCanvas)),
    glyphTex: configureTexture(new THREE.CanvasTexture(glyphCanvas)),
  };
  return cachedTextures;
}

export class RouteNavigationBeacon {
  public readonly group = new THREE.Group();

  private readonly planeGeo: THREE.PlaneGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly rippleMat: THREE.MeshBasicMaterial;
  private readonly enamelMat: THREE.MeshBasicMaterial;
  private readonly glyphMat: THREE.MeshBasicMaterial;

  private readonly rippleMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly bodyGroup = new THREE.Group();

  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpFwd = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();

  constructor(ivoryTint: THREE.Color) {
    const { shadowTex, rippleTex, enamelTex, glyphTex } = getSharedBeaconTextures();

    // 平面躺卧在局部 XZ 面，法线朝 +Y，画布正上方（箭头尖端）严格指向 +Z！
    this.planeGeo = new THREE.PlaneGeometry(1, 1);
    this.planeGeo.rotateX(-Math.PI * 0.5);
    this.planeGeo.rotateY(Math.PI);

    const makeMat = (
      map: THREE.CanvasTexture,
      color?: THREE.Color,
    ): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({
        map,
        color: color ? color.clone() : undefined,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      });

    this.shadowMat = makeMat(shadowTex);
    this.rippleMat = makeMat(rippleTex, ivoryTint);
    this.enamelMat = makeMat(enamelTex, ivoryTint);
    this.glyphMat = makeMat(glyphTex, ivoryTint);

    const shadowMesh = new THREE.Mesh(this.planeGeo, this.shadowMat);
    shadowMesh.scale.setScalar(1.04);
    shadowMesh.position.y = 0.0;
    shadowMesh.renderOrder = 5;

    this.rippleMesh = new THREE.Mesh(this.planeGeo, this.rippleMat);
    this.rippleMesh.position.y = 0.004;
    this.rippleMesh.renderOrder = 6;

    const enamelMesh = new THREE.Mesh(this.planeGeo, this.enamelMat);
    enamelMesh.position.y = 0.008;
    enamelMesh.renderOrder = 7;

    const glyphMesh = new THREE.Mesh(this.planeGeo, this.glyphMat);
    glyphMesh.position.y = 0.012;
    glyphMesh.renderOrder = 8;

    this.bodyGroup.add(shadowMesh, enamelMesh, glyphMesh);
    this.group.add(this.rippleMesh, this.bodyGroup);
    this.group.visible = false;
  }

  /**
   * 在平面地形或 3D 球面切平面上精准定姿并驱动静谧呼吸动效
   * @param position 世界/局部坐标
   * @param forward 路线前进切线方向（自动正交化）
   * @param surfaceNormal 地表法线（平面沙盘传 (0,1,0)，4K 地球传球面外法线）
   * @param routeColor 当前激活路线主色
   * @param planeScale 整体尺寸
   * @param opacity 整体透明度
   * @param elapsedSec 累计秒数
   * @param journeyProgress 路线当前进度 [0,1]，用于首尾柔和淡入淡出
   */
  public updatePose(
    position: THREE.Vector3,
    forward: THREE.Vector3,
    surfaceNormal: THREE.Vector3,
    routeColor: THREE.Color,
    planeScale: number,
    opacity: number,
    elapsedSec: number,
    journeyProgress: number,
  ): void {
    // 起终点 6% 行程平滑淡入淡出，消除循环跳转突兀感
    const edgeFade = Math.min(
      1,
      journeyProgress / 0.06,
      (1 - journeyProgress) / 0.06,
    );
    const effectiveOpacity = Math.max(0, Math.min(1, opacity * edgeFade));
    if (effectiveOpacity < 0.015) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    this.group.position.copy(position);

    // 构造右手正交切空间基底 (X = N × forward, Y = N, Z = forward)
    this.tmpUp.copy(surfaceNormal).normalize();
    this.tmpFwd
      .copy(forward)
      .addScaledVector(this.tmpUp, -forward.dot(this.tmpUp));
    if (this.tmpFwd.lengthSq() < 1e-8) {
      this.tmpFwd.set(0, 0, 1);
    } else {
      this.tmpFwd.normalize();
    }
    this.tmpRight.crossVectors(this.tmpUp, this.tmpFwd).normalize();
    this.tmpMat.makeBasis(this.tmpRight, this.tmpUp, this.tmpFwd);
    this.group.quaternion.setFromRotationMatrix(this.tmpMat);

    // 极轻柔呼吸脉动（±3.5%，如地图精密仪器的生命感而非跳动闹钟）
    const microBreath = 1 + Math.sin(elapsedSec * 1.8) * 0.035;
    this.group.scale.setScalar(planeScale);
    this.bodyGroup.scale.setScalar(microBreath);

    // 静谧单波纹优雅扩散消融（周期 ~3.5s）
    const pulsePhase = (elapsedSec * 0.28) % 1;
    const easeOut = 1 - Math.pow(1 - pulsePhase, 2.4);
    this.rippleMesh.scale.setScalar(0.84 + easeOut * 0.68);
    this.rippleMat.color.copy(routeColor);
    this.rippleMat.opacity =
      Math.sin(pulsePhase * Math.PI) * (1 - pulsePhase * 0.65) * 0.58 * effectiveOpacity;

    this.enamelMat.color.copy(routeColor);
    this.enamelMat.opacity = 0.96 * effectiveOpacity;
    this.glyphMat.opacity = 0.98 * effectiveOpacity;
    this.shadowMat.opacity = 0.86 * effectiveOpacity;
  }

  public hide(): void {
    this.group.visible = false;
  }

  public dispose(): void {
    this.planeGeo.dispose();
    this.shadowMat.dispose();
    this.rippleMat.dispose();
    this.enamelMat.dispose();
    this.glyphMat.dispose();
  }
}
