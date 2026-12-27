/**
 * HiDPI Canvas 圣经章序徽章与轻薄高空云雾贴图绘制器（地名已改 MapLibre 矢量文字，见 labelScale.ts）
 */

import { readTokenColor } from './typesAndTargets';

export type ChapterBadgeState = 'unread' | 'read' | 'active';

/**
 * 渲染全卷路线图上的圣经章序徽章（御用靛蓝金正圆章，与羊皮纸地标胶囊彻底区隔）
 * - 未读/已读：正圆（三位数字略加宽）纯章号徽章，简洁不遮挡地图
 * - 当前激活：深靛蓝金环书卷双层徽标（含 SF 手感书卷线稿）
 */
export function createChapterBadgeImageData(
  bookShortName: string,
  chapter: number | string,
  state: ChapterBadgeState,
  isApprox: boolean,
): { width: number; height: number; data: Uint8Array } {
  const dpr = 2;
  const short = bookShortName.trim();
  const label =
    state === 'active'
      ? short
        ? `${short} · 第${chapter}章`
        : `第${chapter}章`
      : `${chapter}`;

  const hCss = state === 'active' ? 25 : 21;
  const padX = state === 'active' ? 8 : 5.5;
  const iconSpace = state === 'active' ? 12 : 0;
  const fontSize = state === 'active' ? 10.5 : String(chapter).length >= 3 ? 9.5 : 10;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { width: 2, height: 2, data: new Uint8Array(16) };
  }

  const fontStack = readTokenColor('--font-sans-body') || 'sans-serif';
  ctx.font = `700 ${fontSize}px ${fontStack}`;
  const textW = Math.ceil(ctx.measureText(label).width);
  const wCss = state === 'active' ? Math.max(hCss, textW + padX * 2 + iconSpace) : Math.max(hCss, textW + padX * 2);

  canvas.width = wCss * dpr;
  canvas.height = hCss * dpr;
  ctx.scale(dpr, dpr);

  const casingColor = readTokenColor('--chapter-route-casing');
  const unreadBg = readTokenColor('--chapter-badge-unread-bg');
  const unreadBorder = readTokenColor('--chapter-badge-unread-border');
  const unreadText = readTokenColor('--chapter-badge-unread-text');
  const readBg = readTokenColor('--chapter-badge-read-bg');
  const readBorder = readTokenColor('--chapter-badge-read-border');
  const readText = readTokenColor('--chapter-badge-read-text');
  const activeBg = readTokenColor('--chapter-badge-active-bg');
  const activeRing = readTokenColor('--chapter-badge-active-ring');
  const activeText = readTokenColor('--chapter-badge-active-text');

  const drawRoundedShape = (inset: number) => {
    const r = (hCss - inset * 2) * 0.5;
    ctx.beginPath();
    if (Math.abs(wCss - hCss) < 0.5) {
      ctx.arc(wCss * 0.5, hCss * 0.5, r, 0, Math.PI * 2);
    } else {
      const rr = hCss * 0.5;
      ctx.moveTo(rr, inset);
      ctx.lineTo(wCss - rr, inset);
      ctx.arcTo(wCss - inset, inset, wCss - inset, rr, r);
      ctx.arcTo(wCss - inset, hCss - inset, wCss - rr, hCss - inset, r);
      ctx.lineTo(rr, hCss - inset);
      ctx.arcTo(inset, hCss - inset, inset, rr, r);
      ctx.arcTo(inset, inset, rr, inset, r);
      ctx.closePath();
    }
  };

  if (state === 'active') {
    drawRoundedShape(0.8);
    ctx.fillStyle = activeBg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = casingColor;
    ctx.stroke();

    drawRoundedShape(2.2);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = activeRing;
    ctx.stroke();

    const bx = padX + 0.5;
    const by = hCss * 0.5 - 3.8;
    ctx.strokeStyle = activeRing;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by + 0.8);
    ctx.lineTo(bx + 3.75, by + 1.8);
    ctx.lineTo(bx + 7.5, by + 0.8);
    ctx.lineTo(bx + 7.5, by + 7);
    ctx.lineTo(bx + 3.75, by + 7.8);
    ctx.lineTo(bx, by + 7);
    ctx.closePath();
    ctx.moveTo(bx + 3.75, by + 1.8);
    ctx.lineTo(bx + 3.75, by + 7.8);
    ctx.stroke();
  } else if (state === 'read') {
    drawRoundedShape(1);
    ctx.fillStyle = readBg;
    ctx.fill();
    ctx.lineWidth = 1.4;
    if (isApprox) ctx.setLineDash([3, 2]);
    ctx.strokeStyle = readBorder;
    ctx.stroke();
  } else {
    drawRoundedShape(1);
    ctx.fillStyle = unreadBg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    if (isApprox) ctx.setLineDash([3, 2]);
    ctx.strokeStyle = unreadBorder;
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.font = `700 ${fontSize}px ${fontStack}`;
  ctx.fillStyle = state === 'active' ? activeText : state === 'read' ? readText : unreadText;
  ctx.textBaseline = 'middle';
  if (state === 'active') {
    ctx.textAlign = 'left';
    ctx.fillText(label, padX + iconSpace + 1, hCss * 0.5 + 0.5);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(label, wCss * 0.5, hCss * 0.5 + 0.5);
  }

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: new Uint8Array(img.data.buffer),
  };
}

/**
 * 2x Retina 极轻薄高空云雾贴图（多层柔焦椭圆叠加，飘过山巅不遮挡地形与文字）
 */
export function createSoftCloudImageData(): { width: number; height: number; data: Uint8Array } {
  const dpr = 2;
  const w = 160;
  const h = 84;
  const canvas = document.createElement('canvas');
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: 2, height: 2, data: new Uint8Array(16) };
  ctx.scale(dpr, dpr);

  const cloudCol = readTokenColor('--bg-sheet');
  const clearCol = readTokenColor('--world-tuft-mask-clear');
  const blobs = [
    [52, 44, 44, 22],
    [88, 36, 52, 24],
    [116, 48, 38, 19],
    [74, 52, 42, 18],
  ];
  for (const [cx, cy, rx, ry] of blobs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    g.addColorStop(0, cloudCol);
    g.addColorStop(0.55, cloudCol);
    g.addColorStop(1, clearCol);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: new Uint8Array(img.data.buffer) };
}
