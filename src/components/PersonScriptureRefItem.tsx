/**
 * 人物详情卡片中的 AskBible 核心经文条目：
 * 展示经文出处、神学与救赎史导读，并支持就地展开和合本经文或一键跳转对应章节。
 */

import { useState } from 'preact/hooks';
import type { AskBibleFigureScriptureRef } from '../data/askbibleFigures';
import { fetchAskBibleChapterVerses, type AskBibleVerseRow } from '../utils/askbibleBridge';
import { triggerHaptic } from '../utils/nativeBridge';
import { SfIcon } from './SfIcons';

interface PersonScriptureRefItemProps {
  item: AskBibleFigureScriptureRef;
  onJump: (chapter: number, verse: number, bookId?: string) => void;
}

export function PersonScriptureRefItem({ item, onJump }: PersonScriptureRefItemProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verses, setVerses] = useState<AskBibleVerseRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  const toggleQuote = () => {
    triggerHaptic('selection');
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (verses !== null || loading) return;
    setLoading(true);
    setFailed(false);
    fetchAskBibleChapterVerses(item.bookId, item.chapter)
      .then((rows) => {
        if (!rows || rows.length === 0) {
          setFailed(true);
          setLoading(false);
          return;
        }
        const start = item.verseStart ?? 1;
        const end = item.verseEnd ?? (item.verseStart ? item.verseStart : Math.min(rows.length, 5));
        const sliced = rows.filter((r) => r.verse >= start && r.verse <= end);
        setVerses(sliced.length > 0 ? sliced : rows.slice(0, 5));
        setLoading(false);
      })
      .catch(() => {
        setFailed(true);
        setLoading(false);
      });
  };

  return (
    <article className="person-scripture-item">
      <div className="person-scripture-head">
        <span className="person-scripture-ref">{item.ref}</span>
        <div className="person-scripture-actions">
          <button
            type="button"
            className="person-scripture-btn"
            aria-expanded={open}
            onClick={toggleQuote}
          >
            <span>{open ? '收起' : '读经文'}</span>
            <SfIcon name={open ? 'chevron-up' : 'chevron-down'} size={13} />
          </button>
          <button
            type="button"
            className="person-scripture-btn is-jump"
            aria-label={`前往 ${item.ref}`}
            onClick={() => {
              triggerHaptic('light');
              onJump(item.chapter, item.verseStart ?? 1, item.bookId);
            }}
          >
            <span>去此章</span>
            <SfIcon name="chevron-right" size={13} />
          </button>
        </div>
      </div>

      {item.note && <p className="person-scripture-note">{item.note}</p>}

      {open && (
        <div className="person-scripture-quote">
          {loading ? (
            <p className="person-scripture-hint">正在取和合本经文…</p>
          ) : failed || !verses || verses.length === 0 ? (
            <p className="person-scripture-hint">离线暂未缓存该章正文，可点右侧「去此章」进入地图阅读。</p>
          ) : (
            verses.map((v) => (
              <p key={v.verse} className="person-scripture-verse">
                <span className="person-scripture-vnum">{v.verse}</span>
                <span>{v.text}</span>
              </p>
            ))
          )}
        </div>
      )}
    </article>
  );
}
