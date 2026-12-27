/**
 * 圣经全书「从 A 到 B」固定路线转场数据结构（与 public/data/beats/*.json 绑定）
 */

export type TravelMode =
  | 'roman_ship'
  | 'galilee_boat'
  | 'ark'
  | 'camel_caravan'
  | 'exodus_pillar'
  | 'chariot_army'
  | 'foot_party'
  | 'exile_march'
  | 'epistle_courier'
  | 'aerial_cut';

export type ZoomProfile = 'local' | 'regional' | 'mediterranean' | 'epic';
export type JourneyWeather = 'calm' | 'headwind' | 'storm' | 'desert_heat' | 'pillar_cloud';
export type JourneyPace = 'slow' | 'normal' | 'urgent' | 'drift';

export interface RouteTransitionSpec {
  id: string;
  bookId: string;
  chapter: number;
  beatIndex: number;
  fromVerse: number;
  toVerse: number;
  fromPlaceId: string | null;
  toPlaceId: string | null;
  tier: 'S' | 'A' | 'B';
  mode: TravelMode;
  /** [lon, lat][] 高保真折线（至少 2 点；aerial_cut/epistle_courier 可省略） */
  waypoints?: [number, number][];
  /** 海上续接幕标记：起/终点在海中时维持中空海航视野 */
  startsAtSea?: boolean;
  endsAtSea?: boolean;
  zoomProfile: ZoomProfile;
  weather?: JourneyWeather;
  pace: JourneyPace;
  scriptureRef: string;
  notes?: string;
}

export interface JourneyTransitionsPack {
  version: number;
  generatedBy: string;
  stats: {
    total: number;
    tierS: number;
    tierA: number;
    tierB: number;
    books: number;
  };
  entries: RouteTransitionSpec[];
}
