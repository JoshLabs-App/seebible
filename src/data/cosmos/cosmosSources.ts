/**
 * 「图片与数据来源」页的数据（事项 243 · T7）：把本应用用到的每一张图、每一份数据的作者、授权、改动列全。
 * 三份来源合成一页：
 *   - 静态部分 public/data/packs/cosmos/sources.json（地球、海深、夜面、在线地图、HYG 星表、自画的图、坐标出处）；
 *   - 天文馆图集 exhibits.json（每条 published 一行，署名原文、授权、原发布页、改动都读记录，不重抄）；
 *   - 太空贴图 textures.json（同上，按来源站点分成「NASA SVS」与「Solar System Scope」两组）。
 * 以后在 exhibits.json / textures.json 加一条 published 记录，这一页自动多一行；tests/cosmos-sources.test.mjs 核对「每条 published 都出现」。
 * 这个文件只被点开才下载的来源页引用，不进首屏、不进博物馆预载。
 */
import type { CosmosExhibit } from './cosmosExhibits';
import type { CosmosKind, CosmosText } from '../cosmosKinds';
import { fetchPackJson } from '../../utils/assetUrl';

export interface SourceRow {
  id: string;
  name: CosmosText;
  kind: CosmosKind;
  /** 类型小标签旁的一句说明 */
  kindNote?: CosmosText;
  /** 用在哪里 */
  use?: CosmosText;
  /** 官方署名原文，一字不改 */
  credit: string;
  creditNote?: CosmosText;
  publisher?: string;
  license?: { name: string; url: string } | null;
  pageUrl?: string;
  pageLabel?: CosmosText;
  /** 我们做的改动 */
  edits?: CosmosText;
  /** 核不实的部分：页面上写「待核」 */
  pending?: CosmosText;
  /** 线上数据文件（相对站点根的路径） */
  download?: { path: string; label: CosmosText };
  checkedOn?: string;
}

export interface SourceGroup {
  id: string;
  title: CosmosText;
  intro?: CosmosText;
  rows: SourceRow[];
  /** 本组出现过的类型（页面上每组标题旁各标一枚） */
  kinds: CosmosKind[];
}

interface StaticGroup {
  id: string;
  kind: CosmosKind;
  kindNote?: CosmosText;
  title: CosmosText;
  intro?: CosmosText;
  rows: Omit<SourceRow, 'kind' | 'kindNote'>[];
}

export interface SourcesFile {
  disclaimer: CosmosText;
  groups: StaticGroup[];
}

export interface TextureRecord {
  id: string;
  status: 'published' | 'hold';
  title: CosmosText;
  category: 'texture' | 'sky';
  label: string;
  credit: string;
  creditNote?: CosmosText;
  license: { name: string; url: string; quote?: string };
  pageUrl: string;
  edits: CosmosText;
  note?: CosmosText;
  checkedOn?: string;
}

export const NOT_ENDORSED: CosmosText = {
  zh: '本应用不是 NASA、ESA、CSA、STScI、ESO 的官方产品，也没有得到它们的背书。',
  en: 'This app is not an official product of NASA, ESA, CSA, STScI or ESO, and is not endorsed by them.',
};

const KIND_OF_EXHIBIT_TYPE: Record<CosmosExhibit['type'], CosmosKind> = { 实拍: 'photo', 合成: 'synthetic', 构想: 'artist' };
const KIND_OF_TEXTURE_LABEL: Record<string, CosmosKind> = { 实拍拼图: 'photo', 合成纹理: 'synthetic' };

/** 天文馆图集：每条 published 一行 */
export function exhibitRows(items: CosmosExhibit[]): SourceRow[] {
  return items
    .filter((e) => e.status === 'published')
    .map((e) => ({
      id: e.id,
      name: { zh: `${e.title.zh}（${e.officialId ?? e.id}）`, en: `${e.title.en} (${e.officialId ?? e.id})` },
      kind: KIND_OF_EXHIBIT_TYPE[e.type],
      kindNote: e.processing,
      credit: e.credit,
      publisher: e.sourceGroup,
      license: e.license,
      pageUrl: e.pageUrl,
      edits: e.edits,
      checkedOn: e.checkedOn,
    }));
}

/** 太空贴图：每条 published 一行，按来源站点分组（nasa.gov 归 NASA SVS，solarsystemscope.com 归 Solar System Scope，其余进「其他」） */
export function textureGroups(items: TextureRecord[]): SourceGroup[] {
  const hostOf = (u: string) => {
    try {
      return new URL(u).hostname;
    } catch {
      return '';
    }
  };
  const rowOf = (t: TextureRecord): SourceRow => ({
    id: t.id,
    name: t.title,
    kind: KIND_OF_TEXTURE_LABEL[t.label] ?? 'synthetic',
    kindNote: t.note,
    credit: t.credit,
    creditNote: t.creditNote,
    publisher: hostOf(t.pageUrl).endsWith('solarsystemscope.com') ? 'Solar System Scope' : 'NASA Scientific Visualization Studio',
    license: { name: t.license.name, url: t.license.url },
    pageUrl: t.pageUrl,
    edits: t.edits,
    checkedOn: t.checkedOn,
  });
  const pub = items.filter((t) => t.status === 'published');
  const by = (pred: (host: string) => boolean) => pub.filter((t) => pred(hostOf(t.pageUrl))).map(rowOf);
  const nasa = by((h) => h.endsWith('nasa.gov'));
  const sss = by((h) => h.endsWith('solarsystemscope.com'));
  const other = by((h) => !h.endsWith('nasa.gov') && !h.endsWith('solarsystemscope.com'));
  const mk = (id: string, title: CosmosText, intro: CosmosText | undefined, rows: SourceRow[]): SourceGroup[] =>
    rows.length ? [{ id, title, intro, rows, kinds: kindsOf(rows) }] : [];
  return [
    ...mk('textures-nasa', { zh: '月球与全天星图', en: 'The Moon and the all-sky star map' }, {
      zh: '月球是 NASA 月球勘测轨道器相机的真实拼图；全天星图是按星表实测位置与亮度绘制的，不是照片。署名取自 NASA 科学可视化工作室页面的 Credits 区原文。',
      en: 'The Moon is a mosaic of real Lunar Reconnaissance Orbiter camera images; the all-sky map is plotted from measured catalogue positions and brightness, not a photograph. Credits are copied from the credits block of the NASA Scientific Visualization Studio pages.',
    }, nasa),
    ...mk('textures-sss', { zh: '太阳与行星贴图', en: 'Sun and planet textures' }, {
      zh: 'Solar System Scope 的贴图，按 CC BY 4.0 提供（可改编、可再分发，须署名）。它们是据 NASA 等数据合成的纹理，不是照片。我们缩放并转成 WebP，没有调色。',
      en: 'Textures from Solar System Scope under CC BY 4.0 (adaptation and redistribution allowed with credit). They are synthesized from NASA and other data, not photographs. We resized them and converted to WebP without colour changes.',
    }, sss),
    ...mk('textures-other', { zh: '其他太空贴图', en: 'Other space textures' }, undefined, other),
  ];
}

function kindsOf(rows: SourceRow[]): CosmosKind[] {
  return [...new Set(rows.map((r) => r.kind))];
}

/** 合成整页：静态组与数据生成的图集、贴图两组按下面的顺序排好 */
export function buildSourceGroups(file: SourcesFile, exhibits: CosmosExhibit[], textures: TextureRecord[]): SourceGroup[] {
  const staticGroups: SourceGroup[] = file.groups.map((g) => {
    const rows: SourceRow[] = g.rows.map((r) => ({ ...r, kind: g.kind, kindNote: g.kindNote }));
    return { id: g.id, title: g.title, intro: g.intro, rows, kinds: [g.kind] };
  });
  const order = ['earth-day', 'terrain', 'earth-night', 'map-imagery'];
  const head = staticGroups.filter((g) => order.includes(g.id));
  const tail = staticGroups.filter((g) => !order.includes(g.id));
  const tex = textureGroups(textures);
  const gallery = exhibitRows(exhibits);
  const galleryGroup: SourceGroup[] = gallery.length
    ? [
        {
          id: 'gallery',
          title: { zh: '宇宙天文馆图集', en: 'Cosmic Observatory gallery' },
          intro: {
            zh: '天文馆里每一张照片的官方署名原文、授权、原发布页和我们做的改动，由天文馆的记录生成。我们只缩放、转格式、切块放大用的分块，没有调色、加锐或裁剪。',
            en: 'The official credit line, licence, original release page and our changes for every photograph in the Observatory, generated from its records. We only resize, convert format and cut zoom tiles; no colour grading, sharpening or cropping.',
          },
          rows: gallery,
          kinds: kindsOf(gallery),
        },
      ]
    : [];
  // 顺序：地球、海深、夜面、在线地图、月球与星图、太阳与行星、近邻恒星、自画的图、天文馆图集、坐标出处
  const nearStars = tail.filter((g) => g.id === 'near-stars');
  const own = tail.filter((g) => g.id === 'own-images');
  const rest = tail.filter((g) => g.id !== 'near-stars' && g.id !== 'own-images');
  return [...head, ...tex, ...nearStars, ...own, ...galleryGroup, ...rest];
}

let sourcesCache: Promise<SourcesFile> | null = null;
let texturesCache: Promise<TextureRecord[]> | null = null;

export function loadCosmosSourcesFile(): Promise<SourcesFile> {
  if (!sourcesCache) {
    sourcesCache = fetchPackJson<SourcesFile>('/data/packs/cosmos/sources.json').catch((err) => {
      sourcesCache = null;
      throw err;
    });
  }
  return sourcesCache;
}

export function loadCosmosTextures(): Promise<TextureRecord[]> {
  if (!texturesCache) {
    texturesCache = fetchPackJson<{ items: TextureRecord[] }>('/data/packs/cosmos/textures.json').then(
      (d) => d.items.filter((t) => t.status === 'published'),
      (err) => {
        texturesCache = null;
        throw err;
      },
    );
  }
  return texturesCache;
}
