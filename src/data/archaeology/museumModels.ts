/**
 * 博物馆展品卡「3D 转着看」对应的模型（public/models/museum/*.glb）。
 * 只挂已达标的模型（D-529，2026-12-18）：用混元 3D 按项目手绘图生成，
 * 5–7 万面 + 1024 以内 WebP 贴图 + meshopt 压缩，单件约 1MB（上限 1.2MB），点开才下载。
 * 其余展品原有的 Blender 粗模不挂（D-528），以后逐件升级再加进来；没写的展品不出按钮。
 */
const MODEL_BY_CARD: Record<string, string> = {
  sinai_ark_of_covenant: 'museum/ark-covenant',
  sinai_portable_bronze_altar: 'museum/bronze-altar',
  sinai_golden_lampstand_menorah: 'museum/menorah',
  sinai_table_of_showbread: 'museum/showbread-table',
  sinai_golden_incense_altar: 'museum/golden-incense-altar',
  solomon_bronze_altar_and_sea: 'museum/bronze-sea',
  cap_galilee_fishing_boat: 'museum/galilee-fishing-boat',
  malta_alexandrian_grain_ship: 'museum/alexandrian-grain-ship',
  ur_nanna_ziggurat: 'museum/ur-ziggurat',
  bab_ishtar_gate: 'museum/bab-ishtar-gate',
  nineveh_nergal_mashki_gates: 'museum/nineveh-nergal-mashki-gates',
  persepolis_apadana_staircase: 'museum/persepolis-apadana-staircase',
  corinth_bema_judgement_seat: 'museum/corinth-bema-judgement-seat',
  bab_tower_of_babel_link: 'museum/bab-tower-of-babel-link',
  bethlehem_limestone_manger_cave: 'museum/bethlehem-limestone-manger-cave',
  second_temple_unhewn_stone_altar: 'museum/second-temple-unhewn-stone-altar',
  jericho_stone_revetment_mudbrick: 'museum/jericho-stone-revetment-mudbrick',
  ararat_noah_ark_tebah: 'museum/noah-ark-tebah',
  cap_fourth_century_limestone_synagogue: 'museum/cap-fourth-century-limestone-synagogue',
  ephesus_great_theater: 'museum/ephesus-great-theater',
  patmos_apocalypse_grotto: 'museum/patmos-apocalypse-grotto',
  athens_parthenon_acropolis: 'museum/athens-parthenon-acropolis',
  sinai_wilderness_tabernacle: 'museum/sinai-wilderness-tabernacle',
  rome_flavian_amphitheater: 'museum/rome-flavian-amphitheater',
  solomon_temple_complex: 'museum/solomon-temple-complex',
  zerubbabel_return_temple: 'museum/zerubbabel-return-temple',
  herod_temple_platform_and_stoa: 'museum/herod-temple-platform-and-stoa',
  ephesus_artemision_temple: 'museum/ephesus-artemision-temple',
  bab_etemenanki_ziggurat: 'museum/bab-etemenanki-ziggurat',
  antonia_fortress: 'museum/antonia-fortress',
  pergamon_altar: 'museum/pergamon-altar',
  susa_apadana_throne_hall: 'museum/susa-apadana-throne-hall',
  city_of_david_ridge: 'museum/city-of-david-ridge',
  pool_of_bethesda: 'museum/pool-of-bethesda',
  pool_of_siloam: 'museum/pool-of-siloam',
  second_temple_walls_and_gates: 'museum/second-temple-walls-and-gates',
  cap_house_of_peter_insula: 'museum/cap-house-of-peter-insula',
  cap_octagonal_memorial_church: 'museum/cap-octagonal-memorial-church',
  cap_first_century_basalt_synagogue: 'museum/cap-first-century-basalt-synagogue',
  lachish_siege_ramp_gate: 'museum/lachish-siege-ramp-gate',
  bethlehem_herodium_backdrop: 'museum/bethlehem-herodium-backdrop',
  tel_dan_gate: 'museum/tel-dan-gate',
  megiddo_stables: 'museum/megiddo-stables',
  beersheba_horned_altar: 'museum/beersheba-horned-altar',
  qumran_cave_4: 'museum/qumran-cave-4',
  jacobs_well_sychar: 'museum/jacobs-well-sychar',
  shiloh_tabernacle_platform: 'museum/shiloh-tabernacle-platform',
};

/** 模型只做了展品卡里的一部分时，查看层用这里的名字，不写整张卡的名字 */
const TITLE_BY_CARD: Record<string, string> = {
  solomon_bronze_altar_and_sea: '十二铜牛与铜海',
};

/** 查看层标题：默认用展品名 */
export function museumModelTitle(cardId: string, nameZh: string): string {
  return TITLE_BY_CARD[cardId] ?? nameZh;
}

/** 展品有 3D 模型时返回站内路径（再交给 resolveAssetUrl），没有返回 null */
export function museumModelUrl(cardId: string): string | null {
  const name = MODEL_BY_CARD[cardId];
  return name ? `/models/${name}.glb` : null;
}

/** 供门禁核对：全部已挂接的展品 id 与模型路径 */
export function allMuseumModels(): Array<{ cardId: string; url: string }> {
  return Object.entries(MODEL_BY_CARD).map(([cardId, name]) => ({ cardId, url: `/models/${name}.glb` }));
}
