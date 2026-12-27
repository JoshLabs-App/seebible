#!/usr/bin/env node
/**
 * 圣经人物「零幻觉 · 多年龄 · 11 档历史期」规则化 Prompt 编译器 v2
 *
 * 吸收圣经原典、古近东考古、3D 资产管线三方独立评审意见重构：
 * 1. 正向描述 100% 肯定式表达（消除 "no halo / without water / zero clothing" 粉红大象诱发）；
 * 2. 独立输出 negativePrompt 字段（全局负向 + 时代专属禁用）；
 * 3. infant 阶段自动跳过成人服饰材质锁，改用专用平放俯斜视角；
 * 4. 严格按 11 档历史期（含巴比伦、波斯、耶路撒冷圣殿）与古近东考古实物修正材质；
 * 5. 每条资产附带 3D 身高比例尺（defaultSize）与图审验收清单（qaChecklist）。
 */

import fs from 'node:fs';
import path from 'node:path';

import { PLANNED_SPECS_A } from './person-prompts/specs-a.mjs';
import { PLANNED_SPECS_B } from './person-prompts/specs-b.mjs';
const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'docs/person-prompts-plan.json');

// ---------------------------------------------------------------------------
// 1. 年龄体态锁（PersonLifeStage）与 3D 身高比例尺
// ---------------------------------------------------------------------------
const LIFE_STAGE_LOCKS = {
  infant: {
    prompt:
      'Newborn infant wrapped modestly in plain undyed linen swaddling bands, tiny infant proportions',
    defaultSize: 0.42,
  },
  child: {
    prompt:
      'Young child around 7 to 12 years old, authentic child body proportions, noticeably shorter stature, smooth youthful face, both feet clearly visible in mid-air',
    defaultSize: 0.66,
  },
  youth: {
    prompt:
      'Adolescent youth around 15 to 22 years old, slender youthful proportions, smooth youthful face, both feet clearly visible in mid-air',
    defaultSize: 0.86,
  },
  prime: {
    prompt:
      'Adult figure in mature prime years, realistic 7-to-7.5-head human proportions, steady natural posture, both feet clearly visible in mid-air',
    defaultSize: 0.96,
  },
  elder: {
    prompt:
      'Aged elder figure with silver-white hair and weathered elderly countenance (long silver-white beard for male), dignified posture, both feet clearly visible in mid-air',
    defaultSize: 0.95,
  },
};

// ---------------------------------------------------------------------------
// 2. 11 档历史时代材质与禁区锁（ClothingEraStage）
// ---------------------------------------------------------------------------
const ERA_STAGE_LOCKS = {
  stage0_eden: {
    material:
      'Pre-fall Eden state: anatomically natural and nonsexual figure in soft warm golden light, veiled minimally only by 1 or 2 slender delicate garden stems with sparse leaves or soft light haze across the hips, keeping the full body silhouette clean and uncluttered',
    negative: 'woven tunic, fig leaves skirt, thick bush, heavy foliage cluster, cloth, sandals, tools, metal, jewelry',
  },
  stage1_skins: {
    material:
      'Post-fall early era: simple rough untanned animal-skin garment in muted earth tones',
    negative: 'woven linen, dyed silk, bronze armor, iron sword, crown, sandals',
  },
  stage2_patriarch_wool: {
    material:
      'Middle Bronze Age semi-nomadic Levantine attire: coarse handwoven wool or plain linen tunic and outer wrap in natural undyed cream, ochre, or muted mineral stripes, barefoot or simple leather sandals',
    negative: 'iron weapons, plate armor, roman gear, greek toga, medieval crown',
  },
  stage3_joseph_egypt: {
    material:
      'Middle to New Kingdom ancient Egyptian court attire: crisp undyed white Egyptian linen garment and reed or leather sandals',
    negative: 'greek toga, iron armor, roman gear, medieval robe',
  },
  stage3b_exodus_bronze: {
    material:
      'Late Bronze Age Israelite attire: durable coarse undyed wool and linen robes, plain leather belt',
    negative: 'iron plate armor, roman centurion gear, medieval robe',
  },
  stage3c_iron_kingdom: {
    material:
      'Iron Age Israel and Judah attire: woven wool or linen inner tunic and outer cloak in natural Levantine mineral dyes (undyed cream, ochre, indigo, Tyrian murex deep crimson-purple)',
    negative: 'greek toga, roman armor, spiked medieval crown, european plate armor',
  },
  stage3d_exile_babylon: {
    material:
      'Neo-Babylonian exile period attire: Mesopotamian fringed wrap-around wool robe or sober Judean exile linen-wool garment in muted earth tones',
    negative: 'persian torc, roman armor, greek toga, medieval crown',
  },
  stage3e_persian_return: {
    material:
      'Achaemenid Persian period attire: long-sleeved draped Persian court robe or post-exilic Judean wool-linen mantle in natural dyes',
    negative: 'roman armor, greek toga, medieval crown, european plate armor',
  },
  stage4_galilee_first_century: {
    material:
      '1st-century CE Galilean Jewish everyday attire: simple knee- or ankle-length undyed coarse wool tunic (chiton) and plain rectangular outer mantle, simple leather sandals or barefoot',
    negative: 'medieval church robe, renaissance brocade, glowing halo, angel wings',
  },
  stage4b_jerusalem_temple: {
    material:
      '1st-century CE Jerusalem temple and religious attire: clean white linen priestly tunic or wide-fringed Jewish mantle (tallit) with woven tzitzit tassels',
    negative: 'medieval bishop mitre, glowing halo, roman armor, renaissance robe',
  },
  stage5_greco_roman_acts: {
    material:
      '1st-century CE Eastern Mediterranean Greco-Roman provincial attire: plain traveler linen-wool tunic and himation cloak, or 1st-century Roman military gear when explicitly stated',
    negative: 'medieval armor, renaissance robe, glowing halo, angel wings',
  },
};

// ---------------------------------------------------------------------------
// 3. 构图锁、背景策略与全局负向护栏
// ---------------------------------------------------------------------------
const STANDING_FRAMING_LOCK =
  'Museum-grade painterly historical storybook realism standee asset, realistic human proportions, gentle front-three-quarter view slightly angled for a 3D isometric map camera, even shadowless soft diffused natural lighting, crisp clean silhouette edge, single isolated standing figure floating cleanly without touching any floor';

const INFANT_FRAMING_LOCK =
  'Museum-grade painterly historical storybook realism standee asset, gentle top-three-quarter isometric view suited for a 3D map camera, even shadowless soft diffused natural lighting, crisp clean silhouette edge, single isolated infant scene floating cleanly';

const GLOBAL_NEGATIVE =
  'cast shadow, drop shadow, contact shadow, ground ambient occlusion, floor line, horizon, gradient background, pedestal, sand patch, terrain, water ripples, white fringe edge, outline, halo, glowing aura, horns, angel wings, apple, chibi, cartoon, anime, modern clothing, text, labels, watermark';

// 严格静态拦截词（绝不可出现在任何正向描述中）
const STRICT_FORBIDDEN_IN_POSITIVE = [
  'halo',
  'horns',
  'angel wings',
  'apple',
  'medieval',
  'renaissance',
  'chibi',
  'anime',
  'cartoon',
  'glowing aura',
  'without water',
  'zero clothing',
  'no halo',
];

function compilePrompt(spec) {
  const lifeLock = LIFE_STAGE_LOCKS[spec.lifeStage];
  const eraLock = ERA_STAGE_LOCKS[spec.eraStage];
  if (!lifeLock) throw new Error(`未知 lifeStage: ${spec.lifeStage}`);
  if (!eraLock) throw new Error(`未知 eraStage: ${spec.eraStage}`);

  const framing = spec.lifeStage === 'infant' ? INFANT_FRAMING_LOCK : STANDING_FRAMING_LOCK;
  const bgHex = '#88A690';
  const bgInstruction = `Isolated on a clean uniform solid muted sage-green (${bgHex}) studio backdrop`;

  // infant 或显式标记 skipEraMaterial（如创 3:7 无花果叶）跳过成人/兽皮时代材质锁
  const parts =
    spec.lifeStage === 'infant' || spec.skipEraMaterial
      ? [framing, lifeLock.prompt, spec.scripturalVisual, bgInstruction]
      : [framing, lifeLock.prompt, eraLock.material, spec.scripturalVisual, bgInstruction];

  const positivePrompt = parts.join('. ') + '.';
  const lowerPos = positivePrompt.toLowerCase();

  for (const w of STRICT_FORBIDDEN_IN_POSITIVE) {
    if (lowerPos.includes(w)) {
      throw new Error(`零幻觉拦截 [${spec.assetKey}]: 正向 Prompt 出现禁用词 "${w}"`);
    }
  }

  const negativePrompt = `${GLOBAL_NEGATIVE}, ${eraLock.negative}`;

  return {
    prompt: positivePrompt,
    negativePrompt,
    backgroundHex: bgHex,
    defaultSize: spec.defaultSize ?? (spec.female && spec.lifeStage === 'prime' ? 0.88 : lifeLock.defaultSize),
    qaChecklist: [
      `分辨率 ${spec.resolution} RGBA 透明抠底（背景 ${bgHex} 完全剥离）`,
      spec.lifeStage === 'infant'
        ? '婴孩襁褓与容器完整，无多余水波/地面底板'
        : '双脚完整可见且脚底贴近贴图底边（留白 <= 3%），与同幕成人身高比例协调',
      '白衣/白发边缘无背景泛白锯齿，零自带投影与地面接触灰斑',
      `人工复核经文依据 [${spec.scripturalBasis.join('；')}]，确认零光环/零跨时代器物`,
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. 规划清单：Part A（11 档时代代表原型）+ Part B（多年龄核心主角）
// ---------------------------------------------------------------------------
const PLANNED_SPECS = [...PLANNED_SPECS_A, ...PLANNED_SPECS_B];

// ---------------------------------------------------------------------------
// 5. 编译与输出
// ---------------------------------------------------------------------------
const compiledItems = PLANNED_SPECS.map((spec) => {
  const compiled = compilePrompt(spec);
  return {
    assetKey: spec.assetKey,
    category: spec.category,
    personId: spec.personId,
    lifeStage: spec.lifeStage,
    variantId: spec.variantId,
    tier: spec.tier,
    resolution: spec.resolution,
    outputPath: spec.outputPath,
    eraStage: spec.eraStage,
    defaultSize: compiled.defaultSize,
    backgroundHex: compiled.backgroundHex,
    scripturalBasis: spec.scripturalBasis,
    status: 'planned',
    prompt: compiled.prompt,
    negativePrompt: compiled.negativePrompt,
    qaChecklist: compiled.qaChecklist,
  };
});

const planDoc = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  specSource: 'docs/CHARACTER_ART_SPEC.md',
  summary: {
    totalPlanned: compiledItems.length,
    archetypes: compiledItems.filter((i) => i.category === 'archetype').length,
    multiLifeStagePersons: compiledItems.filter((i) => i.category === 'person').length,
    byLifeStage: compiledItems.reduce((acc, i) => {
      acc[i.lifeStage] = (acc[i.lifeStage] || 0) + 1;
      return acc;
    }, {}),
    byEraStage: compiledItems.reduce((acc, i) => {
      acc[i.eraStage] = (acc[i.eraStage] || 0) + 1;
      return acc;
    }, {}),
  },
  items: compiledItems,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(planDoc, null, 2));
console.log('✅ 规则化 Prompt v2 规划清单已编译通过:', JSON.stringify(planDoc.summary));
