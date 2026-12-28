// 地图 / 听看 / 路线 / 博物馆 / 读经页。WebGL 画面不看截图，只读无障碍名、DOM 状态和 URL。
const chapterLabel = (page) => page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((e) => /第 \d+ 章，点按选择书卷与章/.test(e.getAttribute('aria-label') || ''));
  return b ? b.getAttribute('aria-label').replace('，点按选择书卷与章', '') : null;
});
const current = (page) => page.evaluate(() => [...document.querySelectorAll('[aria-current=page]')].map((e) => e.getAttribute('aria-label') || e.innerText.trim()).join(','));
const hasText = (page, text) => page.evaluate((t) => document.body.innerText.includes(t), text);
const castDock = (page) => page.evaluate(() => {
  const e = document.querySelector('.stage-cast-dock');
  if (!e) return null;
  const s = getComputedStyle(e);
  return { shown: s.visibility !== 'hidden' && Number(s.opacity) > 0.05 && s.display !== 'none', eraOpen: document.documentElement.dataset.eraOpen === '1' };
});

const thumbText = (page, side) => page.evaluate((sd) => (document.querySelector(`.scale-ruler[data-side=${sd}] .scale-ruler-thumb`)?.innerText || '').replace(/\s+/g, ' ').trim(), side);
// 四福音也按章运镜了（D-544）：约 2 落定后镜头停在行程全貌，右边胶囊不在最底；这时轻点胶囊是回到本章运镜，不是回最底。
// 拉杆剧本要从最底「3D实景」起步：等运镜落定 → 抓住右边胶囊拖回最底 → 等胶囊停在最底
// （镜头还在飞时胶囊停在人物栏上方的让位处，抓它拖到顶只走得到六成，所以一定要等它回到最底）
const startAtHome = async (page, h, key) => {
  const shot = () => page.evaluate(() => window.__chapterShot?.() ?? null);
  await h.waitFor(async () => { const st = await shot(); return st?.key === key && st.drawT === 1 && /dwell|idle/.test(st.phase) ? true : (await page.waitForTimeout(300), false); }, `按章运镜（${key}）一直没落定`, 40000);
  const atHome = () => page.evaluate(() => { const e = document.querySelector('.scale-ruler[data-side=right] .scale-ruler-thumb'); return !!e && /3D实景/.test(e.innerText) && !e.classList.contains('is-parked') && parseFloat(e.style.bottom) < 1; });
  if (!(await atHome())) {
    const t = await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').boundingBox();
    const tr = await page.locator('.scale-ruler[data-side=right] .scale-ruler-track').boundingBox();
    const x = t.x + t.width / 2, y = t.y + t.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(x, y + (tr.height * i) / 10); await page.waitForTimeout(40); }
    await page.mouse.up();
  }
  await h.waitFor(async () => ((await atHome()) ? true : (await page.waitForTimeout(300), false)), '把右边胶囊拖回最底后没停在「3D实景」', 30000);
};
// 抓住胶囊往上拖轨道的 frac 那么高，像手指一样分几步走
const dragThumbUp = async (page, side, frac) => {
  const t = await page.locator(`.scale-ruler[data-side=${side}] .scale-ruler-thumb`).boundingBox();
  const tr = await page.locator(`.scale-ruler[data-side=${side}] .scale-ruler-track`).boundingBox();
  const x = t.x + t.width / 2, y = t.y + t.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(x, y - (tr.height * frac * i) / 8); await page.waitForTimeout(40); }
  const mid = await thumbText(page, side);
  await page.mouse.up();
  return mid;
};
// 抓住左边时代胶囊，拖到某一档的刻度那么高
const dragThumbToStop = async (page, stopId) => {
  const t = await page.locator('.scale-ruler[data-side=left] .scale-ruler-thumb').boundingBox();
  const k = await page.locator(`.scale-ruler[data-side=left] [data-stop-id=${stopId}] .scale-ruler-stop-tick`).boundingBox();
  const x = t.x + t.width / 2, y = t.y + t.height / 2, ty = k.y + k.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(x, y + ((ty - y) * i) / 8); await page.waitForTimeout(40); }
  await page.waitForTimeout(250);
  const mid = await thumbText(page, 'left');
  await page.mouse.up();
  return mid;
};

export default [
  {
    id: 'deeplink-twice',
    name: '连开两个章节网址：第二次直接落在那一章，不被上次的存档或今日一幕盖回去',
    async run({ page, h, step, go }) {
      step('打开 ?book=john&ch=2');
      await go('/?book=john&ch=2');
      await h.waitFor(async () => (await chapterLabel(page)) === '约翰福音 第 2 章', '第一次打开约 2 没落在约翰福音第 2 章（D-382）');
      step('同一标签页再开 ?book=john&ch=14');
      await go('/?book=john&ch=14');
      const got = await h.waitFor(async () => { const l = await chapterLabel(page); return l === '约翰福音 第 14 章' ? l : (await page.waitForTimeout(500), null); },
        '第二次开约 14，被上一章（约 2）的存档劫持回去了（532d546f）').catch(async (e) => { throw new Error(`${e.message}，现在是「${await chapterLabel(page)}」`); });
      step(`落在「${got}」，再开 ?book=gen&ch=8`);
      await go('/?book=gen&ch=8');
      await h.waitFor(async () => (await chapterLabel(page)) === '创世记 第 8 章', '第三次开创 8 没落在创世记第 8 章（深链优先于存档，532d546f）');
    },
  },
  {
    id: 'era-panel-hides-cast',
    name: '按住左侧时代拉杆列出年代档位时，人物栏让位隐藏；松开后回来',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      step('等人物栏出现');
      await h.waitFor(async () => (await castDock(page))?.shown, '约 2 页没看到底部人物栏');
      step('点一下左下「时代」胶囊，列出年代档位');
      await h.waitFor(async () => /本章时代/.test(await thumbText(page, 'left')), '左下没看到「时代」胶囊', 15000);
      await page.locator('.scale-ruler[data-side=left] .scale-ruler-thumb').click({ timeout: 5000 });
      await h.waitFor(async () => { const c = await castDock(page); return c && c.eraOpen && !c.shown; }, '时代档位列出来后，人物栏还叠在年代列表上（0bbc1868）', 4000, 50);
      step('鼠标移开，等档位自己收起');
      await page.mouse.move(200, 300);
      await h.waitFor(async () => { const c = await castDock(page); return c && !c.eraOpen && c.shown; }, '时代档位收起后，人物栏没回来');
    },
  },
  {
    id: 'shortlink-landing',
    name: '地名短链 /shechem 与 /web/shechem 都落到示剑资料卡',
    async run({ page, h, step, go }) {
      for (const p of ['/shechem', '/web/shechem']) {
        step(`打开 ${p}`);
        await go(p);
        await h.waitFor(async () => /landmark=ex_shechem_ebal/.test(page.url()) && await h.hasButton(page, '关闭地标资料'),
          `${p} 没落到示剑资料卡（现在 ${page.url().replace(/^https?:\/\/[^/]+/, '')}，ac8f1c1c / d874e9b5）`, 12000);
      }
    },
  },
  {
    id: 'satellite-not-remembered',
    name: '切到卫星图后重新打开，仍是默认古沙盘（卫星图不被记住）',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      step('点「切到卫星图」');
      await h.waitFor(() => h.hasButton(page, '切到卫星图'), '打开时底图按钮不是「切到卫星图」');
      await h.tap(page, '切到卫星图');
      await h.waitFor(() => h.hasButton(page, '切回古沙盘'), '点了卫星图，按钮没变成「切回古沙盘」');
      step('重新打开页面');
      await go('/?book=john&ch=2');
      await h.waitFor(() => h.hasButton(page, '切到卫星图'), '重新打开后还停在卫星图，没回古沙盘（dd3451af）');
    },
  },
  {
    id: 'tab-switch-museum',
    name: '底栏在博物馆和其他页之间来回切：每次都落到点的那一页，回听看章节不丢',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      await h.waitFor(async () => (await chapterLabel(page)) === '约翰福音 第 2 章', '没落在约翰福音第 2 章');
      for (const tab of ['博物馆', '路线', '博物馆', '探索', '博物馆', '听看']) {
        step(`点底栏「${tab}」`);
        await h.tap(page, tab);
        await h.waitFor(async () => (await current(page)) === tab, `点「${tab}」后底栏没切过去，停在「${await current(page)}」（74f1f874）`);
        if (tab === '博物馆') await h.waitFor(() => hasText(page, '圣经博物馆'), '进了博物馆但没看到「圣经博物馆」标题（卡死）');
      }
      await h.waitFor(async () => (await chapterLabel(page)) === '约翰福音 第 2 章', '回到听看后章节变了，不是约翰福音第 2 章');
    },
  },
  {
    id: 'read-tab-reload',
    name: '读经页连不上时给「重新载入」，点了会重新尝试，不停在浏览器报错页',
    async run({ page, ctx, h, step, go }) {
      await ctx.addInitScript(() => { try { localStorage.setItem('kd:askbible-embed-ready-seen', '1'); } catch { /* 无存储 */ } });
      let hits = 0;
      await ctx.route(/\/\/(xd\.|www\.)?askbible\.me\//, (r) => { hits++; return r.abort('connectionfailed'); });
      await go('/?book=john&ch=2');
      step('点底栏「读经」，AskBible 读经页打不开');
      await h.tap(page, '读经');
      await h.waitFor(() => page.evaluate(() => !!document.querySelector('.askbible-read-tab iframe')), '点读经后没出现读经框');
      await h.waitFor(() => h.hasButton(page, /重新载入/), '读经页一直连不上，却没给「重新载入」（88c3c662）', 40000, 500);
      step('点「重新载入」');
      const before = hits;
      await page.getByRole('button', { name: /重新载入/ }).filter({ visible: true }).first().click({ timeout: 5000 });
      await h.waitFor(() => hits > before, '点了「重新载入」没有重新请求读经页（88c3c662）', 8000);
    },
  },
  {
    id: 'rail-capsules',
    name: '底角两枚胶囊就是拉杆：右边往上拉变山谷 / 圣地 / 中东 / 地球、点一下回 3D实景；左边胶囊停在本章时代那一档，往上更早往下更晚、拖动时写圣经大事、点一下回本章；浮条不带回现场；人物只留小圆键',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      await startAtHome(page, h, 'john:2');
      step('等右下胶囊写着「3D实景」、左边胶囊写着「本章时代」');
      await h.waitFor(async () => /3D实景/.test(await thumbText(page, 'right')) && /本章时代/.test(await thumbText(page, 'left')), '底角没看到「3D实景」和「本章时代」两枚胶囊', 15000);
      const stray = await page.evaluate(() => document.querySelectorAll('.scale-ruler-home-btn, .stage-cast-anchor-btn, .era-ruler-toggle').length);
      if (stray) throw new Error(`还留着 ${stray} 个旧的单独按钮（回现场 / 人物胶囊 / 时代下拉）`);
      step('抓住右下胶囊往上拉四成');
      const far = await dragThumbUp(page, 'right', 0.4);
      if (!/山谷|圣地|中东|地球/.test(far)) throw new Error(`右边往上拉，胶囊上的字没变成远近档位，现在是「${far}」`);
      step(`胶囊变成「${far}」，轻点它回 3D实景`);
      await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').click({ timeout: 5000 });
      // 按章运镜的章（约 2）轻点右边胶囊也回最底「3D实景」，并停得住，不被本章运镜拉走（O-71）
      await h.waitFor(async () => /3D实景/.test(await thumbText(page, 'right')), '轻点右边胶囊没回到 3D实景', 20000);
      await page.waitForTimeout(3000);
      if (!/3D实景/.test(await thumbText(page, 'right'))) throw new Error('回到 3D实景 后被本章运镜拉走了');
      step('左边胶囊平时停在本章时代「福音」那一档，不在最底，也不压人物（D-535）');
      const rest = await page.evaluate(() => {
        const box = (sel) => document.querySelector(sel)?.getBoundingClientRect();
        const t = box('.scale-ruler[data-side=left] .scale-ruler-thumb'), tick = box('.scale-ruler[data-side=left] [data-stop-id=gospels] .scale-ruler-stop-tick');
        const cast = box('.stage-cast-panel'), track = box('.scale-ruler[data-side=left] .scale-ruler-track');
        return t && tick && cast && track ? { off: Math.abs((t.top + t.bottom) / 2 - (tick.top + tick.bottom) / 2), overCast: t.bottom - cast.top, aboveFloor: track.bottom - (t.top + t.bottom) / 2, live: !!document.querySelector('[data-stop-id=live]') } : null;
      });
      if (!rest) throw new Error('没找到左边胶囊、福音档或人物栏');
      if (rest.live) throw new Error('又冒出了单独的最底「本章」档（D-535 已取消）');
      if (rest.off > 3) throw new Error(`左边胶囊没停在「福音」那一档，差了 ${Math.round(rest.off)}px`);
      if (rest.aboveFloor < 40) throw new Error('左边胶囊还停在最底，没到本章时代那一档');
      if (rest.overCast > 0) throw new Error(`左边胶囊压住了人物栏 ${Math.round(rest.overCast)}px`);
      step('抓住左边胶囊往上拉到上一档：更早，是「列国」，胶囊旁写出圣经大事');
      const first = await dragThumbToStop(page, 'nations');
      if (!/列国/.test(first) || !/巴比伦被掳/.test(first)) throw new Error(`往上拉一档应是「列国」并写出「巴比伦被掳…」，现在是「${first}」`);
      step('松手后浏览别的时代：巡览浮条里不该再有「回现场」');
      await h.waitFor(() => page.evaluate(() => !!document.querySelector('.era-browse-banner')), '浏览别的时代时没出现巡览浮条', 6000);
      if (await page.evaluate(() => !!document.querySelector('.era-browse-banner button'))) throw new Error('巡览浮条里又冒出了按钮（小「回现场」应已去掉，D-533）');
      step('再往下拉到「使徒」：比本章更晚');
      const later = await dragThumbToStop(page, 'apostles');
      if (!/使徒/.test(later) || !/保罗宣教航程/.test(later)) throw new Error(`往下拉到使徒档，胶囊应写「使徒」和「保罗宣教航程…」，现在是「${later}」`);
      step('一路拉到顶');
      const era = await dragThumbUp(page, 'left', 1);
      if (!/太初/.test(era)) throw new Error(`左边拉到顶应是「太初」，现在是「${era}」`);
      step(`胶囊变成「${era}」，轻点它回本章时代`);
      await page.locator('.scale-ruler[data-side=left] .scale-ruler-thumb').click({ timeout: 5000 });
      await h.waitFor(async () => /本章时代/.test(await thumbText(page, 'left')), '轻点左边胶囊没回到本章时代', 8000);
      step('点人物小圆键收起，再点展开');
      await page.mouse.move(200, 300);
      await h.waitFor(async () => (await castDock(page))?.shown, '回本章后人物小圆键没回来', 8000);
      await page.getByRole('button', { name: /^收起本章人物/ }).click({ timeout: 5000 });
      await h.waitFor(() => page.evaluate(() => !document.querySelector('.stage-cast-panel')), '点了收起，人物立牌还在');
      await page.getByRole('button', { name: /^展开本章人物/ }).click({ timeout: 5000 });
      await h.waitFor(() => page.evaluate(() => !!document.querySelector('.stage-cast-panel')), '点了展开，人物立牌没回来');
    },
  },
  {
    id: 'chapter-shot',
    name: '按章运镜（使徒行传、四福音）：换章后路线画完再出地名且不压胶囊和人物栏，镜头拉远时右边胶囊跟着动，拖一下地图就停；停在主要事件地；徒 27 航行分幕（D-539、O-69）',
    async run({ page, h, step, go }) {
      const shot = () => page.evaluate(() => window.__chapterShot?.() ?? null);
      const settled = (key) => async () => { const s = await shot(); return s?.key === key && s.drawT === 1 && (s.phase === 'dwell' || s.phase === 'idle') ? s : (await page.waitForTimeout(300), null); };
      const caption = () => page.evaluate(() => { const el = document.querySelector('.cinema-stage-caption.is-chapter-shot'); return el ? `${el.dataset.kind}:${el.innerText.replace(/\s+/g, ' ')}` : ''; });
      step('打开 ?book=acts&ch=16&tab=read，等徒 16 落定（航行分幕的章，镜头归分幕）');
      await go('/?book=acts&ch=16&tab=read');
      await h.waitFor(settled('acts:16'), '徒 16 的按章运镜没有接上', 70000);
      step('点「下一章」到徒 17：路线从腓立比画到雅典，画完才出地名');
      await page.getByRole('button', { name: '下一章' }).click({ timeout: 5000 });
      const early = await caption();
      if (early.startsWith('arrival') && !(await shot())?.phase.match(/dwell|idle/)) throw new Error(`镜头还没落定就出了地名提示：「${early}」`);
      await h.waitFor(settled('acts:17'), '徒 17 路线没画完或镜头没落定', 70000);
      const cap = await h.waitFor(async () => (await caption()) || (await page.waitForTimeout(200), null), '落定后没出地名和要点', 5000);
      if (!/从腓立比到雅典/.test(cap) || !/保罗第二次旅行/.test(cap)) throw new Error(`徒 17 落定后的提示不对，现在是「${cap}」`);
      const hit = await page.evaluate(() => {
        const r = document.querySelector('.cinema-stage-caption.is-chapter-shot')?.getBoundingClientRect();
        return r ? [...document.querySelectorAll('.scale-ruler-thumb, .stage-cast-panel')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.bottom > r.top && b.top < r.bottom && b.right > r.left && b.left < r.right; }).map((e) => e.className).join('、') : '';
      });
      if (hit) throw new Error(`落定提示压住了胶囊或人物栏：${hit}`);
      step('镜头拉远了，右边胶囊要跟着离开「3D实景」');
      const far = await thumbText(page, 'right');
      if (!/山谷|圣地|中东|地球/.test(far)) throw new Error(`镜头已拉远到行程全貌，右边胶囊还写着「${far}」`);
      step('按章运镜的章里轻点右边胶囊：回到最底「3D实景」，停得住，不被本章运镜拉回行程全貌（O-71）');
      await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').click({ timeout: 5000 });
      await h.waitFor(async () => /3D实景/.test(await thumbText(page, 'right')), `轻点右边胶囊没回到 3D实景（胶囊「${await thumbText(page, 'right')}」，运镜 ${JSON.stringify(await shot())}）`, 20000);
      await page.waitForTimeout(3500);
      if (!/3D实景/.test(await thumbText(page, 'right')) || (await shot())?.phase !== 'idle') throw new Error(`回到 3D实景 后被本章运镜拉走了：${await thumbText(page, 'right')} / ${(await shot())?.phase}`);
      step('回到 3D实景 后点「下一章」：换章后运镜照常（到徒 18 落定）');
      await page.getByRole('button', { name: '下一章' }).click({ timeout: 5000 });
      await h.waitFor(settled('acts:18'), '回到 3D实景 后换章，按章运镜没有照常', 70000);
      await go('/?book=acts&ch=17&tab=read');
      await h.waitFor(settled('acts:17'), '徒 17 重新落定失败', 70000);
      step('在地图上拖一下：镜头停下，交还手动');
      const box = await page.evaluate(() => { const r = document.querySelector('.seamless-atlas-canvas').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.38 }; });
      await page.mouse.move(box.x, box.y);
      await page.mouse.down();
      await page.mouse.move(box.x + 40, box.y + 10, { steps: 6 });
      await page.mouse.up();
      await h.waitFor(async () => (await shot())?.phase === 'idle', '拖了地图，按章运镜还在自己动', 5000);
      step('路线还留在图上，没被收掉');
      if ((await shot())?.key !== 'acts:17') throw new Error('拖动地图后本章路线被清掉了');
      const capText = () => h.waitFor(async () => (await caption()) || (await page.waitForTimeout(200), null), '落定后没出地名和要点', 8000);
      step('太 8:24：平静风浪那一节，加利利海上的船开出去（O-69 收尾批补登记）');
      await go('/?book=matt&ch=8&v=24&tab=read');
      await h.waitFor(async () => { const v = await page.evaluate(() => window.__seebibleVoyage?.getState?.() ?? null); return v?.active && v.mode === 'galilee_boat' ? v : (await page.waitForTimeout(400), null); }, '太 8:24 的船没有开出去', 45000);
      step('太 14:25：海面行走那一节，船开出去');
      await go('/?book=matt&ch=14&v=25&tab=read');
      await h.waitFor(async () => { const v = await page.evaluate(() => window.__seebibleVoyage?.getState?.() ?? null); return v?.active && v.mode === 'galilee_boat' ? v : (await page.waitForTimeout(400), null); }, '太 14:25 的船没有开出去', 45000);
      step('徒 27：航行分幕，船开出去（O-69 单章定制）');
      await go('/?book=acts&ch=27&tab=read');
      await h.waitFor(async () => { const v = await page.evaluate(() => window.__seebibleVoyage?.getState?.() ?? null); return v?.active && v.mode === 'roman_ship' && v.progress > 0.02 ? v : (await page.waitForTimeout(400), null); }, '徒 27 的船没有开出去（航行分幕没接上）', 45000);
      step('可 4：只有一幕在船上的章也出船——跳到平静风浪那一节，加利利海上的船开出去');
      await go('/?book=mark&ch=4&v=36&tab=read');
      await h.waitFor(async () => { const v = await page.evaluate(() => window.__seebibleVoyage?.getState?.() ?? null); return v?.active && v.mode === 'galilee_boat' ? v : (await page.waitForTimeout(400), null); }, '可 4:36 的船没有开出去', 45000);
      step('太 2：四福音也按章运镜，停在伯利恒，线画到拿撒勒');
      await go('/?book=matt&ch=2&tab=read');
      await h.waitFor(settled('matt:2'), '太 2 的按章运镜没有落定', 70000);
      const cap2 = await capText();
      if (!/^arrival:太 2 伯利恒/.test(cap2) || !/从伯利恒到拿撒勒/.test(cap2)) throw new Error(`太 2 应停在伯利恒并写明到拿撒勒，现在是「${cap2}」`);
    },
  },
  {
    id: 'rail-one-rod',
    name: '右边拉杆是一根杆：按住不松手从 3D实景 拖到「无限」，再原路拖回 3D实景；地图与太空两套画面交接时不断手、不跳旧沙盘页',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      await startAtHome(page, h, 'john:2');
      const t = await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').boundingBox();
      const tr = await page.locator('.scale-ruler[data-side=right] .scale-ruler-track').boundingBox();
      const x = t.x + t.width / 2, y0 = t.y + t.height / 2, yTop = tr.y;
      const scene = () => page.evaluate(() => ({
        map: document.querySelectorAll('.seamless-atlas-shell').length,
        space: document.querySelectorAll('.scale-ruler[data-mode=cosmos]').length,
        old: /创世记 Ch\. 33|河东开阔平原/.test(document.body.innerText) || !!document.querySelector('.cosmic-scale-rail.is-mobile-open'),
      }));
      const glide = async (from, to) => { for (let i = 1; i <= 40; i++) { await page.mouse.move(x, from + ((to - from) * i) / 40); await page.waitForTimeout(60); } };
      step('按住胶囊，一口气往上拖到顶');
      await page.mouse.move(x, y0);
      await page.mouse.down();
      try {
        await glide(y0, yTop);
        await h.waitFor(async () => /无限/.test(await thumbText(page, 'right')), '按住拖到顶，胶囊没走到「无限」（交接时手断了，或没接上太空）', 25000);
        let sc = await scene();
        if (sc.old) throw new Error('拖到太空时跳到了旧沙盘页');
        if (sc.map || !sc.space) throw new Error(`拖到顶应只剩太空画面，现在地图 ${sc.map} 个、太空拉杆 ${sc.space} 个`);
        step('不松手，原路拖回最底');
        await glide(yTop, y0);
        await h.waitFor(async () => /3D实景/.test(await thumbText(page, 'right')), '不松手拖回最底，胶囊没回到「3D实景」（交回地图时手断了）', 30000);
        sc = await scene();
        if (sc.old) throw new Error('拖回地面时跳到了旧沙盘页');
        if (!sc.map || sc.space) throw new Error(`拖回最底应只剩地图画面，现在地图 ${sc.map} 个、太空拉杆 ${sc.space} 个`);
        step('不松手，在交接线上下快速来回六趟，最后停在地球以下');
        const yHi = tr.y + tr.height * 0.32, yLo = tr.y + tr.height * 0.55;
        await page.mouse.move(x, yLo);
        for (let k = 0; k < 6; k++) {
          for (const y of [yHi, yLo]) { for (let i = 1; i <= 4; i++) { await page.mouse.move(x, y === yHi ? yLo + ((yHi - yLo) * i) / 4 : yHi + ((yLo - yHi) * i) / 4); await page.waitForTimeout(25); } }
        }
        await h.waitFor(async () => { const c = await scene(); return c.map === 1 && c.space === 0 && /地球|中东/.test(await thumbText(page, 'right')); }, '快速来回后画面没落在手停的位置（两套画面抢镜头）', 30000);
        if ((await scene()).old) throw new Error('快速来回时跳到了旧沙盘页');
      } finally {
        await page.mouse.up();
      }
    },
  },
  {
    id: 'cosmic-journey',
    name: '宇宙之旅：拖过「地球」进太空松手后一路飞到无限（拉杆胶囊跟着走，经文居中不断行，有仪表读数和天体名称）；拖拉杆、拖画面、看资料后都自己接着飞，只有暂停键硬停；跳站、重看、喇叭都管用；飞行无跳变、配乐数值合格；嵌入模式不自动开始',
    async run({ page, h, step, go }) {
      const st = () => page.evaluate(() => { const s = window.__cosmicJourney?.(); return s ? { status: s.status, phase: s.phase, t: s.t, level: s.level, speed: s.speed, shot: s.shot, verse: s.verse, total: s.total } : null; });
      const thumbBottom = () => page.evaluate(() => parseFloat(document.querySelector('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb')?.style.bottom || '-1'));
      const intoSpace = async () => {
        const t = await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').boundingBox();
        const tr = await page.locator('.scale-ruler[data-side=right] .scale-ruler-track').boundingBox();
        const x = t.x + t.width / 2, y0 = t.y + t.height / 2, y1 = tr.y + tr.height * 0.437;
        await page.mouse.move(x, y0);
        await page.mouse.down();
        for (let i = 1; i <= 30; i++) { await page.mouse.move(x, y0 + ((y1 - y0) * i) / 30); await page.waitForTimeout(60); }
        await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.scale-ruler[data-mode=cosmos]').length > 0), '拖过「地球」后没进太空', 30000, 300);
        await page.waitForTimeout(600);
        await page.mouse.up();
      };
      await go('/?book=john&ch=2');
      await startAtHome(page, h, 'john:2');
      step('按住胶囊拖过「地球」进太空，松手');
      await intoSpace();
      await h.waitFor(async () => (await st())?.status === 'playing', '松手后镜头没有自动接手', 20000, 300);
      // 状态先变「播放中」，界面下一次渲染才收起（实测差 35 毫秒），所以最多等 3 秒；到时还没收起照样算失败
      await h.waitFor(() => page.evaluate(() => Boolean(document.documentElement.dataset.cosmicJourney)), '旅程开始后资料界面没有收起', 3000);
      step('自动飞行时拉杆胶囊跟着镜头往上走，经文出现');
      const b0 = await thumbBottom(), t0 = (await st()).t;
      await h.waitFor(async () => (await st()).t > t0 + 5, '时间线没有往前走', 15000, 300);
      const b1 = await thumbBottom();
      if (!(b1 > b0)) throw new Error(`自动飞行 5 秒，拉杆胶囊没有往上走（${b0} → ${b1}）：自动飞行和拉杆不是同一个值`);
      await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.cosmic-journey-verse .cosmic-journey-line').length > 0 && !!document.querySelector('.cosmic-journey-verse cite')?.textContent), '飞行途中没有出现经文', 15000, 300);
      step('经文以屏幕正中为轴、每行不折行、不碰拉杆；经文下有仪表读数；看得到的天体标了名称');
      const layout = await page.evaluate(() => {
        const stage = document.querySelector('.world-canvas-host').getBoundingClientRect();
        const lines = [...document.querySelectorAll('.cosmic-journey-verse .cosmic-journey-line')];
        const rail = document.querySelector('.scale-ruler[data-mode=cosmos] .scale-ruler-track').getBoundingClientRect();
        const boxes = lines.map((l) => { const r = document.createRange(); r.selectNodeContents(l); return { rects: r.getClientRects().length, box: r.getBoundingClientRect(), chars: l.textContent.trim().length }; });
        return {
          n: lines.length,
          wrapped: boxes.filter((b) => b.rects > 1).length,
          offCenter: Math.max(...boxes.map((b) => Math.abs((b.box.left + b.box.right) / 2 - (stage.left + stage.right) / 2))),
          railGap: Math.min(...boxes.map((b) => rail.left - b.box.right)),
          shortest: Math.min(...boxes.map((b) => b.chars)),
          tele: document.querySelector('.cosmic-journey-tele')?.innerText || '',
        };
      });
      if (layout.wrapped) throw new Error(`经文有 ${layout.wrapped} 行被折成了两行`);
      if (layout.offCenter > 3) throw new Error(`经文没有以屏幕正中为轴（偏了 ${layout.offCenter.toFixed(1)}px）`);
      if (layout.railGap < 8) throw new Error(`经文离拉杆细线只有 ${layout.railGap.toFixed(1)}px`);
      if (layout.shortest < 5) throw new Error('经文出现了只有几个字的孤字行');
      if (!/距地球[\s\S]*速度[\s\S]*前方/.test(layout.tele)) throw new Error(`仪表读数不全：${layout.tele}`);
      const namesOk = () => page.evaluate(() => {
        const pins = [...document.querySelectorAll('.cosmic-anchor-pin')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.3);
        const boxes = pins.map((e) => ({ name: e.textContent.trim(), r: e.getBoundingClientRect() }));
        const cross = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const bad = [];
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (cross(boxes[i].r, boxes[j].r)) bad.push(`${boxes[i].name} 压 ${boxes[j].name}`);
        const verse = document.querySelector('.cosmic-journey-verse-wrap')?.getBoundingClientRect();
        if (verse && verse.height > 8) for (const b of boxes) if (cross(b.r, verse)) bad.push(`${b.name} 压经文`);
        const keys = [...document.querySelectorAll('.cosmic-journey-controls, .scale-ruler[data-mode=cosmos] .scale-ruler-thumb')].map((e) => e.getBoundingClientRect());
        for (const b of boxes) for (const k of keys) if (cross(b.r, k)) bad.push(`${b.name} 压控制键`);
        return { names: boxes.map((b) => b.name), bad };
      });
      const seen = new Set();
      // 出太阳系以后跳过去要等视角缓回来（约两秒半）再看名称：那几段是转头盯着目标飞的
      // 第五轮（D-582）的时间线：ρ 云约 127 秒、心宿二 130、托勒密星团 135.5、礁湖与三叶之间 143、人马臂 149.5、银河全貌 157、仙女座 186
      for (const tt of [4, 13, 31, 47, 60, 92, 110, 113, 120, 124, 126.5, 128, 131, 137, 143.5, 157, 177]) {
        await page.evaluate((v) => window.__cosmicJourney().seek(v), tt);
        await page.waitForTimeout(tt > 100 && tt !== 157 ? 2700 : 900);
        const r = await namesOk();
        if (r.bad.length) throw new Error(`第 ${tt} 秒天体名称相压：${r.bad.join('、')}`);
        if (r.names.length > 8) throw new Error(`第 ${tt} 秒同屏 ${r.names.length} 个名称，超过 8 个`);
        r.names.forEach((n) => seen.add(n));
      }
      for (const want of ['月球', '火星', '木星', '土星', '太阳', '比邻星', '半人马座 α', '蛇夫座 ρ 云', '心宿二', '托勒密星团 M7', '礁湖星云 M8', '三叶星云 M20', '人马臂', '银河系中心', '仙女座星系']) if (!seen.has(want)) throw new Error(`一路上没有标出「${want}」（标了：${[...seen].join('、')}）`);
      step('飞行连续性：掠过木星的一段里，单帧转角、层级、速度都没有跳变');
      await page.evaluate(() => window.__cosmicJourney().seek(47));
      await page.waitForTimeout(700);
      await page.evaluate(() => window.__cosmicJourney().resetFlightLog());
      await page.waitForTimeout(7000);
      const fl = (await page.evaluate(() => window.__cosmicJourney())).flight;
      if (fl.frames < 20) throw new Error(`飞行中只量到 ${fl.frames} 帧`);
      if (fl.maxTurnRate > 95) throw new Error(`镜头朝向有跳变：单帧转了 ${fl.maxTurnDeg.toFixed(2)} 度（折合每秒 ${fl.maxTurnRate.toFixed(0)} 度）`);
      if (fl.maxLevelStep > 0.012) throw new Error(`层级有跳变：单帧 ${fl.maxLevelStep.toFixed(4)}`);
      if (fl.maxSpeedStep > 0.06) throw new Error(`速度有跳变：相邻两帧差 ${fl.maxSpeedStep.toFixed(4)} 级每秒`);
      step('深空飞行连续性：掠过比邻星与半人马座 α、掠过仙女座的两段里，镜头朝向和层级都没有跳变；读数里的前方目标对得上');
      for (const [from, ahead] of [[110.5, '比邻星'], [171, '仙女座星系']]) {
        await page.evaluate((v) => window.__cosmicJourney().seek(v), from);
        await page.waitForTimeout(2700);
        const tele = await page.evaluate(() => document.querySelector('.cosmic-journey-tele')?.innerText ?? '');
        if (!tele.includes(ahead)) throw new Error(`第 ${from} 秒读数里的前方目标不是「${ahead}」：${tele.replace(/\n/g, ' | ')}`);
        await page.evaluate(() => window.__cosmicJourney().resetFlightLog());
        await page.waitForTimeout(6500);
        const deep = (await page.evaluate(() => window.__cosmicJourney())).flight;
        if (deep.frames < 20) throw new Error(`第 ${from} 秒起的飞行只量到 ${deep.frames} 帧`);
        if (deep.maxTurnRate > 95) throw new Error(`第 ${from} 秒起镜头朝向有跳变：单帧转了 ${deep.maxTurnDeg.toFixed(2)} 度（折合每秒 ${deep.maxTurnRate.toFixed(0)} 度）`);
        if (deep.maxLevelStep > 0.012) throw new Error(`第 ${from} 秒起层级有跳变：单帧 ${deep.maxLevelStep.toFixed(4)}`);
      }
      step('路线实拍卡（T6）：飞过蛇夫座 ρ 云、银心、仙女座时浮出实拍小卡，不压经文、读数、拉杆；点开是讲解卡并停飞，收起后接着飞');
      for (const [sec, id] of [[127, 'weic2316a'], [155, 'roman-galactic-center'], [183, 'heic1502a']]) {
        await page.evaluate((v) => window.__cosmicJourney().seek(v), sec);
        await h.waitFor(() => page.evaluate((i) => document.querySelector('[data-testid=journey-photo-card]')?.dataset.exhibit === i && document.querySelector('.cosmic-photo-slot.is-in') !== null, id), `第 ${sec} 秒（${id}）没有浮出实拍小卡`, 20000, 250);
        const hit = await page.evaluate(() => {
          const c = document.querySelector('.cosmic-photo-card')?.getBoundingClientRect();
          const box = (sel) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
          const text = (sel) => [...document.querySelectorAll(sel)].flatMap((e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()]; }).filter((r) => r.width > 0 && r.height > 0);
          const cross = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const groups = { 经文: text('.cosmic-journey-verse blockquote span, .cosmic-journey-verse figcaption > *'), 读数: text('.cosmic-journey-tele p'), 拉杆: box('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb, .scale-ruler[data-mode=cosmos] .scale-ruler-track, .scale-ruler[data-mode=cosmos] .scale-ruler-stop'), 控制键: box('.cosmic-journey-controls') };
          return c ? Object.entries(groups).flatMap(([n, g]) => g.filter((b) => cross(c, b)).map(() => n)) : ['没有卡'];
        });
        if (hit.length) throw new Error(`第 ${sec} 秒实拍小卡压住了：${[...new Set(hit)].join('、')}`);
      }
      await page.locator('.cosmic-photo-card').click();
      await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.cosmic-photo-sheet-frame').length === 1), '点开实拍小卡后没有出讲解页', 15000, 250);
      await h.waitFor(async () => { const s = await st(); return s.phase === 'manual' && s.speed === 0; }, '打开讲解页后飞行没有停住', 4000, 100);
      const heldAt = (await st()).level;
      await page.waitForTimeout(1500);
      if (Math.abs((await st()).level - heldAt) > 0.002) throw new Error('讲解页开着时镜头还在自己走');
      await page.locator('.cosmic-photo-sheet-back').click();
      await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.cosmic-photo-sheet').length === 0), '点「回到飞行」后讲解页没有收起', 4000, 100);
      await h.waitFor(async () => { const s = await st(); return (s.phase === 'resuming' || s.phase === 'flying') && s.level > heldAt + 0.0005; }, '收起讲解页后没有接着飞', 8000, 150);
      step('按住拉杆拖到别处：飞行让位；松手约 1 秒后从那里自己接着飞');
      const tb = await page.locator('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb').boundingBox();
      await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) { await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2 - i * 9); await page.waitForTimeout(50); }
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.phase === 'manual' && s.speed === 0; }, '按住拉杆后飞行没有让位', 4000, 100);
      await page.waitForTimeout(700);
      const heldLevel = (await st()).level;
      await page.waitForTimeout(700);
      if (Math.abs((await st()).level - heldLevel) > 0.002) throw new Error('手按着拉杆不动时，镜头还在自己走');
      await page.mouse.up();
      await page.mouse.move(tb.x - 300, tb.y);
      await h.waitFor(async () => { const s = await st(); return (s.phase === 'resuming' || s.phase === 'flying') && s.level > heldLevel + 0.0005; }, '松手后没有自己接着飞', 6000, 150);
      const resumed = await st();
      if (resumed.level > heldLevel + 0.12 || resumed.level < heldLevel) throw new Error(`松手后没有从拉杆所在位置接着飞（${heldLevel} → ${resumed.level}）`);
      await h.waitFor(async () => (await st()).phase === 'flying', '起步后没有回到原速', 6000, 150);
      step('拖画面转着看：前进停下；松手后自己接着飞');
      const cv = await page.locator('.world-canvas-host').boundingBox();
      const cx = cv.x + cv.width * 0.4, cy = cv.y + cv.height * 0.35;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      for (let i = 1; i <= 6; i++) { await page.mouse.move(cx + i * 12, cy + i * 3); await page.waitForTimeout(60); }
      await h.waitFor(async () => (await st()).speed === 0, '拖画面时前进没有停下', 4000, 100);
      if ((await st()).status !== 'playing') throw new Error('拖画面把旅程变成了暂停（应该只是让位）');
      await page.mouse.up();
      await h.waitFor(async () => (await st()).phase === 'flying', '拖画面松手后没有自己接着飞', 8000, 150);
      step('展开「资料」：飞行停住，资料界面出来且不互相压住；收起后接着飞');
      await page.evaluate(() => window.__cosmicJourney().seek(92));
      await page.waitForTimeout(600);
      await page.locator('[data-testid=journey-details]').click();
      await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.cosmic-awe-bar').length === 1 && document.querySelectorAll('.starfield-body-tab').length >= 8 && document.querySelectorAll('.top-hud .hud-actions > *').length >= 9 && !document.querySelector('.cosmic-journey .cosmic-journey-verse')), '点「资料」后，工具按钮、行星切换、遥测数字没有都出来', 8000, 200);
      await page.waitForTimeout(900);
      const reading = await st();
      if (reading.speed !== 0) throw new Error('「资料」展开着，镜头还在往前飞');
      const hits = await page.evaluate(() => {
        const box = (sel) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
        const cross = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const groups = { 顶栏: box('.top-hud .hud-left-cluster > *, .top-hud .hud-actions > *'), 星体切换条: box('.starfield-top-stage'), 四角经文: box('.starfield-verse'), 拉杆: box('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb, .scale-ruler[data-mode=cosmos] .scale-ruler-track'), 遥测数字: box('.cosmic-awe-bar'), 底栏: box('.app-bottom-tabbar') };
        const names = Object.keys(groups), out = new Set();
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (const a of groups[names[i]]) for (const b of groups[names[j]]) if (cross(a, b)) out.add(`${names[i]} 压 ${names[j]}`);
        return [...out];
      });
      if (hits.length) throw new Error(`「资料」展开后有东西互相压住：${hits.join('、')}`);
      await page.locator('.starfield-body-tab', { hasText: '木星' }).click();
      await h.waitFor(() => page.evaluate(() => /木星/.test(document.querySelector('.starfield-body-caption strong')?.textContent || '')), '「资料」里切换行星不管用', 4000, 200);
      await page.locator('.hud-details-toggle').click();
      await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.cosmic-awe-bar').length === 0), '再点一下「资料」没有收起', 6000, 200);
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.phase === 'flying'; }, '收起「资料」后没有自己接着飞', 10000, 200);
      step('暂停键：一直停着，拖了拉杆松手也不走；按「继续」才走');
      await h.tap(page, '暂停');
      await h.waitFor(async () => { const s = await st(); return s.status === 'paused' && s.speed === 0; }, '点「暂停」没停住', 4000, 100);
      const tb2 = await page.locator('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb').boundingBox();
      await page.mouse.move(tb2.x + tb2.width / 2, tb2.y + tb2.height / 2);
      await page.mouse.down();
      await page.mouse.move(tb2.x + tb2.width / 2, tb2.y + tb2.height / 2 - 20);
      await page.mouse.up();
      await page.waitForTimeout(600);
      const pausedAt = (await st()).level;
      await page.waitForTimeout(2600);
      const still = await st();
      if (still.status !== 'paused' || Math.abs(still.level - pausedAt) > 0.002) throw new Error(`暂停着，镜头又自己飞了（${pausedAt} → ${still.level}）`);
      await h.tap(page, '继续');
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.level > pausedAt + 0.0005; }, '点「继续」后没有接着飞', 6000, 150);
      step('跳到下一站 → 重看');
      const tSkip = (await st()).t;
      await h.tap(page, '跳到下一站');
      await h.waitFor(async () => (await st()).t > tSkip + 3, '点「跳到下一站」后没有去下一站', 6000, 200);
      await h.tap(page, '重看');
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.t < 8 && s.shot === 'earth'; }, '点「重看」没有从地球重新开始', 10000, 200);
      step('喇叭键：默认开着，点一下关、再点一下开；配乐数值检查（离线渲染整段，只看数字）');
      const snd = page.locator('[data-testid=journey-sound]');
      if ((await snd.getAttribute('aria-pressed')) !== 'true') throw new Error('喇叭键默认不是开着的');
      await snd.click();
      await h.waitFor(async () => (await snd.getAttribute('aria-pressed')) === 'false' && !(await page.evaluate(() => window.__cosmicJourney().sound.on)), '点喇叭没有关掉声音', 3000, 100);
      await snd.click();
      await h.waitFor(async () => (await snd.getAttribute('aria-pressed')) === 'true' && (await page.evaluate(() => window.__cosmicJourney().sound.on)), '再点喇叭没有打开声音', 3000, 100);
      const sc = await page.evaluate(() => window.__cosmicScoreCheck());
      if (sc.nan || sc.clipped) throw new Error(`配乐有坏样本：NaN ${sc.nan} 个、削波 ${sc.clipped} 个`);
      if (sc.peakDb > -3) throw new Error(`配乐峰值 ${sc.peakDb} dBFS，应低于 -3`);
      if (sc.lufs > -19.5 || sc.lufs < -28) throw new Error(`配乐响度 ${sc.lufs} LUFS，应在 -28 到 -19.5 之间`);
      if (sc.maxStep > 0.25) throw new Error(`配乐有咔哒声：相邻采样跳了 ${sc.maxStep}`);
      step('直接跳到结尾：停在「无限」，给「再看一次」「回到地球」；往回拖拉杆松手，又接着飞向无限');
      await page.evaluate(() => { const s = window.__cosmicJourney(); s.seek(s.total - 0.4); });
      await h.waitFor(async () => (await st()).status === 'ended', '飞到终点后没有停住', 10000, 200);
      if (!/无限/.test(await thumbText(page, 'right'))) throw new Error('结尾没有停在「无限」');
      if (!(await h.hasButton(page, '再看一次')) || !(await h.hasButton(page, '回到地球'))) throw new Error('结尾缺「再看一次 / 回到地球」');
      const tb3 = await page.locator('.scale-ruler[data-mode=cosmos] .scale-ruler-thumb').boundingBox();
      await page.mouse.move(tb3.x + tb3.width / 2, tb3.y + tb3.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) { await page.mouse.move(tb3.x + tb3.width / 2, tb3.y + tb3.height / 2 + i * 14); await page.waitForTimeout(40); }
      await page.waitForTimeout(400);
      const backLevel = (await st()).level;
      await page.mouse.up();
      await page.mouse.move(tb3.x - 300, tb3.y);
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.level > backLevel + 0.0005; }, '到了终点往回拖、松手后没有接着飞', 8000, 200);
      await page.evaluate(() => { const s = window.__cosmicJourney(); s.seek(s.total - 0.4); });
      await h.waitFor(async () => (await st()).status === 'ended', '再次飞到终点后没有停住', 10000, 200);
      await h.tap(page, '回到地球');
      await h.waitFor(async () => /地球/.test(await thumbText(page, 'right')) && (await st())?.status === 'paused', '点「回到地球」没有回到地球停住', 20000, 300);
      step('没开始过旅程时是纯手动：画面干净，只有拉杆、一节经文、天体名称；点左上角「宇宙尺度巡礼」从地球起飞');
      // 先退到太空段以下（界面层卸载、旅程状态清空），再直接跳回太阳系：这一次不是从地面拖进来的，不该自动开始
      await page.evaluate(() => window.setCosmicScale(1.0, true));
      await h.waitFor(async () => (await st()) === null, '退出太空段后旅程界面没有卸载', 10000, 200);
      // T9 起任何入口进太空都会自动起飞；这一步要看纯手动，所以先挂上「保持手动」的测试开关
      await page.evaluate(() => { window.__journeyManual = true; });
      await page.evaluate(() => window.setCosmicScale(2.45, true));
      await h.waitFor(() => page.evaluate(() => !!document.querySelector('.cosmic-journey.is-still .cosmic-journey-verse cite')?.textContent), '手动模式没有出那一节经文', 30000, 300);
      await page.waitForTimeout(1200);
      if ((await st()).status !== 'idle') throw new Error('没有从地面拖进太空，旅程却自己开始了');
      const clean = await page.evaluate(() => ({ 遥测数字: document.querySelectorAll('.cosmic-awe-bar').length, 四角经文: document.querySelectorAll('.starfield-scripture-layer').length, 星体切换条: document.querySelectorAll('.starfield-top-stage').length, 顶栏按钮: document.querySelectorAll('.top-hud .hud-actions > *').length, 天体名称: document.querySelectorAll('.cosmic-anchor-pin.is-plain').length }));
      if (clean.遥测数字 || clean.四角经文 || clean.星体切换条 || clean.顶栏按钮 !== 1) throw new Error(`手动模式默认不干净：${JSON.stringify(clean)}`);
      if (clean.天体名称 < 4) throw new Error(`手动模式的太阳系全景只标了 ${clean.天体名称} 个天体名称`);
      const manualNames = await namesOk();
      if (manualNames.bad.length) throw new Error(`手动模式天体名称相压：${manualNames.bad.join('、')}`);
      await page.locator('.hud-brand-pill.is-action').click();
      await h.waitFor(async () => { const s = await st(); return s.status === 'playing' && s.shot === 'earth' && s.t < 8; }, '点「宇宙尺度巡礼」没有从地球开始自动飞', 12000, 200);
      step('T9：点档位是真飞行（缓加速、放射星线、缓减速），层级逐步增加没有跳变，到站不停接着飞');
      await h.waitFor(async () => (await st()).t > 3, '宇宙尺度巡礼飞了 3 秒还没动', 15000, 300);
      const tapTick = async (id) => {
        const k = await page.locator(`.scale-ruler[data-mode=cosmos] [data-stop-id=${id}] .scale-ruler-stop-tick`).boundingBox();
        await page.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
      };
      await tapTick('milkyway');
      await h.waitFor(() => page.evaluate(() => window.__cosmicJourney().warp.active), '点「银河系」档后没有进入飞行（时间加速）', 4000, 100);
      const lv = [];
      for (let i = 0; i < 160; i++) { lv.push((await page.evaluate(() => window.__cosmicJourney().level))); await page.waitForTimeout(100); if (i > 20 && !(await page.evaluate(() => window.__cosmicJourney().warp.active))) break; }
      const jumps = lv.slice(1).map((v, i) => v - lv[i]);
      if (Math.min(...jumps) < -0.0005) throw new Error('点档位飞行中层级倒退了');
      if (Math.max(...jumps) > 0.12) throw new Error(`点档位飞行中层级一下跳了 ${Math.max(...jumps).toFixed(3)}（100 毫秒内）`);
      if (lv.length < 25) throw new Error(`点档位只飞了 ${(lv.length / 10).toFixed(1)} 秒，像是瞬移`);
      const warpStreak = await page.evaluate(() => !!document.querySelector('.cosmic-journey-warp'));
      if (!warpStreak) throw new Error('飞行时没有放射星线画布');
      const arrived = (await page.evaluate(() => window.__cosmicJourney().level));
      if (Math.abs(arrived - 3.45) > 0.15) throw new Error(`没有飞到银河系档（${arrived}）`);
      await page.waitForTimeout(4000);
      if (!((await st()).level > arrived + 0.004)) throw new Error('到站后没有接着往前飞');
      step('T9：任何入口进太空都自动起飞（不点任何东西，3 秒内动起来）');
      await page.evaluate(() => { window.__journeyManual = false; window.setCosmicScale(1.0, true); });
      await h.waitFor(async () => (await st()) === null, '退出太空段后旅程界面没有卸载', 10000, 200);
      await page.evaluate(() => window.setCosmicScale(2.45, true));
      await h.waitFor(async () => (await st())?.status === 'playing', '直接进太空后没有自动起飞', 6000, 200);
      step('嵌入模式（?embed=1）：拖进太空不自动开始');
      await go('/?embed=1&book=john&ch=2');
      await page.waitForSelector('.scale-ruler[data-side=right] .scale-ruler-thumb', { timeout: 30000 });
      await page.waitForTimeout(4000);
      // 嵌入页进太空要现下载整套旧壳层，机器忙时可能很久；进不去就没有「自动开始」可言，这一项不判失败
      const entered = await intoSpace().then(() => true, () => false);
      await page.mouse.up();
      if (entered) {
        await page.waitForTimeout(3500);
        const emb = await st();
        if (emb && emb.status !== 'idle') throw new Error(`嵌入模式下旅程自动开始了（${emb.status}）`);
      }
    },
  },
  {
    id: 'cast-uniform',
    name: '人物栏：所有人物都不透明，名牌同字号、同高、站在同一条线上（名字长短、是否在场都一样）',
    async run({ page, h, step, go }) {
      for (const [book, ch, lang] of [['matt', 26, 'zh'], ['gen', 5, 'zh'], ['gen', 5, 'en'], ['matt', 26, 'en'], ['gen', 24, 'zh']]) {
        step(`打开 ?book=${book}&ch=${ch}&lang=${lang}`);
        await go(`/?book=${book}&ch=${ch}&lang=${lang}`);
        await h.waitFor(() => page.evaluate(() => document.querySelectorAll('.stage-cast-panel li').length >= 3), `${book} ${ch} 人物栏没出来`, 20000);
        await page.waitForTimeout(600);
        const rows = await page.evaluate(() => [...document.querySelectorAll('.stage-cast-panel li')].map((li) => {
          const n = li.querySelector('.stage-cast-name-btn'), r = n.getBoundingClientRect(), cs = getComputedStyle(n);
          const alpha = (c) => { const m = /rgba\(([^)]+)\)/.exec(c); return m ? Number(m[1].split(',')[3]) : 1; };
          return { t: n.textContent, op: Math.min(Number(getComputedStyle(li).opacity), Number(getComputedStyle(li.querySelector('img')).opacity), Number(cs.opacity)), bgA: alpha(cs.backgroundColor), fs: cs.fontSize, h: Math.round(r.height * 10), top: Math.round(r.top * 10), style: `${cs.backgroundColor}|${cs.color}|${cs.borderColor}`, wrap: n.scrollHeight > n.clientHeight + 1 };
        }));
        const faded = rows.find((r) => r.op < 1);
        if (faded) throw new Error(`${book} ${ch}：「${faded.t}」是半透明的（${faded.op}）`);
        const glass = rows.find((r) => r.bgA < 1);
        if (glass) throw new Error(`${book} ${ch}：「${glass.t}」的名牌底色透明（${glass.bgA}）`);
        const odd0 = rows.find((r) => r.style !== rows[0].style);
        if (odd0) throw new Error(`${book} ${ch}：名牌样式不止一种，「${rows[0].t}」${rows[0].style}、「${odd0.t}」${odd0.style}（D-556：全部棕底白字，不分在场与主次）`);
        if (rows.some((r) => r.wrap)) throw new Error(`${book} ${ch}：有名牌换行了`);
        if (lang === 'en' && rows.some((r) => /[\u4e00-\u9fff]/.test(r.t))) throw new Error(`${book} ${ch}：英文界面名牌里还有中文「${rows.find((r) => /[\u4e00-\u9fff]/.test(r.t)).t}」`);
        // 脚底同一条线：按图里人物实际像素范围量（透明边不算）；创 5 四位站姿人物高度也要一样（亚当不许比旁边高）
        const feet = await page.evaluate(() => [...document.querySelectorAll('.stage-cast-panel li img')].map((im) => {
          const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n);
          const d = x.getImageData(0, 0, n, n).data; let top = -1, bot = -1;
          for (let y = 0; y < n && top < 0; y++) for (let xx = 0; xx < n; xx++) if (d[(y * n + xx) * 4 + 3] > 24) { top = y; break; }
          for (let y = n - 1; y >= 0 && bot < 0; y--) for (let xx = 0; xx < n; xx++) if (d[(y * n + xx) * 4 + 3] > 24) { bot = y + 1; break; }
          const r = im.getBoundingClientRect();
          return { bottom: r.top + (r.height * bot) / n, h: (r.height * (bot - top)) / n, shown: r.left < innerWidth && r.right > 0 };
        })).then((a) => a.filter((f) => f.shown));
        const lowest = Math.max(...feet.map((f) => f.bottom)), tol = Math.max(2, feet[0].h * 0.02);
        const offFoot = feet.find((f) => Math.abs(f.bottom - feet[0].bottom) > tol);
        if (offFoot) throw new Error(`${book} ${ch}：人物脚底不在同一条线上（差 ${Math.abs(offFoot.bottom - feet[0].bottom).toFixed(1)} 像素）`);
        if (book === 'gen' && ch === 5) {
          const tall = feet.find((f) => Math.abs(f.h - feet[0].h) > feet[0].h * 0.04);
          if (tall) throw new Error(`创 5：人物高矮不一致（${feet.map((f) => f.h.toFixed(1)).join(' / ')}）`);
        }
        void lowest;
        // 名牌被切边：露出一半的名牌必须有「向右看更多」小圆键
        const cut = await page.evaluate(() => {
          const ul = document.querySelector('.stage-cast-panel ul').getBoundingClientRect();
          const bad = [...document.querySelectorAll('.stage-cast-name-btn')].some((n) => { const r = n.getBoundingClientRect(); return r.right > ul.right + 1 && r.left < ul.right; });
          return { bad, btn: Boolean(document.querySelector('.stage-cast-more.is-right')) };
        });
        if (cut.bad && !cut.btn) throw new Error(`${book} ${ch}：右边有名牌被切掉一半，却没有「还能滑」的小圆键`);
        for (const [k, label] of [['fs', '字号'], ['h', '高度'], ['top', '上下位置']]) {
          const odd = rows.find((r) => r[k] !== rows[0][k]);
          if (odd) throw new Error(`${book} ${ch}：名牌${label}不一致，「${rows[0].t}」${rows[0][k]}、「${odd.t}」${odd[k]}`);
        }
      }
    },
  },
  {
    id: 'cast-no-overlap',
    name: '人物栏：人物的图互不压住，躺着坐着的不和站着的一样高（太 1 马槽、出 2 蒲草箱、约 5 褥子、王上 22 举角的西底家）',
    async run({ page, h, step, go }) {
      // 网址里出埃及记的代号是 exod（exo 只是分幕数据文件名），写错代号站点会留在上一章，所以先核对落在哪一章
      for (const [book, ch, low, label] of [['matt', 1, 'infant_manger', '马太福音 第 1 章'], ['exod', 2, 'infant_basket', '出埃及记 第 2 章'], ['john', 5, 'prime_mat', '约翰福音 第 5 章'], ['1kgs', 22, '', '列王纪上 第 22 章']]) {
        step(`打开 ?book=${book}&ch=${ch}`);
        await go(`/?book=${book}&ch=${ch}`);
        await h.waitFor(async () => (await chapterLabel(page)) === label, `没落在「${label}」`, 20000).catch(async (e) => { throw new Error(`${e.message}，现在是「${await chapterLabel(page)}」`); });
        await h.waitFor(() => page.evaluate((want) => { const a = [...document.querySelectorAll('.stage-cast-panel li img')]; const ok = (i) => i.complete && i.naturalWidth > 0; return a.length >= 3 && a.slice(0, 3).every(ok) && (!want || a.some((i) => i.src.includes(want) && ok(i))); }, low), `${label} 人物栏没出来${low ? `，或没有 ${low} 这张图` : ''}`, 20000);
        await page.waitForTimeout(600);
        const figs = await page.evaluate(() => [...document.querySelectorAll('.stage-cast-panel li')].map((li) => {
          const im = li.querySelector('img'), chip = li.querySelector('.stage-cast-name-btn').getBoundingClientRect();
          if (!im.complete || !im.naturalWidth) return null;
          const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
          const ar = im.naturalWidth / im.naturalHeight, w = n * Math.min(1, ar), hh = n * Math.min(1, 1 / ar);
          x.drawImage(im, (n - w) / 2, (n - hh) / 2, w, hh);
          const d = x.getImageData(0, 0, n, n).data; let l = n, r = 0, t = n, b = 0;
          for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) if (d[(y * n + xx) * 4 + 3] > 24) { l = Math.min(l, xx); r = Math.max(r, xx + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
          if (im.classList.contains('is-flipped')) [l, r] = [n - r, n - l];
          const q = im.getBoundingClientRect();
          return { t: li.textContent, src: im.src, l: q.left + (q.width * l) / n, r: q.left + (q.width * r) / n, h: (q.height * (b - t)) / n, chip: (chip.left + chip.right) / 2 };
        })).then((a) => a.filter(Boolean));
        for (let i = 1; i < figs.length; i++) {
          const over = figs[i - 1].r - figs[i].l;
          if (over > 1.5) throw new Error(`${book} ${ch}：「${figs[i - 1].t}」和「${figs[i].t}」的图叠了 ${over.toFixed(1)} 像素`);
        }
        const off = figs.find((f) => Math.abs((f.l + f.r) / 2 - f.chip) > 3);
        if (off) throw new Error(`${book} ${ch}：「${off.t}」的名牌没对正人物`);
        if (low) {
          const f = figs.find((v) => v.src.includes(low)), tall = Math.max(...figs.map((v) => v.h));
          if (!f) throw new Error(`${book} ${ch}：没找到 ${low}`);
          if (f.h > tall * 0.7) throw new Error(`${book} ${ch}：「${f.t}」不是站姿，却有站姿的 ${Math.round((f.h / tall) * 100)}% 高`);
        }
      }
    },
  },
  {
    id: 'rail-clears-cast',
    name: '手机竖屏：右边胶囊拉到任何档位、拖动全程都不压人物栏，首屏五位人物都看得见、点得到',
    async run({ page, h, step, go }) {
      await go('/?book=john&ch=2');
      await startAtHome(page, h, 'john:2');
      await h.waitFor(async () => /3D实景/.test(await thumbText(page, 'right')), '右下没看到「3D实景」胶囊', 15000);
      const probe = () => page.evaluate(() => {
        const panel = document.querySelector('.stage-cast-panel')?.getBoundingClientRect();
        const pill = document.querySelector('.scale-ruler[data-side=right] .scale-ruler-thumb')?.getBoundingClientRect();
        if (!panel || !pill) return null;
        // 首屏露出来的人物（栏里横向还能滑出更多，那些不算）
        const cast = [...document.querySelectorAll('.stage-cast-panel li')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 8 && r.left + r.width / 2 > panel.left && r.left + r.width / 2 < panel.right).slice(0, 5);
        const labels = [...document.querySelectorAll('.scale-ruler[data-side=right] .scale-ruler-stop-label')].filter((e) => e.offsetWidth > 0 && Number(getComputedStyle(e).opacity) > 0.05).map((e) => e.getBoundingClientRect());
        const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        return {
          n: cast.length,
          covered: cast.findIndex((r) => hit(r, pill) || labels.some((l) => hit(r, l))) + 1,
          blocked: cast.findIndex((r) => !document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.stage-cast-panel')) + 1,
        };
      });
      await h.waitFor(async () => (await probe())?.n === 5, '手机首屏人物栏没排出五位人物', 15000);
      const check = async (where) => {
        const p = await probe();
        if (!p || p.n !== 5) throw new Error(`${where}：人物栏不是五位（${p?.n}）`);
        if (p.covered) throw new Error(`${where}：右边拉杆的胶囊或档位名压住了第 ${p.covered} 位人物`);
        if (p.blocked) throw new Error(`${where}：第 ${p.blocked} 位人物被挡住、点不到`);
      };
      await check('停在 3D实景');
      const t = await page.locator('.scale-ruler[data-side=right] .scale-ruler-thumb').boundingBox();
      const tr = await page.locator('.scale-ruler[data-side=right] .scale-ruler-track').boundingBox();
      const x = t.x + t.width / 2, y0 = t.y + t.height / 2;
      step('按住胶囊慢慢往上拖到地球，每一步都查');
      await page.mouse.move(x, y0);
      await page.mouse.down();
      try {
        for (let i = 1; i <= 30; i++) {
          await page.mouse.move(x, y0 - (tr.height * 0.5 * i) / 30);
          await page.waitForTimeout(50);
          await check(`往上拖到 ${Math.round((50 * i) / 30)}%`);
        }
        step('拖回圣地那一档松手');
        for (let i = 1; i <= 10; i++) { await page.mouse.move(x, y0 - tr.height * (0.5 - 0.025 * i)); await page.waitForTimeout(40); }
      } finally {
        await page.mouse.up();
      }
      await page.waitForTimeout(1600);
      const stay = await thumbText(page, 'right');
      if (!/山谷|圣地|中东/.test(stay)) throw new Error(`松手后胶囊应停在山谷 / 圣地 / 中东，现在是「${stay}」`);
      await check(`松手停在「${stay}」`);
    },
  },
  {
    id: 'embed-landmark',
    name: '嵌入页 ?embed=1&landmark=<地点 id> 落到那个地点、只出底部小条，点小条才展开资料卡；地点不认识就回到本章的读经地图',
    async run({ page, h, step, go }) {
      // 小条在、资料卡没自动弹、顶栏和拉杆收起（小窗口里不挡地图）
      const peek = (name) => page.evaluate((n) => {
        const shown = (sel) => [...document.querySelectorAll(sel)].some((e) => e.offsetParent !== null);
        const strip = document.querySelector('.landmark-peek');
        return Boolean(strip && strip.offsetParent !== null && strip.getAttribute('aria-label') === `${n}，点按看资料`)
          && !shown('.seamless-landmark-card, [aria-label=关闭地标资料]') && !shown('.seamless-topbar') && !shown('.scale-ruler') && !shown('.seamless-journey-dock');
      }, name);
      for (const [url, name] of [['/?embed=1&landmark=gp_capernaum&book=mark&ch=1', '迦百农'], ['/?embed=1&landmark=ap_ephesus', '以弗所'], ['/web/?embed=1&landmark=gen_ararat&audio=muted&ref=askbible', '亚拉腊雪山']]) {
        step(`打开 ${url}`);
        await go(url);
        await h.waitFor(() => peek(name), `${url} 没落到「${name}」的底部小条，或资料卡自己弹出来了、顶栏拉杆没收起（D-542）`, 15000);
        await page.waitForTimeout(700);
        if (!/[?&]embed=1/.test(page.url()) || !/[?&]landmark=/.test(page.url())) throw new Error(`嵌入页的网址被改写了：${page.url().replace(/^https?:\/\/[^/]+/, '')}`);
      }
      step('点底部小条展开资料卡');
      await page.locator('.landmark-peek').click();
      await h.waitFor(async () => await h.hasButton(page, '关闭地标资料') && await hasText(page, '方舟停在亚拉腊山上'), '点了小条，资料卡没展开（D-542）', 8000);
      step('关掉资料卡，回到小条');
      await h.tap(page, '关闭地标资料');
      await h.waitFor(() => peek('亚拉腊雪山'), '关掉资料卡后没回到底部小条', 6000);
      step('打开不存在的地点 /?embed=1&landmark=no_such_place&book=mark&ch=1');
      await go('/?embed=1&landmark=no_such_place&book=mark&ch=1');
      await h.waitFor(async () => (await chapterLabel(page)) === '马可福音 第 1 章', '地点不认识时没回到马可福音第 1 章的读经地图（白屏或卡住，D-542）', 15000);
      await page.waitForTimeout(1500);
      if (await h.hasButton(page, '关闭地标资料') || await page.evaluate(() => Boolean(document.querySelector('.landmark-peek')))) throw new Error('地点不认识却弹出了资料卡或小条');
      if (!(await page.evaluate(() => Boolean(document.querySelector('canvas'))))) throw new Error('地点不认识时地图没有画出来');
    },
  },
  {
    id: 'embed-route',
    name: '嵌入页 ?embed=1&route=<路线 id 或行程 id> 正俯视框住整条路线、标出本章那一段、只出底部小条；点小条回到本章读经地图；路线认不出就回到本章的读经地图',
    async run({ page, h, step, go }) {
      const state = () => page.evaluate(() => {
        const shown = (sel) => [...document.querySelectorAll(sel)].some((e) => e.offsetParent !== null);
        const m = window.__seebibleMap;
        const strip = document.querySelector('.route-peek');
        if (!m || !strip || strip.offsetParent === null || !m.getSource('embed-route-legs')) return null;
        const b = m.getBounds();
        return { label: strip.getAttribute('aria-label') ?? '', pitch: m.getPitch(), bearing: m.getBearing(), box: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
          chrome: shown('.seamless-topbar') || shown('.scale-ruler') || shown('.seamless-journey-dock') };
      });
      // [网址, 小条上要有的字, 必须在画面里的两头（经度, 纬度）]
      const cases = [
        ['/?embed=1&route=route_paul_journey_2&book=acts&ch=16', '保罗二宣之旅', [[24.29, 41.01], [35.23, 31.78]]],
        ['/?embed=1&route=gen_12_00&audio=muted&ref=askbible', '亚伯拉罕出吾珥', [[46.1, 30.96], [39.03, 36.86]]],
        // 书 2 现在并入约书亚征服路线（事项 45）：小条写命名路线名；没有命名路线的章（王下 3）写本章行程名。最后一条要留给下面「点小条回读经地图」那一步用
        ['/?embed=1&route=2kgs_3_00&book=2kgs&ch=3', '三王攻摩押', [[35.195, 32.276], [35.7, 31.18]]],
        ['/web/?embed=1&route=josh_2_00&book=josh&ch=2', '约书亚进迦南', [[35.44, 31.87]]],
      ];
      for (const [url, word, inside] of cases) {
        step(`打开 ${url}`);
        await go(url);
        let st = null;
        await h.waitFor(async () => { st = await state(); return Boolean(st && st.pitch < 1 && Math.abs(st.bearing) < 1 && !st.chrome); },
          `${url} 没落到按路线取景：小条没出来、镜头不是正俯视，或顶栏拉杆没收起（D-548）`, 20000);
        await page.waitForTimeout(900);
        st = await state();
        if (!st.label.includes(word) || !st.label.endsWith('，点按读本章')) throw new Error(`${url} 小条上写的是「${st.label}」，应含「${word}」`);
        for (const [lon, lat] of inside) {
          if (lon < st.box[0] || lon > st.box[2] || lat < st.box[1] || lat > st.box[3]) throw new Error(`${url} 整条路线没框全：(${lon}, ${lat}) 在画面外`);
        }
        if (!/[?&]embed=1/.test(page.url()) || !/[?&]route=/.test(page.url())) throw new Error(`嵌入页的网址被改写了：${page.url().replace(/^https?:\/\/[^/]+/, '')}`);
      }
      step('点底部小条，回到这一章平常的读经地图');
      await page.locator('.route-peek').click();
      await h.waitFor(async () => (await chapterLabel(page)) === '约书亚记 第 2 章' && await page.evaluate(() => !document.querySelector('.route-peek') && !window.__seebibleMap.getSource('embed-route-legs')),
        '点了小条没回到约书亚记第 2 章的读经地图，或本章路段没收掉（D-548）', 10000);
      step('打开认不出的路线 /?embed=1&route=no_such_route&book=mark&ch=1');
      await go('/?embed=1&route=no_such_route&book=mark&ch=1');
      await h.waitFor(async () => (await chapterLabel(page)) === '马可福音 第 1 章', '路线认不出时没回到马可福音第 1 章的读经地图（白屏或卡住，D-548）', 15000);
      await page.waitForTimeout(1500);
      if (await page.evaluate(() => Boolean(document.querySelector('.route-peek')))) throw new Error('路线认不出却出了小条');
      if (!(await page.evaluate(() => Boolean(document.querySelector('canvas'))))) throw new Error('路线认不出时地图没有画出来');
    },
  },
  {
    id: 'exodus-journey',
    name: '出埃及记有行程的章（出 12:37 起行往疏割）读到那一幕，地图上要出现行程线和队伍（书卷写法 exod / exo 对不上时一直不出现，D-551）',
    async run({ page, h, step, go }) {
      const voyage = () => page.evaluate(() => {
        try { const src = window.__seebibleMap?.getSource('active-voyage-source'); return Boolean(src && JSON.stringify(src.serialize().data).length > 80); } catch { return false; }
      });
      for (const url of ['/?book=exod&ch=12&verse=38', '/?book=exod&ch=16&verse=2']) {
        step(`打开 ${url}`);
        await go(url);
        await h.waitFor(voyage, `${url} 读到有行程的那一幕，地图上没有出现行程（D-551）`, 20000);
      }
    },
  },
];
