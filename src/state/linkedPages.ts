/**
 * 人物与文物互相点开的页面栈（D-523）：文物页点人物、人物卡点文物，都叠在当前页面上面，
 * 「返回」逐层退回原来的地方（正在读的经文、地图或展馆都不动）。
 * 写入方：人物卡的「相关文物」、展品页的「相关人物」；读取方：features/seamless/LinkedPagesHost。
 */

import { signal } from '@preact/signals';

export type LinkedPage =
  | { kind: 'person'; bookId: string; personKey: string }
  | { kind: 'card'; cityId: string; cardId: string };

export const linkedPages = signal<readonly LinkedPage[]>([]);

export function linkedPageId(p: LinkedPage): string {
  return p.kind === 'person' ? `person:${p.bookId}:${p.personKey}` : `card:${p.cityId}:${p.cardId}`;
}

/** 打开一页；已经在栈里就退回那一页，来回点不会越叠越多 */
export function openLinkedPage(page: LinkedPage): void {
  const id = linkedPageId(page);
  const at = linkedPages.value.findIndex((p) => linkedPageId(p) === id);
  linkedPages.value = at >= 0 ? linkedPages.value.slice(0, at + 1) : [...linkedPages.value, page];
}

export function closeLinkedPage(): void {
  linkedPages.value = linkedPages.value.slice(0, -1);
}

export function clearLinkedPages(): void {
  if (linkedPages.value.length) linkedPages.value = [];
}
