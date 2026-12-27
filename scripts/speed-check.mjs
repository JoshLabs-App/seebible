#!/usr/bin/env node
// 每晚速度体检（JOSHUA 2026-12-04；2026-12-06 升级为真实首屏体验耗时）：由 ~/bin/speed-nightly.mjs 调用；只读线上正式站。
// stdout 最后一行：{"items":[{"name","ms","limit"}]}。公用测法见 ~/bin/speed-lib.mjs。
// D-392：上限不再手写，统一读 scripts/ship-gate.config.json（与 npm run check:ship 同一份，改一处两处一致）。
// 2026-12-16：线上 / 是介绍页，地图在 /web/，测速改测 /web/（D-519）。
// 对应关系：首屏画面 = lcpMs（手机 / 电脑各用自己那档），地图瓦片就绪 = 手机 readyMs，接口 400ms 为独立项。
import { homedir } from 'node:os';
import { readFileSync } from 'node:fs';
const ship = JSON.parse(readFileSync(new URL('./ship-gate.config.json', import.meta.url), 'utf8'));
const L = ship.limits;
const { run } = await import(`${homedir()}/bin/speed-lib.mjs`);
await run(async t => {
  await t.api('首页 HTML 接口', 'https://kd.askbible.me/', { limit: 400 });
  await t.page('手机首屏画面（地图画布）', 'https://kd.askbible.me/web/', {
    limit: L.mobile.lcpMs.limit,
    mobile: true,
    ready: '.seamless-atlas-shell canvas, canvas',
  });
  await t.page('电脑首屏画面（含体验框）', 'https://kd.askbible.me/web/', {
    limit: L.desktop.lcpMs.limit,
    ready: '.platform-gate-screen canvas, iframe.platform-gate-screen',
  });
  // D-519 / O-58：地名短链（迦百农）线上首开，每晚记一次
  await t.page('手机迦百农首屏画面', 'https://kd.askbible.me/capernaum', {
    limit: L.mobile.lcpMs.limit,
    mobile: true,
    ready: '.seamless-atlas-shell canvas, canvas',
  });
  await t.inPage(
    '手机地图瓦片就绪',
    'https://kd.askbible.me/web/?device=phone',
    pg => pg.evaluate(() => new Promise((resolve) => {
      const deadline = Date.now() + 15000;
      const tick = () => {
        const m = window.__seebibleMap;
        if (m && typeof m.loaded === 'function' && m.loaded()) {
          resolve(Math.round(performance.now()));
          return;
        }
        if (Date.now() > deadline) {
          resolve(15000);
          return;
        }
        setTimeout(tick, 50);
      };
      tick();
    })),
    { limit: L.mobile.readyMs.limit },
  );
});
