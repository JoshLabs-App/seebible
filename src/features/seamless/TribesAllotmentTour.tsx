/**
 * 十二支派「分地」旅程卡（路线页底部，样子同路线卡与现场聚焦条）：
 * 按《约书亚记》分地的先后一站一个支派，换站时地图高亮该支派并飞过去（经 state/tribeTour 写 tribeFocus，图层据此高亮）。
 * 经文从 AskBible 和合本按章拉取，只显示本站的一两节；取不到时只留出处，可点「读经」去整章。
 */

import { useEffect, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import {
  ALLOTMENT_BOOK_ID,
  ALLOTMENT_PHASES,
  ALLOTMENT_STOPS,
  phaseOf,
  stopRef,
  type AllotmentStop,
} from '../../data/tribeAllotmentJourney';
import { TWELVE_TRIBES } from '../../data/twelveTribes';
import { endTribeTour } from '../../state/tribeTour';
import { finishTribeTour, goToTourStop } from '../../state/tribeTourActions';
import { fetchAskBibleChapterVerses, type AskBibleVerseRow } from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';

interface TribesAllotmentTourProps {
  index: number;
  onReadScripture?: (bookId: string, chapter: number) => void;
}

type VerseState = { key: string; rows: AskBibleVerseRow[] | null; failed: boolean };

function useStopVerses(stop: AllotmentStop): VerseState {
  const key = stop.id;
  const [state, setState] = useState<VerseState>({ key, rows: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    setState({ key, rows: null, failed: false });
    fetchAskBibleChapterVerses(ALLOTMENT_BOOK_ID, stop.chapter)
      .then((rows) => {
        if (cancelled) return;
        const picked = (rows ?? []).filter((r) => r.verse >= stop.verseStart && r.verse <= stop.verseEnd);
        setState({ key, rows: picked, failed: picked.length === 0 });
      })
      .catch(() => {
        if (!cancelled) setState({ key, rows: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state.key === key ? state : { key, rows: null, failed: false };
}

export function TribesAllotmentTour({ index, onReadScripture }: TribesAllotmentTourProps) {
  const stop = ALLOTMENT_STOPS[index] ?? ALLOTMENT_STOPS[0];
  const phase = phaseOf(stop.phase);
  const tribe = TWELVE_TRIBES.find((t) => t.id === stop.tribeId);
  const verses = useStopVerses(stop);
  const isFirst = index <= 0;
  const isLast = index >= ALLOTMENT_STOPS.length - 1;
  const phaseIdx = ALLOTMENT_PHASES.findIndex((p) => p.id === stop.phase);

  return (
    <aside className="tribes-tour" aria-label="十二支派分地旅程" aria-live="polite">
      <div className="tribes-tour-head">
        <ol className="tribes-tour-phases" aria-label="分地的四段">
          {ALLOTMENT_PHASES.map((p, i) => (
            <li
              key={p.id}
              className={i === phaseIdx ? 'is-current' : i < phaseIdx ? 'is-done' : ''}
              aria-current={i === phaseIdx ? 'step' : undefined}
            >
              {p.label}
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="tribes-tour-close"
          aria-label="收起分地旅程"
          onClick={() => {
            triggerHaptic('selection');
            endTribeTour();
          }}
        >
          <SfIcon name="xmark" size={13} />
        </button>
      </div>

      <div className="tribes-tour-title-row">
        {tribe && <span className="tribes-swatch" style={{ background: `var(${tribe.colorToken})` }} aria-hidden="true" />}
        <strong className="tribes-tour-title">{stop.title}</strong>
        <span className="tribes-tour-sub">
          {phase.order} · {phase.label} · {index + 1}/{ALLOTMENT_STOPS.length}
        </span>
      </div>

      <blockquote className="tribes-tour-verse">
        {verses.rows && verses.rows.length > 0 ? (
          verses.rows.map((r) => (
            <span key={r.verse}>
              <sup>{r.verse}</sup>
              {r.text}
            </span>
          ))
        ) : (
          <span className="tribes-tour-verse-wait">{verses.failed ? '经文暂时取不到，可点「读经」看整章。' : '正在取经文…'}</span>
        )}
        <cite>{stopRef(stop)} · 和合本</cite>
      </blockquote>

      <p className="tribes-tour-note">{stop.note}</p>

      <div className="tribes-tour-actions">
        <button
          type="button"
          className="tribes-tour-btn"
          disabled={isFirst}
          onClick={() => {
            triggerHaptic('selection');
            goToTourStop(index - 1);
          }}
        >
          <SfIcon name="chevron-left" size={13} />
          <span>上一站</span>
        </button>
        {onReadScripture && (
          <button
            type="button"
            className="tribes-tour-btn"
            onClick={() => {
              triggerHaptic('selection');
              endTribeTour();
              onReadScripture(ALLOTMENT_BOOK_ID, stop.chapter);
            }}
          >
            <SfIcon name="book-open" size={13} />
            <span>读经</span>
          </button>
        )}
        <button
          type="button"
          className="tribes-tour-btn is-primary"
          onClick={() => {
            triggerHaptic('selection');
            if (isLast) finishTribeTour();
            else goToTourStop(index + 1);
          }}
        >
          <span>{isLast ? '走完了' : '下一站'}</span>
          {!isLast && <SfIcon name="chevron-right" size={13} />}
        </button>
      </div>
    </aside>
  );
}
