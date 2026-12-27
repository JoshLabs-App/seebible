#!/usr/bin/env node
/**
 * 圣殿与古建 GLB 资产物理校验门禁（check:glb）：
 * 1. 强制校对 27 套全书权威古建/圣殿/会幕/祭坛/海船 GLB 文件存在、头部合法且 nodes 非空；
 * 2. 对照 src/data/archaeology/*.dossier.json 的 glbEmbeddedManifest 校验内嵌核心节点真实存在；
 * 3. 严禁实景引擎 realJerusalem/ 引用带扛杠的旷野会幕便携铜坛（bronze-altar.glb）；
 * 4. 校验固定圣殿与圣殿祭坛（不含旷野便携铜坛 bronze-altar.glb）不含 bronze_altar_poles 节点，且 solomon-temple.glb 无残留内嵌铜海。
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const fails = [];

const REQUIRED_GLB_URLS = [
  '/models/solomon-temple.glb',
  '/models/solomon-bronze-altar.glb',
  '/models/zerubbabel-temple.glb',
  '/models/second-temple-stone-altar.glb',
  '/models/herod-temple.glb',
  '/models/ishtar-gate.glb',
  '/models/babel-tower.glb',
  '/models/capernaum-synagogue.glb',
  '/models/galilee-boat.glb',
  '/models/ur-ziggurat.glb',
  '/models/noah-ark-hull.glb',
  '/models/tabernacle.glb',
  '/models/ark-covenant.glb',
  '/models/bronze-altar.glb',
  '/models/menorah.glb',
  '/models/showbread-table.glb',
  '/models/golden-incense-altar.glb',
  '/models/jericho-walls.glb',
  '/models/nineveh-gate.glb',
  '/models/persepolis-apadana.glb',
  '/models/bethlehem-manger-cave.glb',
  '/models/areopagus-parthenon.glb',
  '/models/ephesus-theater.glb',
  '/models/corinth-bema.glb',
  '/models/rome-colosseum.glb',
  '/models/roman-grain-ship.glb',
  '/models/patmos-grotto.glb',
];

function readGlbJson(absPath) {
  const buf = readFileSync(absPath);
  if (buf.length < 24 || buf.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error('非法 GLB 头部魔数');
  }
  const jsonLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) {
    throw new Error('首块非 JSON chunk');
  }
  return JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
}

function main() {
  const archDir = join(ROOT, 'src/data/archaeology');
  const dossiers = readdirSync(archDir)
    .filter((f) => f.endsWith('.dossier.json'))
    .sort()
    .map((f) => ({
      file: f,
      data: JSON.parse(readFileSync(join(archDir, f), 'utf8')),
    }));

  const nodeMap = new Map();
  for (const url of REQUIRED_GLB_URLS) {
    const abs = join(ROOT, 'public', url.replace(/^\//, ''));
    if (!existsSync(abs)) {
      fails.push(`缺失权威 GLB 文件: public${url}`);
      continue;
    }
    try {
      const gltf = readGlbJson(abs);
      const nodeNames = (gltf.nodes ?? []).map((n) => n.name).filter(Boolean);
      if (nodeNames.length === 0) {
        fails.push(`${url}: GLB nodes 为空，禁止空壳模型`);
      }
      const isFixedTempleAsset =
        url.includes('solomon-') ||
        url.includes('zerubbabel-') ||
        url.includes('second-temple-') ||
        url.includes('herod-');
      if (isFixedTempleAsset && nodeNames.includes('bronze_altar_poles')) {
        fails.push(`${url}: 检测到带木杠节点 bronze_altar_poles，严禁用于圣殿固定坛`);
      }
      if (url.includes('solomon-temple.glb')) {
        const dupBronze = (gltf.meshes ?? []).find((m) => m.name === 'temple_jachin_boaz_bronze');
        if (dupBronze) {
          const posAcc = gltf.accessors?.[dupBronze.primitives?.[0]?.attributes?.POSITION];
          if (posAcc?.min?.[2] !== undefined && posAcc.min[2] < -20) {
            fails.push(`${url}: 铜柱网格仍向前伸出过远（minZ=${posAcc.min[2]}），疑似残留内嵌铜海/铜坛未清理`);
          }
        }
      }
      nodeMap.set(url, new Set(nodeNames));
    } catch (err) {
      fails.push(`${url}: GLB 解析失败 (${err.message})`);
    }
  }

  for (const { file, data } of dossiers) {
    for (const entry of data.engineeringLocks?.glbEmbeddedManifest ?? []) {
      const nodeSet = nodeMap.get(entry.modelUrl);
      if (!nodeSet) {
        fails.push(`${file}: glbEmbeddedManifest 引用的 ${entry.modelUrl} 未列入 REQUIRED_GLB_URLS`);
        continue;
      }
      for (const part of entry.embeddedParts ?? []) {
        if (!nodeSet.has(part)) {
          fails.push(`${entry.modelUrl} (${file}): 缺少定案卡声明的内嵌节点 "${part}"`);
        }
      }
    }
  }

  const realDir = join(ROOT, 'src/engine/seamless/cities/realJerusalem');
  if (existsSync(realDir)) {
    for (const f of readdirSync(realDir).filter((n) => n.endsWith('.ts'))) {
      const code = readFileSync(join(realDir, f), 'utf8');
      if (code.includes('bronze-altar.glb') || code.includes('bronze_altar_poles')) {
        fails.push(`realJerusalem/${f}: 严禁在圣殿城邑引擎引用会幕便携铜坛 bronze-altar.glb`);
      }
    }
  }

  // 5. 博物馆「3D 转着看」挂接表（museumModels.ts，O-64）：展品 id 必须在定案卡里，模型文件必须存在
  const mapSrc = readFileSync(join(ROOT, 'src/data/archaeology/museumModels.ts'), 'utf8');
  const allDossiers = readdirSync(join(ROOT, 'src/data/archaeology'))
    .filter((f) => f.endsWith('.dossier.json'))
    .map((f) => readFileSync(join(ROOT, 'src/data/archaeology', f), 'utf8'))
    .join('\n');
  const mounted = [...mapSrc.matchAll(/^\s+([a-z0-9_]+): '(museum\/[a-z0-9-]+)',$/gm)];
  if (mounted.length === 0) fails.push('museumModels.ts: 没读到任何挂接行（写法变了要同步改这条检查）');
  for (const [, cardId, name] of mounted) {
    if (!allDossiers.includes(`"id": "${cardId}"`) && !allDossiers.includes(`"id":"${cardId}"`)) {
      fails.push(`museumModels.ts: 展品 ${cardId} 不在任何定案卡里`);
    }
    const file = join(ROOT, 'public/models', `${name}.glb`);
    if (!existsSync(file)) fails.push(`museumModels.ts: 缺模型文件 ${name}.glb`);
    else if (statSync(file).size > 1.2 * 1024 * 1024) fails.push(`${name}.glb 超过单件 1.2MB 上限（D-529）`);
  }

  if (fails.length > 0) {
    console.error(`[check:glb] 发现 ${fails.length} 处硬伤：\n - ` + fails.join('\n - '));
    process.exit(1);
  }
  console.log(`[check:glb] 通过（已解析 ${REQUIRED_GLB_URLS.length} 个 GLB：头部校验/零会幕扛杠坛/内嵌节点 0 违规）`);
}

main();
