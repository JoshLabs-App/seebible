/**
 * 出埃及记人物立牌造型表：某人在某段经文里用哪一套已有美术（personAssets.ts 的 variantId），
 * 以及没有专属画像的成年人物所用的时代通用形象。
 */

import type { CastLook, GenericRole } from './genLooks';

const at = (chapter: number, verse = 0) => chapter * 1000 + verse;
const END = 999;

export const EXO_CAST_LOOKS: Record<string, CastLook[]> = {
  moses: [
    { from: at(2, 1), to: at(2, 10), personId: 'moses', variantId: 'basket', eraStage: 'stage3_joseph_egypt' },
    { from: at(2, 11), to: at(2, 15), personId: 'moses', variantId: 'egypt_prince', eraStage: 'stage3_joseph_egypt' },
    { from: at(2, 16), to: at(32, 14), personId: 'moses', variantId: 'midian_shepherd', eraStage: 'stage3b_exodus_bronze' },
    { from: at(32, 15), to: at(32, 29), personId: 'moses', variantId: 'sinai', eraStage: 'stage3b_exodus_bronze' },
    { from: at(32, 30), to: at(34, 28), personId: 'moses', variantId: 'midian_shepherd', eraStage: 'stage3b_exodus_bronze' },
    { from: at(34, 29), to: at(34, 35), personId: 'moses', variantId: 'sinai', eraStage: 'stage3b_exodus_bronze' },
    { from: at(35, 1), to: at(40, END), personId: 'moses', variantId: 'midian_shepherd', eraStage: 'stage3b_exodus_bronze' },
  ],
  pharaoh_oppression: [
    { from: at(1), to: at(2, END), personId: 'pharaoh_egypt', variantId: 'default', eraStage: 'stage3_joseph_egypt' },
  ],
  pharaoh_exodus: [
    { from: at(5), to: at(14, END), personId: 'pharaoh_egypt', variantId: 'default', eraStage: 'stage3_joseph_egypt' },
  ],
  joshua: [
    { from: at(17), to: at(40, END), personId: 'joshua', variantId: 'exodus_minister', eraStage: 'stage3b_exodus_bronze' },
  ],
  aaron: [
    { from: at(4), to: at(39, END), personId: 'aaron', variantId: 'default', eraStage: 'stage3b_exodus_bronze' },
    { from: at(40), to: at(40, END), personId: 'aaron', variantId: 'high_priest', eraStage: 'stage3b_exodus_bronze' },
  ],
  // 出 2 章米利暗是童女，不上台；出 15 章为女先知，成年上台
  miriam: [{ from: at(15), to: at(40, END), personId: 'miriam', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  jethro: [{ from: at(1), to: at(40, END), personId: 'jethro', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  zipporah: [{ from: at(1), to: at(40, END), personId: 'zipporah', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  pharaoh_daughter: [{ from: at(1), to: at(40, END), personId: 'pharaoh_daughter', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  jochebed: [{ from: at(1), to: at(40, END), personId: 'jochebed', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  shiphrah: [{ from: at(1), to: at(40, END), personId: 'shiphrah', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  puah: [{ from: at(1), to: at(40, END), personId: 'puah', variantId: 'default', eraStage: 'stage3_joseph_egypt' }],
  hur: [{ from: at(1), to: at(40, END), personId: 'hur', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  nadab: [{ from: at(1), to: at(40, END), personId: 'nadab', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  abihu: [{ from: at(1), to: at(40, END), personId: 'abihu', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  bezalel: [{ from: at(1), to: at(40, END), personId: 'bezalel', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
  oholiab: [{ from: at(1), to: at(40, END), personId: 'oholiab', variantId: 'default', eraStage: 'stage3b_exodus_bronze' }],
};

interface GenericLook {
  from: number;
  to: number;
  role: GenericRole;
}

export const EXO_GENERIC_LOOKS: Record<string, GenericLook[]> = {};

export function findExoCastLook(castKey: string, chapter: number, verse: number): CastLook | null {
  const pos = at(chapter, verse);
  return EXO_CAST_LOOKS[castKey]?.find((l) => pos >= l.from && pos <= l.to) ?? null;
}

export function findExoGenericLook(castKey: string, chapter: number, verse: number): GenericRole | null {
  const pos = at(chapter, verse);
  return EXO_GENERIC_LOOKS[castKey]?.find((l) => pos >= l.from && pos <= l.to)?.role ?? null;
}
