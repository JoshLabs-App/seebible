/**
 * 地图底部人物立牌栏 + 一枚小圆键收起 / 展开（左下角的胶囊已让给「时代」拉杆）。
 * 人物栏主动展示（JOSHUA 2026-12-15）：默认展开本章人物，点小圆键可收起。
 * 三级分层（castTier.ts）：泛称仆役/用人不上栏；主要人物（有图鉴简介）在前，
 * 次要配角排后；所有人物一律不透明、名牌同高同字号同一种样式（D-549、D-556）；
 * 点人物名弹出 StagePersonCard。
 */

import '../styles/seamless/stage-cast.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { appLocale } from '../i18n';
import { castEnglishName } from '../data/beats/castEnglishNames';
import { isGenericSupportingCast } from '../data/beats/castTier';
import { shouldFlipSprite } from '../data/person-assets/spriteFacing';
import { shortCastName } from '../data/beats/shortCastName';
import { triggerHaptic } from '../utils/nativeBridge';
import { boxFromPixels, castSpriteVars, type SpriteBox } from './castSpriteBox';
import { SfIcon } from './SfIcons';

/** 量出图里人物的实际像素范围（透明边不算），大小与占位的算法在 castSpriteBox.ts（D-556、D-575） */
const spriteBoxCache = new Map<string, SpriteBox | null>();
function measureSprite(img: HTMLImageElement): SpriteBox | null {
  try {
    const n = 96;
    const c = document.createElement('canvas');
    c.width = n;
    c.height = n;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, n, n);
    return boxFromPixels(ctx.getImageData(0, 0, n, n).data, n, img.naturalWidth / img.naturalHeight || 1);
  } catch {
    return null; // 跨域图读不了像素：登记过的用登记值，其余按原样显示
  }
}

export interface CastStripActor {
  key: string;
  zh: string;
  spriteUrl: string;
  /** 人物身高比例（personAssets defaultSize）；人物栏不用它缩放，大小见 castSpriteBox.ts */
  size?: number;
  /** 人物栏分层：有 AskBible 图鉴简介为 T1 主要人物，否则 T2 次要配角 */
  major?: boolean;
}

interface StageCastStripProps {
  /** 本章出场人物（去重，按出场先后；泛称仆役已在数据侧或此处过滤） */
  actors: CastStripActor[];
  /** 当前一幕在场的人 */
  activeKeys: Set<string>;
  dark?: boolean;
  visible?: boolean;
  onPickPerson: (personKey: string) => void;
}

export function StageCastStrip({
  actors,
  activeKeys,
  dark = false,
  visible = true,
  onPickPerson,
}: StageCastStripProps) {
  // 人物栏主动展示：默认展开，用户可手动收起
  const [expanded, setExpanded] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [boxTick, setBoxTick] = useState(0);
  const [more, setMore] = useState({ l: false, r: false });
  const listRef = useRef<HTMLUListElement | null>(null);
  const suppressClickRef = useRef(false);
  const cleanupDragRef = useRef<(() => void) | null>(null);
  const actorSignature = actors.map((a) => a.key).join('|');

  useEffect(() => {
    if (listRef.current) listRef.current.scrollLeft = 0;
  }, [actorSignature, expanded]);

  // 这一排放不下时，两头各出一枚小圆键提示还能滑、点一下滑一屏（手机上名牌不再被切边后无从知晓）
  const updateMore = () => {
    const el = listRef.current;
    if (!el) return;
    // 按名牌实际位置判断：最后一位的名牌右缘超出可视范围才算「还能滑」（立绘留白不算）
    const box = el.getBoundingClientRect();
    const chips = el.querySelectorAll('.stage-cast-name-btn');
    const first = chips[0]?.getBoundingClientRect();
    const last = chips[chips.length - 1]?.getBoundingClientRect();
    const l = Boolean(first && first.left < box.left + 2);
    const r = Boolean(last && last.right > box.right - 2);
    setMore((m) => (m.l === l && m.r === r ? m : { l, r }));
  };
  useEffect(() => {
    updateMore();
    const t = window.setTimeout(updateMore, 400);
    window.addEventListener('resize', updateMore);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', updateMore);
    };
  }, [actorSignature, expanded, visible, boxTick]); // 量完宽度占位会变，「还能滑」要重算
  const pageScroll = (dir: 1 | -1) => {
    const el = listRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' });
  };

  useEffect(() => () => {
    cleanupDragRef.current?.();
  }, []);

  if (!visible) return null;

  // 三级分层（JOSHUA 2026-12-15）：泛称仆役、用人不上人物栏
  const stripActors = actors.filter((a) => !isGenericSupportingCast(a.zh));
  if (stripActors.length === 0) return null;

  const toggleExpanded = () => {
    triggerHaptic('selection');
    setExpanded((prev) => !prev);
  };

  const handleListPointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    const el = listRef.current;
    if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;

    cleanupDragRef.current?.();
    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        setDragging(true);
      }
      if (moved) {
        el.scrollLeft = startScrollLeft - dx;
      }
    };

    const finish = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      cleanupDragRef.current = null;
      setDragging(false);
      if (moved) {
        suppressClickRef.current = true;
        requestAnimationFrame(() => {
          suppressClickRef.current = false;
        });
      }
    };

    cleanupDragRef.current = finish;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const handleListWheel = (e: WheelEvent) => {
    const el = listRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    e.stopPropagation();
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  // 在场的排前面，主要人物（T1）排在次要配角（T2）之前，紧凑平铺全章人物并支持左右拖动/滑动
  const sorted = [...stripActors].sort(
    (a, b) =>
      Number(activeKeys.has(b.key)) - Number(activeKeys.has(a.key)) ||
      Number(b.major === false) - Number(a.major === false),
  );
  // 名牌用极简短名；同一栏里短名撞了（两个雅各）就回到全名，免得分不清
  const shortCount = new Map<string, number>();
  for (const a of stripActors) shortCount.set(shortCastName(a.zh), (shortCount.get(shortCastName(a.zh)) ?? 0) + 1);
  const english = appLocale.value === 'en';
  const chipName = (zh: string) => {
    // 英文界面：名牌用英文名（去掉括号注），没有英文名才回到中文；名牌过长统一省略号截断（CSS）
    if (english) {
      const en = castEnglishName(zh)?.replace(/\s*\(.*?\)/g, '').trim();
      if (en) return en;
    }
    const s = shortCastName(zh);
    return (shortCount.get(s) ?? 0) > 1 ? zh : s;
  };
  const activeShownCount = sorted.filter((a) => activeKeys.has(a.key)).length;
  const pairCenter = ((activeShownCount >= 2 ? activeShownCount : sorted.length) - 1) / 2;

  return (
    <>
      {expanded && (
        <div
          className={`stage-cast-panel${dark ? ' is-dark' : ''}`}
          aria-label="本章出场人物立牌"
        >
          <ul
            ref={listRef}
            className={dragging ? 'is-dragging' : undefined}
            onPointerDown={handleListPointerDown}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onWheel={handleListWheel}
            onScroll={updateMore}
          >
            {sorted.map((a, idx) => {
              const isActive = activeKeys.has(a.key);
              const groupSize = activeShownCount >= 2 && isActive ? activeShownCount : sorted.length;
              const mid = (groupSize - 1) / 2;
              const flip =
                groupSize >= 2 && Math.abs(idx - mid) > 0.1
                  ? shouldFlipSprite(a.spriteUrl, idx < pairCenter ? 'right' : 'left')
                  : false;
              return (
                <li
                  key={a.key}
                  className={isActive ? 'is-active' : undefined}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      triggerHaptic('light');
                      onPickPerson(a.key);
                    }}
                    aria-label={english ? `${chipName(a.zh)} profile` : `${a.zh} 人物资料`}
                  >
                    <img
                      src={a.spriteUrl}
                      alt=""
                      className={flip ? 'is-flipped' : undefined}
                      style={castSpriteVars(spriteBoxCache.get(a.spriteUrl), a.spriteUrl, flip)}
                      onLoad={(e) => {
                        if (spriteBoxCache.has(a.spriteUrl)) return;
                        spriteBoxCache.set(a.spriteUrl, measureSprite(e.currentTarget));
                        setBoxTick((t) => t + 1);
                      }}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                    <span className="stage-cast-name-btn">{chipName(a.zh)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {more.l && (
            <button type="button" className="stage-cast-more is-left" aria-label={english ? 'Scroll left' : '向左看更多人物'} onClick={() => pageScroll(-1)}>
              <SfIcon name="chevron-left" size={14} />
            </button>
          )}
          {more.r && (
            <button type="button" className="stage-cast-more is-right" aria-label={english ? 'Scroll right' : '向右看更多人物'} onClick={() => pageScroll(1)}>
              <SfIcon name="chevron-right" size={14} />
            </button>
          )}
        </div>
      )}

      {/* 人物栏只留一枚小圆键收起 / 展开，放在左下角时代拉杆旁，不占人物那一排 */}
      <div className={`stage-cast-dock${dark ? ' is-dark' : ''}`}>
        <button
          type="button"
          className={`stage-cast-toggle${expanded ? ' is-expanded' : ''}`}
          aria-expanded={expanded}
          aria-label={expanded ? `收起本章人物（共 ${stripActors.length} 位）` : `展开本章人物（共 ${stripActors.length} 位）`}
          title={expanded ? '收起人物' : '展开人物'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            toggleExpanded();
          }}
        >
          <SfIcon name={expanded ? 'chevron-down' : 'person'} size={14} filled={!expanded} />
        </button>
      </div>
    </>
  );
}
