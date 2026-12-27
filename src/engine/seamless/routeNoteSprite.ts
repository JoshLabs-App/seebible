/**
 * 全卷章序路线上的「示意」小注贴图（如创 1–7「地点不可考」），与章号徽章同一套色。
 */

import { readTokenColor } from './typesAndTargets';

export function createRouteNoteImageData(text: string): {
  width: number;
  height: number;
  data: Uint8Array;
} {
  const dpr = 2;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: 2, height: 2, data: new Uint8Array(16) };

  const fontStack = readTokenColor('--font-sans-body') || 'sans-serif';
  const font = `600 10.5px ${fontStack}`;
  ctx.font = font;
  const hCss = 20;
  const padX = 8;
  const wCss = Math.ceil(ctx.measureText(text).width) + padX * 2;

  canvas.width = wCss * dpr;
  canvas.height = hCss * dpr;
  ctx.scale(dpr, dpr);

  const r = hCss * 0.5 - 1;
  ctx.beginPath();
  ctx.moveTo(hCss * 0.5, 1);
  ctx.lineTo(wCss - hCss * 0.5, 1);
  ctx.arcTo(wCss - 1, 1, wCss - 1, hCss * 0.5, r);
  ctx.arcTo(wCss - 1, hCss - 1, wCss - hCss * 0.5, hCss - 1, r);
  ctx.lineTo(hCss * 0.5, hCss - 1);
  ctx.arcTo(1, hCss - 1, 1, hCss * 0.5, r);
  ctx.arcTo(1, 1, hCss * 0.5, 1, r);
  ctx.closePath();
  ctx.fillStyle = readTokenColor('--chapter-badge-unread-bg');
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 2]);
  ctx.strokeStyle = readTokenColor('--chapter-badge-unread-border');
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = font;
  ctx.fillStyle = readTokenColor('--chapter-badge-unread-text');
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, wCss * 0.5, hCss * 0.5 + 0.5);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: new Uint8Array(img.data.buffer) };
}
