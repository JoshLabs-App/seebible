/**
 * 首帧之后按需加载的 MapLibre 图层总入口（D-343）：
 * 涵盖现代参照国界与标签、圣经聚落标签、古道航线/地标/云雾、全卷章序路线控制器。
 */

export { addAncientWaterwaysLayers } from './ancientWaterwaysLayers';
export { addModernReferenceLayers } from './modernReferenceLayers';
export { animateOceanSurfWaves, hasActiveOceanCoastline } from './oceanWaveStyle';
export { addSettlementLayers, syncSettlementEmblemsForEra } from './settlementLayers';
export { addRoutesAndLandmarksLayers, bindRoutesAndLandmarksInteractions } from './vectorLayersBuilder';
export { BookChapterOverlayController } from './bookChapterOverlay';
export { buildCloudsGeoJson, buildLandmarksGeoJson, buildRouteEndpointsGeoJson, buildRoutesGeoJson } from './geoRouteMath';
export { watchLandmarkPictures } from './landmarkPictureLayer';
export { watchRouteEmphasis } from './routeEmphasisWatch';
