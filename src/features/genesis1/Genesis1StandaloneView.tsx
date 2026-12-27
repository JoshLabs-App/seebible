/**
 * 《创世记》第 1 章 · 独立全屏三维互动圣殿视图（供 /creation、主界面「创世之前」与 ?sandbox=creation 共用）
 *
 * 完整闭环：
 * - 顶栏：返回主世界、九幕受造导览胶囊（CreationStepRail）、程序化圣殿声景开关、希伯来原文考据抽屉
 * - 中央全屏：Three.js 创世互动世界（单指环绕触水、双指无极推拉平移、6-10s 渐进生长动画、24h 日月拨盘）
 * - 底栏：100% 复用全应用唯一读经播放器 StagePlayBar + useChapterPlayback（D-5 / D-6 / D-313）
 */

import '../../styles/seamless/stage-play.css';
import '../../styles/seamless/explore-catalog.css';

import { useEffect, useRef, useState } from 'preact/hooks';
import type { BookChapterPicker as BookChapterPickerType } from '../../components/BookChapterPicker';
import { CreationStepRail } from '../../components/CreationStepRail';
import { GenesisCreationCanvas } from '../../components/GenesisCreationCanvas';
import { IosSheet } from '../../components/IosSheet';
import { SfIcon } from '../../components/SfIcons';
import { StagePlayBar } from '../../components/StagePlayBar';
import { OT_LAW_HISTORY_BOOKS } from '../../data/books/otLawHistory';
import {
  GENESIS1_STUDY_NOTES,
  GENESIS1_VERSES,
  getGenesis1ActByVerse,
} from '../../data/genesis1InteractiveSpec';
import type { Genesis1WorldEngine } from '../../engine/genesis1/Genesis1WorldEngine';
import { useChapterPlayback } from '../../hooks/useChapterPlayback';
import type { AskBibleVerseRow } from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';

const GENESIS_BOOK = OT_LAW_HISTORY_BOOKS[0];
const GENESIS1_VERSE_ROWS: readonly AskBibleVerseRow[] = GENESIS1_VERSES.map((v) => ({
  verse: v.verse,
  text: v.text,
}));

export interface Genesis1StandaloneViewProps {
  onBack: () => void;
  initialVerse?: number;
}

export function Genesis1StandaloneView({ onBack, initialVerse = 1 }: Genesis1StandaloneViewProps) {
  const [verse, setVerse] = useState<number>(() => Math.max(1, Math.min(31, initialVerse)));
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [textExpanded, setTextExpanded] = useState<boolean>(false);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [PickerComp, setPickerComp] = useState<typeof BookChapterPickerType | null>(null);
  const [cameraModified, setCameraModified] = useState<boolean>(false);
  const engineRef = useRef<Genesis1WorldEngine | null>(null);

  const navigateToBookChapter = (bookId: string, ch: number) => {
    if (bookId === 'gen' && ch === 1) {
      setPickerOpen(false);
      return;
    }
    window.location.href = `/?seamless=1&book=${encodeURIComponent(bookId)}&chapter=${ch}`;
  };

  const playback = useChapterPlayback(GENESIS_BOOK, 1, GENESIS1_VERSE_ROWS, (delta) => {
    if (delta > 0) {
      navigateToBookChapter('gen', 2);
    }
  });

  const activeAct = getGenesis1ActByVerse(verse);
  const activeVerseObj = GENESIS1_VERSES[verse - 1] ?? GENESIS1_VERSES[0];

  // 朗读推进时自动同步当前节号与受造幕次
  useEffect(() => {
    if (playback.activeVerse !== null) {
      const clamped = Math.max(1, Math.min(31, playback.activeVerse));
      setVerse((prev) => (prev === clamped ? prev : clamped));
    }
  }, [playback.activeVerse]);

  // 按需懒加载书卷选章弹窗
  useEffect(() => {
    if (!pickerOpen || PickerComp) return;
    let alive = true;
    void import('../../components/BookChapterPicker').then((mod) => {
      if (alive) setPickerComp(() => mod.BookChapterPicker);
    });
    return () => {
      alive = false;
    };
  }, [pickerOpen, PickerComp]);

  // 挂载确定性 window.renderAt(1, verse) 无头截图钩子
  useEffect(() => {
    const prevRenderAt = window.renderAt;
    window.renderAt = (ch: number, v: number) => {
      const clamped = Math.max(1, Math.min(31, Math.round(v || ch || 1)));
      setVerse(clamped);
      engineRef.current?.renderAt(clamped);
    };
    return () => {
      window.renderAt = prevRenderAt;
    };
  }, []);

  const jumpToVerse = (nextVerse: number, seekAudio = true) => {
    const clamped = Math.max(1, Math.min(31, nextVerse));
    setVerse(clamped);
    if (seekAudio) {
      playback.seekToVerse(clamped);
    }
  };

  return (
    <section className="gen1-standalone-shell" aria-label="创世记第一章三维互动圣殿">
      <GenesisCreationCanvas
        visible
        verse={verse}
        playing={playback.playing}
        standalone
        onCameraModifiedChange={setCameraModified}
        onEngineReady={(eng) => {
          engineRef.current = eng;
          if (eng) setSoundOn(eng.isSoundEnabled());
        }}
      />

      {/* 顶栏：返回 + 章节铭牌 + 声景开关 + 考据入口 + 九幕受造步序条 */}
      <header className="gen1-standalone-header">
        <div className="gen1-standalone-toprow">
          <div className="gen1-top-cluster">
            <button
              type="button"
              className="gen1-icon-circle"
              aria-label="返回圣经世界"
              onClick={() => {
                triggerHaptic('light');
                onBack();
              }}
            >
              <SfIcon name="chevron-left" size={22} />
            </button>

            <div className="gen1-title-pill">
              <span className="gen1-title-main">创世记 · 第一章</span>
              <span className="gen1-title-sub">{activeAct.dayBadge}</span>
            </div>
          </div>

          <div className="gen1-top-cluster">
            <button
              type="button"
              className={`gen1-icon-circle${soundOn ? ' is-gold' : ''}`}
              aria-label={soundOn ? '关闭创世环境声景' : '开启创世环境声景'}
              aria-pressed={soundOn}
              onClick={() => {
                triggerHaptic('selection');
                const next = engineRef.current?.toggleSound() ?? !soundOn;
                setSoundOn(next);
              }}
            >
              <SfIcon name={soundOn ? 'volume' : 'volume-off'} size={20} />
            </button>

            <button
              type="button"
              className="gen1-icon-circle is-gold"
              aria-label="打开希伯来原文与受造考据"
              onClick={() => {
                triggerHaptic('selection');
                setSheetOpen(true);
              }}
            >
              <SfIcon name="book-open" size={20} />
            </button>
          </div>
        </div>

        <CreationStepRail
          verse={verse}
          cosmicDark
          onSelectVerse={(v) => jumpToVerse(v)}
          ariaLabel="创世记第一章九幕受造互动导览"
        />
      </header>

      {/* 底栏：100% 复用 AskBible 同款全局唯一读经播放坞 StagePlayBar */}
      <StagePlayBar
        book={GENESIS_BOOK}
        chapter={1}
        verseNo={verse}
        verseText={activeVerseObj.text}
        loading={false}
        loadFailed={false}
        playing={playback.playing}
        onTogglePlay={playback.toggle}
        onStepChapter={(delta) => {
          if (delta > 0) navigateToBookChapter('gen', 2);
        }}
        onOpenPicker={() => setPickerOpen(true)}
        textExpanded={textExpanded}
        onToggleTextExpanded={() => setTextExpanded((v) => !v)}
        verses={GENESIS1_VERSE_ROWS}
        activeVerseNo={verse}
        onPickVerse={(v) => jumpToVerse(v)}
        onScrollVerse={(v) => jumpToVerse(v, false)}
        takenOver={cameraModified}
        onResumeDirector={() => engineRef.current?.resetCameraToActDefault()}
      />

      {pickerOpen && PickerComp && (
        <PickerComp
          currentBookId="gen"
          currentChapter={1}
          onPick={(bookId, ch) => navigateToBookChapter(bookId, ch)}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {/* iOS 原生底部抽屉：希伯来原文与受造时序考据 */}
      {sheetOpen && (
        <IosSheet
          onClose={() => setSheetOpen(false)}
          title="创世记第一章 · 原文与受造考据"
          ariaLabel="创世记第一章原文与受造考据"
        >
          <div className="gen1-sheet-body">
            <article className="gen1-note-card">
              <div className="gen1-note-meta">
                <span>{activeAct.dayBadge} · 当前幕防穿帮红线</span>
                <span>{activeAct.hebrewTranslit}</span>
              </div>
              <h4 className="gen1-note-title">{activeAct.title}</h4>
              <p className="gen1-note-text">{activeAct.absenceGuard}</p>
              <p className="gen1-note-text">{activeVerseObj.note}</p>
            </article>

            {GENESIS1_STUDY_NOTES.map((note) => (
              <article key={note.id} className="gen1-note-card">
                <div className="gen1-note-meta">
                  <span>{note.tag} · {note.certainty}</span>
                  <span>{note.scriptureRef}</span>
                </div>
                <h4 className="gen1-note-title">{note.title}</h4>
                <p className="gen1-note-text">{note.body}</p>
              </article>
            ))}
          </div>
        </IosSheet>
      )}
    </section>
  );
}
