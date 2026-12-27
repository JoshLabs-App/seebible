/**
 * 统一通行证与权威读经计划同步客户端（对接 sync.askbible.me / askbible.me/api/sync）
 * - 支持 .askbible.me 根域共享 SSO Cookie 自动免登、#sso= 一次性票据兑换、内嵌 iframe / 原生壳会话同步
 * - 对接权威读经计划摘要（GET /v1/sync/reading/summary）与双向章节打卡（POST /v1/sync/reading/complete-chapter）
 */

export interface AskBibleAccountUser {
  id: string;
  email: string;
  name: string;
}

export interface AskBibleAccountSession {
  sessionToken: string;
  expiresAt: string;
  user: AskBibleAccountUser;
}

export interface AskBibleTodayPlanItem {
  itemKey: string;
  track: string;
  bookId: string;
  kandaoId: string;
  bookName: { zhCN: string; zhTW: string; en: string };
  startChapter: number;
  endChapter: number;
  label: { zhCN: string; zhTW: string; en: string };
  done: boolean;
}

export interface AskBibleTodayPlan {
  planId: string;
  planName: { zhCN: string; zhTW: string; en: string };
  scopeKey: string;
  doneCount: number;
  totalCount: number;
  items: AskBibleTodayPlanItem[];
}

export interface AskBibleSyncedReading {
  completedByBook: Record<string, number[]>;
  completedChaptersCount: number;
  completedDaysCount: number;
  lastBookId?: string;
  lastChapter?: number;
  todayPlan: AskBibleTodayPlan | null;
}

const SESSION_KEY = 'askbible.web.member-session.v2';
const DEVICE_KEY = 'askbible.web.device-id.v1';
const API_CANDIDATES = ['https://sync.askbible.me', 'https://askbible.me/api/sync'] as const;
const SSO_TICKET_RE = /^[a-f0-9]{64}$/i;

function getLocalTzDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return 'seebible-web';
  }
}

export function readAskBibleSession(): AskBibleAccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AskBibleAccountSession>;
    if (!parsed?.sessionToken || !parsed.user?.id || !parsed.user?.email) return null;
    const exp = Date.parse(parsed.expiresAt || '');
    if (Number.isFinite(exp) && exp <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      sessionToken: parsed.sessionToken,
      expiresAt: parsed.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: parsed.user.id,
        email: parsed.user.email,
        name: parsed.user.name || parsed.user.email.split('@')[0] || parsed.user.email,
      },
    };
  } catch {
    return null;
  }
}

export function saveAskBibleSession(session: AskBibleAccountSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota
  }
  try {
    const wk = (window as unknown as {
      webkit?: { messageHandlers?: { SeeBibleNative?: { postMessage?: (msg: unknown) => void } } };
    }).webkit;
    wk?.messageHandlers?.SeeBibleNative?.postMessage?.({
      method: 'syncPassportSession',
      args: { sessionJson: session ? JSON.stringify(session) : '' },
    });
  } catch {
    // ignore non-iOS runtimes
  }
}

export function clearAskBibleSession(): void {
  saveAskBibleSession(null);
}

export async function signOutAskBibleSession(): Promise<void> {
  const prev = readAskBibleSession();
  clearAskBibleSession();
  for (const base of API_CANDIDATES) {
    try {
      await fetch(`${base}/v1/auth/logout`, {
        method: 'POST',
        credentials: 'omit',
        headers: prev?.sessionToken ? { Authorization: `Bearer ${prev.sessionToken}` } : {},
      });
      return;
    } catch {
      // try next
    }
  }
}

export async function deleteAskBibleAccount(): Promise<{ ok: true } | { ok: false; error: string }> {
  const prev = readAskBibleSession();
  if (!prev?.sessionToken) {
    return { ok: false, error: '当前未登录' };
  }
  let lastError = '注销账号失败，请稍后重试';
  for (const base of API_CANDIDATES) {
    try {
      const res = await fetch(`${base}/v1/auth/account`, {
        method: 'DELETE',
        credentials: 'omit',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${prev.sessionToken}`,
        },
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data?.ok !== false) {
        clearAskBibleSession();
        return { ok: true };
      }
      if (data?.error) lastError = data.error;
      if (res.status >= 400 && res.status < 500 && res.status !== 404) {
        return { ok: false, error: lastError };
      }
    } catch {
      // try next candidate endpoint
    }
  }
  return { ok: false, error: lastError };
}

function consumeUrlSsoTicket(): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  try {
    let ticket: string | null = null;
    const rawHash = window.location.hash || '';
    if (rawHash.includes('sso=')) {
      const hp = new URLSearchParams(rawHash.replace(/^#/, ''));
      const val = hp.get('sso');
      if (val) {
        hp.delete('sso');
        const nextHash = hp.toString();
        window.history?.replaceState?.(
          null,
          '',
          `${window.location.pathname}${window.location.search}${nextHash ? `#${nextHash}` : ''}`,
        );
        if (SSO_TICKET_RE.test(val)) ticket = val.toLowerCase();
      }
    }
    const rawSearch = window.location.search || '';
    if (!ticket && rawSearch.includes('sso=')) {
      const sp = new URLSearchParams(rawSearch);
      const val = sp.get('sso');
      if (val) {
        sp.delete('sso');
        const nextSearch = sp.toString();
        window.history?.replaceState?.(
          null,
          '',
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`,
        );
        if (SSO_TICKET_RE.test(val)) ticket = val.toLowerCase();
      }
    }
    return ticket;
  } catch {
    return null;
  }
}

/**
 * 自动同步跨站统一通行证状态（消费 URL 一次性票据 + 探测 .askbible.me 根域共享 Cookie）
 */
export async function syncAskBibleSsoSession(): Promise<{
  session: AskBibleAccountSession | null;
  changed: boolean;
}> {
  const stored = readAskBibleSession();
  const ticket = consumeUrlSsoTicket();
  if (ticket) {
    for (const base of API_CANDIDATES) {
      try {
        const res = await fetch(`${base}/v1/auth/sso/exchange`, {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            ticket,
            deviceId: getDeviceId(),
            deviceName: typeof navigator !== 'undefined' ? navigator.platform || 'Mobile' : 'Mobile',
            platform: 'kandao-web',
          }),
        });
        if (!res.ok) continue;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          sessionToken?: string;
          expiresAt?: string;
          user?: AskBibleAccountUser;
        };
        if (data?.ok && data.sessionToken && data.user?.id) {
          const next: AskBibleAccountSession = {
            sessionToken: data.sessionToken,
            expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
            user: {
              id: data.user.id,
              email: data.user.email,
              name: data.user.name || data.user.email.split('@')[0] || data.user.email,
            },
          };
          saveAskBibleSession(next);
          return {
            session: next,
            changed: stored?.sessionToken !== next.sessionToken || stored?.user.id !== next.user.id,
          };
        }
      } catch {
        // try next
      }
    }
  }

  for (const base of API_CANDIDATES) {
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (stored?.sessionToken) {
        headers.Authorization = `Bearer ${stored.sessionToken}`;
      }
      const res = await fetch(`${base}/v1/auth/sso`, {
        method: 'GET',
        credentials: 'omit',
        headers,
        cache: 'no-store',
      });
      if (!res.ok) continue;
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        signedIn?: boolean;
        revoked?: boolean;
        sessionToken?: string;
        expiresAt?: string;
        user?: AskBibleAccountUser;
      };
      if (!data?.ok) continue;
      if (data.signedIn && data.sessionToken && data.user?.id) {
        const next: AskBibleAccountSession = {
          sessionToken: data.sessionToken,
          expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
          user: {
            id: data.user.id,
            email: data.user.email,
            name: data.user.name || data.user.email.split('@')[0] || data.user.email,
          },
        };
        const changed = stored?.sessionToken !== next.sessionToken || stored?.user.id !== next.user.id;
        saveAskBibleSession(next);
        return { session: next, changed };
      }
      if (!data.signedIn && (data.revoked || stored)) {
        // 询问期间刚登录进来的新会话不能被旧会话的答复清掉
        const current = readAskBibleSession();
        if (current && current.sessionToken !== stored?.sessionToken) return { session: current, changed: true };
        clearAskBibleSession();
        return { session: null, changed: Boolean(stored) };
      }
      return { session: null, changed: false };
    } catch {
      // try next candidate
    }
  }
  return { session: stored, changed: false };
}

export async function decorateSiblingSsoUrl(
  targetUrl: string,
  sessionToken?: string | null,
): Promise<string> {
  const token = sessionToken || readAskBibleSession()?.sessionToken;
  if (!token) return targetUrl;
  try {
    const u = new URL(targetUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return targetUrl;
    if (u.hostname.includes('apps.apple.com') || u.hostname.includes('play.google.com')) {
      return targetUrl;
    }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 1500) : undefined;
    const res = await fetch(`${API_CANDIDATES[0]}/v1/auth/sso/ticket`, {
      method: 'POST',
      credentials: 'omit',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      ...(ctrl ? { signal: ctrl.signal } : {}),
    }).finally(() => {
      if (timer) window.clearTimeout(timer);
    });
    if (!res.ok) return targetUrl;
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ticket?: string };
    if (!data?.ok || !data.ticket || !SSO_TICKET_RE.test(data.ticket)) return targetUrl;
    const hp = new URLSearchParams(u.hash.replace(/^#/, ''));
    hp.set('sso', data.ticket);
    u.hash = hp.toString();
    return u.toString();
  } catch {
    return targetUrl;
  }
}

function parseSummaryPayload(summary: Record<string, unknown> | null | undefined): AskBibleSyncedReading | null {
  if (!summary || typeof summary !== 'object') return null;
  const completedByBook: Record<string, number[]> = {};
  const rawByBook = summary.completedByBook as Record<string, unknown> | undefined;
  if (rawByBook && typeof rawByBook === 'object') {
    for (const [k, v] of Object.entries(rawByBook)) {
      if (Array.isArray(v)) {
        const nums = v.map(Number).filter((n) => Number.isFinite(n) && n > 0);
        if (nums.length > 0) completedByBook[k.toLowerCase()] = nums;
      }
    }
  }
  const lp = summary.lastPosition as { kandaoId?: string; bookId?: string; chapter?: number } | null | undefined;
  const tpRaw = summary.todayPlan as AskBibleTodayPlan | null | undefined;
  const todayPlan =
    tpRaw && typeof tpRaw.planId === 'string' && Array.isArray(tpRaw.items) ? tpRaw : null;
  return {
    completedByBook,
    completedChaptersCount: Number(summary.completedChaptersCount || 0),
    completedDaysCount: Number(summary.completedDaysCount || 0),
    lastBookId:
      typeof lp?.kandaoId === 'string'
        ? lp.kandaoId.toLowerCase()
        : typeof lp?.bookId === 'string'
          ? lp.bookId.toLowerCase()
          : undefined,
    lastChapter: typeof lp?.chapter === 'number' && lp.chapter > 0 ? lp.chapter : undefined,
    todayPlan,
  };
}

/**
 * 拉取权威读经计划与已完成章节（GET /v1/sync/reading/summary）
 * 未登录时带 preview=1 取得当日默认循环读经计划，与 AskBible 100% 同源
 */
export async function fetchAskBibleReadingSync(
  sessionToken?: string | null,
): Promise<AskBibleSyncedReading | null> {
  const tzDate = getLocalTzDate();
  const query = sessionToken
    ? `?tzDate=${encodeURIComponent(tzDate)}`
    : `?tzDate=${encodeURIComponent(tzDate)}&preview=1`;
  for (const base of API_CANDIDATES) {
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const res = await fetch(`${base}/v1/sync/reading/summary${query}`, {
        method: 'GET',
        credentials: 'omit',
        headers,
        cache: 'no-store',
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        ok?: boolean;
        summary?: Record<string, unknown>;
      };
      if (!data?.ok || !data.summary) continue;
      return parseSummaryPayload(data.summary);
    } catch {
      // try next candidate
    }
  }
  return null;
}

/**
 * 双向打卡：在「看到」听完/读完一章后自动同步至 AskBible 读经计划与章节完成库
 */
export async function completeAskBibleReadingChapter(
  sessionToken: string,
  bookId: string,
  chapter: number,
  updateLastPosition = true,
): Promise<AskBibleSyncedReading | null> {
  const tzDate = getLocalTzDate();
  for (const base of API_CANDIDATES) {
    try {
      const res = await fetch(`${base}/v1/sync/reading/complete-chapter`, {
        method: 'POST',
        credentials: 'omit',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ bookId, chapter, tzDate, updateLastPosition }),
      });
      if (!res.ok) continue;
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        summary?: Record<string, unknown>;
      };
      if (!data?.ok || !data.summary) continue;
      return parseSummaryPayload(data.summary);
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function postAuthJson<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: T }> {
  let lastErr: unknown = null;
  for (const base of API_CANDIDATES) {
    try {
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as T;
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('network_error');
}

export interface OtpSendResult {
  ok: true;
  pendingId?: string;
  pick?: number;
}

export async function sendAskBibleEmailOtp(
  email: string,
  locale = 'zh-CN',
  fromNativeApp = false,
): Promise<OtpSendResult | { ok: false; error: string }> {
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: false, error: '请输入正确的邮箱地址' };
  }
  try {
    const { ok, status, data } = await postAuthJson<{
      ok?: boolean;
      code?: string;
      error?: string;
      pendingId?: string;
      pick?: number;
    }>('/v1/auth/otp/send', {
      email: trimmed,
      locale,
      app: 'kandao',
      link: true,
      // 从 App 里发起：确认页点完给一个「返回 App」按钮
      ...(fromNativeApp ? { back: true } : {}),
    });
    if (!ok || !data?.ok) {
      if (status === 429) {
        return { ok: false, error: '发送过于频繁，请稍后再试' };
      }
      return {
        ok: false,
        error: data?.code === 'invalid_email' ? '邮箱格式不正确' : data?.error || '发送失败，请稍后重试',
      };
    }
    return {
      ok: true,
      ...(typeof data.pendingId === 'string' ? { pendingId: data.pendingId } : {}),
      ...(typeof data.pick === 'number' ? { pick: data.pick } : {}),
    };
  } catch {
    return { ok: false, error: '网络异常，请检查连接' };
  }
}

export type EmailLinkPollResult =
  | { status: 'ok'; session: AskBibleAccountSession }
  | { status: 'pending' }
  | { status: 'expired' }
  | { status: 'network_error' };

export async function pollAskBibleEmailLink(
  pendingId: string,
  locale = 'zh-CN',
): Promise<EmailLinkPollResult> {
  for (const base of API_CANDIDATES) {
    try {
      const res = await fetch(`${base}/v1/auth/otp/verify`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          pendingId,
          locale,
          deviceId: getDeviceId(),
          deviceName: typeof navigator !== 'undefined' ? navigator.platform || 'Mobile' : 'Mobile',
          platform: 'web',
        }),
      });
      if (res.status === 409) return { status: 'pending' };
      // 服务器一时出错不等于链接失效：试下一个地址，都不行就接着等
      if (res.status === 429 || res.status >= 500) continue;
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sessionToken?: string;
        expiresAt?: string;
        user?: AskBibleAccountUser;
      };
      if (!res.ok || !data?.ok || !data.sessionToken || !data.user?.id) {
        return { status: 'expired' };
      }
      const session: AskBibleAccountSession = {
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
        user: {
          id: data.user.id,
          email: data.user.email,
          name: data.user.name || data.user.email.split('@')[0] || data.user.email,
        },
      };
      saveAskBibleSession(session);
      return { status: 'ok', session };
    } catch {
      // try next candidate
    }
  }
  return { status: 'network_error' };
}

export async function verifyAskBibleEmailOtp(
  email: string,
  codeInput: string,
): Promise<{ ok: true; session: AskBibleAccountSession } | { ok: false; error: string }> {
  const trimmed = email.trim().toLowerCase();
  const code = codeInput.trim().replace(/\D/g, '');
  if (!trimmed || code.length !== 6) {
    return { ok: false, error: '请输入 6 位数字验证码' };
  }
  try {
    const { ok, data } = await postAuthJson<{
      ok?: boolean;
      sessionToken?: string;
      expiresAt?: string;
      user?: AskBibleAccountUser;
      error?: string;
    }>('/v1/auth/otp/verify', {
      email: trimmed,
      code,
      locale: 'zh-CN',
      deviceId: getDeviceId(),
      deviceName: typeof navigator !== 'undefined' ? navigator.platform || 'Mobile' : 'Mobile',
      platform: 'web',
    });
    if (!ok || !data?.ok || !data.sessionToken || !data.user?.id) {
      return { ok: false, error: data?.error || '验证码无效或已过期' };
    }
    const session: AskBibleAccountSession = {
      sessionToken: data.sessionToken,
      expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || data.user.email.split('@')[0] || data.user.email,
      },
    };
    saveAskBibleSession(session);
    return { ok: true, session };
  } catch {
    return { ok: false, error: '网络异常，请稍后重试' };
  }
}
