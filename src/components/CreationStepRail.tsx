/**
 * 章节步序导览条与空间铭牌（创 1 受造九幕、创 2 伊甸八幕共用）
 *
 * 点击任一胶囊直达对应段落，当前激活项自动平滑滚动居中。
 */

import { useEffect, useRef } from 'preact/hooks';
import { CREATION_STEPS } from '../data/creationChapterSpec';
import { triggerHaptic } from '../utils/nativeBridge';
import { SfIcon, type SfIconName } from './SfIcons';

export interface VerseStepSpec {
  index: number;
  fromVerse: number;
  toVerse: number;
  shortLabel: string;
  scaleBadge: string;
  scaleIcon: SfIconName;
}

interface CreationStepRailProps {
  verse: number;
  cosmicDark: boolean;
  onSelectVerse: (verse: number) => void;
  /** 默认创世记第 1 章受造步序；第 2 章伊甸步序由调用方传入 */
  steps?: readonly VerseStepSpec[];
  ariaLabel?: string;
}

export function CreationStepRail({
  verse,
  cosmicDark,
  onSelectVerse,
  steps = CREATION_STEPS,
  ariaLabel = '创世记第一章受造步序',
}: CreationStepRailProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const activeStep =
    steps.find((step) => verse >= step.fromVerse && verse <= step.toVerse) ??
    steps[steps.length - 1];

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const activeBtn = strip.querySelector<HTMLButtonElement>('[data-active="true"]');
    if (!activeBtn) return;
    const targetLeft =
      activeBtn.offsetLeft - strip.clientWidth * 0.5 + activeBtn.offsetWidth * 0.5;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [activeStep.index]);

  return (
    <div className={`creation-step-hud${cosmicDark ? ' is-cosmic' : ''}`}>
      <div
        ref={stripRef}
        className="creation-step-rail"
        role="tablist"
        aria-label={ariaLabel}
      >
        {steps.map((step) => {
          const isCurrent = step.index === activeStep.index;
          const isPassed = verse > step.toVerse;
          return (
            <button
              key={step.index}
              type="button"
              role="tab"
              data-active={isCurrent ? 'true' : 'false'}
              aria-selected={isCurrent}
              className={`creation-step-pill${isCurrent ? ' is-active' : ''}${isPassed ? ' is-passed' : ''}`}
              onClick={() => {
                triggerHaptic('selection');
                onSelectVerse(step.fromVerse);
              }}
            >
              <span className="creation-step-dot" aria-hidden="true" />
              <span>{step.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="creation-scale-plaque" aria-live="polite">
        <SfIcon name={activeStep.scaleIcon} size={13} />
        <span>{activeStep.scaleBadge}</span>
      </div>
    </div>
  );
}
