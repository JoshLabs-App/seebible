/**
 * 人物栏的三级分层（JOSHUA 2026-12-15「人物主动展示，主要人物出来」）：
 *
 * - T1 主要人物（major）：挂了 AskBible 人物图鉴简介（BeatPerson.figureId）的人。
 *   人物栏默认展开时主动展示，排在前面。
 * - T2 次要配角（minor）：有名有姓、有经文出处，但没有独立图鉴简介
 *   （彼土利、非各、亚户撒、希拉这类一笔带过的配角）。
 *   留在人物栏里，排在 T1 之后、样式弱化。
 * - T3 泛称角色：经文里没有给出专名的仆役与用人（老仆人、使女、仆人、用人、
 *   婢女、仆役、家仆等）。不进人物栏；场景小人、立牌与人物卡不受影响。
 *
 * 群体与神/使者/天使本来就不进分幕 cast（check-beats 门禁），不在此处理。
 */

/** 泛称角色：没有专名的仆役、用人，人物栏不展示 */
const GENERIC_SUPPORT_SUFFIX = /(仆人|使女|用人|婢女|仆役|家仆)$/;

export function isGenericSupportingCast(zh: string): boolean {
  return GENERIC_SUPPORT_SUFFIX.test(zh.trim());
}

export type CastTier = 'major' | 'minor';

/** T1 = 有 AskBible 人物图鉴简介（figureId）；否则 T2 次要配角 */
export function castTierOf(person: { figureId?: string } | undefined): CastTier {
  return person?.figureId ? 'major' : 'minor';
}
