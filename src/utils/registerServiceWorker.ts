/** 网页版离线缓存的注册；由 main.tsx 在页面加载完之后调用 */
const DLC_AUTO_SYNC_KEY = 'seebible:dlc-auto-sync';

export function registerServiceWorker(): void {
  void navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      // 默认不自动后台全量下载 280 MB DLC，仅当用户在设置中主动开启时才同步，避免冷开堵死弱网带宽
      if (localStorage.getItem(DLC_AUTO_SYNC_KEY) !== '1') return;
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string; addEventListener?: (t: string, fn: () => void) => void } }).connection;
      const trigger = () => {
        if (localStorage.getItem(DLC_AUTO_SYNC_KEY) !== '1') return;
        const allowDownload = !conn?.saveData && conn?.type !== 'cellular';
        reg.active?.postMessage({ type: 'SYNC_DLC', allowDownload });
      };
      setTimeout(trigger, 3000);
      window.addEventListener('online', trigger);
      conn?.addEventListener?.('change', trigger);
    })
    .catch(() => {
      // 离线或沙盒环境静默降级
    });
}
