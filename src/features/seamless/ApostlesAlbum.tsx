/**
 * 博物馆「十二使徒」专辑（动态懒加载，从博物馆首页的专题展入口打开）。
 * 目录页：十三张人物卡（十二使徒照徒 1:13 顺序 + 加略人犹大一页 + 补位的马提亚）；
 * 人物页：新约记载 / 后来的去向 / 结局 / 说法不一 / 传道区域与地点，每条都标史料等级与出处。
 * 「在地图上看传道区域」走博物馆共用的现场聚焦请求：地图飞过去、底部聚焦条可上下切换使徒、一键回专辑；
 * 区域图层由 state/apostleMission 驱动（见 engine/seamless/apostleMissionLayer）。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import {
  APOSTLES_ALBUM,
  CLAIM_KIND_LABEL,
  TWELVE_APOSTLES,
  apostleCamera,
  findApostle,
  type ApostleClaim,
  type ApostleClaimKind,
  type ApostleProfile,
} from '../../data/apostles';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import { APOSTLES_ALBUM_ID } from '../../state/apostleMission';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { triggerHaptic } from '../../utils/nativeBridge';
import '../../styles/seamless/apostles-album.css';

/** 从地图聚焦条「回博物馆」回来时，回到最后看的那一位 */
let lastApostleId: string | null = null;

interface ApostlesAlbumProps {
  onBack: () => void;
  onFocusSiteIn3D: (req: Museum3DFocusRequest) => void;
  onReadSiteScripture: (bookId: string, chapter: number) => void;
}

function regionSummary(a: ApostleProfile): string {
  const names = a.regions.map((r) => r.nameZh);
  return names.length ? names.join('、') : a.sites.map((s) => s.nameZh).join('、');
}

function focusRequestOf(a: ApostleProfile, index: number): Museum3DFocusRequest {
  const cam = apostleCamera(a);
  return {
    ...cam,
    pitch: 0,
    bearing: 0,
    eraId: a.id === 'judas_iscariot' ? 'gospels' : 'acts_paul',
    eraLabel: a.regions.length ? '传道区域为大概范围' : '新约记载的地点',
    bookId: a.read.bookId,
    chapter: a.read.chapter,
    cityId: APOSTLES_ALBUM_ID,
    cityNameZh: APOSTLES_ALBUM.titleZh,
    cardId: a.id,
    titleZh: a.nameZh,
    subtitleZh: regionSummary(a),
    imageUrl: a.portraitUrl,
    siblingIndex: index,
  };
}

function KindBadge({ kind }: { kind: ApostleClaimKind }) {
  return <span className={`apostle-kind is-${kind}`}>{CLAIM_KIND_LABEL[kind]}</span>;
}

function ClaimList({ claims, showKind }: { claims: ApostleClaim[]; showKind: boolean }) {
  return (
    <ul className="apostle-claims">
      {claims.map((c) => (
        <li key={c.text} className="apostle-claim">
          {showKind && <KindBadge kind={c.kind} />}
          <p className="apostle-claim-text">{c.text}</p>
          <div className="apostle-refs">
            {c.refs.map((r) => (
              <span key={r} className={`museum-ref-chip${c.kind === 'nt' ? '' : ' is-ancient'}`}>
                {r}
              </span>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Legend() {
  return (
    <div className="apostle-legend" aria-label="史料等级说明">
      <span>
        <KindBadge kind="nt" /> 圣经明文
      </span>
      <span>
        <KindBadge kind="early" /> 二至五世纪的著作
      </span>
      <span>
        <KindBadge kind="late" /> 六世纪以后或各地说法不一
      </span>
    </div>
  );
}

export function ApostlesAlbum({ onBack, onFocusSiteIn3D, onReadSiteScripture }: ApostlesAlbumProps) {
  const [currentId, setCurrentId] = useState<string | null>(lastApostleId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const current = findApostle(currentId) ?? null;
  const index = current ? TWELVE_APOSTLES.indexOf(current) : -1;

  useEffect(() => {
    lastApostleId = currentId;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [currentId]);

  const open = (id: string | null) => {
    triggerHaptic('selection');
    setCurrentId(id);
  };

  const showOnMap = (a: ApostleProfile) => {
    triggerHaptic('light');
    const siblings = TWELVE_APOSTLES.map((x, i) => focusRequestOf(x, i));
    onFocusSiteIn3D({ ...focusRequestOf(a, TWELVE_APOSTLES.indexOf(a)), siblings });
  };

  return (
    <div className="museum-modal-scroll" ref={scrollRef}>
      <header className="museum-modal-topbar">
        <button type="button" className="museum-back-btn" onClick={() => (current ? open(null) : onBack())}>
          <SfIcon name="chevron-left" size={16} />
          <span>{current ? '十二使徒' : '博物馆'}</span>
        </button>
        <span className="museum-modal-topbar-title">{current ? current.nameZh : `${APOSTLES_ALBUM.titleZh}专辑`}</span>
        {current ? (
          <button type="button" className="museum-map-btn" onClick={() => showOnMap(current)}>
            <SfIcon name="map-pin" size={14} />
            <span>去地图</span>
          </button>
        ) : (
          <span className="apostle-topbar-spacer" aria-hidden="true" />
        )}
      </header>

      <section className="museum-wrap apostle-wrap" aria-label="十二使徒专辑">
        {current ? (
          <ApostlePage
            apostle={current}
            onShowMap={() => showOnMap(current)}
            onRead={() => {
              triggerHaptic('selection');
              onReadSiteScripture(current.read.bookId, current.read.chapter);
            }}
            prev={index > 0 ? TWELVE_APOSTLES[index - 1] : null}
            next={index < TWELVE_APOSTLES.length - 1 ? TWELVE_APOSTLES[index + 1] : null}
            onOpen={open}
          />
        ) : (
          <>
            <article className="apostle-hero">
              <span className="apostle-hero-kicker">博物馆专题展</span>
              <h2 className="apostle-hero-title">
                {APOSTLES_ALBUM.titleZh}：{APOSTLES_ALBUM.subtitleZh}
              </h2>
              <p className="apostle-hero-desc">{APOSTLES_ALBUM.introZh}</p>
              <Legend />
              <p className="apostle-hero-note">{APOSTLES_ALBUM.mapNoteZh}</p>
              <p className="apostle-hero-note">
                加略人犹大出卖耶稣后身亡，众使徒抽签选出马提亚补上他的职分（徒 1:26），所以本专辑把马提亚列为第十二位传道的使徒，犹大也留一页。保罗自称使徒，但不在「十二个」之列。
              </p>
            </article>
            <div className="apostle-grid">
              {TWELVE_APOSTLES.map((a, i) => (
                <button key={a.id} type="button" className="apostle-tile" onClick={() => open(a.id)}>
                  <span className="apostle-tile-portrait">
                    <img src={resolveAssetUrl(a.portraitUrl)} alt="" loading="lazy" decoding="async" />
                  </span>
                  <span className="apostle-tile-body">
                    <span className="apostle-tile-no">{a.id === 'judas_iscariot' ? '出卖者' : a.id === 'matthias' ? '补位' : `第 ${i + 1} 位`}</span>
                    <strong className="apostle-tile-name">{a.nameZh}</strong>
                    {a.alsoCalled && <span className="apostle-tile-alias">{a.alsoCalled}</span>}
                    <span className="apostle-tile-line">{a.tagline}</span>
                    <span className="apostle-tile-regions">
                      <SfIcon name="map-pin" size={11} />
                      <span>{regionSummary(a)}</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

interface ApostlePageProps {
  apostle: ApostleProfile;
  prev: ApostleProfile | null;
  next: ApostleProfile | null;
  onShowMap: () => void;
  onRead: () => void;
  onOpen: (id: string) => void;
}

function ApostlePage({ apostle: a, prev, next, onShowMap, onRead, onOpen }: ApostlePageProps) {
  return (
    <article className="apostle-page">
      <div className="apostle-head">
        <span className="apostle-head-portrait">
          <img src={resolveAssetUrl(a.portraitUrl)} alt={a.nameZh} decoding="async" />
        </span>
        <div className="apostle-head-text">
          <h2 className="apostle-name">{a.nameZh}</h2>
          <span className="apostle-name-en">
            {a.nameEn}
            {a.alsoCalled ? ` · ${a.alsoCalled}` : ''}
          </span>
          <p className="apostle-tagline">{a.tagline}</p>
        </div>
      </div>
      <p className="apostle-portrait-note">画像是一世纪门徒常服的通用形象，经文没有记载他的相貌与衣着。</p>

      <div className="apostle-actions">
        <button type="button" className="archaeology-site-btn is-primary" onClick={onShowMap}>
          <SfIcon name="map" size={13} />
          <span>{a.regions.length ? '在地图上看传道区域' : '在地图上看'}</span>
        </button>
        <button type="button" className="archaeology-site-btn" onClick={onRead}>
          <SfIcon name="book-open" size={13} />
          <span>读{a.read.label}</span>
        </button>
      </div>

      <section className="apostle-section">
        <h3 className="apostle-section-title">新约怎么记载</h3>
        <ClaimList claims={a.ntRecord} showKind={false} />
      </section>

      <section className="apostle-section">
        <h3 className="apostle-section-title">后来的去向与故事</h3>
        <ClaimList claims={a.traditions} showKind />
      </section>

      <section className="apostle-section">
        <h3 className="apostle-section-title">结局</h3>
        <ClaimList claims={[a.ending]} showKind />
      </section>

      {a.disagreement && (
        <section className="apostle-section apostle-debate">
          <h3 className="apostle-section-title">各家说法不一</h3>
          <p>{a.disagreement}</p>
        </section>
      )}

      <section className="apostle-section">
        <h3 className="apostle-section-title">{a.regions.length ? '传道区域与相关地点' : '相关地点'}</h3>
        <ul className="apostle-places">
          {a.regions.map((r) => (
            <li key={r.id} className="apostle-place">
              <span className={`apostle-swatch is-${r.kind}`} aria-hidden="true" />
              <span className="apostle-place-name">{r.nameZh}</span>
              <span className="apostle-place-sub">{r.modernZh}</span>
              <KindBadge kind={r.kind} />
            </li>
          ))}
          {a.sites.map((s) => (
            <li key={s.id} className="apostle-place">
              <span className={`apostle-dot is-${s.kind}`} aria-hidden="true" />
              <span className="apostle-place-name">{s.nameZh}</span>
              <span className="apostle-place-sub">{s.note}</span>
              <KindBadge kind={s.kind} />
            </li>
          ))}
        </ul>
        {a.regions.length > 0 && <p className="apostle-hero-note">{APOSTLES_ALBUM.mapNoteZh}</p>}
      </section>

      <nav className="apostle-pager" aria-label="上一位、下一位使徒">
        {prev ? (
          <button type="button" className="museum-focus-btn" onClick={() => onOpen(prev.id)}>
            <SfIcon name="chevron-left" size={13} />
            <span>{prev.nameZh}</span>
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button type="button" className="museum-focus-btn" onClick={() => onOpen(next.id)}>
            <span>{next.nameZh}</span>
            <SfIcon name="chevron-right" size={13} />
          </button>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}
