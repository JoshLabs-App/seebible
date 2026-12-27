/**
 * 全圣经 66 卷地理坐标、双轨排序（正典顺序 1–66 / 真实历史年代排布 1–66）与路线地标总库
 * 聚合入口：按正典分组拆分至 src/data/books/* 子模块维护。
 */

import { NT_GENERAL_REV_BOOKS } from './books/ntGeneralAndRevelation';
import { NT_GOSPELS_ACTS_BOOKS } from './books/ntGospelsActs';
import { NT_PAUL_GENERAL_BOOKS } from './books/ntPaulAndGeneral';
import { OT_LAW_HISTORY_BOOKS } from './books/otLawHistory';
import { OT_MINOR_PROPHETS_BOOKS } from './books/otMinorProphets';
import { OT_POETRY_MAJOR_PROPHETS_BOOKS } from './books/otPoetryMajorProphets';
import type { BibleBookSpec } from './books/types';

export {
  BIBLE_CATEGORIES,
  HISTORY_STAGES,
  type BibleBookCategory,
  type BibleBookSpec,
  type BibleCategoryMeta,
  type HistoryStageId,
  type HistoryStageMeta,
} from './books/types';

export const BIBLE_BOOKS_66: BibleBookSpec[] = [
  ...OT_LAW_HISTORY_BOOKS,
  ...OT_POETRY_MAJOR_PROPHETS_BOOKS,
  ...OT_MINOR_PROPHETS_BOOKS,
  ...NT_GOSPELS_ACTS_BOOKS,
  ...NT_PAUL_GENERAL_BOOKS,
  ...NT_GENERAL_REV_BOOKS,
];

export const BIBLE_BOOK_BY_ID = new Map<string, BibleBookSpec>(
  BIBLE_BOOKS_66.map((b) => [b.id, b]),
);

export const BIBLE_BOOKS_CANONICAL: BibleBookSpec[] = [...BIBLE_BOOKS_66].sort(
  (a, b) => a.canonOrder - b.canonOrder,
);

export const BIBLE_BOOKS_CHRONOLOGICAL: BibleBookSpec[] = [...BIBLE_BOOKS_66].sort(
  (a, b) => a.chronoOrder - b.chronoOrder,
);

export const TOTAL_BIBLE_CHAPTERS = BIBLE_BOOKS_66.reduce((sum, b) => sum + b.chapters, 0);
