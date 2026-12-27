import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ShellErrorBoundary } from './components/ShellErrorBoundary';
import { isNativeApp } from './utils/nativeBridge';
import { dismissBootCurtain } from './utils/bootCurtain';
import './styles/platform-gate.css';

/**
 * 官网首页入口（Platform Gate）
 *
 * - `?device=phone|ipad`：真实 APP 界面（供手机框 / iPad 框内嵌，或直接全屏打开），直接渲染 App。
 * - 原生壳 / 触屏设备 / 窄屏：直接进入真实 App（手机访客不出现选择）。
 * - 电脑访客：就地显示「手机 / iPad」切换；框内同页直接渲染真实 App（D-345 去 iframe 提速，同一份源码，不另做假页面）。
 *   框（`.platform-gate-screen`）本身是 `container: app / size`，全站断点 `@container app`、单位 cqh/cqw 都按框算，
 *   并注入真机安全区（`tokens.css`），所以框里与真机间距一致（O-38 / D-373）。
 *   同一时间只挂载一个框，避免两个 WebGL 上下文同时占用显卡。
 */

type DeviceKind = 'phone' | 'ipad';

const DEVICE_SIZE: Record<DeviceKind, { w: number; h: number; bezel: number; radius: number }> = {
  phone: { w: 390, h: 844, bezel: 12, radius: 52 },
  ipad: { w: 1180, h: 820, bezel: 18, radius: 34 },
};

function readDeviceParam(): DeviceKind | null {
  if (typeof window === 'undefined') return null;
  const v = new URLSearchParams(window.location.search).get('device');
  return v === 'phone' || v === 'ipad' ? v : null;
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const pwa = new URLSearchParams(window.location.search).get('pwa')?.trim().toLowerCase();
  if (pwa === '1' || pwa === 'true') return true;
  if (window.matchMedia) {
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    ) {
      return true;
    }
  }
  return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isTouchOrNarrow(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches) return true;
  return window.innerWidth <= 720;
}

function shouldEnterAppDirectly(): boolean {
  return (
    readDeviceParam() !== null ||
    isEmbeddedMode() ||
    isNativeApp() ||
    isStandalonePwa() ||
    isTouchOrNarrow()
  );
}

function useFrameScale(frameW: number, frameH: number): number {
  const compute = () => {
    if (typeof window === 'undefined') return 1;
    const availW = window.innerWidth - 48;
    const availH = window.innerHeight - 170;
    return Math.max(0.3, Math.min(1, availW / frameW, availH / frameH));
  };
  const [scale, setScale] = useState<number>(compute);
  useEffect(() => {
    const onResize = () => setScale(compute());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [frameW, frameH]);
  return scale;
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
      <path d="M10.5 18.5h3" />
    </svg>
  );
}

function TabletIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.6" />
      <path d="M10.5 16.8h3" />
    </svg>
  );
}

function DeviceChooser({ onEnterFullApp }: { onEnterFullApp: () => void }) {
  const [device, setDevice] = useState<DeviceKind>('phone');
  const [SeamlessRootComp, setSeamlessRootComp] = useState<ComponentType | null>(null);
  useEffect(() => {
    dismissBootCurtain();
    let alive = true;
    void import('./features/seamless/SeamlessRoot').then((mod) => {
      if (alive) setSeamlessRootComp(() => mod.SeamlessRoot);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      (window as unknown as { __seebibleMap?: { resize?: () => void } }).__seebibleMap?.resize?.();
    });
    return () => cancelAnimationFrame(id);
  }, [device, SeamlessRootComp]);
  const size = DEVICE_SIZE[device];
  const frameW = size.w + size.bezel * 2;
  const frameH = size.h + size.bezel * 2;
  const scale = useFrameScale(frameW, frameH);
  const tabs: { key: DeviceKind; label: string; icon: preact.JSX.Element }[] = [
    { key: 'phone', label: '手机版', icon: <PhoneIcon /> },
    { key: 'ipad', label: 'iPad 版', icon: <TabletIcon /> },
  ];

  return (
    <main className="platform-gate">
      <header className="platform-gate-head">
        <h1 className="platform-gate-title">看到 · 圣经世界</h1>
        <div className="platform-gate-seg" role="group" aria-label="选择体验版本">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`platform-gate-seg-btn${device === t.key ? ' is-active' : ''}`}
              aria-pressed={device === t.key}
              onClick={() => setDevice(t.key)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="platform-gate-stage">
        <div
          className={`platform-gate-frame is-${device}`}
          style={{
            width: `${frameW * scale}px`,
            height: `${frameH * scale}px`,
            borderRadius: `${size.radius * scale}px`,
            padding: `${size.bezel * scale}px`,
          }}
        >
          <div
            className="platform-gate-screen"
            data-sim-device={device}
            style={{
              width: `${size.w}px`,
              height: `${size.h}px`,
              borderRadius: `${Math.max(0, size.radius - size.bezel)}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {SeamlessRootComp ? <SeamlessRootComp /> : null}
          </div>
        </div>
      </div>

      <p className="platform-gate-note">
        框内即真实界面；把窗口直接拉窄到手机宽度，或点击
        <a
          className="platform-gate-open"
          href={`/?device=${device}`}
          target="_blank"
          rel="noopener"
          onClick={(e) => {
            if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onEnterFullApp();
            }
          }}
        >
          铺满当前窗口
        </a>
      </p>
    </main>
  );
}

function isEmbeddedMode(): boolean {
  if (typeof window === 'undefined') return false;
  const sp = new URLSearchParams(window.location.search);
  const embed = sp.get('embed')?.trim().toLowerCase();
  const hud = sp.get('hud')?.trim().toLowerCase();
  if (embed === '1' || embed === 'true' || hud === '0' || hud === 'false') return true;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function LazyAppHost() {
  const [AppComp, setAppComp] = useState<ComponentType | null>(null);

  useEffect(() => {
    let alive = true;
    void import('./App').then((mod) => {
      if (alive) setAppComp(() => mod.App);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!AppComp) return null;
  return <AppComp />;
}

export function PlatformGate() {
  const [mode, setMode] = useState<'chooser' | 'app'>(() => {
    if (typeof window === 'undefined') return 'app';
    return shouldEnterAppDirectly() ? 'app' : 'chooser';
  });

  useEffect(() => {
    if (mode !== 'chooser' || typeof window === 'undefined') return;
    const sync = () => {
      if (shouldEnterAppDirectly()) {
        setMode('app');
      }
    };
    sync();
    window.addEventListener('resize', sync);
    const mqNarrow = window.matchMedia?.('(max-width: 720px)') ?? null;
    const mqStandalone = window.matchMedia?.('(display-mode: standalone)') ?? null;
    mqNarrow?.addEventListener?.('change', sync);
    mqStandalone?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('resize', sync);
      mqNarrow?.removeEventListener?.('change', sync);
      mqStandalone?.removeEventListener?.('change', sync);
    };
  }, [mode]);

  if (mode === 'app') {
    return (
      <ShellErrorBoundary>
        <LazyAppHost />
      </ShellErrorBoundary>
    );
  }
  return (
    <ShellErrorBoundary>
      <DeviceChooser onEnterFullApp={() => setMode('app')} />
    </ShellErrorBoundary>
  );
}
