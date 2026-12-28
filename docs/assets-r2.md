# 大文件放 R2，不进 Git

仓库当前版本 434 MB 里，`public/` 媒体占了九成（精灵图、资产库瓦片、横幅、
博物馆图、音频、GLB 模型、DEM 图），克隆和云端构建都慢。
从 2026-12-25 仓库瘦身起，这批媒体改存 Cloudflare R2 公开桶 `joshlabs-releases`
（本项目安卓包与宇宙照片本来就用这个桶），
key 规则 `seebible/repo-assets/<原路径>`，
公开地址 `https://dl.askbible.me/seebible/repo-assets/<原路径>`。
仓库里只留清单 `assets-manifest.json`（路径、R2 key、SHA-256、大小、批次），
共 8,417 个文件、382.09 MB；仓库当前版本预计从 434 MB 降到约 55 MB。

## 为什么是构建时拉回，不是运行时改走 R2 域名

站内媒体 URL 全是同源相对路径（`/sprites/...`、`/assetlib/...`），
没有可配置的媒体 base；Service Worker 离线缓存、Core/DLC 离线包清单、
iOS/Android 壳的 PackStore 都按同源路径工作。运行时改域名要同时改这四处，
风险大且没有回滚开关。所以沿用 AskBible 已验证的做法：
构建/开发前把文件拉回 `public/` 原路径，线上 URL、离线包、原生壳全部不变。

代价：冷启动（新克隆、Cloudflare Workers Builds 每次构建）要下载约 382 MB、
8,417 个文件（并发 24，R2 出口免费，主要是时间）。
本地文件拉回后常驻工作区（被 `.gitignore` 忽略），后续凭本地状态文件
`.assets-fetch-state.json`（同样被忽略）快速跳过，不再下载、也不全量哈希。
本地文件若与清单不一致（刚重新生成的图还没上传），fetch 只警告、绝不覆盖；
`--check` 则做全量哈希校验并报错。

## 本地需要原文件时

```bash
npm run assets:fetch                              # 拉全部，哈希一致的自动跳过
node scripts/fetch-assets.mjs --batch public-sprites
node scripts/fetch-assets.mjs --check             # 只校验本地是否齐全
```

入口已接好：`npm run dev` 与 `npm run fast`（含 `check`）最前面先跑 fetch；
`npm run build` 走 `fast`，所以 `cf:build`（Cloudflare 自动发布）、
`deploy`、安卓/iOS 打包（都先 `build`）自动覆盖。
直接跑单个门禁脚本（不经 npm 入口）前，先跑一次 `npm run assets:fetch`。

拉回的文件已被 `.gitignore` 忽略，不要强行提交。

## 新增/修改大文件流程

1. 文件放回原路径，算好 SHA-256 和大小，把条目加进 `assets-manifest.json`（写清 batch）。
2. `npm run assets:upload -- --batch <批次>` 上传到 R2 并回读校验
   （需要 `CLOUDFLARE_API_TOKEN` 或 `~/.config/cloudflare/token`
   或 `~/Desktop/APP/00/cloudflare/token`；脚本不打印 token）。
   Cloudflare API 有速率上限，大批新增请分批跑，不要一次全量重传。
3. 确认 `.gitignore` 已覆盖该路径（媒体目录已按扩展名整批忽略；
   新目录要补一行）。
4. 提交只带清单、脚本、忽略规则和引用它的代码，不带文件本体。
   **注意**：只把新图放进本地 `public/` 而不更新清单、不上传，
   本地能跑、云端构建会缺图——清单和上传是提交的一部分，不是可选项。

## 本批搬了什么（2026-12-25）

| 批次 | 目录 | 文件 | 大小 |
|---|---|---:|---:|
| public-sprites | `public/sprites/` webp/ktx2 | 1,687 | 99.55 MB |
| public-assetlib | `public/assetlib/` webp/ktx2（json 目录保留） | 4,761 | 83.53 MB |
| public-banners | `public/banners/` webp | 336 | 48.25 MB |
| public-audio | `public/audio-bank/` + `public/audio/` m4a | 166 | 41.78 MB |
| public-museum | `public/museum-refs/` + `public/museum-thumbs/` webp | 941 | 37.29 MB |
| public-models | `public/models/` glb | 64 | 34.20 MB |
| public-route-shots | `public/route-shots/` webp（json 保留） | 236 | 11.42 MB |
| public-dem | `public/dem/` + `public/dem-tiles/` | 140 | 10.42 MB |
| public-covers | `public/covers/` webp | 66 | 5.31 MB |
| public-cosmic-textures | `public/cosmic/` + `public/textures/` | 18 | 1.99 MB |
| store-screenshots | `apps/seebible-ios/store-assets/` png | 2 | 8.34 MB |

未搬：`public/data/`（1,496 个 json、26.75 MB，分幕剧本等活跃编辑真源）、
`public/assetlib/` 的 json 目录（3.36 MB）、`public/basis/` KTX2 解码器、
字体、站点图标、SW 与 `_headers`、`docs/` 图片（单张都小）、
iOS AppIcon 与安卓启动图标（原生构建直接用）。
回滚就是 revert 对应 PR，文件在 R2 和 Git 历史里都有。
