/**
 * 博物馆展品卡（D-384）与展品详情页（D-385）：
 * - MuseumPickSection：3D 地图上点有展品的建筑 / 地标时弹的浮卡：照片预览两张、简介与出处、「查看全部」进详情页。
 * - MuseumCardDetailPage：展品详情整页，上面简介与出处，下面这件展品的照片瀑布流（MuseumPhotoWall，全站同一套）。
 *   地图浮卡「查看全部」、博物馆里点展品卡都进这一页。
 * - MuseumHallPreview / MuseumHallPages：地图点城名 / 城标弹的展馆详情（D-389），浮卡里放展馆简介与照片预览，
 *   「查看全馆」或上拉卡片进整页（展馆简介 + 全馆照片瀑布流，组标题进各展品详情）。
 * 读同一份展馆微包（loadMuseumCityPack）；museumVisuals.json 补了 referencePhotos 重新打包后照片自动出现。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import { ArtifactPersonRows } from '../../components/LinkedRows';
import { SfIcon } from '../../components/SfIcons';
import type { MuseumMapPick } from '../../data/archaeology/museumMapPick';
import type { CertaintyLevel, MuseumArtifactCard } from '../../data/archaeology/types';
import { loadMuseumCityPack, type MuseumCityPack } from '../../data/archaeology/museumPackLoader';
import { triggerHaptic } from '../../utils/nativeBridge';
import { cardWallPhotos, hallWallGroups, MuseumPhotoGrid, MuseumPhotoPage, photoCountText } from './MuseumPhotoWall';
import '../../styles/seamless/museum-detail.css'; // museum-story 的样式
import { Museum3DButton } from './Museum3DModel';

/** 卡底主按钮：地图上是「去博物馆看完整资料」，博物馆里是「去地图看」 */
export interface MuseumPickAction {
  label: string;
  icon: 'book-open' | 'map-pin' | 'museum';
  onClick: () => void;
}

interface MuseumPickSectionProps {
  pick: MuseumMapPick;
  sectionRef: RefObject<HTMLElement>;
  onClose: () => void;
  onOpenMuseumCard?: (cityId: string, cardId: string) => void;
}

const SWIPE_CLOSE_PX = 56;
const PREVIEW_COUNT = 2;

/** 博物馆确定度是中文三档，对应地标卡同一套徽章样式 */
const CERT_CLASS: Record<CertaintyLevel, string> = { 考古确凿: 'is-certain', 主流拟定: 'is-mainstream', 两说并陈: 'is-debated' };

function useCityCard(pick: MuseumMapPick) {
  const [pack, setPack] = useState<MuseumCityPack | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadMuseumCityPack(pick.cityId)
      .then((p) => alive && setPack(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [pick.cityId]);
  const card = pack?.cityId === pick.cityId ? pack.cards.find((c) => c.id === pick.cardId) : undefined;
  return { pack, card, failed };
}

const CARD_STORY = [
  ['discovery', '怎么发现'],
  ['nowAt', '现藏哪里'],
  ['scriptureLink', '与经文的关系'],
  ['debate', '还有什么争议'],
] as const;

/** 简介、尺寸、经文、来历与争议、出处：浮卡和详情页共用 */
function MuseumCardIntro({ card, pack }: { card: MuseumArtifactCard; pack: MuseumCityPack }) {
  const sources = pack.sources.filter((s) => card.sourceIds.includes(s.id));
  return (
    <>
      <p className="seamless-card-summary">{card.archaeologySummary}</p>
      {card.dimensions?.approxMeters && <p className="museum-pick-meta">{card.nowAt ? '尺寸与材质' : '尺寸'}：{card.dimensions.approxMeters}</p>}
      {card.keyVerse ? (
        <blockquote className="seamless-card-scripture">
          {card.keyVerse.textZh}（{card.keyVerse.ref}）
        </blockquote>
      ) : (
        card.scriptureRefs.length > 0 && <blockquote className="seamless-card-scripture">{card.scriptureRefs.join('；')}</blockquote>
      )}
      {CARD_STORY.some(([key]) => card[key]) && (
        <dl className="museum-story">
          {CARD_STORY.map(([key, label]) =>
            card[key] ? (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{card[key]}</dd>
              </div>
            ) : null,
          )}
          {card.keyVerse && card.scriptureRefs.length > 0 && (
            <div>
              <dt>相关经文</dt>
              <dd>{card.scriptureRefs.join('；')}</dd>
            </div>
          )}
        </dl>
      )}
      <ArtifactPersonRows cardId={card.id} />
      {(card.ancientTextRefs.length > 0 || sources.length > 0) && (
        <p className="museum-pick-meta">
          出处：
          {[...card.ancientTextRefs, ...sources.map((s) => s.authority)].join('；')}
        </p>
      )}
    </>
  );
}

export function ActionButton({ action, primary = true }: { action: MuseumPickAction; primary?: boolean }) {
  return (
    <button
      type="button"
      className={`seamless-action-btn${primary ? ' is-primary' : ''}`}
      onClick={() => {
        triggerHaptic('light');
        action.onClick();
      }}
    >
      <SfIcon name={action.icon} size={14} />
      <span>{action.label}</span>
    </button>
  );
}

export function MuseumPickSection({ pick, sectionRef, onClose, onOpenMuseumCard }: MuseumPickSectionProps) {
  const { pack, card, failed } = useCityCard(pick);
  const [detailOpen, setDetailOpen] = useState(false);
  const touchY = useRef<number | null>(null);
  const photos = card && pack ? cardWallPhotos(card, pack) : [];
  const action: MuseumPickAction | undefined = onOpenMuseumCard
    ? { label: '去博物馆看完整资料', icon: 'book-open', onClick: () => onOpenMuseumCard(pick.cityId, pick.cardId) }
    : undefined;
  const openDetail = () => {
    triggerHaptic('light');
    setDetailOpen(true);
  };

  return (
    <section
      ref={sectionRef}
      className="seamless-landmark-card museum-pick-card"
      aria-label="博物馆展品资料"
      data-museum-card={pick.cardId}
      onTouchStart={(e) => {
        touchY.current = e.currentTarget.scrollTop <= 0 ? e.touches[0]?.clientY ?? null : null;
      }}
      onTouchEnd={(e) => {
        const start = touchY.current;
        touchY.current = null;
        const end = e.changedTouches[0]?.clientY;
        if (start !== null && end !== undefined && end - start > SWIPE_CLOSE_PX) onClose();
      }}
    >
      <div className="seamless-card-head">
        <div className="seamless-card-title-group">
          <h2 className="seamless-card-title">{card?.nameZh ?? (failed ? '展品资料暂时打不开' : '正在载入展品资料')}</h2>
          {card && <span className={`seamless-cert-badge ${CERT_CLASS[card.certainty]}`}>{card.certainty}</span>}
          {card && pack && (
            <span className="seamless-card-region">
              {pack.cityNameZh}博物馆 · {card.nameEn}
            </span>
          )}
        </div>
        <button type="button" className="seamless-card-close" aria-label="关闭展品资料" onClick={onClose}>
          <SfIcon name="xmark" size={15} />
        </button>
      </div>

      {card && pack && (
        <>
          {photos.length > 0 && (
            <div className="museum-pick-preview">
              <MuseumPhotoGrid photos={photos.slice(0, PREVIEW_COUNT)} onPick={openDetail} compact />
            </div>
          )}
          <MuseumCardIntro card={card} pack={pack} />
          <div className="seamless-card-actions">
            <ActionButton
              action={{ label: `查看全部资料 · ${photoCountText(photos)}`, icon: 'book-open', onClick: () => setDetailOpen(true) }}
              primary={!action}
            />
            {action && <ActionButton action={action} />}
          </div>
          {detailOpen && <MuseumCardDetailPage pick={pick} onClose={() => setDetailOpen(false)} action={action} />}
        </>
      )}
    </section>
  );
}

/** 展品详情整页：上面简介与出处，下面这件展品的照片瀑布流（D-385） */
export function MuseumCardDetailPage({
  pick,
  onClose,
  action,
  covered,
}: {
  pick: MuseumMapPick;
  onClose: () => void;
  action?: MuseumPickAction;
  covered?: boolean;
}) {
  const { pack, card, failed } = useCityCard(pick);
  const photos = card && pack ? cardWallPhotos(card, pack) : [];
  return (
    <MuseumPhotoPage
      title={card?.nameZh ?? (failed ? '展品资料暂时打不开' : '正在载入展品资料')}
      subtitle={card && pack ? `${pack.cityNameZh}${pack.kind === 'theme' ? '' : '博物馆'} · ${card.nameEn} · ${photoCountText(photos)}` : undefined}
      covered={covered}
      onClose={onClose}
      intro={
        card && pack ? (
          <>
            <span className={`seamless-cert-badge museum-wall-cert ${CERT_CLASS[card.certainty]}`}>{card.certainty}</span>
            <Museum3DButton cardId={card.id} nameZh={card.nameZh} />
            <MuseumCardIntro card={card} pack={pack} />
            {action && (
              <div className="seamless-card-actions">
                <ActionButton action={action} />
              </div>
            )}
          </>
        ) : undefined
      }
      groups={card ? [{ id: card.id, title: '照片', photos }] : []}
    />
  );
}

function useHallPack(cityId: string) {
  const [pack, setPack] = useState<MuseumCityPack | null>(null);
  useEffect(() => {
    let alive = true;
    loadMuseumCityPack(cityId)
      .then((p) => alive && setPack(p))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [cityId]);
  return pack?.cityId === cityId ? pack : null;
}

/** 展馆页面栈：'hall' 是全馆整页，其余是展品 id（展品详情页），返回逐层退 */
export type MuseumHallStack = string[];

/** 地标卡里的展馆预览（D-389）：两张照片 + 「查看全馆」按钮；点照片或按钮进整页 */
export function MuseumHallPreview({ cityId, onOpen }: { cityId: string; onOpen: () => void }) {
  const pack = useHallPack(cityId);
  if (!pack) return null;
  const groups = hallWallGroups(pack, () => undefined);
  const photos = groups.flatMap((g) => g.photos);
  return (
    <div className="museum-hall-preview" aria-label={`${pack.cityNameZh}博物馆`}>
      <div className="seamless-card-actions">
        <ActionButton
          action={{ label: `查看${pack.cityNameZh}展馆 ${photoCountText(photos)} · ${pack.cards.length} 件展品`, icon: 'book-open', onClick: onOpen }}
        />
      </div>
      {photos.length > 0 && (
        <div className="museum-pick-preview">
          <MuseumPhotoGrid photos={photos.slice(0, PREVIEW_COUNT)} onPick={onOpen} compact />
        </div>
      )}
      <p className="museum-hall-hint">上拉卡片也能打开整页</p>
    </div>
  );
}

/** 展馆整页 + 展品详情页（页面栈）；关掉回到地图原位置，下面的地标卡仍在 */
export function MuseumHallPages({
  cityId,
  stack,
  onStackChange,
  onOpenMuseumCard,
}: {
  cityId: string;
  stack: MuseumHallStack;
  onStackChange: (next: MuseumHallStack) => void;
  onOpenMuseumCard?: (cityId: string, cardId: string) => void;
}) {
  const pack = useHallPack(cityId);
  if (!pack || stack.length === 0) return null;
  const pop = () => onStackChange(stack.slice(0, -1));
  const groups = hallWallGroups(pack, (cardId) => {
    triggerHaptic('light');
    onStackChange([...stack, cardId]);
  });
  const counts = photoCountText(groups.flatMap((g) => g.photos));
  const top = stack[stack.length - 1];
  return (
    <>
      {stack.includes('hall') && (
        <MuseumPhotoPage
          title={`${pack.cityNameZh}博物馆`}
          subtitle={`${counts} · ${pack.cards.length} 件展品 · 点展品名看详情`}
          covered={top !== 'hall'}
          onClose={pop}
          intro={
            <>
              <p className="seamless-card-summary">{pack.summaryZh}</p>
              {pack.historicalArcSummary && <p className="museum-pick-meta">{pack.historicalArcSummary}</p>}
              {onOpenMuseumCard && (
                <div className="seamless-card-actions">
                  <ActionButton action={{ label: '去博物馆看完整资料', icon: 'book-open', onClick: () => onOpenMuseumCard(cityId, '') }} />
                </div>
              )}
            </>
          }
          groups={groups}
        />
      )}
      {top !== 'hall' && (
        <MuseumCardDetailPage
          key={top}
          pick={{ cityId, cardId: top }}
          onClose={pop}
          action={
            onOpenMuseumCard
              ? { label: '去博物馆看完整资料', icon: 'book-open', onClick: () => onOpenMuseumCard(cityId, top) }
              : undefined
          }
        />
      )}
    </>
  );
}
