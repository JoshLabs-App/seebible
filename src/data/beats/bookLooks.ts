/**
 * 按卷路由人物立牌造型表（创世记 / 出埃及记精细分节表 + 其余 64 卷全书统一路由）
 */

import { findCastLook, findGenericLook, GENERIC_ROLE_SPRITE, type CastLook, type GenericRole } from './genLooks';

export { GENERIC_ROLE_SPRITE, type CastLook, type GenericRole } from './genLooks';

type ExoMod = typeof import('./exoLooks');
type AllBookMod = typeof import('./allBookCastLooks');
let exoMod: ExoMod | null = null;
let exoPending: Promise<ExoMod> | null = null;
let allBookMod: AllBookMod | null = null;
let allBookPending: Promise<AllBookMod> | null = null;

export function warmBookCastLooks(bookId?: string): Promise<void> {
  if (bookId === 'gen') return Promise.resolve();
  if (bookId === 'exo' || bookId === 'exod') {
    if (exoMod) return Promise.resolve();
    if (!exoPending) exoPending = import('./exoLooks').then((m) => ((exoMod = m), m));
    return exoPending.then(() => undefined);
  }
  if (allBookMod) return Promise.resolve();
  if (!allBookPending) allBookPending = import('./allBookCastLooks').then((m) => ((allBookMod = m), m));
  return allBookPending.then(() => undefined);
}

export function resolveGenericSpriteForBook(
  bookId: string,
  role: GenericRole,
  castKey: string,
): { spriteUrl: string; size: number } {
  if (bookId === 'gen' || bookId === 'exo' || bookId === 'exod') {
    return GENERIC_ROLE_SPRITE[role];
  }
  return allBookMod ? allBookMod.resolveGenericSpriteForBook(bookId, role, castKey) : GENERIC_ROLE_SPRITE[role];
}

export function findCastLookForBook(
  bookId: string,
  castKey: string,
  chapter: number,
  verse: number,
): CastLook | null {
  if (bookId === 'gen') return findCastLook(castKey, chapter, verse);
  if (bookId === 'exo' || bookId === 'exod') return exoMod ? exoMod.findExoCastLook(castKey, chapter, verse) : null;
  return allBookMod ? allBookMod.findAllBookCastLook(bookId, castKey, chapter, verse) : null;
}

export function findGenericLookForBook(
  bookId: string,
  castKey: string,
  chapter: number,
  verse: number,
): GenericRole | null {
  if (bookId === 'gen') return findGenericLook(castKey, chapter, verse);
  if (bookId === 'exo' || bookId === 'exod') return exoMod ? exoMod.findExoGenericLook(castKey, chapter, verse) : null;
  return allBookMod ? allBookMod.findAllBookGenericLook(bookId, castKey, chapter, verse) : null;
}
