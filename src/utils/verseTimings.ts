/**
 * 和合本整章朗读的逐节时间轴（来自 AskBible，与 media.fhl.net/unvdavid 录音对齐的 cuv-v20 一套）
 */

import { BRAND_META, toUsfmCode } from './askbibleBridge';
import { GEN1_TIMINGS_CUV } from '../data/gen1Verses';

export interface VerseTiming {
  verse: number;
  start: number;
  end: number;
}

const cache = new Map<string, Promise<VerseTiming[] | null>>();

export function fetchVerseTimings(bookId: string, chapter: number): Promise<VerseTiming[] | null> {
  const usfm = toUsfmCode(bookId);
  if (usfm === 'GEN' && chapter === 1) {
    return Promise.resolve(GEN1_TIMINGS_CUV.map((row) => ({ ...row })));
  }
  const key = `${usfm}-${chapter}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetch(`${BRAND_META.askBibleOrigin}/verse-timings/cuv-v20/${encodeURIComponent(key)}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (!Array.isArray(raw) || raw.length === 0) return null;
        const rows: VerseTiming[] = [];
        for (const item of raw) {
          const verse = Number(item?.verse);
          const start = Number(item?.start);
          const end = Number(item?.end);
          if (!Number.isInteger(verse) || !Number.isFinite(start) || !Number.isFinite(end)) return null;
          rows.push({ verse, start, end });
        }
        return rows;
      })
      .catch(() => null);
    cache.set(key, pending);
  }
  return pending;
}

/** 没有对齐时间轴时，按各节字数比例估算（开头留出报卷名章号的时间） */
export function estimateVerseTimings(
  verses: readonly { verse: number; text: string }[],
  durationSec: number,
): VerseTiming[] | null {
  if (verses.length === 0 || !Number.isFinite(durationSec) || durationSec <= 0) return null;
  const lead = Math.min(5, durationSec * 0.04);
  const total = verses.reduce((sum, v) => sum + Math.max(4, v.text.length), 0);
  let cursor = lead;
  return verses.map((v) => {
    const span = ((durationSec - lead) * Math.max(4, v.text.length)) / total;
    const row = { verse: v.verse, start: cursor, end: cursor + span };
    cursor += span;
    return row;
  });
}

export function verseAtTime(timings: readonly VerseTiming[], t: number): number | null {
  if (timings.length === 0 || t < timings[0].start) return null;
  let lo = 0;
  let hi = timings.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timings[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return timings[lo].verse;
}
