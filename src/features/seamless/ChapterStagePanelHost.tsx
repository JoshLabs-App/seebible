import { closeStagePanel, stagePanelOpen } from './stagePanelState';
import type { ChapterCartridge } from '../../cartridges/types';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import { ChapterStagePanel } from './ChapterStagePanel';
import { SfIcon } from '../../components/SfIcons';
import { triggerHaptic } from '../../utils/nativeBridge';

/**
 * 「本章演出」浮层：自包含的章节演出入口。
 *
 * 之所以做成自包含（而不是在 SeamlessAtlasView 里堆状态与渲染）：
 * - SeamlessAtlasView 已逼近 800 行上限（架构门禁 check-boundaries 会拦）；
 * - 「打开/关闭浮层」这件事只有顶栏按钮与浮层本体两处需要知道，
 *   用 Context 传一次，比把状态在 View 里层层传递干净。
 *
 * 三套坐标体系（实测得出，不可混用）：
 * - 卡带地标 wx/wz：旧原点系（35.51°E / 32.15°N），1 单位 ≈ 0.55km。
 * - 舞台锚点 manifest.lat/lon：已移到雅博河畔群真实重心。
 * - 舞台局部坐标（演员 x/z、道具 x/z）：微缩单位，1 单位 = meterScale 米。
 */



export interface ChapterStagePanelHostProps {
  cartridge: ChapterCartridge | null;
  engineRef: { current: SeamlessAtlasEngine | null };
  activeActIndex: number;
  onActiveActChange: (index: number) => void;
}

/** 卡带地标（旧原点系）=> 真实经纬度（以舞台锚点为基准）。 */
export function landmarkToLatLon(
  cartridge: ChapterCartridge,
  landmarkId: string,
): { lat: number; lon: number } | null {
  const lm = cartridge.landmarks.find((l) => l.id === landmarkId);
  const st = cartridge.stage;
  if (!lm || !st) return null;
  const unitMeters = st.meterScale ?? 10.5;
  const cosLat = Math.max(0.2, Math.cos((st.lat * Math.PI) / 180));
  // 旧原点系 => 舞台局部单位的差值（锚点已离开旧原点，故必须减去锚点偏移）
  const dxUnits = lm.wx - (st.lon - 35.51) * (84.0 / 0.62);
  const dzUnits = lm.wz - (32.15 - st.lat) * (52.0 / 0.34);
  return {
    lat: st.lat - (dzUnits * unitMeters) / 111320,
    lon: st.lon + (dxUnits * unitMeters) / (111320 * cosLat),
  };
}

export function ChapterStagePanelHost({
  cartridge,
  engineRef,
  activeActIndex,
  onActiveActChange,
}: ChapterStagePanelHostProps) {
  const open = stagePanelOpen.value;
  if (!cartridge || !cartridge.acts.length) return null;

  return (
    <>
      {open && (
        <ChapterStagePanel
          cartridge={cartridge}
          activeActIndex={activeActIndex}
          onSelectAct={(idx) => {
            const act = cartridge.acts[idx];
            if (!act) return;
            onActiveActChange(idx);
            // 演员走位（平滑插值）交给引擎的幕次应用
            engineRef.current?.applyStageAct(act);
            // 取景：对准舞台锚点 + 米级微调。
            // 舞台是贴在真实地形上的剧情微缩，演员在锚点周围 ±160m 内走位，
            // 锚点对焦即可把人物稳稳框在画面中央；cameraOffset 只做取景微调。
            const cam = act.cameraOffset;
            const st = cartridge.stage;
            if (st) {
              engineRef.current?.flyToLatLon(
                st.lat + (cam?.dLat ?? 0),
                st.lon + (cam?.dLon ?? 0),
                cam?.zoom ?? st.zoom,
                cam?.pitch ?? st.pitch,
                { bearing: cam?.bearing ?? st.bearing, speed: 0.9 },
              );
            }
          }}
          onSelectLandmark={(landmarkId) => {
            const ll = landmarkToLatLon(cartridge, landmarkId);
            if (!ll) return;
            engineRef.current?.flyToLatLon(ll.lat, ll.lon, 13.23, 54, { speed: 0.95 });
          }}
          onClose={closeStagePanel}
        />
      )}
    </>
  );
}

/**
 * 顶栏「本章演出」入口按钮。
 *
 * 独立成组件是为了让 SeamlessTopHeader 与 SeamlessAtlasView 都不越过 800 行上限。
 */
export function ChapterStageToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`seamless-nav-icon${open ? ' is-tool-active' : ''}`}
      title="本章演出：分镜、地点与考据"
      aria-label="本章演出"
      aria-pressed={open}
      onClick={() => {
        triggerHaptic('selection');
        onToggle();
      }}
    >
      <SfIcon name="lineage" size={18} />
    </button>
  );
}
