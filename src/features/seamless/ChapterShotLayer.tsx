/**
 * 按章运镜（D-539）在读经页的接线：换章时让引擎飞到本章地点、画路线、慢慢拉远；
 * 落定后显示地名和要点；连播时读完先提示「下一章：某地」。
 * 只对 src/data/chapterShots 里有数据的书卷生效，其余书卷照旧走分幕运镜。
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import type { BookBeats } from '../../data/beats/types';
import { BIBLE_BOOKS_66, type BibleBookSpec } from '../../data/bibleBooks66';
import { getChapterShots, loadChapterShots } from '../../data/chapterShots';
import { chapterShotCustom } from '../../data/chapterShots/custom';
import { buildShotPlan, journeyStops, stopForVerse, type ShotPlan } from '../../data/chapterShots/shotPlanner';
import type { BookShots } from '../../data/chapterShots/types';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import { ChapterShotController, publishShotDebug } from '../../engine/seamless/chapterShotController';
import { nextChapterPending, registerNextChapterPrompter } from '../../state/chapterAdvance';

const CAPTION_MS = 7000;
/**
 * 提示条可以落的高度（占地图高度的比例），挑一处不压两枚胶囊和人物栏的：先试三处常用高度，
 * 都压就在经文下面到人物栏之间一格一格找（旧约的时代胶囊停得高，网页版手机框又矮，三处都会压）。
 */
const CAPTION_SLOTS = [0.24, 0.34, 0.45, ...Array.from({ length: 33 }, (_, i) => 0.16 + i * 0.01)];
const BASIS_NOTE = { event: '', author: '作者所在地', recipient: '收信人所在地' } as const;

interface ShotPlaybackRef {
  playing: boolean;
  spanSeconds: (from: number, to: number) => number | null;
  spanProgress?: (from: number, to: number) => number | null;
}

interface Caption {
  /** 这条提示属于哪一章（书卷:章），换章后旧提示立刻不显示 */
  key?: string;
  ref: string;
  place: string;
  note: string;
}

function chapterPoints(bookBeats: BookBeats | null, chapter: number): string {
  const beats = bookBeats?.chapters[String(chapter)] ?? [];
  return beats.map((b) => b.title).join(' · ');
}

function arrivalCaption(book: BibleBookSpec, plan: ShotPlan, bookBeats: BookBeats | null): Caption {
  const points = chapterPoints(bookBeats, plan.chapter);
  const route = plan.route;
  const basis = BASIS_NOTE[plan.shot.basis];
  return {
    key: plan.key,
    ref: `${book.shortName} ${plan.chapter}`,
    place: placeLine(plan),
    note: [route?.label ?? basis, route && route.focusT < 1 ? fromTo(route) : '', points].filter(Boolean).join(' · '),
  };
}

/** 网址点名的节号：书卷、章都对得上才算，否则是 1 */
function urlVerse(bookId: string, chapter: number): number {
  const sp = new URLSearchParams(window.location.search);
  if ((sp.get('book') ?? sp.get('b'))?.trim().toLowerCase() !== bookId) return 1;
  if (Number(sp.get('ch') ?? sp.get('chapter')) !== chapter) return 1;
  const v = Number(sp.get('verse') ?? sp.get('v'));
  return Number.isFinite(v) && v >= 1 ? Math.round(v) : 1;
}

/** 「从哪到哪」；来回一趟的（路 24 往以马忤斯又回耶路撒冷）写「从某地出发又回到某地」 */
function fromTo(route: NonNullable<ShotPlan['route']>): string {
  return route.from.name === route.to.name ? `从${route.from.name}出发又回到${route.to.name}` : `从${route.from.name}到${route.to.name}`;
}

/** 提示条的地名：停在主要事件地的章写那一站，其余写「从哪到哪」 */
function placeLine(plan: ShotPlan): string {
  const route = plan.route;
  if (!route) return plan.shot.at.name;
  return route.focusT < 1 ? route.focus.name : fromTo(route);
}

/** 下一章去哪：有运镜数据用落点，否则用分幕里的地名，再不然用书卷写作地 */
function nextPlaceName(book: BibleBookSpec, chapter: number, shots: BookShots | null, bookBeats: BookBeats | null): string {
  if (chapter >= book.chapters) {
    const idx = BIBLE_BOOKS_66.findIndex((b) => b.id === book.id);
    const next = BIBLE_BOOKS_66[idx + 1];
    return next ? `${next.name} 第 1 章` : '';
  }
  const plan = shots ? buildShotPlan(shots, chapter + 1) : null;
  if (plan) return placeLine(plan);
  return bookBeats?.chapters[String(chapter + 1)]?.[0]?.placeLabel || book.placeName;
}

export function ChapterShotLayer(props: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  engineReady: boolean;
  /** 镜头由程序带着走（跟随地图、读者没有接管、在读经页） */
  directing: boolean;
  /** 这一章可以用按章运镜（在读经页，且没有精品舞台、创世展示页占着镜头） */
  enabled: boolean;
  book: BibleBookSpec;
  chapter: number;
  verseCount: number;
  /** 读到哪一节（只有登记了 followVerse 的章用：金点跟着移到那一节所在的那一站） */
  currentVerse?: number | null;
  bookBeats: BookBeats | null;
  playbackRef: MutableRef<ShotPlaybackRef>;
  onUserTouch: () => void;
  /** 不移动的章镜头停在哪（作者 / 收信人所在地）；有行程或按事件地的章传 null */
  onStillPlace?: (name: string | null) => void;
}) {
  const { engineRef, engineReady, directing, enabled, book, chapter, verseCount, currentVerse, bookBeats, playbackRef, onUserTouch, onStillPlace } = props;
  const enteredRef = useRef('');
  const [shots, setShots] = useState<BookShots | null>(() => getChapterShots(book.id));
  const [caption, setCaption] = useState<Caption | null>(null);
  const ctrlRef = useRef<ChapterShotController | null>(null);
  const seenRef = useRef(new Set<string>());
  const lastBookRef = useRef(book.id);
  const beatsRef = useRef(bookBeats);
  beatsRef.current = bookBeats;
  const verseCountRef = useRef(verseCount);
  verseCountRef.current = verseCount;
  const touchRef = useRef(onUserTouch);
  touchRef.current = onUserTouch;

  useEffect(() => {
    let cancelled = false;
    setShots(getChapterShots(book.id));
    void loadChapterShots(book.id).then((loaded) => {
      if (!cancelled) setShots(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  useEffect(() => registerNextChapterPrompter(), []);
  useEffect(() => () => {
    ctrlRef.current?.dispose();
    publishShotDebug(null);
  }, []);

  useEffect(() => {
    setCaption(null);
    const engine = engineRef.current;
    if (!engine || !engineReady) return;
    const changedBook = lastBookRef.current !== book.id;
    lastBookRef.current = book.id;
    // 只认网址点名的那一节（?book=john&ch=2&v=13），而且只在刚进入这一章时看一次：
    // 换章时「读到第几节」还停在上一章的数上，不能拿来用；之后在本章里读到哪一节也不再改落点
    const chapterKey = `${book.id}:${chapter}`;
    if (enteredRef.current.split('@')[0] !== chapterKey) enteredRef.current = `${chapterKey}@${urlVerse(book.id, chapter)}`;
    const landVerse = Number(enteredRef.current.split('@')[1]) || 1;
    const plan = enabled && shots?.bookId === book.id ? buildShotPlan(shots, chapter, landVerse) : null;
    if (!plan) {
      ctrlRef.current?.clear();
      return;
    }
    if (!ctrlRef.current) {
      ctrlRef.current = new ChapterShotController(
        () => engineRef.current?.claimDirectedCamera() ?? null,
        (fn) => engineRef.current?.withMap(fn),
      );
      publishShotDebug(ctrlRef.current);
    }
    const ctrl = ctrlRef.current;
    if (!directing) {
      ctrl.show(plan);
      return;
    }
    if (plan.custom?.voyage) {
      // 航行分幕（单章定制）：镜头归分幕，船跟着朗读走；这里只铺本章路线的底线、报一下地名
      ctrl.show(plan);
      setCaption(arrivalCaption(book, plan, beatsRef.current));
      const timer = window.setTimeout(() => setCaption(null), CAPTION_MS);
      seenRef.current.add(plan.key);
      return () => window.clearTimeout(timer);
    }
    const lastVerse = () => Math.max(1, verseCountRef.current);
    let captionTimer = 0;
    ctrl.run(plan, {
      reentry: seenRef.current.has(plan.key),
      changedBookOrEra: changedBook,
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
      dwellMs: () => {
        const pb = playbackRef.current;
        const audioSec = pb.playing ? pb.spanSeconds(1, lastVerse()) : null;
        return Math.min(480_000, Math.max(60_000, audioSec ? audioSec * 1000 : lastVerse() * 7000));
      },
      getProgress: () => (playbackRef.current.playing ? playbackRef.current.spanProgress?.(1, lastVerse()) ?? null : null),
      onSettle: () => {
        setCaption(arrivalCaption(book, plan, beatsRef.current));
        captionTimer = window.setTimeout(() => setCaption(null), CAPTION_MS);
      },
      onUserTouch: () => touchRef.current(),
    });
    seenRef.current.add(plan.key);
    return () => window.clearTimeout(captionTimer);
  }, [shots, book.id, chapter, directing, enabled, engineReady]);

  // 读到哪一封信，金点就移到哪座城（登记了 followVerse 的章：启 2–3 七教会）
  useEffect(() => {
    const ctrl = ctrlRef.current;
    const shot = enabled && shots?.bookId === book.id ? shots.chapters[chapter] : undefined;
    if (!ctrl || !shot?.journey || chapterShotCustom(book.id, chapter)?.followVerse !== true) return;
    const journey = shots?.journeys[shot.journey.id];
    if (!journey) return;
    const stop = journeyStops(journey)[stopForVerse(journey, shot.journey, chapter, currentVerse && currentVerse > 1 ? currentVerse : urlVerse(book.id, chapter))];
    ctrl.setReadingStop(stop ? { lon: stop.lon, lat: stop.lat, name: stop.name } : null);
  }, [shots, book.id, chapter, enabled, currentVerse, directing, engineReady]);

  // 不移动的章（作者 / 收信人所在地）：把镜头停的地名告诉外面，右边胶囊写这里而不是分幕里的写信地
  const stillShot = enabled && shots?.bookId === book.id ? shots.chapters[chapter] : undefined;
  const stillPlace = stillShot && stillShot.basis !== 'event' ? stillShot.at.name : null;
  useEffect(() => {
    onStillPlace?.(stillPlace);
    return () => onStillPlace?.(null);
  }, [stillPlace, onStillPlace]);

  const captionRef = useRef<HTMLDivElement | null>(null);
  const [slot, setSlot] = useState(CAPTION_SLOTS[0]);
  const [compact, setCompact] = useState(false);
  const pending = nextChapterPending.value;
  const shown: Caption | null = pending
    ? { ref: '下一章', place: nextPlaceName(book, chapter, shots, bookBeats), note: '几秒后前往 · 按播放键立即前往' }
    : caption?.key === `${book.id}:${chapter}` ? caption : null;
  const visible = Boolean(shown && enabled);
  // 两枚胶囊（时代、远近）会沿拉杆上下走：提示条出来时量一下，躲开它们和人物栏
  useLayoutEffect(() => {
    const el = captionRef.current;
    const shell = el?.parentElement;
    if (!visible || !el || !shell) return;
    const place = () => {
      const base = shell.getBoundingClientRect();
      // 胶囊和人物栏不在提示条这一层里，要在整页找
      const blockers = [...document.querySelectorAll('.scale-ruler-thumb, .stage-cast-panel, .stage-map-caption')].map((b) => b.getBoundingClientRect());
      const clear = (frac: number) => {
        // 网页版的手机框是整体缩小的：高度用量出来的（缩小后的），不用 offsetHeight
        const top = base.top + base.height * frac - 6;
        const bottom = top + el.getBoundingClientRect().height + 12;
        return !blockers.some((b) => b.height > 0 && b.bottom > top && b.top < bottom);
      };
      // 现在这处还空着就不动；被走过来的胶囊压住了才换地方
      const free = CAPTION_SLOTS.find(clear);
      // 哪里都放不下（网页版手机框矮、经文又占了三行）：收起第二行说明，只留章节和地名，下一轮再找
      if (free === undefined) setCompact(true);
      setSlot((now) => (clear(now) ? now : free ?? now));
    };
    setSlot(CAPTION_SLOTS[0]);
    setCompact(false);
    place();
    // 提示条出来后胶囊还会走（时代胶囊归位、镜头拉远时远近胶囊上移）：隔一会儿再量
    const timer = window.setInterval(place, 400);
    return () => window.clearInterval(timer);
  }, [visible, shown?.place, pending]);
  if (!shown || !enabled) return null;
  return (
    <div ref={captionRef} className={`cinema-stage-caption is-chapter-shot${compact ? ' is-compact' : ''}`} style={{ top: `${slot * 100}%` }} data-kind={pending ? 'next' : 'arrival'} aria-live="polite">
      <span className="cinema-stage-ref">{shown.ref}</span>
      <span className="cinema-stage-place">{shown.place}</span>
      <span className="cinema-stage-note">{shown.note}</span>
    </div>
  );
}
