import type { ArchaeologicalCertainty } from '../../cartridges/types';

export type ArchitectureLabTab = 'scale' | 'cutaway';

export type ZoomMode = 'human' | 'temple' | 'wonder';

export const ZOOM_CONFIG: Record<
  ZoomMode,
  { label: string; pxPerM: number; gridMeters: number[]; hint: string }
> = {
  human: {
    label: '人体视角 1x',
    pxPerM: 14,
    gridMeters: [2, 5, 10, 15],
    hint: '以 1.75 米成人身高为近景基准（14 px / 米）',
  },
  temple: {
    label: '圣殿视角',
    pxPerM: 4.5,
    gridMeters: [5, 15, 30, 50],
    hint: '适合并列对比会幕、圣殿与挪亚方舟（4.5 px / 米）',
  },
  wonder: {
    label: '奇观全景',
    pxPerM: 1.4,
    gridMeters: [20, 50, 100, 150],
    hint: '收纳吉萨大金字塔 146.6 米全高（1.4 px / 米）',
  },
};

export const CERTAINTY_META: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'is-certain' },
  mainstream: { label: '主流拟定', cls: 'is-mainstream' },
  debated: { label: '两说并陈', cls: 'is-debated' },
};
