/**
 * 独立微包（Micro-Pack）与单模块沙盒（?sandbox=）统一契约
 *
 * 设计目标：
 * 1. 任意 3D 建筑、3D 时代实景、章节卡带或独立业务抽屉均可封装为自包含微包；
 * 2. 通过 URL `/?sandbox=<packId>`（或 `/?sandbox=list` 目录）可在 0.2s 内单独加载并运行该模块，
 *    完全不拉起全量地球、全量书卷与无关业务层，方便 AI 与人工独立开发、截图验收与性能回归。
 */

export type MicroPackCategory = 'structure' | 'cartridge' | 'site' | 'feature';

export interface SandboxMountContext {
  container: HTMLElement;
  isDark: boolean;
  onStatus?: (text: string) => void;
}

export interface SandboxPackInstance {
  dispose: () => void;
  setStep?: (step: number) => void;
}

export interface SandboxPackDescriptor {
  id: string;
  category: MicroPackCategory;
  title: string;
  subtitle: string;
  mount: (ctx: SandboxMountContext) => Promise<SandboxPackInstance>;
}
