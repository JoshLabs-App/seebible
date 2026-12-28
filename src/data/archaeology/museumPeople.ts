/**
 * 文物与圣经人物对应表（D-523）的按需加载与查询。
 * 真源 museumPeople.json，经 npm run museum:pack 补上展品名与图片后输出 people.json。
 * 人物用「书卷:人物编号」认（与经文分幕索引同一套编号），不按名字猜，防同名错认。
 */

import { fetchPackJson } from '../../utils/assetUrl';

/** named 文物上写有名字；likely 可能是本人，仍有讨论；context 相关背景 */
export type PersonArtifactLink = 'named' | 'likely' | 'context';

export interface PersonArtifact {
  cityId: string;
  cardId: string;
  link: PersonArtifactLink;
  note: string;
  titleZh: string;
  imageUrl?: string;
}

export interface MuseumPerson {
  id: string;
  nameZh: string;
  /** 「书卷:人物编号」，第一个是打开人物卡时用的书卷 */
  keys: string[];
  cards: PersonArtifact[];
}

export const PERSON_LINK_LABEL: Record<PersonArtifactLink, string> = {
  named: '写有名字',
  likely: '可能是本人',
  context: '相关背景',
};

/** 分幕索引的书卷编号与站内书卷编号有两处不同 */
const BEATS_BOOK_ID: Record<string, string> = { exod: 'exo', deut: 'deu' };

let cache: Promise<MuseumPerson[]> | null = null;

export function loadMuseumPeople(): Promise<MuseumPerson[]> {
  if (!cache) {
    cache = fetchPackJson<{ people: MuseumPerson[] }>('/data/packs/archaeology/people.json')
      .then((d) => d.people)
      .catch((err) => {
        cache = null;
        throw err;
      });
  }
  return cache;
}

export function findMuseumPerson(
  people: readonly MuseumPerson[],
  bookId: string,
  personKey: string,
): MuseumPerson | undefined {
  const key = `${BEATS_BOOK_ID[bookId] ?? bookId}:${personKey}`;
  return people.find((p) => p.keys.includes(key));
}
