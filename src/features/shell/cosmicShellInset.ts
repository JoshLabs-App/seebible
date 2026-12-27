/**
 * 太空段避开 AskBible 外壳的底栏与播放坞（事项 243 · T1）。
 * 外壳用 askbible:bottom-offset / askbible:shell-player 报底部占用，地图页收；进太空地图页卸载没人收，
 * 所以这里全局收一份，写到 <html> 的 --cosmic-shell-lift（只有太空 CSS 读）。
 * 解析规则与地图页（useSeamlessEffects）一致：有限数、>=0、取整、上限 320。
 * 嵌入（embed=1）且偏移 > 0 才抬：底栏高度 + 宿主播放坞 76px + 间距 8px（D-508）；单独打开时为 0，与改前一致。
 */
const DOCK_PX = 76 + 8;

export function shellLiftPx(embed: boolean, offset: number): number {
  return embed && offset > 0 ? offset + DOCK_PX : 0;
}

export function installCosmicShellInset(embed: boolean, initialOffset: number): () => void {
  const root = document.documentElement;
  const apply = (offset: number) => {
    const lift = shellLiftPx(embed, offset);
    if (lift > 0) root.style.setProperty('--cosmic-shell-lift', `${lift}px`);
    else root.style.removeProperty('--cosmic-shell-lift');
  };
  apply(initialOffset);
  const onMsg = (ev: MessageEvent) => {
    const d = ev.data as { type?: string; bottomOffset?: unknown } | null;
    if (
      (d?.type === 'askbible:bottom-offset' || d?.type === 'askbible:shell-player') &&
      typeof d.bottomOffset === 'number' &&
      Number.isFinite(d.bottomOffset) &&
      d.bottomOffset >= 0
    ) {
      apply(Math.min(320, Math.round(d.bottomOffset)));
    }
  };
  window.addEventListener('message', onMsg);
  return () => {
    window.removeEventListener('message', onMsg);
    root.style.removeProperty('--cosmic-shell-lift');
  };
}
