/**
 * 博物馆首页目录（D-524）的按需加载与搜索：人物、考古、场景三类，供三排货架、完整列表和搜索共用。
 * 由 npm run museum:pack 从展馆档案、人物对应表、地标表汇成 home.json；小图由 scripts/make-museum-thumbs.py 出。
 */

import { fetchPackJson } from '../../utils/assetUrl';
import { BIBLE_BOOKS_66 } from '../bibleBooks66';
import type { BibleEraId } from '../bibleWorldTypes';
import type { MuseumArtifactCategory } from './types';

export interface HomePerson {
  id: string;
  nameZh: string;
  /** 「书卷:人物编号」，打开人物卡用 */
  key: string;
  testament: 'ot' | 'nt';
  count: number;
}

export interface HomeCard {
  id: string;
  cityId: string;
  cityNameZh: string;
  /** 去掉括注的短名；fullNameZh 是全名 */
  nameZh: string;
  fullNameZh: string;
  nameEn: string;
  category: MuseumArtifactCategory;
  /** 文物上写有圣经人物的名字 */
  named?: boolean;
  /** 配图是本馆复原图，不是实物照片 */
  drawn?: boolean;
  /** 货架上的一句话 */
  note?: string;
  /** 相关人物名，搜人名时能带出文物 */
  who?: string;
  refs: string;
}

export interface HomeScene {
  /** 地标 id，大图在 /banners/landmarks/<id>.webp */
  id: string;
  nameZh: string;
  placeZh: string;
  eraId: BibleEraId;
  ref: string;
  verse: string;
}

export interface MuseumHomeData {
  shelves: Record<'people' | 'cards' | 'scenes', string[]>;
  people: HomePerson[];
  cards: HomeCard[];
  scenes: HomeScene[];
}

let cache: Promise<MuseumHomeData> | null = null;

export function loadMuseumHome(): Promise<MuseumHomeData> {
  if (!cache) {
    cache = fetchPackJson<MuseumHomeData>('/data/packs/archaeology/home.json').catch((err) => {
      cache = null;
      throw err;
    });
  }
  return cache;
}

export function museumThumb(kind: 'people' | 'cards' | 'scenes', id: string): string {
  return `/museum-thumbs/${kind}/${id}.webp`;
}

export interface RefTarget {
  bookId: string;
  shortName: string;
  testament: 'ot' | 'nt';
  /** 只写了书卷名时没有章 */
  chapter?: number;
}

/** 「王下 18:2」「列王纪下 18 章」「以赛亚书」拆成书卷与章；简称必须带章号，免得「约旦河」被当成约翰福音 */
export function parseRef(raw: string): RefTarget | null {
  const m = raw.trim().match(/^([^\d\s]+)\s*(\d+)?/);
  if (!m) return null;
  const book = BIBLE_BOOKS_66.find((b) => b.name === m[1] || (m[2] && b.shortName === m[1]));
  if (!book) return null;
  return { bookId: book.id, shortName: book.shortName, testament: book.testament, ...(m[2] ? { chapter: Number(m[2]) } : {}) };
}

export function refsOf(refs: string): RefTarget[] {
  return refs.split('；').map(parseRef).filter((r): r is RefTarget => r !== null);
}

/** 搜人物、文物、地名或经文出处；空格隔开的几个词都要对上 */
export function searchMuseum(data: MuseumHomeData, query: string): Pick<MuseumHomeData, 'people' | 'cards' | 'scenes'> {
  const want = parseRef(query);
  if (want) {
    const hit = (refs: string) =>
      refsOf(refs).some((r) => r.bookId === want.bookId && (want.chapter === undefined || r.chapter === want.chapter));
    return { people: [], cards: data.cards.filter((c) => hit(c.refs)), scenes: data.scenes.filter((s) => hit(s.ref)) };
  }
  const words = query.trim().toLowerCase().split(/\s+/);
  const has = (...texts: Array<string | undefined>) => {
    const all = texts.join(' ').toLowerCase();
    return words.every((w) => all.includes(w));
  };
  return {
    people: data.people.filter((p) => has(p.nameZh)),
    cards: data.cards.filter((c) => has(c.fullNameZh, c.nameEn, c.cityNameZh, c.who, c.note)),
    scenes: data.scenes.filter((s) => has(s.nameZh, s.placeZh, s.verse)),
  };
}
