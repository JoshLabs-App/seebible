/**
 * 章节场景性能遥测环缓（D-327 第 15 条）：
 * 记录主地图 / 沙盒章节加载的首帧、首镜头、全就绪耗时、下载字节与显存占用，
 * 环形保留最近 40 条至内存与 localStorage，并暴露 window.__seebiblePerfReport。
 */
import type { QualityTier } from './deviceQuality';

export interface ChapterPerfRecord {
  key: string;
  book: string;
  chapter: number;
  source: 'map' | 'sandbox';
  format: 'webp' | 'ktx2';
  quality: QualityTier;
  firstFrameMs?: number;
  shotReadyMs?: number;
  allReadyMs: number;
  downloadedBytes: number;
  gpuBytes: number;
  drawCalls?: number;
  requests: number;
  ts: number;
}

export interface PerfSummary {
  count: number;
  avgAllReadyMs: number;
  p95GpuBytes: number;
  latest: ChapterPerfRecord | null;
}

declare global {
  interface Window {
    __seebiblePerfReport?: () => PerfSummary;
  }
}

const STORAGE_KEY = 'seebible:perf-telemetry-v1';
const MAX_RECORDS = 40;

function loadStored(): ChapterPerfRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(-MAX_RECORDS) as ChapterPerfRecord[];
  } catch {
    return [];
  }
}

const records: ChapterPerfRecord[] = loadStored();

export function recordChapterPerf(rec: Omit<ChapterPerfRecord, 'ts'>): void {
  const entry: ChapterPerfRecord = { ...rec, ts: Date.now() };
  records.push(entry);
  if (records.length > MAX_RECORDS) {
    records.splice(0, records.length - MAX_RECORDS);
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    }
  } catch {
    // 隐私模式或存储配额满时静默忽略
  }
}

export function getPerfRecords(): ChapterPerfRecord[] {
  return [...records];
}

export function getPerfSummary(): PerfSummary {
  const count = records.length;
  if (count === 0) {
    return { count: 0, avgAllReadyMs: 0, p95GpuBytes: 0, latest: null };
  }
  const sumMs = records.reduce((sum, r) => sum + r.allReadyMs, 0);
  const sortedGpu = records.map((r) => r.gpuBytes).sort((a, b) => a - b);
  const p95Idx = Math.min(count - 1, Math.max(0, Math.ceil(count * 0.95) - 1));
  return {
    count,
    avgAllReadyMs: Math.round(sumMs / count),
    p95GpuBytes: sortedGpu[p95Idx],
    latest: records[count - 1],
  };
}

if (typeof window !== 'undefined') {
  window.__seebiblePerfReport = () => getPerfSummary();
}
