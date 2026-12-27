/**
 * 每日读经计划状态与本地持久化（零外部依赖，支持按卷顺序逐章打卡）
 */

export interface ReadingPlanState {
  bookId: string;
  dailyCount: number;
  /** 按书卷记录已读完的章号 */
  completedByBook: Record<string, number[]>;
  /** 当前正在读的章号 */
  currentChapterByBook: Record<string, number>;
}

const STORAGE_KEY = 'seebible_reading_plan_v1';

const DEFAULT_STATE: ReadingPlanState = {
  bookId: 'gen',
  dailyCount: 3,
  completedByBook: {},
  currentChapterByBook: { gen: 1 },
};

export function loadReadingPlan(): ReadingPlanState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<ReadingPlanState>;
    return {
      bookId: typeof parsed.bookId === 'string' && parsed.bookId ? parsed.bookId : 'gen',
      dailyCount:
        typeof parsed.dailyCount === 'number' && parsed.dailyCount >= 1 && parsed.dailyCount <= 10
          ? parsed.dailyCount
          : 3,
      completedByBook:
        parsed.completedByBook && typeof parsed.completedByBook === 'object'
          ? parsed.completedByBook
          : {},
      currentChapterByBook:
        parsed.currentChapterByBook && typeof parsed.currentChapterByBook === 'object'
          ? parsed.currentChapterByBook
          : { gen: 1 },
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveReadingPlan(state: ReadingPlanState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储受限时静默降级
  }
}

export interface TodayPlanSummary {
  dayIndex: number;
  chapters: number[];
  doneCount: number;
  nextUnread: number;
}

/**
 * 根据已读章数推算「今日计划」要读的章号区间（例如第 1 天 1–3 章）
 */
export function computeTodayPlan(
  completed: readonly number[],
  totalChapters: number,
  dailyCount: number,
): TodayPlanSummary {
  const doneSet = new Set(completed);
  let firstUnread = 1;
  while (firstUnread <= totalChapters && doneSet.has(firstUnread)) {
    firstUnread++;
  }
  if (firstUnread > totalChapters) {
    const start = Math.max(1, totalChapters - dailyCount + 1);
    const chapters = Array.from({ length: totalChapters - start + 1 }, (_, i) => start + i);
    return {
      dayIndex: Math.ceil(totalChapters / dailyCount),
      chapters,
      doneCount: chapters.length,
      nextUnread: totalChapters,
    };
  }
  const dayIndex = Math.floor((firstUnread - 1) / dailyCount) + 1;
  const start = (dayIndex - 1) * dailyCount + 1;
  const end = Math.min(totalChapters, start + dailyCount - 1);
  const chapters = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const doneCount = chapters.filter((c) => doneSet.has(c)).length;
  return {
    dayIndex,
    chapters,
    doneCount,
    nextUnread: firstUnread,
  };
}

export interface SeamlessCameraSnapshot {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface SeamlessViewSnapshot {
  tab: 'journey' | 'read' | 'scripture' | 'bible' | 'museum' | 'explore';
  bookId: string;
  chapter: number;
  scrollVerse: number;
  scriptureSnap: 'half' | 'full';
  era: string;
  basemapStyle: 'parchment' | 'satellite';
  followMap: boolean;
  takenOver: boolean;
  camera: SeamlessCameraSnapshot | null;
  cameraSchema?: number;
}

const VIEW_SNAPSHOT_KEY = 'seebible_view_snapshot_v1';
const CURRENT_CAMERA_SCHEMA = 2;

export function loadSeamlessViewSnapshot(): SeamlessViewSnapshot | null {
  try {
    const raw = localStorage.getItem(VIEW_SNAPSHOT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SeamlessViewSnapshot>;
    const validTab =
      p.tab === 'journey' ||
      p.tab === 'read' ||
      p.tab === 'scripture' ||
      p.tab === 'bible' ||
      p.tab === 'explore'
        ? p.tab
        : 'read';
    const validSnap = p.scriptureSnap === 'half' ? 'half' : 'full';
    // 卫星图只在本次会话内生效：重开一律回古沙盘矢量底图，避免长期占用栅格瓦片内存与流量（JOSHUA 2026-12-08）
    const validStyle: SeamlessViewSnapshot['basemapStyle'] = 'parchment';
    const isCurrentSchema = p.cameraSchema === CURRENT_CAMERA_SCHEMA;
    const cam =
      isCurrentSchema &&
      p.camera &&
      typeof p.camera.lat === 'number' &&
      Number.isFinite(p.camera.lat) &&
      typeof p.camera.lon === 'number' &&
      Number.isFinite(p.camera.lon) &&
      typeof p.camera.zoom === 'number' &&
      Number.isFinite(p.camera.zoom)
        ? {
            lat: p.camera.lat,
            lon: p.camera.lon,
            zoom: p.camera.zoom,
            pitch: typeof p.camera.pitch === 'number' && Number.isFinite(p.camera.pitch) ? p.camera.pitch : 36,
            bearing: typeof p.camera.bearing === 'number' && Number.isFinite(p.camera.bearing) ? p.camera.bearing : 0,
          }
        : null;
    return {
      tab: validTab,
      bookId: typeof p.bookId === 'string' && p.bookId ? p.bookId : 'gen',
      chapter: typeof p.chapter === 'number' && p.chapter >= 1 ? Math.floor(p.chapter) : 1,
      scrollVerse: typeof p.scrollVerse === 'number' && p.scrollVerse >= 1 ? Math.floor(p.scrollVerse) : 1,
      scriptureSnap: validSnap,
      era: typeof p.era === 'string' && p.era ? p.era : 'all',
      basemapStyle: validStyle,
      followMap: typeof p.followMap === 'boolean' ? p.followMap : true,
      takenOver: isCurrentSchema && typeof p.takenOver === 'boolean' ? p.takenOver : false,
      camera: cam,
      cameraSchema: CURRENT_CAMERA_SCHEMA,
    };
  } catch {
    return null;
  }
}

export function saveSeamlessViewSnapshot(snapshot: SeamlessViewSnapshot): void {
  try {
    localStorage.setItem(
      VIEW_SNAPSHOT_KEY,
      JSON.stringify({ ...snapshot, cameraSchema: CURRENT_CAMERA_SCHEMA }),
    );
  } catch {
    // 隐私模式或存储受限时静默降级
  }
}
