/**
 * 博物馆「宇宙天文馆」（事项 243 · T5a，动态懒加载，从博物馆首页的入口或搜索打开）。
 * 馆首页：一句经文与来源说明、第一排「最新」（latest 为 true 的几张，新到旧，带「新」字标）、
 * 「星云与恒星诞生」「星系与深空」两区（按记录的 category，每区封面一节现有经文）。点一张是讲解卡（CosmosExhibitCard）。
 * 记录在 public/data/packs/cosmos/exhibits.json，缩略图与屏幕图在 R2 公开桶；这个包点开才下载，不进首屏、不进博物馆预载。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CosmosKindTag } from '../../components/CosmosKindTag';
import { SfIcon } from '../../components/SfIcons';
import {
  COSMOS_SECTIONS,
  exhibitsOfSection,
  latestExhibits,
  loadCosmosExhibits,
  type CosmosExhibit,
} from '../../data/cosmos/cosmosExhibits';
import { JOURNEY_VERSES, type JourneyVerseId } from '../../data/cosmicJourney/verses';
import type { CosmosKind } from '../../data/cosmosKinds';
import { RAIL_FLY_FROM_START, requestRailHandoff, setRailSpaceEntry } from '../../state/scaleRailHandoff';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/museum-catalog.css';
import '../../styles/seamless/museum-home.css';
import '../../styles/seamless/cosmos-hall.css';
import { CosmosExhibitCard, isZhLocale, L } from './CosmosExhibitCard';
import { ShelfHead } from './MuseumTiles';

const KIND_OF_TYPE: Record<CosmosExhibit['type'], CosmosKind> = { 实拍: 'photo', 合成: 'synthetic', 构想: 'artist' };

/** 馆里和首页搜索共用的一张小卡：缩略图、画面角落的类型小标签、「新」字标、中英名 */
export function CosmosTile({ e, onOpen, isNew }: { e: CosmosExhibit; onOpen: (id: string) => void; isNew?: boolean }) {
  const zh = isZhLocale();
  return (
    <button
      type="button"
      className="mh-card cosmos-tile"
      onClick={() => {
        triggerHaptic('light');
        onOpen(e.id);
      }}
    >
      <span className="mh-card-pic cosmos-tile-pic">
        <img src={e.images.thumb} alt="" width={e.files.thumb.width} height={e.files.thumb.height} loading="lazy" decoding="async" />
        <span className="cosmos-pic-tag">
          <CosmosKindTag kind={KIND_OF_TYPE[e.type]} note={e.processing} />
        </span>
        {isNew && <span className="cosmos-new">{L('新', 'New')}</span>}
      </span>
      <strong>{zh ? e.title.zh : e.title.en}</strong>
      <span className="mh-sub" lang={zh ? 'en' : 'zh-CN'}>
        {zh ? e.title.en : e.title.zh}
      </span>
    </button>
  );
}

function Verse({ id }: { id: JourneyVerseId }) {
  const v = JOURNEY_VERSES[id];
  const zh = isZhLocale();
  return (
    <blockquote className="mh-verse cosmos-verse">
      {(zh ? v.linesZh : v.linesEn).map((line) => (
        <span key={line} className="cosmos-verse-line">
          {line}
        </span>
      ))}
      <cite>{zh ? v.refZh : v.refEn}</cite>
    </blockquote>
  );
}

interface CosmosHallProps {
  onBack: () => void;
  /** 从搜索结果点进来时直接开这一张 */
  initialExhibitId?: string;
  /** 「飞到这里」（T6）：给了才对路线上带 journey 的几张出按钮；点后交给太空（关掉博物馆、进太空、落到 journey.level） */
  onEnterDeepSpace?: () => void;
  /** 页脚「图片与数据来源」：打开来源页（T7） */
  onOpenSources?: () => void;
}

/** 点「飞到这里」与「从地球出发，自动飞行」：记下进太空后要飞去的层级（等于 RAIL_FLY_FROM_START 就是从地球起全程飞），再走与拉杆相同的交接；飞行界面层挂上后按时间加速真飞过去、到了接着飞（T9）。这里不引 state/cosmicJourney（与界面层共用会多拆出一个首屏文件） */
function flyToJourneyLevel(level: number, enter: () => void): void {
  requestRailHandoff('space', () => {
    setRailSpaceEntry(level, true);
    enter();
  });
}

export function CosmosHall({ onBack, initialExhibitId, onEnterDeepSpace, onOpenSources }: CosmosHallProps) {
  const [items, setItems] = useState<CosmosExhibit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(initialExhibitId ?? null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const load = () => {
    setFailed(false);
    loadCosmosExhibits().then(setItems, () => setFailed(true));
  };
  useEffect(load, []);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [currentId]);
  useEffect(() => setCurrentId(initialExhibitId ?? null), [initialExhibitId]);

  const current = items?.find((e) => e.id === currentId) ?? null;
  const latest = items ? latestExhibits(items) : [];
  const zh = isZhLocale();

  return (
    <div
      className="museum-modal-scroll"
      ref={scrollRef}
      // 按下「飞到这里」/「从地球出发」的瞬间就开始取地球贴图（T9 补做：冷缓存下不先黑几秒）
      onPointerDownCapture={(e) => {
        if ((e.target as HTMLElement).closest?.('.cosmos-fly')) void import('../shell/deepSpaceEarthWarm').then((m) => m.prefetchEarthNow(), () => undefined);
      }}
    >
      <header className="museum-modal-topbar">
        <button
          type="button"
          className="museum-back-btn"
          onClick={() => {
            triggerHaptic('selection');
            if (current) setCurrentId(null);
            else onBack();
          }}
        >
          <SfIcon name="chevron-left" size={16} />
          <span>{current ? L('宇宙天文馆', 'Observatory') : L('博物馆', 'Museum')}</span>
        </button>
        <span className="museum-modal-topbar-title">{current ? (zh ? current.title.zh : current.title.en) : L('宇宙天文馆', 'Cosmic Observatory')}</span>
        <span className="cosmos-topbar-spacer" aria-hidden="true" />
      </header>

      <section className="mh-wrap cosmos-wrap" aria-label={L('宇宙天文馆', 'Cosmic Observatory')}>
        {failed && (
          <div className="museum-state-box">
            <p>{L('天文馆资料暂时打不开。', 'The observatory could not be loaded.')}</p>
            <button type="button" className="archaeology-site-btn" onClick={load}>
              {L('再试一次', 'Try again')}
            </button>
          </div>
        )}
        {!items && !failed && <p className="museum-state-box">{L('正在打开天文馆…', 'Opening the observatory…')}</p>}

        {items && current && <CosmosExhibitCard
            exhibit={current}
            onFlyHere={onEnterDeepSpace && current.journey ? () => flyToJourneyLevel(current.journey!.level, onEnterDeepSpace) : undefined}
          />}

        {items && !current && (
          <>
            <article className="cosmos-intro">
              <Verse id="ps19_1" />
              <p className="cosmos-intro-note">
                {L(
                  '这里的照片来自 NASA、ESA、韦伯、哈勃等官方发布，署名与授权写在每张照片的说明里。本应用不是这些机构的官方产品，也没有得到它们的背书。',
                  'These photographs come from official releases by NASA, ESA, Webb, Hubble and others; credit and licence are on every photo. This app is not an official product of these organisations and is not endorsed by them.',
                )}
              </p>
              {onEnterDeepSpace && (
                <button
                  type="button"
                  className="archaeology-site-btn is-primary cosmos-fly"
                  onClick={() => {
                    triggerHaptic('light');
                    flyToJourneyLevel(RAIL_FLY_FROM_START, onEnterDeepSpace);
                  }}
                >
                  <SfIcon name="compass" size={13} />
                  <span>{L('从地球出发，自动飞行', 'Fly from Earth, automatically')}</span>
                </button>
              )}
            </article>

            <section className="mh-shelf" aria-label={L('最新', 'Latest')}>
              <ShelfHead title={L('最新', 'Latest')} sub={L('官方刚发布的照片，新的在前', 'Newly released, newest first')} />
              <div className="mh-row">
                {latest.map((e) => (
                  <CosmosTile key={e.id} e={e} isNew onOpen={setCurrentId} />
                ))}
              </div>
            </section>

            {COSMOS_SECTIONS.map((sec) => {
              const rows = exhibitsOfSection(items, sec.categories);
              if (!rows.length) return null;
              return (
                <section key={sec.id} className="mh-shelf" aria-label={L(sec.zh, sec.en)}>
                  <ShelfHead title={L(sec.zh, sec.en)} sub={L(`${rows.length} 张`, `${rows.length} photos`)} />
                  <Verse id={sec.verse} />
                  <div className="mh-grid is-cards cosmos-grid">
                    {rows.map((e) => (
                      <CosmosTile key={e.id} e={e} isNew={e.latest} onOpen={setCurrentId} />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
        {items && (
          <footer className="cosmos-hall-foot">
            {onOpenSources && (
              <button
                type="button"
                className="cosmos-sources-link"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenSources();
                }}
              >
                <span>{L('图片与数据来源', 'Image and data credits')}</span>
                <SfIcon name="chevron-right" size={14} />
              </button>
            )}
          </footer>
        )}
      </section>
    </div>
  );
}
