/**
 * 博物馆内嵌入口的转接（D-526）：main.tsx 只引这个小文件，博物馆页面的依赖清单就不占首屏入口体积；
 * 真正的页面文件由 vite.config.ts 随网页一起预载，不多等一次来回。
 */
import { h, render } from 'preact';

export function mountMuseumEmbed(host: HTMLElement): void {
  void import('./MuseumEmbedRoot').then(({ MuseumEmbedRoot }) => render(h(MuseumEmbedRoot, null), host));
}
