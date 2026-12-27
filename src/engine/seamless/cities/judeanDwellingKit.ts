/**
 * 犹大平顶民居 AoE2 式外观套件（城内石屋与城郊村屋共用，唯一一份）
 * - 一眼认得出是「房子」：切石护基 + 暖色灰泥墙（逐户色差）+ 黑门洞配雪松门楣 + 小窗眼
 *   + 房顶四围栏杆（申 22:8）+ 墙头伸出的木梁头 + 外挂石梯 + 屋顶生活（晒麻秸 书 2:6、陶罐、布篷、楼上小屋 王下 4:10）；
 * - 只描述体块，由调用方传入各自的「推盒子」函数（城内平地 / 城郊贴 DEM），零新增材质与 DrawCall：
 *   石料进 stone 桶（切石贴图），灰泥墙进 roof 桶（灰泥贴图），门窗木梁布篷进 accent 桶。
 * - 局部坐标：正门朝 +Z（调用方的 rotY 负责转向）。
 */

import * as THREE from 'three';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';

/** (宽, 高, 深, 局部偏移 x, 底面以上中心高度 y, 局部偏移 z, 颜色) */
export type DwellingBoxPush = (
  w: number,
  h: number,
  d: number,
  ox: number,
  oy: number,
  oz: number,
  col: THREE.Color,
) => void;

export interface DwellingKit {
  stone: DwellingBoxPush;
  plaster: DwellingBoxPush;
  accent: DwellingBoxPush;
}

export interface DwellingShape {
  w: number;
  h: number;
  d: number;
  /** 护基向地下深插多少米（城郊陡坡防悬空用；城内平地 0） */
  plinthSink?: number;
  /** 墙体色调基准（城郊玄武岩 / 泥砖等地区色），缺省为犹大石灰岩 */
  baseTone?: THREE.Color;
}

export interface DwellingPalette {
  plasters: THREE.Color[];
  roof: THREE.Color;
  stone: THREE.Color;
  stoneShade: THREE.Color;
  deep: THREE.Color;
  cedar: THREE.Color;
  acacia: THREE.Color;
  terra: THREE.Color;
  flax: THREE.Color;
  cloths: THREE.Color[];
}

let cachedPalette: DwellingPalette | null = null;

export function dwellingPalette(): DwellingPalette {
  if (cachedPalette) return cachedPalette;
  const limestone = new THREE.Color(readTokenColor('--arch-limestone'));
  const linen = new THREE.Color(readTokenColor('--arch-linen'));
  const mud = new THREE.Color(readTokenColor('--world-mudbrick'));
  const ochre = new THREE.Color(readTokenColor('--accent-ochre'));
  cachedPalette = {
    // 逐户灰泥色差：石灰白 / 暖奶油 / 沙黄 / 浅赭（AoE2 中东建筑组的暖色斑驳感）
    plasters: [
      linen.clone().lerp(limestone, 0.4),
      limestone.clone().lerp(mud, 0.22),
      limestone.clone().lerp(mud, 0.45),
      limestone.clone().lerp(ochre, 0.2),
    ],
    roof: limestone.clone().lerp(mud, 0.32),
    stone: new THREE.Color(readTokenColor('--arch-limestone-shade')),
    stoneShade: new THREE.Color(readTokenColor('--arch-limestone-shade')).lerp(mud, 0.35).multiplyScalar(0.86),
    deep: new THREE.Color(readTokenColor('--world-rock-deep')),
    cedar: new THREE.Color(readTokenColor('--arch-cedar')),
    acacia: new THREE.Color(readTokenColor('--arch-acacia')),
    terra: new THREE.Color(readTokenColor('--map-settlement-roof')),
    flax: new THREE.Color(readTokenColor('--arch-gold')).lerp(linen, 0.35),
    cloths: [
      new THREE.Color(readTokenColor('--arch-scarlet')),
      new THREE.Color(readTokenColor('--arch-blue')),
      ochre.clone(),
      linen.clone(),
    ],
  };
  return cachedPalette;
}

/** 确定性 0..1 伪随机（同一座房子每次加载外观一致） */
export function hash01(seed: number, salt: number): number {
  const v = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** 墙顶四围栏杆（申 22:8）：四条矮墙围出平顶 */
export function pushParapet(push: DwellingBoxPush, w: number, d: number, topY: number, col: THREE.Color, cx = 0, cz = 0): void {
  const t = 0.34;
  const ph = 0.62;
  const y = topY + ph * 0.5;
  push(w, ph, t, cx, y, cz + d * 0.5 - t * 0.5, col);
  push(w, ph, t, cx, y, cz - d * 0.5 + t * 0.5, col);
  push(t, ph, d - t * 2, cx + w * 0.5 - t * 0.5, y, cz, col);
  push(t, ph, d - t * 2, cx - w * 0.5 + t * 0.5, y, cz, col);
}

export function buildDwellingAoe(kit: DwellingKit, shape: DwellingShape, seed: number): void {
  const p = dwellingPalette();
  const { w, h, d } = shape;
  const sink = shape.plinthSink ?? 0;
  const r = (salt: number) => hash01(seed, salt);

  const plasterBase = p.plasters[Math.floor(r(1) * p.plasters.length) % p.plasters.length];
  const plaster = shape.baseTone ? plasterBase.clone().lerp(shape.baseTone, 0.55) : plasterBase.clone();
  const plasterLight = plaster.clone().lerp(new THREE.Color(1, 1, 1), 0.12);

  // 1. 切石护基（可向下深插）+ 灰泥主墙
  const plinthH = 1.0;
  kit.stone(w * 1.04, plinthH + sink, d * 1.04, 0, (plinthH - sink) * 0.5, 0, p.stoneShade);
  const h1 = Math.max(3.2, h * 0.64);
  const wallH = h1 - plinthH;
  kit.plaster(w, wallH, d, 0, plinthH + wallH * 0.5, 0, plaster);

  // 2. 平顶（略低于栏杆）+ 四围栏杆
  kit.plaster(w * 0.98, 0.16, d * 0.98, 0, h1 + 0.02, 0, p.roof);
  pushParapet(kit.plaster, w * 1.02, d * 1.02, h1, plasterLight);

  // 3. 墙头伸出的木梁头（正面 + 东侧），AoE2 中东民居最醒目的细节
  const beamY = h1 - 0.42;
  const nFront = Math.max(3, Math.round(w / 1.25));
  for (let i = 0; i < nFront; i++) {
    const bx = -w * 0.5 + (w / nFront) * (i + 0.5);
    kit.accent(0.24, 0.24, 0.62, bx, beamY, d * 0.5 + 0.28, p.cedar);
  }
  const nSide = Math.max(2, Math.round(d / 1.4));
  for (let i = 0; i < nSide; i++) {
    const bz = -d * 0.5 + (d / nSide) * (i + 0.5);
    kit.accent(0.62, 0.24, 0.24, w * 0.5 + 0.28, beamY, bz, p.cedar);
  }

  // 4. 正门：黑门洞 + 雪松门楣 + 门前石阶；门偏左或偏右
  const doorX = (r(2) < 0.5 ? -1 : 1) * w * 0.18;
  const doorH = Math.min(2.5, wallH * 0.78);
  kit.accent(1.3, doorH, 0.22, doorX, plinthH * 0.35 + doorH * 0.5, d * 0.5 + 0.08, p.deep);
  kit.accent(1.9, 0.34, 0.42, doorX, plinthH * 0.35 + doorH + 0.17, d * 0.5 + 0.16, p.cedar);
  kit.stone(1.8, 0.36, 0.9, doorX, 0.18, d * 0.5 + 0.5, p.stone);

  // 5. 小窗眼（正面 1–2 个 + 东侧 1 个），带浅色窗台
  const winY = plinthH + wallH * 0.72;
  const winXs = r(3) < 0.5 ? [-doorX] : [-doorX * 0.4 - w * 0.12, -doorX * 0.4 + w * 0.22];
  for (const wx of winXs) {
    kit.accent(0.56, 0.72, 0.16, wx, winY, d * 0.5 + 0.06, p.deep);
    kit.plaster(0.8, 0.14, 0.3, wx, winY - 0.42, d * 0.5 + 0.1, plasterLight);
  }
  kit.accent(0.16, 0.72, 0.56, w * 0.5 + 0.06, winY, -d * 0.14, p.deep);

  // 6. 西侧外挂石梯（约一半人家），三级踏步通到房顶
  if (r(4) < 0.55) {
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const sh = (h1 / steps) * (i + 1);
      const sz = d * 0.32 - i * (d * 0.24);
      kit.stone(0.95, sh, d * 0.24, -w * 0.5 - 0.48, sh * 0.5, sz, i % 2 === 0 ? p.stone : p.stoneShade);
    }
  }

  // 7. 屋顶生活：楼上小屋 / 布篷凉棚 / 晒麻秸，三选一；外加陶罐
  const life = r(5);
  if (life < 0.36) {
    // 楼上小屋（王下 4:10「在墙上盖一间小楼」）
    const uw = w * 0.46;
    const ud = d * 0.5;
    const uh = Math.max(2.2, h - h1);
    const ux = -w * 0.22;
    const uz = -d * 0.2;
    kit.plaster(uw, uh, ud, ux, h1 + uh * 0.5, uz, plaster.clone().multiplyScalar(0.96));
    kit.plaster(uw * 0.98, 0.14, ud * 0.98, ux, h1 + uh + 0.02, uz, p.roof);
    pushParapet(kit.plaster, uw * 1.02, ud * 1.02, h1 + uh, plasterLight, ux, uz);
    kit.accent(0.9, Math.min(1.9, uh * 0.7), 0.18, ux + uw * 0.2, h1 + Math.min(1.9, uh * 0.7) * 0.5, uz + ud * 0.5 + 0.06, p.deep);
  } else if (life < 0.7) {
    // 屋顶布篷凉棚：四根合欢木柱 + 彩织布
    const cloth = p.cloths[Math.floor(r(6) * p.cloths.length) % p.cloths.length];
    const aw = w * 0.42;
    const ad = d * 0.4;
    const ax = w * 0.18;
    const az = -d * 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        kit.accent(0.16, 1.8, 0.16, ax + (sx * aw) / 2, h1 + 0.9, az + (sz * ad) / 2, p.acacia);
      }
    }
    kit.accent(aw + 0.3, 0.14, ad + 0.3, ax, h1 + 1.85, az, cloth);
  } else {
    // 房顶晒麻秸（书 2:6）：两排低平草束
    kit.accent(w * 0.5, 0.26, d * 0.18, -w * 0.08, h1 + 0.2, -d * 0.2, p.flax);
    kit.accent(w * 0.44, 0.24, d * 0.18, -w * 0.06, h1 + 0.2, d * 0.08, p.flax.clone().multiplyScalar(0.9));
  }
  const jarCount = 1 + Math.floor(r(7) * 3);
  for (let j = 0; j < jarCount; j++) {
    kit.accent(0.46, 0.7, 0.46, w * 0.36 - j * 0.6, h1 + 0.35, d * 0.32, p.terra);
  }
}
