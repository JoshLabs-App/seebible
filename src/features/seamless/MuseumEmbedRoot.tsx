/**
 * 寻到 App 里的整页博物馆（D-526）：与站内博物馆同一套页面，只是不启动地图引擎。
 * 读经、看地图交给外壳跳转；不在外壳里时（直接打开这个网址）退回站内对应网址。
 */

import '../../styles/app.css';
import '../../styles/seamless/scripture-drawer.css'; // 文物详情（museum-story 等）的样式在这份里
import '../../styles/seamless/museum-embed.css';
import { useEffect, useState } from 'preact/hooks';
import { clearLinkedPages, linkedPages, openLinkedPage } from '../../state/linkedPages';
import { toUsfmCode } from '../../utils/askbibleBridge';
import { parseMuseumOpen } from '../../utils/museumEmbed';
import { MuseumHome } from './MuseumHome';
import { useLazyComponent } from './seamlessHelpers';

const qs = new URLSearchParams(window.location.search);
const framed = window.parent !== window;
const target = parseMuseumOpen(qs.get('open'));

function tellHost(msg: Record<string, unknown>, fallbackUrl: string): void {
  if (framed) window.parent.postMessage(msg, '*');
  else window.location.assign(fallbackUrl);
}

function setOffset(name: '--embed-top-offset' | '--embed-bottom-offset', value: unknown, max: number): void {
  const px = Number(value);
  if (value != null && Number.isFinite(px) && px >= 0) document.documentElement.style.setProperty(name, `${Math.min(max, Math.round(px))}px`);
}

/** 离开前正看着的那一页，外壳记下来，返回时还落在这里 */
function currentPage(): string | undefined {
  const p = linkedPages.value.at(-1);
  if (!p) return undefined;
  return p.kind === 'person' ? `person:${p.bookId}:${p.personKey}` : `card:${p.cityId}:${p.cardId}`;
}

function readScripture(bookId: string, chapter: number, returnOpen = currentPage()): void {
  tellHost({ type: 'kandao:open-scripture', bookId: toUsfmCode(bookId), chapter, returnOpen }, `/?book=${encodeURIComponent(bookId)}&ch=${chapter}`);
}

export function MuseumEmbedRoot() {
  const [hall, setHall] = useState<{ cityId: string; cardId?: string } | null>(() => {
    const cityId = qs.get('hall');
    // card：馆里的某一件（天文馆的照片 id；太空段实拍卡点开时用，T6）
    return cityId ? { cityId, cardId: qs.get('card') ?? undefined } : null;
  });

  // 人物卡带全套立绘目录，点开人物或文物时才取
  const LinkedPages = useLazyComponent(linkedPages.value.length > 0, () => import('./LinkedPagesHost').then((m) => m.LinkedPagesHost));

  useEffect(() => {
    // bare=1：不要自己的顶栏（被太空段实拍卡的外框嵌着时，返回由外框的顶栏管，T6）
    if (qs.get('bare') === '1') document.documentElement.setAttribute('data-museum-bare', '');
    const theme = qs.get('theme');
    if (theme === 'dark' || theme === 'light') {
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.style.colorScheme = theme;
    }
    setOffset('--embed-top-offset', qs.get('topOffset'), 120);
    setOffset('--embed-bottom-offset', qs.get('bottomOffset'), 320);
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data as { type?: string; topOffset?: unknown; bottomOffset?: unknown } | null;
      if (ev.source !== window.parent || d?.type !== 'askbible:bottom-offset') return;
      setOffset('--embed-top-offset', d.topOffset, 120);
      setOffset('--embed-bottom-offset', d.bottomOffset, 320);
    };
    window.addEventListener('message', onMsg);
    if (target?.kind === 'person' || target?.kind === 'card') openLinkedPage(target);
    if (framed) window.parent.postMessage({ type: 'kandao:museum-ready' }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);

  return (
    <div className="museum-modal-overlay" role="region" aria-label="圣经博物馆">
      <MuseumHome
        initialList={target?.kind === 'list' ? target.list : undefined}
        initialSceneId={target?.kind === 'scene' ? target.id : undefined}
        onExit={framed ? () => tellHost({ type: 'kandao:museum-exit' }, '/') : undefined}
        targetCityId={hall?.cityId}
        targetCardId={hall?.cardId}
        onTargetOpened={() => setHall(null)}
        onShowLandmark={(id) => tellHost({ type: 'kandao:open-map', landmarkId: id, returnOpen: `scene:${id}` }, `/${encodeURIComponent(id)}`)}
        onFocusSiteIn3D={(req) => {
          const siteId = req.cardId ?? req.cityId;
          tellHost({ type: 'kandao:open-map', focus: req, returnOpen: currentPage() }, `/?site=${encodeURIComponent(siteId)}`);
        }}
        onReadSiteScripture={readScripture}
      />
      {linkedPages.value.length > 0 && LinkedPages && (
        <LinkedPages
          onJumpVerse={(bookId, chapter) => readScripture(bookId, chapter)}
          inMuseum
          onOpenMuseumCard={(cityId, cardId) => {
            clearLinkedPages();
            setHall({ cityId, cardId });
          }}
        />
      )}
    </div>
  );
}
