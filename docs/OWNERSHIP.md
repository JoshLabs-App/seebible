# 文件归属与防互窜规则（AI 友好架构治理）

给所有 AI / 并行会话看：开工先读本页 + `docs/CODE_MAP.md`，只改本任务所属那条线的目录。

## 1. 目录归属（一条线 = 一个会话）

| 线 | 目录 | 说明 |
|---|---|---|
| 主舞台 / 壳层 | `src/App.tsx` `src/main.tsx` `src/PlatformGate.tsx` `src/features/shell` `src/styles` | 入口、平台分流、抽屉壳、样式令牌 |
| 无缝地图页 | `src/features/seamless` | 地图 + 经文抽屉 + 舞台播放 |
| 建筑实验室 | `src/features/architecture-lab` `src/packs/structures` | 圣殿 / 会幕剖面 |
| 3D 引擎 | `src/engine/**` | three.js 场景、宇宙、创世、博物馆构建器 |
| 章节卡带 / 剧本 | `src/cartridges/**` `src/data/beats` `scripts/check-beats.mjs` | 章节 3D 卡带、节拍剧本 |
| 声景 | `src/audio` `scripts/gen-sound-scripts*` | 声音目录、混音引擎 |
| 圣经数据 | `src/data/**` `scripts/build-*` `scripts/gen-chapter-index.mjs` | 书卷、路线、人物、地图数据（经考据门禁） |
| 通用组件 | `src/components` `src/hooks` `src/state` `src/utils` `src/i18n` | 抽屉、图标、HUD |
| 边缘 / 发布 | `worker/` `wrangler.toml` `scripts/gen-pack-manifest.mjs` | Cloudflare Worker、离线包清单 |
| 原生壳 | `apps/seebible-ios` `apps/seebible-android` | 只写原生硬件桥；`app-pack` 目录是构建产物 |

跨线改动（共享签名、类型、协议）在同一个提交里同时改好调用方，提交说明写明涉及哪几条线。

## 2. 依赖方向（`npm run check:boundaries` 强制，提交钩子 `.githooks/pre-commit` 与 `npm run deploy` 都会跑）

底层 → 上层：`data / utils / i18n` → `engine / audio / cartridges / state` → `components / hooks` → `features` → `App / PlatformGate / main`。

- `src/data/` 只放纯数据与类型，不引用 engine、界面层（图标名类型在 `src/data/sfIconNames.ts`）
- `engine / audio / cartridges / state` 不引用 `components / features / App`
- `components` 不引用 `features / App`（整页视图放 `features/`）
- `worker/` 不引用 `src/`
- 单文件不超过 800 行，超了先按子组件 / hook / 常量原样拆
- 规则在 `scripts/boundaries.config.json`；基线 `scripts/boundaries-baseline.json` 已清零。**不准为了过门禁把新违规写进基线。**

## 3. 并行会话守则

1. 并行任务各开 worktree（`.worktrees/<名>`），主工作区同一时间只做一件事。
2. 提交只含本任务文件：`git commit -- <路径>`；`git status` 里别人的改动一律不碰、不还原。
3. 生成文件不手改：`docs/CODE_MAP.md`（`npm run map`）、`public/pack-manifest.json`、`apps/*/app-pack`。
4. 夜间产物只留本机不进库：`docs/perf/nightly/`、`docs/perf/runs/`、`docs/links/`（已 gitignore）。
5. 生成文件不写易变数字（行数、时间戳），避免无意义改动和冲突。
