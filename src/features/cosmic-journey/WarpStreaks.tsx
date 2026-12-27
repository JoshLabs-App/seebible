/**
 * 飞行星线（T9，按需下载，不进主场景包）：加速与巡航时从画面中心向外放射的细星线，
 * 强度跟着导演的时间速率走；原速飞行时一根不画。一块 2D 画布、数量有上限，自己量每帧耗时，
 * 吃力就减半、再减半、直到关掉，不拖累 3D 画面。网址带 warp=0 关闭；减少动态效果时不挂载。
 */

import { useEffect, useRef } from 'preact/hooks';

interface WarpStreaksProps {
  /** 当前强度 0 到 1（导演给） */
  getAmount: () => number;
}

/** 星线数量：桌面、手机的上限，之后按帧耗时逐级降 */
const COUNT_DESKTOP = 150;
const COUNT_MOBILE = 90;
/** 每帧画线 + 帧间隔的平滑值超过这些（毫秒）就降一级 */
const DRAW_BUDGET_MS = 3.5;
const FRAME_BUDGET_MS = 34;

interface Streak {
  ang: number;
  rho: number;
  z: number;
  speed: number;
  hue: number;
}

function makeStreaks(n: number): Streak[] {
  const out: Streak[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ ang: Math.random() * Math.PI * 2, rho: 0.04 + Math.random() * 0.96, z: 0.06 + Math.random() * 0.94, speed: 0.7 + Math.random() * 0.6, hue: Math.random() });
  }
  return out;
}

export function warpEnabled(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('warp') !== '0';
  } catch {
    return true;
  }
}

export default function WarpStreaks({ getAmount }: WarpStreaksProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !warpEnabled()) return undefined;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const fit = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      // 颜色取界面令牌（.cosmic-journey 上的 color），不在代码里写死；改画布尺寸会清掉画笔状态，所以每次都设
      ctx.strokeStyle = getComputedStyle(canvas).color;
    };
    fit();
    window.addEventListener('resize', fit);
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    let level = 0;
    const caps = [mobile ? COUNT_MOBILE : COUNT_DESKTOP, mobile ? 45 : 75, mobile ? 20 : 36, 0];
    let streaks = makeStreaks(caps[0]);
    let last = performance.now();
    let drawAvg = 0;
    let frameAvg = 16;
    let slow = 0;
    let dirty = false;
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      const amount = getAmount();
      if (amount < 0.02) {
        if (dirty) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          dirty = false;
        }
        slow = 0;
        return;
      }
      frameAvg += (dt * 1000 - frameAvg) * 0.08;
      const t0 = performance.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      dirty = true;
      const cx = w / 2;
      const cy = h * 0.46;
      const reach = Math.hypot(w, h) * 0.5;
      ctx.lineCap = 'round';
      const k = amount * amount * (3 - 2 * amount);
      for (const s of streaks) {
        // 越近（z 越小）飞得越快；强度越大星线越长
        const dz = dt * (0.12 + 1.5 * k) * s.speed * (0.4 + s.z);
        const zTail = Math.min(1.4, s.z + dz * (1.5 + 6 * k));
        s.z -= dz;
        const r1 = (s.rho / Math.max(0.02, s.z)) * reach * 0.16;
        if (s.z <= 0.03 || r1 > reach * 1.15) {
          s.z = 0.7 + Math.random() * 0.3;
          s.ang = Math.random() * Math.PI * 2;
          s.rho = 0.04 + Math.random() * 0.96;
          continue;
        }
        const r0 = (s.rho / zTail) * reach * 0.16;
        const a = Math.min(1, (1 - s.z) * 2.2) * Math.min(1, k * 1.5) * 0.6;
        const c = Math.cos(s.ang);
        const sn = Math.sin(s.ang);
        ctx.globalAlpha = s.hue < 0.18 ? a * 0.6 : a;
        ctx.lineWidth = 0.6 + (1 - s.z) * 1.0;
        ctx.beginPath();
        ctx.moveTo(cx + c * r0, cy + sn * r0);
        ctx.lineTo(cx + c * r1, cy + sn * r1);
        ctx.stroke();
      }
      drawAvg += (performance.now() - t0 - drawAvg) * 0.1;
      // 帧耗时保护：连续吃力就降一级（数量减半），降到 0 就不画了
      if (drawAvg > DRAW_BUDGET_MS || frameAvg > FRAME_BUDGET_MS) slow += 1;
      else slow = Math.max(0, slow - 1);
      if (slow > 40 && level < caps.length - 1) {
        level += 1;
        streaks = makeStreaks(caps[level]);
        slow = 0;
        drawAvg = 0;
        frameAvg = 16;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
    };
  }, []);
  return <canvas ref={ref} className="cosmic-journey-warp" aria-hidden="true" />;
}
