/**
 * 全书 66 卷人物立牌统一路由与时代分期造型表
 *
 * 1. 严守神学红线：父神、使者、天使、撒但/魔鬼一律禁止上台；
 * 2. 严守年龄分期：婴孩/童子无对应儿童立牌不上台，高频核心人物按卷/章/节切换年龄与时代变体；
 * 3. 同名消歧：不同书卷中同名异人（如耶利米书的亚撒利雅/哈拿尼雅/以实玛利、路加福音的撒迦利亚/西面等）不误套他卷专属立牌；
 * 4. 成年未出图与群体人物按书卷所属历史时代回退至考据合规通用原型。
 */

import { getPersonVariants } from '../personAssets';
import { GENERIC_ROLE_SPRITE, type CastLook, type GenericRole } from './genLooks';

const THEOLOGICAL_BLACKLIST = new Set([
  'god', 'yahweh', 'lord', 'holy_spirit', 'spirit',
  'angel', 'angel_of_lord', 'gabriel', 'michael',
  'satan', 'devil', 'cherub', 'seraph', 'dragon', 'beast',
]);

const CHILD_SKIP_KEYS = new Set([
  'jezreel', 'loruhamah', 'loammi',
  'shear_jashub', 'maher_shalal_hash_baz',
  'obed', 'jairus_daughter', 'pauls_nephew', 'jether',
]);

const GLOBAL_ALIASES: Record<string, string> = {
  abram: 'abraham',
  sarai: 'sarah',
  mark: 'john_mark',
  benhadad_aram: 'benhadad_i',
  azariah_uzziah: 'uzziah',
  pharaoh_neco: 'neco',
  abijah_judah: 'abijah',
  huram_tyre: 'huram_abi',
  judas_not_iscariot: 'thaddaeus',
  judas_son_of_james: 'thaddaeus',
  pharaoh: 'pharaoh_egypt',
};

const HOMONYM_FORCE_GENERIC: Record<string, ReadonlySet<string>> = {
  jer: new Set(['azariah', 'hananiah', 'ishmael', 'micaiah', 'uriah']),
  lev: new Set(['mishael']),
  luke: new Set(['simeon']),
  '2sam': new Set(['tamar']),
  zech: new Set(['josiah', 'sharezer']),
  judg: new Set(['jotham', 'abimelech']),
  acts: new Set(['philip']),
  neh: new Set(['hanani', 'shemaiah']),
};

const NT_BOOKS = new Set([
  'matt', 'mark', 'luke', 'john', 'acts', 'rom', '1cor', '2cor', 'gal', 'eph',
  'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm', 'heb',
  'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'rev',
]);
const EXILE_BOOKS = new Set(['jer', 'lam', 'ezek', 'dan']);
const PERSIA_BOOKS = new Set(['ezra', 'neh', 'esth', 'hag', 'zech', 'mal']);
const PRISON_EPISTLES = new Set(['eph', 'phil', 'col', 'phlm', '2tim']);
const JOHANNINE_LATE = new Set(['rev', '1john', '2john', '3john']);

const NT_DISCIPLE_GROUPS = new Set([
  'twelve_apostles', 'eleven_apostles', 'disciples', 'seventy_disciples', 'two_disciples',
]);
const HIGH_PRIEST_KEYS = new Set(['high_priest', 'pashhur', 'jedaiah']);
const EGYPT_KEYS = new Set(['shishak']);
const MATRON_KEYS = new Set([
  'anna', 'widow_nain', 'queen_mother', 'lemuel_mother', 'micah_mother', 'job_wife', 'rizpah',
]);
const WOMAN_KEYS = new Set([
  'samaritan_woman', 'adulterous_woman', 'sinful_woman', 'susanna', 'bleeding_woman',
  'syrophoenician_woman', 'canaanite_woman', 'tabitha', 'rhoda', 'sapphira',
  'damaris', 'drusilla', 'slave_girl_philippi', 'phoebe', 'zelophehad_daughters',
  'jael', 'delilah', 'samson_wife', 'jephthah_daughter', 'abel_woman', 'tamar',
]);
const ELDER_MAN_KEYS = new Set([
  'gamaliel', 'barzillai', 'mnason', 'enoch', 'methuselah', 'lamech_cain',
  'elimelech', 'kish', 'simeon', 'preacher',
]);
const OT_KING_GENERIC_KEYS = new Set([
  'jehoram', 'jehoram_judah', 'zechariah_israel', 'shallum', 'menahem',
  'jehoahaz_judah', 'nadab_israel', 'zimri', 'rezin', 'hadad_edom',
  'nineveh_king', 'esarhaddon', 'adrammelech', 'lemuel', 'king_jericho',
  'king_ai', 'jabin', 'eglon', 'adonibezek', 'nahash',
]);

function makeLook(
  personId: string,
  variantId: string,
  eraStage: CastLook['eraStage'],
): CastLook {
  return { from: 0, to: 999999, personId, variantId, eraStage };
}

function isBlockedOrChild(bookId: string, castKey: string, chapter: number): boolean {
  if (THEOLOGICAL_BLACKLIST.has(castKey)) return true;
  if (CHILD_SKIP_KEYS.has(castKey)) return true;
  if (bookId === '1sam' && castKey === 'samuel' && chapter === 1) return true;
  return false;
}

function resolveMultiStageLook(
  bookId: string,
  castKey: string,
  chapter: number,
  verse: number,
): CastLook | null {
  if (castKey === 'moses') {
    const useSinai = bookId === 'lev' || bookId === 'deu' || NT_BOOKS.has(bookId);
    return makeLook('moses', useSinai ? 'sinai' : 'midian_shepherd', 'stage3b_exodus_bronze');
  }
  if (castKey === 'aaron') {
    return makeLook('aaron', 'high_priest', 'stage3b_exodus_bronze');
  }
  if (castKey === 'joshua') {
    if (bookId === 'hag' || bookId === 'zech') {
      return makeLook('jeshua', 'default', 'stage3e_persian_return');
    }
    const isElder = (bookId === 'josh' && chapter >= 23) || bookId === 'judg';
    return makeLook(
      'joshua',
      isElder ? 'shechem_covenant' : 'exodus_minister',
      'stage3b_exodus_bronze',
    );
  }
  if (castKey === 'samuel') {
    if (bookId === '1sam' && chapter <= 3) {
      return makeLook('samuel', 'shiloh_ephod', 'stage3b_exodus_bronze');
    }
    return makeLook('samuel', 'ramah_judge', 'stage3c_iron_kingdom');
  }
  if (castKey === 'david') {
    if (bookId === '1sam') {
      return makeLook('david', 'shepherd', 'stage3c_iron_kingdom');
    }
    if (
      (bookId === '2sam' && chapter === 6 && verse >= 12) ||
      (bookId === '1chr' && (chapter === 15 || chapter === 16))
    ) {
      return makeLook('david', 'ark_ephod', 'stage3c_iron_kingdom');
    }
    if (bookId === '1kgs' || (bookId === '1chr' && chapter >= 28)) {
      return makeLook('david', 'throne', 'stage3c_iron_kingdom');
    }
    return makeLook('david', 'king', 'stage3c_iron_kingdom');
  }
  if (castKey === 'solomon' || (bookId === 'eccl' && castKey === 'preacher')) {
    const isYouth = (bookId === '1kgs' && chapter <= 4) || (bookId === '2chr' && chapter === 1);
    return makeLook('solomon', isYouth ? 'gibeon' : 'temple_builder', 'stage3c_iron_kingdom');
  }
  if (castKey === 'daniel') {
    return chapter <= 5
      ? makeLook('daniel', 'babylon_court', 'stage3d_exile_babylon')
      : makeLook('daniel', 'persian_court', 'stage3e_persian_return');
  }
  if (castKey === 'jesus') {
    if ((bookId === 'matt' && chapter <= 2) || (bookId === 'luke' && chapter === 2 && verse <= 40)) {
      return makeLook('jesus', 'manger', 'stage4_galilee_first_century');
    }
    if (bookId === 'luke' && chapter === 2 && verse >= 41) {
      return makeLook('jesus', 'temple_twelve', 'stage4b_jerusalem_temple');
    }
    return makeLook('jesus', 'galilee', 'stage4_galilee_first_century');
  }
  if (castKey === 'paul' || (bookId === 'acts' && castKey === 'saul')) {
    if (bookId === 'acts' && chapter <= 8) {
      return makeLook('paul', 'pharisee_saul', 'stage4b_jerusalem_temple');
    }
    if ((bookId === 'acts' && chapter >= 27) || PRISON_EPISTLES.has(bookId)) {
      return makeLook('paul', 'prisoner', 'stage5_greco_roman_acts');
    }
    return makeLook('paul', 'athens', 'stage5_greco_roman_acts');
  }
  if (castKey === 'john' || castKey === 'john_apostle' || castKey === 'beloved_disciple') {
    return JOHANNINE_LATE.has(bookId)
      ? makeLook('john', 'patmos', 'stage5_greco_roman_acts')
      : makeLook('john', 'galilee_fisherman', 'stage4_galilee_first_century');
  }
  if (castKey === 'peter') {
    return bookId === '1pet' || bookId === '2pet'
      ? makeLook('peter', 'epistle', 'stage5_greco_roman_acts')
      : makeLook('peter', 'galilee_fisherman', 'stage4_galilee_first_century');
  }
  if (castKey === 'abraham') return makeLook('abraham', 'patriarch', 'stage2_patriarch_wool');
  if (castKey === 'adam') return makeLook('adam', 'skins', 'stage1_skins');
  if (castKey === 'benjamin') return makeLook('benjamin', 'default', 'stage2_patriarch_wool');
  if (castKey === 'jacob') return makeLook('jacob', 'patriarch', 'stage2_patriarch_wool');
  if (castKey === 'elijah') return makeLook('elijah', 'default', 'stage3c_iron_kingdom');
  return null;
}

function resolveBookTargetId(bookId: string, castKey: string): string {
  if ((bookId === 'luke' || bookId === 'mark') && castKey === 'levi') return 'matthew';
  if (bookId === '2chr' && castKey === 'manasseh') return 'manasseh_judah';
  if (bookId === 'luke' && castKey === 'joseph') return 'joseph_gospel';
  if (bookId === '2chr' && castKey === 'joash') return 'joash_judah';
  if (bookId === '2chr' && castKey === 'ahaziah') return 'ahaziah_judah';
  if (bookId === 'luke' && castKey === 'zechariah') return 'zechariah_father_of_john';
  return GLOBAL_ALIASES[castKey] ?? castKey;
}

export function findAllBookCastLook(
  bookId: string,
  castKey: string,
  chapter: number,
  verse: number,
): CastLook | null {
  if (isBlockedOrChild(bookId, castKey, chapter)) return null;

  const multi = resolveMultiStageLook(bookId, castKey, chapter, verse);
  if (multi) return multi;

  if (HOMONYM_FORCE_GENERIC[bookId]?.has(castKey)) return null;

  const targetId = resolveBookTargetId(bookId, castKey);
  const variants = getPersonVariants(targetId);
  if (variants.length === 0) return null;

  const adult =
    variants.find((v) => v.variantId === 'default' && v.lifeStage !== 'infant' && v.lifeStage !== 'child') ??
    variants.find((v) => v.lifeStage !== 'infant' && v.lifeStage !== 'child');
  if (!adult) return null;

  return makeLook(targetId, adult.variantId, adult.eraStage);
}

export function findAllBookGenericLook(
  bookId: string,
  castKey: string,
  chapter: number,
  _verse: number,
): GenericRole | null {
  if (isBlockedOrChild(bookId, castKey, chapter)) return null;
  if (HIGH_PRIEST_KEYS.has(castKey) || (bookId === 'luke' && castKey === 'zechariah')) {
    return 'high_priest';
  }
  if (EGYPT_KEYS.has(castKey)) return 'egypt_official';
  if (MATRON_KEYS.has(castKey)) return 'matron';
  if (WOMAN_KEYS.has(castKey)) return 'woman';
  if (ELDER_MAN_KEYS.has(castKey)) return 'elder_man';
  return 'man';
}

export function resolveGenericSpriteForBook(
  bookId: string,
  role: GenericRole,
  castKey: string,
): { spriteUrl: string; size: number } {
  if (bookId === 'gen' || bookId === 'exo' || bookId === 'exod') {
    return GENERIC_ROLE_SPRITE[role];
  }
  if (NT_BOOKS.has(bookId)) {
    if (NT_DISCIPLE_GROUPS.has(castKey)) {
      return { spriteUrl: '/sprites/archetypes/stage4_galilee_fisherman.webp', size: 0.92 };
    }
    if (castKey === 'magi') {
      return { spriteUrl: '/sprites/archetypes/stage3e_persian_governor.webp', size: 0.94 };
    }
    if (role === 'high_priest') {
      return { spriteUrl: '/sprites/archetypes/stage4b_jerusalem_pharisee.webp', size: 0.94 };
    }
    if (role === 'elder_man') {
      return { spriteUrl: '/sprites/crowd/nt_elder_man.webp', size: 0.94 };
    }
    if (role === 'man') {
      return { spriteUrl: '/sprites/crowd/nt_man_1.webp', size: 0.9 };
    }
    if (role === 'matron') {
      return { spriteUrl: '/sprites/crowd/nt_woman_2.webp', size: 0.88 };
    }
    if (role === 'woman') {
      return { spriteUrl: '/sprites/crowd/nt_woman_1.webp', size: 0.86 };
    }
  }
  if (role === 'man' || role === 'elder_man') {
    if (OT_KING_GENERIC_KEYS.has(castKey)) {
      return { spriteUrl: '/sprites/archetypes/stage3c_judah_king.webp', size: 0.96 };
    }
    if (EXILE_BOOKS.has(bookId)) {
      return { spriteUrl: '/sprites/archetypes/stage3d_babylon_exile.webp', size: 0.92 };
    }
    if (PERSIA_BOOKS.has(bookId)) {
      return { spriteUrl: '/sprites/archetypes/stage3e_persian_governor.webp', size: 0.94 };
    }
  }
  return GENERIC_ROLE_SPRITE[role];
}
