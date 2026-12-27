#!/usr/bin/env node
/**
 * 把场景描述里引用、资产库还没有的编号，按规则对上现有精灵图（public/sprites），登记进资产库。
 * 不生图；对不上的列出来，等出图。人名只认完全一致或别名表；泛称（群众、门徒、仆人）用时代通用原型图，标 hold。
 * 同一张图只登记一项，场景里的多个编号作为 aliases 指向它（单一来源）。
 * 用法：node scripts/assets-register-from-scenes.mjs [--books gen,john]，之后 npm run assets:build
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REG = path.join(ROOT, 'src/data/assetLibrary/registry.json');
const S = 'public/sprites';
const args = process.argv.slice(2);
const books = (args[args.indexOf('--books') + 1] && args.includes('--books') ? args[args.indexOf('--books') + 1] : 'gen,john').split(',');
const NT = new Set(['matt', 'mark', 'luke', 'john', 'acts', 'rev']);

/** 人名别名：场景里写法 -> persons 目录名 */
const PERSON_ALIAS = {
  abram: 'abraham', sarai: 'sarah', jesus_christ: 'jesus', simon_peter: 'peter', peter_simon: 'peter',
  jesus_post_resurrection: 'jesus', levi_tax_collector: 'matthew', anna_prophetess: 'anna',
  zechariah_priest: 'zechariah', philip_evangelist: 'philip', saul_tarsus: 'paul', james_brother: 'james',
  abijah_judah: 'abijah', jehoram_judah: 'jehoram', huram_tyre: 'hiram',
  mary_mother: 'mary_mother', mother_jesus: 'mary_mother', mary_theotokos: 'mary_mother',
  mary_magdalene: 'mary_magdalene', john_baptist: 'john_baptist', baptist_john: 'john_baptist',
  pharaoh_joseph: 'pharaoh_joseph', joseph_egypt: 'joseph', judas: 'judas_iscariot', judas_not_iscariot: 'jude',
  potiphar_wife: 'potiphar_wife', cupbearer: 'cupbearer', baker: 'baker', pilate_pontius: 'pilate',
  abimelech_gerar: 'abimelech_isaac', efron: 'ephron',
  saul_king: 'saul', david_harp: 'david', benajah: 'benaiah',
};
/** 泛称 -> 通用原型图（旧约 / 新约），状态 hold */
const GENERIC = [
  [/centurion/, ['archetypes/stage5_roman_centurion.webp', 'archetypes/stage5_roman_centurion.webp']],
  [/disciple|apostle|follower/, ['crowd/nt_man_1.webp', 'crowd/nt_man_1.webp']],
  [/rephite|giant/, ['crowd/philistine_giant.webp', 'crowd/philistine_giant.webp']],
  [/warrior|soldier|army|guard|armor_bearer|commander|gilead_men/, ['crowd/canaan_warrior.webp', 'crowd/egypt_guard.webp']],
  [/egypt/, ['crowd/egypt_villager.webp', 'crowd/egypt_villager.webp']],
  [/child|boy|infant/, ['crowd/ot_child.webp', 'crowd/nt_child.webp']],
  [/nurse|medium|dau_in_law/, ['crowd/ot_woman_1.webp', 'crowd/nt_woman_1.webp']],
  [/woman|women|daughter|wife|maid|abel_woman|ahinoam/, ['crowd/ot_woman_1.webp', 'crowd/nt_woman_1.webp']],
  [/magi|simeon_temple|synagogue_ruler|steward/, ['crowd/wilderness_elder.webp', 'crowd/nt_elder_man.webp']],
  [/elder|priest|pharisee|ruler|official|prophet|scribe|judah_elder|philistine_leader|philistine_lord/, ['crowd/wilderness_elder.webp', 'crowd/nt_elder_man.webp']],
  [/leper|amalekite|clan_member|family|hittite|sodomite|wicked|jailer/, ['crowd/ot_man_1.webp', 'crowd/nt_man_2.webp']],
  [/crowd|people|nation|men|servant|shepherd|herdsman|visitor|man|brother|son|jew|listener|guest|attendant|envoy|messenger|runner|mourner|townsman|gibeonite|levite|philistine|israelite|prince|kish|jesse_son|saul_son|abiah|ahio/, ['crowd/ot_man_1.webp', 'crowd/nt_man_2.webp']],
];
/** 物件关键字 -> 现有图 */
const THINGS = [
  // 新约 & 圣殿/会幕/地理专件优先匹配
  [/synagogue/, 'scenes/capernaum_synagogue_clean.webp'],
  [/cross/, 'scenes/calvary_golgotha_cross.webp'],
  [/cave_patmos|patmos/, 'scenes/patmos_grotto.webp'],
  [/ephesus_theater|theater/, 'world/ephesus_artemis_theater.webp'],
  [/areopagus/, 'scenes/athens_areopagus_council.webp'],
  [/parthenon/, 'world/athens_parthenon.webp'],
  [/unknown_god/, 'scenes/athens_unknown_god_altar.webp'],
  [/new_jerusalem/, 'genesis/salem_moriah_city.webp'],
  [/hut/, 'proto_stone_hut.webp'],
  [/ur_ziggurat|ziggurat/, 'genesis/ur_ziggurat.webp'],
  [/pyramid/, 'genesis/memphis_pyramid.webp'],
  [/nineveh/, 'genesis/nineveh_citadel.webp'],
  [/market/, 'genesis/mudbrick_market.webp'],
  [/farmstead|estate/, 'genesis/goshen_farmstead.webp'],
  [/portico|colonnade|judgment_seat|fortress_antonia|prison|room_indoor/, 'genesis/mudbrick_courtyard.webp'],
  [/stone_jar|water_jar|water_vessel|(^|_)jar/, 'props/stone_water_jar.webp'],
  [/charcoal/, 'props/charcoal_fire.webp'],
  [/basin|towel/, 'props/basin_towel.webp'],
  [/ark_covenant/, 'props/ark_covenant.webp'],
  [/altar_burnt|bronze_altar/, 'props/bronze_altar.webp'],
  [/showbread/, 'props/showbread_table.webp'],
  [/lampstand|menorah/, 'props/menorah.webp'],
  [/shofar/, 'props/shofar.webp'],
  [/tabernacle|tent_tabernacle|temple_shiloh/, 'world/sinai_tabernacle.webp'],
  [/temple_solon|(^|_)temple($|_)/, 'world/solomon_temple.webp'],
  [/tomb_rock|rock_tomb|(^|_)tomb($|_)/, 'scenes/rock_tomb_round_stone.webp'],
  [/fortress_zion|jerusalem_wall|walls_jerusalem/, 'genesis/salem_moriah_city.webp'],
  [/palace_david|palace_jerusalem|palace_cedar|palace_royal|palace_roof|royal_palace|courtyard_palace/, 'genesis/mudbrick_courtyard.webp'],
  [/city_fortress|palace_rock/, 'genesis/edom_red_fortress.webp'],
  [/^tent|camp|military_camp/, 'nomad_tent_black.webp'], [/booth/, 'succoth_booth.webp'], [/altar/, 'stone_altar.webp'],
  [/(^|_)well($|_)/, 'genesis/stone_well.webp'], [/oak|terebinth/, 'sacred_oak.webp'], [/gate/, 'city_gatehouse.webp'],
  [/palace|court_pharaoh/, 'genesis/pharaoh_palace.webp'], [/babel|tower/, 'genesis/babel_tower.webp'],
  [/(^|_)ark($|_)|noah/, 'genesis/noah_ark.webp'], [/(^|_)pit($|_)|cistern/, 'genesis/dry_pit.webp'], [/sodom|ruin/, 'genesis/sodom_ruins.webp'],
  [/granary|storehouse/, 'genesis/royal_granary.webp'], [/wagon|cart/, 'genesis/egypt_wagon.webp'],
  [/heap|cairn|witness_stone|stone_eben_ezer|large_rock|rock_gibeon|rock_outcrop|rock_ezel|rock_ensol|(^|_)rock($|_)|(^|_)stones?($|_)/, 'genesis/covenant_stone_heap.webp'], [/pillar/, 'covenant_pillar.webp'],
  [/vineyard/, 'genesis/vineyard_trellis.webp'], [/vine|grape/, 'flora/grapevine.webp'], [/fig/, 'flora/fig_tree.webp'],
  [/olive/, 'flora/olive_tree.webp'], [/palm/, 'flora/date_palm.webp'], [/pomegranate/, 'flora/pomegranate.webp'],
  [/almond/, 'flora/almond.webp'], [/frankincense/, 'flora/frankincense.webp'],
  [/wheat|grain|field|barley/, 'flora/wheat.webp'],
  [/reed/, 'flora/reed_clump.webp'], [/thorn|bush/, 'flora/thornbush.webp'], [/cedar/, 'flora/cedar_lebanon.webp'],
  [/acacia/, 'flora/acacia_shrub.webp'], [/house|home|dwelling/, 'mudbrick_homestead.webp'],
  [/city|town|village|wall_/, 'walled_city.webp'], [/boat|ship/, 'scenes/galilee_boat.webp'], [/loaves|bread|fish_basket/, 'props/loaves_fish.webp'],
  [/(^|_)ram($|_)|lamb/, 'fauna/lamb.webp'], [/sheep|flock/, 'sheep.webp'], [/goat|(^|_)kid($|_)/, 'goat.webp'], [/cattle|calf|(^|_)ox(en)?($|_)|(^|_)cow|(^|_)herd|bull/, 'cattle.webp'],
  [/camel/, 'camel.webp'], [/donkey|(^|_)ass($|_)|mule/, 'donkey.webp'], [/horse|war_horse/, 'fauna/war_horse.webp'],
  [/dove|pigeon/, 'fauna/dove.webp'], [/raven/, 'fauna/raven.webp'],
  [/locust/, 'fauna/locust.webp'], [/eagle/, 'fauna/eagle.webp'], [/bear/, 'fauna/bear.webp'], [/leopard/, 'fauna/leopard.webp'],
  [/fox/, 'fauna/fox.webp'], [/quail/, 'fauna/quail.webp'], [/gazelle/, 'fauna/gazelle.webp'], [/ibex/, 'fauna/ibex.webp'],
  [/ostrich/, 'fauna/ostrich.webp'], [/stork/, 'fauna/stork.webp'],
  [/bird/, 'fauna/dove.webp'], [/fish/, 'fauna/fish_shoal.webp'], [/serpent|snake/, 'fauna/serpent.webp'],
  [/lion/, 'fauna/lion.webp'], [/wolf/, 'fauna/wolf.webp'], [/dog/, 'shepherd_dog.webp'],
];
const SIZE = { person: 1.0, building: 1.6, fauna: 0.6, flora: 1.7, prop: 0.8 };

const persons = new Set(fs.readdirSync(path.join(ROOT, S, 'persons')));
/** 按场景编号里的年龄挑立牌；成人场景绝不用孩童像，没有合适年龄的返回 null（列入缺图） */
const AGE = [['infant', /infant|baby|newborn/], ['child', /child|boy|girl/], ['youth', /young|youth|teen/], ['elder', /elder|old|aged/]];
const personFile = (dir, variant) => {
  const all = fs.readdirSync(path.join(ROOT, S, 'persons', dir)).filter((f) => f.endsWith('.webp')).sort();
  const want = AGE.find(([, re]) => re.test(variant))?.[0];
  const adult = all.filter((f) => !/^(infant|child)/.test(f));
  if (want === 'infant' || want === 'child') return all.find((f) => f.startsWith(want)) ?? all.find((f) => /^(infant|child)/.test(f)) ?? null;
  if (want === 'youth') return adult.find((f) => f.startsWith('youth')) ?? adult.find((f) => f.startsWith('prime')) ?? adult[0] ?? null;
  if (want === 'elder') return adult.find((f) => f.startsWith('elder')) ?? adult.find((f) => f.startsWith('prime')) ?? adult[0] ?? null;
  if (/king/.test(variant)) return adult.find((f) => f.includes('king')) ?? adult.find((f) => f.startsWith('prime')) ?? adult[0] ?? null;
  return adult.find((f) => f.startsWith('prime')) ?? adult[0] ?? null;
};

const reg = JSON.parse(fs.readFileSync(REG, 'utf8'));
const bySrc = new Map(reg.assets.map((a) => [a.src, a]));
const known = new Set(reg.assets.flatMap((a) => [a.id, ...(a.aliases ?? [])]));
const refs = new Map();
for (const book of books) {
  const dir = path.join(ROOT, 'public/data/scenes', book);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).elements) {
      if (!refs.has(e.asset)) refs.set(e.asset, { book, refs: new Set() });
      refs.get(e.asset).refs.add(e.ref);
    }
  }
}

const missing = [];
let added = 0, aliased = 0;
for (const [id, info] of refs) {
  if (known.has(id)) continue;
  const [kind, name = ''] = id.split('.');
  let src = null, status = 'draft', zh = name;
  if (kind === 'person') {
    if (/(^|_)(angel|cherub|god|yahweh|jehovah)/i.test(name)) { missing.push(id); continue; }
    const gospel = NT.has(info.book) && { philip: 'philip_apostle', mary: info.book === 'john' ? 'mary_mother' : 'mary' }[name];
    const dir = gospel || (persons.has(name) ? name : PERSON_ALIAS[name]);
    const file = dir && persons.has(dir) ? personFile(dir, id.split('.').slice(2).join('.')) : null;
    if (file) src = `${S}/persons/${dir}/${file}`;
    else if (dir && persons.has(dir)) { missing.push(id); continue; }
    else {
      const g = GENERIC.find(([re]) => re.test(name));
      if (g) {
        const useIsrael = !NT.has(info.book) && /israel/.test(id) && /warrior|soldier|army/.test(name);
        src = `${S}/${useIsrael ? 'crowd/israel_warrior.webp' : g[1][NT.has(info.book) ? 1 : 0]}`;
        status = 'hold';
        zh = `${name}（通用原型占位）`;
      }
    }
  } else {
    const t = THINGS.find(([re]) => re.test(name));
    if (t) { src = `${S}/${t[1]}`; status = 'hold'; zh = `${name}（相近图占位）`; }
  }
  if (!src || !fs.existsSync(path.join(ROOT, src))) { missing.push(id); continue; } // 图还没出时自动列为缺图
  const scripture = [...info.refs].filter(Boolean).slice(0, 6);
  const hit = bySrc.get(src);
  if (hit) {
    hit.aliases = [...new Set([...(hit.aliases ?? []), id])];
    hit.evidence.scripture = [...new Set([...hit.evidence.scripture, ...scripture])].slice(0, 12);
    aliased += 1;
  } else {
    const entry = { id, kind, zh, src, sizeM: SIZE[kind] ?? 1, aliases: [],
      evidence: { scripture, archaeology: status === 'hold' ? '自动登记：用现有相近图占位，待专图' : '自动登记：人名与现有立牌一致，待审', status } };
    reg.assets.push(entry);
    bySrc.set(src, entry);
    added += 1;
  }
  known.add(id);
}
fs.writeFileSync(REG, `${JSON.stringify(reg, null, 2)}\n`);
console.log(`新登记 ${added} 项，别名并入 ${aliased} 个，仍缺 ${missing.length} 个`);
fs.writeFileSync(path.join(ROOT, 'docs/perf/assets-missing.txt'), `${missing.sort().join('\n')}\n`);
