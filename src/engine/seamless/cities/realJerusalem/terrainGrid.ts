/**
 * 真实比例耶路撒冷的 DEM 高程网格：从地图 queryTerrainElevation 渐进采样（每帧一批），
 * 父级粗瓦片会被后来的精细瓦片覆盖；连续一整轮没有变化就休眠，相机挪远或缩放再唤醒。
 * 返回值是地图实际绘制的高度（已含地形夸张），减去 base 后即本地 y。
 */
import { toLonLat, type LocalFrame } from './geo';

export type ElevQuery = (lon: number, lat: number) => number | null;

const CELLS_PER_FRAME = 1800;

export class TerrainGrid {
  readonly n: number;
  readonly values: Float32Array;
  /** 本地 y 的零点（米，含夸张）；首次拿到中心高程后固定，之后不再变 */
  base: number | null = null;
  version = 0;
  private cursor = 0;
  private passChanged = false;
  private idle = false;
  private known = 0;
  private fallback = 0;

  constructor(
    readonly frame: LocalFrame,
    readonly half: number,
    readonly cell: number,
  ) {
    this.n = Math.floor((half * 2) / cell) + 1;
    this.values = new Float32Array(this.n * this.n).fill(Number.NaN);
  }

  wake(): void {
    this.idle = false;
  }

  get isIdle(): boolean {
    return this.idle;
  }

  /** 每帧调用；带耗时预算防止单帧长任务阻塞，返回是否有新数据 */
  step(query: ElevQuery, budgetMs = 14): boolean {
    if (this.idle) return false;
    if (this.base === null) {
      const c = query(this.frame.lon0, this.frame.lat0);
      if (c === null) return false;
      this.base = Math.round(c);
    }
    const startMs = performance.now();
    const total = this.n * this.n;
    let changed = false;
    for (let k = 0; k < CELLS_PER_FRAME; k++) {
      if (k > 0 && (k & 63) === 0 && performance.now() - startMs >= budgetMs) break;
      const idx = this.cursor;
      const i = idx % this.n;
      const j = Math.floor(idx / this.n);
      const x = -this.half + i * this.cell;
      const z = -this.half + j * this.cell;
      const ll = toLonLat(this.frame, x, z);
      const e = query(ll[0], ll[1]);
      if (e !== null) {
        const old = this.values[idx];
        if (Number.isNaN(old)) this.known++;
        if (Number.isNaN(old) || Math.abs(old - e) > 0.25) {
          this.values[idx] = e;
          changed = true;
        }
      }
      this.cursor = (idx + 1) % total;
      if (this.cursor === 0) {
        if (!this.passChanged && !changed && this.known === total) this.idle = true;
        this.passChanged = false;
        if (this.idle) break;
      }
    }
    if (changed) {
      this.passChanged = true;
      this.version++;
      this.fallback = this.base ?? 0;
    }
    return changed;
  }

  /** 本地 y（米）；未知格子回落到中心高度 */
  heightAt(x: number, z: number): number {
    const base = this.base ?? 0;
    const fx = (x + this.half) / this.cell;
    const fz = (z + this.half) / this.cell;
    const i0 = Math.max(0, Math.min(this.n - 2, Math.floor(fx)));
    const j0 = Math.max(0, Math.min(this.n - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - i0));
    const tz = Math.max(0, Math.min(1, fz - j0));
    const v = (i: number, j: number) => {
      const val = this.values[j * this.n + i];
      return Number.isNaN(val) ? this.fallback : val;
    };
    const h =
      (v(i0, j0) * (1 - tx) + v(i0 + 1, j0) * tx) * (1 - tz) +
      (v(i0, j0 + 1) * (1 - tx) + v(i0 + 1, j0 + 1) * tx) * tz;
    return h - base;
  }

  /** 矩形四角与中心取平均 / 最低 / 最高，用于房屋、塔楼落地 */
  footprint(x: number, z: number, r: number): { avg: number; min: number; max: number } {
    const s = [
      this.heightAt(x, z),
      this.heightAt(x - r, z - r),
      this.heightAt(x + r, z - r),
      this.heightAt(x + r, z + r),
      this.heightAt(x - r, z + r),
    ];
    let min = Infinity, max = -Infinity, sum = 0;
    for (const v of s) {
      sum += v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { avg: sum / s.length, min, max };
  }
}
