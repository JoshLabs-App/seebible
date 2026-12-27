/** 邮箱登录守护与登录回跳（D-525）：领到的会话不丢、后台不问、过期会提示、回跳不换页。 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSrc } from './_load.mjs';

let visibility = 'visible';
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, v),
  removeItem: (k) => void store.delete(k),
};
globalThis.document = Object.assign(new EventTarget(), {});
Object.defineProperty(globalThis.document, 'visibilityState', { get: () => visibility });
const win = new EventTarget();
const location = { pathname: '/web', search: '?tab=explore', hash: '' };
globalThis.window = Object.assign(win, {
  location,
  setInterval: () => 1,
  clearInterval: () => {},
  history: { replaceState: (_a, _b, u) => { location.replaced = u; } },
});

const mod = await loadSrc('src/utils/pendingEmailLogin.ts');
const ret = await loadSrc('src/utils/authReturn.ts');
const flush = () => new Promise((r) => setTimeout(r, 5));
const session = { sessionToken: 't', expiresAt: '', user: { id: 'u', email: 'a@b.co', name: 'a' } };
const save = () => mod.savePendingEmailLogin({ pendingId: 'p1', pick: 42, email: 'a@b.co' });

beforeEach(() => { store.clear(); visibility = 'visible'; location.replaced = undefined; });

test('等待期间守护者被停掉（重绘），领到的会话照样交出', async () => {
  save();
  let release;
  const got = [];
  const stop = mod.watchPendingEmailLogin((s) => got.push(s), () => new Promise((r) => { release = r; }));
  stop();
  release({ status: 'ok', session });
  await flush();
  assert.deepEqual(got, [session]);
  assert.equal(mod.readPendingEmailLogin(), null);
});

test('切去邮箱时不问服务器，回来立刻问', async () => {
  save();
  visibility = 'hidden';
  let calls = 0;
  const got = [];
  mod.watchPendingEmailLogin((s) => got.push(s), async () => { calls++; return { status: 'ok', session }; });
  await flush();
  assert.equal(calls, 0);
  visibility = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  await flush();
  assert.equal(calls, 1);
  assert.equal(got.length, 1);
});

test('过期时清掉并发出提示；网络失败继续等', async () => {
  save();
  let expired = 0;
  window.addEventListener(mod.PENDING_EXPIRED_EVENT, () => expired++);
  mod.watchPendingEmailLogin(() => {}, async () => ({ status: 'network_error' }))();
  await flush();
  assert.ok(mod.readPendingEmailLogin());
  mod.watchPendingEmailLogin(() => {}, async () => ({ status: 'expired' }));
  await flush();
  assert.equal(expired, 1);
  assert.equal(mod.readPendingEmailLogin(), null);
});

test('点「更换邮箱」主动清掉，不算过期', async () => {
  save();
  let expired = 0;
  window.addEventListener(mod.PENDING_EXPIRED_EVENT, () => expired++);
  mod.watchPendingEmailLogin(() => {}, async () => ({ status: 'pending' }));
  await flush();
  mod.clearPendingEmailLogin();
  window.dispatchEvent(new Event('focus'));
  await flush();
  assert.equal(expired, 0);
});

test('登录回跳：票据放进当前网址，不换页；别的路由不接', () => {
  const t = 'a'.repeat(64);
  assert.equal(ret.handleAuthReturnRoute(`/auth-return#sso=${t}`), true);
  assert.equal(location.replaced, `/web?tab=explore#sso=${t}`);
  location.replaced = undefined;
  assert.equal(ret.handleAuthReturnRoute('/auth-return'), true);
  assert.equal(location.replaced, undefined);
  assert.equal(ret.handleAuthReturnRoute('/jerusalem'), false);
});

test('页面整页重载后，接着原来那次登录等', async () => {
  save();
  const reloaded = await loadSrc('src/utils/pendingEmailLogin.ts');
  const asked = [];
  const got = [];
  reloaded.watchPendingEmailLogin((s) => got.push(s), async (id) => { asked.push(id); return { status: 'ok', session }; });
  await flush();
  assert.deepEqual(asked, ['p1']);
  assert.deepEqual(got, [session]);
});

// 会话只发一次：谁都不许绕开守护者自己去领，登录抽屉里再写轮询就会重演「点了邮件没登进」
test('只有 pendingEmailLogin 能去领邮件登录的会话，且页面级挂着守护', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url));
  const read = (f) => readFileSync(src + f, 'utf8');
  const users = readdirSync(src, { recursive: true })
    .map((f) => String(f).replaceAll('\\', '/'))
    .filter((f) => /\.tsx?$/.test(f) && /pollAskBibleEmailLink/.test(read(f)))
    .sort();
  assert.deepEqual(users, ['utils/askbibleAuth.ts', 'utils/pendingEmailLogin.ts']);
  assert.match(read('features/seamless/useAskBibleSync.ts'), /watchPendingEmailLogin\(/);
  assert.doesNotMatch(read('components/AskBibleLoginSheet.tsx'), /watchPendingEmailLogin/);
});
