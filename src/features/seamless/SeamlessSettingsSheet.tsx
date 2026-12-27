/**
 * 无缝 3D 圣地地图右上角「设置」面板：
 * 统一收纳播放速度、重复模式、经文字号、地图地名字号、深色外观与版本检查更新。
 */

import { APP_BUILD_TIME, APP_VERSION, getReleaseLabel } from '../../data/appVersion';
import { ANDROID_APK_FILENAME, ANDROID_APK_URL } from '../../data/downloadLinks';
import { useEffect, useState } from 'preact/hooks';
import { IosGroup, IosRow, IosSegmented, IosSheet, IosSwitch } from '../../components/IosSheet';
import { getDeviceQualityProfile, type QualityTier } from '../../engine/scene/deviceQuality';
import { getPerfSummary } from '../../engine/scene/perfTelemetry';
import {
  IMPERIAL_EPOCH_OPTIONS,
  type ThematicOverlayState,
} from '../../engine/seamless/thematicOverlayTypes';
import {
  PLAYBACK_SPEED_OPTIONS,
  playbackRepeatMode,
  playbackSpeed,
  scriptureFontScaleIndex,
  setPlaybackRepeatMode,
  setPlaybackSpeed,
  setScriptureFontScaleIndex,
  type PlaybackRepeatMode,
  type PlaybackSpeed,
  type ScriptureFontScaleIndex,
} from '../../state/playbackSettings';
import { showAllTribes } from '../../state/tribeFocus';
import { allRoutesVivid, setAllRoutesVivid } from '../../state/routeEmphasis';
import { applyThemeMode, themeMode } from '../../state/worldSignals';
import { appLocale, setAppLocale, type AppLocale } from '../../i18n';
import {
  checkPackUpdate,
  getPackStatus,
  isNativeApp,
  triggerHaptic,
} from '../../utils/nativeBridge';

const DLC_AUTO_SYNC_KEY = 'seebible:dlc-auto-sync';

const QUALITY_LABELS: Record<QualityTier, string> = {
  high: '高画质 (high)',
  medium: '均衡 (medium)',
  low: '省电 (low)',
};

interface DlcCacheStatus {
  syncing: boolean;
  cachedCount: number;
  totalCount: number;
}

interface SeamlessSettingsSheetProps {
  embedMode: boolean;
  labelScaleIndex: number;
  onChangeLabelScaleIndex: (next: number) => void;
  thematicOverlays: ThematicOverlayState;
  onChangeThematicOverlays: (next: ThematicOverlayState) => void;
  onClose: () => void;
}

export function SeamlessSettingsSheet({
  embedMode,
  labelScaleIndex,
  onChangeLabelScaleIndex,
  thematicOverlays,
  onChangeThematicOverlays,
  onClose,
}: SeamlessSettingsSheetProps) {
  const activeEmpire = IMPERIAL_EPOCH_OPTIONS.find(
    (opt) => opt.id === thematicOverlays.empireEpochId,
  );
  const [packStatus, setPackStatus] = useState(getPackStatus);
  const [checking, setChecking] = useState(false);
  const [updateMsg, setUpdateMsg] = useState('');
  const [dlcStatus, setDlcStatus] = useState<DlcCacheStatus | null>(null);
  const [dlcAutoSync, setDlcAutoSync] = useState<boolean>(() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(DLC_AUTO_SYNC_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  const qualityProfile = getDeviceQualityProfile();
  const perfSummary = getPerfSummary();
  const nativeApp = isNativeApp();

  useEffect(() => {
    if (nativeApp || typeof navigator === 'undefined') return;
    const controller = navigator.serviceWorker?.controller;
    if (!controller || typeof MessageChannel === 'undefined') return;

    let cancelled = false;
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent) => {
      if (cancelled) return;
      const data = event.data as Partial<DlcCacheStatus> | undefined;
      if (data && typeof data.cachedCount === 'number') {
        setDlcStatus({
          syncing: Boolean(data.syncing),
          cachedCount: data.cachedCount,
          totalCount: typeof data.totalCount === 'number' ? data.totalCount : 0,
        });
      }
    };
    controller.postMessage({ type: 'GET_DLC_STATUS' }, [channel.port2]);
    return () => {
      cancelled = true;
      channel.port1.close();
    };
  }, [nativeApp]);

  const dlcSub = nativeApp
    ? '已启用原生 DLC 离线（Wi-Fi 自动同步）'
    : dlcStatus && (dlcStatus.cachedCount > 0 || dlcStatus.totalCount > 0)
      ? `${dlcAutoSync ? 'Wi-Fi 自动同步 · ' : '按需缓存 · '}已缓存 ${dlcStatus.cachedCount} / ${dlcStatus.totalCount} 项`
      : dlcAutoSync
        ? '已开启 Wi-Fi 自动下载全本离线包（约 280 MB）'
        : '默认关闭，按需缓存以保证首屏秒开';

  const handleToggleDlcAutoSync = (enabled: boolean) => {
    triggerHaptic('selection');
    setDlcAutoSync(enabled);
    try {
      if (enabled) localStorage.setItem(DLC_AUTO_SYNC_KEY, '1');
      else localStorage.removeItem(DLC_AUTO_SYNC_KEY);
    } catch {
      // ignore storage errors
    }
    if (enabled && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then((reg) => {
          reg.active?.postMessage({ type: 'SYNC_DLC', allowDownload: true });
        })
        .catch(() => undefined);
    }
  };

  const perfSub =
    perfSummary.count > 0
      ? `样本 ${perfSummary.count} 次 · 均耗 ${perfSummary.avgAllReadyMs}ms · P95 显存 ${(perfSummary.p95GpuBytes / (1024 * 1024)).toFixed(1)}MB`
      : '暂无采样，浏览章节后自动记录';

  const handleCopyDiagnostics = async () => {
    triggerHaptic('selection');
    const summaryPayload = {
      platform: packStatus.platform,
      appVersion: APP_VERSION,
      releaseNo: getReleaseLabel(),
      builtAt: APP_BUILD_TIME,
      bundleId: packStatus.bundleId,
      isHotPack: packStatus.isHotPack,
      quality: qualityProfile.tier,
      dlc: nativeApp ? { mode: 'native-auto-sync' } : (dlcStatus ?? { status: 'pending' }),
      perf: getPerfSummary(),
    };
    const text = JSON.stringify(summaryPayload, null, 2);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      setCopied(false);
    }
  };

  const handleCheckUpdate = () => {
    triggerHaptic('selection');
    setChecking(true);
    setUpdateMsg('');
    void checkPackUpdate()
      .then((res) => {
        setPackStatus(getPackStatus());
        setUpdateMsg(
          res.updated
            ? '已下载新版本，重开后自动切换'
            : `当前已是最新版本 · ${getReleaseLabel()}`,
        );
      })
      .catch(() => {
        setUpdateMsg('检查更新失败，请稍后重试');
      })
      .finally(() => {
        setChecking(false);
      });
  };

  return (
    <IosSheet title="设置" ariaLabel="设置" doneLabel="完成" onClose={onClose}>
      <IosGroup>
        <IosRow
          title="播放速度"
          icon="waveform"
          stacked
          trailing={
            <IosSegmented<`${PlaybackSpeed}`>
              label="播放速度"
              value={`${playbackSpeed.value}`}
              options={PLAYBACK_SPEED_OPTIONS.map((s) => ({
                value: `${s}`,
                label: s === 1 ? '1.0×' : `${s}×`,
              }))}
              onChange={(v) => {
                triggerHaptic('selection');
                setPlaybackSpeed(Number(v) as PlaybackSpeed);
              }}
            />
          }
        />
        <IosRow
          title="重复模式"
          icon="infinity"
          stacked
          trailing={
            <IosSegmented<PlaybackRepeatMode>
              label="重复模式"
              value={playbackRepeatMode.value}
              options={[
                { value: 'next', label: '连播下章' },
                { value: 'loop-chapter', label: '单章循环' },
                { value: 'stop-chapter', label: '本章播完停' },
              ]}
              onChange={(v) => {
                triggerHaptic('selection');
                setPlaybackRepeatMode(v);
              }}
            />
          }
        />
      </IosGroup>

      <IosGroup>
        <IosRow
          title="经文字号"
          icon="text-lines"
          stacked
          trailing={
            <IosSegmented<'0' | '1' | '2'>
              label="经文字号"
              value={`${scriptureFontScaleIndex.value}` as '0' | '1' | '2'}
              options={[
                { value: '0', label: '标准' },
                { value: '1', label: '大' },
                { value: '2', label: '特大' },
              ]}
              onChange={(v) => {
                triggerHaptic('selection');
                setScriptureFontScaleIndex(Number(v) as ScriptureFontScaleIndex);
              }}
            />
          }
        />
        <IosRow
          title="地图地名字号"
          icon="text-size"
          stacked
          trailing={
            <IosSegmented<'0' | '1' | '2'>
              label="地图地名字号"
              value={`${labelScaleIndex}` as '0' | '1' | '2'}
              options={[
                { value: '0', label: '标准' },
                { value: '1', label: '大' },
                { value: '2', label: '特大' },
              ]}
              onChange={(v) => {
                triggerHaptic('selection');
                onChangeLabelScaleIndex(Number(v));
              }}
            />
          }
        />
        <IosRow
          title="现代地名语言"
          icon="globe"
          stacked
          trailing={
            <IosSegmented<AppLocale>
              label="现代地名语言"
              value={appLocale.value}
              options={[
                { value: 'zh-CN', label: '简体中文' },
                { value: 'en', label: 'English' },
              ]}
              onChange={(v) => {
                triggerHaptic('selection');
                setAppLocale(v);
              }}
            />
          }
        />
        <IosRow
          title="深色外观"
          icon={themeMode.value === 'light' ? 'moon' : 'sun'}
          trailing={
            <IosSwitch
              label="深色外观"
              checked={themeMode.value === 'dark'}
              onChange={() => {
                triggerHaptic('selection');
                applyThemeMode(themeMode.value === 'light' ? 'dark' : 'light');
              }}
            />
          }
        />
      </IosGroup>

      <IosGroup header="地图专题图层">
        <IosRow
          title="全部路线同样醒目"
          sub="默认只突出本章路线，其余路线细而淡，不挡地名"
          icon="map"
          trailing={
            <IosSwitch
              label="全部路线同样醒目"
              checked={allRoutesVivid.value}
              onChange={(checked) => {
                triggerHaptic('selection');
                setAllRoutesVivid(checked);
              }}
            />
          }
        />
        <IosRow
          title="三大古商道"
          sub="沿海大道 · 约旦河东王道 · 中央山地族长大道"
          icon="compass"
          trailing={
            <IosSwitch
              label="三大古商道"
              checked={thematicOverlays.tradeRoads}
              onChange={(checked) => {
                triggerHaptic('selection');
                onChangeThematicOverlays({ ...thematicOverlays, tradeRoads: checked });
              }}
            />
          }
        />
        <IosRow
          title="十二支派分地疆界"
          sub="约书亚记 13–19 章 · 每个支派一色，左侧可列出并选中"
          icon="lineage"
          trailing={
            <IosSwitch
              label="十二支派分地疆界"
              checked={thematicOverlays.tribes}
              onChange={(checked) => {
                triggerHaptic('selection');
                onChangeThematicOverlays({ ...thematicOverlays, tribes: checked });
                if (checked) showAllTribes();
              }}
            />
          }
        />
        <IosRow
          title="六座逃城"
          sub="约旦河东西各三座庇护城邑"
          icon="map-pin"
          trailing={
            <IosSwitch
              label="六座逃城"
              checked={thematicOverlays.refugeCities}
              onChange={(checked) => {
                triggerHaptic('selection');
                onChangeThematicOverlays({ ...thematicOverlays, refugeCities: checked });
              }}
            />
          }
        />
        <IosRow
          title="圣经神迹分布"
          sub="24 处旧约与新约核心神迹地点"
          icon="sparkles"
          trailing={
            <IosSwitch
              label="圣经神迹分布（24 处旧约与新约地点）"
              checked={thematicOverlays.miracles}
              onChange={(checked) => {
                triggerHaptic('selection');
                onChangeThematicOverlays({ ...thematicOverlays, miracles: checked });
              }}
            />
          }
        />
        <IosRow
          title="古帝国疆域"
          sub={activeEmpire ? `当前：${activeEmpire.label}` : '按历史时期叠加古近东帝国范围'}
          icon="globe"
          stacked
          trailing={
            <div
              className="ios-chip-strip"
              style={{ width: '100%', flexWrap: 'wrap' }}
              role="radiogroup"
              aria-label="古帝国疆域"
            >
              <button
                type="button"
                role="radio"
                aria-checked={thematicOverlays.empireEpochId === null}
                className={`ios-filter-pill${thematicOverlays.empireEpochId === null ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeThematicOverlays({ ...thematicOverlays, empireEpochId: null });
                }}
              >
                无
              </button>
              {IMPERIAL_EPOCH_OPTIONS.map((opt) => {
                const active = thematicOverlays.empireEpochId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`ios-filter-pill${active ? ' is-active' : ''}`}
                    onClick={() => {
                      triggerHaptic('selection');
                      onChangeThematicOverlays({
                        ...thematicOverlays,
                        empireEpochId: active ? null : opt.id,
                      });
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          }
        />
      </IosGroup>

      <IosGroup header="性能与离线诊断">
        <IosRow
          title="渲染画质档位"
          icon="sliders"
          value={QUALITY_LABELS[qualityProfile.tier]}
        />
        <IosRow
          title="章节场景遥测"
          icon="waveform"
          sub={perfSub}
        />
        <IosRow
          title="整本离线缓存"
          icon="download"
          sub={dlcSub}
          trailing={
            !nativeApp ? (
              <IosSwitch
                label="整本离线缓存"
                checked={dlcAutoSync}
                onChange={handleToggleDlcAutoSync}
              />
            ) : undefined
          }
        />
        <IosRow
          title="复制诊断摘要"
          icon={copied ? 'check' : 'share'}
          sub="含平台、版本、画质、离线进度与遥测 JSON"
          value={copied ? '已复制' : undefined}
          onClick={() => void handleCopyDiagnostics()}
        />
      </IosGroup>

      <IosGroup footer="看到 · 圣经世界">
        {!embedMode && !isNativeApp() && (
          <IosRow
            title="下载安卓安装包"
            sub="Samsung / Android 手机直装 APK"
            icon="download"
            href={ANDROID_APK_URL}
            download={ANDROID_APK_FILENAME}
          />
        )}
        <IosRow
          title={`版本 ${getReleaseLabel()}`}
          sub={
            (APP_BUILD_TIME ? `更新于 ${APP_BUILD_TIME} · ` : '') +
            (packStatus.platform === 'android'
              ? 'Android'
              : packStatus.platform === 'ios'
                ? 'iOS'
                : 'Web') +
            ' · ' +
            (packStatus.isHotPack ? '热更包' : '内置包')
          }
        />
        <IosRow
          title="图片与数据来源"
          sub="每张图、每份数据的作者、授权与改动"
          icon="text-lines"
          onClick={() => void import('../cosmic-journey/JourneyPhotoSheet').then((m) => m.openSourcesSheet())}
        />
        <IosRow
          title={checking ? '正在检查更新…' : '检查更新'}
          sub={updateMsg || undefined}
          icon="refresh"
          disabled={checking}
          onClick={handleCheckUpdate}
        />
      </IosGroup>
    </IosSheet>
  );
}
