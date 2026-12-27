import { signal } from '@preact/signals';

/**
 * 「本章演出」浮层的开合状态。
 *
 * 单独成文件的原因：
 * - 入口按钮（顶栏）在首屏就要渲染，浮层本体（分镜 + 地点 + 考据卡）应按需加载；
 * - 两者靠这一个 signal 通信，无需把状态提到 View 里，也不必让 View 体积增长。
 */
export const stagePanelOpen = signal(false);

export function toggleStagePanel(): void {
  stagePanelOpen.value = !stagePanelOpen.value;
}

export function closeStagePanel(): void {
  stagePanelOpen.value = false;
}
