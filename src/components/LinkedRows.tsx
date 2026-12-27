/**
 * 人物与文物互通的列表（D-523）：人物卡「相关文物」与展品页「相关人物」共用同一种行，
 * 左边小图、中间名字与一句说明、右边关系标签；先列几条，其余点「看全部」展开。
 */

import '../styles/seamless/linked-rows.css';
import { useEffect, useState } from 'preact/hooks';
import {
  findMuseumPerson,
  loadMuseumPeople,
  PERSON_LINK_LABEL,
  type MuseumPerson,
  type PersonArtifactLink,
} from '../data/archaeology/museumPeople';
import { openLinkedPage } from '../state/linkedPages';
import { resolveAssetUrl } from '../utils/assetUrl';
import { triggerHaptic } from '../utils/nativeBridge';
import { SfIcon } from './SfIcons';

interface LinkedRow {
  id: string;
  title: string;
  note: string;
  link: PersonArtifactLink;
  imageUrl?: string;
  onOpen: () => void;
}

const FIRST_ROWS = 4;

function LinkedRowList({ heading, rows, portrait }: { heading: string; rows: LinkedRow[]; portrait?: boolean }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const shown = all ? rows : rows.slice(0, FIRST_ROWS);
  return (
    <section className="linked-rows" aria-label={heading}>
      <h3 className="linked-rows-title">
        {heading} · {rows.length}
      </h3>
      <ul>
        {shown.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="linked-row"
              onClick={() => {
                triggerHaptic('light');
                r.onOpen();
              }}
            >
              <span className={`linked-row-thumb${portrait ? ' is-portrait' : ''}`} aria-hidden="true">
                {r.imageUrl ? (
                  <img src={resolveAssetUrl(r.imageUrl)} alt="" loading="lazy" decoding="async" />
                ) : (
                  <SfIcon name={portrait ? 'person' : 'museum'} size={20} />
                )}
              </span>
              <span className="linked-row-main">
                <span className="linked-row-head">
                  <strong>{r.title}</strong>
                  <span className={`linked-row-tag is-${r.link}`}>{PERSON_LINK_LABEL[r.link]}</span>
                </span>
                <span className="linked-row-note">{r.note}</span>
              </span>
              <SfIcon name="chevron-right" size={13} />
            </button>
          </li>
        ))}
      </ul>
      {!all && rows.length > FIRST_ROWS && (
        <button type="button" className="linked-rows-more" onClick={() => setAll(true)}>
          看全部 {rows.length} 条
        </button>
      )}
    </section>
  );
}

function useMuseumPeople(): MuseumPerson[] {
  const [people, setPeople] = useState<MuseumPerson[]>([]);
  useEffect(() => {
    let alive = true;
    loadMuseumPeople()
      .then((p) => alive && setPeople(p))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return people;
}

/** 人物卡里的「相关文物」 */
export function PersonArtifactRows({ bookId, personKey }: { bookId: string; personKey: string }) {
  const person = findMuseumPerson(useMuseumPeople(), bookId, personKey);
  return (
    <LinkedRowList
      key={person?.id}
      heading="相关文物与遗址"
      rows={(person?.cards ?? []).map((c) => ({
        id: c.cardId,
        title: c.titleZh,
        note: c.note,
        link: c.link,
        imageUrl: c.imageUrl,
        onOpen: () => openLinkedPage({ kind: 'card', cityId: c.cityId, cardId: c.cardId }),
      }))}
    />
  );
}

/** 展品页里的「相关人物」 */
export function ArtifactPersonRows({ cardId }: { cardId: string }) {
  const people = useMuseumPeople().filter((p) => p.cards.some((c) => c.cardId === cardId));
  const [portraitOf, setPortraitOf] = useState<((id: string) => string | undefined) | null>(null);
  const hasPeople = people.length > 0;
  useEffect(() => {
    if (!hasPeople) return undefined;
    let alive = true;
    import('../data/personAssets')
      .then((m) => alive && setPortraitOf(() => (id: string) => m.getPersonVariants(id)[0]?.spriteUrl))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [hasPeople]);
  return (
    <LinkedRowList
      key={cardId}
      heading="相关人物"
      portrait
      rows={people.map((p) => {
        const c = p.cards.find((x) => x.cardId === cardId)!;
        const [bookId, personKey] = p.keys[0].split(':');
        return {
          id: p.id,
          title: p.nameZh,
          note: c.note,
          link: c.link,
          imageUrl: portraitOf?.(personKey) ?? portraitOf?.(p.id),
          onOpen: () => openLinkedPage({ kind: 'person', bookId, personKey }),
        };
      })}
    />
  );
}
