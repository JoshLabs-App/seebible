import type { ChapterAct, ChapterCartridge, GeoLandmark, StudyMicroCard } from '../../cartridges/types';
import { SfIcon } from '../../components/SfIcons';
import { triggerHaptic } from '../../utils/nativeBridge';

/**
 * 「本章演出」浮层：把一章圣经在真实 3D 地图上的观看变成一条完整的戏路。
 *
 * 解决的问题（实测所得，不是臆测）：
 * - 幕次按钮原本只在 journey tab 出现；read tab（真正读经文的地方）没有分镜导航，
 *   用户只能靠点经文节次被动等待，镜头还会被「地图跟随章节」的地名匹配抢走。
 * - 卡带的 studyCards（考据微卡）在整个 3D 项目里没有任何消费方，考据内容等于不存在。
 *
 * 本组件是纯展示 + 派发：
 * - 选幕 => 交由调用方 applyStageAct（镜头推进 + 演员走位）
 * - 选地标 => 交由调用方飞往该地标的真实经纬度
 * - 考据卡 => 只展开阅读，不改地图
 */

export interface ChapterStagePanelProps {
  cartridge: ChapterCartridge;
  activeActIndex: number;
  onSelectAct: (index: number) => void;
  onSelectLandmark: (landmarkId: string) => void;
  onClose: () => void;
  /** 紧凑模式：贴着底边，只留幕次条 */
  compact?: boolean;
}

const CATEGORY_LABEL: Record<StudyMicroCard['category'], string> = {
  geo: '地理',
  hebrew: '希伯来文',
  artifact: '器物',
  world: '世界',
};

export function ChapterStagePanel({
  cartridge,
  activeActIndex,
  onSelectAct,
  onSelectLandmark,
  onClose,
  compact = false,
}: ChapterStagePanelProps) {
  const acts = cartridge.acts ?? [];
  const act: ChapterAct | undefined = acts[activeActIndex] ?? acts[0];
  const landmarks: readonly GeoLandmark[] = cartridge.landmarks ?? [];
  const cards: readonly StudyMicroCard[] = cartridge.studyCards ?? [];

  // 当前幕所锚定的地标
  const focusLandmark = act?.landmarkId
    ? landmarks.find((l) => l.id === act.landmarkId)
    : undefined;

  return (
    <section className="chapter-stage-panel" aria-label="本章演出">
      <header className="csp-head">
        <div className="csp-title-group">
          <h2 className="csp-title">
            {cartridge.bookName} {cartridge.chapter} 章 · {cartridge.title}
          </h2>
          <span className="csp-sub">{cartridge.subtitle}</span>
        </div>
        <button
          type="button"
          className="csp-close"
          aria-label="关闭本章演出"
          onClick={onClose}
        >
          <SfIcon name="xmark" size={15} />
        </button>
      </header>

      {/* 幕次条：一章分镜，点了就推进镜头与走位 */}
      <nav className="csp-acts" aria-label="分镜">
        {acts.map((a, idx) => (
          <button
            key={a.id}
            type="button"
            className={`csp-act${idx === activeActIndex ? ' is-primary' : ''}`}
            onClick={() => {
              triggerHaptic('selection');
              onSelectAct(idx);
            }}
          >
            <span className="csp-act-no">{idx + 1}</span>
            <span className="csp-act-label">{a.shortLabel}</span>
          </button>
        ))}
      </nav>

      {act && (
        <div className="csp-act-detail">
          <h3 className="csp-act-title">{act.title}</h3>
          <p className="csp-act-tagline">{act.tagline}</p>
          <span className="csp-act-verses">{act.versesLabel}</span>
        </div>
      )}

      {!compact && (
        <>
          {/* 本章地标：真实经纬度，点击飞往地图实景 */}
          {landmarks.length > 0 && (
            <div className="csp-section">
              <h4 className="csp-section-title">本章地点</h4>
              <div className="csp-landmarks">
                {landmarks.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`csp-landmark${focusLandmark?.id === l.id ? ' is-focus' : ''}`}
                    onClick={() => {
                      triggerHaptic('selection');
                      onSelectLandmark(l.id);
                    }}
                  >
                    <span className="csp-lm-name">{l.name.split(' · ')[0]}</span>
                    <span className="csp-lm-meta">
                      {l.elevationMeters}m · {l.certainty === 'certain' ? '确凿' : l.certainty === 'mainstream' ? '主流' : '存疑'}
                    </span>
                    <span className="csp-lm-modern">{l.modernSite}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 考据微卡：卡带的地理 / 希伯来文 / 器物 / 世界考据 */}
          {cards.length > 0 && (
            <div className="csp-section">
              <h4 className="csp-section-title">考据</h4>
              <div className="csp-cards">
                {cards.map((c) => (
                  <details key={c.id} className="csp-card">
                    <summary>
                      <span className="csp-card-cat">{CATEGORY_LABEL[c.category] ?? c.categoryLabel}</span>
                      <span className="csp-card-title">{c.title}</span>
                      <span className="csp-card-verses">{c.verses}</span>
                    </summary>
                    {c.hebrewTerm && (
                      <div className="csp-card-heb" dir="rtl">
                        {c.hebrewTerm}
                      </div>
                    )}
                    {c.hebrewTranslit && (
                      <div className="csp-card-trans">
                        {c.hebrewTranslit}
                        {c.hebrewMeaning ? ` · ${c.hebrewMeaning}` : ''}
                      </div>
                    )}
                    <p className="csp-card-insight">{c.oneLineInsight}</p>
                    <p className="csp-card-detail">{c.detail}</p>
                    <p className="csp-card-cross">{c.crossRef}</p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
