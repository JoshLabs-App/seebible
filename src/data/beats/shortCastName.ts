/**
 * 人物栏名牌的极简短名（JOSHUA 2026-12-12「人物的名字应该极简」）：
 * 只改名牌上显示的字，人物卡、读屏标签仍用全名。
 * 规则依次：去掉括号注；「某某的儿子雅各」「抹大拉的马利亚」取「的」后面的名字；
 * 「古利奈人西门」「大祭司该亚法」去掉籍贯、职衔前缀。取不出像样的名字就保留全名。
 */

const KIN_PREFIX = /^(母亲|父亲|儿子|女儿|妻子|丈夫|兄弟|姐妹)/;
const KIN_ONLY = /^(母亲|父亲|儿子|女儿|妻子|妻|丈夫|兄弟|姐妹|外甥|妾|仆人|使女)$/;
const TITLE_PREFIX = /^(大祭司|祭司长|法利赛人|撒都该人|奋锐党的?|税吏)(.{2,4})$/;
const PLACE_PREFIX = /^(.{2,4})人([^的]{2,3})$/;

/** 门徒群体等没有名字可取的固定写法 */
const FIXED: Record<string, string> = {
  另外两个门徒: '另两门徒',
  耶稣所爱的那门徒: '那门徒',
  分封王希律: '希律',
  分封的王希律: '希律',
};

export function shortCastName(full: string): string {
  const raw = full.trim();
  if (FIXED[raw]) return FIXED[raw];
  let name = raw.replace(/（[^）]*）|\([^)]*\)/g, '').trim() || raw;
  if (name.length <= 4) return name;

  const de = name.lastIndexOf('的');
  if (de > 0 && de < name.length - 1) {
    let tail = name.slice(de + 1);
    const kin = KIN_PREFIX.exec(tail);
    if (kin && tail.length - kin[0].length >= 2) tail = tail.slice(kin[0].length);
    if (tail.length >= 2 && !KIN_ONLY.test(tail) && !/人$|者$/.test(tail)) name = tail;
  }

  const title = TITLE_PREFIX.exec(name);
  if (title) return title[2];
  const place = PLACE_PREFIX.exec(name);
  if (place && !/^(犹大|以色列)王/.test(name)) return place[2];
  return name;
}
