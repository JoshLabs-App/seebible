"""按章路线静态图的截图部分（D-548）：capture.py <站点根网址> <输出目录> <键=网址路径>...
每章开一页（480×300、3 倍像素，出来是 1440×900），等页面标出 data-route-shot="ready" 再截；一章失败不影响别的章。"""
import asyncio
import sys
from playwright.async_api import async_playwright

base, out = sys.argv[1], sys.argv[2]
jobs = [a.split('=', 1) for a in sys.argv[3:]]


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        for key, path in jobs:
            ctx = await browser.new_context(viewport={'width': 480, 'height': 300}, device_scale_factor=3)
            page = await ctx.new_page()
            try:
                await page.goto(base + path)
                await page.wait_for_function("document.documentElement.dataset.routeShot === 'ready'", timeout=90000)
                await page.wait_for_timeout(700)
                await page.screenshot(path=f'{out}/{key}.png')
                print(f'OK {key}', flush=True)
            except Exception as err:  # noqa: BLE001
                print(f'FAIL {key} {str(err).splitlines()[0]}', flush=True)
            await ctx.close()
        await browser.close()


asyncio.run(main())
