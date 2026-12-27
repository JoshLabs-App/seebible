/**
 * 圣经博物馆的单座展馆页（从首页 MuseumHome 的「考古」列表或地图进来，D-524）
 * 以冻结原典/考古定案微包（public/data/packs/archaeology/*）为唯一真源，
 * 展示圣殿/圣器/城防/水道/民居展品卡、希伯来/希腊原词、肘/米尺规与冻结史料 SHA-256 溯源。
 */

import { useEffect, useMemo, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import {
  loadMuseumCityPack,
  loadMuseumIndex,
  type MuseumCityPack,
  type MuseumFrozenSourceItem,
  type MuseumIndexPayload,
} from '../../data/archaeology/museumPackLoader';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import { buildCityFocusRequests, buildCityOverviewRequest, parseFirstScripture } from './museumFocusRequests';
import type { CertaintyLevel, MuseumArtifactCategory } from '../../data/archaeology/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/museum-catalog.css';
import '../../styles/seamless/museum-detail.css';
import { cardWallPhotos, hallWallGroups, MuseumPhotoPage, PhotoCredit, photoCountText, type MuseumWallGroup } from './MuseumPhotoWall';
import { MuseumCardDetailPage } from './MuseumPickSection';
import { Museum3DButton } from './Museum3DModel';

type CategoryGroupFilter = 'all' | 'temple_sacred' | 'wall_water' | 'quarter_outside' | 'texts' | 'reliefs';
type CertaintyFilter = 'all' | CertaintyLevel;

interface BibleMuseumViewProps {
  initialCityId: string;
  /** 打开后滚到这件展品并高亮（地图卡「去博物馆看完整资料」，D-382） */
  initialCardId?: string;
  onFocusSiteIn3D: (req: Museum3DFocusRequest) => void;
  onReadSiteScripture: (bookId: string, chapter: number) => void;
  onClose: () => void;
}

const CERT_CLASS: Record<CertaintyLevel, string> = {
  考古确凿: 'is-certain',
  主流拟定: 'is-mainstream',
  两说并陈: 'is-debated',
};

const CATEGORY_GROUPS: ReadonlyArray<{
  id: CategoryGroupFilter;
  label: string;
  match: (c: MuseumArtifactCategory) => boolean;
}> = [
  { id: 'all', label: '全部展品', match: () => true },
  {
    id: 'temple_sacred',
    label: '圣殿与礼仪',
    match: (c) => c === 'temple' || c === 'sacred_vessel',
  },
  {
    id: 'wall_water',
    label: '城防与水道',
    match: (c) => c === 'wall_gate' || c === 'water',
  },
  {
    id: 'quarter_outside',
    label: '民居与遗址',
    match: (c) => c === 'palace_quarter' || c === 'site_outside',
  },
  {
    id: 'texts',
    label: '铭文与抄本',
    match: (c) => c === 'inscription' || c === 'manuscript',
  },
  {
    id: 'reliefs',
    label: '浮雕与小件',
    match: (c) => c === 'relief' || c === 'small_find',
  },
];

export function BibleMuseumView({
  initialCityId,
  initialCardId,
  onFocusSiteIn3D,
  onReadSiteScripture,
  onClose,
}: BibleMuseumViewProps) {
  const [indexData, setIndexData] = useState<MuseumIndexPayload | null>(null);
  const [activeCityId, setActiveCityId] = useState<string>(initialCityId);
  const [cityPack, setCityPack] = useState<MuseumCityPack | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [eraFilter, setEraFilter] = useState<string>('all');
  const [categoryGroup, setCategoryGroup] = useState<CategoryGroupFilter>('all');
  const [certFilter, setCertFilter] = useState<CertaintyFilter>('all');
  const [query, setQuery] = useState('');
  const [expandedSourceIds, setExpandedSourceIds] = useState<Record<string, boolean>>({});
  const [highlightCardId, setHighlightCardId] = useState<string | undefined>(undefined);
  /** 照片瀑布流页面栈（D-385）：'hall' 是全馆照片，其余是展品 id（展品详情页）；返回逐层退 */
  const [wallStack, setWallStack] = useState<string[]>([]);
  const pushWall = (id: string) => {
    triggerHaptic('light');
    setWallStack((prev) => [...prev, id]);
  };

  useEffect(() => {
    if (!initialCardId || !cityPack || cityPack.cityId !== initialCityId) return;
    if (!cityPack.cards.some((c) => c.id === initialCardId)) return;
    setHighlightCardId(initialCardId);
    // 等展品列表排好版再跳；直接跳到位，不做长距离平滑滚动
    const jump = window.setTimeout(() => {
      document.getElementById(`museum-card-${initialCardId}`)?.scrollIntoView({ block: 'start' });
    }, 120);
    const t = window.setTimeout(() => setHighlightCardId(undefined), 3600);
    return () => {
      window.clearTimeout(jump);
      window.clearTimeout(t);
    };
  }, [initialCardId, initialCityId, cityPack]);

  useEffect(() => {
    setActiveCityId(initialCityId);
  }, [initialCityId]);

  useEffect(() => {
    let alive = true;
    loadMuseumIndex()
      .then((idx) => {
        if (!alive) return;
        setIndexData(idx);
        setActiveCityId((prev) => {
          if (prev && idx.cities.some((c) => c.cityId === prev)) return prev;
          return idx.cities[0]?.cityId ?? '';
        });
      })
      .catch((err) => {
        if (alive) setErrorMsg(err instanceof Error ? err.message : '博物馆索引加载失败');
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!activeCityId) return;
    let alive = true;
    setErrorMsg(null);
    loadMuseumCityPack(activeCityId)
      .then((pack) => {
        if (!alive) return;
        setCityPack(pack);
        setWallStack([]);
        setEraFilter('all');
        setCategoryGroup('all');
        setCertFilter('all');
        setQuery('');
      })
      .catch((err) => {
        if (alive) setErrorMsg(err instanceof Error ? err.message : '展馆微包加载失败');
      });
    return () => {
      alive = false;
    };
  }, [activeCityId]);

  const sourceMap = useMemo(() => {
    const map = new Map<string, MuseumFrozenSourceItem>();
    for (const src of cityPack?.sources ?? []) {
      map.set(src.id, src);
    }
    return map;
  }, [cityPack]);

  const activeEraEntry = useMemo(
    () => (eraFilter === 'all' ? null : cityPack?.eras.find((e) => e.id === eraFilter) ?? null),
    [cityPack, eraFilter],
  );

  const filteredCards = useMemo(() => {
    if (!cityPack) return [];
    const q = query.trim().toLowerCase();
    const catMatcher =
      CATEGORY_GROUPS.find((g) => g.id === categoryGroup)?.match ?? (() => true);

    return cityPack.cards.filter((card) => {
      if (eraFilter !== 'all' && !card.eraPhases.includes(eraFilter as never)) return false;
      if (!catMatcher(card.category)) return false;
      if (certFilter !== 'all' && card.certainty !== certFilter) return false;
      if (!q) return true;
      return (
        card.nameZh.toLowerCase().includes(q) ||
        card.nameEn.toLowerCase().includes(q) ||
        card.archaeologySummary.toLowerCase().includes(q) ||
        [card.discovery, card.nowAt, card.scriptureLink, card.debate].some((t) => t?.toLowerCase().includes(q)) ||
        (card.originalTerm?.transliteration.toLowerCase().includes(q) ?? false) ||
        card.scriptureRefs.some((r) => r.toLowerCase().includes(q)) ||
        card.ancientTextRefs.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [cityPack, eraFilter, categoryGroup, certFilter, query]);

  const cityFocusSiblings = useMemo<Museum3DFocusRequest[]>(
    () => (cityPack ? buildCityFocusRequests(cityPack) : []),
    [cityPack],
  );

  // 全馆照片瀑布流（与地图点城名弹的展馆详情同一份分组）
  const hallGroups = useMemo<MuseumWallGroup[]>(() => (cityPack ? hallWallGroups(cityPack, pushWall) : []), [cityPack]);
  const hallPhotoCount = photoCountText(hallGroups.flatMap((g) => g.photos));
  const categoryGroups = CATEGORY_GROUPS.filter((g) => cityPack?.cards.some((c) => g.match(c.category)));

  // 专题馆的展品出土地若散在多国或多数没有坐标，馆级「去地图」没有单一落点，隐藏而不是飞到馆锚点误导；城市馆与集中在一带的专题馆照旧
  const showHallMapBtn = useMemo(() => {
    if (!cityPack) return false;
    if (cityPack.kind !== 'theme') return true;
    const pts = cityPack.cards.flatMap((c) => (c.coordinates ? [c.coordinates] : []));
    // 一半以上的件有坐标、且落点都在一带，馆级地图才有意义
    if (pts.length === 0 || pts.length * 2 < cityPack.cards.length) return false;
    const lats = pts.map((p) => p.lat);
    const lons = pts.map((p) => p.lon);
    return Math.max(...lats) - Math.min(...lats) <= 5 && Math.max(...lons) - Math.min(...lons) <= 5;
  }, [cityPack]);

  const detailFocus = cityFocusSiblings.find((f) => f.cardId === wallStack[wallStack.length - 1]);

  const launchCityOverview = () => {
    if (!cityPack) return;
    onFocusSiteIn3D(buildCityOverviewRequest(cityPack, cityFocusSiblings));
  };

  const back = (
    <button
      type="button"
      className="museum-back-btn"
      onClick={() => {
        triggerHaptic('selection');
        onClose();
      }}
    >
      <SfIcon name="chevron-left" size={16} />
      <span>返回</span>
    </button>
  );

  if (errorMsg || !indexData || !cityPack) {
    return (
      <div className="museum-modal-scroll">
        <header className="museum-modal-topbar">{back}</header>
        <div className="museum-state-box">{errorMsg ? `展馆资料暂时打不开：${errorMsg}` : '正在打开展馆…'}</div>
      </div>
    );
  }

  const toggleSourceDrawer = (cardId: string) => {
    triggerHaptic('selection');
    setExpandedSourceIds((prev) => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  return (
    <div className="museum-modal-scroll">
      <header className="museum-modal-topbar">
        {back}
        <span className="museum-modal-topbar-title">圣经博物馆 · 展馆</span>
        {showHallMapBtn ? (
          <button
            type="button"
            className="museum-map-btn"
            onClick={() => {
              triggerHaptic('light');
              launchCityOverview();
            }}
          >
            <SfIcon name="map-pin" size={14} />
            <span>去地图</span>
          </button>
        ) : (
          <span className="museum-map-btn-spacer" aria-hidden="true" />
        )}
      </header>
      <section className="museum-wrap" aria-label="博物馆展馆">
        <article className="museum-hero-card">
          <div className="museum-hero-top">
            <div className="museum-hero-title-row">
              <span className="museum-hero-icon" aria-hidden="true">
                <SfIcon name="book-open" size={16} />
              </span>
            <div>
              <h2 className="museum-hero-title">
                {cityPack.cityNameZh}展馆
              </h2>
              <p className="museum-hero-sub">
                {cityPack.cityNameEn} · 馆藏 {cityPack.cards.length} 件展品 · 参考资料{' '}
                {cityPack.sources.length} 份
              </p>
            </div>
          </div>
          {cityPack.review && (
            <span className="museum-review-badge">
              <SfIcon name="check" size={13} />
              <span>{cityPack.review.verdict === 'PASS' ? '资料已多方核对' : '资料核对中'}</span>
            </span>
          )}
        </div>

        {cityPack.heroImageUrl && (
          <figure className="museum-hero-media">
            <button
              type="button"
              className="museum-hero-media-btn"
              aria-label={`查看${cityPack.cityNameZh}全馆 ${hallPhotoCount}`}
              onClick={() => pushWall('hall')}
            >
              <img
                src={resolveAssetUrl(cityPack.heroImageUrl)}
                alt={cityPack.heroImageCaption ?? cityPack.cityNameZh}
                decoding="async"
              />
              <span className="museum-hero-media-hint">
                <SfIcon name="chevron-right" size={12} />
                <span>看全馆 {hallPhotoCount}</span>
              </span>
            </button>
            {cityPack.heroImageCaption && (
              <figcaption className="museum-media-caption">
                {cityPack.heroImageCaption}{' '}
                {cityPack.heroImageSource && <PhotoCredit p={{ url: cityPack.heroImageUrl, captionZh: '', ...cityPack.heroImageSource }} />}
              </figcaption>
            )}
          </figure>
        )}

        <p className="museum-hero-desc">{cityPack.summaryZh}</p>

        <div className="museum-hero-foot">
          <div className="museum-hero-meta">
            {cityPack.elevationM !== null && cityPack.kind !== 'theme' && (
              <span className="museum-hero-meta-item">
                <SfIcon name="mountain" size={13} />
                <span>海拔 {cityPack.elevationM} m</span>
              </span>
            )}
            <span className="museum-hero-meta-item">
              <SfIcon name="calendar" size={13} />
              <span>{cityPack.eras.length} 个历史分期</span>
            </span>
          </div>
          {showHallMapBtn && (
            <button
              type="button"
              className="museum-hero-map-btn"
              onClick={() => {
                triggerHaptic('light');
                launchCityOverview();
              }}
            >
              <SfIcon name="compass" size={14} />
              <span>{cityPack.kind === 'theme' ? '在地图上看出土地' : `在地图上查看${cityPack.cityNameZh}`}</span>
            </button>
          )}
        </div>
      </article>

      {indexData.cities.length > 1 && (
        <div className="museum-city-strip" role="tablist" aria-label="切换博物馆城市展馆">
          {indexData.cities.map((c) => (
            <button
              key={c.cityId}
              type="button"
              role="tab"
              aria-selected={c.cityId === activeCityId}
              className={`museum-pill${c.cityId === activeCityId ? ' is-active' : ''}`}
              onClick={() => {
                triggerHaptic('selection');
                setActiveCityId(c.cityId);
              }}
            >
              <span>
                {c.cityNameZh} ({c.cardCount})
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="museum-strip" role="tablist" aria-label="按历史时期筛选">
        <button
          type="button"
          role="tab"
          aria-selected={eraFilter === 'all'}
          className={`museum-pill${eraFilter === 'all' ? ' is-active' : ''}`}
          onClick={() => {
            triggerHaptic('selection');
            setEraFilter('all');
          }}
        >
          全部时期 ({cityPack.cards.length})
        </button>
        {cityPack.eras.map((era) => (
          <button
            key={era.id}
            type="button"
            role="tab"
            aria-selected={eraFilter === era.id}
            className={`museum-pill${eraFilter === era.id ? ' is-active' : ''}`}
            onClick={() => {
              triggerHaptic('selection');
              setEraFilter(era.id);
            }}
          >
            {era.titleZh.split('（')[0]}
          </button>
        ))}
      </div>

      {activeEraEntry && (
        <div className="museum-era-summary">
          <div className="museum-era-head">
            <strong className="museum-era-title">{activeEraEntry.titleZh}</strong>
            <span className="museum-era-period">{activeEraEntry.periodLabel}</span>
          </div>
          <p className="museum-era-desc">{activeEraEntry.summaryZh}</p>
        </div>
      )}

      <div className="museum-controls">
        <div className="museum-search-box">
          <SfIcon name="search" size={15} />
          <input
            type="search"
            className="museum-search-input"
            value={query}
            placeholder="搜索圣殿、会堂、城门、器物、原文音译或经卷…"
            aria-label="搜索博物馆展品"
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
        </div>

        <div className="museum-filter-row">
          <div className="museum-strip" role="tablist" aria-label="按展品门类筛选">
            {categoryGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={categoryGroup === g.id}
                className={`museum-pill is-subtle${categoryGroup === g.id ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  setCategoryGroup(g.id);
                }}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="museum-strip" role="tablist" aria-label="按考古确定度筛选">
            {(['all', '考古确凿', '主流拟定', '两说并陈'] as const).map((cert) => (
              <button
                key={cert}
                type="button"
                role="tab"
                aria-selected={certFilter === cert}
                className={`museum-pill is-subtle${certFilter === cert ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  setCertFilter(cert);
                }}
              >
                {cert === 'all' ? '全部确定度' : cert}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="museum-cards-grid">
        {filteredCards.map((card) => {
          const sourcesOpen = Boolean(expandedSourceIds[card.id]);
          const cardSources = card.sourceIds
            .map((id) => sourceMap.get(id))
            .filter((s): s is MuseumFrozenSourceItem => Boolean(s));
          const readTarget = parseFirstScripture(card.scriptureRefs);
          const focusReq = cityFocusSiblings.find((item) => item.cardId === card.id);

          return (
            <article
              key={card.id}
              id={`museum-card-${card.id}`}
              className={`museum-card is-tappable${highlightCardId === card.id ? ' is-highlighted' : ''}`}
              onClick={(e) => {
                // 卡里的按钮、链接、照片各管各的；点卡片其余地方弹详情卡
                if ((e.target as Element).closest('button, a')) return;
                setWallStack([card.id]);
              }}
            >
              <div className="museum-card-head">
                <div className="museum-card-titles">
                  <h3 className="museum-card-name">{card.nameZh}</h3>
                  <span className="museum-card-en">{card.nameEn}</span>
                </div>
                <span className={`museum-cert-badge ${CERT_CLASS[card.certainty]}`}>
                  {card.certainty}
                </span>
              </div>
              <button type="button" className="museum-card-open-hint" onClick={() => setWallStack([card.id])}>
                <span>查看资料 · {photoCountText(cardWallPhotos(card, cityPack))}</span>
                <SfIcon name="chevron-right" size={12} />
              </button>
              <Museum3DButton cardId={card.id} nameZh={card.nameZh} />

              {card.imageUrl && (
                <figure className="museum-card-media">
                  <img
                    src={resolveAssetUrl(card.imageUrl)}
                    alt={card.nameZh}
                    loading="lazy"
                    decoding="async"
                  />
                  {card.imageCaption && (
                    <figcaption className="museum-media-caption">
                      {card.imageCaption}{' '}
                      {card.leadIsPhoto && card.referencePhotos?.[0] && <PhotoCredit p={card.referencePhotos[0]} />}
                      {!card.leadIsPhoto && card.imageSource && <PhotoCredit p={{ url: card.imageUrl, captionZh: '', ...card.imageSource }} />}
                    </figcaption>
                  )}
                </figure>
              )}

              {card.originalTerm && (
                <div className="museum-term-box">
                  <span className="museum-term-script">{card.originalTerm.script}</span>
                  <span className="museum-term-translit">{card.originalTerm.transliteration}</span>
                  <span className="museum-term-meaning">{card.originalTerm.meaningZh}</span>
                </div>
              )}

              {card.dimensions && (
                <div className="museum-spec-box">
                  <strong>{card.nowAt ? '尺寸与材质：' : '尺规换算：'}</strong>
                  <span>{card.dimensions.approxMeters}</span>
                  {card.dimensions.note ? <span>（{card.dimensions.note}）</span> : null}
                </div>
              )}

              <p className="museum-card-summary">{card.archaeologySummary}</p>

              {card.nowAt && (
                <p className="museum-card-now">
                  <strong>现藏：</strong>
                  {card.nowAt}
                </p>
              )}

              {(card.scriptureRefs.length > 0 || card.ancientTextRefs.length > 0) && (
                <div className="museum-refs-row">
                  {card.scriptureRefs.map((ref) => (
                    <span key={ref} className="museum-ref-chip">
                      {ref}
                    </span>
                  ))}
                  {card.ancientTextRefs.map((ref) => (
                    <span key={ref} className="museum-ref-chip is-ancient">
                      {ref}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="museum-source-toggle"
                aria-expanded={sourcesOpen}
                onClick={() => toggleSourceDrawer(card.id)}
              >
                <span>资料出处 ({cardSources.length})</span>
                <SfIcon name={sourcesOpen ? 'chevron-up' : 'chevron-down'} size={13} />
              </button>

              {sourcesOpen && (
                <div className="museum-source-list">
                  {cardSources.map((src) => (
                    <div key={src.id} className="museum-source-item">
                      <span className="museum-source-title">{src.title}</span>
                      <span className="museum-source-meta">
                        {src.authority} · 收录于 {src.frozenDate}
                      </span>
                      {src.url && (
                        <a
                          className="museum-source-link"
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          来源出处：{src.url}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="museum-card-foot">
                <span className="museum-coord-label">
                  {card.coordinates
                    ? `${card.coordinates.lat.toFixed(4)}°N, ${card.coordinates.lon.toFixed(4)}°E`
                    : card.nowAt
                      ? '出土地不详'
                      : cityPack.cityNameZh}
                </span>
                <div className="museum-card-actions">
                  {focusReq && (
                    <button
                      type="button"
                      className="archaeology-site-btn"
                      onClick={() => {
                        triggerHaptic('light');
                        onFocusSiteIn3D({ ...focusReq, siblings: cityFocusSiblings });
                      }}
                    >
                      <SfIcon name="map-pin" size={13} />
                      <span>去地图看</span>
                    </button>
                  )}
                  {readTarget && (
                    <button
                      type="button"
                      className="archaeology-site-btn is-primary"
                      onClick={() => {
                        triggerHaptic('selection');
                        onReadSiteScripture(readTarget.bookId, readTarget.chapter);
                      }}
                    >
                      <SfIcon name="book-open" size={13} />
                      <span>读经文</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {filteredCards.length === 0 && (
          <p className="archaeology-empty">没有符合当前筛选条件的展品，试试切换时代或清空搜索。</p>
        )}
      </div>
      </section>
      {wallStack.includes('hall') && (
        <MuseumPhotoPage
          title={`${cityPack.cityNameZh}展馆照片`}
          subtitle={`${hallPhotoCount} · 点展品名看详情`}
          groups={hallGroups}
          covered={wallStack[wallStack.length - 1] !== 'hall'}
          onClose={() => setWallStack((prev) => prev.slice(0, -1))}
        />
      )}
      {wallStack.length > 0 && wallStack[wallStack.length - 1] !== 'hall' && (
        <MuseumCardDetailPage
          key={wallStack[wallStack.length - 1]}
          pick={{ cityId: cityPack.cityId, cardId: wallStack[wallStack.length - 1] }}
          onClose={() => setWallStack((prev) => prev.slice(0, -1))}
          action={
            detailFocus && {
              label: '去地图看',
              icon: 'map-pin',
              onClick: () => {
                setWallStack([]);
                onFocusSiteIn3D({ ...detailFocus, siblings: cityFocusSiblings });
              },
            }
          }
        />
      )}
    </div>
  );
}
