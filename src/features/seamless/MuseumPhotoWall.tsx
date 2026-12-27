/**
 * 博物馆照片瀑布流（D-385，取代 D-384 的左右翻页大图浏览）：全站只这一套。
 * - MuseumPhotoPage：整页浮层（盖住地图 / 博物馆），上面可放简介与出处（intro），下面按展品分组铺多列不等高瀑布流；
 *   手机 2 列、宽屏 3–4 列，往下滚连续看。组标题可点（进该展品详情页）。
 * - 每张图下面直接显示简短说明和出处（作者 · 授权 · 原图链接）；点图片看该图大图 + 完整说明。
 * - 图片懒加载，宽高来自打包时读出的 imageSizes，占位按宽高比预留，不跳动。
 * 展馆整馆（BibleMuseumView）、展品详情（MuseumPickSection 的 MuseumCardDetailPage）、地图点城名弹的展馆详情（MuseumHallSection）都用它；
 * museumVisuals.json 加 referencePhotos 并 npm run museum:pack 后自动出现在瀑布流里。
 */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useMemo, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { TileViewerProps } from './CosmosTileViewer';
import { SfIcon } from '../../components/SfIcons';
import type { MuseumCityPack } from '../../data/archaeology/museumPackLoader';
import type { MuseumArtifactCard, MuseumImageSource, MuseumReferencePhoto } from '../../data/archaeology/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import '../../styles/seamless/museum-photo-wall.css';

/** 瀑布流里的一张：参考照片带署名；博物馆自绘复原图没有外部作者，署名字段留空 */
export type MuseumWallPhoto = Pick<MuseumReferencePhoto, 'url' | 'captionZh'> &
  Partial<Pick<MuseumReferencePhoto, 'author' | 'license' | 'licenseUrl' | 'sourceUrl'>> &
  Partial<MuseumImageSource> & {
    size?: [number, number];
    /** 官方署名原文（宇宙天文馆照片用，一字不改）；有它就按「署名原文 + 发布方 + 授权 + 原发布页 + 改动说明」写 */
    officialCredit?: string;
    publisher?: string;
    /** 原发布页（官方页面） */
    originalPageUrl?: string;
    /** 「原发布页」链接的字（界面语言由调用方给） */
    originalPageLabel?: string;
    /** 我们做的改动说明（缩放、转格式、切块） */
    editsNote?: string;
    /** 分块放大（天文馆照片）：有它大图浮层换成双指放大看图器，没有就是原来的一张图 */
    tiles?: { infoUrl: string; labels: TileViewerProps['labels'] };
  };

export interface MuseumWallGroup {
  id: string;
  title: string;
  /** 点组标题进该展品详情；不给就是普通标题 */
  onOpen?: () => void;
  photos: MuseumWallPhoto[];
}

/** 一件展品的全部照片：先放博物馆复原配图，再放考古实物 / 模型参考照片（skipUrl 用于整馆页去掉与顶部大图重复的配图） */
export function cardWallPhotos(card: MuseumArtifactCard, pack: Pick<MuseumCityPack, 'imageSizes'>, skipUrl?: string): MuseumWallPhoto[] {
  const own: MuseumWallPhoto[] =
    card.imageUrl && !card.leadIsPhoto && card.imageUrl !== skipUrl ? [{ url: card.imageUrl, captionZh: card.imageCaption ?? card.nameZh, ...card.imageSource }] : [];
  return [...own, ...(card.referencePhotos ?? [])].map((p) => ({ ...p, size: pack.imageSizes?.[p.url] }));
}

/** 「N 张照片 · M 张复原图」：实物照片带署名，本馆自绘复原图没有，两样分开数（D-521） */
export function photoCountText(photos: MuseumWallPhoto[]): string {
  const real = photos.filter((p) => p.author).length;
  const drawn = photos.length - real;
  return [real ? `${real} 张照片` : '', drawn ? `${drawn} 张复原图` : ''].filter(Boolean).join(' · ');
}

/** 全馆照片分组：先放展馆顶部复原图，再按展品分组（复原配图 + 考古参考照片），组标题点进展品详情。
 *  博物馆展馆页与地图点城名弹的展馆详情（D-389）共用 */
export function hallWallGroups(pack: MuseumCityPack, onOpenCard: (cardId: string) => void): MuseumWallGroup[] {
  // 顶部大图本身就是某件展品的实物照片时，不单列「展馆复原图」
  const heroIsPhoto = pack.cards.some((c) => c.referencePhotos?.some((p) => p.url === pack.heroImageUrl));
  const hero: MuseumWallGroup[] = pack.heroImageUrl && !heroIsPhoto
    ? [
        {
          id: 'hero',
          title: '展馆复原图',
          photos: [
            {
              url: pack.heroImageUrl,
              captionZh: pack.heroImageCaption ?? `${pack.cityNameZh}复原示意`,
              ...pack.heroImageSource,
              size: pack.imageSizes?.[pack.heroImageUrl],
            },
          ],
        },
      ]
    : [];
  return [
    ...hero,
    ...pack.cards.map((c) => ({
      id: c.id,
      title: c.nameZh,
      onOpen: () => onOpenCard(c.id),
      photos: cardWallPhotos(c, pack, pack.heroImageUrl),
    })),
  ];
}

export function PhotoCredit({ p }: { p: MuseumWallPhoto }) {
  if (p.officialCredit) return <OfficialCredit p={p} />;
  // 没有作者的图一律写明来源（生成的示意图 / 3D 渲染图 / 来源未记录，O-70）；数据里没有记录时才退回旧说法
  if (!p.author) return <span className="museum-wall-credit">{p.creditZh ?? '本馆复原示意图'}</span>;
  return (
    <span className="museum-wall-credit">
      {p.author}
      {p.license && p.licenseUrl && (
        <>
          {' · '}
          <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer">
            {p.license}
          </a>
        </>
      )}
      {p.license && !p.licenseUrl && <>{` · ${p.license}`}</>}
      {p.sourceUrl && (
        <>
          {' · '}
          <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
            原图
          </a>
        </>
      )}
    </span>
  );
}

/** 官方署名的写法（宇宙天文馆）：署名原文原样一行，下面是发布方、授权名（可点）、原发布页（可点），最后是我们的改动说明 */
function OfficialCredit({ p }: { p: MuseumWallPhoto }) {
  return (
    <span className="museum-wall-credit is-official">
      <span className="museum-wall-credit-line" lang="en">
        {p.officialCredit}
      </span>
      <span className="museum-wall-credit-meta">
        {p.publisher}
        {p.license && (
          <>
            {' · '}
            {p.licenseUrl ? (
              <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer">
                {p.license}
              </a>
            ) : (
              p.license
            )}
          </>
        )}
        {p.originalPageUrl && (
          <>
            {' · '}
            <a href={p.originalPageUrl} target="_blank" rel="noopener noreferrer">
              {p.originalPageLabel ?? '原发布页'}
            </a>
          </>
        )}
      </span>
      {p.editsNote && <span className="museum-wall-credit-meta">{p.editsNote}</span>}
    </span>
  );
}

function WallImage({ p, eager }: { p: MuseumWallPhoto; eager?: boolean }) {
  return (
    <img
      src={resolveAssetUrl(p.url)}
      alt={p.captionZh}
      width={p.size?.[0]}
      height={p.size?.[1]}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/** 多列不等高瀑布流；onPick 给了就点图回调（卡片预览里用来进详情页），否则点图看大图 */
export function MuseumPhotoGrid({
  photos,
  onPick,
  compact,
}: {
  photos: MuseumWallPhoto[];
  onPick: (p: MuseumWallPhoto) => void;
  compact?: boolean;
}) {
  return (
    <div className={`museum-wall-grid${compact ? ' is-compact' : ''}`}>
      {photos.map((p, i) => (
        <figure key={`${p.url}-${i}`} className="museum-wall-tile">
          <button type="button" className="museum-wall-thumb" onClick={() => onPick(p)} aria-label={`看大图：${p.captionZh}`}>
            <WallImage p={p} />
          </button>
          <figcaption>
            <span className="museum-wall-caption">{p.captionZh}</span>
            <PhotoCredit p={p} />
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/** 带分块的照片：先显示屏幕图，看图器按需包到了再换成可放大的舞台（署名仍在图下方） */
function TiledImage({ p }: { p: MuseumWallPhoto & { tiles: NonNullable<MuseumWallPhoto['tiles']> } }) {
  const [Viewer, setViewer] = useState<ComponentType<TileViewerProps> | null>(null);
  useEffect(() => {
    let live = true;
    import('./CosmosTileViewer').then((m) => live && setViewer(() => m.CosmosTileViewer)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const [w, h] = p.size ?? [4, 3];
  return (
    <div className="museum-wall-tilestage" style={{ aspectRatio: `${w} / ${h}` }}>
      {Viewer ? <Viewer infoUrl={p.tiles.infoUrl} screenUrl={resolveAssetUrl(p.url)} screenSize={[w, h]} alt={p.captionZh} labels={p.tiles.labels} /> : <WallImage p={p} eager />}
    </div>
  );
}

/** 单张大图 + 完整说明，点空白处、关闭按钮或 Esc 关闭 */
export function MuseumPhotoViewer({ p, onClose }: { p: MuseumWallPhoto; onClose: () => void }) {
  return (
    <div className="museum-wall-viewer" role="dialog" aria-modal="true" aria-label={p.captionZh} onClick={onClose}>
      <figure onClick={(e) => e.stopPropagation()}>
        <button type="button" className="museum-wall-viewer-close" aria-label="关闭大图" onClick={onClose}>
          <SfIcon name="xmark" size={15} />
        </button>
        {p.tiles ? <TiledImage p={{ ...p, tiles: p.tiles }} /> : <WallImage p={p} eager />}
        <figcaption>
          <span className="museum-wall-caption">{p.captionZh}</span>
          <PhotoCredit p={p} />
          {p.basisZh && <span className="museum-wall-credit">{p.basisZh}</span>}
        </figcaption>
      </figure>
    </div>
  );
}

/** 把整页浮层挂到 #app 顶层：不受地图浮卡 / 博物馆浮层的层级与滚动影响 */
export function AppLayer({ children }: { children: ComponentChildren }) {
  const host = useMemo(() => {
    const el = document.createElement('div');
    el.setAttribute('data-stacked-page', '');
    return el;
  }, []);
  useLayoutEffect(() => {
    (document.getElementById('app') ?? document.body).appendChild(host);
    return () => {
      render(null, host);
      host.remove();
    };
  }, [host]);
  useLayoutEffect(() => {
    render(<>{children}</>, host);
  });
  return null;
}

interface MuseumPhotoPageProps {
  title: string;
  subtitle?: string;
  intro?: ComponentChildren;
  groups: MuseumWallGroup[];
  onClose: () => void;
  covered?: boolean;
}

function PhotoPageBody({
  title,
  subtitle,
  intro,
  groups,
  onClose,
  covered,
}: MuseumPhotoPageProps) {
  const [viewing, setViewing] = useState<MuseumWallPhoto | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (covered) return undefined;
    // 捕获阶段先拿 Esc：先关大图，再关整页，不让下面的地图浮卡跟着关
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // 上面还叠着别的页（如从这里点开的人物卡）时，Esc 归最上面那一页
      const layers = document.querySelectorAll('[data-stacked-page]');
      if (!layers[layers.length - 1]?.contains(pageRef.current)) return;
      e.stopPropagation();
      if (viewing) setViewing(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [viewing, onClose, covered]);
  const showGroupTitles = groups.length > 1 || groups.some((g) => g.onOpen);
  return (
    <div
      ref={pageRef}
      className={`museum-wall-page${covered ? ' is-covered' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      aria-hidden={covered ? 'true' : undefined}
    >
      <header className="museum-wall-topbar">
        <button type="button" className="museum-wall-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={16} />
          <span>返回</span>
        </button>
        <div className="museum-wall-titles">
          <h2 className="museum-wall-title">{title}</h2>
          <span className="museum-wall-sub">{subtitle ?? photoCountText(groups.flatMap((g) => g.photos))}</span>
        </div>
      </header>
      <div className="museum-wall-scroll">
        <div className="museum-wall-inner">
          {intro && <div className="museum-wall-intro">{intro}</div>}
          {groups.map((g) =>
            g.photos.length ? (
              <section key={g.id} className="museum-wall-group" aria-label={g.title}>
                {showGroupTitles &&
                  (g.onOpen ? (
                    <button type="button" className="museum-wall-group-title is-link" onClick={g.onOpen}>
                      <span>{g.title}</span>
                      <span className="museum-wall-group-count">{g.photos.length} 张</span>
                      <SfIcon name="chevron-right" size={13} />
                    </button>
                  ) : (
                    <h3 className="museum-wall-group-title">
                      <span>{g.title}</span>
                      <span className="museum-wall-group-count">{g.photos.length} 张</span>
                    </h3>
                  ))}
                <MuseumPhotoGrid photos={g.photos} onPick={setViewing} />
              </section>
            ) : null,
          )}
        </div>
      </div>
      {viewing && <MuseumPhotoViewer p={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

/** 整页瀑布流浮层（展馆全部照片 / 展品详情共用）；covered 时被上面一页盖住，保留滚动位置，返回时接着看 */
export function MuseumPhotoPage(props: MuseumPhotoPageProps) {
  return (
    <AppLayer>
      <PhotoPageBody {...props} />
    </AppLayer>
  );
}
