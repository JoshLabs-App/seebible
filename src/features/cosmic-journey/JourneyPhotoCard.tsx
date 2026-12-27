/**
 * 宇宙之旅路线上的实拍小卡（事项 243 · T6，按需包）：飞到蛇夫座 ρ 云、银心、仙女座那一段时，
 * 在经文块上沿浮出一枚小卡（缩略图、名字、「实拍」小标签、署名一行）；点开是天文馆同一张讲解卡与看图器。
 * 位置：挂在经文块（.cosmic-journey-verse-wrap）里、贴着它的上沿，所以不压经文与读数，右边也留在拉杆之外；
 * 控制键在经文块下方，更不会碰到。淡入淡出；「减少动态效果」时只切透明度，不动位置。
 * 数据读 exhibits.json 里带 journey 的几条（与天文馆是同一份记录，缩略图用记录里的地址，卡出现时才取）。
 * 打开讲解卡时 journeyPhotoOpen 为 true，导演停飞；收起后接着飞。
 */
import '../../styles/shell/cosmic-photo-card.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { CosmosKindTag } from '../../components/CosmosKindTag';
import { loadCosmosExhibits, type CosmosExhibit } from '../../data/cosmos/cosmosExhibits';
import { docLocaleText } from '../../utils/docLocaleText';
import { triggerHaptic } from '../../utils/nativeBridge';
import { journeyPhotoOpen } from './photoCardState';
import type { JourneyPhotoSheetProps } from './JourneyPhotoSheet';

export interface JourneyPhotoCardProps {
  level: number;
}

const FADE_MS = 420;

/** 署名一行：官方原文太长时由样式截断，全文在点开的讲解卡里 */
export function JourneyPhotoCard({ level }: JourneyPhotoCardProps) {
  const [items, setItems] = useState<CosmosExhibit[] | null>(null);
  const [shown, setShown] = useState<CosmosExhibit | null>(null);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [Sheet, setSheet] = useState<ComponentType<JourneyPhotoSheetProps> | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let alive = true;
    loadCosmosExhibits().then(
      (rows) => alive && setItems(rows),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);

  const hit = items?.find((e) => e.journey && level >= e.journey.from && level <= e.journey.to) ?? null;

  useEffect(() => {
    if (hit) {
      setShown(hit);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    // 讲解卡开着时卡片不收（人没走，飞行也停着）
    const id = window.setTimeout(() => setShown((cur) => (journeyPhotoOpen.value ? cur : null)), FADE_MS);
    return () => window.clearTimeout(id);
  }, [hit?.id]);

  useEffect(
    () => () => {
      journeyPhotoOpen.value = false;
    },
    [],
  );

  const openSheet = () => {
    triggerHaptic('light');
    journeyPhotoOpen.value = true;
    setOpen(true);
    if (!Sheet) void import('./JourneyPhotoSheet').then((m) => setSheet(() => m.JourneyPhotoSheet));
  };
  const closeSheet = () => {
    journeyPhotoOpen.value = false;
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  if (!shown) return null;
  const name = docLocaleText(shown.title.zh, shown.title.en);
  const sub = docLocaleText(shown.title.en, shown.title.zh);
  return (
    <>
      <div className={`cosmic-photo-slot${visible ? ' is-in' : ''}`} data-testid="journey-photo-card" data-exhibit={shown.id}>
        <button
          type="button"
          ref={triggerRef}
          className="cosmic-photo-card"
          aria-label={docLocaleText(`查看实拍照片：${shown.title.zh}`, `View photo: ${shown.title.en}`)}
          onClick={openSheet}
        >
          <img className="cosmic-photo-thumb" src={shown.images.thumb} alt="" width={shown.files.thumb.width} height={shown.files.thumb.height} decoding="async" />
          <span className="cosmic-photo-text">
            <strong className="cosmic-photo-name">{name}</strong>
            <span className="cosmic-photo-sub" lang={docLocaleText('en', 'zh-CN')}>
              {sub}
            </span>
            <span className="cosmic-photo-meta">
              <CosmosKindTag kind="photo" note={shown.processing} />
              <span className="cosmic-photo-credit">{shown.credit}</span>
            </span>
          </span>
        </button>
      </div>
      {open && Sheet && <Sheet exhibit={shown} onClose={closeSheet} />}
    </>
  );
}
