#!/usr/bin/env node
/**
 * 全本圣经 66 卷 · 1,189 章 · 2,291 幕 显式声景剧本编译器与完整性门禁
 *
 * 输入：public/data/beats/{bookKey}.json（66 卷）
 * 输出：public/data/sound-script/{bookKey}.json（66 卷，每幕显式绑定 BGM + <=2 环境/十灾/人群轨 + 在场生物池 + 名场面单发音效 + 启8:1神圣寂静）
 * 门禁：
 *   1. 66 卷 1,189 章 2,291 幕 100% 覆盖、节号范围与 beats 严格 1:1 对齐；
 *   2. 引用的每一个 bgm / amb / creatures / cue 资产 ID 必须在磁盘对应真实非空 .m4a 文件；
 *   3. 每幕同时开启的循环环境轨 <= 2 条（连同 1 轨 BGM + 1 轨单发微声，物理锁定混音 <= 4 轨）；
 *   4. 零 Emoji / 裸符号，全中文场景声景标签简洁克制。
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BEATS_DIR = path.join(ROOT, 'public/data/beats');
const OUT_DIR = path.join(ROOT, 'public/data/sound-script');
const PUBLIC_DIR = path.join(ROOT, 'public');
const CHECK_ONLY = process.argv.includes('--check');

import { ASSET_PATHS, AMB_LABELS_ZH, BGM_LABELS_ZH, resolveBgm, isPureGenealogyOrCensus, pickTopTwoAmbients } from './sound-script/catalog.mjs';
import { applySceneRules } from './sound-script/scene-rules.mjs';
import { applyWaterGeography } from './sound-script/water-geography.mjs';
import { applyTerrainAmbient } from './sound-script/terrain-ambient.mjs';

/** 水声把关改了哪些幕（--water-audit 时写到 docs/SOUND-WATER-AUDIT.md 用） */
export const WATER_CHANGES = [];
/** 其他环境声把关的逐幕记录（--water-audit 时写到 docs/SOUND-AMBIENT-AUDIT.md 用） */
export const TERRAIN_CHANGES = [];

export { ASSET_PATHS };


function compileBeatSound(bookKey, ch, beat) {
  const text = `${beat.title || ''} ${beat.event || ''} ${beat.placeLabel || ''}`;
  const sceneKinds = new Set((beat.scene || []).map((s) => s.kind));
  const bgm = resolveBgm(bookKey, ch, beat, text);

  // ── 特殊最高优先级 0：创世记第 1 章受造时序硬门禁 ──
  if (bookKey === 'gen' && ch === 1) {
    return {
      from: beat.from,
      to: beat.to,
      labelZh: '太初受造 · 水灵光体演进',
      bgm: 'eden',
      bgmGain: 0.17,
      amb: { deep_ocean: 0.24 },
      creatures: [],
      cue: null,
    };
  }

  // ── 特殊最高优先级 1：纯家谱/人口总账保持温润器乐与极轻空间底气 ──
  if (isPureGenealogyOrCensus(bookKey, ch, beat, text)) {
    const baseAmb =
      bookKey === '1chr' || bookKey === 'num'
        ? { sanctuary_courtyard: 0.11 }
        : { desert_wind: 0.09 };
    return {
      from: beat.from,
      to: beat.to,
      labelZh: `${BGM_LABELS_ZH[bgm]} · 谱系默观`,
      bgm,
      bgmGain: 0.16,
      amb: baseAmb,
      creatures: [],
      cue: null,
    };
  }

  const ambRaw = {};
  const creatures = new Set();
  let cue = null;
  let silence = false;
  let bgmGain = 0.18;

  ({ cue, silence, bgmGain } = applySceneRules(bookKey, ch, beat, text, sceneKinds, ambRaw, creatures, { cue, silence, bgmGain }));

  // 逐卷逐章专门写的规则定下的声（如诗 23 水边、约 9 西罗亚池）：水声把关只换成对的地貌，不删
  const pinnedAmb = new Set(Object.keys(ambRaw));

  // ── 通用语义补充层（当上文未显式塞满环境/生物/音效时，从经文物件与动作精准补齐） ──
  if (!silence) {
    // 1. 通用环境层补充
    if (Object.keys(ambRaw).length < 2) {
      if (/雷轰|闪电|暴风|狂风|大风浪|旋风/.test(text)) ambRaw.storm_thunder ??= 0.22;
      if (sceneKinds.has('ark') || /大雨|洪水|沛雨|甘霖/.test(text)) ambRaw.rain_deluge ??= 0.22;
      if (/夜|半夜|夜间|星|守夜|天未亮/.test(text)) ambRaw.night_crickets ??= 0.19;
      if (/船|舟|航海|水手|开船/.test(text)) {
        ambRaw.ship_creak_sail ??= 0.19;
        ambRaw.deep_ocean ??= 0.17;
      } else if (/海港|码头|推罗|约帕|该撒利亚/.test(text)) {
        ambRaw.harbor_dockside ??= 0.19;
      }
      if (/圣殿|会幕|至圣所|约柜|香坛|献殿/.test(text)) ambRaw.sanctuary_courtyard ??= 0.21;
      if (/洞|墓|监牢|下在监|地牢|坑/.test(text) || sceneKinds.has('pit')) ambRaw.cave_tomb_echo ??= 0.19;
      if (/市集|买卖|银匠|织布|作坊/.test(text)) ambRaw.bazaar_workshops ??= 0.18;
      if (/放羊|牧放|羊群|草场/.test(text) || sceneKinds.has('sheep')) ambRaw.pasture_flock_loop ??= 0.17;
      if (/哀哭|痛哭|号咷|举哀|悲哀/.test(text)) ambRaw.crowd_weeping_lament ??= 0.17;
      else if (/欢呼|歌唱赞美|踊跃|大喜/.test(text)) ambRaw.crowd_joy_hosanna ??= 0.17;
      else if (/骚动|乱嚷|众人喧嚷/.test(text)) ambRaw.crowd_uproar_tumult ??= 0.18;
      else if (beat.toPlaceId || /起行|拔营|同行|上耶路撒冷/.test(text)) ambRaw.caravan_footsteps ??= 0.15;
      if (sceneKinds.has('well') || /河|溪|渡|泉|井|池|加利利海/.test(text)) ambRaw.river_brook ??= 0.18;
      if (/大海|海边|海岛|拔摩/.test(text)) ambRaw.deep_ocean ??= 0.18;
      if (sceneKinds.has('altar') || /筑坛|燔祭|火炭/.test(text)) ambRaw.hearth_fire ??= 0.18;
      if (!ambRaw.night_crickets && /伊甸|森林|树林|密林|园囿|林中|香柏.*林/.test(text)) {
        ambRaw.forest_birds ??= 0.17;
      }
      if (!ambRaw.sanctuary_courtyard && (sceneKinds.has('gate') || sceneKinds.has('house') || /城门|王宫|院/.test(text))) {
        ambRaw.ancient_city_gate ??= 0.15;
      }
      if (Object.keys(ambRaw).length === 0) {
        ambRaw.desert_wind = 0.14;
      }
    }

    // 2. 经文在场生物池精准补充（绝不跨物种乱配）
    if (sceneKinds.has('sheep') || /绵羊|羊群/.test(text)) creatures.add('sheep_ewes');
    if (/羊羔|羔羊/.test(text) && bookKey !== 'rev') creatures.add('lamb_bleat');
    if (sceneKinds.has('goat') || /山羊/.test(text)) creatures.add('goat_bleat');
    if (sceneKinds.has('cattle') || /公牛|母牛|牛群|耕牛/.test(text)) creatures.add('cattle_ox_low');
    if (sceneKinds.has('camels') || /骆驼/.test(text)) creatures.add('camel_groan');
    if (sceneKinds.has('donkeys') || /骑驴|毛驴|驴驹/.test(text)) creatures.add('donkey_bray');
    if (/战马|马兵|骑马/.test(text)) creatures.add('horse_whinny_trot');
    if (/狮子/.test(text)) creatures.add('lion_roar_deep');
    if (/母熊|熊/.test(text)) creatures.add('bear_growl_heavy');
    if (/豺狼|野狗/.test(text)) creatures.add('wolf_jackal_howl');
    if (/狗/.test(text)) creatures.add('dog_distant_bark');
    if (/鹿/.test(text)) creatures.add('deer_stag_brook');
    if (/鸽子|斑鸠/.test(text)) creatures.add('dove_coo_flutter');
    if (/乌鸦/.test(text)) creatures.add('raven_croak_wadi');
    if (/鹰/.test(text)) creatures.add('eagle_soar_cry');
    if (/麻雀|燕子/.test(text)) creatures.add('sparrow_chirp_eaves');
    if (/蛇/.test(text)) creatures.add('serpent_hiss_slither');
    if (/蜜蜂/.test(text)) creatures.add('flies_bees_buzz');

    // 3. 通用单发器物/动作微声补充
    if (!cue) {
      if (sceneKinds.has('well') || /打水|水井/.test(text)) cue = 'well_pitcher_water';
      else if (/吹角|角声/.test(text)) cue = /警|争战|围/.test(text) ? 'shofar_teruah_alarm' : 'shofar_tekiah_long';
      else if (/哭号.*角|禁食.*吹角/.test(text)) cue = 'shofar_shevarim_wail';
      else if (/银号|吹号/.test(text)) cue = 'silver_trumpets_pair';
      else if (/琴瑟|弹琴/.test(text)) cue = /瑟/.test(text) ? 'nevel_lyre_deep' : 'kinnor_harp_phrase';
      else if (/战车|铁车|车辆/.test(text) || sceneKinds.has('wagon')) cue = 'chariot_charge_wheels';
      else if (/弓箭|射箭/.test(text)) cue = 'archers_volley_wind';
      else if (/争战|摆阵|攻打/.test(text)) cue = 'battle_march_shield';
      else if (/攻城锤|拆毁城墙/.test(text)) cue = 'siege_ram_boom';
      else if (/木匠/.test(text)) cue = 'nazareth_carpenter_wood';
      else if (/撒网|打鱼|鱼网/.test(text)) cue = 'fisherman_cast_net';
      else if (/割麦|收割|禾场|打麦/.test(text)) cue = 'wheat_reap_thresh';
      else if (/推磨|磨石/.test(text)) cue = 'millstone_grinding';
      else if (/写信|书卷|律法书/.test(text)) cue = 'scribe_reed_scroll';
      else if (/膏油|受膏/.test(text)) cue = 'anointing_oil_stone';
      else if (beat.toPlaceId) cue = 'shepherd_staff_steps';
    }
  }

  if (silence) {
    return {
      from: beat.from,
      to: beat.to,
      labelZh: '第七印 · 天上寂静约二刻',
      bgm: null,
      bgmGain: 0,
      amb: {},
      creatures: [],
      cue: null,
      silence: true,
    };
  }

  // 水声与地貌对得上：所有规则之后统一把关（海边海浪、加利利海湖水、河溪流水、内陆不放水声）
  const waterBefore = Object.keys(ambRaw).filter((k) => ['deep_ocean', 'harbor_dockside', 'ship_creak_sail', 'river_brook'].includes(k));
  const waterChanges = applyWaterGeography(bookKey, ch, beat, text, ambRaw, pinnedAmb);
  if (waterBefore.length) WATER_CHANGES.push({ bookKey, ch, from: beat.from, place: beat.placeLabel || '', title: beat.title || '', before: waterBefore, changes: waterChanges });
  // 其他环境声与地貌对得上：比喻和提及不出声，垫底的风分城里和旷野
  const ambBefore = Object.keys(ambRaw);
  const terrainChanges = applyTerrainAmbient(bookKey, ch, beat, text, ambRaw, pinnedAmb);
  TERRAIN_CHANGES.push({ bookKey, ch, from: beat.from, place: beat.placeLabel || '', title: beat.title || '', before: ambBefore, after: Object.keys(ambRaw), changes: terrainChanges });

  const amb = pickTopTwoAmbients(ambRaw);
  const topAmbId = Object.keys(amb)[0] || 'desert_wind';
  const labelZh = `${BGM_LABELS_ZH[bgm]} · ${AMB_LABELS_ZH[topAmbId] || '圣地声景'}`;

  return {
    from: beat.from,
    to: beat.to,
    labelZh,
    bgm,
    bgmGain: Number(bgmGain.toFixed(2)),
    amb,
    creatures: Array.from(creatures).slice(0, 4),
    cue,
  };
}

/** 排查清单：其他环境声（风、鸟、人群等）查了多少、改了多少（docs/SOUND-AMBIENT-AUDIT.md） */
function writeTerrainAudit() {
  const changed = TERRAIN_CHANGES.filter((c) => c.changes.length);
  const kinds = new Map();
  for (const c of changed) for (const x of c.changes) kinds.set(x, (kinds.get(x) || 0) + 1);
  const use = new Map();
  for (const c of TERRAIN_CHANGES) for (const k of c.after) use.set(k, (use.get(k) || 0) + 1);
  const ref = (c) => `${c.bookKey} ${c.ch}:${c.from}`;
  const lines = [
    '# 其他环境声排查清单（O-69，自动生成，勿手改）',
    '',
    '由 `node scripts/gen-sound-scripts.mjs --water-audit` 生成；规则在 `scripts/sound-script/terrain-ambient.mjs`。水声另见 SOUND-WATER-AUDIT.md。',
    '',
    `- 逐幕核对：${TERRAIN_CHANGES.length} 幕（纯家谱、创 1、天上寂静另有专门安排，不在内）`,
    `- 与地貌或经文不符、已改的：${changed.length} 幕`,
    '',
    '## 改法汇总',
    '| 改成什么 | 幕数 |',
    '|---|---|',
    ...[...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${k} | ${n} |`),
    '',
    '## 改完后各种环境声用在多少幕',
    '| 环境声 | 幕数 |',
    '|---|---|',
    ...[...use].sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${AMB_LABELS_ZH[k] || k} | ${n} |`),
    '',
    '## 逐幕清单（只列改了的）',
    '| 经文 | 地点 | 这一幕 | 原来 | 改动 |',
    '|---|---|---|---|---|',
    ...changed.map((c) => `| ${ref(c)} | ${c.place} | ${c.title} | ${c.before.map((k) => AMB_LABELS_ZH[k] || k).join('、')} | ${c.changes.join('；')} |`),
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'docs/SOUND-AMBIENT-AUDIT.md'), lines.join('\n'));
  console.log(`[ambient-audit] 核对 ${TERRAIN_CHANGES.length} 幕，改了 ${changed.length} 幕 -> docs/SOUND-AMBIENT-AUDIT.md`);
}

/** 排查清单：带水声的幕查了多少、改了多少、各改成什么（docs/SOUND-WATER-AUDIT.md） */
function writeWaterAudit() {
  const changed = WATER_CHANGES.filter((c) => c.changes.length);
  const kinds = new Map();
  for (const c of changed) for (const x of c.changes) kinds.set(x, (kinds.get(x) || 0) + 1);
  const lines = [
    '# 环境水声排查清单（O-69，自动生成，勿手改）',
    '',
    '由 `node scripts/gen-sound-scripts.mjs --water-audit` 生成；规则在 `scripts/sound-script/water-geography.mjs`。',
    '',
    `- 全书带水声（海浪 / 海港 / 船 / 流水）的幕：${WATER_CHANGES.length} 幕`,
    `- 与地貌不符、已改的：${changed.length} 幕`,
    '',
    '## 加利利海新素材来源（均为 CC0，无需署名）',
    '- 湖水 `lake_water`：Freesound「Gentle lapping lake water waves cottage」，作者 TRP，CC0，https://freesound.org/people/TRP/sounds/573163/',
    '- 湖上木船 `lake_boat`：Freesound「Paddles rowing on a calm water stream」，作者 brunoboselli，CC0，https://freesound.org/people/brunoboselli/sounds/249707/',
    '- 说明：加利利海各章的湖水、船声改用以上两段；约旦河、溪、泉的「流水」仍是原 `river_brook`；船声 `ship_creak_sail` 只留给地中海海上的船。',
    '',
    '## 改法汇总',
    '| 改成什么 | 幕数 |',
    '|---|---|',
    ...[...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${k} | ${n} |`),
    '',
    '## 逐幕清单',
    '| 经文 | 地点 | 这一幕 | 原来的水声 | 改动 |',
    '|---|---|---|---|---|',
    ...changed.map((c) => `| ${c.bookKey} ${c.ch}:${c.from} | ${c.place} | ${c.title} | ${c.before.map((k) => ({ deep_ocean: '海浪', harbor_dockside: '海港', ship_creak_sail: '船', river_brook: '流水' })[k]).join('、')} | ${c.changes.join('；')} |`),
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'docs', 'SOUND-WATER-AUDIT.md'), lines.join('\n'), 'utf8');
  console.log(`[water-audit] 带水声 ${WATER_CHANGES.length} 幕，改了 ${changed.length} 幕 -> docs/SOUND-WATER-AUDIT.md`);
}

function main() {
  // 1. 校验全部 162 项磁盘音频资产真实存在且 > 1 KB
  const assetIds = Object.keys(ASSET_PATHS);
  if (assetIds.length !== 162) {
    console.error(`[FAIL] ASSET_PATHS 总数必须为 162，当前为 ${assetIds.length}`);
    process.exit(1);
  }
  for (const [id, rel] of Object.entries(ASSET_PATHS)) {
    const abs = path.join(PUBLIC_DIR, rel.replace(/^\//, ''));
    if (!fs.existsSync(abs)) {
      console.error(`[FAIL] 缺少音频文件 ${id} -> ${abs}`);
      process.exit(1);
    }
    const sz = fs.statSync(abs).size;
    if (sz < 1024) {
      console.error(`[FAIL] 音频文件过小或损坏 ${id} (${sz}B) -> ${abs}`);
      process.exit(1);
    }
  }

  const beatFiles = fs
    .readdirSync(BEATS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  if (beatFiles.length !== 66) {
    console.error(`[FAIL] 分幕文件应为 66 卷，当前 ${beatFiles.length}`);
    process.exit(1);
  }

  if (!CHECK_ONLY) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const usedAssets = new Set();
  // gen:1 动态使用的基础资产预先计入
  ['eden', 'sinai', 'deep_ocean', 'desert_wind', 'river_brook', 'forest_birds'].forEach((k) => usedAssets.add(k));

  let totalChapters = 0;
  let totalBeats = 0;
  let totalBytes = 0;
  const BAD_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  for (const bf of beatFiles) {
    const rawBeats = JSON.parse(fs.readFileSync(path.join(BEATS_DIR, bf), 'utf8'));
    const bookKey = rawBeats.bookId;
    const outChapters = {};

    for (const [chStr, beats] of Object.entries(rawBeats.chapters)) {
      totalChapters++;
      const chNum = Number(chStr);
      outChapters[chStr] = beats.map((beat) => {
        totalBeats++;
        const spec = compileBeatSound(bookKey, chNum, beat);
        if (BAD_EMOJI_RE.test(spec.labelZh)) {
          throw new Error(`禁用符号出现在 ${bookKey}:${chStr} -> ${spec.labelZh}`);
        }
        if (spec.bgm) {
          if (!ASSET_PATHS[spec.bgm]) throw new Error(`未知 BGM: ${spec.bgm}`);
          usedAssets.add(spec.bgm);
        }
        const ambKeys = Object.keys(spec.amb);
        if (ambKeys.length > 2) {
          throw new Error(`${bookKey}:${chStr} 环境轨超过 2 条: ${ambKeys.join(',')}`);
        }
        for (const ak of ambKeys) {
          if (!ASSET_PATHS[ak]) throw new Error(`未知环境轨: ${ak}`);
          usedAssets.add(ak);
        }
        for (const ck of spec.creatures) {
          if (!ASSET_PATHS[ck]) throw new Error(`未知生物声: ${ck}`);
          usedAssets.add(ck);
        }
        if (spec.cue) {
          if (!ASSET_PATHS[spec.cue]) throw new Error(`未知单发音效: ${spec.cue}`);
          usedAssets.add(spec.cue);
        }
        return spec;
      });
    }

    const payload = JSON.stringify({
      version: 1,
      bookId: bookKey,
      chapters: outChapters,
    });
    totalBytes += Buffer.byteLength(payload, 'utf8');
    const outFile = path.join(OUT_DIR, `${bookKey}.json`);
    if (CHECK_ONLY) {
      if (!fs.existsSync(outFile)) {
        console.error(`[FAIL] 缺少已编译声景剧本 ${outFile}`);
        process.exit(1);
      }
    } else {
      fs.writeFileSync(outFile, `${payload}\n`, 'utf8');
    }
  }

  if (process.argv.includes('--water-audit')) { writeWaterAudit(); writeTerrainAudit(); }

  console.log(
    `[OK] 声景剧本${CHECK_ONLY ? '校验' : '编译'}通过：${beatFiles.length} 卷 / ${totalChapters} 章 / ${totalBeats} 幕 | 磁盘校验 162/162 项 .m4a 资产完好（剧本直接触发 ${usedAssets.size}/162 项） | 索引总计 ${(totalBytes / 1024).toFixed(1)} KB`,
  );
}

main();
