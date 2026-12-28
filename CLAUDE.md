# CLAUDE.md — 圣经世界

请先阅读 [AGENTS.md](AGENTS.md) 与 [docs/HANDOFF.md](docs/HANDOFF.md)，严格遵循项目定位、圣经考据门禁与 `~/Desktop/APP/CLAUDE.md` 通用工程准则（做完通过门禁即自动提交、推送 `main` 并部署上线）。

动代码前先读 [docs/OWNERSHIP.md](docs/OWNERSHIP.md)（目录归属、依赖方向、并行守则）。

云端发布（Cloudflare 自动构建、`npm run cf:build`、发布后实测）见 [docs/CLOUD-DEPLOY.md](docs/CLOUD-DEPLOY.md)。

发布与测试按影响范围（D-581）：只上线改动处、只测受影响部分，全量回归仅限大改动/公共代码/数据结构/登录/付费/JOSHUA 点名；商店提审、动钱、权限登录、删数据改库结构仍先问 JOSHUA。见 AGENTS.md 第 9a 条。
