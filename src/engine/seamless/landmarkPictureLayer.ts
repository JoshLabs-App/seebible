/**
 * 地名图片层（D-518）：近景在地名处立一张手绘图，取代三维村落 / 古迹模型。
 * - 只画与地名同一份数据（bible-landmarks），跟着时代、本章重点一起变；
 * - 图片等画面要用到才下载（setMissingStyleImageResolver），一张约 20KB；
 * - 章节场景挂在地图上时收起，免得两种画面叠在一起。
 */
import type * as maplibregl from 'maplibre-gl';
import type { ScenePicture } from '../../data/homeShowcaseScenes';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { FLAT_ICON_SIZE_STOPS, flatPicture, groundPicture, LANDMARK_ICON_SIZE_STOPS } from './landmarkPictureGround';
import { map3dModelsOn } from './museumFocusState';

export const LANDMARK_PICTURE_LAYER_ID = 'bible-landmarks-pictures';
/** 躺平贴地的那一层（地面小景类图，D-560）：图躺在地面上，随地图俯仰、旋转、缩放 */
export const LANDMARK_FLAT_LAYER_ID = 'bible-landmarks-pictures-flat';
const PIC_PREFIX = 'lmpic:';
const FLAT_PREFIX = 'lmflat:';
const TALL_FILTER = ['all', ['has', 'pic'], ['!', ['has', 'flat']]] as const;
const FLAT_FILTER = ['all', ['has', 'pic'], ['has', 'flat']] as const;
const MIN_ZOOM = 8.6;
const FLAT_MIN_ZOOM = 9;

const HOME_PICTURE_ID = 'home-scene-pictures';
const HOME_PICTURE_WIDTH = 240;

const bound = new WeakSet<maplibregl.Map>();

function bindImageLoader(map: maplibregl.Map): void {
  if (bound.has(map)) return;
  bound.add(map);
  map.setMissingStyleImageResolver(async (id) => {
    const flat = id.startsWith(FLAT_PREFIX);
    if ((!flat && !id.startsWith(PIC_PREFIX)) || map.hasImage(id)) return;
    const name = id.slice(flat ? FLAT_PREFIX.length : PIC_PREFIX.length);
    const full = name.startsWith('/');
    try {
      const img = await map.loadImage(resolveAssetUrl(full ? name : `/sprites/map/${name}.webp`));
      if (map.hasImage(id)) return;
      // 首页用的原图统一折成 240 宽；地名小图固定 2 倍像素，下载后先做落地处理（接地阴影 + 沙地渐隐，D-559）
      if (full) map.addImage(id, img.data, { pixelRatio: img.data.width / HOME_PICTURE_WIDTH });
      else map.addImage(id, groundedImage(img.data, flat), { pixelRatio: 2 });
    } catch {
      // 断网时这里就只剩地名，不影响地图
    }
  });
}

/** 解出像素，做落地处理，再包成 ImageData 交给地图；任何一步失败就用原图 */
function groundedImage(src: ImageBitmap | HTMLImageElement | ImageData, flat: boolean): ImageBitmap | HTMLImageElement | ImageData {
  try {
    const w = src.width;
    const h = src.height;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    if (!cx) return src;
    if (src instanceof ImageData) cx.putImageData(src, 0, 0);
    else cx.drawImage(src, 0, 0);
    const px = cx.getImageData(0, 0, w, h);
    const out = flat ? flatPicture(px) : groundPicture(px);
    return new ImageData(out.data, out.width, out.height);
  } catch {
    return src;
  }
}

/** 图片底边落在地名点上，文字写在图片下方 */
export function addLandmarkPictureLayer(map: maplibregl.Map, labelLayerId: string): void {
  bindImageLoader(map);
  if (map.getLayer(LANDMARK_PICTURE_LAYER_ID)) return;
  // 图片排在文字之上占位：地名文字遇到图片会自己换到旁边，不压在图上
  const after = map.getLayersOrder();
  const next = after[after.indexOf(labelLayerId) + 1];
  map.addLayer(
    {
      id: LANDMARK_PICTURE_LAYER_ID,
      type: 'symbol',
      source: 'bible-landmarks',
      minzoom: MIN_ZOOM,
      filter: TALL_FILTER as unknown as maplibregl.FilterSpecification,
      layout: {
        'icon-image': ['concat', PIC_PREFIX, ['get', 'pic']],
        'icon-anchor': 'bottom',
        'icon-size': ['interpolate', ['linear'], ['zoom'], ...LANDMARK_ICON_SIZE_STOPS.flat()],
        'icon-padding': 0,
        'icon-allow-overlap': false,
        'symbol-sort-key': ['get', 'sortKey'],
      },
      paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], MIN_ZOOM, 0, MIN_ZOOM + 0.5, 1] },
    },
    next,
  );
  // 躺平层放在地名文字下面：文字压在图上，图不挡字；图只当地面贴花，不参与避让
  map.addLayer(
    {
      id: LANDMARK_FLAT_LAYER_ID,
      type: 'symbol',
      source: 'bible-landmarks',
      minzoom: FLAT_MIN_ZOOM,
      filter: FLAT_FILTER as unknown as maplibregl.FilterSpecification,
      layout: {
        'icon-image': ['concat', FLAT_PREFIX, ['get', 'pic']],
        'icon-anchor': 'center', // 地名点在图正中；地名文字的偏移见 vectorLayersBuilder 里的 text-radial-offset
        'icon-pitch-alignment': 'map',
        'icon-rotation-alignment': 'map',
        'icon-size': ['interpolate', ['linear'], ['zoom'], ...FLAT_ICON_SIZE_STOPS.flat()],
        'icon-padding': 0,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'sortKey'],
      },
      paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], FLAT_MIN_ZOOM, 0, FLAT_MIN_ZOOM + 0.6, 1] },
    },
    labelLayerId,
  );
}

/** 首页精选现场：在镜头中心立这一幕的图；传 null 收掉（离开首页时） */
export function showScenePictures(
  map: maplibregl.Map,
  scene: { lat: number; lon: number; pictures: readonly ScenePicture[] } | null,
): void {
  if (!map.getStyle()) return;
  if (map.getLayer(HOME_PICTURE_ID)) map.removeLayer(HOME_PICTURE_ID);
  if (map.getSource(HOME_PICTURE_ID)) map.removeSource(HOME_PICTURE_ID);
  if (!scene) return;
  bindImageLoader(map);
  map.addSource(HOME_PICTURE_ID, {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: scene.pictures.map((p, i) => ({
        type: 'Feature',
        properties: { icon: PIC_PREFIX + p.url, size: p.size, order: i },
        geometry: { type: 'Point', coordinates: [scene.lon + (p.dLon ?? 0), scene.lat + (p.dLat ?? 0)] },
      })),
    },
  });
  map.addLayer({
    id: HOME_PICTURE_ID,
    type: 'symbol',
    source: HOME_PICTURE_ID,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-anchor': 'bottom',
      // 往下放一截，让整张图落在露出区域的中间
      'icon-offset': [0, 85],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 9, ['*', 0.3, ['get', 'size']], 13.2, ['get', 'size'], 15.5, ['*', 1.5, ['get', 'size']]],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['get', 'order'],
    },
  });
}

/** 章节场景 出现时收起图片；每帧只比一个布尔值 */
export function watchLandmarkPictures(map: maplibregl.Map, hasStage: () => boolean): void {
  let hidden: boolean | null = null;
  map.on('render', () => {
    if (!map.getLayer(LANDMARK_PICTURE_LAYER_ID)) {
      hidden = null;
      return;
    }
    const next = hasStage() || map3dModelsOn();
    if (next === hidden) return;
    hidden = next;
    const none = ['==', ['get', 'pic'], ''] as unknown as maplibregl.FilterSpecification;
    map.setFilter(LANDMARK_PICTURE_LAYER_ID, next ? none : (TALL_FILTER as unknown as maplibregl.FilterSpecification));
    if (map.getLayer(LANDMARK_FLAT_LAYER_ID)) map.setFilter(LANDMARK_FLAT_LAYER_ID, next ? none : (FLAT_FILTER as unknown as maplibregl.FilterSpecification));
  });
}
