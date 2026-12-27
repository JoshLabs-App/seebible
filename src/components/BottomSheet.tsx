/**
 * 苹果原生手感三段阻尼资料抽屉（Bottom Sheet）
 * 支持三段吸附：peek（仅露底栏胶囊，全屏逛 3D 山川）↔ half（边看山川边滑资料）↔ full（深读查考）
 * 120Hz GPU translate3d 跟手拖拽，并实时通知 Three.js 调整相机视口偏移。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import type { ArchaeologicalCertainty } from '../cartridges/types';
import {
  buildAskBibleReadUrl,
  fetchAskBibleChapterVerses,
  type AskBibleVerseRow,
  findBookSpec,
  toUsfmCode,
} from '../utils/askbibleBridge';
import {
  activeCartridge,
  activeTab,
  altarStonesBuilt,
  athensAltarFocused,
  creationDayStep,
  currentAct,
  currentVerseCue,
  currentVerseNum,
  exodusNightFire,
  galileeStormCalm,
  isPlayingAudio,
  bibleBooksPanelOpen,
  audioErrorMsg,
  patmosLampsLit,
  rankOrderState,
  selectedLandmarkId,
  sevenBowsCount,
  sheetSnap,
  templeGloryActive,
  type SheetSnap,
} from '../state/worldSignals';
import { i18n, pickLocaleText } from '../i18n';
import { SfIcon } from './SfIcons';
import { StagePlayBar } from './StagePlayBar';
import { BIBLE_BOOKS_66 } from '../data/bibleBooks66';
import '../styles/seamless/stage-play.css';

interface BottomSheetProps {
  onSelectVerse: (verseNum: number) => void;
  onFlyToLandmark: (landmarkId: string) => void;
  onTogglePlay: () => void;
  onToggleRanks: () => void;
  onStepBow: () => void;
  onBuildAltarStone: () => void;
  onStepCreationDay: () => void;
  onToggleExodusPillar: () => void;
  onToggleTempleGlory: () => void;
  onToggleGalileeStorm: () => void;
  onStepGalileeBoat: () => void;
  onToggleAthensAltar: () => void;
  onTogglePatmosLamps: () => void;
  onSheetRatioChange: (ratio: number) => void;
  embedMode?: boolean;
}

const SNAP_TRANSLATE_PCT: Record<SheetSnap, number> = {
  peek: 81, // 露出约 19%（约 126px 底部主控条）
  half: 52, // 露出约 48%（上世界 · 下资料黄金比例）
  full: 6, // 露出 94% 沉浸深读
};

const CERTAINTY_CLS: Record<ArchaeologicalCertainty, string> = {
  certain: 'cert-certain',
  mainstream: 'cert-mainstream',
  debated: 'cert-debated',
};

export function BottomSheet({
  onSelectVerse,
  onFlyToLandmark,
  onTogglePlay,
  onToggleRanks,
  onStepBow,
  onBuildAltarStone,
  onStepCreationDay,
  onToggleExodusPillar,
  onToggleTempleGlory,
  onToggleGalileeStorm,
  onStepGalileeBoat,
  onToggleAthensAltar,
  onTogglePatmosLamps,
  onSheetRatioChange,
  embedMode = false,
}: BottomSheetProps) {
  const cartridge = activeCartridge.value;
  const act = currentAct.value;
  const verseCue = currentVerseCue.value;
  const snap = sheetSnap.value;
  const tab = activeTab.value;
  const msg = i18n.value;
  // 卡带用 USFM 码（GEN / EXO），书卷表用小写 id（gen / exod）
  const classicBook =
    findBookSpec(cartridge.bookId) ??
    BIBLE_BOOKS_66.find((b) => toUsfmCode(b.id) === cartridge.bookId.toUpperCase()) ??
    null;

  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [fullVersesOpen, setFullVersesOpen] = useState(false);
  const [fullVersesLoading, setFullVersesLoading] = useState(false);
  const [fullVerses, setFullVerses] = useState<AskBibleVerseRow[] | null>(null);
  const startYRef = useRef(0);

  useEffect(() => {
    setFullVersesOpen(false);
    setFullVerses(null);
    setFullVersesLoading(false);
  }, [cartridge.bookId, cartridge.chapter]);

  const handleToggleFullChapter = () => {
    if (fullVersesOpen) {
      setFullVersesOpen(false);
      return;
    }
    setFullVersesOpen(true);
    if (fullVerses) return;
    setFullVersesLoading(true);
    void fetchAskBibleChapterVerses(cartridge.bookId, cartridge.chapter).then((rows) => {
      setFullVerses(rows);
      setFullVersesLoading(false);
    });
  };

  const applySnap = (next: SheetSnap) => {
    sheetSnap.value = next;
    const visibleRatio = next === 'peek' ? 0.16 : next === 'half' ? 0.42 : 0.62;
    onSheetRatioChange(visibleRatio);
  };

  const handlePointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    startYRef.current = e.clientY;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dy = e.clientY - startYRef.current;
    setDragOffsetPx(dy);
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    const dy = dragOffsetPx;
    setDragOffsetPx(0);

    if (Math.abs(dy) < 10) {
      // 轻点把手循环切换 peek / half / full
      applySnap(snap === 'half' ? 'full' : snap === 'full' ? 'peek' : 'half');
      return;
    }

    if (dy < -48) {
      applySnap(snap === 'peek' ? 'half' : 'full');
    } else if (dy > 48) {
      applySnap(snap === 'full' ? 'half' : 'peek');
    }
  };

  const basePct = SNAP_TRANSLATE_PCT[snap];
  const transformStyle = dragging
    ? `translate3d(0, calc(${basePct}% + ${dragOffsetPx}px), 0)`
    : `translate3d(0, ${basePct}%, 0)`;

  const renderInteractiveBanner = () => {
    if (!act.interactive) return null;
    const { kind } = act.interactive;

    if (kind === 'arrange_ranks') {
      const isScripture = rankOrderState.value === 'scripture';
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="hand-tap" size={14} />
              <span>创 33:2 · 三列家眷纵深站位</span>
            </div>
            <div className="interactive-desc">
              {isScripture
                ? '当前正序：使女四子最前 · 利亚居中 · 拉结与约瑟护在尽后头'
                : '已调换对比：若将拉结约瑟置前，便与经文记述雅各防备心理相反'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onToggleRanks}>
            {isScripture ? '试调换顺序' : '还原经文阵位'}
          </button>
        </div>
      );
    }

    if (kind === 'seven_bows') {
      const count = sevenBowsCount.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="hand-tap" size={14} />
              <span>
                {count >= 7
                  ? '创 33:4 · 七拜礼成，以扫飞奔抱颈同哭'
                  : `创 33:3 · 越众向前一连七次俯伏（${count} / 7）`}
              </span>
            </div>
            <div className="interactive-desc">
              {count >= 7
                ? '礼物尚未送达，哥哥四个主动拥抱动作已推翻整夜算计'
                : '点按沙盘中的雅各或右侧按钮，陪微跛的他走向兄长'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onStepBow}>
            {count >= 7 ? '再演一遍历程' : '向前俯伏一拜'}
          </button>
        </div>
      );
    }

    if (kind === 'build_altar') {
      const stones = altarStonesBuilt.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>
                {stones >= 5
                  ? '创 33:20 · 「伊利伊罗伊以色列」原石坛已立'
                  : `创 33:20 · 示剑城东垒石筑坛（${stones} / 5 块原石）`}
              </span>
            </div>
            <div className="interactive-desc">
              {stones >= 5
                ? '首次以新名「以色列」称神；但许愿的伯特利仍在南方山脊等他'
                : '点按示剑城东圆坛基座或右侧按钮，垒起未凿原石'}
            </div>
          </div>
          <button
            type="button"
            className="btn-primary-sm"
            onClick={onBuildAltarStone}
            disabled={stones >= 5}
          >
            {stones >= 5 ? '已立坛称名' : '垒上一块原石'}
          </button>
        </div>
      );
    }

    if (kind === 'creation_day') {
      const day = creationDayStep.value;
      const dayLabels = [
        '第 0 日 · 创世之前渊面黑暗（无陆地无星辰）',
        '第 1 日 · 「要有光」太初圣光破开深渊',
        '第 2 日 · 诸水之间造出穹苍',
        '第 3 日 · 旱地显露、青草与果树生出',
        '第 4 日 · 日、月与众星首次摆列穹苍',
        '第 5 日 · 飞鸟翱翔天空与水中滋生',
        '第 6 日 · 万物造齐，神看一切所造都甚好',
      ];
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>创 1 章 · {dayLabels[day]}</span>
            </div>
            <div className="interactive-desc">
              严格按《创世记》1 章受造次序逐日显现，绝不提前出现尚未受造之物
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onStepCreationDay}>
            {day >= 6 ? '回到第 0 日渊面黑暗' : `进入第 ${day + 1} 日`}
          </button>
        </div>
      );
    }

    if (kind === 'pillar_cloud_fire') {
      const isNight = exodusNightFire.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name={isNight ? 'moon' : 'sun'} size={14} />
              <span>
                {isNight
                  ? '出 40:38 · 西奈星夜火柱照亮十二支派营盘'
                  : '出 40:38 · 西奈白昼洁白云柱停于会幕之上'}
              </span>
            </div>
            <div className="interactive-desc">
              点击会幕或右侧按钮，实时切换出埃及旷野昼间云柱与夜间火柱同在
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onToggleExodusPillar}>
            {isNight ? '切回白昼云柱' : '切换夜间火柱'}
          </button>
        </div>
      );
    }

    if (kind === 'temple_glory') {
      const on = templeGloryActive.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>
                {on
                  ? '王上 8:10–11 · 耶和华荣光云彩充满所罗门圣殿'
                  : '王上 8:6 · 利未祭司抬约柜入至圣所'}
              </span>
            </div>
            <div className="interactive-desc">
              {on
                ? '温暖云彩环绕摩利亚山圣殿高台，祭司不能站立供职'
                : '点击圣殿或右侧按钮，见证约柜安放后荣光云彩充满圣殿'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onToggleTempleGlory}>
            {on ? '收起荣光云雾' : '见证荣光充满'}
          </button>
        </div>
      );
    }

    if (kind === 'seven_lampstands') {
      const lit = patmosLampsLit.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>
                {lit
                  ? '启 21:1–5 · 七金灯台明照爱琴海，新天新地晨曦破晓'
                  : '启 1:12 · 拔摩海岛暮色与亚细亚七座金灯台'}
              </span>
            </div>
            <div className="interactive-desc">
              {lit
                ? '「看哪，我将一切都更新了」——与创世记第一章「要有光」首尾合璧'
                : '点击七金灯台或右侧按钮，点亮七灯遥望亚细亚七教会与新耶路撒冷'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onTogglePatmosLamps}>
            {lit ? '回到海岛暮色' : '点亮七灯迎破晓'}
          </button>
        </div>
      );
    }

    if (kind === 'sail_galilee') {
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="compass" size={14} />
              <span>可 4:35 · 乘第一世纪加利利渔舟渡湖</span>
            </div>
            <div className="interactive-desc">
              轻触湖中木舟或右侧按钮，从迦百农黑石渔港驶向裂谷湖心
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onStepGalileeBoat}>
            扬帆推进航程
          </button>
        </div>
      );
    }

    if (kind === 'calm_storm') {
      const isCalm = galileeStormCalm.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>
                {isCalm
                  ? '可 4:39 · 「住了吧！静了吧！」风止海平'
                  : '可 4:37 · 戈兰冷风急坠，加利利海骤起暴风'}
              </span>
            </div>
            <div className="interactive-desc">
              {isCalm
                ? '镜面碧波映照湖岸；可点击右侧重演骤起暴风再体验一句话止息风浪'
                : '怒涛拍打木舟，点击右侧宣读「住了吧！静了吧！」平息狂风'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onToggleGalileeStorm}>
            {isCalm ? '重演骤起暴风' : '住了吧！静了吧！'}
          </button>
        </div>
      );
    }

    if (kind === 'areopagus_altar') {
      const focused = athensAltarFocused.value;
      return (
        <div className="interactive-banner">
          <div className="interactive-info">
            <div className="interactive-title">
              <SfIcon name="sparkles" size={14} />
              <span>
                {focused
                  ? '徒 17:24 · 抬头对照高耸帕特农神庙与穹苍造物主'
                  : '徒 17:23 · 亚略巴古「未识之神」雕石方坛'}
              </span>
            </div>
            <div className="interactive-desc">
              {focused
                ? '「创造宇宙和其中万物的神，既是天地的主，就不住人手所造的殿」'
                : '点击石坛或右侧按钮，以保罗第一视角仰望卫城神庙与天地苍穹'}
            </div>
          </div>
          <button type="button" className="btn-primary-sm" onClick={onToggleAthensAltar}>
            {focused ? '回到石坛近景' : '仰望卫城与苍穹'}
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <section
      className={`bottom-sheet${dragging ? ' is-dragging' : ''}`}
      style={{ transform: transformStyle }}
      aria-label="经文伴读与地理考据抽屉"
    >
      <div
        className="sheet-grab-area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className="sheet-handle-bar" />
        <div className="sheet-header-row">
          <div className="sheet-title-group">
            <h1 className="sheet-main-title">
              {cartridge.bookName} {msg.common.chapterUnit(cartridge.chapter)} · {cartridge.title}
            </h1>
            <p className="sheet-sub-caption">
              {act.shortLabel} ({act.versesLabel}) · {act.tagline}
            </p>
          </div>
        </div>
        {!embedMode && classicBook && (
          <StagePlayBar
            book={classicBook}
            chapter={cartridge.chapter}
            verseNo={null}
            verseText={null}
            loading={false}
            loadFailed={false}
            playing={isPlayingAudio.value}
            onTogglePlay={onTogglePlay}
            onOpenPicker={() => {
              bibleBooksPanelOpen.value = true;
            }}
            onOpenText={() => undefined}
            takenOver={false}
            onResumeDirector={() => undefined}
            overText
            inline
          />
        )}
        {audioErrorMsg.value && (
          <p className="audio-error-hint" role="status">
            {audioErrorMsg.value}
          </p>
        )}
      </div>

      <div className="drawer-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scripture'}
          className={`drawer-tab-btn${tab === 'scripture' ? ' is-active' : ''}`}
          onClick={() => {
            activeTab.value = 'scripture';
            if (snap === 'peek') applySnap('half');
          }}
        >
          <SfIcon name="book-open" size={15} />
          <span>{msg.sheet.tabs.scripture}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'study'}
          className={`drawer-tab-btn${tab === 'study' ? ' is-active' : ''}`}
          onClick={() => {
            activeTab.value = 'study';
            if (snap === 'peek') applySnap('half');
          }}
        >
          <SfIcon name="sparkles" size={15} />
          <span>{msg.sheet.tabs.study}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'landmarks'}
          className={`drawer-tab-btn${tab === 'landmarks' ? ' is-active' : ''}`}
          onClick={() => {
            activeTab.value = 'landmarks';
            if (snap === 'peek') applySnap('half');
          }}
        >
          <SfIcon name="mountain" size={15} />
          <span>{msg.sheet.tabs.landmarks}</span>
        </button>
      </div>

      <div className="sheet-scroll-body">
        {tab === 'scripture' && (
          <div>
            <div className="verse-list">
              {cartridge.verses.map((v) => {
                const active = v.verse === currentVerseNum.value;
                return (
                  <button
                    key={v.verse}
                    type="button"
                    className={`verse-row${active ? ' is-active' : ''}`}
                    onClick={() => onSelectVerse(v.verse)}
                  >
                    <span className="verse-num">{v.verse}</span>
                    <span>{v.text}</span>
                  </button>
                );
              })}
            </div>
            {renderInteractiveBanner()}

            {!embedMode && (
              <div className="askbible-read-strip">
                <div className="askbible-read-strip-copy">
                  <strong>AskBible.me · {pickLocaleText('Full Scripture', '完整经文')}</strong>
                  <span>
                    {cartridge.bookName} {msg.common.chapterUnit(cartridge.chapter)} ·{' '}
                    {pickLocaleText('Full text & quiet reading', '和合本原文与安静读经')}
                  </span>
                </div>
                <div className="askbible-read-strip-actions">
                  <button
                    type="button"
                    className="fly-link-btn"
                    onClick={handleToggleFullChapter}
                  >
                    <SfIcon name="book-open" size={13} />
                    <span>
                      {fullVersesOpen ? msg.sheet.collapseFullChapter : msg.sheet.fullChapterRead}
                    </span>
                  </button>
                  <a
                    className="fly-link-btn"
                    href={buildAskBibleReadUrl(
                      cartridge.bookId,
                      cartridge.chapter,
                      msg.locale === 'en' ? 'en' : 'zh-CN',
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{msg.sheet.openInAskBible}</span>
                    <SfIcon name="chevron-right" size={13} />
                  </a>
                </div>
              </div>
            )}

            {fullVersesOpen && (
              <div className="askbible-full-chapter">
                {fullVersesLoading ? (
                  <p className="askbible-full-chapter-status">
                    {pickLocaleText('Loading chapter text from AskBible.me...', '正在从 AskBible.me 载入本章和合本经文…')}
                  </p>
                ) : fullVerses && fullVerses.length > 0 ? (
                  <div className="askbible-full-chapter-list">
                    {fullVerses.map((row) => (
                      <p key={row.verse} className="askbible-full-verse">
                        <span className="verse-num">{row.verse}</span>
                        <span>{row.text}</span>
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="askbible-full-chapter-status">
                    {pickLocaleText(
                      'Offline or AskBible.me unreachable. Tap "Read on AskBible" on the right.',
                      '当前离线或暂未连上 AskBible.me，可点右侧「去 AskBible 细读」查看完整经文。',
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'study' && (
          <div className="study-cards-grid">
            <div className="scene-fact-bar">
              <strong>{pickLocaleText(`Verse ${verseCue.verse} Scene Fact:`, `第 ${verseCue.verse} 节现场实况：`)}</strong>
              {verseCue.sceneFact}
            </div>
            {cartridge.studyCards.map((card) => {
              const certCls = CERTAINTY_CLS[card.certainty];
              const certLabel = msg.common.certainty[card.certainty];
              return (
                <article key={card.id} className="study-card">
                  <div className="study-card-top">
                    <span className="study-cat-tag">
                      {card.categoryLabel} · {card.verses}
                    </span>
                    <span className={`cert-badge ${certCls}`}>
                      <span className="cert-dot" />
                      <span>{certLabel}</span>
                    </span>
                  </div>
                  <h2 className="study-card-title">{card.title}</h2>
                  {card.hebrewTerm && (
                    <div className="hebrew-box">
                      <span className="hebrew-word" dir="rtl">
                        {card.hebrewTerm}
                      </span>
                      <span className="hebrew-meta">
                        {card.hebrewTranslit} — {card.hebrewMeaning}
                      </span>
                    </div>
                  )}
                  <p className="study-insight">{card.oneLineInsight}</p>
                  <p className="study-detail">{card.detail}</p>
                  <div className="study-footer">
                    <span>{card.crossRef}</span>
                    <button
                      type="button"
                      className="fly-link-btn"
                      onClick={() => onFlyToLandmark(card.focusLandmarkId)}
                    >
                      <SfIcon name="map-pin" size={13} />
                      <span>{msg.sheet.flyToLandmark}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {tab === 'landmarks' && (
          <div className="study-cards-grid">
            {cartridge.landmarks.map((lm) => {
              const certCls = CERTAINTY_CLS[lm.certainty];
              const certLabel = msg.common.certainty[lm.certainty];
              const isSel = lm.id === selectedLandmarkId.value;
              return (
                <article key={lm.id} className="study-card">
                  <div className="study-card-top">
                    <span className="study-cat-tag">
                      {msg.sheet.elevationLabel(lm.elevationMeters)} · {lm.biblicalAnchor}
                    </span>
                    <span className={`cert-badge ${certCls}`}>
                      <span className="cert-dot" />
                      <span>{certLabel}</span>
                    </span>
                  </div>
                  <h2 className="study-card-title">{lm.name}</h2>
                  <p className="study-insight">{lm.hebrewSub}</p>
                  <p className="study-detail">{lm.summary}</p>
                  <div className="study-footer">
                    <span>{pickLocaleText('Site:', '考古遗址：')} {lm.modernSite}</span>
                    <button
                      type="button"
                      className="fly-link-btn"
                      onClick={() => onFlyToLandmark(lm.id)}
                    >
                      <SfIcon name="compass" size={13} />
                      <span>
                        {isSel
                          ? pickLocaleText('Focused', '当前聚焦')
                          : msg.sheet.flyToLandmark}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
