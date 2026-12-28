import type { PersonAssetSpec } from '../personRegistryTypes';
import { ERA_MAP } from './extendedCastPack';

type EraCode = keyof typeof ERA_MAP;
type T1Row = readonly [
  personId: string,
  label: string,
  era: EraCode,
  target?: string,
  defaultSize?: number,
  extraEras?: readonly EraCode[],
];

const EMPTY_BASIS: readonly string[] = [];

/**
 * T1 全量补齐资产包（58 位新出立牌 + 30 位已有图 ID 别名映射）
 */
const T1_COMPLETE_ROWS: readonly T1Row[] = [
  ['arpachshad', '亚法撒', '1'],
  ['shelah', '沙拉', '1'],
  ['eber', '希伯', '1'],
  ['nahor', '拿鹤', '1'],
  ['heth', '赫', '1'],
  ['javan', '雅完', '1'],
  ['naphtali', '拿弗他利', '2'],
  ['zebulun', '西布伦', '2'],
  ['asher', '亚设', '2'],
  ['issachar', '以萨迦', '2'],
  ['teman', '提幔', '2'],
  ['kedar', '基达', '2'],
  ['anah', '亚拿', '2'],
  ['perez', '法勒斯', '3'],
  ['zerah', '谢拉', '3'],
  ['hezron', '希斯伦', '3'],
  ['machir', '玛吉', '3'],
  ['gershon', '革顺', '3'],
  ['kohath', '哥辖', '3'],
  ['merari', '米拉利', '3'],
  ['amram', '暗兰', '3'],
  ['izhar', '以斯哈', '3'],
  ['hebron', '希伯伦', '3'],
  ['uzziel', '乌薛', '3'],
  ['libni', '立尼', '3'],
  ['mahli', '抹利', '3'],
  ['mushi', '母示', '3'],
  ['nun', '嫩', '3'],
  ['amminadab', '亚米拿达', '3'],
  ['jephunneh', '耶孚尼', '3b'],
  ['nahshon', '拿顺', '3b'],
  ['zelophehad', '西罗非哈', '3b'],
  ['gilead', '基列', '3b'],
  ['sihon', '西宏', '3b'],
  ['og', '噩', '3b', undefined, 1.04],
  ['anak', '亚衲', '3b', undefined, 1.04],
  ['zeruiah', '洗鲁雅', '3c', undefined, 0.88],
  ['ner', '尼珥', '3c'],
  ['jehoiada_2sa_8_18', '耶何耶大', '3c'],
  ['jeduthun', '耶杜顿', '3c'],
  ['nebat', '尼八', '3c'],
  ['hadadezer', '哈大底谢', '3c'],
  ['joash_2ki_13_9', '约阿施', '3c'],
  ['tiglath_pileser', '提革拉毗尼色', '3c'],
  ['amoz', '亚摩斯', '3c'],
  ['remaliah', '利玛利', '3c'],
  ['nethaniah', '尼探雅', '3c'],
  ['kareah', '加利亚', '3c'],
  ['caleb_1ch_2_9', '迦勒', '3c'],
  ['jehozadak', '约萨答', '3c'],
  ['shealtiel', '撒拉铁', '3c'],
  ['pharaoh_1ki_3_1', '法老', '3'],
  ['hophra', '法老合弗拉', '3'],
  ['neriah', '尼利亚', '3d'],
  ['zechariah_father_of_john', '祭司撒迦利亚', '4', undefined, 0.95, ['4b']],
  ['tiberius', '提庇留', '4'],
  ['claudius', '革老丢', '5'],
  ['philemon', '腓利门', '5'],
  // 已有图 ID 别名映射（30 位）
  ['pharaoh', '法老', '3', 'pharaoh_exodus', 0.96, ['3b']],
  ['pharaoh_gen_37_36', '法老', '3', 'pharaoh_joseph'],
  ['pharaoh_exo_1_11', '埃及新王', '3', 'pharaoh_oppression'],
  ['ahaziah', '亚哈谢', '3c', 'ahaziah_judah'],
  ['herod', '希律·安提帕', '4', 'herod_antipas'],
  ['herod_mat_2_1', '大希律王', '4', 'herod_great'],
  ['joash', '约阿施', '3c', 'joash_judah'],
  ['manasseh_2ki_20_21', '玛拿西', '3c', 'manasseh_judah'],
  ['abimelech_gen_20_2', '亚比米勒', '2', 'abimelech'],
  ['joram', '约兰', '3c', 'joram_israel'],
  ['ishmael_2ki_25_23', '以实玛利', '3c', 'ishmael_nethaniah'],
  ['joshua_ezr_2_2', '约书亚', '3e', 'jeshua'],
  ['micah_jdg_17_1', '米迦', '3b', 'micah_ephraim'],
  ['ben_hadad', '便哈达', '3c', 'benhadad_i'],
  ['joseph_of_nazareth', '约瑟', '4', 'joseph_gospel'],
  ['philip_mat_10_3', '腓力', '4', 'philip'],
  ['jehoahaz', '约哈斯', '3c', 'jehoahaz_israel'],
  ['jeroboam_2ki_13_13', '耶罗波安', '3c', 'jeroboam_ii'],
  ['gad_1sa_22_5', '迦得', '3c', 'gad'],
  ['ish_bosheth', '伊施波设', '3c', 'ishbosheth'],
  ['shechem', '示剑', '2', 'shechem_son_of_hamor'],
  ['james_brother_of_jesus', '雅各', '4', 'james/elder_stand.webp', 0.95, ['4b']],
  ['mary_luk_10_39', '马利亚', '4', 'mary_bethany', 0.88],
  ['zechariah_prophet', '撒迦利亚', '3e', 'zechariah'],
  ['mark', '马可', '5', 'john_mark'],
  ['joel_jol_1_1', '约珥', '3c', 'joel'],
  ['gomer_hos_1_3', '歌篾', '3c', 'gomer', 0.88],
  ['nahum_nam_1_1', '那鸿', '3c', 'nahum'],
  ['obadiah_oba_1_1', '俄巴底亚', '3c', 'obadiah'],
  ['zephaniah_zep_1_1', '西番雅', '3c', 'zephaniah'],
];

export const T1_COMPLETE_PACK: readonly PersonAssetSpec[] = T1_COMPLETE_ROWS.map(
  ([personId, label, era, target, defaultSize, extraEras]) => {
    const seg = target ?? personId;
    const spriteUrl = `/sprites/persons/${seg.includes('/') ? seg : `${seg}/prime_stand.webp`}`;
    const size = defaultSize ?? 0.95;
    const lifeStage = spriteUrl.includes('elder') ? 'elder' : 'prime';
    const eras: readonly EraCode[] = extraEras ? [era, ...extraEras] : [era];
    return {
      personId,
      tier: 'T1',
      variants: eras.map((e, idx) => ({
        variantId: idx === 0 ? 'default' : `era_${e}`,
        label,
        lifeStage,
        scripturalAgeNote: '',
        eraStage: ERA_MAP[e],
        scripturalBasis: EMPTY_BASIS,
        spriteUrl,
        defaultSize: size,
      })),
    };
  },
);
