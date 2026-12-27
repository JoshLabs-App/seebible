#!/usr/bin/env node
/**
 * 批量调用 Google Gemini API (`gemini-api image -m gemini-nano-banana-2.1`) 生成 3:4 竖版高清原图。
 * 支持：
 *   --mode rework|queue|polish41  (rework: 8 张硬伤返工; queue: 238 张队列; polish41: 7 核心 + 34 纯画封面)
 *   --wave A4-rest|A5|A6|A7|A8  (仅 queue 模式按波次筛选)
 *   --concurrency 6         (默认 6)
 *   --size 1K               (默认 1K)
 *   --limit 1000            (最多处理条数)
 *   --dry-run               (仅预览清洗后 Prompt 与队列数量，不发起 API 请求)
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, 'assets-source/sprint-raw');
const QUEUE_PATH = path.join(RAW_DIR, 'queue-3x4.json');
const MANIFEST_PATH = path.join(RAW_DIR, 'manifest.jsonl');
const QA_DIR = path.join(RAW_DIR, '_qa');
const BACKUP_DIR = path.join(RAW_DIR, '_rework_backup');
const FAILURES_PATH = path.join(QA_DIR, 'last-run-failures.json');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const mode = arg('--mode', 'queue');
const waveFilter = arg('--wave', '');
const conc = Math.max(1, Number(arg('--concurrency', '6')));
const imageSize = arg('--size', '1K');
const limit = Number(arg('--limit', '1000'));
const dryRun = args.includes('--dry-run');
const model = 'gemini-nano-banana-2.1';

function resolveGeminiBin() {
  const localBin = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(localBin) ? localBin : 'gemini-api';
}

export function cleanPrompt(raw) {
  let s = String(raw || '').trim();
  const prefixRe =
    /^Generate\s+1\s+vertical\s+portrait\s*\([^)]*\)\s*museum-grade\s+illustration\s+of\s+/i;
  const hadPrefix = prefixRe.test(s);
  s = s.replace(prefixRe, '');
  s = s.replace(/\s*Single-pass generation unless subject\/background is broken\.?\s*$/i, '').trim();

  if (hadPrefix) {
    const leadMatch = s.match(/^(museum-grade|natural history|botanical|full-bleed)\b/i);
    if (leadMatch) {
      s = 'Vertical 3:4 portrait, ' + s.charAt(0).toUpperCase() + s.slice(1);
    } else {
      s = 'Vertical 3:4 portrait museum-grade historical illustration of ' + s;
    }
  }
  return s.replace(/\s{2,}/g, ' ').trim();
}

const REWORK_ITEMS = [
  {
    id: 'mercy_seat',
    wave: 'rework',
    category: 'props',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical illustration of the pure beaten-gold Mercy Seat (Kapporet) rectangular flat lid of the Ark of the Covenant, featuring strictly two symmetrical beaten-gold cherubim figures kneeling face-to-face at opposite left and right ends, each cherub spreading one clean pair of gracefully arched wings upward and inward toward the center, clear open space around every wingtip with purely two cherubim and zero extra wings or pillars, warm radiant hammered-gold texture, museum painterly realism, centered with generous margin, completely flat isolated on a uniform solid pale sage-green (#D2DED2) studio backdrop.',
  },
  {
    id: 'daniel_four_beasts_vision',
    wave: 'rework',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical painterly illustration of Daniel chapter 7 vision showing all four distinct beasts cleanly arranged vertically in balanced composition against a dark swirling stormy night mist framed cleanly inside a uniform solid pale sage-green (#D2DED2) studio backdrop: (1) top-left a single-headed roaring lion with one pair of majestic eagle wings on its shoulders; (2) top-right a shaggy bear raised upright on one side holding exactly three white ribs between its teeth; (3) bottom-left an agile spotted leopard bearing four heads and four feathered bird wings on its back; (4) bottom-right a terrifying iron-toothed bronze-clawed fourth beast crowned with ten distinct horns. Classical museum realism, crisp silhouette separation, clear margins.',
  },
  {
    id: 'temple_veil_whole',
    wave: 'rework',
    category: 'props',
    backdrop: '#FFFFFF',
    prompt:
      'Vertical 3:4 portrait museum-grade historical artifact illustration of the intact inner Sanctuary Veil of Exodus 26:31 suspended straight down on four gilded bronze rings along a slender cedar-and-gold crossbar, richly woven blue, purple, and crimson twisted linen-and-wool heavy tapestry embroidered in gleaming gold thread with ancient Near Eastern winged cherubim motifs whose heads wear plain unadorned ancient hairbands with clean bare dark space above every head, full vertical hanging textile from top bar to fringed bottom hem, museum painterly realism, centered with generous white margin on a uniform solid pure white (#FFFFFF) studio backdrop.',
  },
  {
    id: 'temple_veil_torn',
    wave: 'rework',
    category: 'props',
    backdrop: '#FFFFFF',
    prompt:
      'Vertical 3:4 portrait museum-grade historical artifact illustration of the sanctuary Temple Veil cleanly rent in two from the top edge straight down to the bottom hem: rich blue, purple, and crimson woven heavy linen tapestry embroidered in gold thread with ancient Near Eastern winged cherubim whose heads are completely bare and unadorned above, cleanly parted down the exact center seam with frayed woven linen threads and torn weft fibers along both vertical inner edges, hanging from two separated halves of a gilded cedar rod, museum painterly realism, isolated cleanly on a uniform solid pure white (#FFFFFF) studio backdrop.',
  },
  {
    id: 'prop_gideon_fleece',
    wave: 'rework',
    category: 'props',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical artifact illustration of Gideon’s sheared whole sheep fleece (Judges 6:37–38): a natural softly irregular mound of cream-white raw unspun curly wool resting directly as an organic silhouette weighted with glistening morning dew droplets, accompanied beside it by a simple weathered hand-carved olivewood bowl filled with clear water, soft curved organic wool contour along the bottom edge resting cleanly against a uniform solid pale sage-green (#D2DED2) studio backdrop.',
  },
  {
    id: 'red_sea_water_walls',
    wave: 'rework',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade sacred landscape illustration of the Parted Red Sea waters: two towering translucent teal-and-emerald vertical walls of sea water held upright on left and right, framing a narrow winding dry rippled sand seabed corridor receding toward distant warm golden dawn mist, with gentle white sea-foam and soft sandy edges naturally feathering and dissolving cleanly into a uniform solid pale sage-green (#D2DED2) studio backdrop, pure natural cosmic sea miracle with empty open seabed corridor.',
  },
  {
    id: 'sinai_thunder_fire_cloud',
    wave: 'rework',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade sacred landscape illustration of Mount Sinai (Horeb) peak crowned in thick heavy dark storm clouds glowing internally with blazing amber-gold holy fire, warm smoke plumes, and crisp golden lightning arcs, the rugged red-granite craggy mountain slopes tapering smoothly downward into soft translucent morning mist that fades seamlessly into a uniform solid pale sage-green (#D2DED2) studio backdrop.',
  },
  {
    id: 'prop_throne_royal',
    wave: 'rework',
    category: 'props',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical artifact illustration in clean three-quarter front-side elevation of King Solomon’s great ivory-and-gold royal throne (1 Kings 10:18–20): rounded back throne chair inlaid with carved ivory and burnished gold, two sculpted golden standing lions flanking the left and right armrests, rising directly above strictly six distinct ascending ivory-and-gold steps with one small standing golden lion carved neatly at the left and right edge of every single step (12 step lions total), museum painterly realism, crisp silhouette isolated cleanly on a uniform solid pale sage-green (#D2DED2) studio backdrop.',
  },
];

const POLISH41_CORE_ITEMS = [
  {
    id: 'prop_throne_royal',
    wave: 'polish41',
    category: 'props',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical artifact illustration in clean three-quarter front-side elevation of King Solomon’s great ivory-and-gold royal throne (1 Kings 10:18–20): rounded back throne chair inlaid with carved ivory and burnished gold, two sculpted golden standing lions flanking the left and right armrests, rising directly above strictly six distinct ascending ivory-and-gold steps with one small standing golden lion carved neatly at the left and right edge of every single step (12 step lions total), crisp clean silhouette isolated on a totally blank empty uniform solid pale sage-green (#D2DED2) studio backdrop with completely clean unblemished margins.',
  },
  {
    id: 'daniel_four_beasts_vision',
    wave: 'polish41',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade historical painterly illustration of Daniel chapter 7 vision showing all four distinct beasts arranged cleanly in a 2x2 vertical composition against a dark swirling stormy night mist framed cleanly inside a wide uniform solid pale sage-green (#D2DED2) studio backdrop: (1) top-left a roaring lion with one head and one pair of feathered eagle wings on its shoulders; (2) top-right a thick shaggy brown bear raised up on one side gripping strictly three curved white rib bones side-by-side in its teeth; (3) bottom-left an agile spotted leopard clearly showing four distinct heads and strictly four balanced symmetrical feathered bird wings unfurled along its back; (4) bottom-right an iron-toothed bronze-clawed terrifying fourth beast crowned with ten distinct horns. Classical museum painterly realism, generous margin, completely blank backdrop.',
  },
  {
    id: 'sinai_thunder_fire_cloud',
    wave: 'polish41',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade isolated miniature sacred mountain illustration of Mount Sinai (Horeb) centered comfortably inside generous open margins (filling only the middle 65% of the frame): rugged red-granite craggy mountain peak crowned in compact dark storm clouds glowing with warm amber holy fire and golden lightning arcs, while the lower rocky slopes softly dissolve upward and inward into gentle light mist surrounded on all four sides by wide blank uniform solid pale sage-green (#D2DED2) studio backdrop.',
  },
  {
    id: 'star_of_bethlehem',
    wave: 'polish41',
    category: 'sacred',
    backdrop: '#D2DED2',
    prompt:
      'Vertical 3:4 portrait museum-grade painterly illustration of the luminous Star of Bethlehem suspended inside a soft vertical plume of deep midnight-indigo night sky mist, radiating warm golden and silver-white starlight beams downward in classical fine-art realism, the soft dark sky plume tapering gently into feathered translucent edges cleanly surrounded by wide blank uniform solid pale sage-green (#D2DED2) studio backdrop, pure celestial light phenomenon with clean unblemished surface.',
  },
  {
    id: 'dead_sea_salt_pillar',
    wave: 'polish41',
    category: 'buildings',
    backdrop: '#FFFFFF',
    prompt:
      'Vertical 3:4 portrait museum-grade geological artifact illustration of an ancient weather-sculpted Dead Sea halite salt pillar formation rising cleanly from pale beige marl rock ledges, crisp crystalline rock salt ridges and soft mineral shadows isolated cleanly in the center of a completely blank empty uniform solid pure white (#FFFFFF) studio backdrop with generous pure white space in every corner.',
  },
  {
    id: 'mountain_ararat',
    wave: 'polish41',
    category: 'buildings',
    backdrop: '#FFFFFF',
    prompt:
      'Vertical 3:4 portrait museum-grade 3D miniature sacred peak illustration of twin-coned volcanic Mount Ararat crowned in pure white highland snowfields above weathered basalt and rust-ochre Anatolian ridges, compact centered mountain mass tapering softly at its lower base cleanly onto a completely blank empty uniform solid pure white (#FFFFFF) studio backdrop with wide open white borders around all four edges.',
  },
  {
    id: 'wheat_and_tares',
    wave: 'polish41',
    category: 'flora',
    backdrop: '#FFFFFF',
    prompt:
      'Vertical 3:4 portrait museum-grade botanical natural history illustration contrasting bundled golden ripe bearded Levantine wheat stalks on the left with slender darker green-black bearded darnel tares grass stalks on the right, clean botanical stems and roots floating cleanly in the middle of a completely blank empty uniform solid pure white (#FFFFFF) studio backdrop with wide blank pure white margins above and below.',
  },
];

const POLISH41_COVER_IDS = new Set([
  'cover_1cor', 'cover_1john', 'cover_1thess', 'cover_1tim', 'cover_2chr', 'cover_2cor',
  'cover_2kgs', 'cover_2sam', 'cover_2thess', 'cover_2tim', 'cover_3john', 'cover_dan',
  'cover_deut', 'cover_ezra', 'cover_hab', 'cover_hag', 'cover_hos', 'cover_isa',
  'cover_jas', 'cover_jer', 'cover_job', 'cover_jude', 'cover_mal', 'cover_mark',
  'cover_matt', 'cover_mic', 'cover_nah', 'cover_neh', 'cover_obad', 'cover_phil',
  'cover_prov', 'cover_song', 'cover_titus', 'cover_zeph',
]);

function buildPolish41Items() {
  const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  const byId = new Map((q.items || []).map((it) => [it.id, it]));
  const coverItems = [];
  for (const id of POLISH41_COVER_IDS) {
    const src = byId.get(id);
    if (!src) throw new Error(`polish41 missing queue id: ${id}`);
    let desc = String(src.prompt || '').trim();
    desc = desc.replace(/^Generate\s+1\s+vertical\s+portrait\s*\([^)]*\)\s*museum-grade\s+illustration\s+of\s+/i, '');
    desc = desc.replace(/^.*?:\s*/, '');
    desc = desc.replace(/\s*Single-pass.*$/i, '').trim();
    desc = desc.replace(/filling the entire 3:4 frame cleanly to every corner\.?$/i, '').trim();
    coverItems.push({
      id,
      wave: 'polish41',
      category: 'covers',
      backdrop: 'full-bleed',
      prompt: `Vertical 3:4 full-bleed borderless classical fine-art oil painting of ${desc} Pure classical landscape and historical fine-art canvas with open painted sky and completely blank unlettered surfaces extending edge to edge.`,
    });
  }
  return [...POLISH41_CORE_ITEMS, ...coverItems];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function isRetryable(msg) {
  return /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(
    msg,
  );
}

async function generateOne(bin, item) {
  const outDir = path.join(RAW_DIR, item.category);
  fs.mkdirSync(outDir, { recursive: true });
  const targetPng = path.join(outDir, `${item.id}.png`);

  if (mode === 'queue' && fs.existsSync(targetPng) && fs.statSync(targetPng).size > 20480) {
    return { status: 'skipped', item, path: targetPng };
  }

  if ((mode === 'rework' || mode === 'polish41') && fs.existsSync(targetPng)) {
    const bkDir = mode === 'polish41' ? path.join(BACKUP_DIR, 'polish41') : BACKUP_DIR;
    fs.mkdirSync(bkDir, { recursive: true });
    const bkPath = path.join(bkDir, `${item.category}_${item.id}.png`);
    if (!fs.existsSync(bkPath)) fs.copyFileSync(targetPng, bkPath);
  }

  const prompt = item.wave === 'rework' || item.wave === 'polish41' ? item.prompt : cleanPrompt(item.prompt);
  const tmpJpg = targetPng.replace(/\.png$/, '.__tmp.jpg');
  const cmdArgs = [
    'image',
    prompt,
    '-m',
    model,
    '--aspect-ratio',
    '3:4',
    '--image-size',
    imageSize,
    '--output-mime-type',
    'image/jpeg',
    '--out',
    tmpJpg,
    '-o',
    'json',
  ];

  const backoffs = [4000, 10000];
  let lastErr = null;
  for (let attempt = 0; attempt <= backoffs.length; attempt += 1) {
    try {
      const { stdout } = await execFileAsync(bin, cmdArgs, {
        maxBuffer: 4 * 1024 * 1024,
        timeout: 120000,
      });
      let parsed = null;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        parsed = { raw: stdout.trim() };
      }
      if (!fs.existsSync(tmpJpg) || fs.statSync(tmpJpg).size <= 10240) {
        throw new Error(`输出临时文件过小或缺失: ${tmpJpg}`);
      }
      await execFileAsync('sips', ['-s', 'format', 'png', tmpJpg, '--out', targetPng], {
        maxBuffer: 1024 * 1024,
        timeout: 30000,
      });
      try {
        fs.unlinkSync(tmpJpg);
      } catch {}
      if (!fs.existsSync(targetPng) || fs.statSync(targetPng).size <= 20480) {
        throw new Error(`转换 PNG 后过小或缺失: ${targetPng}`);
      }
      return { status: 'ok', item, path: targetPng, size: fs.statSync(targetPng).size, meta: parsed };
    } catch (err) {
      try {
        if (fs.existsSync(tmpJpg)) fs.unlinkSync(tmpJpg);
      } catch {}
      lastErr = String(err.stderr || err.stdout || err.message || err);
      if (attempt < backoffs.length && isRetryable(lastErr)) {
        await sleep(backoffs[attempt]);
        continue;
      }
      break;
    }
  }
  return { status: 'failed', item, error: lastErr.slice(0, 600) };
}

async function main() {
  let items = [];
  if (mode === 'rework') {
    items = REWORK_ITEMS.slice(0, limit);
  } else if (mode === 'polish41') {
    items = buildPolish41Items().slice(0, limit);
  } else if (mode === 'queue') {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    items = (q.items || [])
      .filter((it) => !waveFilter || it.wave === waveFilter)
      .slice(0, limit);
  } else {
    console.error(`未知 --mode: ${mode}（仅支持 rework | queue | polish41）`);
    process.exit(2);
  }

  console.log(
    `任务启动：mode=${mode}${waveFilter ? ` wave=${waveFilter}` : ''} model=${model} aspect=3:4 size=${imageSize} conc=${conc} 目标=${items.length} 条`,
  );

  if (dryRun) {
    for (const it of items.slice(0, 5)) {
      const cleaned = it.wave === 'rework' || it.wave === 'polish41' ? it.prompt : cleanPrompt(it.prompt);
      console.log(`\n[DRY-RUN] ${it.wave} | ${it.category}/${it.id}`);
      console.log(`  PROMPT (${cleaned.length} chars): ${cleaned.slice(0, 220)}...`);
    }
    return;
  }

  const bin = resolveGeminiBin();
  const { stdout: whoOut } = await execFileAsync(bin, ['whoami', '-o', 'json']);
  const who = JSON.parse(whoOut);
  if (who?.credentials?.['api-key']?.source === 'unset' && who?.credentials?.['access-token']?.source === 'unset') {
    console.error('错误：gemini-api 未配置 API Key');
    process.exit(3);
  }

  const queue = [...items];
  let ok = 0;
  let skipped = 0;
  let failed = 0;
  let consecutiveErrs = 0;
  let aborted = false;
  const failures = [];
  const manifestLines = [];

  async function worker(wid) {
    while (queue.length && !aborted) {
      const it = queue.shift();
      const res = await generateOne(bin, it);
      if (res.status === 'skipped') {
        skipped += 1;
        console.log(`[W${wid}] SKIP ${it.category}/${it.id}`);
      } else if (res.status === 'ok') {
        ok += 1;
        consecutiveErrs = 0;
        const mismatch = res.meta?.extension_mismatch ? ' [EXT_MISMATCH!]' : '';
        console.log(`[W${wid}] OK   ${it.category}/${it.id} (${(res.size / 1024).toFixed(0)} KB)${mismatch}`);
        manifestLines.push(
          JSON.stringify({
            ts: new Date().toISOString(),
            mode,
            wave: it.wave,
            category: it.category,
            id: it.id,
            aspect: '3:4',
            size: imageSize,
            model,
            bytes: res.size,
            path: path.relative(ROOT, res.path),
          }),
        );
      } else {
        failed += 1;
        consecutiveErrs += 1;
        failures.push({ wave: it.wave, category: it.category, id: it.id, error: res.error });
        console.error(`[W${wid}] FAIL ${it.category}/${it.id}: ${res.error.replace(/\s+/g, ' ').slice(0, 200)}`);
        if (consecutiveErrs > 10) {
          aborted = true;
          console.error('[ABORT] 连续失败超过 10 条，熔断中止以保护额度！');
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));

  if (manifestLines.length) {
    fs.appendFileSync(MANIFEST_PATH, manifestLines.join('\n') + '\n');
  }
  fs.mkdirSync(QA_DIR, { recursive: true });
  fs.writeFileSync(
    FAILURES_PATH,
    JSON.stringify({ ts: new Date().toISOString(), mode, wave: waveFilter || 'all', ok, skipped, failed, aborted, failures }, null, 2),
  );

  console.log(`\n完成统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}${aborted ? ' (已熔断)' : ''}`);
  if (failed > 0 || aborted) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
