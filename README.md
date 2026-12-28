# SeeBible 看到 · 圣经世界

手机优先的 3D 圣经地图集：TypeScript/Three.js 引擎、场景卡带/包、考古博物馆、宇宙之旅与 iOS/Android 原生壳。线上站点：https://kd.askbible.me

A mobile-first 3D Bible atlas: TypeScript/Three.js engine, scene packs, archaeology museum, cosmic journey, and native shells. Live site: https://kd.askbible.me

> **全公开定版（2026-12-28，维护者决定）**：本仓为唯一主仓，产品全量公开——代码、人物/地点数据集、考古档案、内部文档（HANDOFF/DECISIONS 等）全部在本仓。大体积 3D/地图/音频资产经 R2 分发并登记在 `assets-manifest.json`，不塞进 git。原私有仓 `seebible-old` 已冻结为归档与回滚源，不再提交新工作。部署：推 `main` 不上线，快进 `cloud-release` 触发 Cloudflare Workers Builds（`npm run cf:build` + `npx wrangler deploy`），见 [docs/CLOUD-DEPLOY.md](docs/CLOUD-DEPLOY.md)。
>
> **Fully public (maintainer decision, 2026-12-28)**: this is the single main repository with the full product — code, datasets, archaeology dossiers and internal docs. Large 3D/map/audio assets are served from R2 and registered in `assets-manifest.json`. The former private repo `seebible-old` is a frozen archive/rollback source. Deployment: fast-forward `cloud-release` to trigger Cloudflare Workers Builds; see docs/CLOUD-DEPLOY.md.

## Run / 运行

`npm install && npx vite`（Vite）。构建与门禁：`npm run build`（含 fast 门禁、考据门禁、体积预算）；发布流程见 docs/CLOUD-DEPLOY.md 第零节，进度与交接见 [docs/HANDOFF.md](docs/HANDOFF.md)，决策见 [docs/DECISIONS.md](docs/DECISIONS.md)。

## Content & copyright / 内容与版权

第三方材料保留各自署名与授权：博物馆图片来源见 `docs/MUSEUM-IMAGE-SOURCES.md` 与 `docs/art-records/museum-images-sources.json`，考古来源与照片授权见 `docs/sources-frozen/*/photo-licenses.json` 及各 manifest，宇宙素材署名见 `public/data/packs/cosmos/`。经文、地图数据与影像仍受各自权利人条款约束；本仓公开不等于转授第三方权利。

Third-party material keeps its own attribution and licence (see the source records above). Publishing this repo does not relicense third-party rights.

## License / 许可证

Code is licensed under **AGPL-3.0** — see [LICENSE](LICENSE). 代码以 **AGPL-3.0** 发布。项目名称、标志与品牌美术为 JoshLabs 商标，不在 AGPL-3.0 授权范围内；派生项目须改用其他名称与品牌。

## Contributing / Security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
