#!/usr/bin/env node
/**
 * 看到（SeeBible）iOS App Store Connect 自动提审脚本：
 * - 从 apps/seebible-ios/project.yml 读取 MARKETING_VERSION、CURRENT_PROJECT_VERSION 与 PRODUCT_BUNDLE_IDENTIFIER
 * - 创建或复用目标版本，轮询等待 Build PROCESSING -> VALID 并绑定
 * - 更新 zh-Hans / en-US 的 whatsNew（严格遵守 4.3(a) & 2.5.2 规范）
 * - 刷新 appStoreReviewDetails 的新版英文审核备注
 * - 提交 App Review（默认 AFTER_APPROVAL）并复查最终状态为 WAITING_FOR_REVIEW
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PROJECT_YML = fs.readFileSync(path.join(ROOT, 'apps/seebible-ios/project.yml'), 'utf8');
const defaultMarketing = PROJECT_YML.match(/MARKETING_VERSION:\s*"?([0-9.]+)"?/)?.[1] ?? '1.2.0';
const defaultBuild = PROJECT_YML.match(/CURRENT_PROJECT_VERSION:\s*"?(\d+)"?/)?.[1] ?? '2';
const defaultBundleId =
  PROJECT_YML.match(/PRODUCT_BUNDLE_IDENTIFIER:\s*([A-Za-z0-9._-]+)/)?.[1] ?? 'com.seebible.atlas';

const TARGET_VERSION = process.env.ASC_TARGET_VERSION?.trim() || defaultMarketing;
const TARGET_BUILD = process.env.ASC_TARGET_BUILD?.trim() || defaultBuild;
const BUNDLE_ID = process.env.ASC_BUNDLE_ID?.trim() || defaultBundleId;
const RELEASE_TYPE = process.env.ASC_RELEASE_TYPE?.trim() || 'AFTER_APPROVAL';
const DRY_RUN = process.argv.includes('--dry-run');

const ASC_API_KEY_ID = process.env.ASC_API_KEY_ID?.trim() || '9HDA27WY8C';
const ASC_API_KEY_ISSUER_ID =
  process.env.ASC_API_KEY_ISSUER_ID?.trim() || 'a56f0624-e4a4-438d-be5d-92403dd9969b';

const WHATS_NEW = {
  'zh-Hans': [
    '1. 新增「圣经博物馆」资料库：收录 10 座展馆 87 件古近东与地中海考古文物图鉴，支持耶路撒冷、巴比伦、迦百农等展馆与 3D 地图一键联动。',
    '2. 真实比例耶路撒冷与 78 处全时代 3D 聚落：升级城墙、圣殿、城外农田与多时代街道场景，支持按书卷与历史时期切换。',
    '3. 全圣经 66 卷人物立牌与沉浸声景：扩充至 580+ 专属历史人物形象，新增创世记、大洪水、过红海与加利利海风浪立体现场及实景环境音。',
    '4. 优化首屏地图加载速度与离线资源缓存体验，提升大地图缩放流畅度，并完善可选账号同步与自助注销功能。',
  ].join('\n'),
  'en-US': [
    '1. New Bible Museum Archive: Explore 10 galleries and 87 archaeological artifacts from the Ancient Near East and Mediterranean with direct links to 3D map sites.',
    '2. True-Scale Living Jerusalem & 78 Era-Specific 3D Settlements: Upgraded city walls, Temple stages, surrounding farmlands, and historical period switching across all 66 books.',
    '3. Expanded 3D Scenes & Cast: Added 580+ historical character figures, immersive soundscapes, and interactive 3D dioramas for Creation, the Flood, the Red Sea crossing, and the Sea of Galilee.',
    '4. Faster initial 3D map startup, smoother zooming, improved offline resource caching, and in-app account deletion for optional progress sync.',
  ].join('\n'),
};

const REVIEW_NOTES = [
  'Dear Apple App Review Team,',
  '',
  `Thank you for reviewing SeeBible - 3D Bible Atlas v${TARGET_VERSION} (Bundle ID: ${BUNDLE_ID}).`,
  '',
  '1. Clear Differentiation from Our Other App "AskBible" (Guideline 4.3(a) Clarification):',
  'Our developer account also publishes "AskBible", which is a text-centric Bible reading, audio listening, and devotional study app.',
  '"SeeBible - 3D Bible Atlas" is a completely separate, purpose-built 3D Interactive Geography & Historical Diorama product with a distinct architecture, UI, and primary user value:',
  '- AskBible focuses on reading chapters, text search, and daily audio study plans.',
  '- SeeBible focuses on real-time 3D WebGL2 topographic elevation maps (continuous zoom from a 4K globe down to 30m DEM Holy Land terrain), 32 animated historical migration/voyage routes, 78 era-specific 3D settlements (including true-scale multi-period Jerusalem), 580+ historical character figures, a Bible Museum Archive of 10 galleries and 87 archaeological artifacts, and interactive 3D miniature historical dioramas (Creation, Flood, Red Sea Crossing, Sinai, Temple, Galilee, Areopagus, and Patmos).',
  'The two apps serve fundamentally different use cases (text reading vs. 3D spatial/geographical exploration) and do not duplicate each other\'s core experience.',
  '',
  '2. Native Capabilities & Offline-First Architecture (Guideline 4.2 Clarification):',
  '- Core 3D elevation meshes, textures, monuments, and scene packs are bundled locally inside the app and served instantaneously offline via WKURLSchemeHandler (seebible://app/), with optional offline caching for extended resources — the app works without requiring an internet connection.',
  '- Native iOS integrations include CoreHaptics tactile feedback, dynamic status bar theming, native system share sheets (UIActivityViewController), and background/lock-screen audio controls (MPNowPlayingInfoCenter & AVAudioSession).',
  '',
  '3. Optional Account Sync & In-App Account Deletion (Guideline 5.1.1(v) Clarification):',
  '- No login, subscription, or payment is required to explore any 3D map, diorama, route, or museum feature.',
  '- Users may optionally sign in via email verification code inside the Read tab to sync reading progress across devices. Signed-in users can permanently delete their account and synced data directly in-app (Account & Sync sheet -> "删除账号" -> "确认永久删除", backed by DELETE /v1/auth/account).',
  '',
  '4. Quick Review Walkthrough:',
  '- Launch the app: immediately opens the interactive 3D terrain atlas (drag to orbit/pan, pinch to zoom).',
  '- Use the bottom navigation tabs ("路线" Routes, "读经" Read, "旅程" Journey, "探索" Explore) to switch between 3D routes, synchronized chapter audio/3D dioramas, book journeys, and the Bible Museum Archive.',
  '- Tap any 3D landmark or museum artifact to inspect archaeological confidence ratings and historical site details.',
  '',
  'Thank you for your time and review!',
].join('\n');

function resolveKeyPath() {
  const candidates = [
    process.env.ASC_API_KEY_PATH?.trim(),
    path.join(ROOT, `AA/AuthKey_${ASC_API_KEY_ID}.p8`),
    path.join(os.homedir(), `.appstoreconnect/private_keys/AuthKey_${ASC_API_KEY_ID}.p8`),
    path.join(os.homedir(), `.private_keys/AuthKey_${ASC_API_KEY_ID}.p8`),
  ].filter(Boolean);
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error(`Missing AuthKey_${ASC_API_KEY_ID}.p8 in ~/.appstoreconnect/private_keys/`);
}

const ASC_API_KEY_PATH = resolveKeyPath();

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function ascToken() {
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: ASC_API_KEY_ID, typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(
    JSON.stringify({
      iss: ASC_API_KEY_ISSUER_ID,
      iat: now,
      exp: now + 1200,
      aud: 'appstoreconnect-v1',
    }),
  );
  const data = `${header}.${payload}`;
  const key = fs.readFileSync(ASC_API_KEY_PATH, 'utf8');
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return `${data}.${sig.toString('base64url')}`;
}

function ascRequest(method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      `https://api.appstoreconnect.apple.com${apiPath}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${ascToken()}`,
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode ?? 0, body: parsed, raw });
        });
      },
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function fail(label, res) {
  throw new Error(
    `${label} -> ${res.status}: ${typeof res.raw === 'string' ? res.raw.slice(0, 800) : JSON.stringify(res.body)}`,
  );
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findApp() {
  const res = await ascRequest(
    'GET',
    `/v1/apps?filter[bundleId]=${encodeURIComponent(BUNDLE_ID)}&limit=1`,
  );
  if (res.status !== 200) fail('list apps', res);
  const app = res.body?.data?.[0];
  if (!app) throw new Error(`App not found: ${BUNDLE_ID}`);
  return app;
}

async function listVersions(appId) {
  const res = await ascRequest(
    'GET',
    `/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=20`,
  );
  if (res.status !== 200) fail('list versions', res);
  return res.body?.data ?? [];
}

async function findOrCreateVersion(appId) {
  const versions = await listVersions(appId);
  const match = versions.find((v) => v.attributes?.versionString === TARGET_VERSION);
  if (match) return { version: match, versions };

  const create = await ascRequest('POST', '/v1/appStoreVersions', {
    data: {
      type: 'appStoreVersions',
      attributes: {
        platform: 'IOS',
        versionString: TARGET_VERSION,
        releaseType: RELEASE_TYPE,
      },
      relationships: {
        app: { data: { type: 'apps', id: appId } },
      },
    },
  });
  if (create.status === 201) {
    console.log(`→ Created App Store version ${TARGET_VERSION}`);
    return { version: create.body?.data, versions };
  }

  const open = versions.find((v) =>
    ['REJECTED', 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'METADATA_REJECTED'].includes(
      v.attributes?.appStoreState,
    ),
  );
  if (!open) fail('create version', create);
  return { version: open, versions };
}

async function setReleaseType(versionId) {
  const res = await ascRequest('PATCH', `/v1/appStoreVersions/${versionId}`, {
    data: {
      type: 'appStoreVersions',
      id: versionId,
      attributes: { releaseType: RELEASE_TYPE },
    },
  });
  if (res.status !== 200) fail('set release type', res);
  console.log(`→ Release type: ${RELEASE_TYPE}`);
}

async function waitForBuild(appId) {
  const deadline = Date.now() + 30 * 60 * 1000;
  while (Date.now() < deadline) {
    const res = await ascRequest(
      'GET',
      `/v1/builds?filter[app]=${appId}&sort=-uploadedDate&limit=15`,
    );
    if (res.status !== 200) fail('list builds', res);
    const builds = res.body?.data ?? [];
    const match = builds.find(
      (b) =>
        String(b.attributes?.version) === TARGET_BUILD &&
        (b.attributes?.expired === false || b.attributes?.expired == null),
    );
    if (match) {
      const state = match.attributes?.processingState;
      console.log(`→ Build ${TARGET_BUILD}: ${state}`);
      if (state === 'VALID') return match;
      if (state === 'INVALID') throw new Error(`Build ${TARGET_BUILD} processing failed`);
    } else {
      console.log(`→ Waiting for build ${TARGET_BUILD} to appear…`);
    }
    await sleep(30_000);
  }
  throw new Error(`Timed out waiting for build ${TARGET_BUILD} to process`);
}

async function assignBuild(versionId, buildId) {
  const res = await ascRequest('PATCH', `/v1/appStoreVersions/${versionId}`, {
    data: {
      type: 'appStoreVersions',
      id: versionId,
      relationships: { build: { data: { type: 'builds', id: buildId } } },
    },
  });
  if (res.status !== 200) fail('assign build', res);
  console.log(`→ Build ${TARGET_BUILD} assigned to version ${TARGET_VERSION}`);
}

async function ensureWhatsNew(versionId) {
  const res = await ascRequest(
    'GET',
    `/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations?limit=50`,
  );
  if (res.status !== 200) fail('list version localizations', res);
  const locs = res.body?.data ?? [];
  for (const loc of locs) {
    const locale = loc.attributes?.locale;
    const whatsNew = WHATS_NEW[locale];
    if (!whatsNew) continue;
    const patch = await ascRequest('PATCH', `/v1/appStoreVersionLocalizations/${loc.id}`, {
      data: {
        type: 'appStoreVersionLocalizations',
        id: loc.id,
        attributes: { whatsNew },
      },
    });
    if (patch.status !== 200) fail(`patch version loc ${locale}`, patch);
    console.log(`→ Updated What's New (${locale})`);
  }
}

async function ensureReviewDetails(versionId, existingVersions) {
  const res = await ascRequest('GET', `/v1/appStoreVersions/${versionId}/appStoreReviewDetail`);
  if (res.status === 200 && res.body?.data?.id) {
    const detailId = res.body.data.id;
    const patch = await ascRequest('PATCH', `/v1/appStoreReviewDetails/${detailId}`, {
      data: {
        type: 'appStoreReviewDetails',
        id: detailId,
        attributes: { notes: REVIEW_NOTES },
      },
    });
    if (patch.status !== 200) fail('patch review detail', patch);
    console.log(`→ Updated App Review Notes (${detailId})`);
    return;
  }

  let contactAttrs = {};
  for (const v of existingVersions) {
    if (v.id === versionId) continue;
    const prev = await ascRequest('GET', `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`);
    if (prev.status === 200 && prev.body?.data?.attributes) {
      const a = prev.body.data.attributes;
      contactAttrs = {
        contactFirstName: a.contactFirstName,
        contactLastName: a.contactLastName,
        contactPhone: a.contactPhone,
        contactEmail: a.contactEmail,
        demoAccountRequired: false,
      };
      break;
    }
  }

  const create = await ascRequest('POST', '/v1/appStoreReviewDetails', {
    data: {
      type: 'appStoreReviewDetails',
      attributes: {
        ...contactAttrs,
        notes: REVIEW_NOTES,
      },
      relationships: {
        appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
      },
    },
  });
  if (create.status !== 201) fail('create review detail', create);
  console.log(`→ Created App Review Detail with updated notes`);
}

async function findOpenReviewSubmission(appId) {
  const res = await ascRequest('GET', `/v1/apps/${appId}/reviewSubmissions?limit=10`);
  if (res.status !== 200) fail('list review submissions', res);
  const submissions = res.body?.data ?? [];
  const unresolved = submissions.find((s) => s.attributes?.state === 'UNRESOLVED_ISSUES');
  if (unresolved) return unresolved;
  const draft = submissions.find((s) => s.attributes?.state === 'READY_FOR_REVIEW');
  if (draft) return draft;
  return null;
}

async function submitForReview(appId, versionId) {
  const open = await findOpenReviewSubmission(appId);
  let submissionId;

  if (open) {
    submissionId = open.id;
    console.log(`→ Reusing review submission ${submissionId}`);
    const item = await ascRequest('POST', '/v1/reviewSubmissionItems', {
      data: {
        type: 'reviewSubmissionItems',
        relationships: {
          reviewSubmission: { data: { type: 'reviewSubmissions', id: submissionId } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: String(versionId) } },
        },
      },
    });
    if (item.status !== 201 && !JSON.stringify(item.body).includes('already')) {
      fail('add review submission item', item);
    }
  } else {
    const create = await ascRequest('POST', '/v1/reviewSubmissions', {
      data: {
        type: 'reviewSubmissions',
        attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: appId } } },
      },
    });
    if (create.status !== 201) fail('create review submission', create);
    submissionId = create.body?.data?.id;
    console.log(`→ Created review submission ${submissionId}`);

    const item = await ascRequest('POST', '/v1/reviewSubmissionItems', {
      data: {
        type: 'reviewSubmissionItems',
        relationships: {
          reviewSubmission: { data: { type: 'reviewSubmissions', id: submissionId } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: String(versionId) } },
        },
      },
    });
    if (item.status !== 201) fail('add review submission item', item);
  }

  const deadline = Date.now() + 30 * 60 * 1000;
  while (Date.now() < deadline) {
    const submit = await ascRequest('PATCH', `/v1/reviewSubmissions/${submissionId}`, {
      data: { type: 'reviewSubmissions', id: submissionId, attributes: { submitted: true } },
    });
    if (submit.status === 200) {
      console.log('→ Submitted for App Review');
      return;
    }
    const detail = submit.body?.errors?.[0]?.detail ?? submit.status;
    console.log(`→ Not ready yet: ${detail}`);
    await sleep(30_000);
  }
  throw new Error('Timed out submitting for review.');
}

async function main() {
  const app = await findApp();
  console.log(`→ App ${app.attributes?.name} (${BUNDLE_ID}, id=${app.id})`);

  if (DRY_RUN) {
    console.log(`→ Dry run ok: target=${TARGET_VERSION} (${TARGET_BUILD}), key=${ASC_API_KEY_ID}`);
    return;
  }

  const { version, versions } = await findOrCreateVersion(app.id);
  console.log(`→ Version ${version.attributes?.versionString} [${version.attributes?.appStoreState}]`);

  const build = await waitForBuild(app.id);
  await assignBuild(version.id, build.id);
  await setReleaseType(version.id);
  await ensureWhatsNew(version.id);
  await ensureReviewDetails(version.id, versions);
  await submitForReview(app.id, version.id);

  const after = await listVersions(app.id);
  const current = after.find((v) => v.id === version.id);
  console.log(
    `Done. ${TARGET_VERSION} (${TARGET_BUILD}) final state: ${current?.attributes?.appStoreState} (${RELEASE_TYPE}).`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
