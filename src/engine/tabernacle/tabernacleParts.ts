import * as THREE from 'three';
import type {
  ArchColorPalette,
} from '../BiblicalStructures3D';


/** 从 TabernacleMuseumBuilder 原样搬出的纹理与圣器构建辅助函数 */
/** 生成四色（蓝、紫、朱红、细麻）绣基路伯圣幕织锦纹理 */
export function createTabernacleTapestryTexture(
  pal: ArchColorPalette,
  withCherub: boolean,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = pal.linen.getStyle();
  ctx.fillRect(0, 0, 256, 256);

  const bands = [
    pal.blue.getStyle(),
    pal.linen.getStyle(),
    pal.purple.getStyle(),
    pal.linen.getStyle(),
    pal.scarlet.getStyle(),
    pal.linen.getStyle(),
    pal.blue.getStyle(),
    pal.purple.getStyle(),
  ];
  const bw = 256 / bands.length;
  bands.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * bw, 0, bw, 256);
  });

  // 细麻经纬织纹
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = pal.linen.getStyle();
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  if (withCherub) {
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = pal.goldBright.getStyle();
    ctx.lineWidth = 2.4;
    for (let r = 0; r < 3; r++) {
      const cy = 46 + r * 82;
      for (let c = 0; c < 3; c++) {
        const cx = 44 + c * 84;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy + 5);
        ctx.quadraticCurveTo(cx - 11, cy - 18, cx, cy - 3);
        ctx.quadraticCurveTo(cx + 11, cy - 18, cx + 24, cy + 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx, cy + 16);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** 生成细腻捻细麻帷子褶皱纹理 */
export function createLinenCurtainTexture(pal: ArchColorPalette): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const tmp = new THREE.Color();
  const cols = 32;
  const cw = 256 / cols;
  for (let i = 0; i < cols; i++) {
    const shade = (i % 2 === 0 ? 0.04 : 0.14) + ((i * 7) % 3) * 0.02;
    tmp.copy(pal.linen).lerp(pal.limestoneShade, shade);
    ctx.fillStyle = tmp.getStyle();
    ctx.fillRect(i * cw, 0, cw, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

/** 构建精雕约柜（2.5 × 1.5 × 1.5 肘） */
export function buildArk(
  goldMat: THREE.Material,
  goldBrightMat: THREE.Material,
  shekinahMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { group: THREE.Group; glow: THREE.Mesh } {
  const g = new THREE.Group();

  const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 1.4, 2.5)), goldMat);
  body.position.y = 0.85;
  body.castShadow = true;
  g.add(body);

  // 四角金环与两根包金抬杠（不可抽出）
  const footGeo = track(new THREE.BoxGeometry(0.22, 0.18, 0.22));
  for (const fx of [-0.62, 0.62]) {
    for (const fz of [-1.1, 1.1]) {
      const f = new THREE.Mesh(footGeo, goldBrightMat);
      f.position.set(fx, 0.09, fz);
      g.add(f);
    }
  }
  const rim = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.16, 2.66)), goldBrightMat);
  rim.position.y = 1.62;
  g.add(rim);
  const mercy = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.14, 2.52)), goldBrightMat);
  mercy.position.y = 1.72;
  g.add(mercy);

  const poleGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 10));
  poleGeo.rotateX(Math.PI * 0.5);
  for (const px of [-0.84, 0.84]) {
    const p = new THREE.Mesh(poleGeo, goldMat);
    p.position.set(px, 0.34, 0);
    g.add(p);
  }

  // 二基路伯相对高张翅膀遮掩施恩座
  const cBodyGeo = track(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 10));
  const cHeadGeo = track(new THREE.SphereGeometry(0.15, 10, 10));
  const cWingGeo = track(new THREE.BoxGeometry(0.08, 0.44, 1.15));
  for (const side of [-1, 1]) {
    const cg = new THREE.Group();
    cg.position.set(0, 1.78, side * 0.92);
    const tb = new THREE.Mesh(cBodyGeo, goldBrightMat);
    tb.position.y = 0.36;
    cg.add(tb);
    const hd = new THREE.Mesh(cHeadGeo, goldBrightMat);
    hd.position.set(0, 0.8, -side * 0.06);
    cg.add(hd);
    for (const wx of [-0.26, 0.26]) {
      const w = new THREE.Mesh(cWingGeo, goldBrightMat);
      w.position.set(wx, 0.9, -side * 0.46);
      w.rotation.x = side * 0.36;
      w.rotation.z = wx > 0 ? -0.18 : 0.18;
      cg.add(w);
    }
    g.add(cg);
  }

  const glow = new THREE.Mesh(track(new THREE.SphereGeometry(1.3, 16, 12)), shekinahMat);
  glow.position.set(0, 2.45, 0);
  g.add(glow);

  return { group: g, glow };
}

/** 构建精金七枝灯台 Menorah */
export function buildMenorah(
  goldMat: THREE.Material,
  goldBrightMat: THREE.Material,
  emberMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = new THREE.Group();
  const flames: THREE.Mesh[] = [];

  const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.56, 0.24, 12)), goldMat);
  base.position.y = 0.12;
  g.add(base);
  const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.1, 2.55, 10)), goldBrightMat);
  stem.position.y = 1.44;
  g.add(stem);

  const cupGeo = track(new THREE.CylinderGeometry(0.095, 0.06, 0.16, 10));
  const flameGeo = track(new THREE.ConeGeometry(0.06, 0.2, 8));

  const cCup = new THREE.Mesh(cupGeo, goldBrightMat);
  cCup.position.y = 2.74;
  g.add(cCup);
  const cFlame = new THREE.Mesh(flameGeo, emberMat);
  cFlame.position.y = 2.92;
  g.add(cFlame);
  flames.push(cFlame);

  [0.34, 0.62, 0.9].forEach((rad, idx) => {
    const arc = new THREE.Mesh(track(new THREE.TorusGeometry(rad, 0.045, 8, 20, Math.PI)), goldBrightMat);
    arc.rotation.z = Math.PI;
    arc.position.y = 2.66 - idx * 0.02;
    g.add(arc);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, goldBrightMat);
      cup.position.set(side * rad, 2.74, 0);
      g.add(cup);
      const fl = new THREE.Mesh(flameGeo, emberMat);
      fl.position.set(side * rad, 2.92, 0);
      g.add(fl);
      flames.push(fl);
    }
  });

  g.scale.setScalar(1.22);
  return { group: g, flames };
}

