# SeeBible 看到

A mobile-first 3D Bible atlas: TypeScript/Three.js engine, scene cartridges/packs, and native shells.

手机优先的 3D 圣经地图集：TypeScript/Three.js 引擎、场景卡带/包与原生壳。

> This is the **main repository** for this project (migrated 2026-12-27
> from the former private repo, now frozen as the private archive
> `seebible-old`). It contains **code and empty content structure only**:
> person/place datasets, archaeology dossiers, large 3D/map assets (served from R2) and internal docs are excluded and kept private.
> Live site: https://kd.askbible.me — deployment is unchanged (maintainer
> publishes from Mac; this repo does not auto-deploy).
>
> 本仓为本项目的**主仓**（2026-12-27 自原私有仓迁移，原仓已冻结为
> 私有归档 `seebible-old`）。本仓**只含代码与空内容结构**：
> 人物/地点数据集、考古档案、大体积 3D/地图资产（经 R2 分发）与内部文档已排除并保留私有。
> 线上站点：https://kd.askbible.me；部署路线不变（维护者 Mac 直传，
> 本仓不自动部署）。

## Run / 运行

`npm install && npx vite` (Vite). Note: the private data layer (`src/data` datasets, `public/data` packs, large 3D/map assets) is excluded, so the full app needs your own data to run end-to-end; CI syntax/type-checks the code that is included. Native shells under `apps/`.

`npm install && npx vite`（Vite）。注意：私有数据层（`src/data` 数据集、`public/data` 数据包、大体积 3D/地图资产）已排除，完整运行需自备数据；CI 对已包含代码做语法/类型检查。原生壳在 `apps/`。

## Content & copyright / 内容与版权

**Person/place datasets and large assets are not included.** Datasets whose provenance could not be verified as fully self-owned, plus large 3D/map asset packs, are excluded. Only engine/app code and empty data structure are open-sourced. Any Bible text, map data or imagery you load at runtime remains under its own rights holders' terms.

**本仓不含人物/地点数据集与大资产。**来源无法确认为完全自有的数据集、以及大体积 3D/地图资产包已排除；开源的只是引擎/应用代码与空数据结构。运行时加载的经文、地图数据或影像仍受各自权利人条款约束。

## License / 许可证

Code is licensed under **AGPL-3.0** — see [LICENSE](LICENSE).
代码以 **AGPL-3.0** 许可证发布，见 [LICENSE](LICENSE)。

## Trademark / 商标

The project name, logos and brand artwork are trademarks of JoshLabs and are
**not** licensed under AGPL-3.0. Forks must use a different name and branding.
项目名称、标志与品牌美术为 JoshLabs 商标，**不在** AGPL-3.0 授权范围内；派生项目须改用其他名称与品牌。

## Contributing / Security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
