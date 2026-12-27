/**
 * 全圣经地理与全部 32 条历史路线数据本体（按需懒加载模块）
 * 由 bibleAllRoutes.ts 的 warmFullBibleRoutes() 动态加载，绝不直接打进首屏包。
 */

import {
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from './bibleWorldTypes';
import { GENESIS_LANDMARK_SPOTS, GENESIS_ROUTES } from './genesisWorldAtlas';
import { ACTS_PAUL_LANDMARKS, ACTS_PAUL_ROUTES } from './routes/actsPaul';
import { GOSPELS_LANDMARKS, GOSPELS_ROUTES } from './routes/gospels';
import { OT_EXODUS_LANDMARKS, OT_EXODUS_ROUTES } from './routes/otExodus';
import { OT_KINGDOM_EXILE_LANDMARKS, OT_KINGDOM_EXILE_ROUTES } from './routes/otKingdomExile';
import { SAMUEL_LANDMARKS } from './routes/samuelLandmarks';

const GENESIS_AS_BIBLE_LANDMARKS: BibleLandmarkSpec[] = GENESIS_LANDMARK_SPOTS.map((sp) => ({
  id: sp.id,
  eraIds: ['genesis'],
  name: sp.name,
  ancientRegion: sp.ancientRealm,
  bookTag: sp.chapterTag,
  lat: sp.lat,
  lon: sp.lon,
  tier: sp.priority >= 94 ? 1 : 2,
  weight: sp.priority,
  certainty: sp.certainty,
  summary: `${sp.featureTag}。${sp.geographyFeature}`,
  scriptureKey: sp.scriptureKey,
}));

const GENESIS_LABEL_U: Record<string, number> = {
  route_noah_babel: 0.48,
  route_abraham_call: 0.34,
  route_abraham_egypt: 0.46,
  route_abraham_rescue: 0.58,
  route_abraham_moriah: 0.52,
  route_rebekah_bride: 0.32,
  route_isaac_negev: 0.44,
  route_jacob_odyssey: 0.62,
  route_esau_seir: 0.58,
  route_joseph_egypt: 0.54,
};

const GENESIS_AS_BIBLE_ROUTES: BibleRouteSpec[] = GENESIS_ROUTES.map((r) => ({
  id: r.id,
  eraId: 'genesis',
  order: r.order,
  label: r.label,
  shortLabel: r.shortLabel,
  bookTag: r.eraTag,
  protagonist: r.protagonist,
  distanceKm: r.distanceKm,
  isPrimaryTrunk: r.isDefaultTrunk,
  certainty: r.order === 1 ? 'mainstream' : 'certain',
  scriptureKey: r.scriptureKey,
  summary: r.summary,
  spotIds: r.spotIds,
  wayPoints: r.wayPoints,
  labelU: GENESIS_LABEL_U[r.id] ?? 0.5,
}));

export const ALL_BIBLE_LANDMARKS: BibleLandmarkSpec[] = [
  ...GENESIS_AS_BIBLE_LANDMARKS,
  ...OT_EXODUS_LANDMARKS,
  ...OT_KINGDOM_EXILE_LANDMARKS,
  ...SAMUEL_LANDMARKS,
  ...GOSPELS_LANDMARKS,
  ...ACTS_PAUL_LANDMARKS,
];

export const ALL_BIBLE_ROUTES: BibleRouteSpec[] = [
  ...GENESIS_AS_BIBLE_ROUTES,
  ...OT_EXODUS_ROUTES,
  ...OT_KINGDOM_EXILE_ROUTES,
  ...GOSPELS_ROUTES,
  ...ACTS_PAUL_ROUTES,
].sort((a, b) => a.order - b.order);
