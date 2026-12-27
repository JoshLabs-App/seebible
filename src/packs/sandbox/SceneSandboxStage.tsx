/**
 * 章节场景样板沙盒：`/?sandbox=scene:gen-18`（可加 `&tex=ktx2` 切显卡压缩格式）。
 * 读资产目录 + 场景描述，用 ChapterSceneRenderer 画出整章，并显示性能预算实测（D-326 第 8 条）。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { loadBookAssetCatalog, loadChapterSceneSpec } from '../../data/assetLibrary/loadCatalog';
import type { ChapterSceneSpec } from '../../data/assetLibrary/types';
import { ChapterSceneRenderer, type SceneMetrics } from '../../engine/scene/ChapterSceneRenderer';
import { markSandboxReady } from './sandboxRegistry';

declare global {
  interface Window {
    __sceneMetrics?: SceneMetrics;
  }
}

const BOOK_ZH: Record<string, string> = {
  gen: '创',
  exo: '出',
  lev: '利',
  num: '民',
  deu: '申',
  josh: '书',
  judg: '士',
  ruth: '得',
  '1sam': '撒上',
  '2sam': '撒下',
  '1kgs': '王上',
  '2kgs': '王下',
  '1chr': '代上',
  '2chr': '代下',
  ezra: '拉',
  neh: '尼',
  esth: '斯',
  job: '伯',
  ps: '诗',
  isa: '赛',
  jer: '耶',
  ezek: '结',
  dan: '但',
  matt: '太',
  mark: '可',
  luke: '路',
  john: '约',
  acts: '徒',
  rom: '罗',
  rev: '启',
};

const kb = (n: number) => `${(n / 1024).toFixed(0)}KB`;

export function SceneSandboxStage({ sceneKey }: { sceneKey: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<ChapterSceneRenderer | null>(null);
  const [spec, setSpec] = useState<ChapterSceneSpec | null>(null);
  const [shot, setShot] = useState('');
  const [m, setM] = useState<SceneMetrics | null>(null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState<string[]>([]);

  useEffect(() => {
    const [book, ch] = sceneKey.split('-');
    const format = new URLSearchParams(location.search).get('tex') === 'ktx2' ? 'ktx2' : 'webp';
    let alive = true;
    Promise.all([
      loadBookAssetCatalog(book),
      loadChapterSceneSpec(book, Number(ch)),
    ])
      .then(([catalog, s]) => {
        if (!alive || !hostRef.current || !s) {
          if (alive && !s) setError('该章暂无场景描述');
          return;
        }
        setSpec(s);
        setShot(s.shots[0].id);
        rendererRef.current = new ChapterSceneRenderer(hostRef.current, s, catalog, format);
        setMissing(rendererRef.current.missing);
        markSandboxReady(`scene:${sceneKey}`);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : '场景加载失败'));
    const timer = window.setInterval(() => {
      const r = rendererRef.current;
      if (r) {
        window.__sceneMetrics = { ...r.metrics };
        setM({ ...r.metrics });
      }
    }, 500);
    return () => {
      alive = false;
      window.clearInterval(timer);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, [sceneKey]);

  return (
    <div className="sb-scene-wrap">
      <div ref={hostRef} className="sb-scene-canvas" />
      <div className="sb-scene-panel">
        {error ? <p>{error}</p> : null}
        {spec ? (
          <>
            <h1 className="sb-title">
              {spec.place.zh} · {BOOK_ZH[spec.book] ?? spec.book} {spec.chapter}
              {spec.status === 'reviewed' ? '' : ' · 草稿'}
            </h1>
            <p className="sb-scene-desc">{spec.description}</p>
            {missing.length ? (
              <p className="sb-scene-metrics">资产库还缺 {missing.length} 项，暂不显示：{missing.join('、')}</p>
            ) : null}
            <div className="sb-seg-group">
              {spec.shots.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`sb-btn${shot === s.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setShot(s.id);
                    rendererRef.current?.setShot(s.id);
                  }}
                >
                  {s.verses} {s.title}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {m ? (
          <p className="sb-scene-metrics">
            {m.format} · {m.quality} · 首帧 {m.firstFrameMs}ms · 首镜清晰 {m.shotReadyMs}ms · 全部 {m.allReadyMs}ms ·
            下载 {kb(m.downloadedBytes)}（{m.requests} 个）· 显卡 {kb(m.gpuBytes)} · 批次 {m.drawCalls}
          </p>
        ) : null}
      </div>
    </div>
  );
}
