/**
 * 博物馆「去地图看」请求的唯一构造处（D-382）
 * 博物馆卡片按钮、展馆全景按钮与网址 ?site=<id> 落地共用，保证三处飞到同一机位、切同一章与时代。
 * 网址落地时由 SeamlessAtlasView 动态 import，不进入口包。
 */

import { loadMuseumCityPack, loadMuseumIndex, type MuseumCityPack } from '../../data/archaeology/museumPackLoader';
import {
  resolveCardDetailCamera,
  resolveCityOverviewCamera,
  type Museum3DFocusRequest,
} from '../../data/archaeology/museumSiteCameras';
import { tryParseScriptureRef } from '../../utils/askbibleBridge';

export function parseFirstScripture(refs: string[]): { bookId: string; chapter: number } | null {
  for (const r of refs) {
    const parsed = tryParseScriptureRef(r);
    if (parsed) return parsed;
  }
  return null;
}

/** 一座展馆全部展品的现场请求（同城上下处导览用的 siblings） */
export function buildCityFocusRequests(cityPack: MuseumCityPack): Museum3DFocusRequest[] {
  // 文物馆里出土地不详的展品没有坐标，不进现场导览（城市展馆缺坐标的仍落在城中心）
  const onMap = cityPack.cards.filter((c) => c.coordinates || !c.nowAt);
  return onMap.map((card, i) => {
    const fb: [number, number] = card.coordinates
      ? [card.coordinates.lat, card.coordinates.lon]
      : cityPack.centerLatLon;
    const cam = resolveCardDetailCamera(cityPack.cityId, card.id, fb, card.mapFocus);
    const readParsed = parseFirstScripture(card.scriptureRefs);
    return {
      ...cam,
      bookId: cam.bookId ?? readParsed?.bookId,
      chapter: cam.chapter ?? readParsed?.chapter,
      cityId: cityPack.cityId,
      cityNameZh: cityPack.cityNameZh,
      cardId: card.id,
      titleZh: card.nameZh,
      subtitleZh: card.dimensions?.approxMeters ?? card.nameEn,
      certainty: card.certainty,
      imageUrl: card.imageUrl,
      siblingIndex: i,
    };
  });
}

/** 展馆全景请求 */
export function buildCityOverviewRequest(
  cityPack: MuseumCityPack,
  siblings: Museum3DFocusRequest[],
): Museum3DFocusRequest {
  const ov = resolveCityOverviewCamera(cityPack.cityId, cityPack.centerLatLon);
  // 全景没写书卷时，沿用同一时代展品的书卷与章，免得时代是「福音」、顶栏还停在「创世记」
  const sameEra = siblings.find((f) => f.bookId && f.eraId === ov.eraId) ?? siblings.find((f) => f.bookId);
  return {
    ...ov,
    bookId: ov.bookId ?? sameEra?.bookId,
    chapter: ov.chapter ?? sameEra?.chapter,
    cityId: cityPack.cityId,
    cityNameZh: cityPack.cityNameZh,
    cardId: null,
    titleZh: `${cityPack.cityNameZh} · 现场`,
    subtitleZh: cityPack.cityNameEn,
    imageUrl: cityPack.heroImageUrl,
    siblings,
    siblingIndex: 0,
  };
}

/** 网址 ?site=<展品 id 或展馆 id>：找不到返回 null（未知 id 忽略） */
export async function resolveSiteFocusRequest(siteId: string): Promise<Museum3DFocusRequest | null> {
  const index = await loadMuseumIndex();
  const city = index.cities.find((c) => c.cityId === siteId);
  if (city) {
    const pack = await loadMuseumCityPack(city.cityId);
    return buildCityOverviewRequest(pack, buildCityFocusRequests(pack));
  }
  for (const c of index.cities) {
    const pack = await loadMuseumCityPack(c.cityId);
    if (!pack.cards.some((card) => card.id === siteId)) continue;
    const siblings = buildCityFocusRequests(pack);
    const hit = siblings.find((f) => f.cardId === siteId);
    return hit ? { ...hit, siblings } : null;
  }
  return null;
}
