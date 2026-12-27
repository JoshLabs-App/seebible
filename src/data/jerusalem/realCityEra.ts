/**
 * 书卷章节对应真实耶路撒冷时代（D-355）。纯函数，书卷 id 与 src/data/books 一致（小写英文，如 1kgs）。
 *
 * 规则：
 * - solomon：创世记至路得记、约伯记（耶布斯/撒冷，只有大卫城山脊这一个最早轮廓可用）；撒上、撒下；王上 1–11；
 *   代上；代下 1–9；诗篇、箴言、传道书、雅歌（大卫、所罗门时代）。
 *   注意：王上 6 章以前圣殿尚未建成，是否隐藏圣殿由引擎按章节决定。
 * - hezekiah：王上 12–22；王下；代下 10–36；被掳前与被掳中的先知书（赛、耶、哀、结、但、何、珥、摩、俄、拿、弥、鸿、哈、番）。
 * - nehemiah：以斯拉记、尼希米记、以斯帖记、哈该书、撒迦利亚书、玛拉基书。
 * - herod：福音书、使徒行传及其余新约；未知书卷默认 herod。
 */

import type { RealJerusalemEra } from './realCityTypes';

const SOLOMON_BOOKS = new Set(['gen', 'exod', 'lev', 'num', 'deut', 'josh', 'judg', 'ruth', 'job', '1sam', '2sam', '1chr', 'ps', 'prov', 'eccl', 'song']);
const HEZEKIAH_BOOKS = new Set(['2kgs', 'isa', 'jer', 'lam', 'ezek', 'dan', 'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph']);
const NEHEMIAH_BOOKS = new Set(['ezra', 'neh', 'esth', 'hag', 'zech', 'mal']);

export function eraForChapter(bookId: string, chapter: number): RealJerusalemEra {
  const id = bookId.toLowerCase();
  if (id === '1kgs') return chapter <= 11 ? 'solomon' : 'hezekiah';
  if (id === '2chr') return chapter <= 9 ? 'solomon' : 'hezekiah';
  if (SOLOMON_BOOKS.has(id)) return 'solomon';
  if (HEZEKIAH_BOOKS.has(id)) return 'hezekiah';
  if (NEHEMIAH_BOOKS.has(id)) return 'nehemiah';
  return 'herod';
}

/**
 * 章节对应的圣殿状态（D-355，2026-12-08 定）：引擎据此开关圣殿、祭坛与所罗门王宫，不另设「耶布斯城」时代。
 * - none：圣殿未建（创–得、伯、撒上下、代上、诗、王上 1–5、代下 1–2）；所罗门王宫同样不画。
 * - building：建造中（王上 6–7、代下 3–4、拉 3–6、该、亚 1–8），画地基与脚手架或只画祭坛。
 * - ruins：被毁到重建前（王下 25、代下 36、耶 39–52、哀、拉 1–2），画废墟。
 * - standing：其余，圣殿完好。
 */
export type RealTempleState = 'none' | 'building' | 'standing' | 'ruins';

const NO_TEMPLE_BOOKS = new Set(['gen', 'exod', 'lev', 'num', 'deut', 'josh', 'judg', 'ruth', 'job', '1sam', '2sam', '1chr', 'ps']);

export function templeStateForChapter(bookId: string, chapter: number): RealTempleState {
  const id = bookId.toLowerCase();
  if (NO_TEMPLE_BOOKS.has(id)) return 'none';
  if (id === '1kgs') return chapter <= 5 ? 'none' : chapter <= 7 ? 'building' : 'standing';
  if (id === '2chr') return chapter <= 2 ? 'none' : chapter <= 4 ? 'building' : chapter === 36 ? 'ruins' : 'standing';
  if (id === '2kgs') return chapter === 25 ? 'ruins' : 'standing';
  if (id === 'jer') return chapter >= 39 ? 'ruins' : 'standing';
  if (id === 'lam') return 'ruins';
  if (id === 'ezra') return chapter <= 2 ? 'ruins' : chapter <= 6 ? 'building' : 'standing';
  if (id === 'hag') return 'building';
  if (id === 'zech') return chapter <= 8 ? 'building' : 'standing';
  return 'standing';
}
