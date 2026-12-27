/**
 * iPhone / WebKit 软键盘（输入法）视口避让：
 * 1. 监听 visualViewport 实时更新 --vv-height 与 --keyboard-inset；
 * 2. 键盘弹起时在 html 上挂载 .has-soft-keyboard；
 * 3. 输入框聚焦时延迟将焦点元素平滑滚入可视区域，避免被键盘遮挡。
 */

let initialized = false;

export function initKeyboardViewport(): () => void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  initialized = true;

  const root = document.documentElement;
  let focusTimers: number[] = [];

  const syncViewport = () => {
    const vv = window.visualViewport;
    if (!vv) {
      root.style.setProperty('--vv-height', `${window.innerHeight}px`);
      root.style.setProperty('--keyboard-inset', '0px');
      root.classList.remove('has-soft-keyboard');
      return;
    }

    const kbInset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    const isKeyboardOpen = kbInset > 80;
    root.style.setProperty('--vv-height', `${Math.round(vv.height)}px`);
    root.style.setProperty('--keyboard-inset', isKeyboardOpen ? `${kbInset}px` : '0px');
    root.classList.toggle('has-soft-keyboard', isKeyboardOpen);
  };

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') return;
    const type = (target as HTMLInputElement).type;
    if (type === 'range' || type === 'checkbox' || type === 'radio') return;

    focusTimers.forEach((id) => window.clearTimeout(id));
    focusTimers = [
      window.setTimeout(() => {
        syncViewport();
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 120),
      window.setTimeout(() => {
        syncViewport();
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 340),
    ];
  };

  const onFocusOut = () => {
    window.setTimeout(syncViewport, 80);
  };

  syncViewport();
  window.visualViewport?.addEventListener('resize', syncViewport);
  window.visualViewport?.addEventListener('scroll', syncViewport);
  window.addEventListener('resize', syncViewport);
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);

  return () => {
    focusTimers.forEach((id) => window.clearTimeout(id));
    window.visualViewport?.removeEventListener('resize', syncViewport);
    window.visualViewport?.removeEventListener('scroll', syncViewport);
    window.removeEventListener('resize', syncViewport);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    initialized = false;
  };
}
