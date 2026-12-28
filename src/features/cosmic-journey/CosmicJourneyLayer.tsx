/**
 * 宇宙之旅界面层（事项 216，按需下载）：经文、仪表读数、控制键、结尾两枚按钮，外加配乐的开关。
 * 屏幕上同时最多三层信息：画面、一节经文、几行小字。
 * 第三轮起飞行是常态：人一动手飞行就让位，停手约 1 秒后自己接着飞（逻辑在 journeyDirector.ts）。
 * 没开始过旅程（嵌入模式等）时是纯手动：按当前层级配最近一站的经文与小字。
 */

import '../../styles/shell/cosmic-journey.css';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { CosmicJourneyScore, checkScore, type ScoreCheckResult } from '../../audio/cosmicJourneyScore';
import { setSoundscapeEnabled, soundscapeEnabled } from '../../audio/soundscapeState';
import { CosmosKindTag } from '../../components/CosmosKindTag';
import { SfIcon } from '../../components/SfIcons';
import { cosmosKindAtLevel, type CosmosKindInfo } from '../../data/cosmosKinds';
import { DISTANCE_END_LEVEL, LAUNCH_SPEED_KM_S, aheadAt, distanceKmAt, formatDistance, formatLightTime, formatSpeed } from '../../data/cosmicJourney/distance';
import { JOURNEY_END_LEVEL, JOURNEY_SHOTS, JOURNEY_TIMELINE, JOURNEY_TOTAL_SEC, VERSE_FADE_SEC, VERSE_LINE_STAGGER_SEC, nearestShotIndex, sampleJourney, verseAt, type JourneyShot } from '../../data/cosmicJourney/script';
import { JOURNEY_STRINGS } from '../../data/cosmicJourney/strings';
import { layoutVerse } from '../../data/cosmicJourney/verseLayout';
import { JOURNEY_VERSES } from '../../data/cosmicJourney/verses';
import { appLocale, pickLocaleText } from '../../i18n';
import { cosmicDetailsOpen, cosmicLabelFloorY, disarmJourney, isJourneyArmed, journeyFlyRequest, journeyRailHeld, journeyStartRequest, journeyStatus, requestJourneyReturnToScene, setFlyLayerLive, takeJourneyFly, takeJourneyRequest, type JourneyFlyOptions } from '../../state/cosmicJourney';
import { RAIL_FLY_FROM_START, takeRailSpaceFly } from '../../state/scaleRailHandoff';
import { triggerHaptic } from '../../utils/nativeBridge';
import { JourneyDirector, type JourneyWorld } from './journeyDirector';
import type { JourneyPhotoCardProps } from './JourneyPhotoCard';
import { journeyPhotoOpen } from './photoCardState';

export interface CosmicJourneyLayerProps {
  getWorld: () => JourneyWorld | null;
  cosmicLevel: number;
}

/** 「飞到这里」与天文馆新按钮的飞行时长范围（秒，按距离伸缩；上限留 1 秒余量，渲染偶尔卡一下实测会多出 0.3 秒，对外承诺 12 到 18 秒）；点档位等短程用导演里的 FLY_TAP_* */
const FLY_HERE_MIN_SEC = 12;
const FLY_HERE_MAX_SEC = 17;
/** 没人要求也没点开始、直接进了太空（其他入口）：停这么久还没动就自动起飞，保证 3 秒内画面动起来 */
const AUTO_START_AFTER_MS = 1200;
/** 进太空时幕还盖着：等它拉开再起飞，最多等这么久 */
const FLY_VEIL_WAIT_MS = 4000;

interface FlyJob extends JourneyFlyOptions {
  level: number;
  /** 先从地球起步（进太空的入口都落在地球），再飞向 level；level 不超过起点就只是照常从头飞 */
  fromStart?: boolean;
}

function urlParam(key: string): string | null {
  try {
    return new URLSearchParams(window.location.search).get(key);
  } catch {
    return null;
  }
}

const T = JOURNEY_STRINGS;
const tx = (k: keyof typeof T) => pickLocaleText(T[k].en, T[k].zh);

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** 飞行连续性：相邻两帧之间镜头转了多少度、层级速度变了多少（自动检查量最大的那一下） */
interface FlightLog {
  frames: number;
  /** 单帧最大转角（度）与当时的角速度（度每秒） */
  maxTurnDeg: number;
  maxTurnRate: number;
  /** 单帧层级最大变化 */
  maxLevelStep: number;
  /** 层级速度（每秒）相邻两帧的最大变化 */
  maxSpeedStep: number;
}

declare global {
  interface Window {
    __cosmicJourney?: () => {
      status: string;
      phase: string;
      t: number;
      total: number;
      arrivals: number[];
      level: number;
      speed: number;
      shot: string;
      verse: string | null;
      fps: { avg: number; low: number; frames: number };
      flight: FlightLog;
      sound: { on: boolean; running: boolean };
      seek: (t: number) => void;
      resetFlightLog: () => void;
      /** 飞行：当前时间速率（1 = 原速）、星线强度、是否正在飞向目标 */
      warp: { rate: number; amount: number; active: boolean };
      /** 测试用：和点档位同一个入口，飞到某一级 */
      flyTo: (level: number) => void;
    };
    /** 配乐数值检查：离线渲染整段，只回数字，不保存音频 */
    __cosmicScoreCheck?: () => Promise<ScoreCheckResult>;
  }
}

/** 尺度说明卡：太阳系/银河系全景时讲清运作关系与比例标注（距离压缩、加速示意都明示） */
function ScaleGuide({ level }: { level: number }) {
  const kind = level >= 1.78 && level <= 2.05 ? 'earthMoon' : level >= 2.38 && level <= 2.58 ? 'solar' : level >= 3.28 && level <= 3.68 ? 'galaxy' : null;
  if (!kind) return null;
  return (
    <aside className="cosmic-scale-guide" aria-label={tx(kind === 'earthMoon' ? 'earthMoonGuideTitle' : kind === 'solar' ? 'solarGuideTitle' : 'galaxyGuideTitle')}>
      <strong>{tx(kind === 'earthMoon' ? 'earthMoonGuideTitle' : kind === 'solar' ? 'solarGuideTitle' : 'galaxyGuideTitle')}</strong>
      <p>{tx(kind === 'earthMoon' ? 'earthMoonGuideBody' : kind === 'solar' ? 'solarGuideBody' : 'galaxyGuideBody')}</p>
    </aside>
  );
}

/** 一节经文加一行小字：自动飞行与手动模式共用这一个 */
/** 画面宽度（经文按它排行）：窗口变了就重排 */
function useStageWidth(): number {
  const read = () => document.querySelector('.world-canvas-host')?.clientWidth || window.innerWidth;
  const [w, setW] = useState(read);
  useEffect(() => {
    const on = () => setW(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** 路线实拍卡（T6）：飞近蛇夫座 ρ 云到仙女座这一带才下载卡片的包，首屏和别处的飞行都不加请求 */
const PHOTO_PRELOAD_FROM = 2.9;
const PHOTO_PRELOAD_TO = 4.4;
function usePhotoCard(level: number): ComponentType<JourneyPhotoCardProps> | null {
  const [Card, setCard] = useState<ComponentType<JourneyPhotoCardProps> | null>(null);
  const want = level >= PHOTO_PRELOAD_FROM && level <= PHOTO_PRELOAD_TO;
  useEffect(() => {
    if (!want || Card) return;
    void import('./JourneyPhotoCard').then(
      (m) => setCard(() => m.JourneyPhotoCard),
      () => undefined,
    );
  }, [want, Card]);
  return Card;
}

function JourneyVerse({ shot, zh, leaving, withCaption, kind }: { shot: JourneyShot; zh: boolean; leaving: boolean; withCaption: boolean; kind?: CosmosKindInfo | null }) {
  const verse = JOURNEY_VERSES[shot.verseId];
  const stageWidth = useStageWidth();
  // 以屏幕正中为轴、尽量不断行：按小句连成行，只在标点后换行（verseLayout.ts）
  const lines = layoutVerse(zh ? verse.linesZh : verse.linesEn, zh ? 'zh' : 'en', stageWidth);
  // 经文在场时告诉拉杆：手机上把最底一档的名字收起，免得和居中的经文相压
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.cosmicVerse = '1';
    return () => {
      delete root.dataset.cosmicVerse;
    };
  }, []);
  const caption = withCaption ? (zh ? shot.captionZh : shot.captionEn) : '';
  return (
    <figure key={verse.id} className={`cosmic-journey-verse${leaving ? ' is-leaving' : ''}`}>
      <blockquote>
        {lines.map((line, i) => (
          <span key={i} className="cosmic-journey-line" style={{ animationDelay: `${(i * VERSE_LINE_STAGGER_SEC).toFixed(2)}s` }}>
            {line}
          </span>
        ))}
      </blockquote>
      <figcaption style={{ animationDelay: `${(lines.length * VERSE_LINE_STAGGER_SEC + 0.2).toFixed(2)}s` }}>
        <cite>{zh ? verse.refZh : verse.refEn}</cite>
        {caption && <span className="cosmic-journey-scale">{caption}</span>}
        {withCaption && kind && <CosmosKindTag kind={kind.kind} note={kind.note} />}
      </figcaption>
    </figure>
  );
}

interface Telemetry {
  distance: string;
  light: string;
  speed: string;
  ahead: string;
  kind: CosmosKindInfo | null;
}

/** 仪表读数：距地球多远、光走到这里要多久、现在多快、前方是什么还有多远 */
function JourneyTelemetry({ tele }: { tele: Telemetry }) {
  return (
    <div className="cosmic-journey-tele" data-testid="journey-tele">
      <p className="cosmic-journey-tele-main">
        {tele.kind && <CosmosKindTag kind={tele.kind.kind} note={tele.kind.note} />}
        {tele.distance && (
          <span>
            {tx('fromEarth')} {tele.distance}
          </span>
        )}
        {tele.light && (
          <span>
            {tx('lightTime')} {tele.light}
          </span>
        )}
        {tele.speed && (
          <span className="cosmic-journey-tele-speed">
            {tx('speed')} {tele.speed}
          </span>
        )}
      </p>
      {tele.ahead && <p className="cosmic-journey-tele-ahead">{tele.ahead}</p>}
    </div>
  );
}

export function CosmicJourneyLayer({ getWorld, cosmicLevel }: CosmicJourneyLayerProps) {
  const status = journeyStatus.value;
  const detailsOpen = cosmicDetailsOpen.value;
  const reduced = useMemo(prefersReducedMotion, []);
  const directorRef = useRef<JourneyDirector | null>(null);
  if (!directorRef.current) directorRef.current = new JourneyDirector(getWorld, reduced);
  const director = directorRef.current;
  const scoreRef = useRef<CosmicJourneyScore | null>(null);
  if (!scoreRef.current) scoreRef.current = new CosmicJourneyScore();
  const score = scoreRef.current;
  const [timeSec, setTimeSec] = useState(0);
  const [phase, setPhase] = useState(director.phase);
  const [tele, setTele] = useState<Telemetry | null>(null);
  const PhotoCard = usePhotoCard(cosmicLevel);
  const [curtain, setCurtain] = useState(0);
  // 飞行星线（按需包）与「正在飞向目标」：飞的时候经文与实拍小卡先让开，到了再出
  const [Warp, setWarp] = useState<ComponentType<{ getAmount: () => number }> | null>(null);
  const [warpOn, setWarpOn] = useState(false);
  const flyJob = useRef<FlyJob | null>(null);
  /** 正在慢速返回：'earth' 停在地球，'scene' 继续交回圣地现场 */
  const returnMode = useRef<'earth' | 'scene' | null>(null);
  const [controlsAwake, setControlsAwake] = useState(true);
  const wakeTimer = useRef<number>(0);
  const fadeJob = useRef<number>(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const flightLog = useRef<FlightLog>({ frames: 0, maxTurnDeg: 0, maxTurnRate: 0, maxLevelStep: 0, maxSpeedStep: 0 });

  // 声音：与全站的环境声开关是同一个（关过站点声音就不出声）；减少动态效果时默认关，点喇叭才开
  const [soundChoice, setSoundChoice] = useState<boolean | null>(null);
  const soundOn = soundChoice ?? (soundscapeEnabled.value && !reduced);

  const wakeControls = () => {
    setControlsAwake(true);
    window.clearTimeout(wakeTimer.current);
    wakeTimer.current = window.setTimeout(() => setControlsAwake(false), 3200);
  };

  /** 整屏淡到深空色，中途做一件事，再淡回来（重看、回到地球用，不硬切） */
  const throughCurtain = (midway: () => void) => {
    window.clearInterval(fadeJob.current);
    const t0 = performance.now();
    let did = false;
    fadeJob.current = window.setInterval(() => {
      const k = (performance.now() - t0) / 1300;
      if (k >= 0.5 && !did) {
        did = true;
        midway();
      }
      setCurtain(k >= 1 ? 0 : 1 - Math.abs(k - 0.5) * 2);
      if (k >= 1) window.clearInterval(fadeJob.current);
    }, 32);
  };

  const start = (fromStart: boolean) => {
    disarmJourney();
    const go = () => {
      director.begin(fromStart);
      setTimeSec(director.timeSec);
      journeyStatus.value = 'playing';
      wakeControls();
    };
    const pose = getWorld()?.getJourneyPose();
    // 离地球很远时从头开始：先落幕再回地球，不让画面瞬间跳变
    if (pose && (fromStart || pose.level >= 6.9) && pose.level > 2.2) throughCurtain(go);
    else go();
  };

  // 0. 飞行入口（T9）：点档位、「资料」选星体、「飞到这里」、天文馆新按钮都排进同一个队列，主循环里取走
  useEffect(() => {
    setFlyLayerLive(true);
    const entry = takeRailSpaceFly();
    if (entry !== null) flyJob.current = { level: entry, fromStart: true, minSec: FLY_HERE_MIN_SEC, maxSec: FLY_HERE_MAX_SEC };
    if (!reduced && urlParam('warp') !== '0') void import('./WarpStreaks').then((m) => setWarp(() => m.default), () => undefined);
    // 其他入口直接进了太空、谁也没要求开始：稍等画面就位就自动起飞（?journey=manual 或 window.__journeyManual 可保持纯手动，测试用）
    const id = window.setTimeout(() => {
      if (journeyStatus.value !== 'idle' || flyJob.current || isJourneyArmed() || journeyRailHeld.value) return;
      if (urlParam('embed') === '1' || urlParam('journey') === 'manual' || (window as unknown as { __journeyManual?: boolean }).__journeyManual) return;
      start(false);
    }, AUTO_START_AFTER_MS);
    return () => {
      window.clearTimeout(id);
      setFlyLayerLive(false);
    };
  }, []);
  useEffect(() => {
    const r = takeJourneyFly();
    if (r) flyJob.current = r;
  }, [journeyFlyRequest.value]);
  const runFly = (job: FlyJob) => {
    const world = getWorld();
    if (!world) return;
    disarmJourney();
    if (urlParam('embed') === '1') {
      world.setCosmicLevel(job.level, false);
      return;
    }
    if (job.fromStart) director.begin(true);
    journeyStatus.value = 'playing';
    if (job.level > RAIL_FLY_FROM_START + 0.01) director.flyTo(job.level, job);
    setTimeSec(director.timeSec);
    wakeControls();
  };

  // 1. 有人要求开始（从地面拖进太空后松手、点左上角「宇宙尺度巡礼」）；界面层下载完之前的请求在挂载时取走
  useEffect(() => {
    const req = takeJourneyRequest();
    if (!req) return;
    if (journeyStatus.value === 'idle' || req.fromStart) start(req.fromStart);
  }, [journeyStartRequest.value]);

  // 1.1 人在手里拿着（纯手动、暂停、正拖着）时：镜头停稳后按层级配最近一站的经文（拖动途中不跟着跳）
  const [stillIndex, setStillIndex] = useState(() => nearestShotIndex(cosmicLevel));
  const inHand = status === 'idle' || status === 'paused' || (status === 'playing' && phase === 'manual');
  useEffect(() => {
    if (!inHand) return;
    const id = window.setTimeout(() => setStillIndex(nearestShotIndex(cosmicLevel)), 380);
    return () => window.clearTimeout(id);
  }, [cosmicLevel, inHand]);

  // 1.2 纯手动模式跟着镜头脚本摆方位：拖拉杆 = 在同一条长镜头上前后拖；手在画面上拖过就放开（自由看）
  const [freeLook, setFreeLook] = useState(false);
  const following = status === 'idle' && !freeLook && !isJourneyArmed();
  useEffect(() => {
    if (following) director.followLevel(cosmicLevel);
  }, [following, cosmicLevel]);
  useEffect(() => {
    if (status !== 'idle') {
      setFreeLook(false);
      return;
    }
    const grab = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (el && el.tagName === 'CANVAS') setFreeLook(true);
    };
    window.addEventListener('pointerdown', grab, { passive: true, capture: true });
    return () => window.removeEventListener('pointerdown', grab, true);
  }, [status]);
  useEffect(() => {
    if (journeyRailHeld.value) setFreeLook(false);
  }, [journeyRailHeld.value]);

  // 2. 进太空时手已经松开（松手发生在两套画面交接的那一瞬间）：稍等一下画面就位再开始
  useEffect(() => {
    if (!isJourneyArmed()) return;
    const id = window.setTimeout(() => {
      if (isJourneyArmed() && !journeyRailHeld.value && journeyStatus.value === 'idle') start(false);
    }, 900);
    return () => window.clearTimeout(id);
  }, []);

  // 3. 主循环（界面层在就一直转）：在飞或暂停时每帧交给导演；每秒几次刷新仪表、经文时刻、配乐
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const layerBornAt = last;
    let lastUi = 0;
    let prevCam: number[] | null = null;
    let prevLevel = -1;
    let prevSpeed = 0;
    let teleKm = 0;
    let teleAt = 0;
    let teleSpeed = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // 飞向目标时帧间隔上限收到 0.04 秒：渲染卡一下（实测 190 毫秒）也不会在下一帧里一口气多飞一大截
      const dt = Math.min(director.warping ? 0.04 : 0.1, (now - last) / 1000);
      last = now;
      const st = journeyStatus.value;
      const world = getWorld();
      if (!world) return;
      // 「沉入深空」的幕还没拉开就先不起飞（起飞是给人看的），最多等 4 秒
      if (flyJob.current && (!document.querySelector('[data-deep-space-veil]') || now - layerBornAt > FLY_VEIL_WAIT_MS)) {
        const job = flyJob.current;
        flyJob.current = null;
        runFly(job);
      }
      let done = false;
      if (st === 'playing' || st === 'paused') {
        const r = director.step(dt, { railHeld: journeyRailHeld.value, reading: cosmicDetailsOpen.value || journeyPhotoOpen.value, paused: st === 'paused' || document.hidden });
        if (reduced) setCurtain(r.curtain);
        done = st === 'playing' && r.done;
        // 慢速返回到站：停在地球，或交回圣地现场（地图原状态）
        if (returnMode.current && !director.warping && director.timeSec <= 0.5) {
          const mode = returnMode.current;
          returnMode.current = null;
          if (mode === 'scene') {
            journeyStatus.value = 'idle';
            requestJourneyReturnToScene();
          } else {
            journeyStatus.value = 'paused';
          }
        }
      }
      const pose = world.getJourneyPose();
      // 飞行镜头要知道脚本此刻的方位（太阳系里的飞行一直到「无限」，即 1.85 以后），才能算出人转头看了多少
      if (pose.level > 1.85) director.tellScriptLook(pose.level);
      // 到了终点又被往回拖：松手后从那里接着飞到「无限」
      if (st === 'ended' && pose.level < JOURNEY_END_LEVEL - 0.3 && !journeyRailHeld.value && !pose.pointerDown && !pose.levelBusy) {
        journeyStatus.value = 'playing';
      }
      // 飞行连续性：只在导演自己推着走的时候量
      const cam = world.getJourneyCamera?.();
      if (cam && st === 'playing' && director.speedFactor > 0 && dt > 0.001) {
        if (prevCam && prevLevel > 0) {
          const dot = Math.min(1, Math.abs(cam[3] * prevCam[3] + cam[4] * prevCam[4] + cam[5] * prevCam[5] + cam[6] * prevCam[6]));
          const turn = (2 * Math.acos(dot) * 180) / Math.PI;
          const log = flightLog.current;
          log.frames++;
          if (turn > log.maxTurnDeg) {
            log.maxTurnDeg = turn;
            log.maxTurnRate = turn / dt;
          }
          log.maxLevelStep = Math.max(log.maxLevelStep, Math.abs(pose.level - prevLevel));
          const sp = (pose.level - prevLevel) / dt;
          log.maxSpeedStep = Math.max(log.maxSpeedStep, Math.abs(sp - prevSpeed));
          prevSpeed = sp;
        }
        prevCam = cam;
        prevLevel = pose.level;
      } else {
        prevCam = null;
        prevLevel = -1;
      }
      if (now - lastUi > 125 || done) {
        const uiDt = Math.max(0.05, (now - lastUi) / 1000);
        lastUi = now;
        setTimeSec(director.timeSec);
        setPhase(director.phase);
        setWarpOn(director.warping);
        // 仪表：速度 = 距离读数每秒涨多少（对数域里稍作平滑，数字不闪）
        const km = distanceKmAt(pose.level);
        const moving = st === 'playing' && director.speedFactor > 0.02;
        const raw = teleAt > 0 && moving ? Math.abs(km - teleKm) / uiDt : 0;
        teleKm = km;
        teleAt = now;
        const target = moving ? Math.max(LAUNCH_SPEED_KM_S, raw) : 0;
        teleSpeed = target <= 0 ? 0 : teleSpeed <= 0 ? target : Math.exp(Math.log(teleSpeed) + (Math.log(target) - Math.log(teleSpeed)) * 0.45);
        const zhNow = appLocale.value === 'zh-CN';
        const ahead = aheadAt(pose.level);
        const beyond = pose.level >= DISTANCE_END_LEVEL - 0.02;
        setTele(
          st !== 'idle'
            ? {
                distance: beyond ? '' : formatDistance(km, zhNow),
                light: beyond ? '' : formatLightTime(km, zhNow),
                speed: beyond ? '' : formatSpeed(teleSpeed, zhNow),
                kind: cosmosKindAtLevel(pose.level),
                ahead:
                  ahead && !beyond
                    ? zhNow
                      ? `${T.ahead.zh} ${ahead.nameZh} · ${T.remain.zh} ${formatDistance(ahead.remainKm, true)}`
                      : `${T.ahead.en} ${ahead.nameEn} · ${formatDistance(ahead.remainKm, false)}`
                    : '',
              }
            : null,
        );
        // 天体名称不压经文：把经文块上沿告诉标签层
        const wrap = wrapRef.current;
        const host = document.querySelector('.world-canvas-host');
        const floor = wrap && wrap.offsetHeight > 8 ? Math.round((wrap.getBoundingClientRect().top - (host?.getBoundingClientRect().top ?? 0)) / 4) * 4 : Number.POSITIVE_INFINITY;
        if (cosmicLabelFloorY.value !== floor) cosmicLabelFloorY.value = floor;
        score.frame({
          level: pose.level,
          speed: st === 'playing' ? director.speedFactor : 0,
          verse: !!wrap?.querySelector('.cosmic-journey-verse:not(.is-leaving)'),
        });
      }
      if (done) journeyStatus.value = 'ended';
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // 4. 声音：任何一次点击 / 松手都在同步回调里唤醒音频（iPhone 必须这样）；切后台淡出
  useEffect(() => {
    const unlock = () => score.unlock();
    const hidden = () => score.setHidden(document.hidden);
    const opts = { passive: true, capture: true } as const;
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, opts);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.removeEventListener(ev, unlock, true);
      document.removeEventListener('visibilitychange', hidden);
      score.dispose();
    };
  }, []);
  useEffect(() => {
    score.setEnabled(soundOn);
  }, [soundOn]);

  // 5. 旅程画面开着时，原来的资料界面收起来；「资料」展开时还给原界面（飞行停住，收起后接着飞）
  const journeyUi = status !== 'idle' && !detailsOpen;
  useEffect(() => {
    const root = document.documentElement;
    if (journeyUi) root.dataset.cosmicJourney = status;
    else delete root.dataset.cosmicJourney;
    getWorld()?.setIdleSpinPaused(status !== 'idle' || following);
    return () => {
      delete root.dataset.cosmicJourney;
    };
  }, [status, journeyUi, following]);

  // 6. 离开太空（卸载）时收尾；给流程剧本和帧率测量留一个只读探针
  useEffect(() => {
    window.__cosmicJourney = () => {
      const v = verseAt(director.timeSec);
      const pose = getWorld()?.getJourneyPose();
      return {
        status: journeyStatus.value,
        phase: director.phase,
        t: Math.round(director.timeSec * 100) / 100,
        total: JOURNEY_TOTAL_SEC,
        arrivals: JOURNEY_TIMELINE.stops.map((x) => x.t),
        level: pose ? Math.round(pose.level * 10000) / 10000 : 0,
        speed: Math.round(director.speedFactor * 1000) / 1000,
        shot: sampleJourney(director.timeSec).shotId,
        verse: v ? JOURNEY_SHOTS[v.index].verseId : null,
        fps: director.fps(),
        flight: { ...flightLog.current },
        sound: { on: score.enabledNow, running: score.running },
        seek: (t: number) => {
          director.seek(t);
          setTimeSec(director.timeSec);
        },
        resetFlightLog: () => {
          flightLog.current = { frames: 0, maxTurnDeg: 0, maxTurnRate: 0, maxLevelStep: 0, maxSpeedStep: 0 };
        },
        warp: { rate: Math.round(director.warpRate * 100) / 100, amount: Math.round(director.warpAmount * 100) / 100, active: director.warping },
        flyTo: (level: number) => {
          flyJob.current = { level };
        },
      };
    };
    window.__cosmicScoreCheck = () =>
      checkScore(JOURNEY_TOTAL_SEC, (t) => ({ level: sampleJourney(t).level, speed: 1, verse: !!verseAt(t) }));
    return () => {
      delete window.__cosmicJourney;
      delete window.__cosmicScoreCheck;
      getWorld()?.setIdleSpinPaused(false);
      window.clearTimeout(wakeTimer.current);
      window.clearInterval(fadeJob.current);
      cosmicLabelFloorY.value = Number.POSITIVE_INFINITY;
      journeyStatus.value = 'idle';
    };
  }, []);

  const pause = () => {
    triggerHaptic('light');
    journeyStatus.value = 'paused';
    wakeControls();
  };
  const resume = () => {
    triggerHaptic('light');
    journeyStatus.value = 'playing';
    wakeControls();
  };
  const skip = () => {
    triggerHaptic('selection');
    director.skip();
    setTimeSec(director.timeSec);
    if (journeyStatus.value !== 'playing') journeyStatus.value = 'playing';
    wakeControls();
  };
  const replay = () => {
    triggerHaptic('light');
    start(true);
  };
  const toggleSound = () => {
    triggerHaptic('selection');
    const next = !soundOn;
    setSoundChoice(next);
    setSoundscapeEnabled(next);
    score.setEnabled(next);
    // 这一下就是用户手势：同步唤醒
    if (next) score.unlock();
    wakeControls();
  };
  const openDetails = () => {
    triggerHaptic('selection');
    cosmicDetailsOpen.value = true;
  };
  /** 慢速演示回来：沿尺度层级反向平稳缩放（银河、太阳系、地月、地球），不跳切、不晃 */
  const slowReturn = (mode: 'earth' | 'scene') => {
    triggerHaptic('light');
    wakeControls();
    const pose = getWorld()?.getJourneyPose();
    if (!pose || pose.level <= 1.75) {
      if (mode === 'scene') {
        journeyStatus.value = 'idle';
        requestJourneyReturnToScene();
      } else {
        journeyStatus.value = 'paused';
      }
      return;
    }
    returnMode.current = mode;
    journeyStatus.value = 'playing';
    director.flyTo(1.7, { minSec: 14, maxSec: 26 });
    setTimeSec(director.timeSec);
  };
  const backToEarth = () => slowReturn('earth');
  const returnToScene = () => slowReturn('scene');

  void appLocale.value;
  const zh = appLocale.value === 'zh-CN';

  if (status === 'idle' || detailsOpen) {
    // 纯手动模式：「资料」开着时由原资料界面出四角经文，这里不出；否则同一套排版出一节经文加一行小字
    const still = !detailsOpen;
    return (
      <div className={`cosmic-journey is-still${zh ? '' : ' is-en'}`}>
        {Warp && <Warp getAmount={() => director.warpAmount} />}
        <div className="cosmic-journey-curtain" style={{ opacity: curtain }} aria-hidden="true" />
        {still && <div className="cosmic-journey-shade" aria-hidden="true" />}
        {still && <ScaleGuide level={cosmicLevel} />}
        {still && (
          <button type="button" className="cosmic-journey-return" onClick={returnToScene}>
            <SfIcon name="globe" size={18} />
            <span>{tx('returnToScene')}</span>
          </button>
        )}
        {still && (
          <div className="cosmic-journey-verse-wrap" aria-live="polite" aria-atomic="true" ref={wrapRef}>
            <JourneyVerse key={JOURNEY_SHOTS[stillIndex].id} shot={JOURNEY_SHOTS[stillIndex]} zh={zh} leaving={false} withCaption kind={cosmosKindAtLevel(cosmicLevel)} />
            {PhotoCard && <PhotoCard level={cosmicLevel} />}
          </div>
        )}
      </div>
    );
  }

  const flying = status === 'playing' && phase !== 'manual';
  const active =
    status === 'ended'
      ? { index: JOURNEY_SHOTS.length - 1, sinceIn: 99, untilOut: Infinity }
      : flying
        ? warpOn
          ? null
          : verseAt(timeSec)
        : { index: stillIndex, sinceIn: 99, untilOut: Infinity };
  const shot = active ? JOURNEY_SHOTS[active.index] : null;
  const leaving = active ? active.untilOut < VERSE_FADE_SEC : false;
  const progress = Math.max(0, Math.min(1, timeSec / JOURNEY_TOTAL_SEC));

  return (
    <div
      className={`cosmic-journey is-${status}${controlsAwake || status !== 'playing' ? ' is-awake' : ''}${zh ? '' : ' is-en'}`}
      data-phase={status === 'playing' ? phase : status}
      role="region"
      aria-label={tx('region')}
      onPointerMove={wakeControls}
    >
      {Warp && <Warp getAmount={() => director.warpAmount} />}
      <div className="cosmic-journey-curtain" style={{ opacity: curtain }} aria-hidden="true" />
      <div className="cosmic-journey-shade" aria-hidden="true" />
      <ScaleGuide level={cosmicLevel} />
      <button type="button" className="cosmic-journey-return" onClick={returnToScene}>
        <SfIcon name="globe" size={18} />
        <span>{tx('returnToScene')}</span>
      </button>

      <div className="cosmic-journey-verse-wrap" ref={wrapRef}>
        <div aria-live="polite" aria-atomic="true">
          {shot && <JourneyVerse key={shot.id} shot={shot} zh={zh} leaving={leaving} withCaption={false} />}
        </div>
        {tele && <JourneyTelemetry tele={tele} />}
        {PhotoCard && !warpOn && <PhotoCard level={cosmicLevel} />}
      </div>

      {status === 'ended' ? (
        <div className="cosmic-journey-end" role="group" aria-label={tx('controls')}>
          <button type="button" className="cosmic-journey-pill" onClick={replay}>
            <SfIcon name="refresh" size={18} />
            <span>{tx('replayAgain')}</span>
          </button>
          <button type="button" className="cosmic-journey-pill" onClick={backToEarth}>
            <SfIcon name="globe" size={18} />
            <span>{tx('backToEarth')}</span>
          </button>
          <button type="button" className="cosmic-journey-pill" onClick={returnToScene}>
            <SfIcon name="globe" size={18} />
            <span>{tx('returnToScene')}</span>
          </button>
        </div>
      ) : (
        <div className="cosmic-journey-controls" role="group" aria-label={tx('controls')} onFocusCapture={wakeControls}>
          <div className="cosmic-journey-buttons">
            <button type="button" className="cosmic-journey-btn" aria-label={tx('replay')} title={tx('replay')} onClick={replay}>
              <SfIcon name="refresh" size={22} />
            </button>
            <button
              type="button"
              className="cosmic-journey-btn"
              data-testid="journey-sound"
              aria-pressed={soundOn}
              aria-label={soundOn ? tx('soundOff') : tx('soundOn')}
              title={soundOn ? tx('soundOff') : tx('soundOn')}
              onClick={toggleSound}
            >
              <SfIcon name={soundOn ? 'volume' : 'volume-off'} size={22} />
            </button>
            {status === 'playing' ? (
              <button type="button" className="cosmic-journey-btn is-main" aria-label={tx('pause')} title={tx('pause')} onClick={pause}>
                <SfIcon name="pause" size={28} />
              </button>
            ) : (
              <button type="button" className="cosmic-journey-btn is-main" aria-label={tx('resume')} title={tx('resume')} onClick={resume}>
                <SfIcon name="play" size={28} />
              </button>
            )}
            <button type="button" className="cosmic-journey-btn" aria-label={tx('skip')} title={tx('skip')} onClick={skip}>
              <SfIcon name="forward-end" size={22} />
            </button>
            <button type="button" className="cosmic-journey-btn" data-testid="journey-details" aria-label={tx('details')} title={tx('details')} onClick={openDetails}>
              <SfIcon name="text-lines" size={20} />
            </button>
          </div>
          <div className="cosmic-journey-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress.toFixed(4)})` }} />
          </div>
        </div>
      )}
    </div>
  );
}
