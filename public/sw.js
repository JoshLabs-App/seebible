/* 看到 · 圣经世界（SeeBible）离线 Service Worker（Web / PWA 独立窗口离线支持） */

// 只管外壳和文件名自带哈希的资源；本脚本的缓存逻辑变了才需要改。不带哈希的目录看下面的 CONTENT_VERSIONS，不用手工记版本
const CACHE_VERSION = 'seebible-v12';
const SHELL_TIMEOUT_MS = 1500;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const DLC_CACHE = 'seebible-dlc-v1';
const DLC_INDEX_KEY = '/__seebible_dlc_index__';

const CORE_ONLY_PREFIXES = ['/assets/', '/dem-tiles/', '/fonts/', '/boot-poster.webp', '/basis/'];
const IMMUTABLE_PREFIXES = ['/dem/', '/sprites/', '/textures/', '/cosmic/', '/assetlib/', '/models/'];
const AUDIO_PREFIXES = ['/audio/', '/audio-bank/'];
const STATIC_ASSET_PREFIXES = [...CORE_ONLY_PREFIXES, ...IMMUTABLE_PREFIXES, ...AUDIO_PREFIXES];
// 文件名自带内容哈希、内容变了文件名必变的目录：留在 ASSET_CACHE，不需要内容指纹
const HASHED_NAME_PREFIXES = ['/assets/', '/assetlib/lib/'];

// 其余「缓存优先」目录的文件名不带版本，文件会被原地替换。构建时按产物里的真实文件给每个目录算一个内容指纹填到这里
// （scripts/sw-content-versions.mjs，由 vite.config.ts 调用）：目录里任何文件一变，指纹和缓存名跟着变，旧缓存在 activate 里清掉。
// 没经过构建（本机开发）时这里是空的，全部退回 ASSET_CACHE。
const CONTENT_VERSIONS = {
  /*__SW_CONTENT_VERSIONS__*/
};
const CONTENT_PREFIXES = Object.keys(CONTENT_VERSIONS);
const CONTENT_CACHES = Object.fromEntries(
  CONTENT_PREFIXES.map((prefix) => [
    prefix,
    `seebible-content-${prefix.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}-${CONTENT_VERSIONS[prefix]}`,
  ]),
);
const ACTIVE_CACHES = new Set([ASSET_CACHE, RUNTIME_CACHE, DLC_CACHE, ...Object.values(CONTENT_CACHES)]);

function contentPrefixOf(pathname) {
  if (HASHED_NAME_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  return CONTENT_PREFIXES.find((prefix) => pathname.startsWith(prefix)) || null;
}

function assetCacheFor(pathname) {
  const prefix = contentPrefixOf(pathname);
  return prefix ? CONTENT_CACHES[prefix] : ASSET_CACHE;
}

const SW_PRECACHE_IMMUTABLE = [
  '/dem-tiles/boot-pack.bin',
  '/fonts/Noto%20Sans%20Regular/0-255.pbf',
  '/fonts/Noto%20Sans%20Regular/8192-8447.pbf',
  /*__SW_CORE_PRECACHE__*/
];

let dlcSyncing = false;
let dlcTotalCount = 0;
const cachePromises = new Map();

function openCache(name) {
  let opened = cachePromises.get(name);
  if (!opened) {
    opened = caches.open(name);
    cachePromises.set(name, opened);
  }
  return opened;
}

/** 不带版本的文件进新缓存前向服务器核对一次（没变只回 304），免得把浏览器 HTTP 缓存里的旧文件又存进来 */
function fetchFresh(request) {
  if (typeof request !== 'string' && request.mode === 'navigate') return fetch(request);
  return fetch(request, { cache: 'no-cache' });
}

async function precache(url) {
  const pathname = new URL(url, self.location.origin).pathname;
  const cache = await openCache(assetCacheFor(pathname));
  if (!contentPrefixOf(pathname)) return cache.add(url);
  if (await cache.match(url)) return undefined;
  const res = await fetchFresh(url);
  if (res && res.status === 200) await cache.put(url, res);
  return undefined;
}

/** 这些目录以前都存在 ASSET_CACHE 里，现在各有自己的缓存；留在老地方的旧文件清掉，不再占空间 */
async function pruneLegacyContentEntries() {
  if (!CONTENT_PREFIXES.length) return;
  const cache = await openCache(ASSET_CACHE);
  const keys = await cache.keys();
  await Promise.all(
    keys.filter((req) => contentPrefixOf(new URL(req.url).pathname)).map((req) => cache.delete(req)),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .open(RUNTIME_CACHE)
        .then((cache) => cache.add('/index.html').catch(() => undefined)),
      Promise.allSettled(SW_PRECACHE_IMMUTABLE.map((u) => precache(u))),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => pruneLegacyContentEntries().catch(() => undefined))
      .then(() => self.registration.navigationPreload?.enable())
      .then(() => self.clients.claim()),
  );
});

function isPoisonedHtmlForAsset(pathname, res) {
  if (!res) return false;
  if (!STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('text/html');
}

async function cacheFirst(request) {
  const pathname = new URL(request.url).pathname;
  const versioned = contentPrefixOf(pathname) !== null;
  const cache = await openCache(assetCacheFor(pathname));
  const cached = await cache.match(request);
  if (cached) {
    if (!isPoisonedHtmlForAsset(pathname, cached)) return cached;
    await cache.delete(request);
  }

  try {
    const res = await (versioned ? fetchFresh(request) : fetch(request));
    if (isPoisonedHtmlForAsset(pathname, res)) {
      return new Response('Not Found', { status: 404, statusText: 'Not Found' });
    }
    if (res && res.status === 200) {
      await cache.put(request, res.clone());
    }
    return res;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

function isStaticSiteNav(url) {
  const p = url.pathname;
  if (p === '/download' || p === '/download/' || p === '/privacy' || p === '/privacy/') {
    return true;
  }
  if (p === '/') {
    const mapParams = ['embed', 'book', 'ch', 'chapter', 'lang', 'mode', 'shellPlayer', 'seamless', 'verse', 'place', 'journey'];
    return !mapParams.some((k) => url.searchParams.has(k));
  }
  return false;
}

/**
 * 外壳秒开（网络优先 + 1500ms 超时兜底缓存）：
 * 在线时优先拉取最新 index.html 防止复用已下线的旧 chunk 造成白屏，弱网超时回退本地外壳。
 */
async function shellFirst(event, url) {
  const cache = await openCache(RUNTIME_CACHE);
  const net = (async () => {
    const res = (await event.preloadResponse) || (await fetch(event.request));
    const ct = (res?.headers.get('content-type') || '').toLowerCase();
    if (res && res.status === 200 && ct.includes('text/html') && !isStaticSiteNav(url)) {
      await cache.put('/index.html', res.clone());
    }
    return res;
  })();
  event.waitUntil(net.catch(() => undefined));
  const cached = await cache.match('/index.html');
  if (!cached) {
    try {
      return await net;
    } catch {
      return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    }
  }
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), SHELL_TIMEOUT_MS));
  const winner = await Promise.race([net.catch(() => null), timeout]);
  return winner && winner.status === 200 ? winner : cached;
}

async function networkFirst(request, cacheName, fallbackPath) {
  const cache = await openCache(cacheName);
  try {
    const res = await fetch(request);
    if (res && res.status === 200) {
      await cache.put(request, res.clone());
    }
    return res;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackPath) {
      const fallback = await cache.match(fallbackPath);
      if (fallback) return fallback;
    }
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

async function matchDlc(pathname) {
  const cache = await openCache(DLC_CACHE);
  return cache.match(pathname);
}

async function readDlcIndex(cache) {
  try {
    const res = await cache.match(DLC_INDEX_KEY);
    if (!res) return {};
    return (await res.json()) || {};
  } catch {
    return {};
  }
}

async function writeDlcIndex(cache, index) {
  await cache.put(
    DLC_INDEX_KEY,
    new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } }),
  );
}

async function syncDlc(allowDownload) {
  if (dlcSyncing) return;
  dlcSyncing = true;
  try {
    const res = await fetch('/dlc-manifest.json', { cache: 'no-store' });
    if (!res || !res.ok) return;
    const manifest = await res.json();
    const files = Array.isArray(manifest?.files) ? manifest.files : [];
    dlcTotalCount = files.length;

    const remote = new Map();
    for (const item of files) {
      const rel = String(item?.path || '').replace(/^\/+/, '');
      const sha = String(item?.sha256 || '').toLowerCase();
      if (!rel || rel.includes('..') || sha.length !== 64) continue;
      remote.set(rel, sha);
    }

    const cache = await caches.open(DLC_CACHE);
    const index = await readDlcIndex(cache);
    let dirty = false;
    for (const rel of Object.keys(index)) {
      const rSha = remote.get(rel);
      if (!rSha || rSha !== index[rel]) {
        await cache.delete(`/${rel}`);
        delete index[rel];
        dirty = true;
      }
    }
    if (dirty) await writeDlcIndex(cache, index);
    if (!allowDownload) return;

    const missing = [];
    for (const [rel, sha] of remote.entries()) {
      if (index[rel] !== sha) missing.push([rel, sha]);
    }
    if (missing.length === 0) return;

    let cursor = 0;
    let doneSinceSave = 0;
    const worker = async () => {
      while (cursor < missing.length) {
        const [rel, sha] = missing[cursor++];
        try {
          const r = await fetch(`/${rel}`, { cache: 'no-store' });
          if (r && r.ok && r.status === 200) {
            await cache.put(`/${rel}`, r);
            index[rel] = sha;
            doneSinceSave++;
            if (doneSinceSave >= 40) {
              doneSinceSave = 0;
              await writeDlcIndex(cache, index);
            }
          }
        } catch {
          // 弱网或离线时跳过，下次再补
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await writeDlcIndex(cache, index);
  } catch {
    // 静默容错
  } finally {
    dlcSyncing = false;
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SYNC_DLC') {
    event.waitUntil(syncDlc(Boolean(data.allowDownload)));
  } else if (data.type === 'GET_DLC_STATUS') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(DLC_CACHE);
        const index = await readDlcIndex(cache);
        event.ports?.[0]?.postMessage({
          syncing: dlcSyncing,
          cachedCount: Object.keys(index).length,
          totalCount: dlcTotalCount,
        });
      })(),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const { pathname } = url;

  if (
    pathname === '/pack-manifest.json' ||
    pathname === '/dlc-manifest.json' ||
    pathname === '/sw.js' ||
    pathname.startsWith('/downloads/')
  ) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  if (pathname.endsWith('.m4a') && AUDIO_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    if (request.headers.has('range')) {
      return;
    }
    event.respondWith(
      matchDlc(pathname).then((hit) => hit || cacheFirst(request)),
    );
    return;
  }

  if (CORE_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (IMMUTABLE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    event.respondWith(
      matchDlc(pathname).then((hit) => hit || cacheFirst(request)),
    );
    return;
  }

  if (isStaticSiteNav(url)) {
    event.respondWith(networkFirst(request, RUNTIME_CACHE, null));
    return;
  }

  const accept = request.headers.get('accept') || '';
  const isHtmlNav =
    request.mode === 'navigate' ||
    accept.includes('text/html') ||
    pathname === '/' ||
    pathname === '/index.html';

  if (isHtmlNav) {
    event.respondWith(shellFirst(event, url));
    return;
  }

  if (pathname.startsWith('/data/')) {
    event.respondWith(
      matchDlc(pathname).then((hit) => hit || networkFirst(request, RUNTIME_CACHE, null)),
    );
  }
});
