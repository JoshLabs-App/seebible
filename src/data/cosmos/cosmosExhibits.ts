/**
 * 宇宙天文馆图集记录（事项 243 · T5a）：读 public/data/packs/cosmos/exhibits.json（T4 做的，字段说明见 docs/COSMOS-EXHIBITS.md）。
 * 只在点开天文馆或在博物馆首页搜索时才下载；太空段（T6）以后也读这一份。status 为 hold 的一律不出现。
 */
import { fetchPackJson } from '../../utils/assetUrl';

export interface CosmosText {
  zh: string;
  en: string;
}

export interface CosmosExhibit {
  id: string;
  officialId: string | null;
  sourceGroup: string;
  pageUrl: string;
  officialTitle: string;
  title: CosmosText;
  object: CosmosText;
  category: '星云' | '星系' | '深空';
  type: '实拍' | '合成' | '构想';
  processing: CosmosText;
  releaseDate: string;
  latest: boolean;
  /** 官方署名原文，一字不改 */
  credit: string;
  license: { name: string; url: string };
  fovArcmin: { w: number; h: number } | null;
  distanceLy: number | null;
  distanceSource: string | null;
  distanceNote: string | null;
  constellation: { en: string; zh: string } | null;
  raText: string | null;
  decText: string | null;
  /** 页面没写、用通行值补的项：界面不当确切数据展示 */
  unverified: string[];
  images: { thumb: string; screen: string; tiles: string };
  edits: CosmosText;
  facts: { zh: string[]; en: string[] };
  status: 'published' | 'hold';
  /** 最近一次对官方页核对的日期 */
  checkedOn?: string;
  /** 宇宙之旅路线上的位置（T6，只有路线上那几张有）：level 是「飞到这里」的落点，from 到 to 是实拍卡浮出的层级段 */
  journey?: { level: number; from: number; to: number };
  files: { thumb: { width: number; height: number }; screen: { width: number; height: number } };
}

export interface CosmosExhibitsPack {
  items: CosmosExhibit[];
}

let cache: Promise<CosmosExhibit[]> | null = null;

export function loadCosmosExhibits(): Promise<CosmosExhibit[]> {
  if (!cache) {
    cache = fetchPackJson<CosmosExhibitsPack>('/data/packs/cosmos/exhibits.json').then(
      (d) => d.items.filter((e) => e.status === 'published'),
      (err) => {
        cache = null;
        throw err;
      },
    );
  }
  return cache;
}

/** 「最新」排：latest 为 true 的，发布日期新到旧 */
export function latestExhibits(items: CosmosExhibit[]): CosmosExhibit[] {
  return items.filter((e) => e.latest).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
}

export const COSMOS_SECTIONS = [
  { id: 'nebula', zh: '星云与恒星诞生', en: 'Nebulae and star birth', categories: ['星云'], verse: 'ps8_3' },
  { id: 'galaxy', zh: '星系与深空', en: 'Galaxies and deep space', categories: ['星系', '深空'], verse: 'isa40_26' },
] as const;

export function exhibitsOfSection(items: CosmosExhibit[], categories: readonly string[]): CosmosExhibit[] {
  return items.filter((e) => categories.includes(e.category)).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
}

/** 搜中英名、天体名、官方标题、编号、星座、发布方；空格隔开的几个词都要对上 */
export function searchCosmos(items: CosmosExhibit[], query: string): CosmosExhibit[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.filter((e) => {
    const all = [
      e.title.zh,
      e.title.en,
      e.object.zh,
      e.object.en,
      e.officialTitle,
      e.id,
      e.officialId ?? '',
      e.category,
      e.sourceGroup,
      e.unverified.includes('constellation') ? '' : `${e.constellation?.zh ?? ''} ${e.constellation?.en ?? ''}`,
    ]
      .join(' ')
      .toLowerCase();
    return words.every((w) => all.includes(w));
  });
}

/** 光年的写法：中文「约 6500 万光年」，英文「about 6.5 million light-years」 */
export function formatLightYears(ly: number, zh: boolean): string {
  if (zh) {
    if (ly >= 1e8) return `${trim(ly / 1e8)} 亿光年`;
    if (ly >= 1e4 && ly % 1e4 === 0) return `${trim(ly / 1e4)} 万光年`;
    if (ly >= 1e6) return `${trim(ly / 1e4)} 万光年`;
    return `${Math.round(ly).toLocaleString('en-US').replace(/,/g, ' ')} 光年`;
  }
  if (ly >= 1e9) return `${trim(ly / 1e9)} billion light-years`;
  if (ly >= 1e6) return `${trim(ly / 1e6)} million light-years`;
  return `${Math.round(ly).toLocaleString('en-US')} light-years`;
}

/** 光走过来要多久：距离几光年就是几年 */
export function formatLightTravel(ly: number, zh: boolean): string {
  if (zh) {
    if (ly >= 1e8) return `${trim(ly / 1e8)} 亿年`;
    if (ly >= 1e4) return `${trim(ly / 1e4)} 万年`;
    return `${Math.round(ly).toLocaleString('en-US').replace(/,/g, ' ')} 年`;
  }
  if (ly >= 1e9) return `${trim(ly / 1e9)} billion years`;
  if (ly >= 1e6) return `${trim(ly / 1e6)} million years`;
  return `${Math.round(ly).toLocaleString('en-US')} years`;
}

/** 画面实际宽高（光年）：视场角 × 距离。距离不是单一确切值的（有说明或待核）不算 */
export function physicalSizeLy(e: CosmosExhibit): { w: number; h: number } | null {
  if (!e.fovArcmin || !e.distanceLy || e.distanceNote || e.unverified.includes('distance') || e.unverified.includes('fov')) return null;
  const k = (Math.PI / 10800) * e.distanceLy;
  return { w: e.fovArcmin.w * k, h: e.fovArcmin.h * k };
}

export function formatSizeLy(v: number, zh: boolean): string {
  if (v >= 1e6) return zh ? `${trim(v / 1e4)} 万光年` : `${trim(v / 1e6)} million light-years`;
  if (v >= 1e4) return zh ? `${trim(v / 1e4)} 万光年` : `${Math.round(v).toLocaleString('en-US')} light-years`;
  if (v >= 100) return zh ? `${Math.round(v)} 光年` : `${Math.round(v)} light-years`;
  return zh ? `${v.toFixed(v >= 10 ? 0 : 1)} 光年` : `${v.toFixed(v >= 10 ? 0 : 1)} light-years`;
}

function trim(n: number): string {
  return n >= 100 ? String(Math.round(n)) : String(Number(n.toFixed(1)));
}
