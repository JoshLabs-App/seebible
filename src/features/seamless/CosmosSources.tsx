/**
 * 「图片与数据来源」页（事项 243 · T7，点开才下载的按需包）：本应用用到的每一张图、每一份数据的作者、授权、改动一页列全。
 * 版式同博物馆整页（museum-modal-scroll + 顶栏返回）；署名一栏用博物馆共用的 PhotoCredit，类型用共用小标签 CosmosKindTag。
 * 数据：静态部分 sources.json，天文馆图集与太空贴图两组由 exhibits.json、textures.json 生成（data/cosmos/cosmosSources.ts），
 * 以后加一条 published 记录，这里自动多一行。入口三处：太空「资料」面板、天文馆页脚、设置面板（后两处点开同一页；太空与设置里用嵌页的整页浮层）。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CosmosKindTag } from '../../components/CosmosKindTag';
import { SfIcon } from '../../components/SfIcons';
import { loadCosmosExhibits } from '../../data/cosmos/cosmosExhibits';
import {
  buildSourceGroups,
  loadCosmosSourcesFile,
  loadCosmosTextures,
  NOT_ENDORSED,
  type SourceGroup,
  type SourceRow,
} from '../../data/cosmos/cosmosSources';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/museum-catalog.css';
import '../../styles/seamless/museum-home.css';
import '../../styles/seamless/cosmos-hall.css';
import '../../styles/seamless/cosmos-sources.css';
import { isZhLocale, L } from './CosmosExhibitCard';
import { PhotoCredit } from './MuseumPhotoWall';

function Row({ r }: { r: SourceRow }) {
  const zh = isZhLocale();
  const photo = {
    url: '',
    captionZh: r.name.zh,
    officialCredit: r.credit,
    publisher: r.publisher,
    license: r.license?.name,
    licenseUrl: r.license?.url,
    originalPageUrl: r.pageUrl,
    originalPageLabel: r.pageLabel ? L(r.pageLabel.zh, r.pageLabel.en) : L('原发布页', 'Original page'),
    editsNote: r.edits ? L(r.edits.zh, r.edits.en) : undefined,
  };
  return (
    <article className="cosmos-src-row" id={`src-${r.id}`}>
      <h3 className="cosmos-src-name">
        <span>{L(r.name.zh, r.name.en)}</span>
        <CosmosKindTag kind={r.kind} note={r.kindNote} />
      </h3>
      <p className="cosmos-src-name-sub" lang={zh ? 'en' : 'zh-CN'}>
        {zh ? r.name.en : r.name.zh}
      </p>
      {r.use && <p className="cosmos-src-use">{L(r.use.zh, r.use.en)}</p>}
      <div className="cosmos-credit">
        <PhotoCredit p={photo} />
      </div>
      {r.creditNote && <p className="cosmos-src-note">{L(r.creditNote.zh, r.creditNote.en)}</p>}
      {r.download && (
        <p className="cosmos-src-note">
          <a href={resolveAssetUrl(r.download.path)} target="_blank" rel="noopener noreferrer" download>
            {L(r.download.label.zh, r.download.label.en)}
          </a>
          <span className="cosmos-src-url">{` ${new URL(resolveAssetUrl(r.download.path), location.href).href}`}</span>
        </p>
      )}
      {r.pending && (
        <p className="cosmos-src-pending">
          <strong>{L('待核', 'To be verified')}</strong>
          {L('：', ': ')}
          {L(r.pending.zh, r.pending.en)}
        </p>
      )}
    </article>
  );
}

function Group({ g }: { g: SourceGroup }) {
  return (
    <section className="cosmos-src-group" aria-label={L(g.title.zh, g.title.en)}>
      <header className="cosmos-src-group-head">
        <h2>{L(g.title.zh, g.title.en)}</h2>
        <span className="cosmos-src-kinds">
          {g.kinds.map((k) => (
            <CosmosKindTag key={k} kind={k} />
          ))}
        </span>
      </header>
      {g.intro && <p className="cosmos-src-intro">{L(g.intro.zh, g.intro.en)}</p>}
      {g.rows.map((r) => (
        <Row key={r.id} r={r} />
      ))}
    </section>
  );
}

export function CosmosSources({ onBack }: { onBack: () => void }) {
  const [groups, setGroups] = useState<SourceGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const load = () => {
    setFailed(false);
    Promise.all([loadCosmosSourcesFile(), loadCosmosExhibits(), loadCosmosTextures()]).then(
      ([file, exhibits, textures]) => setGroups(buildSourceGroups(file, exhibits, textures)),
      () => setFailed(true),
    );
  };
  useEffect(load, []);
  return (
    <div className="museum-modal-scroll" ref={scrollRef}>
      <header className="museum-modal-topbar">
        <button
          type="button"
          className="museum-back-btn"
          onClick={() => {
            triggerHaptic('selection');
            onBack();
          }}
        >
          <SfIcon name="chevron-left" size={16} />
          <span>{L('返回', 'Back')}</span>
        </button>
        <span className="museum-modal-topbar-title">{L('图片与数据来源', 'Image and data credits')}</span>
        <span className="cosmos-topbar-spacer" aria-hidden="true" />
      </header>
      <section className="mh-wrap cosmos-wrap" aria-label={L('图片与数据来源', 'Image and data credits')}>
        <p className="cosmos-intro-note">
          {L(
            '本应用用到的图片和数据都列在这里：谁做的、什么授权、我们改了什么。署名原文照官方页面抄录，核不实的写「待核」。',
            'Every image and dataset this app uses is listed here: who made it, under what licence, and what we changed. Credit lines are copied from the official pages; anything not verified is marked “to be verified”.',
          )}
        </p>
        {failed && (
          <div className="museum-state-box">
            <p>{L('来源页暂时打不开。', 'The credits page could not be loaded.')}</p>
            <button type="button" className="archaeology-site-btn" onClick={load}>
              {L('再试一次', 'Try again')}
            </button>
          </div>
        )}
        {!groups && !failed && <p className="museum-state-box">{L('正在打开…', 'Opening…')}</p>}
        {groups?.map((g) => <Group key={g.id} g={g} />)}
        {groups && (
          <p className="cosmos-disclaimer cosmos-src-disclaimer" data-testid="cosmos-disclaimer">
            {L(NOT_ENDORSED.zh, NOT_ENDORSED.en)}
          </p>
        )}
      </section>
    </div>
  );
}
