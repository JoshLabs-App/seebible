/**
 * 地图（路线）页顶栏的书卷选择（JOSHUA 2026-12-10「书卷名要收起来，下拉」）：
 * 平时只显示当前书卷一个按钮，点开才下拉出有路线的书卷；点别处 / Esc / 选完自动收起。
 * 列表本身已是全部 66 卷，不再另放「全部 66 卷」入口（D-381）。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { BOOKS_WITH_BEATS } from '../../data/beats/loadBeats';
import { BIBLE_BOOKS_66 } from '../../data/bibleBooks66';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/journey-book-menu.css';

const canon = (bId: string) => (bId === 'exo' ? 'exod' : bId === 'deu' ? 'deut' : bId);

export function JourneyBookMenu({
  currentBookId,
  currentBookName,
  routeSelected,
  onPickBook,
}: {
  currentBookId: string;
  currentBookName: string;
  routeSelected: boolean;
  onPickBook: (bookId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const books = BOOKS_WITH_BEATS.map((b) => BIBLE_BOOKS_66.find((x) => x.id === canon(b))).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <div className="journey-book-menu" ref={ref}>
      <button
        type="button"
        className={`seamless-pill-btn${routeSelected ? '' : ' is-active-pill'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`当前书卷 ${currentBookName}，点按切换`}
        onClick={() => {
          triggerHaptic('selection');
          setOpen((v) => !v);
        }}
      >
        <span>{currentBookName}</span>
        <SfIcon name="chevron-down" size={12} />
      </button>
      {open && (
        <ul className="journey-book-menu-list" role="listbox" aria-label="切换有路线的书卷">
          {books.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                role="option"
                aria-selected={!routeSelected && b.id === currentBookId}
                className={!routeSelected && b.id === currentBookId ? 'is-current' : ''}
                onClick={() => {
                  triggerHaptic('selection');
                  setOpen(false);
                  onPickBook(b.id);
                }}
              >
                {b.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
