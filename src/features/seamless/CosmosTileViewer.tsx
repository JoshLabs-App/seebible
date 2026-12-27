/**
 * 分块看图器（事项 243 · T5b）：像看地图一样双指放大、拖动、双击放大一档；只对带 tiles 的天文馆照片启用。
 * 点开大图才下载（MuseumPhotoViewer 里动态引入），不进博物馆嵌入预载；不引第三方库。
 * 做法：一张画布。底层是屏幕图（先秒开），放大到屏幕图不够清楚时，按当前缩放选一层，只取看得到的块，
 * 块到了逐块盖上去；离开视野的块不再排队，在飞的请求有上限（手机 6、桌面 8）。署名在舞台外面，不被手势吃掉。
 * 块地址 = info.json 同目录 + tilePath（{level}/{col}_{row}.webp）。省流量（saveData）开着不自动取块，点按钮才取。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import '../../styles/seamless/cosmos-tile-viewer.css';

export interface TileViewerProps {
  /** tiles/info.json 地址 */
  infoUrl: string;
  /** 屏幕图地址与尺寸 */
  screenUrl: string;
  screenSize: [number, number];
  alt: string;
  labels: { reset: string; loadDetail: string; hint: string };
}

interface TileInfo {
  width: number;
  height: number;
  tileSize: number;
  tilePath: string;
  levelSizes: { level: number; width: number; height: number; cols: number; rows: number }[];
}

interface Tile {
  key: string;
  level: number;
  col: number;
  row: number;
  url: string;
  bmp?: ImageBitmap | HTMLImageElement;
  ctl?: AbortController;
  failedAt?: number;
  used: number;
}

type Conn = { saveData?: boolean };

export function CosmosTileViewer({ infoUrl, screenUrl, screenSize, alt, labels }: TileViewerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState(true);
  const [needSave, setNeedSave] = useState(false);
  const apiRef = useRef<{ reset: () => void; enable: () => void } | null>(null);

  useEffect(() => {
    const stage = stageRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const maxFlight = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 820 ? 6 : 8;
    const saveData = !!(navigator as Navigator & { connection?: Conn }).connection?.saveData;
    let allowFetch = !saveData;
    const cacheCap = maxFlight === 6 ? 60 : 140;
    let info: TileInfo | null = null;
    let screenImg: HTMLImageElement | null = null;
    const tiles = new Map<string, Tile>();
    let inflight = 0;
    let stats = { n: 0, bytes: 0 };
    let cw = 0;
    let ch = 0;
    // 视图：世界坐标 = 原图最高层像素；s = 每个世界像素对应的页面像素；tx,ty 是世界原点在舞台里的位置
    let s = 1;
    let tx = 0;
    let ty = 0;
    let fit = 1;
    let atFit = true;
    let raf = 0;
    let timer = 0;
    let anim = 0;
    let dead = false;
    const IW = () => info?.width ?? 0;
    const IH = () => info?.height ?? 0;

    const clamp = () => {
      const iw = IW() * s;
      const ih = IH() * s;
      tx = iw <= cw ? (cw - iw) / 2 : Math.min(0, Math.max(cw - iw, tx));
      ty = ih <= ch ? (ch - ih) / 2 : Math.min(0, Math.max(ch - ih, ty));
    };
    const maxScale = () => Math.max(fit * 4, 2 / dpr);
    const setView = (ns: number, nx: number, ny: number) => {
      s = Math.min(maxScale(), Math.max(fit, ns));
      tx = nx;
      ty = ny;
      clamp();
      atFit = s <= fit * 1.02;
      draw();
      schedule();
    };
    /** 以舞台点 (px,py) 为不动点缩放 */
    const zoomAt = (ns: number, px: number, py: number) => {
      const k = Math.min(maxScale(), Math.max(fit, ns)) / s;
      setView(s * k, px - (px - tx) * k, py - (py - ty) * k);
    };
    const resetView = () => {
      cancelAnimationFrame(anim);
      setView(fit, 0, 0);
    };
    const animateTo = (ns: number, px: number, py: number) => {
      cancelAnimationFrame(anim);
      if (reduced) return zoomAt(ns, px, py);
      const s0 = s;
      const target = Math.min(maxScale(), Math.max(fit, ns));
      const t0 = performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / 220);
        const e = 1 - (1 - p) * (1 - p);
        zoomAt(s0 + (target - s0) * e, px, py);
        if (p < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };

    const layout = () => {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height || !info) return;
      const keepFit = atFit;
      const cxw = (cw / 2 - tx) / s;
      const cyw = (ch / 2 - ty) / s;
      cw = r.width;
      ch = r.height;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      fit = Math.min(cw / IW(), ch / IH());
      if (keepFit || s < fit) {
        s = fit;
        tx = 0;
        ty = 0;
      } else {
        tx = cw / 2 - cxw * s;
        ty = ch / 2 - cyw * s;
      }
      clamp();
      draw();
      schedule();
    };

    // 当前缩放下要用的块层：最低的、宽度够当前显示像素的一层；屏幕图够清楚就不取块
    const targetLevel = (): number => {
      if (!info || !info.levelSizes.length) return -1;
      const need = IW() * s * dpr;
      const lv = info.levelSizes;
      if (need <= screenSize[0] * 1.05) return -1;
      for (const l of lv) if (l.width >= need * 0.9 && l.width > screenSize[0]) return l.level;
      return lv[lv.length - 1].level;
    };
    const visibleTiles = (level: number): Tile[] => {
      if (!info || level < 0) return [];
      const L = info.levelSizes[level];
      const k = IW() / L.width; // 该层像素 -> 世界像素
      const ts = info.tileSize * k * s;
      const c0 = Math.max(0, Math.floor(-tx / ts));
      const c1 = Math.min(L.cols - 1, Math.floor((cw - tx) / ts));
      const r0 = Math.max(0, Math.floor(-ty / ts));
      const r1 = Math.min(L.rows - 1, Math.floor((ch - ty) / ts));
      const out: Tile[] = [];
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const key = `${level}/${c}_${r}`;
          let t = tiles.get(key);
          if (!t) {
            t = { key, level, col: c, row: r, used: 0, url: base + info.tilePath.replace('{level}', String(level)).replace('{col}', String(c)).replace('{row}', String(r)) };
            tiles.set(key, t);
          }
          out.push(t);
        }
      }
      return out;
    };
    const base = infoUrl.slice(0, infoUrl.lastIndexOf('/') + 1);

    function draw() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (dead || !info || !cw) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);
        ctx.imageSmoothingQuality = 'high';
        if (screenImg) ctx.drawImage(screenImg, tx, ty, IW() * s, IH() * s);
        const tl = targetLevel();
        if (tl >= 0) {
          const now = performance.now();
          for (let lv = Math.max(0, tl - 2); lv <= Math.min(info.levelSizes.length - 1, tl + 1); lv++) {
            if (info.levelSizes[lv].width <= screenSize[0]) continue;
            const k = IW() / info.levelSizes[lv].width;
            for (const t of visibleTiles(lv)) {
              if (!t.bmp) continue;
              t.used = now;
              const x = tx + t.col * info.tileSize * k * s;
              const y = ty + t.row * info.tileSize * k * s;
              ctx.drawImage(t.bmp, x, y, t.bmp.width * k * s, t.bmp.height * k * s);
            }
          }
        }
      });
    }

    function schedule() {
      if (dead) return;
      setZoomed(!atFit);
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        pump();
      }, 90);
    }

    function pump() {
      if (dead || !info) return;
      const tl = targetLevel();
      const want = tl >= 0 ? visibleTiles(tl) : [];
      setNeedSave(!allowFetch && want.some((t) => !t.bmp));
      const wantKeys = new Set(want.map((t) => t.key));
      // 离开视野的块：没开始的不再排队，在飞的取消
      for (const t of tiles.values()) {
        if (t.ctl && !wantKeys.has(t.key) && !t.bmp) t.ctl.abort();
      }
      if (allowFetch) {
        const cx = (cw / 2 - tx) / s;
        const cy = (ch / 2 - ty) / s;
        const k = IW() / info.levelSizes[Math.max(0, tl)].width;
        const todo = want
          .filter((t) => !t.bmp && !t.ctl && !(t.failedAt && performance.now() - t.failedAt < 5000))
          .sort((a, b) => dist(a) - dist(b));
        function dist(t: Tile) {
          const sz = info!.tileSize * k;
          return Math.hypot((t.col + 0.5) * sz - cx, (t.row + 0.5) * sz - cy);
        }
        for (const t of todo) {
          if (inflight >= maxFlight) break;
          load(t);
        }
      }
      evict(wantKeys);
    }

    function load(t: Tile) {
      const ctl = new AbortController();
      t.ctl = ctl;
      inflight++;
      fetch(t.url, { signal: ctl.signal })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.blob();
        })
        .then(async (b) => {
          stats = { n: stats.n + 1, bytes: stats.bytes + b.size };
          stage.dataset.tiles = String(stats.n);
          stage.dataset.tileBytes = String(stats.bytes);
          t.bmp = await createImageBitmap(b);
        })
        .catch(() => {
          if (!ctl.signal.aborted) t.failedAt = performance.now();
        })
        .finally(() => {
          t.ctl = undefined;
          inflight--;
          if (dead) return t.bmp && 'close' in t.bmp && t.bmp.close();
          draw();
          pump();
        });
    }

    function evict(keep: Set<string>) {
      const loaded = [...tiles.values()].filter((t) => t.bmp);
      if (loaded.length <= cacheCap) return;
      loaded.sort((a, b) => a.used - b.used);
      for (const t of loaded.slice(0, loaded.length - cacheCap)) {
        if (keep.has(t.key)) continue;
        if (t.bmp && 'close' in t.bmp) t.bmp.close();
        tiles.delete(t.key);
      }
    }

    // ---- 手势：单指拖动、双指缩放、双击放大一档、滚轮 ----
    const ptrs = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let downAt = 0;
    let lastTap = { t: 0, x: 0, y: 0 };
    let vx = 0;
    let vy = 0;
    let lastMove = 0;
    let inertia = 0;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      stage.setPointerCapture?.(e.pointerId);
      cancelAnimationFrame(inertia);
      cancelAnimationFrame(anim);
      ptrs.set(e.pointerId, local(e));
      if (ptrs.size === 1) {
        moved = 0;
        downAt = performance.now();
        vx = vy = 0;
      } else moved = 99;
      setHint(false);
    };
    const onMove = (e: PointerEvent) => {
      const prev = ptrs.get(e.pointerId);
      if (!prev) return;
      const cur = local(e);
      if (ptrs.size === 1) {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        moved += Math.abs(dx) + Math.abs(dy);
        const now = performance.now();
        const dt = Math.max(1, now - lastMove);
        vx = vx * 0.6 + (dx / dt) * 16 * 0.4;
        vy = vy * 0.6 + (dy / dt) * 16 * 0.4;
        lastMove = now;
        ptrs.set(e.pointerId, cur);
        if (moved > 6) setView(s, tx + dx, ty + dy);
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.keys()];
        const pa = ptrs.get(a)!;
        const pb = ptrs.get(b)!;
        const d0 = Math.hypot(pa.x - pb.x, pa.y - pb.y) || 1;
        const m0 = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
        ptrs.set(e.pointerId, cur);
        const qa = ptrs.get(a)!;
        const qb = ptrs.get(b)!;
        const d1 = Math.hypot(qa.x - qb.x, qa.y - qb.y) || 1;
        const m1 = { x: (qa.x + qb.x) / 2, y: (qa.y + qb.y) / 2 };
        const ns = Math.min(maxScale(), Math.max(fit, s * (d1 / d0)));
        const k = ns / s;
        setView(ns, m1.x - (m0.x - tx) * k, m1.y - (m0.y - ty) * k);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!ptrs.has(e.pointerId)) return;
      const wasOne = ptrs.size === 1;
      const p = ptrs.get(e.pointerId)!;
      ptrs.delete(e.pointerId);
      if (!wasOne) return;
      const now = performance.now();
      if (moved <= 8 && now - downAt < 350) {
        if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 32) {
          lastTap.t = 0;
          if (s >= maxScale() * 0.97) animateTo(fit, p.x, p.y);
          else animateTo(s * 2.5, p.x, p.y);
        } else lastTap = { t: now, x: p.x, y: p.y };
        return;
      }
      if (reduced || now - lastMove > 80) return;
      const glide = () => {
        vx *= 0.92;
        vy *= 0.92;
        if (Math.abs(vx) < 0.15 && Math.abs(vy) < 0.15) return;
        setView(s, tx + vx, ty + vy);
        inertia = requestAnimationFrame(glide);
      };
      inertia = requestAnimationFrame(glide);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(anim);
      const p = local(e);
      zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y);
      setHint(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const step = 80;
      const k = e.key;
      if (k === '+' || k === '=') zoomAt(s * 1.5, cw / 2, ch / 2);
      else if (k === '-' || k === '_') zoomAt(s / 1.5, cw / 2, ch / 2);
      else if (k === '0') resetView();
      else if (k === 'ArrowLeft') setView(s, tx + step, ty);
      else if (k === 'ArrowRight') setView(s, tx - step, ty);
      else if (k === 'ArrowUp') setView(s, tx, ty + step);
      else if (k === 'ArrowDown') setView(s, tx, ty - step);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(layout);
    ro.observe(stage);

    apiRef.current = {
      reset: resetView,
      enable: () => {
        allowFetch = true;
        setNeedSave(false);
        pump();
      },
    };

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      screenImg = img;
      setReady(true);
      draw();
    };
    img.src = screenUrl;
    fetch(infoUrl)
      .then((r) => r.json() as Promise<TileInfo>)
      .then((j) => {
        if (dead) return;
        info = j;
        layout();
      })
      .catch(() => {
        // 取不到块目录：保持只看屏幕图（按世界坐标用屏幕图尺寸）
        if (dead) return;
        info = { width: screenSize[0], height: screenSize[1], tileSize: 512, tilePath: '', levelSizes: [] };
        layout();
      });

    return () => {
      dead = true;
      ro.disconnect();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(anim);
      cancelAnimationFrame(inertia);
      clearTimeout(timer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('keydown', onKey);
      for (const t of tiles.values()) {
        t.ctl?.abort();
        if (t.bmp && 'close' in t.bmp) t.bmp.close();
      }
      tiles.clear();
    };
  }, [infoUrl, screenUrl, screenSize[0], screenSize[1]]);

  return (
    <div ref={stageRef} className="cosmos-tv-stage" tabIndex={0} role="img" aria-label={alt}>
      {!ready && <img className="cosmos-tv-ph" src={screenUrl} alt="" width={screenSize[0]} height={screenSize[1]} />}
      <canvas ref={canvasRef} className="cosmos-tv-canvas" />
      {hint && ready && <span className="cosmos-tv-hint">{labels.hint}</span>}
      {needSave && (
        <button type="button" className="cosmos-tv-btn is-detail" onClick={() => apiRef.current?.enable()}>
          {labels.loadDetail}
        </button>
      )}
      {zoomed && (
        <button type="button" className="cosmos-tv-btn is-reset" onClick={() => apiRef.current?.reset()}>
          {labels.reset}
        </button>
      )}
    </div>
  );
}
