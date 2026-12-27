/**
 * 地名搜索下拉面板（随顶栏懒加载）：输入地名列出两组结果——
 * 「圣经地点」用 ALL_BIBLE_LANDMARKS（与地图上古地名同源）；
 * 「现代地名」用 public/data/modern-places.json（国家 + 城镇，中英名，scripts/build-modern-places.mjs 生成），
 * 打开面板时才下载。点一项或回车选第一项；点别处 / Esc 收起。
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/seamless/place-search.css';
import { SfIcon } from '../../components/SfIcons';
import { ALL_BIBLE_LANDMARKS } from '../../data/bibleAllRoutes';
import type { BibleLandmarkSpec } from '../../data/bibleWorldTypes';
import { resolveAssetUrl } from '../../utils/assetUrl';

/** 现代地名：只飞过去，不弹圣经地点卡 */
export interface ModernPlacePick {
  kind: 'modern';
  lat: number;
  lon: number;
  zoom: number;
}
export type PlacePick = BibleLandmarkSpec | ModernPlacePick;

const MAX_PER_GROUP = 6;

const norm = (s: string) => s.toLowerCase().replace(/[\s·・、，,（）()/'’.-]/g, '');

const scoreText = (text: string, q: string) => (text.startsWith(q) ? 3 : text.includes(q) ? 2 : 0);

/** 同名地点只留一个（不同时代重复收录的） */
const BIBLE_INDEX = (() => {
  const seen = new Set<string>();
  return ALL_BIBLE_LANDMARKS.filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true))).map((p) => ({
    spec: p,
    name: norm(p.name),
    region: norm(p.ancientRegion),
    summary: norm(p.summary),
  }));
})();

export function searchBiblePlaces(query: string): BibleLandmarkSpec[] {
  const q = norm(query);
  if (!q) return [];
  const scored: { spec: BibleLandmarkSpec; score: number }[] = [];
  for (const it of BIBLE_INDEX) {
    let score = scoreText(it.name, q) * 2;
    if (!score && it.region.includes(q)) score = 2;
    // 简介只在输中文时参与（英文短词如「tel」会在简介里大量误中）
    if (!score && !/[a-z]/.test(q) && it.summary.includes(q)) score = 1;
    if (score) scored.push({ spec: it.spec, score: score * 10 + (it.spec.tier === 1 ? 1 : 0) });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.spec.name.length - b.spec.name.length)
    .slice(0, MAX_PER_GROUP)
    .map((s) => s.spec);
}

/** modern-places.json 每行：[经度, 纬度, 中文名, 英文名, 所属国家中文名, 缩放级]，按人口从大到小（国家在最前） */
type ModernRow = [number, number, string, string, string, number];

let modernRowsPromise: Promise<ModernRow[]> | null = null;
function loadModernRows(): Promise<ModernRow[]> {
  modernRowsPromise ??= fetch(resolveAssetUrl('data/modern-places.json'))
    .then((r) => (r.ok ? r.json() : { p: [] }))
    .then((j: { p: ModernRow[] }) => j.p)
    .catch(() => {
      modernRowsPromise = null;
      return [];
    });
  return modernRowsPromise;
}

export function searchModernPlaces(rows: readonly ModernRow[], query: string): ModernRow[] {
  const q = norm(query);
  if (!q) return [];
  const hits: { row: ModernRow; score: number }[] = [];
  for (const row of rows) {
    const score = Math.max(scoreText(norm(row[2]), q), scoreText(norm(row[3]), q));
    if (score) hits.push({ row, score });
    if (hits.length > 400) break;
  }
  // 稳定排序：同分时保持人口顺序
  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PER_GROUP)
    .map((h) => h.row);
}

interface MapPlaceSearchPanelProps {
  onPick: (pick: PlacePick) => void;
  onClose: () => void;
}

export function MapPlaceSearchPanel({ onPick, onClose }: MapPlaceSearchPanelProps) {
  const [query, setQuery] = useState('');
  const [modernRows, setModernRows] = useState<ModernRow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const bible = useMemo(() => searchBiblePlaces(query), [query]);
  const modern = useMemo(() => searchModernPlaces(modernRows, query), [modernRows, query]);

  useEffect(() => {
    inputRef.current?.focus();
    let alive = true;
    void loadModernRows().then((rows) => alive && setModernRows(rows));
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.('.map-place-search')) onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      alive = false;
      document.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);

  const toPick = (row: ModernRow): ModernPlacePick => ({ kind: 'modern', lon: row[0], lat: row[1], zoom: row[5] });
  const pick = (p: PlacePick) => {
    inputRef.current?.blur();
    onPick(p);
  };
  const first: PlacePick | null = bible[0] ?? (modern[0] ? toPick(modern[0]) : null);

  return (
    <div className="map-place-search-panel" role="dialog" aria-label="搜索地名">
      <div className="map-place-search-field">
        <SfIcon name="search" size={15} />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          placeholder="搜索地名，如 伯利恒、特拉维夫"
          value={query}
          onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'Enter' && first) pick(first);
          }}
        />
      </div>
      {query.trim() !== '' && (
        <ul className="map-place-search-list" role="listbox">
          {bible.length === 0 && modern.length === 0 && <li className="map-place-search-empty">没有找到这个地名</li>}
          {bible.length > 0 && <li className="map-place-search-group">圣经地点</li>}
          {bible.map((p) => (
            <li key={p.id}>
              <button type="button" role="option" aria-selected={false} onClick={() => pick(p)}>
                <span className="map-place-search-name">{p.name}</span>
                <span className="map-place-search-meta">
                  {p.ancientRegion} · {p.bookTag}
                </span>
              </button>
            </li>
          ))}
          {modern.length > 0 && <li className="map-place-search-group">现代地名</li>}
          {modern.map((row) => (
            <li key={`${row[0]},${row[1]}`}>
              <button type="button" role="option" aria-selected={false} onClick={() => pick(toPick(row))}>
                <span className="map-place-search-name">{row[2] || row[3]}</span>
                <span className="map-place-search-meta">{[row[2] ? row[3] : '', row[4]].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
          {modern.length > 0 && <li className="map-place-search-credit">现代地名数据：GeoNames（CC BY 4.0）· Wikidata</li>}
        </ul>
      )}
    </div>
  );
}
