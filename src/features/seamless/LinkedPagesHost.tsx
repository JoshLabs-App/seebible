/**
 * 人物与文物互相点开的页面栈（D-523）：按 state/linkedPages 逐页叠在当前界面上面。
 * 人物用全站同一张 StagePersonCard，文物用同一页 MuseumCardDetailPage，不另写界面。
 */

import { useEffect, useState } from 'preact/hooks';
import { StagePersonCard } from '../../components/StagePersonCard';
import { loadBookBeats } from '../../data/beats/loadBeats';
import type { BookBeats } from '../../data/beats/types';
import { BIBLE_BOOK_BY_ID } from '../../data/bibleBooks66';
import { closeLinkedPage, linkedPageId, linkedPages } from '../../state/linkedPages';
import { AppLayer } from './MuseumPhotoWall';
import { MuseumCardDetailPage } from './MuseumPickSection';

interface LinkedPagesHostProps {
  onJumpVerse: (bookId: string, chapter: number, verse: number) => void;
  /** 已经在博物馆里时按钮改叫「去展馆看出处」 */
  inMuseum: boolean;
  onOpenMuseumCard: (cityId: string, cardId: string) => void;
}

/** 分幕索引的书卷编号换回站内书卷编号 */
const SITE_BOOK_ID: Record<string, string> = { exo: 'exod', deu: 'deut' };

function LinkedPersonPage({
  bookId,
  personKey,
  onJumpVerse,
}: {
  bookId: string;
  personKey: string;
  onJumpVerse: LinkedPagesHostProps['onJumpVerse'];
}) {
  const [beats, setBeats] = useState<BookBeats | null>(null);
  useEffect(() => {
    let alive = true;
    void loadBookBeats(bookId).then((b) => {
      if (!alive) return;
      if (b) setBeats(b);
      else closeLinkedPage();
    });
    return () => {
      alive = false;
    };
  }, [bookId]);
  const book = BIBLE_BOOK_BY_ID.get(bookId) ?? BIBLE_BOOK_BY_ID.get(SITE_BOOK_ID[bookId] ?? '');
  if (!beats || !book) return null;
  return (
    <AppLayer>
      <div className="linked-person-layer">
        <StagePersonCard
          personKey={personKey}
          bookId={book.id}
          bookBeats={beats}
          bookName={book.name}
          refPrefix={book.shortName}
          onJump={(chapter, verse, nextBookId) => onJumpVerse(nextBookId ?? book.id, chapter, verse)}
          onClose={closeLinkedPage}
        />
      </div>
    </AppLayer>
  );
}

export function LinkedPagesHost({ onJumpVerse, inMuseum, onOpenMuseumCard }: LinkedPagesHostProps) {
  return (
    <>
      {linkedPages.value.map((p) =>
        p.kind === 'person' ? (
          <LinkedPersonPage key={linkedPageId(p)} bookId={p.bookId} personKey={p.personKey} onJumpVerse={onJumpVerse} />
        ) : (
          <MuseumCardDetailPage
            key={linkedPageId(p)}
            pick={{ cityId: p.cityId, cardId: p.cardId }}
            onClose={closeLinkedPage}
            action={{
              label: inMuseum ? '去展馆看出处' : '去博物馆看完整资料',
              icon: 'book-open',
              onClick: () => onOpenMuseumCard(p.cityId, p.cardId),
            }}
          />
        ),
      )}
    </>
  );
}
