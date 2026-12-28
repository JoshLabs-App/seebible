# 云端开发 + Cloudflare 自动构建发布（通用模板）

适用：一个 Cloudflare Worker（含静态资源）项目，代码在 GitHub，开发在云端会话里做，`cloud-release` 分支一更新就由 Cloudflare 自己构建并上线（2026-12-12 JOSHUA 定，后台已按此连接；推 `main` 不会上线）。钥匙（Cloudflare API 令牌）只在 Cloudflare 里，不进仓库、不进云端会话。
**2026-12-19 起（D-552）**：`cloud-release` 由本机手动快进，GitHub 的「合并后上线」工作流已停用；标准步骤见下面第零节。
照抄时把下文的「项目名 / 域名」换成自己的即可。本项目：Worker `kandao-web`，站点 `kd.askbible.me`，仓库 `JoshLabs-App/seebible`。

## 零、本机上线标准步骤（2026-12-19 起唯一的上线方式，D-552）

GitHub 上「合并后上线」已停用，合并 PR 不会自己上线。每次上线都由做这件事的会话在本机执行下面四步（本机只发一条推送，构建和发布仍在 Cloudflare 上跑，本机不需要 Cloudflare 令牌）：

```sh
# 1. 改动已合进 main、本机 npm run build 通过之后（不等剧本和测速，D-577）：先记下线上现在的编号，再把发布分支快进到 main（只快进，绝不加 --force）
m=https://kd.askbible.me/pack-manifest.json
no() { curl -s "$m" | sed -n 's/.*"releaseNo": *\([0-9]*\).*/\1/p'; }
old=$(no)
git fetch origin
git push origin origin/main:refs/heads/cloud-release

# 2. 等 Cloudflare 构建发布完（通常几分钟）：线上编号变了就是发出去了，最多等 20 分钟
for i in $(seq 80); do sleep 15; new=$(no); [ -n "$new" ] && [ "$new" != "$old" ] && break; done; echo "V$old -> V$new"

# 3. 发布后实测（探活、安卓包、网址落地、速度与溢出、热更包），失败立刻修并重发
npm run postdeploy:verify -- --expect-release "$new"

# 4. 上线后按影响范围补测（D-577 + D-581）：小改只测受影响的页面/剧本（test:flows:dist -- --only <剧本>、check:ship -- --page <页面>）；
#    大改动、动了公共代码/数据结构/登录/付费、或 JOSHUA 点名时才跑下面两条全套，全过后提交它写出的 .ship-pass.json
# 4. 上线后补跑（D-577）：全部流程剧本、完整的速度与溢出；全过后提交它写出的 .ship-pass.json
npm run test:flows:dist
npm run check:ship
```

- **按影响范围测**（D-581，JOSHUA 2026-12-24）：改哪里只上线哪里，只测本次影响的部分；测出问题只修这一处、重发、只重测这一处；全量回归只在大改动、动了公共代码/数据结构/登录/付费或 JOSHUA 点名时跑。商店提审、动钱、权限和登录、删数据或改库结构仍先问 JOSHUA。
- **先上线、后检查**（D-577，JOSHUA 2026-12-24）：构建没过仍然不发；流程剧本、速度、溢出在上线后跑，不再需要通过标记或 `Ship-Gate-Exempt` 才能上线。第 4 步没过：说清哪一项、影响什么，建议修好再发，还是退回上一版（影响用户使用就先退回）。
- 第 1 步被拒绝（non-fast-forward）：说明 `cloud-release` 上有 `main` 没有的提交，停下查清，不强推。
- 第 2 步 20 分钟编号没变：构建没过或没触发，线上保持旧版。到 Cloudflare 后台该 Worker 的 Builds 页看日志，修好合进 `main` 后重做第 1 步。只改 `docs/` 或 `.md` 的提交 Cloudflare 也会重新构建一次，站点内容不变，可以不推。
- 第 3 步速度那几项要在本机空闲时测才可信（负载高、网络抖时数字会虚高，见 O-58）；别的项目不受影响。
- 备用：Cloudflare 构建出故障或要紧急发版时，本机 `npm run deploy`（本机完整构建 + 全部门禁 + `wrangler deploy`，需要本机已登录 Cloudflare）。
- 恢复自动上线：见 `.github/workflows/release.yml` 文件头（先解决 GitHub 账户付款问题，再 `gh workflow enable release.yml -R JoshLabs-App/seebible`）。

## 一、Cloudflare 构建机的事实（官方文档核对于 2026-12-12，抄去别的项目前请再对一遍）

来源：developers.cloudflare.com/workers/ci-cd/builds/（含 build-image、limits-and-pricing、configuration 子页）。

| 项 | 内容 |
|---|---|
| 默认工具 | Node 24.22.1（另预装 22.23.4）、Python 3.14.8、npm 10.9.2、Go、Ruby、Bun、Hugo 等 |
| 钉版本 | 环境变量 `NODE_VERSION`、`PYTHON_VERSION`，或根目录放 `.nvmrc` / `.node-version` / `.python-version`；npm 版本只能靠 `package.json` 的 `packageManager` |
| 浏览器 | 文档未列 Chromium / Chrome，当作没有；需要真浏览器的检查不要放进构建命令 |
| Android 工具链 | 没有（无 JDK / Android SDK 说明），APK 打包不能在这里做 |
| Python 库 | 只有 Python 与 pip，文档没列 numpy / Pillow，当作没有；本项目门禁要用，由 `cf:build` 第一步按 `scripts/requirements-build.txt` 装（D-393） |
| 单次构建时长 | 20 分钟（免费与付费相同） |
| 免费额度 | 每月 3,000 构建分钟，同时 1 个构建，2 vCPU / 8 GB；付费版 6,000 分钟（超出 0.005 美元每分钟）、同时 6 个、4 vCPU |
| 环境变量 | 「构建变量与密钥」只在构建 / 部署 / 预览命令里可读，运行时的 Worker 读不到；标为密钥会在日志里打码；自动注入 `CI`、`WORKERS_CI`、`WORKERS_CI_BUILD_UUID`、`WORKERS_CI_COMMIT_SHA`、`WORKERS_CI_BRANCH` |
| 部署令牌 | 默认由 Cloudflare 自动生成并复用（只支持用户令牌），不用手填 |
| 日志保留 | 90 天 |
| 克隆深度 | 文档没写，按可能是浅克隆处理：凡依赖 git 历史的脚本先 `git fetch --unshallow` |

## 二、Cloudflare 后台要填的每一项

位置：Workers & Pages，选中 Worker，Settings，Builds，Connect（连接 Git 仓库）。

1. Git 仓库：GitHub，选 `JoshLabs-App/seebible`（先在 GitHub 给 Cloudflare Workers Builds 应用授权该仓库）。
2. Worker 名称：必须与 `wrangler.toml` 里的 `name` 完全一致（本项目 `kandao-web`），否则构建直接失败。
3. 生产分支（Git branch）：`cloud-release`。不用 `main`：本机提交会自动推 `main`，一周 300 多次，会用完构建额度。
4. 根目录（Root directory）：留空（仓库根目录；单仓库多项目才填子目录）。
5. 构建命令（Build command）：`npm run cf:build`
6. 部署命令（Deploy command）：`npx wrangler deploy`
7. 非生产分支预览（Non-production branch builds）：推荐关闭。本项目的开发规矩是直接推 `main`，预览会白白消耗每月 3,000 分钟且同时只能 1 个构建，会让正式发布排队。要开的话，把预览命令保持默认 `npx wrangler versions upload`（只产出版本地址，不影响线上）。
8. 构建变量与密钥（Build variables and secrets）：
   - 必填：无。发布编号脚本只读公开的 `https://kd.askbible.me/pack-manifest.json`。
   - 不用填 `NODE_VERSION`：仓库根目录 `.node-version` 已钉 Node 22（D-393）。
   - 选填：`SEEBIBLE_MANIFEST_URL`（读取线上清单的备用地址）。
   - 不要往里放任何账号密钥、API 令牌。
9. 构建监视路径（Build watch paths）：保持默认（全仓库）。
10. 域名：由 `wrangler.toml` 的 `routes`（custom_domain）在部署时自动绑定，后台不用另配。

## 三、构建命令与发布后实测怎么分工

构建命令只放 Cloudflare 构建机上跑得了的东西（Node、无浏览器、无 Android）；跑不了的移到「发布后实测」。

`npm run cf:build` 依次做：
0. `node scripts/ensure-build-python.mjs`：门禁要 numpy / Pillow，构建机缺就按 `scripts/requirements-build.txt` 装（只在 `WORKERS_CI` / `CI` 下装，本机缺库只报错不动本机）；
1. `node scripts/next-release-no.mjs` 算发布编号（见下）；
2. `npm run build`：`fast` 全部门禁、博物馆分包、章节索引、`vite build`、体积预算、包清单、代码地图；
3. `npm run check:gate-lock`（历史考据防削弱锁；`check:ship` 里本来就会跑它，所以云端补在这里）。

不再在 `cf:build` 中打包或搬运 APK：安卓安装包独立托管在 Cloudflare R2 公开桶（见第五节），`wrangler deploy` 替换网页静态资产不会影响安卓下载，也彻底解除 Workers Static Assets 单文件 25MiB 限制。

没有放进构建命令、改成发布后跑的：

| 检查 | 为什么构建机跑不了 | 谁、何时跑 |
|---|---|---|
| `check:deeplink`（网址落地） | 需要装了 Playwright 的 Python 和浏览器 | 部署后由 `npm run postdeploy:verify` 对线上站点跑 |
| `check:ship`（打开速度 + 版面溢出） | 需要真 Chrome（D-392：已改为发布后补测） | `npm run postdeploy:verify` 末尾自动对线上跑 `check-ship --base https://kd.askbible.me`；也可单独 `npm run check:ship -- --base https://kd.askbible.me`（不带 `--base` 仍测本地 dist，本机 `npm run deploy` 照旧先测）。超标则立即修，修不动停下报 JOSHUA，不得改上限（见 SHIP-GATE.md）。没有 Chrome 的环境加 `--skip-speed`，由本机补测 |
| APK 打包与上传（`apk:publish`） | 需要 JDK / Android SDK 和签名钥匙 | 与网页发布彻底解耦：仅当需要发安卓新壳时在本机跑 `npm run apk:publish` 上传到 Cloudflare R2 公开桶；日常网页/热更由 `cloud-release` 自动发，装好的壳按热更包自动更新到最新 |

`postdeploy:verify` 内容：线上 `/healthz.txt` 与 `/pack-manifest.json` 可读且发布编号合法；R2 安卓公开直链与旧路径 `/downloads/seebible-android.apk`（302 跳转至 R2）可达且 `Content-Type` 与体积合法（`--skip-apk` 可跳过）；手机 / 电脑速度与溢出补测（`check-ship --base` 线上）；网址落地门禁（找不到 Playwright 的 Python 则警告跳过，可用环境变量 `PLAYWRIGHT_PYTHON` 指定）。可加 `-- --expect-release N` 校验线上编号等于刚发的号。

时机：推 `cloud-release` 后等 Cloudflare 构建完成（后台 Builds 页或 GitHub 提交上的状态点变绿，通常几分钟），再跑。失败要立刻修并重发，不要留着不管。

## 四、发布编号怎么保证不倒退

`scripts/next-release-no.mjs` 取 `max(线上 pack-manifest.json 的 releaseNo + 1, 400 + git 提交总数)`：
- 线上可读：线上号加一，提交数只是下限，防止清单被误回滚时编号倒退；
- 线上读不到（重试 3 次仍失败）：直接失败、不发布，宁可不发也不重置编号；
- 构建机若是浅克隆，脚本先 `git fetch --unshallow` 再数提交；补不全就只用线上号；
- 不读任何本机文件或 git tag，本机 `npm run deploy` 和 Cloudflare 构建走同一套规则。
照抄到别的项目时，把 `400` 改成「当前线上号减当前提交数再往下取整」，保证保底号低于线上号。

## 五、安卓 APK 托管标准方案（Cloudflare R2 公开桶，跨项目通用）

适用：所有私有 GitHub 仓库项目（不再依赖 GitHub Releases，也不把 APK 塞进 Worker 静态资源目录，免受 25MiB 单文件上限影响）。全系列项目统一共用一个 Cloudflare R2 公开桶，仍在免费额度内（账户级 10 GB 存储 / 每月 1,000 万次读 / 零出口流量费）。

### 1. 统一基础设施与路径约定
- **共享公开桶**：`joshlabs-releases`（已开通公开读 CORS `*`，支持 `GET` / `HEAD` / `Range` 断点续传）。
- **公开自定义域名**：`https://dl.askbible.me`（圣经矩阵项目共用；非圣经项目可共用或在同一桶另绑自有域如 `dl.joshlabs.app`）。
- **按项目隔离的对象布局**（把 `<app>` 换成各项目短名，如 `seebible`）：
  | 对象路径 | 用途 | Cache-Control |
  |---|---|---|
  | `<app>/android/<app>-android.apk` | 固定最新稳定版直链（供下载页、App 设置页与旧链跳转） | `public, max-age=300, must-revalidate`（5 分钟短缓存 + ETag 强校验，发新版无需清缓存） |
  | `<app>/android/<app>-v<versionName>-b<versionCode>.apk` | 不可变版本归档快照（便于核验、回溯、定向发测试链接） | `public, max-age=31536000, immutable` |
  | `<app>/android/latest.json` | 最新版本元数据（`versionName` / `versionCode` / `size` / `sha256` / `url` / `versionedUrl` / `updatedAt`） | `no-store, no-cache, must-revalidate` |
- **必设下载响应头**：上传 APK 时写入 `Content-Type: application/vnd.android.package-archive` 与 `Content-Disposition: attachment; filename="<Product>-Android.apk"`，确保手机与桌面浏览器点击直链即触发下载并保存规范文件名。

### 2. 发版与解耦规矩
- **日常发网页与热更**：推送 `cloud-release` 分支触发 Cloudflare Workers Builds（`npm run cf:build`），全程不碰 APK、不依赖本机 Android 工具链。
- **更新安卓新壳（本机独立执行）**：
  - 完整构建网页包 + 打正式签名 APK + 上传 R2 + 公网探活：`npm run apk:publish`
  - 复用当前 `dist/` 打 APK 并上传：`npm run apk:publish -- --skip-build`
  - 直接校验并上传现成正式签名 APK：`npm run apk:publish -- --apk /path/to/app-release.apk`
  - 演练校验不写入 R2：`npm run apk:publish -- --dry-run`
- **凭据安全**：上传脚本 `scripts/publish-android-apk-r2.mjs` 仅在本机从 `CLOUDFLARE_API_TOKEN` 环境变量或 `~/.config/cloudflare/token` 读取令牌，**严禁将任何 token、密钥或 `.env` 提交进 Git 或放进云端构建变量**。
- **旧链兼容**：若项目历史上对外发过同域 `/downloads/<app>-android.apk`，在 Worker 中对该路径返回 `302` 指向 `https://dl.askbible.me/<app>/android/<app>-android.apk`（并在 `wrangler.toml` 的 `run_worker_first` 加入 `"/downloads/*"`），外部书签永不 404。

### 3. 推广到其余项目的 4 步照抄清单
1. 直接复用已有桶 `joshlabs-releases` 与公开域 `https://dl.askbible.me`（无需重复建桶），确定本项目短名 `<app>`；
2. 拷贝 `scripts/publish-android-apk-r2.mjs`，修改顶部 `PREFIX`、`LATEST_OBJECT_NAME`、`DOWNLOAD_FILENAME` 与 `DEFAULT_APK`，在 `package.json` 加 `"apk:publish": "node scripts/publish-android-apk-r2.mjs"`；
3. 将官网下载页与前端设置页 APK 链接统一指向 `https://dl.askbible.me/<app>/android/<app>-android.apk`（若存在旧路径，在 Worker 加 302 跳转），同时从 `cf:build` / `deploy` 移除 APK 打包或旧包搬运逻辑；
4. 本机跑一次 `npm run apk:publish` 完成首批上传，并在 `postdeploy:verify` 中校验该直链返回 HTTP 200、`application/vnd.android.package-archive` 与正常体积。

## 六、云端会话开发规矩

1. 一个会话只做一件事，开工先读 `docs/HANDOFF.md`，收工更新它（做了什么、下一步、踩的坑），再提交。
2. 只有门禁全过才推 `main`：`npm run fast` 全绿；改了构建、体积、门禁相关的再跑 `npm run build`。
3. 推之前 `git pull --rebase origin main`，有冲突先解决再跑门禁，不要强推。
4. 推 `cloud-release` 即上线（GitHub 不再代推，D-552；完整三步见第零节）：改动合进 `main` 且门禁全过后，执行 `git push origin origin/main:refs/heads/cloud-release`（只快进，禁止强推），Cloudflare 就自动构建并 `wrangler deploy`。只推 `main` 不会上线。
5. 构建命令失败（门禁、预算、发布编号读不到）等于没发布，线上保持旧版；到 Cloudflare 后台 Builds 页看日志，修好再推。
6. 云端会话里不执行真正的 `wrangler deploy`，也不保存任何 Cloudflare 令牌；本机 `npm run deploy` 只作备用（Cloudflare 故障或紧急回滚时用），安卓新壳独立走本机 `npm run apk:publish`。
7. 回滚：Cloudflare 后台 Deployments 里选上一个版本回滚，再在 `main` 上修正后推 `cloud-release` 重发。

## 七、已知限制（本项目）

- 体积预算（已解决，D-392，2026-12-12）：此前 `personAssets` 在 Linux x86 上 gzip 30.3KB 超 30KB 单块上限（zlib 跨架构约 1 percent 差异）。JOSHUA 定「门禁不放宽」，已把人物立牌数据按时代拆成 `personSpritesOld` / `personSpritesNew` 两块（`vite.config.ts` 的 `manualChunks`），personAssets 本体降到约 5KB、两块各约 11KB / 16KB，Linux 与 Mac 都有大于 10KB 的余量；`budget.config.json` 与 `check-budget.mjs` 未改，也没有折算系数。
- 每晚速度体检 `scripts/speed-check.mjs` 测线上 `kd.askbible.me`，上限读 `scripts/ship-gate.config.json`（首屏画面 = lcpMs，手机瓦片就绪 = 手机 readyMs），与 `check:ship` 同一份。
- 安卓包下载（已落地，2026-12-13）：已迁移至 Cloudflare R2 公开桶 `joshlabs-releases`（`https://dl.askbible.me/seebible/android/seebible-android.apk`），旧路径 `/downloads/seebible-android.apk` 由 Worker 302 跳转兼容，见第五节。

## 八、推广进度（全 APP 项目，盘点于 2026-12-12，2026-12-13 批量接通）

JOSHUA 2026-12-12 定：所有项目改为云端开发，发布走 Cloudflare Workers Builds（Cloudflare 连 GitHub，发布分支一更新自动构建上线，钥匙不出 Cloudflare）。本节是 `~/Desktop/APP` 下全部 42 份 wrangler 配置的接通状态。

### 1. 怎么用接口接（以后新项目照做）

- 令牌：`~/Desktop/APP/00/cloudflare/builds-token`（Workers Builds Configuration Edit + Workers Scripts Edit，JOSHUA 2026-12-13 建），不进任何仓库。
- 接口（账户 `652050e08d4a384c7cbe975ea02fb52c`）：`PUT /builds/repos/connections`（`provider_account_id` 272938773 即 `JoshLabs-App`，`repo_id` 用 `gh api repos/JoshLabs-App/<仓库> --jq .id`）得 `repo_connection_uuid`；`POST /builds/triggers`（`external_script_id` 是 Worker 的 tag，从 `GET /workers/scripts` 取，不是 Worker 名；`build_token_uuid` 复用账户已有的 `3ee24a9a-...`）；查构建 `GET /builds/workers/<tag>/builds`，读日志 `GET /builds/builds/<build_uuid>/logs`，手动重跑 `POST /builds/triggers/<trigger_uuid>/builds`（body `{"branch":"cloud-release"}`），改设置 `PATCH /builds/triggers/<trigger_uuid>`，构建变量 `PATCH /builds/triggers/<trigger_uuid>/environment_variables`。
- 统一做法：生产分支 `cloud-release`（推 `main` 不上线），根目录填 Worker 所在子目录，部署命令 `npx wrangler deploy`；仓库第一次建 `cloud-release`（从 `main` 建）就会自动触发一次构建。
- 踩过的坑：根目录下没有 `package.json` 的 Worker，构建机会往上找到仓库根的锁文件去 `npm ci`，根锁文件与本机 npm 11 生成的不一致就失败（05JoshMoney），这类纯 Worker 加构建变量 `SKIP_DEPENDENCY_INSTALL=1`；同一目录往上有别的 wrangler 配置时要写死 `-c wrangler.toml`（03听到 men-video 曾误读根目录的 Pages 配置）。

### 2. 已接通

线上探活写的是健康页；没有健康页的 API 类 Worker 以「最新一次部署时间等于本次构建时间」核对，并记录根路径应答码（404 / 400 是业务层应答，说明 Worker 在跑）。

| 项目 | 仓库 | Worker | 分支 / 根目录 | 最近构建 | 线上探活 |
|---|---|---|---|---|---|
| 圣经世界 | `seebible` | `kandao-web` | `cloud-release` / 根 | 2026-12-13 02:40 UTC 成功（00:48 那次失败已被修好） | `kd.askbible.me/healthz.txt` 200 |
| 别学英语 | `unlearn` | `unlearn-english-web` | `cloud-release` / 根 | 2026-12-12 成功 | `unlearn.joshlabs.app` 200 |
| 圣经游戏 | `bible-game` | `genesis-sinai` | `cloud-release` / 根 | 2026-12-12 成功 | 无自定义域 |
| 00Bibi | `joshlabs-feedback` | `joshlabs-feedback` | `cloud-release` / 根 | 2026-12-12 成功 | `feedback.joshlabs.app` 200 |
| 00神学课 | `shenxue` | `shenxue-web` | `cloud-release` / `web` | 已连（别的会话接的），还没有构建记录 | `sx.askbible.me` 200（本机或 Actions 发布的版本） |
| JoshBox | `joshbox` | `joshbox-sync` | `cloud-release` / `SyncWorker` | 2026-12-13 02:44 成功 | `/v1/health` 200 |
| 01TovCore | `01worship` | `tovcore-report-digest`、`tovcore-reco`、`tovcore-sync`、`tovcore-tv-relay` | `cloud-release` / `workers/<名>` | 2026-12-13 02:45 四个都成功 | reco、sync `/health` 200；report-digest、tv-relay 部署时间核对一致，workers.dev 根路径 404 |
| 02JoshKitchen | `joshkitchen` | `joshkitchen-form-mailer`、`radar-gateway` | `cloud-release` / `workers/public-inbox`、`workers/radar` | 2026-12-13 02:45 成功 | form-mailer workers.dev 200；radar 部署时间核对一致，根路径 404 |
| 03听到 | `my-class` | `my-class-men-video`、`tingdao-audio-cache`、`tingdao-sync` | `cloud-release` / `workers/<名>` | 2026-12-13 成功（men-video 第一次误读根配置失败，改 `-c wrangler.toml` 后重跑成功） | `tingdao-sync /health` 200；audio-cache、men-video 部署时间核对一致，根路径 404 |
| 05JoshMoney | `joshmoney` | `joshmoney-receipts` | `cloud-release` / `workers/joshmoney-receipts`，`SKIP_DEPENDENCY_INSTALL=1` | 2026-12-13 02:48 成功（第一次因根锁文件失败） | 部署时间核对一致，workers.dev 根路径 400 |
| 01AskBible | `askbibleme` | `askbible-sync`、`askbible-site-proxy`、`askbible-hub` | `cloud-release` / `workers/<名>` | 2026-12-13 02:45 三个都成功 | `sync.askbible.me/healthz.txt` 200，`askbible.me` 200；site-proxy 的 `askbible-site.joshlabs.app` 域名解析不到（接通前就这样），workers.dev 404 |
| 01查到 | `cha-dao` | `chadao-bible` | `cloud-release` / `worker` | 2026-12-13 02:45 成功 | `chadao-bible.joshlabs.app` 200 |
| 07CabinetX | `cabinet-x-lite` | `cabinetx-lite`、`cabinetx-studio`、`cabinetx-lumi` | `main` / 根，部署 `node scripts/publish-lite.mjs --channel <名>`，监视路径只限 `.cf-deploy-hook-only/**`（项目自己的设计：只由 deploy hook 或手动构建触发） | 补了锁文件（`bedc3c2`，studio 自 12-08 起因此失败）和构建机跳过速度门禁（`2c40b3e`）后，lumi 2026-12-13 02:52 手动构建成功 | `cabinetx.app` 200、`cabinetx.app/lumi/` 200 |
| 01榴莲英语 | `durian-english` | `durian-english-web` | `cloud-release` / 根，构建 `cd web && npm ci && npm run content:fetch && npm run check && npm run build:cloud`，部署 `cd worker && npm ci && npx wrangler deploy`，`SKIP_DEPENDENCY_INSTALL=1` | 课程同步产物改走 R2（JOSHUA 2026-12-13 定，不进 git）：本机 `npm run content:publish` 传 `joshlabs-releases/durian-english/content/`，云端按 `web/content-pack.json` 下载并校验哈希（提交 `54a4236`）；本机按云端命令构建 bundleId 与线上相同 | `durianenglish.joshlabs.app` 200 |

### 3. 未接通（卡住原因）

| 项目 | Worker | 卡在哪 | 需要谁做什么 |
|---|---|---|---|
| 01AskBible | `askbible-web`（edge） | 本机发布脚本 `scripts/deploy-direct.sh` 要上传热更包到 R2（需令牌）、沿用上一版资源、无头浏览器预渲染与本机 `wrangler dev` 门禁，都跑不进构建机 | 需单独做一个 `cf:build`，把 R2 上传和浏览器门禁拆成发布后步骤（照圣经世界第三节），属较大改造，建议单开任务 |
| 05JoshMoney | `joshmoney-sync` | 线上 `/modules/catalog.json` 发的是 OpenBizBooks 的热更模块（12-02 由别处打包的 `dist/modules` 一起发上去），本仓库没有生成脚本；删 `[assets]` 会让模块下载 404 | 已定（2026-12-13）：不删，跟 OpenBizBooks 一起接，由 OpenBizBooks 的构建产出模块再发 |
| 记帐 OpenBizBooks | `obb-cloud`、`obb-site` | 工作区 100 个未提交改动、本机 main 与远端分叉（领先 1、落后 2），资源目录 `dist/modules`、`dist/site` 要整仓构建 | 等该项目会话收尾、本机与远端对齐后再接 |
| 00电工 | `volt-api` | 已建触发器（`cloud-release` / `worker`），但没建 `cloud-release` 分支、没触发：`worker/src/mcp.ts` 有一处 11-28 未提交改动，而 11-28 17:35 的线上版本很可能带着它，按 `main` 发会把它退回去 | 该项目会话把 `mcp.ts` 改动提交进 `main` 后，从 `main` 建 `cloud-release` 即上线 |
| 00电工 | `volt`（前端） | 发布目录 `tools/volt-deploy` 不在 git 里 | JOSHUA 定是否纳入仓库 |
| 00OpenMotion | `openmotion-install-guide` | 仓库在 `nexu-io` 组织，Worker 不在本账户 | JOSHUA 定是否纳入 |

不纳入推广：`haoshifu-notify`、`haoshifu-photos`（暂时不用）；`shouwang` 两份（不是 git 仓库，其一是备份）；`tovcore-v2-gateway`（存档旧件）；`02JoshKitchen/.worktrees` 两份（工作树重复）；`yingwen-media`（不是 git 仓库）；`01查到/cd-site` 的 `chadao` 与 `01TovCore/web`、`03听到` 根目录配置（这些 Worker 不在本账户 Workers 列表里）。

### 4. 安卓包托管现状（第五节标准）

| 项目 | 现在的直链 | 状态 |
|---|---|---|
| 圣经世界 | `dl.askbible.me/seebible/android/seebible-android.apk` | 已在 `joshlabs-releases`，200，7.1MB |
| 01查到 | `chadao-media.askbible.me/...`（R2）与 `cd.askbible.me/downloads/...`（Worker 静态资源，24.8MB） | 网站链接要统一到 R2 直链；Worker 资源那份接近 25MiB，下次变大会让部署失败，接 Workers Builds 前必须先迁 |
| 01别学英语 | `unlearn-media.joshlabs.app/releases/android/unlearn-latest.apk` | 已在 R2 公开桶，200，3.4MB，暂不迁 |
| 01榴莲英语 | `durianenglish-media.joshlabs.app/releases/android/...` | 已在 R2 公开桶，200，8.6MB，暂不迁 |
| 03听到 | `td-media.askbible.me/downloads/android/tingdao-latest.apk` | 已在 R2 公开桶，200，12.4MB，暂不迁 |
| 01TovCore | `dl.tovcore.com/downloads/android/tovcore-latest.apk` | 已在 R2 公开桶，200，2.6MB，暂不迁 |
| 记帐 OpenBizBooks | GitHub Releases（`scripts/publish-android.sh`） | 私有仓库时普通用户会 404，需迁 R2 |
| 02JoshKitchen、05JoshMoney、00Bibi、07CabinetX、00电工 | 有打包脚本，没有对外直链（自用或侧载） | 无需迁 |

是否把已在各自 R2 桶的包统一并进 `joshlabs-releases`：收益只是路径统一，没有可靠性提升，推荐不动（待 JOSHUA 定）。

### 5. 决定与剩余待办（JOSHUA 2026-12-13「你帮我决定」，按推荐定）

已定并做完：
- 01榴莲英语：课程同步产物（`web/public/data`、`web/public/assets`、`web/src/content/audioTiming.ts`）改放 R2，云端构建时从 `https://dl.askbible.me/durian-english/content/` 下载并校验，不进 git（JOSHUA 2026-12-13 定，取代当天先入库的做法）；加课流程见该项目 `docs/DECISIONS.md`。
- 07CabinetX：`scripts/perf-gate.mjs` 在 `CI` / `WORKERS_CI` 且缺公用库时直接运行跳过实测，本机发布照常卡；作为模块被引用时行为不变。

已定、等条件：
- 01AskBible `askbible-web`：单开任务做 `cf:build`（R2 热更包上传、沿用上一版资源、浏览器预渲染与门禁拆到发布后），本次不接，避免每次推 `cloud-release` 都失败。
- 05JoshMoney `joshmoney-sync`：不删 `[assets]`，等 OpenBizBooks 接通时一起由它的构建产出模块。
- 00电工 `volt-api`：触发器已建，不替别的会话提交 `worker/src/mcp.ts`；该项目下次会话提交后从 `main` 建 `cloud-release` 即上线。
- 记帐 OpenBizBooks：等该项目工作区收尾、本机与远端对齐后，一起接 `obb-cloud`、`obb-site`、`joshmoney-sync`，并把安卓包迁 `joshlabs-releases`。
- `askbible-site.joshlabs.app`：不删 Worker（本次规矩不删任何部署），按 01AskBible `docs/OPEN-ITEMS.md` 已有条目处理；该域名仍在 `data/endpoints.json` 备用线路里，删之前要先从清单摘掉。
- 01查到 24.8MB APK 在 Worker 静态资源里：下次动查到网站时改指 R2 直链并移除。
