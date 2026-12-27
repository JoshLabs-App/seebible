/**
 * 按章运镜数据（D-539）：一章停在哪里、属于哪一段行程、走到第几站。
 * 只放经文写明的地点与先后；拿不准的写 approx 并在 docs/CHAPTER-SHOTS.md 列出。
 * 新增一卷：照 acts.ts 写一份，在 index.ts 的 LOADERS 里登记即可，引擎与界面不用动。
 */

export interface ShotStop {
  /** 和合本地名 */
  name: string;
  lat: number;
  lon: number;
  /** 经文出处（如「徒 13:4」） */
  ref: string;
  /** 地标库 ID（有就填，资料卡可用） */
  placeId?: string;
  /** 经文只写到地区或「对面」，坐标取示意点 */
  approx?: boolean;
}

/** 只为让线贴着海岸或大路走的折点，不是经文地名，不标点 */
export interface ShotVia {
  via: true;
  lat: number;
  lon: number;
}

export type ShotPoint = ShotStop | ShotVia;

export interface ShotJourney {
  id: string;
  /** 行程名（如「保罗第一次旅行」） */
  label: string;
  /** 经文范围（如「徒 13:4–14:26」） */
  ref: string;
  points: ShotPoint[];
}

export interface ChapterShot {
  /** 本章所在位置（没有行程时镜头停在这里） */
  at: ShotStop;
  /**
   * event：经文写明事件发生在这里；author：停在作者所在地；recipient：停在收信人所在地。
   * 后两种不做路线动画。
   */
  basis: 'event' | 'author' | 'recipient';
  /**
   * 本章在哪段行程里：from / to 是该行程「站」的序号（不数折点），from 到 to 是本章走的这一段。
   * focus：本章主要篇幅所在的那一站（徒 18 主要在哥林多，章末才到安提阿）。镜头和金色的点停在 focus，
   * 线仍画到 to，章末去向看得出来；不写就是 to。at 必须是 focus 这一站。
   */
  journey?: { id: string; from: number; to: number; focus?: number };
}

/**
 * 单章定制（docs/CHAPTER-SHOTS.md「通用默认 + 单章定制」）：不登记的章一律走通用运镜；
 * 哪一章要按自己的内容优化，就在 custom.ts 里给它登记一行。
 */
export interface ChapterShotCustom {
  /** 航行分幕：镜头交回分幕，船（或步行队伍）跟着朗读一段段走；本章路线只作淡色底线 */
  voyage?: true;
  /** 落定时把多宽的地面框进画面（公里）；不写按本章这一段自动算 */
  restSpanKm?: number;
  /** 读到哪一节，金色的点就移到那一节所在的那一站并亮出站名（启 2–3 七教会）；不写金点停在落点不动 */
  followVerse?: true;
  /** 停留时慢慢拉远到的范围 [[西, 南], [东, 北]]；不写按通用规则（圣地全貌 / 行程全貌） */
  region?: [[number, number], [number, number]];
}

export interface BookShots {
  bookId: string;
  journeys: Record<string, ShotJourney>;
  chapters: Record<number, ChapterShot>;
}
