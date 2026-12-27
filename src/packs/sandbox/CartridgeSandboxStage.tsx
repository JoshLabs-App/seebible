import { useEffect, useState } from 'preact/hooks';
import { loadCartridge } from '../../cartridges/loadCartridge';
import type { ArchaeologicalCertainty, ChapterCartridge } from '../../cartridges/types';
import { SfIcon } from '../../components/SfIcons';
import { markSandboxReady, type SandboxPackEntry } from './sandboxRegistry';

export interface CartridgeSandboxStageProps {
  pack: SandboxPackEntry;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  onBackToList: () => void;
}

type CartridgeInspectorTab = 'acts' | 'landmarks' | 'verses' | 'cards';

const CERT_LABELS: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'is-certain' },
  mainstream: { label: '主流拟定', cls: 'is-mainstream' },
  debated: { label: '两说并陈', cls: 'is-debated' },
};

export function CartridgeSandboxStage({
  pack,
  themeMode,
  onToggleTheme,
  onBackToList,
}: CartridgeSandboxStageProps) {
  const sceneId = pack.sceneId ?? 'ch33';
  const [cartridge, setCartridge] = useState<ChapterCartridge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<CartridgeInspectorTab>('acts');

  useEffect(() => {
    let cancelled = false;
    window.__sandboxReady = false;
    setCartridge(null);
    setError(null);

    loadCartridge(sceneId)
      .then((data) => {
        if (cancelled) return;
        setCartridge(data);
        markSandboxReady(pack.id);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '卡带加载失败');
      });

    return () => {
      cancelled = true;
    };
  }, [pack.id, sceneId]);

  return (
    <div className="sb-stage-wrap">
      <header className="sb-topbar">
        <div className="sb-topbar-left">
          <a
            href="?sandbox=list"
            className="sb-btn"
            onClick={(e) => {
              e.preventDefault();
              onBackToList();
            }}
          >
            <SfIcon name="chevron-left" size={14} />
            <span>沙盒目录</span>
          </a>
          <div className="sb-title-block">
            <h1 className="sb-title">{cartridge?.title ?? pack.title}</h1>
            <span className="sb-badge">{pack.badgeText}</span>
          </div>
        </div>

        <div className="sb-topbar-controls">
          <button
            type="button"
            className="sb-btn"
            aria-label="切换日夜主题"
            onClick={onToggleTheme}
          >
            <SfIcon name={themeMode === 'dark' ? 'sun' : 'moon'} size={14} />
            <span>{themeMode === 'dark' ? '日间' : '夜间'}</span>
          </button>
          <a href="/" className="sb-btn sb-btn-primary">
            <SfIcon name="globe" size={13} />
            <span>返回完整世界</span>
          </a>
        </div>
      </header>

      <main className="sb-stage-body">
        {!cartridge && !error && (
          <div className="sb-card sb-loading" role="status">
            <SfIcon name="refresh" size={16} />
            <span>正在独立按需加载卡带微包：{sceneId}…</span>
          </div>
        )}

        {error && (
          <div className="sb-card sb-error" role="alert">
            <span>加载卡带失败：{error}</span>
          </div>
        )}

        {cartridge && (
          <>
            <section className="sb-card">
              <div className="sb-meta-row">
                <span className="sb-pill">{cartridge.bookName} 第 {cartridge.chapter} 章</span>
                <span className="sb-pill">{cartridge.eraStage}</span>
                <span className="sb-pill">核心意旨：{cartridge.bigIdea}</span>
                <span className="sb-pill">音频时长：{cartridge.durationSec}s</span>
              </div>
              <p className="sb-muted">{cartridge.subtitle}</p>
            </section>

            <nav className="sb-seg-group" aria-label="卡带数据检视分区">
              <button type="button" className={`sb-btn${tab === 'acts' ? ' is-active' : ''}`} onClick={() => setTab('acts')}>
                分幕表 ({cartridge.acts.length})
              </button>
              <button type="button" className={`sb-btn${tab === 'landmarks' ? ' is-active' : ''}`} onClick={() => setTab('landmarks')}>
                地标考据 ({cartridge.landmarks.length})
              </button>
              <button type="button" className={`sb-btn${tab === 'verses' ? ' is-active' : ''}`} onClick={() => setTab('verses')}>
                经文时间轴 ({cartridge.verses.length})
              </button>
              <button type="button" className={`sb-btn${tab === 'cards' ? ' is-active' : ''}`} onClick={() => setTab('cards')}>
                微卡检视 ({cartridge.studyCards.length})
              </button>
            </nav>

            {tab === 'acts' && (
              <div className="sb-grid">
                {cartridge.acts.map((act) => (
                  <article key={act.id} className="sb-card">
                    <div className="sb-meta-row">
                      <span className="sb-badge">第 {act.index} 幕</span>
                      <strong>{act.title}</strong>
                      <span className="sb-pill">{act.versesLabel}</span>
                    </div>
                    <p className="sb-muted">{act.tagline}</p>
                    <div className="sb-meta-row">
                      <span className="sb-pill">锚点地标：{act.landmarkId}</span>
                      {act.interactive && (
                        <span className="sb-pill">微互动：{act.interactive.promptTitle}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {tab === 'landmarks' && (
              <div className="sb-grid">
                {cartridge.landmarks.map((lm) => {
                  const cert = CERT_LABELS[lm.certainty];
                  return (
                    <article key={lm.id} className="sb-card">
                      <div className="sb-meta-row">
                        <strong>{lm.name}</strong>
                        <span className="sb-pill">{lm.hebrewSub}</span>
                        <span className={`sb-cert ${cert.cls}`}>{cert.label}</span>
                      </div>
                      <div className="sb-meta-row">
                        <span className="sb-pill">现代遗址：{lm.modernSite}</span>
                        <span className="sb-pill">海拔：{lm.elevationMeters}m</span>
                        <span className="sb-pill">{lm.biblicalAnchor}</span>
                      </div>
                      <p className="sb-muted">{lm.summary}</p>
                    </article>
                  );
                })}
              </div>
            )}

            {tab === 'verses' && (
              <div className="sb-timeline">
                {cartridge.verses.map((v) => (
                  <article key={v.verse} className="sb-card sb-verse-item">
                    <div className="sb-meta-row">
                      <span className="sb-badge">v.{v.verse}</span>
                      <span className="sb-pill">{v.startSec}s – {v.endSec}s</span>
                      <span className="sb-pill">幕：{v.actId}</span>
                      <span className="sb-pill">推进：{Math.round(v.routeProgress * 100)}%</span>
                    </div>
                    <p className="sb-verse-text">{v.text}</p>
                    {v.sceneFact && <p className="sb-muted">{v.sceneFact}</p>}
                  </article>
                ))}
              </div>
            )}

            {tab === 'cards' && (
              <div className="sb-grid">
                {cartridge.studyCards.map((card) => {
                  const cert = CERT_LABELS[card.certainty];
                  return (
                    <article key={card.id} className="sb-card">
                      <div className="sb-meta-row">
                        <span className="sb-badge">{card.categoryLabel}</span>
                        <strong>{card.title}</strong>
                        <span className={`sb-cert ${cert.cls}`}>{cert.label}</span>
                      </div>
                      <p className="sb-quote">{card.oneLineInsight}</p>
                      <p className="sb-muted">{card.detail}</p>
                      <div className="sb-meta-row">
                        <span className="sb-pill">{card.verses}</span>
                        {card.hebrewTerm && (
                          <span className="sb-pill">
                            {card.hebrewTerm} ({card.hebrewTranslit}) · {card.hebrewMeaning}
                          </span>
                        )}
                        <span className="sb-pill">{card.crossRef}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
