/**
 * 左侧「时代」拉杆：和右侧远近拉杆是同一个组件（AltitudeScaleRuler），只是档位换成时代。
 * 十档上早下晚（太初在最上、未来在最下，D-533）。胶囊平时就停在本章所属时代那一档（D-535），
 * 往上拉更早、往下拉更晚，拖动时胶囊旁写出该档的圣经大事；轻点胶囊或拉回那一档即回本章。
 * 档位、叫法、圣经大事全部取自 eraRulerSpec，不另起名字。
 */

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ERA_TIMELINE_STOPS,
  getTimelineStopById,
  type EraTimelineStop,
  type TimelineStopId,
} from '../data/eraRulerSpec';
import type { RulerStopSpec } from '../data/scaleRulerSpec';
import { AltitudeScaleRuler } from './AltitudeScaleRuler';

/** 圣经书卷会落到的最后一档（使徒）在十档里的序号：它和更早的各档排在人物立牌上方 */
const LAST_BIBLICAL_INDEX = ERA_TIMELINE_STOPS.findIndex((s) => s.id === 'apostles');
/** 胶囊半高 + 与人物头顶的间距 */
const CAPSULE_CLEAR_PX = 32;
/** 还没量到人物栏时用的缺省：人物栏上沿高出轨道底端多少（手机竖屏实测约 206） */
let lastCastTopAboveTrackPx = 206;

export interface EraTimelineRulerProps {
  /** 当前时代：没在浏览时就是本章所在的时代 */
  activeStopId: TimelineStopId;
  /** 本章所在的时代：胶囊平时停在这一档 */
  homeStopId: TimelineStopId;
  isBrowsing: boolean;
  dark?: boolean;
  onEngagedChange?: (engaged: boolean) => void;
  onPreviewStop: (stop: EraTimelineStop) => void;
  onCommitStop: (stop: EraTimelineStop, fromTap: boolean) => void;
  /** 回到本章所在的时代与经文现场 */
  onReturnLive: () => void;
}

/**
 * 档位位置：圣经各时代（太初到使徒）匀排在 splitU 以上，正好都在人物立牌上方，
 * 胶囊停在哪一档都不挡人物；圣经之后的三档（传世、当下、未来）排在下面，只有拖动时才经过（那时人物栏已让位）。
 */
function buildStops(splitU: number, homeId: TimelineStopId): RulerStopSpec[] {
  const last = ERA_TIMELINE_STOPS.length - 1;
  const tail = last - LAST_BIBLICAL_INDEX;
  return ERA_TIMELINE_STOPS.map((s, i): RulerStopSpec => ({
    id: s.id,
    u:
      i <= LAST_BIBLICAL_INDEX
        ? 1 - ((1 - splitU) * i) / LAST_BIBLICAL_INDEX
        : (splitU * (last - i)) / tail,
    label: s.label,
    detail: s.id === homeId ? `${s.yearSpan} · 本章` : s.yearSpan,
    hint: `${s.yearSpan}，${s.bibleHeadline}`,
    accent: s.accent === 'today' ? 'earth' : s.accent === 'origin' || s.accent === 'future' ? 'cosmos' : undefined,
  }));
}

function nearestStop(stops: readonly RulerStopSpec[], u: number): RulerStopSpec {
  return stops.reduce((best, s) => (Math.abs(s.u - u) < Math.abs(best.u - u) ? s : best), stops[0]);
}

export function EraTimelineRuler({
  activeStopId,
  homeStopId,
  isBrowsing,
  dark = false,
  onEngagedChange,
  onPreviewStop,
  onCommitStop,
  onReturnLive,
}: EraTimelineRulerProps) {
  const [splitU, setSplitU] = useState(0.45);
  const [scrubU, setScrubU] = useState<number | null>(null);
  const scrubbingRef = useRef(false);
  const lastIdRef = useRef<string>(homeStopId);
  const stops = useMemo(() => buildStops(splitU, homeStopId), [splitU, homeStopId]);

  // 量人物立牌栏上沿在轨道上的高度，定出圣经各档的下边界；拖动途中不改，免得胶囊在手指下跳
  useEffect(() => {
    const track = document.querySelector<HTMLElement>('.era-ruler .scale-ruler-track');
    const shell = track?.closest<HTMLElement>('.seamless-atlas-shell') ?? document.body;
    if (!track) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      if (scrubbingRef.current) return;
      const rect = track.getBoundingClientRect();
      if (rect.height < 1) return;
      const panel = shell.querySelector<HTMLElement>('.stage-cast-panel');
      if (panel) lastCastTopAboveTrackPx = Math.max(0, rect.bottom - panel.getBoundingClientRect().top);
      const next = Math.max(0.3, Math.min(0.72, (lastCastTopAboveTrackPx + CAPSULE_CLEAR_PX) / rect.height));
      setSplitU((prev) => (Math.abs(prev - next) > 0.004 ? next : prev));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const sizes = new ResizeObserver(schedule);
    sizes.observe(track);
    const nodes = new MutationObserver(schedule);
    nodes.observe(shell, { childList: true });
    schedule();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      sizes.disconnect();
      nodes.disconnect();
    };
  }, []);

  const restId = isBrowsing ? activeStopId : homeStopId;
  const restU = stops.find((s) => s.id === restId)?.u ?? 0;
  const valueU = scrubU ?? restU;
  const shownId = (scrubU !== null ? nearestStop(stops, scrubU).id : restId) as TimelineStopId;
  const atHome = shownId === homeStopId;
  const era = getTimelineStopById(shownId);

  const goTo = (id: string, fromTap: boolean) => {
    if (id === homeStopId) {
      if (isBrowsing) onReturnLive();
      return;
    }
    onCommitStop(getTimelineStopById(id as TimelineStopId), fromTap);
  };

  return (
    <AltitudeScaleRuler
      mode="era"
      side="left"
      className="era-ruler"
      ariaLabel="人类文明与圣经时代标尺"
      railAriaLabel="上下滑动切换圣经与人类历史时代"
      stops={stops}
      snap
      valueU={valueU}
      dark={dark}
      readoutTitle={`${era.label}（${era.yearSpan}）`}
      readoutHint={era.bibleHeadline}
      thumb={{
        icon: 'calendar',
        title: era.label,
        sub: atHome ? '本章时代' : era.yearSpan,
        note: era.bibleHeadline,
        ariaLabel: atHome
          ? `时代：${era.label}（${era.yearSpan}），本章所在的时代；往上拉更早，往下拉更晚`
          : `时代：${era.label}（${era.yearSpan}），${era.bibleHeadline}；轻点回到本章时代`,
      }}
      homeStopId={homeStopId}
      homeAway={isBrowsing}
      onEngagedChange={onEngagedChange}
      onScrubStart={() => {
        scrubbingRef.current = true;
        lastIdRef.current = restId;
      }}
      onScrubU={(u) => {
        setScrubU(u);
        const id = nearestStop(stops, u).id;
        if (id === lastIdRef.current) return;
        lastIdRef.current = id;
        if (id === homeStopId) {
          if (isBrowsing) onReturnLive();
        } else {
          onPreviewStop(getTimelineStopById(id as TimelineStopId));
        }
      }}
      onScrubEnd={(u) => {
        scrubbingRef.current = false;
        setScrubU(null);
        goTo(nearestStop(stops, u).id, false);
      }}
      onSelectStop={(id) => goTo(id, true)}
    />
  );
}
