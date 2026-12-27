/**
 * 博物馆的三种小卡（D-524）：人物圆头像、文物方图、场景横幅。首页货架、完整列表、搜索结果都只用这一套。
 */

import { SfIcon } from '../../components/SfIcons';
import { museumThumb, type HomeCard, type HomePerson, type HomeScene } from '../../data/archaeology/museumHome';
import { hallText } from '../../data/cosmos/cosmosHallEntry';
import { openLinkedPage } from '../../state/linkedPages';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { triggerHaptic } from '../../utils/nativeBridge';

function tap(run: () => void) {
  return () => {
    triggerHaptic('light');
    run();
  };
}

export function PersonTile({ p }: { p: HomePerson }) {
  const [bookId, personKey] = p.key.split(':');
  return (
    <button type="button" className="mh-person" onClick={tap(() => openLinkedPage({ kind: 'person', bookId, personKey }))}>
      <span className="mh-face">
        <img src={resolveAssetUrl(museumThumb('people', p.id))} alt="" width={176} height={176} loading="lazy" decoding="async" />
      </span>
      <strong>{p.nameZh}</strong>
      <span className="mh-sub">{p.count} 件文物</span>
    </button>
  );
}

export function ArtifactTile({ c }: { c: HomeCard }) {
  return (
    <button type="button" className="mh-card" onClick={tap(() => openLinkedPage({ kind: 'card', cityId: c.cityId, cardId: c.id }))}>
      <span className="mh-card-pic">
        <img src={resolveAssetUrl(museumThumb('cards', c.id))} alt="" width={360} height={320} loading="lazy" decoding="async" />
      </span>
      <strong>{c.nameZh}</strong>
      <span className="mh-sub">{c.note ?? `${c.cityNameZh}${c.drawn ? ' · 复原图' : ''}`}</span>
    </button>
  );
}

export function SceneTile({ s, onOpen }: { s: HomeScene; onOpen: (s: HomeScene) => void }) {
  return (
    <button type="button" className="mh-scene" onClick={tap(() => onOpen(s))}>
      <img src={resolveAssetUrl(museumThumb('scenes', s.id))} alt="" width={536} height={302} loading="lazy" decoding="async" />
      <span className="mh-scene-text">
        <strong>{s.nameZh}</strong>
        <span>{s.ref}</span>
      </span>
    </button>
  );
}

/** 特殊馆的入口横幅（宇宙天文馆）：和场景横幅同一个样子，图是远程缩略图 */
export function HallEntryTile({
  entry,
  onOpen,
}: {
  entry: { titleZh: string; titleEn: string; subZh: string; subEn: string; thumb: string };
  onOpen: () => void;
}) {
  return (
    <button type="button" className="mh-scene" onClick={tap(onOpen)}>
      <img src={entry.thumb} alt="" width={320} height={185} loading="lazy" decoding="async" />
      <span className="mh-scene-text">
        <strong>{hallText(entry.titleZh, entry.titleEn)}</strong>
        <span>{hallText(entry.subZh, entry.subEn)}</span>
      </span>
    </button>
  );
}

/** 货架标题：左边名字与一句话，右边「65 位」进完整列表 */
export function ShelfHead({ title, sub, more, onMore }: { title: string; sub?: string; more?: string; onMore?: () => void }) {
  return (
    <header className="mh-shelf-head">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {more && onMore && (
        <button type="button" className="mh-more" aria-label={`看全部${title}，${more}`} onClick={tap(onMore)}>
          <span>{more}</span>
          <SfIcon name="chevron-right" size={13} />
        </button>
      )}
    </header>
  );
}

/** 一排筛选胶囊 */
export function FilterPills<T extends string>({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: ReadonlyArray<{ id: T; label: string }>;
  value?: T;
  onPick: (id: T) => void;
}) {
  return (
    <div className="museum-strip mh-pills" role="group" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          aria-pressed={value === undefined ? undefined : value === it.id}
          className={`museum-pill${value === it.id ? ' is-active' : ''}`}
          onClick={() => {
            triggerHaptic('selection');
            onPick(it.id);
          }}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
