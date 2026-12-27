/**
 * 创世记人物立牌造型表：某人在某段经文里用哪一套已有美术（personAssets.ts 的 variantId）。
 * 只登记年龄与衣着都对得上的段落；对不上的（如婴孩以撒、为奴时的约瑟）不登记，那一幕就不出立牌，
 * 绝不拿别的年龄段顶替（D-7 第 4 条）。
 */

import type { ClothingEraStage } from '../../cartridges/types';

export interface CastLook {
  /** 起止位置（含两端），用「章 * 1000 + 节」表示 */
  from: number;
  to: number;
  personId: string;
  variantId: string;
  eraStage: ClothingEraStage;
}

const at = (chapter: number, verse = 0) => chapter * 1000 + verse;
const END = 999;

export const GEN_CAST_LOOKS: Record<string, CastLook[]> = {
  adam: [
    { from: at(2), to: at(3, 7), personId: 'adam', variantId: 'unfallen', eraStage: 'stage0_eden' },
    { from: at(3, 8), to: at(3, 19), personId: 'adam', variantId: 'fig_leaves', eraStage: 'stage1_skins' },
    { from: at(3, 20), to: at(5, END), personId: 'adam', variantId: 'skins', eraStage: 'stage1_skins' },
  ],
  eve: [
    { from: at(2), to: at(3, 7), personId: 'eve', variantId: 'unfallen', eraStage: 'stage0_eden' },
    { from: at(3, 20), to: at(4, END), personId: 'eve', variantId: 'skins', eraStage: 'stage1_skins' },
  ],
  cain: [{ from: at(4), to: at(4, END), personId: 'cain', variantId: 'skins', eraStage: 'stage1_skins' }],
  abel: [{ from: at(4), to: at(4, END), personId: 'abel', variantId: 'skins', eraStage: 'stage1_skins' }],
  noah: [{ from: at(6), to: at(9, END), personId: 'noah', variantId: 'ark_builder', eraStage: 'stage1_skins' }],
  shem: [{ from: at(6), to: at(9, END), personId: 'shem', variantId: 'ark_survivor', eraStage: 'stage1_skins' }],
  abram: [
    { from: at(12), to: at(12, END), personId: 'abraham', variantId: 'haran_call', eraStage: 'stage2_patriarch_wool' },
    { from: at(13), to: at(16, END), personId: 'abraham', variantId: 'patriarch', eraStage: 'stage2_patriarch_wool' },
  ],
  abraham: [
    { from: at(17), to: at(21, END), personId: 'abraham', variantId: 'patriarch', eraStage: 'stage2_patriarch_wool' },
    { from: at(22), to: at(25, END), personId: 'abraham', variantId: 'moriah', eraStage: 'stage2_patriarch_wool' },
  ],
  sarah: [
    { from: at(17), to: at(23, END), personId: 'sarah', variantId: 'elder_promise', eraStage: 'stage2_patriarch_wool' },
  ],
  isaac: [
    { from: at(21), to: at(21, END), personId: 'isaac', variantId: 'child', eraStage: 'stage2_patriarch_wool' },
    { from: at(22), to: at(22, END), personId: 'isaac', variantId: 'moriah', eraStage: 'stage2_patriarch_wool' },
    { from: at(24), to: at(26, END), personId: 'isaac', variantId: 'gerar', eraStage: 'stage2_patriarch_wool' },
    { from: at(27), to: at(35, END), personId: 'isaac', variantId: 'blessing', eraStage: 'stage2_patriarch_wool' },
  ],
  ishmael: [
    { from: at(21), to: at(25, END), personId: 'ishmael', variantId: 'youth', eraStage: 'stage2_patriarch_wool' },
  ],
  esau: [{ from: at(25, 27), to: at(36, END), personId: 'esau', variantId: 'seir_hunter', eraStage: 'stage2_patriarch_wool' }],
  jacob: [
    { from: at(25, 27), to: at(28, END), personId: 'jacob', variantId: 'tents', eraStage: 'stage2_patriarch_wool' },
    { from: at(29), to: at(36, END), personId: 'jacob', variantId: 'patriarch', eraStage: 'stage2_patriarch_wool' },
    { from: at(37), to: at(50, END), personId: 'jacob', variantId: 'egypt', eraStage: 'stage2_patriarch_wool' },
  ],
  joseph: [
    { from: at(37), to: at(37, 22), personId: 'joseph', variantId: 'multicolor_robe', eraStage: 'stage2_patriarch_wool' },
    { from: at(37, 23), to: at(41, 36), personId: 'joseph', variantId: 'slave', eraStage: 'stage3_joseph_egypt' },
    { from: at(41, 37), to: at(50, END), personId: 'joseph', variantId: 'egypt_vizier', eraStage: 'stage3_joseph_egypt' },
  ],
  judah: [{ from: at(37), to: at(50, END), personId: 'judah', variantId: 'canaan', eraStage: 'stage2_patriarch_wool' }],
  rebekah: [{ from: at(1), to: at(50, END), personId: 'rebekah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  rachel: [{ from: at(1), to: at(50, END), personId: 'rachel', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  leah: [{ from: at(1), to: at(50, END), personId: 'leah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  hagar: [{ from: at(1), to: at(50, END), personId: 'hagar', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  laban: [{ from: at(1), to: at(50, END), personId: 'laban', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  lot: [{ from: at(1), to: at(50, END), personId: 'lot', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  reuben: [{ from: at(35), to: at(50, END), personId: 'reuben', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  benjamin: [
    { from: at(35, 16), to: at(42, END), personId: 'benjamin', variantId: 'child', eraStage: 'stage2_patriarch_wool' },
    { from: at(43), to: at(50, END), personId: 'benjamin', variantId: 'default', eraStage: 'stage2_patriarch_wool' },
  ],
  terah: [{ from: at(1), to: at(50, END), personId: 'terah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  bethuel: [{ from: at(1), to: at(50, END), personId: 'bethuel', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  ephron: [{ from: at(1), to: at(50, END), personId: 'ephron', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  servant_abraham: [{ from: at(1), to: at(50, END), personId: 'servant_abraham', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  hamor: [{ from: at(1), to: at(50, END), personId: 'hamor', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  shechem_son_of_hamor: [{ from: at(1), to: at(50, END), personId: 'shechem_son_of_hamor', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  simeon: [{ from: at(34), to: at(50, END), personId: 'simeon', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  levi: [{ from: at(34), to: at(50, END), personId: 'levi', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  manasseh: [{ from: at(48), to: at(50, END), personId: 'manasseh', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  ephraim: [{ from: at(48), to: at(50, END), personId: 'ephraim', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  potiphar: [{ from: at(1), to: at(50, END), personId: 'potiphar', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  cupbearer: [{ from: at(1), to: at(50, END), personId: 'cupbearer', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  baker: [{ from: at(1), to: at(50, END), personId: 'baker', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  potiphar_wife: [{ from: at(1), to: at(50, END), personId: 'potiphar_wife', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  asenath: [{ from: at(1), to: at(50, END), personId: 'asenath', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  bilhah: [{ from: at(1), to: at(50, END), personId: 'bilhah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  zilpah: [{ from: at(1), to: at(50, END), personId: 'zilpah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  dinah: [{ from: at(1), to: at(50, END), personId: 'dinah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  tamar: [{ from: at(1), to: at(50, END), personId: 'tamar', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  keturah: [{ from: at(1), to: at(50, END), personId: 'keturah', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  deborah_nurse: [{ from: at(1), to: at(50, END), personId: 'deborah_nurse', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  melchizedek: [{ from: at(14), to: at(14, END), personId: 'melchizedek', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  pharaoh_abram: [{ from: at(1), to: at(50, END), personId: 'pharaoh_egypt', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  pharaoh_joseph: [{ from: at(1), to: at(50, END), personId: 'pharaoh_egypt', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  abimelech: [{ from: at(1), to: at(50, END), personId: 'canaan_king', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  abimelech_isaac: [{ from: at(1), to: at(50, END), personId: 'canaan_king', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
  king_sodom: [{ from: at(1), to: at(50, END), personId: 'canaan_king', variantId: 'default', eraStage: 'stage2_patriarch_wool' }],
};

export function findCastLook(castKey: string, chapter: number, verse: number): CastLook | null {
  const pos = at(chapter, verse);
  return GEN_CAST_LOOKS[castKey]?.find((l) => pos >= l.from && pos <= l.to) ?? null;
}

/**
 * 没有专属画像的人物，用时代通用形象上台（D-11）：只表示「这个时代这类身份的人大致的穿着」，
 * 不是这个人的长相。只登记成年、身份明确的段落；婴孩、少年、君王（暂无君王美术）不登记。
 */
export type GenericRole =
  | 'elder_man'
  | 'man'
  | 'matron'
  | 'woman'
  | 'egypt_official'
  | 'high_priest'
  | 'early_man'
  | 'early_woman';

export const GENERIC_ROLE_SPRITE: Record<GenericRole, { spriteUrl: string; size: number }> = {
  elder_man: { spriteUrl: '/sprites/crowd/ot_man_2.webp', size: 0.94 },
  man: { spriteUrl: '/sprites/crowd/ot_man_1.webp', size: 0.9 },
  matron: { spriteUrl: '/sprites/crowd/ot_woman_2.webp', size: 0.88 },
  woman: { spriteUrl: '/sprites/crowd/ot_woman_1.webp', size: 0.86 },
  egypt_official: { spriteUrl: '/sprites/archetypes/stage3_egypt_official.webp', size: 0.92 },
  high_priest: { spriteUrl: '/sprites/archetypes/stage3b_high_priest.webp', size: 0.94 },
  early_man: { spriteUrl: '/sprites/archetypes/stage1_skins_clansman.webp', size: 0.9 },
  early_woman: { spriteUrl: '/sprites/archetypes/stage1_skins_matriarch.webp', size: 0.86 },
};

interface GenericLook {
  from: number;
  to: number;
  role: GenericRole;
}
const whole = (role: GenericRole): GenericLook[] => [{ from: at(1), to: at(50, END), role }];

export const GEN_GENERIC_LOOKS: Record<string, GenericLook[]> = {
  seth: whole('early_man'),
  enoch: whole('early_man'),
  methuselah: whole('early_man'),
  lamech_cain: whole('early_man'),
  ham: whole('early_man'),
  japheth: whole('early_man'),
  sarai: whole('matron'),
};

export function findGenericLook(castKey: string, chapter: number, verse: number): GenericRole | null {
  const pos = at(chapter, verse);
  return GEN_GENERIC_LOOKS[castKey]?.find((l) => pos >= l.from && pos <= l.to)?.role ?? null;
}
