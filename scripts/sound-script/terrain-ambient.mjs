/**
 * 其他环境声与地貌对得上（O-69，JOSHUA 2026-12-20：风、鸟、人群等像水声一样按规则逐幕核对）。
 * 通用选声层按经文关键词选声，比喻和提及也会中：书信里的「羊群」「买卖」、先知书里的「树林」、
 * 「洪水」只是提到、人在巴比伦提到圣殿；没中任何词的幕一律垫旷野风，城里屋里也是旷野风。
 * 这里在所有规则之后统一把关，只管通用层选出来的声（逐卷逐章专门规则定的声不动）：
 *   雨声      → 经文要真在下雨（大雨、沛雨、甘霖、下雨），或挪亚洪水那几章
 *   书信、箴言、传道书 → 讲道理的经文，关键词多是比喻：不放牧场、树林、市集、火、雷、夜虫、殿院、脚步；
 *                        写着监牢锁链的才留石室回声
 *   牧场、林鸟 → 人在城里、殿里、屋里就不放（约 10 好牧人是在耶路撒冷讲的比喻）
 *   市集      → 经文要写着市集、市上、作坊、银匠；只有「买卖」「织布」不算
 *   殿院      → 人在外邦（巴比伦、罗马、书珊、尼尼微、埃及等）只是提到圣殿，不放
 *   垫底的风  → 人在城里、殿里、屋里用古城石门风声；旷野、山、谷、路上、营地才用旷野风
 * 改规则只改这里；改完跑 `node scripts/gen-sound-scripts.mjs --water-audit`，清单见 docs/SOUND-AMBIENT-AUDIT.md。
 */

const LETTER_BOOKS = new Set([
  'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm',
  'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'prov', 'eccl',
]);
/** 讲道理的经文里不放的声（都是通用层按关键词选的） */
const LETTER_DROP = ['pasture_flock_loop', 'forest_birds', 'bazaar_workshops', 'hearth_fire', 'storm_thunder', 'night_crickets', 'sanctuary_courtyard', 'caravan_footsteps', 'rain_deluge'];

const WILD_LABEL = /旷野|山|岭|谷|野地|路上|途中|田|河|溪|海|湖|营|平原|洞|地$|地（|境|列国|列邦|伊甸|洪水|乌斯|至|→|往/;
const CITY_LABEL = /耶路撒冷|锡安|撒玛利亚|巴比伦|罗马|哥林多|以弗所|安提阿|书珊|尼尼微|大马色|该撒利亚|迦百农|伯利恒|拿撒勒|希伯仑|耶利哥|示剑|示罗|推罗|腓立比|帖撒罗尼迦|雅典|城|宫|殿|会堂|公会|公厅|家|屋|院|楼|监|廷|住处/;
const FOREIGN_LABEL = /巴比伦|罗马|书珊|尼尼微|哥林多|以弗所|埃及|波斯|该撒利亚|雅典|大马色|提勒亚毕/;

const NAMES = {
  rain_deluge: '雨声', pasture_flock_loop: '牧场羊群声', forest_birds: '林鸟声', bazaar_workshops: '市集作坊声',
  hearth_fire: '火声', storm_thunder: '雷暴声', night_crickets: '夜虫声', sanctuary_courtyard: '殿院声',
  caravan_footsteps: '行路脚步声', cave_tomb_echo: '石室回声', desert_wind: '旷野风', ancient_city_gate: '古城石门风声',
};

/** 这一幕人在城里、殿里、屋里（看幕的地名，不看经文：经文里的「家」「城」多是提及） */
export function isCityLabel(label) {
  return CITY_LABEL.test(label) && !WILD_LABEL.test(label);
}

/**
 * @returns {string[]} 改了什么（给清单用），没改返回空数组
 */
export function applyTerrainAmbient(bookKey, ch, beat, text, ambRaw, pinned = new Set()) {
  const changes = [];
  const label = beat.placeLabel || '';
  const event = `${beat.title || ''} ${beat.event || ''}`;
  const has = (k) => ambRaw[k] !== undefined;
  const drop = (k, why) => { if (has(k) && !pinned.has(k)) { delete ambRaw[k]; changes.push(`去掉${NAMES[k]}（${why}）`); } };
  const city = isCityLabel(label);
  // 创 1、启示录天上的异象另有专门安排
  if ((bookKey === 'gen' && ch === 1) || bookKey === 'rev') return changes;

  const flood = bookKey === 'gen' && ch >= 6 && ch <= 9;
  if (!flood && !/大雨|沛雨|甘霖|下雨|降雨|雨中|雨水降/.test(event)) drop('rain_deluge', '经文没有在下雨，只是提到洪水');

  if (LETTER_BOOKS.has(bookKey)) {
    for (const k of LETTER_DROP) drop(k, '讲道理的经文，这个词是比喻或提及');
    if (!/监|锁链|捆锁|被囚|囚犯/.test(text)) drop('cave_tomb_echo', '经文没有写监牢、洞、墓');
  }
  if (city) {
    drop('pasture_flock_loop', '人在城里，羊群是比喻或提及');
    drop('forest_birds', '人在城里，树林是比喻或提及');
  }
  if (!/市集|市上|街市|作坊|银匠|铜匠/.test(event)) drop('bazaar_workshops', '经文没有写市集、作坊，只有买卖或织布这类词');
  if (FOREIGN_LABEL.test(label) && !/耶路撒冷|圣殿|会幕/.test(label)) drop('sanctuary_courtyard', '人在外邦，只是提到圣殿');

  // 垫底的风：城里用古城石门风声，旷野才用旷野风
  const keys = Object.keys(ambRaw);
  if (keys.length === 0) {
    ambRaw[city ? 'ancient_city_gate' : 'desert_wind'] = city ? 0.15 : 0.14;
    if (changes.length) changes.push(`垫${city ? '古城石门风声' : '旷野风'}`);
  } else if (city && has('desert_wind') && !pinned.has('desert_wind')) {
    const only = keys.length === 1;
    delete ambRaw.desert_wind;
    if (!has('ancient_city_gate') && only) ambRaw.ancient_city_gate = 0.15;
    changes.push(only ? '旷野风改成古城石门风声（人在城里）' : '去掉旷野风（人在城里）');
  }
  return changes;
}
