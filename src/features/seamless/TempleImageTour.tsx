/**
 * 所罗门圣殿「效果图导览」（D-593 主入口；第二期 D-594 补细节与结构；D-596 补第 0 站全景；D-597 对标自建第一批扩站与时刻）：
 * 第 0 站全景总览（东南高空斜俯视，图上名称热点可点跳站/细看）+ 4 站复原效果图慢速推近 + 经文解说与分级标注；
 * 每站可点开器具/部位「细看」特写（特写效果图 + 经文原文 + 学者说明，逐细节分级）；
 * 「看结构」打开平面/纵剖面/南立面三视图，点分区跳回对应站。
 * 分级口径：经文写明 / 多数学者如此重建 / 经文有异文，不许混排成事实口吻。
 * 程序化 3D 为次级入口「3D 示意模型」（TempleTourViewer）。
 */
import { useEffect, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { TEMPLE_DETAILS, TOUR_STOPS, type TempleDetail } from './templeTourData';
import { TEMPLE_TOUR_PROGRESS_KEY } from '../../data/archaeology/museumHome';
import { TempleStructure } from './TempleStructure';
import '../../styles/seamless/museum-3d.css';
import '../../styles/seamless/temple-tour.css';

function TempleDetailView({ detail, onClose }: { detail: TempleDetail; onClose: () => void }) {
  return (
    <div className="museum-3d-layer" role="dialog" aria-label={'细看：' + detail.name}>
      <figure>
        <div className="temple-image-stage">
          <img className="temple-detail-img" src={detail.image} alt={detail.imageAlt} draggable={false} />
          <span className="temple-image-kind">复原效果图</span>
        </div>
        <button type="button" className="temple-tour-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={14} />
          <span>返回这一站</span>
        </button>
        <figcaption className="temple-tour-panel">
          <div className="temple-tour-head">
            <strong>细看 · {detail.name}</strong>
            <span className="temple-tour-grade">{detail.grade}</span>
          </div>
          <span className="temple-detail-block-label">经文怎么说</span>
          <blockquote className="temple-detail-scripture">{detail.scripture}</blockquote>
          <span className="temple-detail-block-label">学者怎么看</span>
          <span>{detail.note}</span>
          <span className="temple-tour-ref">
            出处：{detail.ref} · 本图为复原效果图，非实物照片，不作考据证据；形制与尺寸以经文及上述说明为准
          </span>
        </figcaption>
      </figure>
    </div>
  );
}

type LabelMode = 'main' | 'all' | 'off';
const LABEL_MODE_KEY = 'kd-temple-labels';
const LABEL_MODE_TEXT: Record<LabelMode, string> = { main: '主要', all: '全部', off: '隐藏' };
const LABEL_MODE_NEXT: Record<LabelMode, LabelMode> = { main: 'all', all: 'off', off: 'main' };
function readLabelMode(): LabelMode {
  try {
    const v = window.localStorage.getItem(LABEL_MODE_KEY);
    return v === 'all' || v === 'off' ? v : 'main';
  } catch {
    return 'main';
  }
}

export function TempleImageTour({ onClose }: { onClose: () => void }) {
  const [stopIdx, setStopIdx] = useState(0);
  const [labelMode, setLabelMode] = useState<LabelMode>(readLabelMode);
  const cycleLabelMode = () => {
    const next = LABEL_MODE_NEXT[labelMode];
    setLabelMode(next);
    try {
      window.localStorage.setItem(LABEL_MODE_KEY, next);
    } catch {
      /* 存不下就只记本次 */
    }
  };
  const [variantIdx, setVariantIdx] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [structureOpen, setStructureOpen] = useState(false);
  const stop = TOUR_STOPS[stopIdx];
  // 导览进度落本地，供博物馆首屏「继续参观」精确到站（D-599）
  useEffect(() => {
    try {
      localStorage.setItem(TEMPLE_TOUR_PROGRESS_KEY, JSON.stringify({ stop: stopIdx, total: TOUR_STOPS.length, ts: Date.now() }));
    } catch {
      /* 存不下就不存，导览照常 */
    }
  }, [stopIdx]);
  const detail = detailId ? TEMPLE_DETAILS[detailId] : null;
  const goTo = (idx: number) => {
    setStopIdx(idx);
    setVariantIdx(0);
  };
  const shownVariant = stop.variants ? stop.variants[Math.min(variantIdx, stop.variants.length - 1)] : undefined;
  const shownImage = shownVariant ? shownVariant.image : stop.image;
  const shownAlt = shownVariant ? shownVariant.imageAlt : stop.imageAlt;
  return (
    <div className="museum-3d-layer" role="dialog" aria-label="所罗门圣殿复原效果图导览">
      <figure>
        <div className={'temple-image-stage' + (stop.hotspots ? ' has-hotspots' : '')}>
          <img
            key={shownImage}
            className={'temple-image-kenburns' + (stop.hotspots ? ' is-static' : '')}
            src={shownImage}
            alt={shownAlt}
            draggable={false}
          />
          {stop.hotspots && (
            <button type="button" className="temple-labels-toggle" onClick={cycleLabelMode} aria-label={'名称标示档位，当前：' + LABEL_MODE_TEXT[labelMode]}>
              标示：{LABEL_MODE_TEXT[labelMode]}
            </button>
          )}
          {stop.hotspots
            ?.filter((h) => labelMode === 'all' || (labelMode === 'main' && h.main))
            .map((h) => (
              <button
                key={h.id}
                type="button"
                className="temple-hotspot"
                style={{ left: h.x + '%', top: h.y + '%' }}
                aria-label={'全景热点：' + h.label}
                onClick={() => {
                  if (h.target.type === 'detail') setDetailId(h.target.id);
                  else goTo(h.target.stop);
                }}
              >
                <span className="temple-hotspot-dot" />
                <span className={'temple-hotspot-chip is-' + h.labelSide}>{h.shortLabel}</span>
              </button>
            ))}
          <span className="temple-image-kind">复原效果图</span>
        </div>
        <button type="button" className="temple-tour-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={14} />
          <span>返回</span>
        </button>
        <figcaption className="temple-tour-panel">
          <div className="temple-tour-head">
            <strong>
              {stop.numberLabel ?? '第 ' + stopIdx + ' 站'} · {stop.name}
            </strong>
            <span className="temple-tour-grade">{stop.grade}</span>
          </div>
          {stop.dayLine && (
            <div className="temple-day-line">
              <span className="temple-day-time">{stop.timeLabel}</span>
              <span>{stop.dayLine}</span>
            </div>
          )}
          <span>{stop.caption}</span>
          <span className="temple-tour-ref">
            {stop.ref} · 尺寸按经文肘制（1 肘约 0.457 米，此换算为多数学者如此重建）· 本站画面为复原效果图，非实物照片；可旋转查看的版本见「3D 示意模型」
          </span>
          {stop.detailIds.length > 0 && (
            <div className="temple-detail-list">
              <span className="temple-detail-list-label">细看这一站：</span>
              {stop.detailIds.map((id) => (
                <button key={id} type="button" className="temple-detail-chip" onClick={() => setDetailId(id)}>
                  {TEMPLE_DETAILS[id].name}
                </button>
              ))}
            </div>
          )}
          {stop.variants && (
            <div className="temple-variant-row">
              <span className="temple-detail-list-label">时刻：</span>
              {stop.variants.map((v, i) => (
                <button
                  key={v.label}
                  type="button"
                  className={'temple-detail-chip' + (i === variantIdx ? ' is-active' : '')}
                  onClick={() => setVariantIdx(i)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
          <div className="temple-tour-actions">
            <button type="button" disabled={stopIdx === 0} onClick={() => goTo(stopIdx - 1)}>
              上一站
            </button>
            <button type="button" onClick={() => setStructureOpen(true)}>
              看结构
            </button>
            <button
              type="button"
              className="is-primary"
              disabled={stopIdx === TOUR_STOPS.length - 1}
              onClick={() => goTo(stopIdx + 1)}
            >
              下一站
            </button>
          </div>
        </figcaption>
      </figure>
      {detail && <TempleDetailView detail={detail} onClose={() => setDetailId(null)} />}
      {structureOpen && (
        <TempleStructure
          onClose={() => setStructureOpen(false)}
          onJumpToStop={(idx) => {
            goTo(idx);
            setStructureOpen(false);
          }}
        />
      )}
    </div>
  );
}
