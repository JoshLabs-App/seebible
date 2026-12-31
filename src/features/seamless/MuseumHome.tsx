/**
 * 圣经博物馆首页（D-524，样稿 A）：搜索 + 人物 / 考古 / 场景三排左右滑货架。
 * 点一件直接开人物卡、文物详情或场景大图；右侧「65 位」进完整列表。
 * 列表、单座展馆、十二使徒专题叠在首页上面，返回逐层退，首页与列表滚动位置都保留。
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { COSMOS_HALL_ENTRY, COSMOS_HALL_ID, COSMOS_SOURCES_ID, hallText } from '../../data/cosmos/cosmosHallEntry';
import type { CosmosExhibit } from '../../data/cosmos/cosmosExhibits';
import { museumHallForLandmark } from '../../data/archaeology/museumHallByLandmark';
import { loadMuseumHome, MUSEUM_ERA_STATIONS, parseRef, searchMuseum, TEMPLE_TOUR_PROGRESS_KEY, weeklyPickCard, type HomeScene, type MuseumEraStationId, type MuseumHomeData } from '../../data/archaeology/museumHome';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import { APOSTLES_ALBUM_ID } from '../../state/apostleMission';
import { resolveAssetUrl } from '../../utils/assetUrl';
import '../../styles/seamless/museum-catalog.css';
import '../../styles/seamless/apostles-album.css';
import '../../styles/seamless/museum-home.css';
import { ArtifactList, EraList, PeopleList, SceneList } from './MuseumLists';
import { MuseumPhotoPage } from './MuseumPhotoWall';
import { ActionButton } from './MuseumPickSection';
import { ArtifactTile, HallEntryTile, PersonTile, SceneTile, ShelfHead } from './MuseumTiles';
import { useLazyComponent } from './seamlessHelpers';

type Layer = { kind: 'people' | 'cards' | 'scenes' | 'apostles' } | { kind: 'hall'; cityId: string; cardId?: string } | { kind: 'cosmos'; exhibitId?: string } | { kind: 'cosmos-sources' } | { kind: 'era'; station: MuseumEraStationId };

interface MuseumHomeProps {
  /** 从地图、文物详情指定要开的展馆（或十二使徒专题）；开好后回调 onTargetOpened 清掉 */
  targetCityId?: string;
  targetCardId?: string;
  onTargetOpened: () => void;
  onFocusSiteIn3D: (req: Museum3DFocusRequest) => void;
  /** returnOpen：从哪一页去读的（?open= 写法），外壳返回时落回那里 */
  onReadSiteScripture: (bookId: string, chapter: number, returnOpen?: string) => void;
  onShowLandmark: (landmarkId: string) => void;
  /** 嵌在寻到 App 里时：标题旁的返回、开门就进的列表或场景（D-526） */
  onExit?: () => void;
  initialList?: 'people' | 'cards' | 'scenes';
  initialSceneId?: string;
  /** 在地图壳里时：「飞到这里」用它进太空（嵌入的独立博物馆页没有太空，不传就不出按钮） */
  onEnterDeepSpace?: () => void;
}

function targetLayer(cityId?: string, cardId?: string): Layer | null {
  if (!cityId) return null;
  if (cityId === COSMOS_HALL_ID) return { kind: 'cosmos', exhibitId: cardId };
  if (cityId === COSMOS_SOURCES_ID) return { kind: 'cosmos-sources' };
  return cityId === APOSTLES_ALBUM_ID ? { kind: 'apostles' } : { kind: 'hall', cityId, cardId };
}

/** 按选定顺序从目录里取出货架上的几件 */
function pick<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

function ScenePage({
  scene,
  onClose,
  onRead,
  onShowMap,
  onOpenHall,
}: {
  scene: HomeScene;
  onClose: () => void;
  onRead: (bookId: string, chapter: number) => void;
  onShowMap: () => void;
  onOpenHall: (cityId: string) => void;
}) {
  const ref = parseRef(scene.ref);
  const hall = museumHallForLandmark(scene.id);
  return (
    <MuseumPhotoPage
      title={scene.nameZh}
      subtitle={scene.nameZh === scene.placeZh ? scene.ref : `${scene.placeZh} · ${scene.ref}`}
      onClose={onClose}
      groups={[]}
      intro={
        <>
          <img
            className="mh-scene-full"
            src={resolveAssetUrl(`/banners/landmarks/${scene.id}.webp`)}
            alt={`${scene.nameZh}复原示意图`}
            width={1280}
            height={720}
            decoding="async"
          />
          <span className="museum-wall-credit">生成的示意图，不是遗址照片</span>
          <blockquote className="mh-verse">
            {scene.verse}
            <cite>{scene.ref}</cite>
          </blockquote>
          <div className="seamless-card-actions">
            {ref && <ActionButton action={{ label: '读经文', icon: 'book-open', onClick: () => onRead(ref.bookId, ref.chapter ?? 1) }} />}
            <ActionButton action={{ label: '去地图看', icon: 'map-pin', onClick: onShowMap }} primary={false} />
            {hall && <ActionButton action={{ label: '看这里的文物', icon: 'museum', onClick: () => onOpenHall(hall) }} primary={false} />}
          </div>
        </>
      }
    />
  );
}

export function MuseumHome({ targetCityId, targetCardId, onTargetOpened, onFocusSiteIn3D, onReadSiteScripture, onShowLandmark, onExit, initialList, initialSceneId, onEnterDeepSpace }: MuseumHomeProps) {
  const [data, setData] = useState<MuseumHomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [scene, setScene] = useState<HomeScene | null>(null);
  const [layers, setLayers] = useState<Layer[]>(() => {
    const first = targetLayer(targetCityId, targetCardId);
    return first ? [first] : initialList ? [{ kind: initialList }] : [];
  });
  const open = (layer: Layer) => setLayers((prev) => [...prev.filter((l) => l.kind !== layer.kind), layer]);
  const back = () => setLayers((prev) => prev.slice(0, -1));

  useEffect(() => {
    const layer = targetLayer(targetCityId, targetCardId);
    if (!layer) return;
    open(layer);
    onTargetOpened();
  }, [targetCityId, targetCardId]);

  const load = () => {
    setFailed(false);
    loadMuseumHome().then(
      (d) => {
        setData(d);
        const first = d.scenes.find((s) => s.id === initialSceneId);
        if (first) setScene(first);
      },
      () => setFailed(true),
    );
  };
  useEffect(load, []);

  // 整馆一期首屏（D-599）：导览进度（继续参观精确到站）、本周一件、时代站计数
  const [tourProgress] = useState<{ stop: number; total: number } | null>(() => {
    try {
      const raw = localStorage.getItem(TEMPLE_TOUR_PROGRESS_KEY);
      if (!raw) return null;
      const v = JSON.parse(raw) as { stop?: number; total?: number };
      return typeof v.stop === 'number' && typeof v.total === 'number' && v.stop > 0 ? { stop: v.stop, total: v.total } : null;
    } catch {
      return null;
    }
  });
  const weeklyCard = data ? weeklyPickCard(data.cards) : undefined;
  const eraCounts = useMemo(() => {
    const m = new Map<MuseumEraStationId, number>();
    for (const c of data?.cards ?? []) m.set(c.eraStation, (m.get(c.eraStation) ?? 0) + 1);
    return m;
  }, [data]);

  const q = query.trim();
  const found = useMemo(() => (data && q ? searchMuseum(data, q) : null), [data, q]);

  // 天文馆的照片只在搜索时才下载记录（点开才下载的按需包）；搜到才再拉小卡的界面
  const [cosmosRows, setCosmosRows] = useState<CosmosExhibit[] | null>(null);
  const [cosmosSearch, setCosmosSearch] = useState<typeof import('../../data/cosmos/cosmosExhibits') | null>(null);
  useEffect(() => {
    if (!q || cosmosSearch) return;
    let alive = true;
    void import('../../data/cosmos/cosmosExhibits')
      .then(async (m) => {
        const rows = await m.loadCosmosExhibits();
        if (alive) {
          setCosmosSearch(m);
          setCosmosRows(rows);
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [q, cosmosSearch]);
  const cosmosFound = useMemo(() => (cosmosSearch && cosmosRows && q ? cosmosSearch.searchCosmos(cosmosRows, q) : []), [cosmosSearch, cosmosRows, q]);
  const cosmosEntryHit = useMemo(() => {
    const w = q.toLowerCase();
    if (!w || (w.length < 2 && !/[\u4e00-\u9fa5]/.test(w))) return false;
    return COSMOS_HALL_ENTRY.keywords.some((k) => k.includes(w) || w.includes(k));
  }, [q]);
  const CosmosTileView = useLazyComponent(cosmosFound.length > 0, () => import('./CosmosHall').then((m) => m.CosmosTile));

  const HallView = useLazyComponent(layers.some((l) => l.kind === 'hall'), () => import('./BibleMuseumView').then((m) => m.BibleMuseumView));
  const CosmosView = useLazyComponent(layers.some((l) => l.kind === 'cosmos'), () => import('./CosmosHall').then((m) => m.CosmosHall));
  const SourcesView = useLazyComponent(layers.some((l) => l.kind === 'cosmos-sources'), () => import('./CosmosSources').then((m) => m.CosmosSources));
  const AlbumView = useLazyComponent(layers.some((l) => l.kind === 'apostles'), () => import('./ApostlesAlbum').then((m) => m.ApostlesAlbum));

  const renderLayer = (l: Layer): ComponentChildren => {
    if (l.kind === 'hall') {
      return (
        HallView && (
          <HallView
            key={l.cityId}
            initialCityId={l.cityId}
            initialCardId={l.cardId}
            onClose={back}
            onFocusSiteIn3D={onFocusSiteIn3D}
            onReadSiteScripture={onReadSiteScripture}
          />
        )
      );
    }
    if (l.kind === 'cosmos') return CosmosView && <CosmosView onBack={back} initialExhibitId={l.exhibitId} onEnterDeepSpace={onEnterDeepSpace} onOpenSources={() => open({ kind: 'cosmos-sources' })} />;
    if (l.kind === 'cosmos-sources') return SourcesView && <SourcesView onBack={back} />;
    if (l.kind === 'apostles') {
      return AlbumView && <AlbumView onBack={back} onFocusSiteIn3D={onFocusSiteIn3D} onReadSiteScripture={onReadSiteScripture} />;
    }
    if (!data) return null;
    if (l.kind === 'era') {
      const st = MUSEUM_ERA_STATIONS.find((s) => s.id === l.station);
      return <EraList stationName={st?.nameZh ?? ''} cards={data.cards.filter((c) => c.eraStation === l.station)} onBack={back} />;
    }
    if (l.kind === 'people') return <PeopleList people={data.people} onBack={back} onOpenApostles={() => open({ kind: 'apostles' })} />;
    if (l.kind === 'cards') return <ArtifactList cards={data.cards} onBack={back} onOpenHall={(cityId) => open({ kind: 'hall', cityId })} />;
    return <SceneList scenes={data.scenes} onBack={back} onOpen={setScene} />;
  };

  return (
    <>
      <div className={`mh-layer${layers.length ? ' is-covered' : ''}`} aria-hidden={layers.length ? 'true' : undefined}>
        <div className="museum-modal-scroll">
          <section className="mh-wrap is-home" aria-label="圣经博物馆首页">
            <div className="mh-title-row">
              {onExit && (
                <button type="button" className="mh-exit" aria-label="返回" onClick={onExit}>
                  <SfIcon name="chevron-left" size={20} />
                </button>
              )}
              <h1 className="mh-title">圣经博物馆</h1>
            </div>
            <label className="museum-search-box mh-search">
              <SfIcon name="search" size={17} />
              <input
                type="search"
                className="museum-search-input"
                value={query}
                placeholder="搜人物、文物、地名或经文"
                aria-label="搜人物、文物、地名或经文"
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
            </label>

            {failed && (
              <div className="museum-state-box">
                <p>博物馆资料暂时打不开。</p>
                <button type="button" className="archaeology-site-btn" onClick={load}>
                  再试一次
                </button>
              </div>
            )}

            {data && !found && (
              <>
                <section className="mh-action" aria-label="参观起点">
                  <button
                    type="button"
                    className="mh-action-main"
                    onClick={() => open({ kind: 'hall', cityId: 'jerusalem', cardId: 'solomon_temple_complex' })}
                  >
                    <span className="mh-action-kicker">{tourProgress ? '继续参观' : '从这里开始'}</span>
                    <strong>{tourProgress ? `所罗门圣殿导览 · 第 ${tourProgress.stop} 站` : '所罗门圣殿导览'}</strong>
                    <span className="mh-action-sub">{tourProgress ? '上次看到这里，点开接着看' : '全景总览、八站场景与结构图，约 3 分钟'}</span>
                  </button>
                </section>
                <nav className="mh-era-strip" aria-label="按时代定位">
                  {MUSEUM_ERA_STATIONS.map((s) => (
                    <button key={s.id} type="button" className="mh-era-chip" onClick={() => open({ kind: 'era', station: s.id })}>
                      <span>{s.nameZh}</span>
                      <span className="mh-era-count">{eraCounts.get(s.id) ?? 0}</span>
                    </button>
                  ))}
                </nav>
                {!tourProgress && weeklyCard && (
                  <section className="mh-shelf" aria-label="本周一件">
                    <ShelfHead title="本周一件" sub="每周轮换一件，点开看它长什么样" />
                    <div className="mh-row">
                      <ArtifactTile c={weeklyCard} />
                    </div>
                  </section>
                )}
                <section className="mh-shelf" aria-label="人物">
                  <ShelfHead title="人物" sub="先认识这个人，再看他留下的文物" more={`${data.people.length} 位`} onMore={() => open({ kind: 'people' })} />
                  <div className="mh-row">
                    {pick(data.shelves.people, data.people).map((p) => (
                      <PersonTile key={p.id} p={p} />
                    ))}
                  </div>
                </section>
                <section className="mh-shelf" aria-label="考古">
                  <ShelfHead title="考古" sub="文物与遗址，写明现藏哪里" more={`${data.cards.length} 件`} onMore={() => open({ kind: 'cards' })} />
                  <div className="mh-row">
                    {pick(data.shelves.cards, data.cards).map((c) => (
                      <ArtifactTile key={c.id} c={c} />
                    ))}
                  </div>
                </section>
                <section className="mh-shelf" aria-label="场景">
                  <ShelfHead title="场景" sub="经文发生的地方" more={`${data.scenes.length} 处`} onMore={() => open({ kind: 'scenes' })} />
                  <div className="mh-row">
                    {pick(data.shelves.scenes, data.scenes).map((s) => (
                      <SceneTile key={s.id} s={s} onOpen={setScene} />
                    ))}
                  </div>
                </section>
                <section className="mh-shelf" aria-label={hallText(COSMOS_HALL_ENTRY.titleZh, COSMOS_HALL_ENTRY.titleEn)}>
                  <ShelfHead
                    title={hallText(COSMOS_HALL_ENTRY.titleZh, COSMOS_HALL_ENTRY.titleEn)}
                    sub={hallText(COSMOS_HALL_ENTRY.subZh, COSMOS_HALL_ENTRY.subEn)}
                  />
                  <div className="mh-row">
                    <HallEntryTile entry={COSMOS_HALL_ENTRY} onOpen={() => open({ kind: 'cosmos' })} />
                  </div>
                </section>
              </>
            )}

            {found && (
              <div aria-live="polite">
                {found.people.length > 0 && (
                  <section className="mh-shelf" aria-label="找到的人物">
                    <ShelfHead title={`人物 ${found.people.length}`} />
                    <div className="mh-grid is-people">
                      {found.people.map((p) => (
                        <PersonTile key={p.id} p={p} />
                      ))}
                    </div>
                  </section>
                )}
                {found.cards.length > 0 && (
                  <section className="mh-shelf" aria-label="找到的文物">
                    <ShelfHead title={`考古 ${found.cards.length}`} />
                    <div className="mh-grid is-cards">
                      {found.cards.map((c) => (
                        <ArtifactTile key={`${c.cityId}/${c.id}`} c={c} />
                      ))}
                    </div>
                  </section>
                )}
                {found.scenes.length > 0 && (
                  <section className="mh-shelf" aria-label="找到的场景">
                    <ShelfHead title={`场景 ${found.scenes.length}`} />
                    <div className="mh-grid is-scenes">
                      {found.scenes.map((s) => (
                        <SceneTile key={s.id} s={s} onOpen={setScene} />
                      ))}
                    </div>
                  </section>
                )}
                {(cosmosEntryHit || cosmosFound.length > 0) && (
                  <section className="mh-shelf" aria-label={hallText(COSMOS_HALL_ENTRY.titleZh, COSMOS_HALL_ENTRY.titleEn)}>
                    <ShelfHead title={`${hallText(COSMOS_HALL_ENTRY.titleZh, COSMOS_HALL_ENTRY.titleEn)}${cosmosFound.length ? ` ${cosmosFound.length}` : ''}`} />
                    <div className="mh-grid is-cards">
                      {cosmosEntryHit && <HallEntryTile entry={COSMOS_HALL_ENTRY} onOpen={() => open({ kind: 'cosmos' })} />}
                      {CosmosTileView &&
                        cosmosFound.map((e) => <CosmosTileView key={e.id} e={e} onOpen={(id: string) => open({ kind: 'cosmos', exhibitId: id })} />)}
                    </div>
                  </section>
                )}
                {!found.people.length && !found.cards.length && !found.scenes.length && !cosmosEntryHit && !cosmosFound.length && (
                  <p className="museum-state-box">没有找到「{q}」。可以试试人名、城名，或「王下 18」这样的经文章节。</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {layers.map((l, i) => (
        <div key={l.kind} className={`mh-layer${i < layers.length - 1 ? ' is-covered' : ''}`} aria-hidden={i < layers.length - 1 ? 'true' : undefined}>
          {renderLayer(l)}
        </div>
      ))}

      {scene && (
        <ScenePage
          scene={scene}
          onClose={() => setScene(null)}
          onRead={(bookId, chapter) => onReadSiteScripture(bookId, chapter, `scene:${scene.id}`)}
          onShowMap={() => onShowLandmark(scene.id)}
          onOpenHall={(cityId) => {
            setScene(null);
            open({ kind: 'hall', cityId });
          }}
        />
      )}
    </>
  );
}
