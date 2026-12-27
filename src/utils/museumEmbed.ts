/** 博物馆内嵌入口（D-526）的 ?open= 参数，打开时直接落到哪一页：people | cards | scenes | scene:<地标> | person:<书卷>:<人物> | card:<展馆>:<展品> */
export type MuseumOpenTarget =
  | { kind: 'list'; list: 'people' | 'cards' | 'scenes' }
  | { kind: 'scene'; id: string }
  | { kind: 'person'; bookId: string; personKey: string }
  | { kind: 'card'; cityId: string; cardId: string };

export function parseMuseumOpen(raw: string | null): MuseumOpenTarget | null {
  const [kind, a, b] = (raw ?? '').split(':');
  if (kind === 'people' || kind === 'cards' || kind === 'scenes') return { kind: 'list', list: kind };
  if (kind === 'scene' && a) return { kind, id: a };
  if (kind === 'person' && a && b) return { kind, bookId: a, personKey: b };
  if (kind === 'card' && a && b) return { kind, cityId: a, cardId: b };
  return null;
}
