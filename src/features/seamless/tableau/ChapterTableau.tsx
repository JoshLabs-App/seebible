/**
 * 章节场景大画面（过红海等）：地图飞到经文地点后，从地图上那一点推进成一幅分层大画面，随经节换景。
 *
 * - 卡带：public/data/tableaux/<卷>-<章>.json（scripts/tableau/ 生成），图层是本站自绘/自拼的立牌素材。
 * - 与地图无缝衔接（D-492）：卡带的 anchor 把画面里的渡口对准地图上的经纬度。打开时地图以那一点推近，
 *   画面同时从那一点放大淡入；「回到地图」时画面缩回那一点淡出，地图同时拉远。
 * - 横竖屏自适应：天空、海、岸铺到宽高比 maxAspect，电脑和 iPad 横屏也不留黑边；镜头推近随宽高比打折。
 * - 省电：没有常驻动画循环；只在换段与进出时用 CSS 过渡，之后静止。完全打开后地图停画（occluded）。
 * - 沉浸：打开时地图专用控件淡出；段名框放在播放坞正上方，不压顶部栏、经文字幕和播放坞。
 * - 关掉后顶部留一颗胶囊可以再打开；换章时重置。
 */
import type { RefObject } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../../styles/special-tokens.css';
import '../../../styles/seamless/chapter-tableau.css';
import type { SeamlessAtlasEngine } from '../../../engine/SeamlessAtlasEngine';
import { fetchPackJson, resolveAssetUrl } from '../../../utils/assetUrl';
import { triggerHaptic } from '../../../utils/nativeBridge';
import { findTableauBeat, placeLayer, pointOnLayer, type TableauDoc, type TableauLayer } from './tableauLayout';

/** 地图飞到地点大约要这么久，之后再推进画面 */
const AUTO_OPEN_DELAY_MS = 3400;
const PRELOAD_TIMEOUT_MS = 9000;
/** 推进 / 拉回的时长（与 chapter-tableau.css 的 .ct-dive 过渡一致） */
const DIVE_MS = 1600;
const LEAVE_MS = 1300;
/** 画面从地图上的一点放大：起始缩放；地图同时推近的级数（2 级 ≈ 放大 4 倍） */
const DIVE_FROM_SCALE = 0.16;
const MAP_DIVE_ZOOM = 2;

type Phase = 'hidden' | 'diving' | 'open' | 'leaving';

interface ChapterTableauProps {
  /** 本章大画面卡带地址；没有大画面或不在读经页时为 null */
  url: string | null;
  verse: number | null;
  /** 经文全屏、选章面板等盖住时先藏起来 */
  suppressed: boolean;
  /** 完全打开（盖满地图）时为 true，地图据此停画 */
  onVisibleChange: (visible: boolean) => void;
  engineRef?: RefObject<SeamlessAtlasEngine | null>;
}

function preload(doc: TableauDoc): Promise<void> {
  const srcs = doc.layers.flatMap((l) => (l.src ? [resolveAssetUrl(l.src)] : []));
  const all = Promise.all(
    srcs.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = src;
        }),
    ),
  ).then(() => undefined);
  return Promise.race([all, new Promise<void>((r) => setTimeout(r, PRELOAD_TIMEOUT_MS))]);
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function ChapterTableau({ url, verse, suppressed, onVisibleChange, engineRef }: ChapterTableauProps) {
  const [doc, setDoc] = useState<TableauDoc | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const [noteOpen, setNoteOpen] = useState(true);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [phase, setPhase] = useState<Phase>('hidden');
  /** 推进 / 拉回时整幅画面的变换；null = 正常摆放 */
  const [dive, setDive] = useState<{ transform: string; origin: string; snap: boolean } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef(0);
  /** 推进 / 拉回的缩放原点：放开到正常摆放的过渡途中也要保持，否则会跳 */
  const originRef = useRef('50% 30%');
  const userCloseRef = useRef(false);

  // 换章：重新载入卡带，等地图飞到后自动打开
  useEffect(() => {
    setOpen(false);
    setClosed(false);
    setReady(false);
    setNoteOpen(true);
    setPhase('hidden');
    setDive(null);
    if (!url) {
      setDoc(null);
      return;
    }
    let cancelled = false;
    void fetchPackJson<TableauDoc>(url)
      .then(async (d) => {
        if (cancelled) return;
        setDoc(d);
        await preload(d);
        if (!cancelled) setReady(true);
      })
      .catch(() => undefined);
    const timer = window.setTimeout(() => {
      if (!cancelled) setOpen(true);
    }, AUTO_OPEN_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [url]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [doc]);

  const beatIdx = doc ? findTableauBeat(doc, verse) : 0;

  /** 画面里的渡口（anchor）与地图上同一经纬度在屏幕上的位置，算出「缩在地图那一点上」的变换 */
  const diveFrom = (snap: boolean): { transform: string; origin: string; snap: boolean } | null => {
    const el = stageRef.current;
    if (!doc || !el || size.h <= 0) return null;
    const anchor = doc.anchor;
    const layer = anchor ? doc.layers.find((l) => l.id === anchor.layer) : undefined;
    const beat = doc.beats[beatIdx];
    const a = anchor && layer ? pointOnLayer(layer, beat, anchor.at, size.w, size.h) : { x: size.w / 2, y: size.h * 0.3 };
    const r = el.getBoundingClientRect();
    const p = anchor ? engineRef?.current?.projectLatLonToClient(anchor.lat, anchor.lon) : null;
    const onScreen = p && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
    const m = onScreen ? { x: p.x - r.left, y: p.y - r.top } : { x: size.w / 2, y: size.h * 0.42 };
    originRef.current = `${a.x.toFixed(1)}px ${a.y.toFixed(1)}px`;
    return {
      transform: `translate(${(m.x - a.x).toFixed(1)}px, ${(m.y - a.y).toFixed(1)}px) scale(${DIVE_FROM_SCALE})`,
      origin: originRef.current,
      snap,
    };
  };

  const zoomMap = (dz: number, ms: number) => {
    const anchor = doc?.anchor;
    if (anchor && !reducedMotion()) engineRef?.current?.zoomAroundLatLon(anchor.lat, anchor.lon, dz, ms);
  };

  const want = Boolean(url && doc && ready && open && !suppressed && size.h > 0);
  useEffect(() => {
    window.clearTimeout(timerRef.current);
    if (want && (phase === 'hidden' || phase === 'leaving')) {
      const from = reducedMotion() ? null : diveFrom(true);
      setDive(from);
      setPhase('diving');
      zoomMap(MAP_DIVE_ZOOM, DIVE_MS);
      // 先以「缩在地图那一点」的样子画一帧，下一帧再放开，CSS 过渡负责推进
      requestAnimationFrame(() => requestAnimationFrame(() => setDive(null)));
      timerRef.current = window.setTimeout(() => setPhase('open'), DIVE_MS);
    } else if (!want && (phase === 'open' || phase === 'diving')) {
      if (userCloseRef.current && !reducedMotion()) {
        userCloseRef.current = false;
        setDive(diveFrom(false));
        setPhase('leaving');
        zoomMap(-MAP_DIVE_ZOOM, LEAVE_MS);
        timerRef.current = window.setTimeout(() => {
          setPhase('hidden');
          setDive(null);
        }, LEAVE_MS);
      } else {
        userCloseRef.current = false;
        setPhase('hidden');
        setDive(null);
      }
    }
    // diveFrom / zoomMap 读当时的尺寸与地图位置即可，不作为依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => onVisibleChange(phase === 'open'), [phase, onVisibleChange]);
  useEffect(() => () => onVisibleChange(false), [onVisibleChange]);

  // 沉浸：推进和打开时给地图外壳打标记，时代、尺度、人物 / 现场、指北针等地图控件淡出（CSS 见 chapter-tableau.css），拉回时再出现。
  // 用 data 属性而不是 class：外壳的 className 由 Preact 每次重写，会把手加的 class 冲掉。
  const immersive = phase === 'diving' || phase === 'open';
  useEffect(() => {
    const shell = stageRef.current?.closest('.seamless-atlas-shell');
    if (!shell || !immersive) return undefined;
    shell.setAttribute('data-tableau', 'on');
    return () => shell.removeAttribute('data-tableau');
  }, [immersive]);

  // 第一次换段后把地点说明收起来，免得一直挡画面
  const firstBeatRef = useRef<number | null>(null);
  useEffect(() => {
    if (phase !== 'open') return;
    if (firstBeatRef.current == null) firstBeatRef.current = beatIdx;
    else if (firstBeatRef.current !== beatIdx) setNoteOpen(false);
  }, [beatIdx, phase]);

  const scene = useMemo(() => {
    if (!doc || size.h <= 0) return null;
    const beat = doc.beats[beatIdx];
    const { w: W, h: H } = size;
    const byId = new Map<string, TableauLayer>(doc.layers.map((l) => [l.id, l] as const));
    const labels = (beat.labels ?? []).flatMap((lab) => {
      const layer = byId.get(lab.layer);
      return layer ? [{ text: lab.text, ...pointOnLayer(layer, beat, lab.at, W, H) }] : [];
    });
    const panelW = Math.min(W, H * doc.maxAspect);
    return { beat, W, H, labels, side: Math.max(0, (W - panelW) / 2) };
  }, [doc, beatIdx, size]);

  if (!url || !doc) return null;
  const shown = phase !== 'hidden';

  return (
    <>
      <div
        ref={stageRef}
        className={`chapter-tableau${shown ? ' is-visible' : ''}${phase === 'open' ? ' is-open' : ''}`}
        role="img"
        aria-label={`${doc.title}大画面：${scene?.beat.title ?? ''}`}
        aria-hidden={!shown}
      >
        <div
          className={`ct-dive${phase === 'leaving' ? ' is-leaving' : ''}${dive ? ' is-folded' : ''}${dive?.snap ? ' is-snap' : ''}`}
          style={{ transform: dive ? dive.transform : 'none', transformOrigin: dive ? dive.origin : originRef.current }}
        >
          {scene &&
            doc.layers.map((layer) => {
              const op = scene.beat.show[layer.id] ?? 0;
              const p = placeLayer(layer, scene.beat, scene.W, scene.H);
              const style = {
                left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, height: `${p.height}px`,
                transform: p.transform, opacity: op,
              };
              return layer.fx ? (
                <div key={layer.id} className={`ct-layer ct-fx ct-fx--${layer.fx}`} style={style} />
              ) : (
                <img key={layer.id} className="ct-layer" style={style} src={resolveAssetUrl(layer.src ?? '')} alt="" draggable={false} />
              );
            })}
          {scene && scene.side > 0 && (
            <>
              <div className="ct-side ct-side--left" style={{ width: `${scene.side}px` }} />
              <div className="ct-side ct-side--right" style={{ width: `${scene.side}px` }} />
            </>
          )}
          {scene?.labels.map((lab, i) => (
            <span key={`${lab.text}-${i}`} className="ct-label" style={{ transform: `translate(${lab.x.toFixed(1)}px, ${lab.y.toFixed(1)}px)` }}>
              <span className="ct-label-text">{lab.text}</span>
            </span>
          ))}
        </div>
        {scene && (
          <div className={`ct-hud${immersive ? ' is-settled' : ''}`}>
            <div className="ct-caption">
              <span className="ct-caption-ref">{scene.beat.ref}</span>
              <span className="ct-caption-title">{scene.beat.title}</span>
              <button type="button" className="ct-note-toggle" onClick={() => setNoteOpen((v) => !v)}>
                {noteOpen ? '收起说明' : '地点说明'}
              </button>
              {noteOpen && (
                <span className="ct-note">
                  {doc.placeNote}
                  {doc.artNote}
                </span>
              )}
            </div>
            <button
              type="button"
              className="ct-close"
              onClick={() => {
                triggerHaptic('selection');
                userCloseRef.current = true;
                setOpen(false);
                setClosed(true);
              }}
            >
              回到地图
            </button>
          </div>
        )}
      </div>
      {closed && !open && phase === 'hidden' && !suppressed && ready && (
        <button
          type="button"
          className="ct-reopen-pill"
          onClick={() => {
            triggerHaptic('selection');
            setOpen(true);
            setClosed(false);
          }}
        >
          看{doc.title}大画面
        </button>
      )}
    </>
  );
}
