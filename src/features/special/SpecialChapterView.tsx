import '../../styles/special-tokens.css';
import '../../styles/special-chapter.css';

import { useEffect, useRef, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { loadSpecialChapterSpec } from '../../data/specials/catalog';
import type { ActAuditMetrics, SpecialChapterSpec } from '../../data/specials/types';
import { SpecialChapterEngine } from '../../engine/spectacle/SpecialChapterEngine';
import { SpecialAuditOverlay } from './SpecialAuditOverlay';

export interface SpecialChapterViewProps {
  specialId: string;
  initialAuditMode?: boolean;
  backLabel?: string;
  onBack?: () => void;
}

export function SpecialChapterView({
  specialId,
  initialAuditMode = false,
  backLabel = '返回',
  onBack,
}: SpecialChapterViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpecialChapterEngine | null>(null);

  const [spec, setSpec] = useState<SpecialChapterSpec | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actIndex, setActIndex] = useState<number>(0);
  const [gestureProgress, setGestureProgress] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [auditOpen, setAuditOpen] = useState<boolean>(initialAuditMode);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [auditMetrics, setAuditMetrics] = useState<ActAuditMetrics | null>(null);

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    setSpec(null);
    setActIndex(0);
    setGestureProgress(0);
    void loadSpecialChapterSpec(specialId)
      .then((loaded) => {
        if (alive) setSpec(loaded);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(String(err));
      });
    return () => {
      alive = false;
    };
  }, [specialId]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el || !spec) return;

    const engine = new SpecialChapterEngine(
      el,
      spec,
      (telemetry) => {
        setAuditMetrics(telemetry.audit);
      },
      (syncedAct, syncedProgress) => {
        setActIndex(syncedAct);
        setGestureProgress(syncedProgress);
      },
    );
    engineRef.current = engine;
    setAuditMetrics(engine.computeCurrentAudit());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [spec]);

  useEffect(() => {
    if (!playing || !spec) return;
    const timer = window.setInterval(() => {
      setActIndex((prev) => {
        const next = (prev + 1) % spec.acts.length;
        const nextAct = spec.acts[next];
        const nextProgress = nextAct.interactiveDelta ? 1 : 0;
        setGestureProgress(nextProgress);
        engineRef.current?.setAct(next, false);
        engineRef.current?.setGestureProgress(nextProgress);
        return next;
      });
    }, 5200);
    return () => window.clearInterval(timer);
  }, [playing, spec]);

  const jumpToAct = (nextIdx: number) => {
    if (!spec) return;
    const clamped = Math.max(0, Math.min(spec.acts.length - 1, nextIdx));
    setActIndex(clamped);
    setGestureProgress(0);
    engineRef.current?.setAct(clamped, true);
  };

  const triggerMiracle = () => {
    const next = gestureProgress >= 0.9 ? 0 : 1;
    setGestureProgress(next);
    engineRef.current?.setGestureProgress(next);
  };

  if (loadError) {
    return (
      <section className="sp-shell" aria-label="特别章加载错误">
        <div className="sp-topbar">
          <button type="button" className="sp-pill-btn" onClick={onBack}>
            <SfIcon name="chevron-left" size={14} />
            <span>返回</span>
          </button>
          <p className="sp-caption-quote">{loadError}</p>
        </div>
      </section>
    );
  }

  const activeAct = spec?.acts[actIndex] ?? null;

  return (
    <section className="sp-shell" aria-label={spec?.title ?? '特别章三维剧场'}>
      <div ref={mountRef} className="sp-canvas-mount" />

      {auditOpen && <SpecialAuditOverlay metrics={auditMetrics} />}

      <header className="sp-topbar">
        <div className="sp-topbar-row">
          <div className="sp-ctrl-group">
            <button
              type="button"
              className="sp-pill-btn"
              onClick={onBack}
              aria-label={backLabel}
            >
              <SfIcon name="chevron-left" size={14} />
              <span>{backLabel}</span>
            </button>
            <div className="sp-title-pill">
              <SfIcon name={spec?.icon ?? 'sparkles'} size={14} />
              <span className="sp-title-text">
                {spec ? `${spec.chapterLabel} · ${spec.title}` : '加载剧场中…'}
              </span>
            </div>
          </div>

          <div className="sp-ctrl-group">
            <button
              type="button"
              className={`sp-pill-btn${auditOpen ? ' is-active' : ''}`}
              onClick={() => setAuditOpen((v) => !v)}
              aria-label="切换自审查模式"
            >
              <SfIcon name="search" size={14} />
              <span>自审查</span>
            </button>
            <button
              type="button"
              className="sp-pill-btn"
              onClick={() => setNotesOpen(true)}
              aria-label="打开经文考据"
            >
              <SfIcon name="book-open" size={14} />
              <span>考据</span>
            </button>
          </div>
        </div>

        {spec && (
          <nav className="sp-act-rail" aria-label="幕次导览">
            {spec.acts.map((act) => (
              <button
                key={act.id}
                type="button"
                className={`sp-act-chip${act.index === actIndex ? ' is-active' : ''}`}
                onClick={() => jumpToAct(act.index)}
              >
                {act.shortLabel}
              </button>
            ))}
          </nav>
        )}
      </header>

      {spec && activeAct && (
        <footer className="sp-bottom-dock">
          {activeAct.interactiveDelta && (
            <button
              type="button"
              className={`sp-gesture-bar${gestureProgress >= 0.9 ? ' is-triggered' : ''}`}
              onClick={triggerMiracle}
            >
              <SfIcon name={gestureProgress >= 0.9 ? 'check' : 'hand-tap'} size={15} />
              <span>
                {gestureProgress >= 0.9 ? `${activeAct.gestureLabel}（已触发，点击复位）` : activeAct.gestureLabel}
              </span>
            </button>
          )}

          <div className="sp-caption-card">
            <div className="sp-caption-meta">
              <span>
                {activeAct.phaseLabel} · {activeAct.title}
              </span>
              <span>
                {activeAct.verseLabel
                  ? activeAct.verseLabel
                  : activeAct.fromVerse === activeAct.toVerse
                    ? `第 ${activeAct.fromVerse} 节`
                    : `第 ${activeAct.fromVerse}–${activeAct.toVerse} 节`}
              </span>
            </div>
            <p className="sp-caption-quote">{activeAct.decreeQuote}</p>
            <div className="sp-caption-controls">
              <span className="sp-caption-meta">{activeAct.captionSummary}</span>
              <div className="sp-ctrl-group">
                <button
                  type="button"
                  className="sp-icon-btn"
                  aria-label="上一幕"
                  onClick={() => jumpToAct((actIndex - 1 + spec.acts.length) % spec.acts.length)}
                >
                  <SfIcon name="chevron-left" size={15} />
                </button>
                <button
                  type="button"
                  className="sp-icon-btn is-primary"
                  aria-label={playing ? '暂停连播' : '自动连播'}
                  onClick={() => setPlaying((p) => !p)}
                >
                  <SfIcon name={playing ? 'pause' : 'play'} size={15} />
                </button>
                <button
                  type="button"
                  className="sp-icon-btn"
                  aria-label="下一幕"
                  onClick={() => jumpToAct((actIndex + 1) % spec.acts.length)}
                >
                  <SfIcon name="chevron-right" size={15} />
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {notesOpen && spec && (
        <div
          className="sp-notes-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="圣经考据与神学边界"
          onClick={() => setNotesOpen(false)}
        >
          <div className="sp-notes-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sp-topbar-row">
              <strong>{spec.title} · 原典考据与审美红线</strong>
              <button type="button" className="sp-icon-btn" onClick={() => setNotesOpen(false)} aria-label="关闭">
                <SfIcon name="xmark" size={14} />
              </button>
            </div>
            {spec.studyNotes.map((n) => (
              <article key={n.id} className="sp-note-card">
                <span className="sp-note-tag">
                  {n.certainty} · {n.scriptureRef}
                </span>
                <strong>{n.title}</strong>
                <p className="sp-note-body">{n.body}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
