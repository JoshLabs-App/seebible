/**
 * 《创世记》第 1 章 · 全场景交互式 Three.js 舞台组件（支持读经模式内嵌与独立全屏圣殿共用）
 *
 * 交互能力：
 * - 单指任意滑动：360 度自由环绕旋转俯仰 + 实时 3D 水面触控涟漪与五声音阶水滴泛音
 * - 双指捏合与平移：13m 近景瀑布百兽特写 ⇄ 115m 天地星辰全景无极缩放
 * - Florence 式创世触控引导光环：每一幕可亲手滑动/长按/轻触完成创造，伴读播放时自动平滑推进
 * - 第四至六日开放「24h 日月节令拨盘」与四组经典机位一键飞越（全景 / 清泉果园 / 碧湾大鱼 / 仰望穹苍）
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import {
  GENESIS1_CAMERA_PRESETS,
  GENESIS1_VISTA_PRESETS,
  type Genesis1VistaId,
  getGenesis1ActByVerse,
} from '../data/genesis1InteractiveSpec';
import {
  type Genesis1Telemetry,
  Genesis1WorldEngine,
} from '../engine/genesis1/Genesis1WorldEngine';
import { triggerHaptic } from '../utils/nativeBridge';
import { SfIcon } from './SfIcons';
import '../styles/genesis1-interactive.css';

export interface GenesisCreationCanvasProps {
  visible: boolean;
  verse: number;
  playing?: boolean;
  standalone?: boolean;
  onEngineReady?: (engine: Genesis1WorldEngine | null) => void;
  onCameraModifiedChange?: (modified: boolean) => void;
}

const DAY_TIME_PRESETS: ReadonlyArray<{ label: string; hour: number }> = [
  { label: '晨曦', hour: 6.35 },
  { label: '正午', hour: 12.2 },
  { label: '金昏', hour: 17.75 },
  { label: '星夜', hour: 22.4 },
];

export function GenesisCreationCanvas({
  visible,
  verse,
  playing = false,
  standalone = false,
  onEngineReady,
  onCameraModifiedChange,
}: GenesisCreationCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Genesis1WorldEngine | null>(null);
  const [activeVista, setActiveVista] = useState<Genesis1VistaId>('overview');
  const [telemetry, setTelemetry] = useState<Genesis1Telemetry>({
    actIndex: 0,
    actCompleted: true,
    gestureProgress: 1,
    celestialHour: 0,
    soundEnabled: true,
    cameraModified: false,
  });

  const act = getGenesis1ActByVerse(verse);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const engine = new Genesis1WorldEngine(host, verse, {
      onTelemetryChange: (next) => {
        setTelemetry(next);
        onCameraModifiedChange?.(next.cameraModified);
      },
      onMilestoneCompleted: () => {
        triggerHaptic('medium');
      },
    });
    engine.setVisible(visible);
    engine.setVoiceSpeaking(playing);
    engineRef.current = engine;
    onEngineReady?.(engine);

    return () => {
      onEngineReady?.(null);
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setVisible(visible);
  }, [visible]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setVoiceSpeaking(playing);
    if (playing) {
      engine.completeActiveCreationGesture();
    }
  }, [playing]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    // 伴读连播时自动完成当幕手势；手动探索切换至新幕时开启直觉创世触控仪式
    engine.setVerse(verse, { autoCompleteGesture: playing });
  }, [verse, playing]);

  const circumference = 2 * Math.PI * 34;
  const dashOffset = circumference * (1 - Math.max(0.06, telemetry.gestureProgress));
  const showGestureInvite = visible && !playing && !telemetry.actCompleted && act.index > 0;
  const showVistaBar = visible && telemetry.actCompleted && act.index >= 3;
  const showCelestialDial = visible && telemetry.actCompleted && act.index >= 5;

  return (
    <div
      className={`gen1-stage-host${visible ? ' is-visible' : ''}`}
      aria-hidden={!visible}
    >
      <div ref={mountRef} className="gen1-canvas-mount" />

      {/* Florence 风格直觉创世触控邀请光环 */}
      <div className={`gen1-gesture-invite${showGestureInvite ? '' : ' is-done'}`}>
        <button
          type="button"
          className="gen1-gesture-ring-btn"
          aria-label={`${act.gestureVerb}：${act.gestureHint}`}
          onClick={() => {
            triggerHaptic('medium');
            engineRef.current?.completeActiveCreationGesture();
          }}
        >
          <svg className="gen1-gesture-ring-svg" viewBox="0 0 78 78" aria-hidden="true">
            <circle className="gen1-gesture-ring-track" cx="39" cy="39" r="34" />
            <circle
              className="gen1-gesture-ring-fill"
              cx="39"
              cy="39"
              r="34"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <SfIcon name="hand-tap" size={24} />
        </button>
        <span className="gen1-gesture-hebrew">{act.hebrewTerm}</span>
        <span className="gen1-gesture-verb">{act.gestureVerb}</span>
        <span className="gen1-gesture-hint">{act.gestureHint}</span>
      </div>

      {/* 场景机位巡礼、重演互动与第四日昼夜节令日晷 */}
      {(showVistaBar || showCelestialDial || telemetry.cameraModified || (telemetry.actCompleted && act.index > 0)) && (
        <div className={`gen1-floating-controls${standalone ? ' is-standalone' : ''}`}>
          {showCelestialDial && (
            <div className="gen1-celestial-dial" role="group" aria-label="昼夜节令日月拨盘">
              <span className="gen1-dial-label">
                <SfIcon
                  name={telemetry.celestialHour >= 6 && telemetry.celestialHour <= 18.2 ? 'sun' : 'moon'}
                  size={13}
                />
                <span>{Math.floor(telemetry.celestialHour).toString().padStart(2, '0')}:00</span>
              </span>
              <input
                type="range"
                className="gen1-dial-slider"
                min={0}
                max={23.9}
                step={0.1}
                value={telemetry.celestialHour}
                aria-label="拨动太阳与明月时刻"
                onInput={(e) => {
                  const val = Number((e.currentTarget as HTMLInputElement).value);
                  engineRef.current?.setCelestialHour(val);
                }}
              />
              <div className="gen1-dial-presets">
                {DAY_TIME_PRESETS.map((p) => {
                  const active = Math.abs(telemetry.celestialHour - p.hour) < 1.2;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      className={`gen1-dial-mini${active ? ' is-active' : ''}`}
                      onClick={() => {
                        triggerHaptic('selection');
                        engineRef.current?.setCelestialHour(p.hour);
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="gen1-vista-row">
            {showVistaBar &&
              GENESIS1_VISTA_PRESETS.map((vid) => {
                const vp = GENESIS1_CAMERA_PRESETS[vid];
                if (vid === 'whale_bay' && act.index < 6) return null;
                return (
                  <button
                    key={vid}
                    type="button"
                    className={`gen1-chip-btn${activeVista === vid ? ' is-active' : ''}`}
                    onClick={() => {
                      triggerHaptic('selection');
                      setActiveVista(vid);
                      engineRef.current?.flyToVista(vid);
                    }}
                  >
                    <SfIcon name={vp.icon} size={13} />
                    <span>{vp.label}</span>
                  </button>
                );
              })}

            {act.index >= 6 && telemetry.actCompleted && (
              <button
                type="button"
                className="gen1-chip-btn"
                onClick={() => {
                  triggerHaptic('light');
                  engineRef.current?.triggerWhaleBreach();
                }}
              >
                <SfIcon name="waveform" size={13} />
                <span>跃鲸</span>
              </button>
            )}

            {telemetry.actCompleted && act.index > 0 && !playing && (
              <button
                type="button"
                className="gen1-chip-btn"
                onClick={() => {
                  triggerHaptic('light');
                  engineRef.current?.replayCurrentActGesture();
                }}
              >
                <SfIcon name="hand-tap" size={13} />
                <span>亲手重演</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
