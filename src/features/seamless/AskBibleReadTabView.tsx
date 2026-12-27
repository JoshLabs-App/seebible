/**
 * 底栏「读经」Tab：直接内嵌 AskBible 官方读经页（现行 https://xd.askbible.me/web/read/<USFM>/<ch>?embed=1，
 * 旧入口 askbible.me/read 作备用），同一份经文、译本、朗读与打卡页面，不两边维护；切回地图时保留已加载视图。
 * 打不开时：迟迟不触发 load 就自动换另一个入口；askbible 曾回报 embed-ready 的设备上，
 * 载入后久无回报则显示「重新载入」（换入口重试），不让用户只看到浏览器的报错页。
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { themeMode } from '../../state/worldSignals';
import {
  buildAskBibleEmbedReadUrl,
  isAskBibleOrigin,
  toUsfmCode,
  type AskBibleEmbedVariant,
} from '../../utils/askbibleBridge';

/** 迟迟不触发 load 时换入口的等待 */
const NO_LOAD_SWITCH_MS = 10000;
/** 载入后等 embed-ready 回报的时间，超时显示「重新载入」 */
const NO_READY_PROMPT_MS = 8000;
/** 记住 askbible 会回报 embed-ready，才启用「重新载入」提示，避免误报 */
const READY_SEEN_KEY = 'kd:askbible-embed-ready-seen';

function readySeenBefore(): boolean {
  try {
    return localStorage.getItem(READY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

interface AskBibleReadTabViewProps {
  visible: boolean;
  bookId: string;
  chapter: number;
  mapPlaying: boolean;
  onBackToStage?: () => void;
}

function measureTabbarBottomOffset(): number {
  if (typeof document === 'undefined') return 74;
  const bar = document.querySelector<HTMLElement>('.seamless-tabbar');
  if (!bar) return 74;
  const shell = bar.closest<HTMLElement>('.seamless-atlas-shell');
  if (shell && shell.clientHeight > 0 && bar.offsetHeight > 0) {
    const clearance = shell.clientHeight - bar.offsetTop;
    if (clearance > 0) {
      return Math.max(56, Math.min(140, Math.round(clearance + 6)));
    }
  }
  const rect = bar.getBoundingClientRect();
  if (rect.height <= 0) return 74;
  const shellRect = shell?.getBoundingClientRect();
  const bottomEdge = shellRect ? shellRect.bottom : window.innerHeight;
  const scale =
    shell && shell.clientHeight > 0 && shellRect && shellRect.height > 0
      ? shellRect.height / shell.clientHeight
      : 1;
  const clearance = (bottomEdge - rect.top) / scale;
  return Math.max(56, Math.min(140, Math.round(clearance + 6)));
}

export function AskBibleReadTabView({
  visible,
  bookId,
  chapter,
  mapPlaying,
  onBackToStage,
}: AskBibleReadTabViewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const onBackToStageRef = useRef(onBackToStage);
  onBackToStageRef.current = onBackToStage;
  const [bottomOffset, setBottomOffset] = useState<number>(measureTabbarBottomOffset);
  const [embedReady, setEmbedReady] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [stuck, setStuck] = useState(false);
  const currentTheme = themeMode.value;
  const variantRef = useRef<AskBibleEmbedVariant>('reader');
  const [iframeSrc, setIframeSrc] = useState<string>(() =>
    buildAskBibleEmbedReadUrl(bookId, chapter, {
      bottomOffset: measureTabbarBottomOffset(),
      theme: currentTheme,
    }),
  );
  /** 内嵌页实际所在源（以 embed-ready 回报为准），postMessage 发往这里 */
  const frameOriginRef = useRef<string>(originOf(iframeSrc));
  const lastNavKeyRef = useRef<string>(`${toUsfmCode(bookId)}|${chapter}`);
  const navRef = useRef({ bookId, chapter, bottomOffset, currentTheme });
  navRef.current = { bookId, chapter, bottomOffset, currentTheme };

  const loadFrame = (variant: AskBibleEmbedVariant) => {
    variantRef.current = variant;
    const n = navRef.current;
    const next = buildAskBibleEmbedReadUrl(n.bookId, n.chapter, {
      bottomOffset: n.bottomOffset,
      theme: n.currentTheme,
      variant,
    });
    frameOriginRef.current = originOf(next);
    setEmbedReady(false);
    setLoadedOnce(false);
    setStuck(false);
    setIframeSrc(next);
  };
  const otherVariant = (): AskBibleEmbedVariant =>
    variantRef.current === 'reader' ? 'legacy' : 'reader';

  const post = (msg: Record<string, unknown>) => {
    const target = frameOriginRef.current;
    if (!target) return;
    iframeRef.current?.contentWindow?.postMessage(msg, target);
  };

  useLayoutEffect(() => {
    const syncOffset = () => setBottomOffset(measureTabbarBottomOffset());
    syncOffset();
    window.addEventListener('resize', syncOffset);
    return () => window.removeEventListener('resize', syncOffset);
  }, [visible]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!isAskBibleOrigin(ev.origin)) return;
      const frameWin = iframeRef.current?.contentWindow;
      if (frameWin && ev.source && ev.source !== frameWin) return;
      const data = ev.data as { type?: string } | null;
      if (data?.type === 'askbible:embed-ready') {
        frameOriginRef.current = ev.origin;
        setEmbedReady(true);
        setLoadedOnce(true);
        setStuck(false);
        try {
          localStorage.setItem(READY_SEEN_KEY, '1');
        } catch {
          /* 隐私模式忽略 */
        }
      } else if (data?.type === 'askbible:embed-back') {
        onBackToStageRef.current?.();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const usfm = toUsfmCode(bookId);
    const safeCh = Math.max(1, Math.floor(chapter || 1));
    const nextKey = `${usfm}|${safeCh}`;
    if (lastNavKeyRef.current === nextKey) return;
    lastNavKeyRef.current = nextKey;

    if (embedReady && iframeRef.current?.contentWindow) {
      post({ type: 'kandao:embed-navigate', bookId: usfm, chapter: safeCh });
      return;
    }
    loadFrame(variantRef.current);
  }, [bookId, chapter, embedReady, bottomOffset, currentTheme]);

  // 迟迟不触发 load（连不上 / 跳转卡住）：自动换另一个入口重试一次
  useEffect(() => {
    if (!visible || loadedOnce) return;
    const startVariant = variantRef.current;
    const t = window.setTimeout(() => {
      if (variantRef.current === startVariant && startVariant === 'reader') loadFrame('legacy');
      else setStuck(true);
    }, NO_LOAD_SWITCH_MS);
    return () => window.clearTimeout(t);
  }, [iframeSrc, visible, loadedOnce]);

  // 已载入却久无 embed-ready（多半是浏览器报错页）：显示「重新载入」
  useEffect(() => {
    if (!visible || !loadedOnce || embedReady || !readySeenBefore()) return;
    const t = window.setTimeout(() => setStuck(true), NO_READY_PROMPT_MS);
    return () => window.clearTimeout(t);
  }, [iframeSrc, visible, loadedOnce, embedReady]);

  useEffect(() => {
    if (!embedReady) return;
    post({ type: 'kandao:theme-sync', theme: currentTheme });
  }, [currentTheme, embedReady]);

  useEffect(() => {
    if (!embedReady) return;
    post({ type: 'kandao:embed-bottom-offset', bottomOffset });
  }, [bottomOffset, embedReady]);

  useEffect(() => {
    if (!embedReady || !mapPlaying) return;
    post({ type: 'kandao:narration', playing: true });
  }, [mapPlaying, embedReady]);

  return (
    <section
      className={`askbible-read-tab${visible ? '' : ' is-hidden'}`}
      aria-label="AskBible 读经"
      aria-hidden={!visible}
    >
      {!loadedOnce && visible && !stuck && (
        <div className="askbible-read-loading" role="status">
          <SfIcon name="book-open" size={24} />
          <span>正在打开 AskBible 读经…</span>
        </div>
      )}
      {stuck && visible && (
        <div className="askbible-read-loading askbible-read-stuck" role="alert">
          <SfIcon name="book-open" size={24} />
          <span>读经页没有打开</span>
          <button
            type="button"
            className="askbible-read-retry"
            onClick={() => loadFrame(otherVariant())}
          >
            重新载入
          </button>
        </div>
      )}
      <iframe
        ref={iframeRef}
        className="askbible-read-iframe"
        src={iframeSrc}
        title="AskBible 读经"
        allow="autoplay; clipboard-write"
        onLoad={() => setLoadedOnce(true)}
      />
    </section>
  );
}
