/**
 * 资产库目录（public/assetlib/catalog.json，由 scripts/assets-build.py 生成）与章节场景描述
 * （public/data/scenes/<卷>/<章>.json，D-327 第 12 条）的类型。纯数据，不引用引擎。
 */

export type AssetKind = 'person' | 'building' | 'fauna' | 'flora' | 'prop';
export type AssetTier = 'far' | 'mid' | 'near';
/** draft 草稿 / reviewed 已审 / hold 暂缓（含占位图），D-327 第 9 条 */
export type AssetReviewStatus = 'draft' | 'reviewed' | 'hold';

export interface AssetFile {
  url: string;
  bytes: number;
  w: number;
  h: number;
}

export interface AssetEvidence {
  scripture: string[];
  archaeology: string;
  status: AssetReviewStatus;
}

export interface CatalogAsset {
  kind: AssetKind;
  zh: string;
  sizeM: number;
  /** 立牌画面从脚到顶的真实高度（米）；地图场景按统一比例尺定大小（D-510） */
  heightM?: number;
  aspect: number;
  /** 4x4 RGBA 模糊色块，base64（64 字节） */
  ph: string;
  hash: string;
  tiers: Record<AssetTier, AssetFile>;
  ktx2: Partial<Record<AssetTier, AssetFile>>;
  evidence: AssetEvidence;
}

export interface AssetCatalogIndex {
  version: number;
  fallbackUrl: string;
  books: Record<string, { url: string; bytes: number; assetCount: number }>;
}

export interface ScenesIndex {
  version: number;
  books: Record<string, number[]>;
}

export interface AssetCatalog {
  version: number;
  atlas: { far: AssetFile & { frames: Record<string, [number, number, number, number]> } };
  /** 场景里的其他写法 -> 资产编号（同一张图只登记一次） */
  aliases?: Record<string, string>;
  assets: Record<string, CatalogAsset>;
}

export type SceneAnchor =
  | 'center'
  | 'left'
  | 'right'
  | 'front-left'
  | 'front-right'
  | 'tent-door'
  | 'back-left'
  | 'far';

export interface SceneElement {
  id: string;
  asset: string;
  anchor: SceneAnchor;
  count?: number;
  action?: string;
  ref: string;
  /** 只在这几节出现（如 "6-14"）：随朗读进度上台、下台；不填则整章都在台上 */
  verses?: string;
  /** 同一元素多个实例的间距倍数（0–1，默认 1）：一船门徒、一群人围火时挤成一团 */
  spread?: number;
  /** 指定落点（场景排布单位，x 向东、z 向镜头，与锚点同一坐标）：湖面与湖岸这类要分清水陆的场景用，写了就不占锚点位（D-402） */
  at?: [number, number];
  /** 立牌放大倍数（0.5–3，默认 1）：如船要大到装得下人 */
  scale?: number;
  /** 小人头顶的短名（≤4 字），只给人物用 */
  label?: string;
  /** 上台那一节从另一个元素（同一个人）的位置走过来，如约 21:9 门徒从船边走到炭火旁（D-404） */
  enterFrom?: string;
  /** 走位：从第 from 节起站到 at（排布单位）；换节时走过去 2–3 秒再站定（D-404） */
  walk?: Array<{ from: number; at: [number, number] }>;
}

export interface SceneShot {
  id: string;
  verses: string;
  title: string;
  focus: string[];
}

export interface ChapterSceneSpec {
  book: string;
  chapter: number;
  status: AssetReviewStatus;
  description: string;
  place: { id: string; zh: string; ref: string };
  /** light：sun 已对过经文，挂场景时地图光线跟着这个时刻走（D-501，STAGE-PLAY-GUIDE §8 第 3 条） */
  time: { zh: string; ref: string; sun: 'dawn' | 'noon' | 'dusk' | 'night'; light?: boolean };
  elements: SceneElement[];
  shots: SceneShot[];
}
