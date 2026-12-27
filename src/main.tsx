/// <reference types="vite/client" />
import { render } from 'preact';
import './styles/tokens.css';
import { installBootHealthGuard } from './utils/bootHealth';
import { initKeyboardViewport } from './utils/keyboardViewport';

initKeyboardViewport();
installBootHealthGuard();

const inNativeApp = Boolean(window.SeeBibleNative);

const rootEl = document.getElementById('app')!;
const qs = new URLSearchParams(location.search);
const sandboxParam = qs.get('sandbox')?.trim() ?? '';

function shouldEnterDirectApp(): boolean {
  const dev = qs.get('device');
  if (dev === 'phone' || dev === 'ipad') return true;
  if (/^(1|true)$/i.test(qs.get('embed')?.trim() ?? '') || /^(0|false)$/i.test(qs.get('hud')?.trim() ?? '')) return true;
  try {
    if (self !== top) return true;
  } catch {
    return true;
  }
  if (inNativeApp) return true;
  if (matchMedia?.('(any-pointer: coarse)').matches) return true;
  return innerWidth <= 720;
}

// O-37 旧界面入口已下线：?seamless=0/?scene/?era/?route/?landmark/?lab 一律进无缝地图。
// 深空与微缩沙盘改由无缝地图「探索」页按钮进入（经 SeamlessRoot.classicExit），
// 不再靠 URL 参数直连旧沙盘 App.tsx。原版见 TEMP 回滚目录。

if (sandboxParam === 'creation' || sandboxParam === 'genesis1') {
  if (location.pathname !== '/creation') {
    history.replaceState(null, '', '/creation');
  }
  void import('./App').then(({ App }) => {
    render(<App />, rootEl);
  });
} else if (sandboxParam) {
  void import('./packs/sandbox/SandboxHost').then(({ SandboxHost }) => {
    render(<SandboxHost sandboxParam={sandboxParam} />, rootEl);
  });
} else if (document.documentElement.hasAttribute('data-museum-embed')) {
  // 寻到 App 里的整页博物馆：不启动地图引擎（D-526）
  void import('./features/seamless/museumEmbedEntry').then((m) => m.mountMuseumEmbed(rootEl));
} else if (shouldEnterDirectApp()) {
  // 默认无缝直进：走轻量 SeamlessRoot，彻底绕开 101 KB gzip 传统沙盘 App.tsx
  void import('./features/seamless/SeamlessRoot').then(({ SeamlessRoot }) => {
    render(<SeamlessRoot />, rootEl);
  });
} else {
  void import('./PlatformGate').then(({ PlatformGate }) => {
    render(<PlatformGate />, rootEl);
  });
}

if (!inNativeApp && !qs.has('embed') && 'serviceWorker' in navigator && import.meta.env.PROD) {
  // 页面加载完才取，不占首屏入口体积
  addEventListener('load', () => void import('./utils/registerServiceWorker').then((m) => m.registerServiceWorker()));
}
