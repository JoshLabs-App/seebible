/**
 * 博物馆三个完整列表（D-524）：人物、考古、场景，从首页货架右侧的「65 位」进来。
 * 考古列表里另有一排展馆，点进去是单座展馆页；十二使徒专题放在人物列表最上面。
 */

import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { refsOf, type HomeCard, type HomePerson, type HomeScene, type MuseumHomeData } from '../../data/archaeology/museumHome';
import { BIBLE_ERAS, type BibleEraId } from '../../data/bibleWorldTypes';
import { triggerHaptic } from '../../utils/nativeBridge';
import { ArtifactTile, FilterPills, PersonTile, SceneTile } from './MuseumTiles';

function ListPage({
  title,
  count,
  filters,
  onBack,
  children,
}: {
  title: string;
  count: string;
  filters: ComponentChildren;
  onBack: () => void;
  children: ComponentChildren;
}) {
  return (
    <div className="museum-modal-scroll">
      <header className="museum-modal-topbar">
        <button
          type="button"
          className="museum-back-btn"
          onClick={() => {
            triggerHaptic('selection');
            onBack();
          }}
        >
          <SfIcon name="chevron-left" size={16} />
          <span>博物馆</span>
        </button>
        <span className="museum-modal-topbar-title">{title}</span>
        <span className="mh-count">{count}</span>
      </header>
      <section className="mh-wrap" aria-label={`全部${title}`}>
        {filters}
        {children}
      </section>
    </div>
  );
}

type PeopleFilter = 'all' | 'ot' | 'nt';

export function PeopleList({ people, onBack, onOpenApostles }: { people: HomePerson[]; onBack: () => void; onOpenApostles: () => void }) {
  const [filter, setFilter] = useState<PeopleFilter>('all');
  const shown = people.filter((p) => filter === 'all' || p.testament === filter);
  return (
    <ListPage
      title="人物"
      count={`${shown.length} 位`}
      onBack={onBack}
      filters={
        <FilterPills<PeopleFilter>
          label="筛选人物"
          value={filter}
          onPick={setFilter}
          items={[
            { id: 'all', label: '全部' },
            { id: 'ot', label: '旧约' },
            { id: 'nt', label: '新约' },
          ]}
        />
      }
    >
      <button
        type="button"
        className="museum-album-entry"
        onClick={() => {
          triggerHaptic('light');
          onOpenApostles();
        }}
      >
        <span className="museum-album-entry-icon" aria-hidden="true">
          <SfIcon name="person" size={16} />
        </span>
        <span className="museum-album-entry-text">
          <strong>专题展 · 十二使徒</strong>
          <span>每人一页：后来去了哪里、怎样传道</span>
        </span>
        <SfIcon name="chevron-right" size={14} />
      </button>
      <div className="mh-grid is-people">
        {shown.map((p) => (
          <PersonTile key={p.id} p={p} />
        ))}
      </div>
    </ListPage>
  );
}

type CardFilter = 'all' | 'named' | 'texts' | 'photo' | 'ot' | 'nt';

const CARD_FILTERS: ReadonlyArray<{ id: CardFilter; label: string; match: (c: HomeCard) => boolean }> = [
  { id: 'all', label: '全部', match: () => true },
  { id: 'named', label: '写有人名', match: (c) => Boolean(c.named) },
  { id: 'texts', label: '铭文抄本', match: (c) => c.category === 'inscription' || c.category === 'manuscript' },
  { id: 'photo', label: '有实物照片', match: (c) => !c.drawn },
  { id: 'ot', label: '旧约', match: (c) => refsOf(c.refs).some((r) => r.testament === 'ot') },
  { id: 'nt', label: '新约', match: (c) => refsOf(c.refs).some((r) => r.testament === 'nt') },
];

export function ArtifactList({ cards, onBack, onOpenHall }: { cards: HomeCard[]; onBack: () => void; onOpenHall: (cityId: string) => void }) {
  const [filter, setFilter] = useState<CardFilter>('all');
  const halls = useMemo(() => {
    const count = new Map<string, { id: string; name: string; n: number }>();
    for (const c of cards) {
      const h = count.get(c.cityId) ?? { id: c.cityId, name: c.cityNameZh, n: 0 };
      h.n += 1;
      count.set(c.cityId, h);
    }
    return [...count.values()].map((h) => ({ id: h.id, label: `${h.name} ${h.n}` }));
  }, [cards]);
  const match = CARD_FILTERS.find((f) => f.id === filter)?.match ?? (() => true);
  const shown = useMemo(() => cards.filter(match), [cards, match]);
  return (
    <ListPage
      title="考古"
      count={`${shown.length} 件`}
      onBack={onBack}
      filters={
        <>
          <FilterPills<CardFilter> label="筛选文物" value={filter} onPick={setFilter} items={CARD_FILTERS} />
          <div className="mh-halls">
            <span className="mh-halls-label">按展馆看</span>
            <FilterPills label="进入一座展馆" items={halls} onPick={onOpenHall} />
          </div>
        </>
      }
    >
      <div className="mh-grid is-cards">
        {shown.map((c) => (
          <ArtifactTile key={`${c.cityId}/${c.id}`} c={c} />
        ))}
      </div>
    </ListPage>
  );
}

export function SceneList({ scenes, onBack, onOpen }: { scenes: MuseumHomeData['scenes']; onBack: () => void; onOpen: (s: HomeScene) => void }) {
  const [era, setEra] = useState<BibleEraId | 'all'>('all');
  const eras = BIBLE_ERAS.filter((e) => scenes.some((s) => s.eraId === e.id));
  const shown = scenes.filter((s) => era === 'all' || s.eraId === era);
  return (
    <ListPage
      title="场景"
      count={`${shown.length} 处`}
      onBack={onBack}
      filters={
        <FilterPills<BibleEraId | 'all'>
          label="按时代筛选场景"
          value={era}
          onPick={setEra}
          items={[{ id: 'all', label: '全部' }, ...eras.map((e) => ({ id: e.id, label: e.shortLabel }))]}
        />
      }
    >
      <div className="mh-grid is-scenes">
        {shown.map((s) => (
          <SceneTile key={s.id} s={s} onOpen={onOpen} />
        ))}
      </div>
    </ListPage>
  );
}

/** 按时代站看展品（D-599）：时代定位条点一站进来，就是这一站的全部展馆卡 */
export function EraList({ stationName, cards, onBack }: { stationName: string; cards: HomeCard[]; onBack: () => void }) {
  return (
    <ListPage title={stationName} count={`${cards.length} 件`} onBack={onBack} filters={null}>
      <div className="mh-grid is-cards">
        {cards.map((c) => (
          <ArtifactTile key={`${c.cityId}/${c.id}`} c={c} />
        ))}
      </div>
    </ListPage>
  );
}
