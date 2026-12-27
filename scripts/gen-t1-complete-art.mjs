#!/usr/bin/env node
/**
 * 批量调用 Google Gemini API (`gemini-nano-banana-2.1`) 生成 T1 补全计划 58 位人物原图。
 * 原图落盘 ~/素材备份待移/圣经世界/人物原图/t1_complete_58/<id>.png（不进仓库）。
 *
 * 用法：
 *   node scripts/gen-t1-complete-art.mjs --dry-run
 *   node scripts/gen-t1-complete-art.mjs --concurrency 4 --ids arpachshad,zeruiah
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const RAW_OUT_DIR = path.join(os.homedir(), '素材备份待移/圣经世界/人物原图/t1_complete_58');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const conc = Math.max(1, Number(arg('--concurrency', '4')));
const delayMs = Math.max(0, Number(arg('--delay-ms', '800')));
const idsArg = arg('--ids', '');
const overwrite = args.includes('--overwrite');
const dryRun = args.includes('--dry-run');
const model = arg('--model', 'gemini-nano-banana-2.1');

const STYLE_HEAD =
  'Vertical 3:4 portrait, museum-grade painterly historical storybook realism full-body character painting, ' +
  'authentic 7-to-7.5-head adult human proportions, gentle front-three-quarter standing view, ' +
  'even shadowless soft diffused studio lighting, clean natural unoutlined painted edges meeting the backdrop directly, ' +
  'single isolated full-body figure floating cleanly in empty space with both feet clearly visible above the bottom edge';

const BACKDROP_TAIL =
  'Calm dignified historical expression, completely isolated on a uniform solid muted sage-green (#88A690) studio backdrop with generous blank margin on all four sides.';

const ERA = {
  s1: 'Early post-fall era (Genesis 10-11): simple rough untanned animal-skin wrap garment in muted earth and warm umber tones, barefoot, rustic wooden walking stick.',
  s2: 'Middle Bronze Age semi-nomadic Levantine attire: coarse handwoven wool tunic and woven striped outer mantle in undyed cream, ochre, and muted rust tones, leather sandals.',
  s3_heb: 'Early Hebrew clan elder living in Goshen Egypt: modest unbleached coarse linen and handwoven wool long tunic, simple woven cloth headwrap, leather sandals, dignified humble bearing.',
  s3_pharaoh: 'Ancient Egyptian Pharaoh royal attire: crisp pleated white Egyptian linen royal kilt (shendyt), blue-and-gold striped nemes headdress or royal Egyptian crown, broad gold-and-lapis collar (usekh), holding a ceremonial crook.',
  s3b: 'Late Bronze Age Exodus and Wilderness period: weathered handwoven wool and coarse linen tunic, leather belt, simple wooden staff, leather sandals.',
  s3c: 'Iron Age Israelite/Judean period: sturdy handwoven wool and linen tunic with draped mantle in muted earth, indigo, or terracotta tones, leather sandals.',
  s3c_king: 'Iron Age Levantine king: rich woven purple-crimson and deep indigo royal robe with subtle geometric woven trim, narrow hammered-gold circlet headband, leather sandals.',
  s3d: 'Babylonian Exile period Judean elder: modest weathered dark-brown and ochre wool-linen layered robe, simple draped headcloth, leather sandals.',
  s4_priest: 'First-century Jerusalem Temple priest: elder bearded priest in full-length crisp white woven linen priestly tunic, wide embroidered sash, white wrapped linen priestly turban, leather sandals.',
  s4_roman: 'First-century Roman Emperor: dignified mature Roman ruler wearing a crisp ivory wool toga praetexta with purple border over a white tunic, subtle laurel wreath on brow, Roman leather calcei.',
  s5_roman: 'First-century Greco-Roman Asia Minor householder: respectable Greco-Roman provincial knee-to-ankle linen tunic and draped dark-ochre woolen himation cloak, leather sandals.',
};

/** @type {Array<{id: string, zh: string, era: keyof typeof ERA, detail: string}>} */
export const T1_ART_ITEMS = [
  // 1. 远古与列祖期 (17)
  { id: 'arpachshad', zh: '亚法撒', era: 's1', detail: 'Mature post-flood patriarch man (son of Shem), dark wavy beard, weathered calm face, rough deerskin shoulder wrap tied with leather cord.' },
  { id: 'shelah', zh: '沙拉', era: 's1', detail: 'Adult early-post-flood man (son of Arpachshad), dark short beard, sturdy earth-toned sheepskin tunic, empty relaxed hands.' },
  { id: 'eber', zh: '希伯', era: 's1', detail: 'Respected early patriarch man (ancestor of Hebrews), silver-streaked dark beard, warm tanned skin, rugged goatskin cloak over shoulder.' },
  { id: 'nahor', zh: '拿鹤', era: 's1', detail: 'Mature Mesopotamian-era man (brother of Abraham), trimmed dark beard, rough cured hide tunic with leather belt, simple wooden staff.' },
  { id: 'heth', zh: '赫', era: 's1', detail: 'Strong Canaanite-lineage early patriarch man, thick dark beard, coarse dark-brown leather-and-fur wrap garment, barefoot.' },
  { id: 'javan', zh: '雅完', era: 's1', detail: 'Adult early-era man (son of Japheth), olive-tanned skin, dark curly hair and beard, rugged stitched animal-pelt tunic.' },
  { id: 'naphtali', zh: '拿弗他利', era: 's2', detail: 'Agile mature Hebrew patriarch (son of Jacob), dark beard, ochre-and-cream striped wool tunic, leather sandals, holding a simple curved wooden shepherd bow slung on shoulder.' },
  { id: 'zebulun', zh: '西布伦', era: 's2', detail: 'Sturdy mature Hebrew patriarch (son of Jacob), warm beard, deep-teal and cream woven wool mantle over undyed linen tunic, leather sandals.' },
  { id: 'asher', zh: '亚设', era: 's2', detail: 'Mature Hebrew patriarch (son of Jacob), calm warm smile, natural cream linen tunic with olive-green striped wool wrap, carrying a small earthenware olive-oil flask.' },
  { id: 'issachar', zh: '以萨迦', era: 's2', detail: 'Broad-shouldered mature Hebrew patriarch (son of Jacob), full dark beard, russet-brown coarse wool tunic and cream shoulder cloth, holding a plain wooden staff.' },
  { id: 'teman', zh: '提幔', era: 's2', detail: 'Edomite clan chief (grandson of Esau), dark-reddish beard, sun-weathered face, desert rust-red and cream striped wool robe with woven headcloth.' },
  { id: 'kedar', zh: '基达', era: 's2', detail: 'Arabian desert nomad chieftain (son of Ishmael), sun-bronzed face, dark beard, dark goat-hair and beige striped desert cloak, keffiyeh-style cloth headwrap tied with wool cord.' },
  { id: 'anah', zh: '亚拿', era: 's2', detail: 'Adult Edomite Horite male clan leader (Genesis 36:2), strong rugged man with dark beard, earth-brown woolen tunic and leather girdle, wooden herdsman staff.' },
  { id: 'perez', zh: '法勒斯', era: 's3_heb', detail: 'Young-adult Hebrew patriarch (son of Judah), dark beard, cream coarse linen tunic and warm terracotta woven sash, leather sandals.' },
  { id: 'zerah', zh: '谢拉', era: 's3_heb', detail: 'Young-adult Hebrew patriarch (twin brother of Perez), clean dark beard, natural cream linen tunic with subtle crimson wool thread tied around wrist (Genesis 38:30).' },
  { id: 'hezron', zh: '希斯伦', era: 's3_heb', detail: 'Mature Hebrew clan father (son of Perez), thoughtful expression, dark beard, undyed linen long tunic and brown wool mantle.' },
  { id: 'machir', zh: '玛吉', era: 's3_heb', detail: 'Respected mature Hebrew elder (firstborn of Manasseh), dignified bearing, short gray-flecked beard, plain linen robe and woven wrap.' },

  // 2. 埃及寄居与出埃及/旷野 (19)
  { id: 'gershon', zh: '革顺', era: 's3_heb', detail: 'Mature Levite clan founder (firstborn of Levi), dark beard, simple beige linen tunic with muted sage-brown outer wrap, humble calm posture.' },
  { id: 'kohath', zh: '哥辖', era: 's3_heb', detail: 'Mature Levite clan father (second son of Levi), dignified face, dark trimmed beard, natural cream linen robe and folded shoulder cloth.' },
  { id: 'merari', zh: '米拉利', era: 's3_heb', detail: 'Sturdy mature Levite clan father (third son of Levi), dark beard, coarse oatmeal-linen tunic and sturdy leather sandals.' },
  { id: 'amram', zh: '暗兰', era: 's3_heb', detail: 'Mature Hebrew Levite elder (father of Moses and Aaron), kind weathered face, silver-streaked beard, modest cream linen robe and woven headwrap.' },
  { id: 'izhar', zh: '以斯哈', era: 's3_heb', detail: 'Mature Levite clan head (son of Kohath), serious poised expression, neat dark beard, plain unbleached linen robe.' },
  { id: 'hebron', zh: '希伯伦', era: 's3_heb', detail: 'Mature Levite clan elder (son of Kohath), warm serious face, dark beard, coarse earth-toned wool-and-linen long tunic.' },
  { id: 'uzziel', zh: '乌薛', era: 's3_heb', detail: 'Mature Levite clan elder (uncle of Aaron), calm dignified bearing, graying beard, simple cream linen robe and woven sash.' },
  { id: 'libni', zh: '立尼', era: 's3_heb', detail: 'Adult Levite man (son of Gershon), trimmed dark beard, plain pale-linen knee-to-ankle tunic, empty hands.' },
  { id: 'mahli', zh: '抹利', era: 's3_heb', detail: 'Adult Levite man (son of Merari), earnest expression, dark beard, simple beige linen garment and leather belt.' },
  { id: 'mushi', zh: '母示', era: 's3_heb', detail: 'Adult Levite man (son of Merari), clean short dark beard, coarse woven oatmeal-colored linen tunic.' },
  { id: 'nun', zh: '嫩', era: 's3_heb', detail: 'Elder Ephraimite father (father of Joshua), kind silver-bearded Hebrew elder in modest cream linen tunic and warm brown wool mantle.' },
  { id: 'amminadab', zh: '亚米拿达', era: 's3_heb', detail: 'Noble elder Judahite clan father (father of Nahshon), graying beard, simple dignity in clean cream linen long robe and brown woven wrap.' },
  { id: 'jephunneh', zh: '耶孚尼', era: 's3b', detail: 'Respected Kenizzite elder (father of Caleb), weathered bronze-tan face, silver-streaked beard, desert wool mantle over coarse tunic, wooden staff.' },
  { id: 'nahshon', zh: '拿顺', era: 's3b', detail: 'Prince and tribal leader of Judah in the wilderness (Numbers 1:7), strong mature man, dark beard, cream-and-ochre woven wilderness cloak, carved wooden leadership staff.' },
  { id: 'zelophehad', zh: '西罗非哈', era: 's3b', detail: 'Adult Manassite Israelite man in the wilderness, dark beard, modest sand-colored linen tunic and leather belt.' },
  { id: 'gilead', zh: '基列', era: 's3b', detail: 'Mature Manassite tribal patriarch, rugged bearded face, coarse earth-brown wool tunic and shepherd mantle.' },
  { id: 'sihon', zh: '西宏', era: 's3b', detail: 'Amorite King of Heshbon (Numbers 21:21): imposing Late Bronze Age Levantine warrior-king, dark braided beard, crimson-and-bronze woven royal tunic, bronze bracers, holding a bronze-tipped short spear.' },
  { id: 'og', zh: '噩', era: 's3b', detail: 'King Og of Bashan (Deuteronomy 3:11): notably tall broad-framed mighty Bronze Age king, thick dark beard, heavy dark-iron-gray and ochre woven wool mantle, holding a tall bronze-headed spear, natural human proportions.' },
  { id: 'anak', zh: '亚衲', era: 's3b', detail: 'Forefather of the Anakim: tall heavily muscled Bronze Age Canaanite chieftain, fierce bearded face, coarse leather-strapped linen kilt and bronze-studded belt, bronze short spear.' },

  // 3. 王国与被掳 (18)
  { id: 'zeruiah', zh: '洗鲁雅', era: 's3c', detail: 'Mature Israelite noble woman (sister of David, mother of Joab): dignified female figure in modest full-length terracotta-and-cream woven wool robe and draped linen headveil covering hair, relaxed hands.' },
  { id: 'ner', zh: '尼珥', era: 's3c', detail: 'Benjaminite elder (uncle of King Saul, father of Abner), silver-gray beard, dignified Iron Age wool-linen robe and brown mantle.' },
  { id: 'jehoiada_2sa_8_18', zh: '耶何耶大', era: 's3c', detail: 'Mature Judean elder of Kabzeel (father of Benaiah, 2 Samuel 8:18), graying beard, respectful dark-ochre and cream woven tunic, holding a plain wooden staff.' },
  { id: 'jeduthun', zh: '耶杜顿', era: 's3c', detail: 'Chief temple musician under King David (1 Chronicles 16:41): mature Levite in clean ivory linen tunic and blue-trimmed mantle, holding a small ancient wooden ten-stringed lyre.' },
  { id: 'nebat', zh: '尼八', era: 's3c', detail: 'Ephraimite man of Zeredah (father of Jeroboam), mature bearded Israelite in modest ochre-and-gray woven wool tunic.' },
  { id: 'hadadezer', zh: '哈大底谢', era: 's3c_king', detail: 'Aramean King of Zobah (2 Samuel 8:3): regal Iron Age Syrian monarch with squared dark beard, deep-crimson fringed royal mantle with bronze clasps, sheathed bronze-hilted sword at waist.' },
  { id: 'joash_2ki_13_9', zh: '约阿施', era: 's3c_king', detail: 'King Jehoash of Northern Israel (2 Kings 13:9): mature Iron Age Israelite monarch in deep-purple and bronze-amber woven robe with narrow gold brow circlet, holding a wooden scepter-staff.' },
  { id: 'tiglath_pileser', zh: '提革拉毗尼色', era: 's3c_king', detail: 'Assyrian Emperor Tiglath-Pileser III (2 Kings 15:19): majestic Neo-Assyrian king with long squared curled black beard, conical flat-topped Assyrian royal tiara, richly fringed indigo-and-gold rosette royal robe, holding royal staff.' },
  { id: 'amoz', zh: '亚摩斯', era: 's3c', detail: 'Judean elder (father of Prophet Isaiah), venerable silver-bearded man in dignified cream linen tunic and muted slate-blue wool mantle.' },
  { id: 'remaliah', zh: '利玛利', era: 's3c', detail: 'Northern Israelite man (father of King Pekah), weathered mature man with short dark beard in plain olive-brown wool tunic.' },
  { id: 'nethaniah', zh: '尼探雅', era: 's3c', detail: 'Judean man of royal seed (2 Kings 25:23), mature bearded noble in muted burgundy-brown wool tunic and linen under-robe.' },
  { id: 'kareah', zh: '加利亚', era: 's3c', detail: 'Judean elder (father of Johanan, 2 Kings 25:23), graying beard, earnest expression, plain earth-toned woven mantle.' },
  { id: 'caleb_1ch_2_9', zh: '迦勒', era: 's3c', detail: 'Judahite clan ancestor (son of Hezron, 1 Chronicles 2:9), calm bearded patriarch in classic undyed cream linen tunic and warm brown mantle.' },
  { id: 'jehozadak', zh: '约萨答', era: 's3c', detail: 'Exiled High Priest of Judah (1 Chronicles 6:14): solemn elder bearded priest in white linen priestly tunic, woven sash, and plain unadorned white linen priestly turban.' },
  { id: 'shealtiel', zh: '撒拉铁', era: 's3c', detail: 'Son of exiled King Jehoiachin and father of Zerubbabel (1 Chronicles 3:17): dignified royal-lineage Judean man in modest dark-indigo and cream woven robe.' },
  { id: 'pharaoh_1ki_3_1', zh: '法老', era: 's3_pharaoh', detail: 'Egyptian Pharaoh (father-in-law of King Solomon, 1 Kings 3:1): regal royal figure in crisp pleated white linen shendyt kilt, blue-and-gold striped nemes royal headcloth with uraeus, wide gold-and-turquoise collar.' },
  { id: 'hophra', zh: '法老合弗拉', era: 's3_pharaoh', detail: 'Pharaoh Apries / Hophra of Late Period Egypt (Jeremiah 44:30): imposing Egyptian king in stiff pleated white royal linen garment, tall red-and-white double Egyptian crown, wide gold collar.' },
  { id: 'neriah', zh: '尼利亚', era: 's3d', detail: 'Judean elder (father of scribe Baruch, Jeremiah 32:12), kind graying beard, modest dark-brown wool-and-linen Babylonian-exile era robe.' },

  // 4. 新约时期 (4)
  { id: 'zechariah_father_of_john', zh: '撒迦利亚', era: 's4_priest', detail: 'Aged pious priest Zechariah (father of John the Baptist, Luke 1:5): venerable gentle elder with full silver-white beard, wearing crisp white woven linen Jerusalem Temple priestly robe, wide linen sash, and wrapped white priestly turban, holding a small brass incense censer gently at side.' },
  { id: 'tiberius', zh: '提庇留', era: 's4_roman', detail: 'Roman Emperor Tiberius (Luke 3:1; Matthew 22:17): austere mature clean-shaven Roman emperor with short cropped silver-gray hair, wearing ivory wool toga praetexta with Tyrian purple border and subtle golden-green laurel wreath.' },
  { id: 'claudius', zh: '革老丢', era: 's4_roman', detail: 'Roman Emperor Claudius (Acts 11:28): dignified heavy-set older clean-shaven Roman ruler with receding gray hair, wearing layered ivory wool imperial toga with purple trim over white tunic.' },
  { id: 'philemon', zh: '腓利门', era: 's5_roman', detail: 'Christian householder of Colossae (Philemon 1:1): warm hospitable mature bearded man in neat pale-linen provincial tunic draped with a dignified dark-brown woolen himation cloak.' },
];

function resolveBin() {
  const b = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(b) ? b : 'gemini-api';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (msg) =>
  !/requests per day/i.test(msg) &&
  /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(msg);

function buildPrompt(item) {
  return `${STYLE_HEAD}. ${ERA[item.era]} ${item.detail} ${BACKDROP_TAIL}`;
}

async function runOne(bin, item) {
  const targetPng = path.join(RAW_OUT_DIR, `${item.id}.png`);
  fs.mkdirSync(RAW_OUT_DIR, { recursive: true });
  if (!overwrite && fs.existsSync(targetPng) && fs.statSync(targetPng).size > 20480) {
    return { status: 'skipped', id: item.id, path: targetPng };
  }

  const prompt = buildPrompt(item);
  const tmpJpg = path.join(RAW_OUT_DIR, `${item.id}.__tmp.jpg`);
  const cmdArgs = [
    'image',
    prompt,
    '-m',
    model,
    '--aspect-ratio',
    '3:4',
    '--image-size',
    '1K',
    '--output-mime-type',
    'image/jpeg',
    '--out',
    tmpJpg,
    '-o',
    'json',
  ];

  const backoffs = [4000, 10000, 20000];
  let lastErr = '';
  for (let attempt = 0; attempt <= backoffs.length; attempt += 1) {
    try {
      await execFileAsync(bin, cmdArgs, { maxBuffer: 4 * 1024 * 1024, timeout: 150000 });
      if (!fs.existsSync(tmpJpg) || fs.statSync(tmpJpg).size <= 10240) {
        throw new Error(`临时文件缺失或过小: ${tmpJpg}`);
      }
      await execFileAsync('sips', ['-s', 'format', 'png', tmpJpg, '--out', targetPng], {
        maxBuffer: 1024 * 1024,
        timeout: 30000,
      });
      try { fs.unlinkSync(tmpJpg); } catch {}
      if (!fs.existsSync(targetPng) || fs.statSync(targetPng).size <= 20480) {
        throw new Error(`PNG 转换后过小: ${targetPng}`);
      }
      return { status: 'ok', id: item.id, path: targetPng, bytes: fs.statSync(targetPng).size };
    } catch (err) {
      try { if (fs.existsSync(tmpJpg)) fs.unlinkSync(tmpJpg); } catch {}
      lastErr = String(err.stderr || err.stdout || err.message || err);
      if (attempt < backoffs.length && isRetryable(lastErr)) {
        await sleep(backoffs[attempt]);
        continue;
      }
      break;
    }
  }
  return { status: 'failed', id: item.id, error: lastErr.slice(0, 500) };
}

async function main() {
  let items = T1_ART_ITEMS;
  if (idsArg) {
    const wanted = new Set(idsArg.split(',').map((s) => s.trim()).filter(Boolean));
    items = items.filter((it) => wanted.has(it.id));
  }
  console.log(`T1 人物补齐出图：model=${model} conc=${conc} 目标=${items.length} 张`);

  if (dryRun) {
    for (const it of items) {
      const p = buildPrompt(it);
      if (/\b(no |without |zero )\b/i.test(p)) {
        throw new Error(`Prompt 含否定词违规: ${it.id} -> ${p}`);
      }
    }
    console.log(`[DRY-RUN] 全部 ${items.length} 条肯定式 Prompt 通过校验，示例：`);
    console.log(`  ${items[0].id}: ${buildPrompt(items[0])}`);
    console.log(`  ${items[items.length - 4].id}: ${buildPrompt(items[items.length - 4])}`);
    return;
  }

  const bin = resolveBin();
  const queue = [...items];
  let ok = 0;
  let skipped = 0;
  let failed = 0;
  let consecutiveErr = 0;
  let aborted = false;
  const failures = [];

  async function worker(wid) {
    while (queue.length && !aborted) {
      const it = queue.shift();
      const res = await runOne(bin, it);
      if (res.status === 'skipped') {
        skipped += 1;
        console.log(`[T1-W${wid}] SKIP ${it.id}`);
      } else if (res.status === 'ok') {
        ok += 1;
        consecutiveErr = 0;
        console.log(`[T1-W${wid}] OK   ${it.id} (${(res.bytes / 1024).toFixed(0)} KB) [${ok + skipped}/${items.length}]`);
        if (delayMs > 0) await sleep(delayMs);
      } else {
        failed += 1;
        consecutiveErr += 1;
        failures.push({ id: it.id, error: res.error });
        console.error(`[T1-W${wid}] FAIL ${it.id}: ${res.error.replace(/\s+/g, ' ').slice(0, 180)}`);
        if (consecutiveErr >= 8) {
          aborted = true;
          console.error('[T1-ABORT] 连续失败达 8 张，熔断中止！');
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));
  console.log(`\nT1 出图统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}${aborted ? ' (已熔断)' : ''}`);
  if (failures.length) {
    console.error('失败清单：', JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
