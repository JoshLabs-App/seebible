/**
 * 圣经目录选择弹层在看到里的接线。界面、操作、文案、书卷名与分类色全在共用组件
 * src/shared/bible-catalog（正本在 01AskBible，那边改完自动分发过来，这里不要改副本）；
 * 本文件只管：看到的书卷编号、宽窄屏判断（宽屏是居中小面板）、选了章去哪里。
 */

import '../shared/bible-catalog/bible-catalog.css';
import '../shared/bible-catalog/bible-catalog-colors.css';
import '../styles/bible-catalog-theme.css';

import { useEffect, useRef, useState } from 'preact/hooks';
import { BIBLE_BOOKS_66 } from '../data/bibleBooks66';
import { openBibleCatalog, type BibleCatalogHandle } from '../shared/bible-catalog/bible-catalog';
import { BIBLE_CATALOG_SECTIONS } from '../shared/bible-catalog/bible-catalog-data';
import { bibleCatalogLabels } from '../shared/bible-catalog/bible-catalog-labels';
import { triggerHaptic } from '../utils/nativeBridge';

interface BookChapterPickerProps {
  /** 当前正在听 / 读的书卷与章（高亮用） */
  currentBookId: string;
  currentChapter: number;
  onPick: (bookId: string, chapter: number) => void;
  onClose: () => void;
}

const SPEC_BY_ORDER = new Map(BIBLE_BOOKS_66.map((b) => [b.canonOrder, b]));

/** 共用书目换成看到的书卷编号 */
const SECTIONS = BIBLE_CATALOG_SECTIONS.map((section) => ({
  ...section,
  books: section.books.map((book) => {
    const spec = SPEC_BY_ORDER.get(book.number);
    if (!spec) return book;
    return { ...book, id: spec.id };
  }),
}));

function simFrame(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.platform-gate-screen[data-sim-device]');
}

/** 电脑网页的手机 / iPad 框按框算，其余按窗口宽度 */
function resolveLayout(): 'narrow' | 'wide' {
  const device = simFrame()?.dataset.simDevice;
  if (device === 'phone') return 'narrow';
  if (device === 'ipad') return 'wide';
  return window.matchMedia('(min-width: 768px)').matches ? 'wide' : 'narrow';
}

function useCatalogLayout(): 'narrow' | 'wide' {
  const [layout, setLayout] = useState(resolveLayout);
  useEffect(() => {
    const sync = () => setLayout(resolveLayout());
    window.addEventListener('resize', sync);
    const frame = simFrame();
    const observer = frame ? new MutationObserver(sync) : null;
    if (frame) observer?.observe(frame, { attributes: true, attributeFilter: ['data-sim-device'] });
    return () => {
      window.removeEventListener('resize', sync);
      observer?.disconnect();
    };
  }, []);
  return layout;
}

export function BookChapterPicker(props: BookChapterPickerProps) {
  const layout = useCatalogLayout();
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<BibleCatalogHandle | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    if (!hostRef.current) return;
    const handle = openBibleCatalog(hostRef.current, {
      sections: SECTIONS,
      currentBookId: propsRef.current.currentBookId,
      currentChapter: propsRef.current.currentChapter,
      layout,
      labels: bibleCatalogLabels(),
      onPick: (bookId, chapter) => propsRef.current.onPick(bookId, chapter),
      onClosed: () => propsRef.current.onClose(),
      onHaptic: triggerHaptic,
    });
    handleRef.current = handle;
    return () => handle.destroy();
  }, []);

  useEffect(() => {
    handleRef.current?.update({
      layout,
      currentBookId: props.currentBookId,
      currentChapter: props.currentChapter,
    });
  }, [layout, props.currentBookId, props.currentChapter]);

  return <div ref={hostRef} />;
}
