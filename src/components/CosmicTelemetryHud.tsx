/**
 * 地球至无限 · 实时动态宇宙遥测数字与生命脉搏引擎（CosmicTelemetryHud）
 *
 * 震撼美学核心 —— 不放静态科普卡片，而是让「数字本身成为震撼人心的时空望远镜」：
 * 1. **连续指数级实数瀑布**（随滚轮与巡礼平滑狂飙，零跳档断层）：
 *    - 实时视域跨度（自动无缝切换 km -> 亿 km -> 光年 -> 亿光年 -> 超越视界）
 *    - 实时装得下的「地球数量」动态连滚（1 颗地球 -> 1,304,218 颗 -> 8.4×10^10 颗 -> 3.9×10^22 颗 -> 不可测度）
 *    - 实时光速穿越时间（0.043 秒 -> 8 分 19 秒 -> 105,700 年 -> 138.0 亿年）
 * 2. **宇宙实时脉搏计时器（每秒 20 帧真实物理递增，停留时也永不止息）**：
 *    - 在地球：实时累计「光速已飞行公里数（+299,792 km/s）」与「地球公转已带你前行公里数（+29.78 km/s）」
 *    - 在太阳系：实时累计「太阳此刻已聚变转化氢气吨数（+600,000,000 吨/秒）」与「光脉冲飞出公里数」
 *    - 在银河系：实时累计「太阳系携地球绕银心疾驰公里数（+220 km/s）」与「脉冲星已向宇宙扫过脉冲次数（+716 次/秒）」
 *    - 在万千星云：实时累计「可观测宇宙此刻新诞生恒星数（+4,800 颗/秒）」与「边缘空间因宇宙膨胀远离公里数（+930,000 km/s）」
 *    - 在「无限」：所有疯狂增长的天文巨数归于极简深渊，只余一枚静静跳动的「你凝望无限之时 · 宇宙此刻仍在诞生新星」微光计数与诗篇 90:2。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { JOURNEY_STRINGS } from '../data/cosmicJourney/strings';
import { pickLocaleText } from '../i18n';
import {
  COSMIC_BODIES,
  EARTH_BODY_ORDER,
  SOLAR_BODY_LEVEL,
  SOLAR_BODY_ORDER,
  getDefaultCosmicBodyForLevel,
  type CosmicBodyId,
} from '../data/cosmicScriptures';
import {
  RAIL_TO_GROUND_U,
  SCALE_RULER_STOPS,
  cosmicLevelToRulerU,
  getCosmicBandLabel,
  rulerUToCamera,
  rulerUToCosmicLevel,
} from '../data/scaleRulerSpec';
import { requestRailHandoff, settleRailHandoff } from '../state/scaleRailHandoff';
import { cosmicDetailsOpen, disarmJourney, journeyReturnRequest, journeyStatus, noteRailGrab, noteRailRelease, takeJourneyReturnToScene } from '../state/cosmicJourney';
import { AltitudeScaleRuler, rulerStopLabel } from './AltitudeScaleRuler';
import { CosmosKindTag } from './CosmosKindTag';
import { SfIcon } from './SfIcons';
import { STARS_KIND, cosmosKindForBody } from '../data/cosmosKinds';

interface CosmicTelemetryHudProps {
  cosmicLevel: number;
  selectedBodyId: CosmicBodyId | null;
  scripturePanelOpen: boolean;
  onSelectBody: (id: CosmicBodyId) => void;
  onFlyToCosmicLevel: (level: number) => void;
  onScrubCosmicLevel?: (level: number) => void;
  onReturnToSeamless?: (target: { zoom: number; pitch: number; resumeFocus?: boolean }) => void;
  onReturnToCanaan: () => void;
  /** 「资料」里的「图片与数据来源」入口（T7）：由外层（features）决定怎么打开，组件不引 features */
  onOpenSources?: () => void;
}

const ANCHOR_POINTS = [
  { level: 1.5, exp: 7.105, pct: 0 }, // 12,742 km = 1.2742e7 m
  { level: 2.45, exp: 12.954, pct: 25 }, // 90 亿 km (60 AU) = 9.0e12 m
  { level: 3.45, exp: 21.0, pct: 50 }, // 105,700 光年 = 1.0e21 m
  { level: 4.85, exp: 26.944, pct: 75 }, // 930 亿光年 = 8.8e26 m
  { level: 7.2, exp: 28.5, pct: 100 }, // 超越视界 -> ∞
] as const;

const LIGHT_SPEED_MPS = 299_792_458;
const LIGHT_YEAR_M = 9.46073047e15;

function sampleScale(level: number): { exp: number; pct: number; meters: number } {
  if (level >= 6.95) {
    return { exp: 28.5, pct: 100, meters: Infinity };
  }
  if (level <= ANCHOR_POINTS[0].level) {
    const t = Math.max(0, (level - 1.24) / (1.5 - 1.24));
    const exp = 6.72 + t * (7.105 - 6.72);
    return { exp, pct: 1 + t * 2, meters: Math.pow(10, exp) };
  }
  for (let i = 0; i < ANCHOR_POINTS.length - 1; i++) {
    const a = ANCHOR_POINTS[i];
    const b = ANCHOR_POINTS[i + 1];
    if (level <= b.level) {
      const t = (level - a.level) / (b.level - a.level);
      const exp = a.exp + (b.exp - a.exp) * t;
      const pct = a.pct + (b.pct - a.pct) * t;
      return { exp, pct, meters: Math.pow(10, exp) };
    }
  }
  return { exp: 28.5, pct: 100, meters: Infinity };
}

function formatInt(n: number): string {
  return Math.floor(n).toLocaleString('en-US');
}

/**
 * 连续动态格式化的视域跨度（随着滚轮/巡礼每一毫秒丝滑连跳，从 km 一路狂飙到 亿光年）
 */
function formatContinuousSpan(meters: number): { main: string; unit: string } {
  if (!Number.isFinite(meters)) {
    return { main: '∞', unit: '超越可观测视界' };
  }
  const km = meters / 1000;
  if (km < 999_999) {
    return { main: formatInt(km), unit: 'km' };
  }
  if (km < 9.46e11) {
    const yiKm = km / 1e8;
    if (yiKm < 100) {
      return { main: yiKm.toFixed(2), unit: '亿 km' };
    }
    return { main: formatInt(yiKm), unit: '亿 km' };
  }
  const ly = meters / LIGHT_YEAR_M;
  if (ly < 100) {
    return { main: ly.toFixed(2), unit: '光年' };
  }
  if (ly < 9_999_999) {
    return { main: formatInt(ly), unit: '光年' };
  }
  const yiLy = ly / 1e8;
  if (yiLy < 100) {
    return { main: yiLy.toFixed(2), unit: '亿光年' };
  }
  return { main: formatInt(yiLy), unit: '亿光年' };
}

/**
 * 连续动态格式化的「光速横跨当前视野所需时间」
 */
function formatContinuousLightTime(meters: number): string {
  if (!Number.isFinite(meters)) return '光速永不可及';
  const sec = meters / LIGHT_SPEED_MPS;
  if (sec < 60) {
    return `${sec < 1 ? sec.toFixed(3) : sec.toFixed(2)} 秒`;
  }
  if (sec < 3600) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
  }
  const hours = sec / 3600;
  if (hours < 48) {
    return `${hours.toFixed(1)} 小时`;
  }
  const days = hours / 24;
  if (days < 365.25) {
    return `${days.toFixed(1)} 天`;
  }
  const years = days / 365.25;
  if (years < 100_000_000) {
    return `${formatInt(years)} 年`;
  }
  return `${(years / 1e8).toFixed(2)} 亿年`;
}

/**
 * 连续动态「包含的地球等效/恒星/星系实时数」：
 * 从 1 颗地球 -> 1,304,000 颗 -> 300 亿颗类地行星 -> 2,000,000,000,000 座星系连续暴涨！
 */
function formatCosmicPopulation(level: number, elapsedSec: number): {
  label: string;
  main: string;
  unit: string;
  sub: string;
} {
  if (level < 1.88) {
    const ratio = Math.max(1, Math.pow(10, (sampleScale(level).exp - 7.105) * 1.6));
    const orbitKm = elapsedSec * 29.78;
    return {
      label: '蔚蓝地球',
      main: ratio < 1.15 ? '1' : ratio.toFixed(2),
      unit: '颗地球',
      sub: `正以 29.8 km/s 绕日前行 · 已掠过 +${orbitKm.toFixed(0)} km`,
    };
  }

  if (level < 2.95) {
    const t = Math.max(0, Math.min(1, (level - 1.85) / (2.45 - 1.85)));
    const count = Math.pow(1_300_000, t);
    const total = Math.max(1, Math.floor(count));
    const fusionYiTons = (elapsedSec * 600_000_000) / 1e8;
    return {
      label: '单颗太阳体积可容纳',
      main: formatInt(total),
      unit: '颗地球',
      sub: `太阳此刻已聚变 +${fusionYiTons.toFixed(1)} 亿吨氢化作光芒`,
    };
  }

  if (level < 3.95) {
    const t = Math.max(0, Math.min(1, (level - 2.95) / (3.45 - 2.95)));
    const stars = Math.pow(10, 6.2 + t * (11.4771 - 6.2));
    const shownStars = t >= 0.94 ? 300_000_000_000 : Math.floor(stars);
    return {
      label: '单座银河系恒星',
      main: formatInt(shownStars),
      unit: '颗',
      sub: '太阳系每秒 220 km 疾驰，绕银心一周仍需 2.3 亿年',
    };
  }

  const t = Math.max(0, Math.min(1, (level - 3.92) / (4.85 - 3.92)));
  const galaxies = Math.pow(10, t * 12.30103);
  const liveBornStars = Math.floor(elapsedSec * 4800);
  const shownGalaxies = Math.min(2_000_000_000_000, Math.max(1, Math.floor(galaxies)));
  return {
    label: '可观测宇宙星系',
    main: formatInt(shownGalaxies),
    unit: '座',
    sub: `银河系只是其中平凡一粒 · 此刻已新诞 +${formatInt(liveBornStars)} 颗恒星`,
  };
}

const LOG_TICKS = [
  { id: 'earth', label: '地球', level: 1.5 },
  { id: 'solar', label: '太阳系', level: 2.45 },
  { id: 'galaxy', label: '银河系', level: 3.45 },
  { id: 'deep', label: '万千星云', level: 4.85 },
  { id: 'infinity', label: '无限', level: 7.5 },
] as const;

export function CosmicTelemetryHud({
  cosmicLevel,
  selectedBodyId,
  scripturePanelOpen,
  onSelectBody,
  onFlyToCosmicLevel,
  onScrubCosmicLevel,
  onReturnToSeamless,
  onReturnToCanaan,
  onOpenSources,
}: CosmicTelemetryHudProps) {
  const [scrubU, setScrubU] = useState<number | null>(null);
  // 太空段拉杆挂好：地图交过来的那次交接到此完成，放闸（D-538）
  useEffect(() => settleRailHandoff('space'), []);
  // 20Hz 实时宇宙脉搏时钟（只在进入太空层级时运行，离开太空立即销毁 0 功耗）
  const startRef = useRef<number>(performance.now());
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const inSpace = cosmicLevel >= 1.24;
  // 手动模式默认只留画面与一节经文；「资料」打开才出星体切换、四角经文、遥测数字（事项 216 第二轮）
  const detailsOpen = cosmicDetailsOpen.value;
  useEffect(() => {
    if (!inSpace || !detailsOpen) return;
    startRef.current = performance.now();
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((performance.now() - startRef.current) * 0.001);
    }, 50);
    return () => window.clearInterval(id);
  }, [inSpace, detailsOpen]);

  if (!inSpace) return null;

  const { pct, meters } = sampleScale(cosmicLevel);
  const isInfinity = cosmicLevel >= 6.45;
  const progressPct = Math.max(0, Math.min(100, pct));

  const infinityEnteredAtRef = useRef<number | null>(null);
  const [infinitySkipCount, setInfinitySkipCount] = useState<number>(0);
  const [onboardDismissed, setOnboardDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('seebible_space_hint_v2') === '1';
    } catch {
      return false;
    }
  });

  const dismissOnboard = () => {
    setOnboardDismissed(true);
    try {
      window.localStorage.setItem('seebible_space_hint_v2', '1');
    } catch {
      // 忽略无痕模式存储限制
    }
  };

  // 提示条看得见满 12 秒自己收走并记住（自动飞行时它被收起，不计时）
  const hintShowing = !detailsOpen && !onboardDismissed && journeyStatus.value === 'idle';
  useEffect(() => {
    if (!hintShowing) return;
    const id = window.setTimeout(dismissOnboard, 12000);
    return () => window.clearTimeout(id);
  }, [hintShowing]);

  useEffect(() => {
    if (isInfinity) {
      if (infinityEnteredAtRef.current === null) {
        infinityEnteredAtRef.current = performance.now();
        setInfinitySkipCount(0);
      }
    } else {
      infinityEnteredAtRef.current = null;
      setInfinitySkipCount(0);
    }
  }, [isInfinity]);

  const activeRulerU = scrubU ?? cosmicLevelToRulerU(cosmicLevel);
  const previewLevel = scrubU !== null ? rulerUToCosmicLevel(scrubU) : cosmicLevel;
  const bandLabel = getCosmicBandLabel(previewLevel);
  const bandName = rulerStopLabel(bandLabel);
  const nearGround = activeRulerU <= RAIL_TO_GROUND_U + 0.004;

  /** 交回无缝地图：同一时刻只发一次，地图那边的拉杆挂好才放闸（D-538） */
  const handToGround = (target: { zoom: number; pitch: number; resumeFocus?: boolean }) => {
    if (!onReturnToSeamless) return;
    // 拉回地面：这一趟不再自动起飞
    disarmJourney();
    requestRailHandoff('ground', () => onReturnToSeamless(target));
  };

  // 宇宙之旅「返回现场」：慢速倒放回地球后发来请求，这里交回圣地地图原状态
  useEffect(() => {
    if (journeyReturnRequest.value > 0 && takeJourneyReturnToScene()) {
      handToGround({ zoom: 8.0, pitch: 36 });
    }
  }, [journeyReturnRequest.value]);

  const handleRulerStop = (stopId: string) => {
    setScrubU(null);
    const stop = SCALE_RULER_STOPS.find((s) => s.id === stopId);
    if (!stop) return;
    if (stop.level !== undefined) {
      // 太阳系全景（2.43 到 2.92）高亮「太阳」，其余档仍是「地球」
      onSelectBody(getDefaultCosmicBodyForLevel(stop.level) === 'sun' ? 'sun' : 'earth');
      onFlyToCosmicLevel(stop.level);
      return;
    }
    if (stop.zoom === undefined || stop.pitch === undefined) return;
    handToGround({ zoom: stop.zoom, pitch: stop.pitch, resumeFocus: stop.id === 'focus' });
  };

  const scaleRulerNode =
    onScrubCosmicLevel || onReturnToSeamless ? (
      <AltitudeScaleRuler
        mode="cosmos"
        stops={SCALE_RULER_STOPS}
        dark
        persistDrag
        homeStopId="focus"
        homeAway
        valueU={activeRulerU}
        readoutTitle={nearGround ? '下拉回到三维地球' : bandName}
        readoutHint={bandLabel.hint}
        thumb={{
          icon: nearGround ? 'globe' : 'galaxy',
          title: bandName,
          sub: nearGround ? '回圣地地图' : '上下拖动',
          ariaLabel: `远近：${bandName}，${bandLabel.hint}；轻点回到经文现场`,
        }}
        onScrubU={(u) => {
          setScrubU(u);
          // 拉过交接线：交回无缝地图接着往下拉；镜头按手的位置直接落到对应远近
          if (u <= RAIL_TO_GROUND_U) {
            handToGround(rulerUToCamera(u));
            return;
          }
          onScrubCosmicLevel?.(rulerUToCosmicLevel(u));
        }}
        onScrubStart={noteRailGrab}
        onScrubEnd={() => {
          setScrubU(null);
          noteRailRelease();
        }}
        onSelectStop={handleRulerStop}
      />
    ) : null;

  // 资料没打开：只有拉杆，经文由宇宙之旅界面层出（与自动飞行同一套排版）；头一回进来给一行操作提示，可关
  if (!detailsOpen) {
    return (
      <>
        {scaleRulerNode}
        {!onboardDismissed && (
          <div className="cosmic-onboard-hint" role="status">
            <SfIcon name="hand-tap" size={14} />
            <span className="cosmic-onboard-text">
              {pickLocaleText(
                'Drag to look around · drag the rail to zoom · Details (top right) for more',
                '拖画面转动 · 拖拉杆看远近 · 右上「资料」看更多',
              )}
            </span>
            <button type="button" className="cosmic-onboard-close" aria-label={pickLocaleText('Dismiss hint', '关闭操作提示')} onClick={dismissOnboard}>
              <SfIcon name="xmark" size={12} />
            </button>
          </div>
        )}
      </>
    );
  }

  // 当彻底步入「无限」（cosmicLevel >= 6.45），经文随深空一段段静静浮现又收走，最终只余诗 90:2 定格无限
  if (isInfinity) {
    const reveal = Math.max(0, Math.min(1, (cosmicLevel - 6.45) / 0.75));
    const enteredAt = infinityEnteredAtRef.current ?? performance.now();
    const baseSec = Math.max(0, (performance.now() - enteredAt) * 0.001);
    const stageDuration = 4.2;
    const timelineSec = baseSec + infinitySkipCount * stageDuration;
    const infinityProfile = COSMIC_BODIES.infinity;
    const sequence = [
      infinityProfile.scriptures[1], // 王上 8:27
      infinityProfile.scriptures[2], // 伯 11:7–9
      infinityProfile.scriptures[3], // 罗 11:33
      infinityProfile.scriptures[0], // 诗 90:2（终幕永恒定格）
    ].filter(Boolean);
    const maxStageIdx = sequence.length - 1;
    const stageIdx = Math.min(maxStageIdx, Math.floor(timelineSec / stageDuration));
    const isFinalStage = stageIdx === maxStageIdx;
    const stageLocalSec = timelineSec - stageIdx * stageDuration;
    // 前三段：0~0.75s 渐现，0.75~3.45s 静立呼吸，3.45~4.2s 柔和收走；终幕：0~1.1s 渐现后永恒停留
    const stageOpacity = isFinalStage
      ? Math.min(1, stageLocalSec / 1.1)
      : stageLocalSec < 0.75
        ? stageLocalSec / 0.75
        : stageLocalSec > 3.45
          ? Math.max(0, (stageDuration - stageLocalSec) / 0.75)
          : 1;
    const stageTranslateY = isFinalStage
      ? (1 - Math.min(1, stageLocalSec / 1.1)) * 10
      : stageLocalSec < 0.75
        ? (1 - stageLocalSec / 0.75) * 10
        : stageLocalSec > 3.45
          ? -((stageLocalSec - 3.45) / 0.75) * 8
          : 0;
    const activeScripture = sequence[stageIdx];

    return (
      <>
        {scaleRulerNode}
        <div className="infinity-stage-overlay" style={{ opacity: reveal }}>
        <div
          className={`infinity-center-meditation${isFinalStage ? ' is-final' : ''}`}
          onClick={() => {
            if (!isFinalStage) {
              setInfinitySkipCount((c) => c + 1);
            }
          }}
        >
          {isFinalStage ? (
            <div
              className="infinity-final-stage"
              style={{
                opacity: stageOpacity,
                transform: `translate3d(0, ${stageTranslateY.toFixed(1)}px, 0)`,
              }}
            >
              <div className="infinity-symbol-ring">
                <SfIcon name="infinity" size={26} />
              </div>
              <h2 className="infinity-title">无 限</h2>
              <blockquote className="infinity-final-quote">
                “{activeScripture.text}”
              </blockquote>
              <cite className="infinity-final-ref">{activeScripture.ref} · {activeScripture.theme}</cite>
              <button
                type="button"
                className="infinity-return-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onReturnToCanaan();
                }}
              >
                <SfIcon name="map-pin" size={14} />
                <span>前往圣经地图全史</span>
              </button>
            </div>
          ) : (
            <div
              className="infinity-passage-stage"
              style={{
                opacity: stageOpacity,
                transform: `translate3d(0, ${stageTranslateY.toFixed(1)}px, 0)`,
              }}
            >
              <div className="infinity-kicker">超越 930 亿光年可观测视界</div>
              <blockquote className="infinity-passage-quote">
                {activeScripture.text}
              </blockquote>
              <cite className="infinity-passage-ref">
                {activeScripture.ref} · {activeScripture.theme}
              </cite>
              <div className="infinity-stage-dots" aria-hidden="true">
                {sequence.map((item, idx) => (
                  <span
                    key={item.ref}
                    className={`infinity-stage-dot${idx === stageIdx ? ' is-active' : ''}`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      </>
    );
  }

  const isEarthTier = cosmicLevel < 1.88;
  const isSolarTier = cosmicLevel >= 1.88 && cosmicLevel < 2.92;
  const selectorBodies: readonly CosmicBodyId[] = isEarthTier
    ? EARTH_BODY_ORDER
    : isSolarTier
      ? SOLAR_BODY_ORDER
      : [];
  const defaultBodyId = getDefaultCosmicBodyForLevel(cosmicLevel);
  const resolvedBodyId: CosmicBodyId =
    selectedBodyId &&
    (selectorBodies.length === 0 ? selectedBodyId === defaultBodyId : selectorBodies.includes(selectedBodyId))
      ? selectedBodyId
      : defaultBodyId;
  const bodyProfile = COSMIC_BODIES[resolvedBodyId];
  const bodyKind = cosmosKindForBody(resolvedBodyId, cosmicLevel);
  const starfieldVerses = bodyProfile.scriptures.slice(0, 4);
  const inlineStatsText = bodyProfile.stats
    .slice(0, 2)
    .map((st) => `${st.label} ${st.value}`)
    .join(' · ');

  const span = formatContinuousSpan(meters);
  const lightTimeText = formatContinuousLightTime(meters);
  const population = formatCosmicPopulation(cosmicLevel, elapsedSec);
  const lightDisplayLabel =
    meters / LIGHT_YEAR_M > 1.5e10 ? '可观测宇宙龄 138 亿年' : `光速需飞 ${lightTimeText}`;

  return (
    <>
      {scaleRulerNode}
      {/* 顶部极简透明单行星体切换条 + 一行精简星体注脚（零侧边栏黑框，完全不挡星空与八大行星视野！） */}
      <div className="starfield-top-stage">
        {selectorBodies.length > 0 && (
          <nav className="starfield-body-ribbon" role="tablist" aria-label="选择星体在星空中展读经文">
            {selectorBodies.map((bid) => {
              const item = COSMIC_BODIES[bid];
              const active = resolvedBodyId === bid;
              return (
                <button
                  key={bid}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`starfield-body-tab${active ? ' is-active' : ''}${bid === 'earth' ? ' is-earth' : ''}`}
                  onClick={() => {
                    onSelectBody(bid);
                    // 太阳系档：选了星体就把镜头带到能看见它的位置（表见 cosmicScriptures）
                    const lv = isSolarTier ? SOLAR_BODY_LEVEL[bid] : undefined;
                    if (lv !== undefined) onFlyToCosmicLevel(lv);
                  }}
                >
                  {item.shortName}
                </button>
              );
            })}
            <span className="starfield-ribbon-sep" aria-hidden="true" />
            {isEarthTier ? (
              <button
                type="button"
                className="starfield-orbit-action"
                onClick={() => {
                  onSelectBody('earth');
                  onFlyToCosmicLevel(2.45);
                }}
              >
                <SfIcon name="sun" size={12} />
                <span>沿轨道看太阳系</span>
              </button>
            ) : (
              <button
                type="button"
                className="starfield-orbit-action"
                onClick={() => {
                  onSelectBody('earth');
                  onFlyToCosmicLevel(1.5);
                }}
              >
                <SfIcon name="globe" size={12} />
                <span>沿轨道飞近地球</span>
              </button>
            )}
          </nav>
        )}

        <div className="starfield-body-caption" aria-live="polite">
          <strong>{bodyProfile.name}</strong>
          {bodyKind && <CosmosKindTag kind={bodyKind.kind} note={bodyKind.note} />}
          <span className="starfield-caption-stats">{inlineStatsText}</span>
        </div>
      </div>

      {/* 直接融入星空背景四隅的透明无框配套经文铭文层（pointer-events: none，零遮挡、可透过经文直接拖拽旋转宇宙！） */}
      {scripturePanelOpen && (
        <div
          key={resolvedBodyId}
          className="starfield-scripture-layer"
          aria-label={`${bodyProfile.shortName}配套经文星空铭文`}
        >
          {starfieldVerses.map((verse, idx) => (
            <article key={verse.ref} className={`starfield-verse is-slot-${idx}`}>
              <div className="starfield-verse-head">
                <span className="starfield-verse-star" aria-hidden="true" />
                <span className="starfield-verse-line" aria-hidden="true" />
                <strong className="starfield-verse-ref">{verse.ref}</strong>
                <span className="starfield-verse-theme">{verse.theme}</span>
              </div>
              <p className="starfield-verse-text">{verse.text}</p>
            </article>
          ))}
        </div>
      )}

      {/* 极简震撼底栏：褪去繁杂仪表盘与频谱图，仅以两个悬浮星空的震撼实时巨数与一根细金尺度线直击人心 */}
      <section className="cosmic-awe-bar" aria-label="实时宇宙尺度震撼标尺">
        <div className="cosmic-awe-numbers">
          <div className="awe-stat">
            <span className="awe-stat-label">视野跨度</span>
            <strong className="awe-stat-value is-tabular">
              {span.main} <small>{span.unit}</small>
            </strong>
            <span className="awe-stat-sub is-tabular">{lightDisplayLabel}</span>
          </div>

          <span className="awe-divider" aria-hidden="true" />

          <div className="awe-stat is-gold">
            <span className="awe-stat-label">{population.label}</span>
            <strong className="awe-stat-value is-tabular">
              {population.main} <small>{population.unit}</small>
            </strong>
            <span className="awe-stat-sub is-tabular">{population.sub}</span>
          </div>
        </div>

        <div className="cosmic-awe-foot">
          <div className="awe-progress-wrap" aria-hidden="true">
            <div className="telemetry-log-track">
              <div className="telemetry-log-fill" style={{ width: `${progressPct}%` }} />
              <div className="telemetry-log-cursor" style={{ left: `${progressPct}%` }} />
            </div>
            <div className="awe-ticks">
              {LOG_TICKS.map((tk) => (
                <span
                  key={tk.id}
                  className={`telemetry-tick${Math.abs(cosmicLevel - tk.level) < 0.65 ? ' is-near' : ''}`}
                >
                  {tk.label}
                </span>
              ))}
            </div>
          </div>
          {/* 宇宙之旅仪表上的速度是示意（D-572）：在资料里写明，不写进飞行画面 */}
          <p className="awe-note">
            {pickLocaleText(JOURNEY_STRINGS.speedNote.en, JOURNEY_STRINGS.speedNote.zh)}
            {document.documentElement.dataset.cosmosSky === '1' && (
              <>
                <br />
                {pickLocaleText(JOURNEY_STRINGS.skyNote.en, JOURNEY_STRINGS.skyNote.zh)} <CosmosKindTag kind={STARS_KIND.kind} />{' '}
                {pickLocaleText(JOURNEY_STRINGS.skyNoteTail.en, JOURNEY_STRINGS.skyNoteTail.zh)}
              </>
            )}
          </p>
          {onOpenSources && (
            <button type="button" className="awe-sources-link" onClick={onOpenSources}>
              {pickLocaleText('Image and data credits', '图片与数据来源')}
            </button>
          )}
        </div>
      </section>
    </>
  );
}
