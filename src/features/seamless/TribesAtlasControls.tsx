/**
 * 十二支派分地：地图左侧的「十二支派」按钮 + 支派列表抽屉（动态懒加载，仅在打开「十二支派分地疆界」图层时出现）。
 * 列表里点一个支派：地图高亮该支派并飞过去框住；点「看全部」框住全部地业；按钮上的叉号取消高亮。
 * 地图上直接点一块地也会选中（见 engine/seamless/tribeOverlayLayer），这里读同一个选中状态。
 * 列表顶上是「分地旅程」：按《约书亚记》分地的先后一站一个支派走一遍（卡片见 TribesAllotmentTour，只在路线页显示）。
 */

import { useState } from 'preact/hooks';
import '../../styles/tribe-tokens.css';
import '../../styles/seamless/tribes-atlas.css';
import { IosGroup, IosRow, IosSheet } from '../../components/IosSheet';
import { SfIcon } from '../../components/SfIcons';
import { ALLOTMENT_STOPS } from '../../data/tribeAllotmentJourney';
import { TWELVE_TRIBES, type TribeSpec } from '../../data/twelveTribes';
import { focusTribe, showAllTribes, tribeFocus } from '../../state/tribeFocus';
import { tribeTour } from '../../state/tribeTour';
import { startTribeTour } from '../../state/tribeTourActions';
import { triggerHaptic } from '../../utils/nativeBridge';
import { TribesAllotmentTour } from './TribesAllotmentTour';

const LAND_TRIBES = TWELVE_TRIBES.filter((t) => t.side !== 'none');
const LEVI = TWELVE_TRIBES.find((t) => t.id === 'levi');

const SIDE_LABEL: Record<TribeSpec['side'], string> = {
  east: '约旦河东',
  west: '约旦河西',
  none: '没有地业',
};

function Swatch({ tribe }: { tribe: TribeSpec }) {
  return <span className="tribes-swatch" style={{ background: `var(${tribe.colorToken})` }} aria-hidden="true" />;
}

function sideOf(tribe: TribeSpec): string {
  return tribe.id === 'manasseh' ? '河东、河西各半' : SIDE_LABEL[tribe.side];
}

interface TribesAtlasControlsProps {
  /** 当前在路线页：分地旅程卡只在路线页出现 */
  onJourneyTab: boolean;
  /** 在听看页点「分地旅程」时先切到路线页 */
  onOpenJourneyTab?: () => void;
  onReadScripture?: (bookId: string, chapter: number) => void;
}

export function TribesAtlasControls({ onJourneyTab, onOpenJourneyTab, onReadScripture }: TribesAtlasControlsProps) {
  const [open, setOpen] = useState(false);
  const focusId = tribeFocus.value.id;
  const selected = TWELVE_TRIBES.find((t) => t.id === focusId) ?? null;
  const tour = tribeTour.value;
  const resumeAt = tour.index > 0 ? tour.index : 0;

  const beginTour = (fromStart: boolean) => {
    triggerHaptic('selection');
    setOpen(false);
    if (onJourneyTab || !onOpenJourneyTab) {
      startTribeTour(fromStart);
      return;
    }
    // 切到路线页时页面自己会先取一次全卷镜头，等它起飞后再飞向第一站，免得被盖掉
    onOpenJourneyTab();
    window.setTimeout(() => startTribeTour(fromStart), 400);
  };

  const pick = (id: string) => {
    triggerHaptic('selection');
    focusTribe(id, true);
    setOpen(false);
  };

  return (
    <>
      <div className="tribes-pill-wrap">
        <button
          type="button"
          className={`tribes-pill${selected ? ' is-selected' : ''}`}
          aria-label={selected ? `已选中${selected.name}，打开十二支派列表` : '打开十二支派分地列表'}
          onClick={() => {
            triggerHaptic('selection');
            setOpen(true);
          }}
        >
          {selected ? (
            <Swatch tribe={selected} />
          ) : (
            <span className="tribes-pill-dots" aria-hidden="true">
              {LAND_TRIBES.slice(0, 6).map((t) => (
                <span key={t.id} className="tribes-pill-dot" style={{ background: `var(${t.colorToken})` }} />
              ))}
            </span>
          )}
          <span className="tribes-pill-label">{selected ? selected.name : '十二支派'}</span>
        </button>
        {selected && (
          <button
            type="button"
            className="tribes-pill-clear"
            aria-label="取消高亮支派"
            onClick={() => {
              triggerHaptic('selection');
              focusTribe(null);
            }}
          >
            <SfIcon name="xmark" size={12} />
          </button>
        )}
      </div>

      {onJourneyTab && tour.active && <TribesAllotmentTour index={tour.index} onReadScripture={onReadScripture} />}

      {open && (
        <IosSheet
          title="十二支派分地"
          subtitle="约书亚记 13–19 章 · 边界为近似复原"
          ariaLabel="十二支派分地列表"
          dockSide="left"
          className="tribes-sheet"
          onClose={() => setOpen(false)}
        >
          {selected && (
            <IosGroup header="当前选中" footer={selected.note}>
              <IosRow
                title={selected.name}
                sub={`${selected.bookRef} · ${sideOf(selected)}`}
                leading={<Swatch tribe={selected} />}
                value="取消"
                onClick={() => focusTribe(null)}
              />
              <IosRow title={selected.summary} className="tribes-detail-text" />
              {selected.places.map((p) => (
                <IosRow key={p.name} title={p.name} value={p.ref} icon="map-pin" />
              ))}
            </IosGroup>
          )}

          <IosGroup
            header="分地旅程"
            footer="先是摩西在约旦河东分的地（书 13），再到吉甲分给犹大和约瑟家（书 14–17），最后在示罗为七个支派拈阄（书 18–19），利未分得城邑（书 21）。"
          >
            <IosRow
              title={resumeAt > 0 ? `接着走分地旅程（第 ${resumeAt + 1} 站）` : '按分地的先后走一遍'}
              sub={`约旦河东、吉甲、示罗、利未分城四段，共 ${ALLOTMENT_STOPS.length} 站`}
              icon="play-circle"
              onClick={() => beginTour(false)}
            />
            {resumeAt > 0 && <IosRow title="从第一站重走" icon="refresh" onClick={() => beginTour(true)} />}
          </IosGroup>

          <IosGroup>
            <IosRow
              title="看全部支派"
              sub="把地图移到迦南全地，十二个支派的地业一起显示"
              icon="map"
              onClick={() => {
                triggerHaptic('selection');
                showAllTribes();
                setOpen(false);
              }}
            />
          </IosGroup>

          <IosGroup header="按《约书亚记》分地的次序" footer="约瑟的子孙分为以法莲、玛拿西两个支派（书 14:4），所以除去利未，分地的仍是十二个支派。">
            {LAND_TRIBES.map((t) => (
              <IosRow
                key={t.id}
                title={t.name}
                sub={`${t.bookRef} · ${sideOf(t)}`}
                leading={<Swatch tribe={t} />}
                selected={t.id === focusId}
                onClick={() => pick(t.id)}
              />
            ))}
          </IosGroup>

          {LEVI && (
            <IosGroup header="没有地业的支派" footer="图上的疆界是按经文所列边界城邑连成的近似范围，城邑位置取主流圣经地图集的拟定点；北界、外约旦东界与沿海地段学界说法不一。">
              <IosRow title={LEVI.name} sub={`${LEVI.bookRef} · ${LEVI.summary}`} leading={<Swatch tribe={LEVI} />} />
            </IosGroup>
          )}
        </IosSheet>
      )}
    </>
  );
}
