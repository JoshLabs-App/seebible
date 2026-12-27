/**
 * 人物详情卡片数据聚合 Hook：
 * 并行按需加载 AskBible 104 位权威神学/核心经文图鉴、圣经世界 104 位足迹金句档案、
 * 以及当前书卷 3,054 人的原文/Strong 编号分片，融合为统一人物详卡。
 */

import { useEffect, useState } from 'preact/hooks';
import type { ArchaeologicalCertainty } from '../cartridges/types';
import {
  findAskBibleFigure,
  loadAskBibleFigures,
  type AskBibleFigureScriptureRef,
} from '../data/askbibleFigures';
import { BIBLE_BOOK_BY_ID } from '../data/bibleBooks66';
import {
  findBibleCharacter,
  loadAllBibleCharacters,
  type BibleCharacterStop,
} from '../data/bibleCharacters';
import { loadBookPersons } from '../data/personAssets';
import type { BookBeats } from '../data/beats/types';
import type { CanonicalPersonDetail } from '../data/personRegistryTypes';

export interface PersonCardRichProfile {
  zhName: string;
  englishName?: string;
  originalName?: string;
  uStrong?: string;
  aliases: string[];
  title?: string;
  role?: string;
  period?: string;
  lifespan?: string;
  certainty?: ArchaeologicalCertainty;
  theologySummary?: string;
  secondarySummary?: string;
  keyVerse?: string;
  writtenBooks: string[];
  bookNames: string[];
  scriptureRefs: AskBibleFigureScriptureRef[];
  stops: BibleCharacterStop[];
}

function normalizeAliases(
  zhName: string,
  englishName: string | undefined,
  figAliases?: string[],
  canonicalAliases?: CanonicalPersonDetail['aliases'],
): string[] {
  const seen = new Set<string>([zhName]);
  if (englishName) seen.add(englishName.toLowerCase());
  const out: string[] = [];
  const push = (val?: string) => {
    const cleaned = val?.split('@')[0]?.trim();
    if (!cleaned || cleaned.includes('|')) return;
    const key = cleaned.toLowerCase();
    if (seen.has(cleaned) || seen.has(key)) return;
    seen.add(cleaned);
    seen.add(key);
    out.push(cleaned);
  };
  for (const a of figAliases ?? []) push(a);
  if (Array.isArray(canonicalAliases)) {
    for (const item of canonicalAliases) {
      if (typeof item === 'string') {
        push(item);
      } else if (item && typeof item === 'object') {
        const obj = item as { uniqueName?: string; name?: string };
        push(obj.uniqueName ?? obj.name);
      }
    }
  }
  return out;
}

function resolveBookNames(bookIds?: string[]): string[] {
  if (!bookIds || bookIds.length === 0) return [];
  const out: string[] = [];
  for (const rawId of bookIds) {
    const id = rawId.toLowerCase();
    const spec =
      BIBLE_BOOK_BY_ID.get(id) ??
      (id === 'exo' ? BIBLE_BOOK_BY_ID.get('exod') : undefined) ??
      (id === 'psa' ? BIBLE_BOOK_BY_ID.get('ps') : undefined);
    if (spec) out.push(spec.shortName);
  }
  return out;
}

export function usePersonCardProfile(
  personKey: string,
  bookId: string,
  bookBeats: BookBeats,
): { profile: PersonCardRichProfile | null; loading: boolean } {
  const person = bookBeats.people[personKey];
  const bookSpec = BIBLE_BOOK_BY_ID.get(bookId);
  const [profile, setProfile] = useState<PersonCardRichProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!person) {
      setProfile(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    const personsBookId = bookId === 'exo' ? 'exod' : bookId;
    Promise.allSettled([
      loadAskBibleFigures(),
      loadAllBibleCharacters(),
      loadBookPersons(personsBookId),
    ]).then(([figRes, charRes, bookRes]) => {
      if (cancelled) return;

      const canonicalList = bookRes.status === 'fulfilled' ? bookRes.value : [];
      const canonical =
        canonicalList.find((c) => c.id === personKey) ??
        canonicalList.find((c) => c.name?.zh === person.zh);

      const figure =
        figRes.status === 'fulfilled'
          ? findAskBibleFigure({
              figureId: person.figureId ?? canonical?.askbibleId,
              zhName: person.zh,
              bookId,
            })
          : undefined;

      const character =
        charRes.status === 'fulfilled'
          ? findBibleCharacter({
              id: personKey,
              footprintId: canonical?.footprintId,
              zhName: person.zh,
              bookTestament: bookSpec?.testament,
              bookShortName: bookSpec?.shortName,
              bookName: bookSpec?.name,
            })
          : undefined;

      const primarySummary = figure?.personality || figure?.summary || '';
      const charSummary = character?.summary || '';
      const canonicalSummary = canonical?.summary || '';

      const theologySummary = primarySummary || charSummary || canonicalSummary || undefined;
      const secondarySummary =
        primarySummary && charSummary && charSummary !== primarySummary
          ? charSummary
          : !primarySummary && charSummary && canonicalSummary && canonicalSummary !== charSummary
            ? canonicalSummary
            : undefined;

      const bookIdUnion = new Set<string>();
      for (const b of figure?.bookIds ?? []) bookIdUnion.add(b.toLowerCase());
      for (const b of canonical?.bookIds ?? []) bookIdUnion.add(b.toLowerCase());

      const resolvedEnglish = figure?.englishName || canonical?.name?.en || undefined;
      setProfile({
        zhName: person.zh,
        englishName: resolvedEnglish,
        originalName: canonical?.name?.original || undefined,
        uStrong: canonical?.name?.uStrong || undefined,
        aliases: normalizeAliases(person.zh, resolvedEnglish, figure?.aliases, canonical?.aliases),
        title: character?.title || canonical?.title || undefined,
        role: figure?.role && figure.role !== '不详' ? figure.role : undefined,
        period: figure?.period && figure.period !== '不详' ? figure.period : undefined,
        lifespan:
          (figure?.lifespan && figure.lifespan !== '不详' ? figure.lifespan : '') ||
          character?.yearSpan ||
          undefined,
        certainty: character?.certainty,
        theologySummary,
        secondarySummary,
        keyVerse: character?.keyVerse || undefined,
        writtenBooks: character?.writtenBooks ?? [],
        bookNames: resolveBookNames([...bookIdUnion]),
        scriptureRefs: figure?.scriptureRefs ?? [],
        stops: character?.stops ?? [],
      });
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [personKey, person, bookId, bookSpec]);

  return { profile, loading };
}
