/**
 * 宇宙之旅经文的分行（事项 216 第三轮）：太空里经文以屏幕正中为轴，尽量不断行。
 * 先按逗号、分号、句号把经文拆成小句，再按可用宽度把小句连成行：行数取最少，
 * 各行尽量一样宽，只在标点后换行，不出只有一两个字的孤字行。经文文字本身一字不动。
 * 界面层（CosmicJourneyLayer）和单测用的是同一个函数。
 */

export type VerseLang = 'zh' | 'en';

const ZH_BREAK = /(?<=[，；。：？！])/;
const EN_BREAK = /(?<=[,;:.?!])\s+/;

/** 一个字占多宽（以一个汉字为 1）：英文字母平均约半个汉字宽 */
export function textUnits(text: string, lang: VerseLang): number {
  return lang === 'zh' ? text.length : text.length * 0.5;
}

/** 把逐行存的经文连回原文，再拆成小句；太短的小句（如「你，」「便说：」）并到后一句，免得单独成行 */
export function verseClauses(lines: readonly string[], lang: VerseLang): string[] {
  const full = lines.join(lang === 'zh' ? '' : ' ');
  const raw = full.split(lang === 'zh' ? ZH_BREAK : EN_BREAK).filter((s) => s.length > 0);
  const minUnits = lang === 'zh' ? 5 : 6;
  const out: string[] = [];
  let carry = '';
  for (const piece of raw) {
    const cur = carry ? carry + (lang === 'zh' ? '' : ' ') + piece : piece;
    if (textUnits(cur, lang) < minUnits) {
      carry = cur;
      continue;
    }
    out.push(cur);
    carry = '';
  }
  if (carry) {
    if (out.length) out[out.length - 1] += (lang === 'zh' ? '' : ' ') + carry;
    else out.push(carry);
  }
  return out;
}

/**
 * 把小句连成行。maxUnits：一行最多放多少（汉字数）；softOne：整节超过这个宽度就至少排两行
 * （一行太长不好读）。行数取最少，在此前提下让各行宽度尽量接近。单个小句超过一行时独占一行。
 */
export function wrapClauses(clauses: readonly string[], lang: VerseLang, maxUnits: number, softOne = maxUnits): string[] {
  const gap = lang === 'zh' ? 0 : 0.5;
  const w = clauses.map((c) => textUnits(c, lang));
  const n = clauses.length;
  if (n === 0) return [];
  const span = (i: number, j: number) => {
    let s = 0;
    for (let k = i; k < j; k++) s += w[k] + (k > i ? gap : 0);
    return s;
  };
  // 一句话说完（句号、问号、叹号）后面最好换行：句子夹在行中间要加一点代价
  const midStops = (i: number, j: number) => {
    let c = 0;
    for (let k = i; k < j - 1; k++) if (/[。？！.?!]$/.test(clauses[k])) c++;
    return c;
  };
  const total = span(0, n);
  const fits = (i: number, j: number) => j - i === 1 || span(i, j) <= maxUnits;
  const minLines = Math.max(1, Math.ceil(total / maxUnits), total > softOne ? 2 : 1);
  for (let lines = Math.min(minLines, n); lines <= n; lines++) {
    // best[k][j]：前 j 个小句排成 k 行的最小「宽度平方和」
    const best: number[][] = Array.from({ length: lines + 1 }, () => new Array<number>(n + 1).fill(Infinity));
    const cut: number[][] = Array.from({ length: lines + 1 }, () => new Array<number>(n + 1).fill(-1));
    best[0][0] = 0;
    for (let k = 1; k <= lines; k++) {
      for (let j = k; j <= n; j++) {
        for (let i = k - 1; i < j; i++) {
          if (best[k - 1][i] === Infinity || !fits(i, j)) continue;
          const cost = best[k - 1][i] + span(i, j) ** 2 + midStops(i, j) * 40;
          if (cost < best[k][j]) {
            best[k][j] = cost;
            cut[k][j] = i;
          }
        }
      }
    }
    if (best[lines][n] === Infinity) continue;
    const out: string[] = [];
    let j = n;
    for (let k = lines; k >= 1; k--) {
      const i = cut[k][j];
      out.unshift(clauses.slice(i, j).join(lang === 'zh' ? '' : ' '));
      j = i;
    }
    return out;
  }
  return [...clauses];
}

/** 版面参数：与 cosmic-journey.css 里的字号、字距、最大宽度一一对应，改一处要改两处 */
export const VERSE_BOX = {
  /** 经文块最大宽度（像素）与占屏宽的比例 */
  maxWidthPx: 1180,
  widthRatio: 0.94,
  /** 窄屏（宽不超过 520）：两边各让出拉杆细线加 8px 的余量 */
  narrowMaxPx: 520,
  narrowSidePx: 34,
  /** 一个字的步进（字号 + 字距）：宽屏中文 21px + 0.14em、英文 18px；窄屏中文 16px + 0.06em、英文 15px */
  stepWide: { zh: 21 * 1.14, en: 18 * 1.02 },
  stepNarrow: { zh: 16 * 1.06, en: 15 * 1.02 },
  /** 整节超过这么多汉字宽就至少排两行 */
  softOneUnits: 30,
} as const;

/** 给定画面宽度，一行最多放多少（汉字数） */
export function verseMaxUnits(viewportWidth: number, lang: VerseLang): number {
  const narrow = viewportWidth <= VERSE_BOX.narrowMaxPx;
  const box = narrow ? viewportWidth - VERSE_BOX.narrowSidePx * 2 : Math.min(VERSE_BOX.maxWidthPx, viewportWidth * VERSE_BOX.widthRatio);
  const step = narrow ? VERSE_BOX.stepNarrow[lang] : VERSE_BOX.stepWide[lang];
  return Math.max(8, Math.floor(box / step));
}

/** 界面层直接用：这一节在这个画面宽度下排成哪几行 */
export function layoutVerse(lines: readonly string[], lang: VerseLang, viewportWidth: number): string[] {
  return wrapClauses(verseClauses(lines, lang), lang, verseMaxUnits(viewportWidth, lang), VERSE_BOX.softOneUnits);
}
