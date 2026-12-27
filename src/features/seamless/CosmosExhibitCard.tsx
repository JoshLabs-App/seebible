/**
 * 宇宙天文馆讲解卡（事项 243 · T5a）：一张天文照片的全部说明放在这一张卡里，太空段（T6）以后也用它。
 * 内容：屏幕图（点开是博物馆现有的大图浮层）、中英名、一句话是什么、距离与光行时间、大小、三条讲解、
 * 类型小标签 CosmosKindTag（实拍等，处理说明放在标签旁）、官方署名原文、发布方、授权名与链接、原发布页、我们做的改动说明。
 * 记录里 unverified 列出的项（坐标、视场、星座、通行距离）不当确切数据展示：不显示，或写「约」并附出处说明。
 * 「飞到这里」：给了 onFlyHere 才出按钮（T6 起，馆里只对路线上带 journey 的三张传）。点开的大图浮层对带 tiles 的照片启用分块放大看图器（T5b，CosmosTileViewer，按需包）。
 */
import { useEffect, useState } from 'preact/hooks';
import { CosmosKindTag } from '../../components/CosmosKindTag';
import type { CosmosKind } from '../../data/cosmosKinds';
import { hallText } from '../../data/cosmos/cosmosHallEntry';
import { formatLightTravel, formatLightYears, formatSizeLy, physicalSizeLy, type CosmosExhibit } from '../../data/cosmos/cosmosExhibits';
import { SfIcon } from '../../components/SfIcons';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/cosmos-hall.css';
import { AppLayer, MuseumPhotoViewer, PhotoCredit, type MuseumWallPhoto } from './MuseumPhotoWall';

const KIND_OF_TYPE: Record<CosmosExhibit['type'], CosmosKind> = { 实拍: 'photo', 合成: 'synthetic', 构想: 'artist' };

/** 本馆界面文字：中英成对，按界面语言取一边 */
export const L = (zh: string, en: string): string => hallText(zh, en);
export const isZhLocale = (): boolean => hallText('zh', 'en') === 'zh';

/** 讲解卡上的照片，转成博物馆大图浮层和署名组件认得的样子 */
export function exhibitWallPhoto(e: CosmosExhibit, url: string = e.images.screen): MuseumWallPhoto {
  return {
    url,
    captionZh: L(`${e.title.zh}（${e.title.en}）`, `${e.title.en} (${e.title.zh})`),
    size: [e.files.screen.width, e.files.screen.height],
    officialCredit: e.credit,
    publisher: e.sourceGroup,
    license: e.license.name,
    licenseUrl: e.license.url,
    originalPageUrl: e.pageUrl,
    originalPageLabel: L('原发布页', 'Original page'),
    editsNote: L(e.edits.zh, e.edits.en),
    tiles: e.images.tiles
      ? { infoUrl: e.images.tiles, labels: { reset: L('回到全图', 'Back to full image'), loadDetail: L('载入高清细节', 'Load fine detail'), hint: L('双指放大，拖动查看细节', 'Pinch to zoom, drag to explore') } }
      : undefined,
  };
}

export interface CosmosExhibitCardProps {
  exhibit: CosmosExhibit;
  /** 「飞到这里」：不传就不出按钮（T6：馆里只对带 journey 的三张传，见 CosmosHall） */
  onFlyHere?: (exhibitId: string) => void;
}

function Row({ k, v, note }: { k: string; v: string; note?: string }) {
  return (
    <div className="cosmos-facts-row">
      <dt>{k}</dt>
      <dd>
        {v}
        {note && <span className="cosmos-facts-note">{note}</span>}
      </dd>
    </div>
  );
}

function distanceRow(e: CosmosExhibit, zh: boolean): { dist: [string, string?] | null; travel: [string, string?] | null } {
  if (e.distanceLy == null) {
    return { dist: e.distanceNote ? [L('没有单一距离', 'No single distance'), e.distanceNote] : null, travel: null };
  }
  const prefix = zh ? '约 ' : 'about ';
  return {
    dist: [`${prefix}${formatLightYears(e.distanceLy, zh)}`, e.distanceNote ?? (e.unverified.includes('distance') ? e.distanceSource ?? undefined : undefined)],
    travel: [`${prefix}${formatLightTravel(e.distanceLy, zh)}`],
  };
}

export function CosmosExhibitCard({ exhibit: e, onFlyHere }: CosmosExhibitCardProps) {
  const [viewing, setViewing] = useState(false);
  useEffect(() => {
    if (!viewing) return undefined;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      setViewing(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [viewing]);
  const zh = isZhLocale();
  const photo = exhibitWallPhoto(e);
  const { dist, travel } = distanceRow(e, zh);
  const size = physicalSizeLy(e);
  const fov = e.fovArcmin && !e.unverified.includes('fov') ? e.fovArcmin : null;
  const place =
    !e.unverified.includes('constellation') && e.constellation ? (zh ? `${e.constellation.zh}（${e.constellation.en}）` : e.constellation.en) : null;
  const facts = zh ? e.facts.zh : e.facts.en;
  const kind = KIND_OF_TYPE[e.type];

  return (
    <article className="cosmos-card" aria-label={L(e.title.zh, e.title.en)}>
      <button
        type="button"
        className="cosmos-card-pic"
        style={{ aspectRatio: `${e.files.screen.width} / ${e.files.screen.height}` }}
        aria-label={L(`看大图：${e.title.zh}`, `View larger: ${e.title.en}`)}
        onClick={() => {
          triggerHaptic('light');
          setViewing(true);
        }}
      >
        <img src={e.images.screen} alt={L(e.title.zh, e.title.en)} width={e.files.screen.width} height={e.files.screen.height} decoding="async" />
        <span className="cosmos-pic-tag">
          <CosmosKindTag kind={kind} note={e.processing} />
        </span>
      </button>

      <header className="cosmos-card-head">
        <h2 className="cosmos-card-title">{e.title.zh}</h2>
        <p className="cosmos-card-title-en" lang="en">
          {e.title.en}
        </p>
        <p className="cosmos-card-what">
          {L(e.object.zh, e.object.en)}
          <span className="cosmos-card-what-sub">{zh ? e.object.en : e.object.zh}</span>
        </p>
        <p className="cosmos-card-kind">
          <CosmosKindTag kind={kind} note={e.processing} />
          <span>{L(e.processing.zh, e.processing.en)}</span>
        </p>
      </header>

      <dl className="cosmos-facts">
        {dist && <Row k={L('距离', 'Distance')} v={dist[0]} note={dist[1]} />}
        {travel && <Row k={L('光走过来要', 'Light travel time')} v={travel[0]} />}
        {size && (
          <Row
            k={L('画面实际大小', 'Real size of the frame')}
            v={`${formatSizeLy(size.w, zh)} × ${formatSizeLy(size.h, zh)}`}
            note={fov ? L(`视场 ${fov.w}′ × ${fov.h}′（角分）`, `Field of view ${fov.w}′ × ${fov.h}′ (arcmin)`) : undefined}
          />
        )}
        {!size && fov && <Row k={L('视场', 'Field of view')} v={`${fov.w}′ × ${fov.h}′`} note={L('角分；没有单一距离，不换算成光年', 'arcminutes; no single distance, so not converted to light-years')} />}
        {place && <Row k={L('所在星座', 'Constellation')} v={place} />}
        <Row k={L('发布日期', 'Released')} v={e.releaseDate} />
      </dl>

      <section className="cosmos-section" aria-label={L('三条讲解', 'Three things to know')}>
        <h3>{L('看点', 'What to notice')}</h3>
        <ol className="cosmos-notes">
          {facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ol>
      </section>

      {onFlyHere && (
        <button
          type="button"
          className="archaeology-site-btn is-primary cosmos-fly"
          onClick={() => {
            triggerHaptic('light');
            onFlyHere(e.id);
          }}
        >
          <SfIcon name="compass" size={13} />
          <span>{L('飞到这里', 'Fly here')}</span>
        </button>
      )}

      <section className="cosmos-section cosmos-credit" aria-label={L('署名与授权', 'Credit and licence')}>
        <h3>{L('图片署名', 'Image credit')}</h3>
        <PhotoCredit p={photo} />
        <p className="cosmos-disclaimer">
          {L(
            '本应用不是 NASA、ESA、CSA、STScI、ESO 的官方产品，也没有得到它们的背书。',
            'This app is not an official product of NASA, ESA, CSA, STScI or ESO, and is not endorsed by them.',
          )}
        </p>
      </section>

      {viewing && (
        <AppLayer>
          <div className="cosmos-viewer-layer">
            <MuseumPhotoViewer p={photo} onClose={() => setViewing(false)} />
          </div>
        </AppLayer>
      )}
    </article>
  );
}
