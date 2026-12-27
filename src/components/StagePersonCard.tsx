/**
 * 舞台人物浮动详卡：点 3D 立牌或地图人物名弹出。
 * 融合 AskBible 人物神学导读、核心经文（支持就地展开和合本原文与跨卷跳转）、
 * 圣经世界足迹/金句与当前书卷分幕出场（同一份经文分幕索引，不另存）。
 */

import '../styles/seamless/person-card.css';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ArchaeologicalCertainty } from '../cartridges/types';
import type { BookBeats } from '../data/beats/types';
import { getPersonVariants } from '../data/personAssets';
import { usePersonCardProfile } from '../hooks/usePersonCardProfile';
import { resolveAssetUrl } from '../utils/assetUrl';
import { triggerHaptic } from '../utils/nativeBridge';
import { PersonArtifactRows } from './LinkedRows';
import { PersonScriptureRefItem } from './PersonScriptureRefItem';
import { SfIcon } from './SfIcons';
import '../styles/ios-sheet.css'; // 右上「完成」键的样式

interface StagePersonCardProps {
  personKey: string;
  bookId: string;
  bookBeats: BookBeats;
  bookName: string;
  /** 出处前缀，如「创」 */
  refPrefix: string;
  /** 可选：这个人此刻的立牌图 */
  spriteUrl?: string;
  /** 立牌用的是时代通用形象，不是这个人的专属画像 */
  genericLook?: boolean;
  onJump: (chapter: number, verse: number, bookId?: string) => void;
  onClose: () => void;
}

const CERTAINTY_LABEL: Record<ArchaeologicalCertainty, string> = {
  certain: '考古确凿',
  mainstream: '主流拟定',
  debated: '两说并陈',
};

export function StagePersonCard({
  personKey,
  bookId,
  bookBeats,
  bookName,
  refPrefix,
  spriteUrl,
  genericLook = false,
  onJump,
  onClose,
}: StagePersonCardProps) {
  const person = bookBeats.people[personKey];
  const { profile, loading } = usePersonCardProfile(personKey, bookId, bookBeats);
  const [tab, setTab] = useState<'theology' | 'appearances'>('theology');

  const assetKey =
    (person as (typeof person & { assetId?: string }) | undefined)?.assetId ??
    person?.spriteId ??
    personKey;

  const variants = useMemo(() => {
    const candidates = [assetKey, personKey, person?.figureId].filter(
      (v): v is string => Boolean(v),
    );
    for (const id of candidates) {
      const list = getPersonVariants(id);
      if (list.length > 0) return list;
    }
    return [];
  }, [assetKey, personKey, person?.figureId]);

  const initialVariantIdx = useMemo(() => {
    if (!spriteUrl || variants.length === 0) return 0;
    const normIncoming = spriteUrl.split('?')[0];
    const idx = variants.findIndex((v) => {
      const resolved = resolveAssetUrl(v.spriteUrl).split('?')[0];
      return resolved === normIncoming || normIncoming.endsWith(v.spriteUrl);
    });
    return idx >= 0 ? idx : 0;
  }, [spriteUrl, variants]);

  const [variantIdx, setVariantIdx] = useState(initialVariantIdx);

  // 切换人物或舞台时刻时同步默认立像阶段，并回到「生平与神学」页签
  useEffect(() => {
    setTab('theology');
    setVariantIdx(initialVariantIdx);
  }, [personKey, bookId, initialVariantIdx]);

  const activeVariant = variants[variantIdx] ?? variants[0] ?? null;
  const displaySpriteUrl = activeVariant
    ? resolveAssetUrl(activeVariant.spriteUrl)
    : spriteUrl;
  const showGenericNotice = genericLook && variants.length === 0;

  // 同一个人改名前后是两个 key（亚伯兰 / 亚伯拉罕），出场要合在一起
  const appearances = useMemo(() => {
    const keys = new Set<string>([personKey]);
    if (person?.figureId) {
      for (const [k, v] of Object.entries(bookBeats.people)) {
        if (v.figureId === person.figureId) keys.add(k);
      }
    }
    const rows: { chapter: number; from: number; to: number; title: string; place: string }[] = [];
    for (const [ch, beats] of Object.entries(bookBeats.chapters)) {
      for (const b of beats) {
        if (b.cast.some((k) => keys.has(k))) {
          rows.push({
            chapter: Number(ch),
            from: b.from,
            to: b.to,
            title: b.title,
            place: b.placeLabel,
          });
        }
      }
    }
    return rows.sort((a, b) => a.chapter - b.chapter || a.from - b.from);
  }, [personKey, person?.figureId, bookBeats]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!person) return null;

  const hasRichTheology = Boolean(
    profile &&
      (profile.theologySummary ||
        profile.keyVerse ||
        profile.scriptureRefs.length > 0 ||
        profile.stops.length > 0),
  );
  const showTabs = hasRichTheology && appearances.length > 0;
  const activeTab = showTabs ? tab : hasRichTheology ? 'theology' : 'appearances';

  const shownBooks = profile?.bookNames.slice(0, 8) ?? [];
  const extraBooks = (profile?.bookNames.length ?? 0) - shownBooks.length;

  // 没有生平专篇的人（如迦流）也要看得到文物，放在出场列表上面
  const artifactRows = <PersonArtifactRows bookId={bookId} personKey={personKey} />;

  return (
    <div className="person-card-scrim" onClick={onClose}>
      <section
        className="person-card"
        role="dialog"
        aria-modal="true"
        aria-label={`${person.zh} 人物资料`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ios-grabber" aria-hidden="true" />
        <header className="person-card-head">
          <div className="person-card-figure-stage" aria-hidden={!displaySpriteUrl}>
            {displaySpriteUrl ? (
              <img
                src={displaySpriteUrl}
                alt={activeVariant ? `${person.zh} · ${activeVariant.label}` : person.zh}
                className={`person-card-figure-img${activeVariant?.lifeStage === 'infant' ? ' is-wide' : ''}`}
              />
            ) : (
              <span className="person-card-figure-fallback">
                <SfIcon name="person" size={34} />
              </span>
            )}
            <span className="person-card-figure-shadow" aria-hidden="true" />
            <span className="person-card-figure-pedestal" aria-hidden="true" />
          </div>
          <div className="person-card-head-main">
            <div className="person-card-head-top">
              <div className="person-card-title">
                <h2>{person.zh}</h2>
                {(profile?.englishName || profile?.originalName || profile?.uStrong) && (
                  <p className="person-card-origin">
                    {profile.englishName && <span>{profile.englishName}</span>}
                    {profile.originalName && (
                      <span className="person-card-hebrew" lang="he">
                        {profile.originalName}
                      </span>
                    )}
                    {profile.uStrong && <span>{profile.uStrong}</span>}
                  </p>
                )}
                {profile && profile.aliases.length > 0 && (
                  <p className="person-card-aliases">又名：{profile.aliases.join('、')}</p>
                )}
              </div>
              <button type="button" className="ios-navbar-done" onClick={onClose}>
                完成
              </button>
            </div>
            {profile &&
              (profile.period || profile.role || profile.lifespan || profile.certainty) && (
                <div className="person-card-chips">
                  {profile.period && <span className="person-card-chip">{profile.period}</span>}
                  {profile.role && <span className="person-card-chip">{profile.role}</span>}
                  {profile.lifespan && <span className="person-card-chip">{profile.lifespan}</span>}
                  {profile.certainty && (
                    <span className={`person-card-chip is-cert-${profile.certainty}`}>
                      {CERTAINTY_LABEL[profile.certainty]}
                    </span>
                  )}
                </div>
              )}
          </div>
        </header>

        {variants.length > 1 && (
          <div className="person-card-variants">
            <div className="person-card-variant-pills" role="group" aria-label="生命阶段与服饰时期">
              {variants.map((v, idx) => (
                <button
                  key={v.variantId}
                  type="button"
                  className={`person-card-variant-pill${idx === variantIdx ? ' is-active' : ''}`}
                  onClick={() => {
                    triggerHaptic('selection');
                    setVariantIdx(idx);
                  }}
                >
                  {v.label}
                </button>
              ))}
            </div>
            {activeVariant?.scripturalAgeNote && (
              <p className="person-card-variant-note">{activeVariant.scripturalAgeNote}</p>
            )}
          </div>
        )}

        {showTabs && (
          <div className="person-card-tabs" role="tablist" aria-label="人物资料切换">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'theology'}
              className={activeTab === 'theology' ? 'is-on' : undefined}
              onClick={() => {
                triggerHaptic('selection');
                setTab('theology');
              }}
            >
              生平与神学
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'appearances'}
              className={activeTab === 'appearances' ? 'is-on' : undefined}
              onClick={() => {
                triggerHaptic('selection');
                setTab('appearances');
              }}
            >
              本卷出场 · {appearances.length}
            </button>
          </div>
        )}

        <div className="person-card-body">
          {showGenericNotice && (
            <p className="person-card-note">
              台上用的是这个时代的通用形象，只表示大致的穿着，不是此人的画像。
            </p>
          )}

          {activeTab === 'theology' ? (
            <>
              {loading && !profile ? (
                <p className="person-card-empty">正在加载人物神学与经文档案…</p>
              ) : (
                <>
                  {(profile?.title || profile?.theologySummary || (profile?.bookNames.length ?? 0) > 0) && (
                    <section className="person-card-block" aria-label="神学定位与生平">
                      {profile?.title && <p className="person-card-kicker">{profile.title}</p>}
                      {profile?.theologySummary && (
                        <p className="person-card-summary">{profile.theologySummary}</p>
                      )}
                      {profile?.secondarySummary && (
                        <p className="person-card-summary-sub">{profile.secondarySummary}</p>
                      )}
                      {profile && profile.writtenBooks.length > 0 && (
                        <div className="person-card-books">
                          <span className="person-card-books-label">所写经卷：</span>
                          {profile.writtenBooks.map((wb) => (
                            <span key={wb} className="person-card-book-pill">
                              {wb}
                            </span>
                          ))}
                        </div>
                      )}
                      {shownBooks.length > 0 && (
                        <div className="person-card-books">
                          <span className="person-card-books-label">关联书卷：</span>
                          {shownBooks.map((bn) => (
                            <span key={bn} className="person-card-book-pill">
                              {bn}
                            </span>
                          ))}
                          {extraBooks > 0 && (
                            <span className="person-card-books-label">等共 {profile?.bookNames.length} 卷</span>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {profile?.keyVerse && (
                    <blockquote className="person-card-quote">{profile.keyVerse}</blockquote>
                  )}

                  {artifactRows}

                  {profile && profile.scriptureRefs.length > 0 && (
                    <section aria-label="核心经文与神学导读">
                      <div className="person-card-section-head">
                        <h3 className="person-card-sub">
                          核心经文与神学导读 · {profile.scriptureRefs.length} 处
                        </h3>
                        <span className="person-card-source-tag">AskBible 人物馆</span>
                      </div>
                      <div className="person-scripture-list">
                        {profile.scriptureRefs.map((refItem) => (
                          <PersonScriptureRefItem
                            key={`${refItem.bookId}-${refItem.chapter}-${refItem.ref}`}
                            item={refItem}
                            onJump={onJump}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {profile && profile.stops.length > 0 && (
                    <section aria-label="生平关键足迹">
                      <div className="person-card-section-head">
                        <h3 className="person-card-sub">生平关键足迹 · {profile.stops.length} 站</h3>
                      </div>
                      <ol className="person-stops-list">
                        {profile.stops.map((stop) => (
                          <li key={`${stop.order}-${stop.placeName}`} className="person-stop-item">
                            <div className="person-stop-top">
                              <span className="person-stop-place">
                                {stop.order}. {stop.placeName} · {stop.eventTitle}
                              </span>
                              <span className="person-stop-ref">{stop.bookRef}</span>
                            </div>
                            <p className="person-stop-detail">{stop.detail}</p>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {!hasRichTheology && !loading && (
                    <p className="person-card-empty">
                      该人物暂无独立神学专篇，可下方直接查看其在本卷各幕的出场。
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              {!hasRichTheology && artifactRows}
              <div className="person-card-section-head">
                <h3 className="person-card-sub">
                  {bookName}里的出场 · 共 {appearances.length} 幕
                </h3>
              </div>
              {appearances.length === 0 ? (
                <p className="person-card-empty">本卷分幕中未见直接出场记录。</p>
              ) : (
                <ul className="person-card-refs">
                  {appearances.map((a) => (
                    <li key={`${a.chapter}-${a.from}`}>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onJump(a.chapter, a.from);
                        }}
                      >
                        <span className="person-card-ref">
                          {refPrefix} {a.chapter}:{a.from}
                          {a.to > a.from ? `–${a.to}` : ''}
                        </span>
                        <span className="person-card-ref-title">{a.title}</span>
                        <span className="person-card-ref-place">{a.place}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
