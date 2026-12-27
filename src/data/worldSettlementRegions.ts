/**
 * 圣经全域（埃及 / 美索不达米亚与亚述波斯 / 希腊罗马地中海 / 旷野半岛）地理分区分流表
 * 纯数据配置（不依赖 3D 引擎），供 israelSettlementCatalog 统一生成全域程序化城邑目录。
 */

export type WorldShoreRule = {
  dLat?: number;
  dLon?: number;
  landAngleRange: readonly [number, number];
};

/** 非聚落纯地理奇观或自然事件地标（排除出程序化城邑生成） */
export const WORLD_EXCLUDED_IDS = new Set<string>([
  'gen_ararat',
  'ex_red_sea',
  'ex_sinai',
  'ap_patmos',
]);

/** 已有独立 3D 精装奇观锚点（程序化聚落只铺外环，中心留白防穿模） */
export const WORLD_HERO_ANCHOR_COORDS: ReadonlyArray<readonly [number, number]> = [
  [37.9715, 23.7267], // 雅典亚略巴古
];

/** 埃及尼罗河与歌珊三角洲风貌区 */
export const EGYPT_NILE_IDS = new Set<string>([
  'gen_goshen',
  'ex_rameses',
  'sam_zoan',
  'gen_memphis_on',
  'gp_egypt_refuge',
  'ex_succoth',
]);

/** 美索不达米亚、亚兰、波斯与古代南阿拉伯绿洲城邑 */
export const MESOPOTAMIA_IDS = new Set<string>([
  'gen_ur',
  'gen_babel',
  'ke_babylon',
  'gen_nineveh',
  'ke_nineveh',
  'gen_haran',
  'ke_gozan',
  'ke_susa',
  'ke_ecbatana',
  'ke_persepolis',
  'gen_damascus',
  'ap_damascus',
  'ke_riblah',
  'sam_rabbah',
  'ex_edrei',
  'ke_tema',
  'ke_sheba',
]);

/** 希腊罗马地中海石砌柱廊与陶瓦城邑 */
export const GRECO_ROMAN_IDS = new Set<string>([
  'ke_sidon_zarephath',
  'ap_antioch_syria',
  'ap_tarsus',
  'ap_salamis',
  'ap_paphos',
  'ap_perga',
  'ap_antioch_pisidia',
  'ap_iconium',
  'ap_lystra',
  'ap_derbe',
  'ap_troas',
  'ap_neapolis',
  'ap_philippi',
  'ap_thessalonica',
  'ap_berea',
  'ap_athens',
  'ap_corinth',
  'ap_ephesus',
  'ap_miletus',
  'ap_smyrna',
  'ap_pergamum',
  'ap_thyatira',
  'ap_sardis',
  'ap_philadelphia',
  'ap_laodicea',
  'ap_myra',
  'ap_fair_havens',
  'ap_malta',
  'ap_syracuse',
  'ap_rhegium',
  'ap_puteoli',
  'ap_rome',
]);

/** 西奈 / 米甸 / 巴兰旷野哨所 */
export const WORLD_WILDERNESS_IDS = new Set<string>([
  'gen_sinai_shur',
  'ex_midian',
  'ex_paran',
]);

/** 西奈绿洲与旷野营地 */
export const WORLD_NOMAD_IDS = new Set<string>([
  'ex_succoth',
  'ex_elim',
]);

/** 王国都城 / 帝国大都会（Tier 1 最高规格展开） */
export const WORLD_CAPITAL_IDS = new Set<string>([
  'gen_memphis_on',
  'ex_rameses',
  'sam_zoan',
  'gen_ur',
  'gen_babel',
  'ke_babylon',
  'gen_nineveh',
  'ke_nineveh',
  'ke_susa',
  'ke_persepolis',
  'gen_damascus',
  'ap_damascus',
  'ap_antioch_syria',
  'ap_athens',
  'ap_corinth',
  'ap_ephesus',
  'ap_thessalonica',
  'ap_smyrna',
  'ap_pergamum',
  'ap_rome',
]);

/** 伊朗高原高海拔城邑（气候偏冷峻柏木灌丛，禁用低地椰枣树） */
export const WORLD_HIGHLAND_MESO_IDS = new Set<string>([
  'ke_ecbatana',
  'ke_persepolis',
]);

/** 全域沿海与海岛港口内陆偏移 + 防入海朝向夹角规则 */
export const WORLD_SHORE_INLAND_RULES: Record<string, WorldShoreRule> = {
  ke_sidon_zarephath: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_salamis: { dLon: -0.005, landAngleRange: [Math.PI * 0.60, Math.PI * 1.40] },
  ap_paphos: { dLat: 0.004, dLon: 0.004, landAngleRange: [-Math.PI * 0.45, Math.PI * 0.12] },
  ap_troas: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_neapolis: { dLat: 0.004, landAngleRange: [-Math.PI * 0.90, -Math.PI * 0.10] },
  ap_thessalonica: { dLat: 0.004, dLon: 0.003, landAngleRange: [-Math.PI * 0.72, Math.PI * 0.18] },
  ap_athens: { landAngleRange: [-Math.PI * 0.78, Math.PI * 0.35] },
  ap_smyrna: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_ephesus: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_miletus: { dLon: 0.004, dLat: -0.002, landAngleRange: [-Math.PI * 0.38, Math.PI * 0.44] },
  ap_myra: { dLat: 0.004, landAngleRange: [-Math.PI * 0.90, -Math.PI * 0.10] },
  ap_fair_havens: { dLat: 0.004, landAngleRange: [-Math.PI * 0.90, -Math.PI * 0.10] },
  ap_malta: { dLat: -0.004, dLon: -0.004, landAngleRange: [Math.PI * 0.55, Math.PI * 1.15] },
  ap_syracuse: { dLon: -0.005, landAngleRange: [Math.PI * 0.58, Math.PI * 1.42] },
  ap_rhegium: { dLon: 0.004, landAngleRange: [-Math.PI * 0.42, Math.PI * 0.42] },
  ap_puteoli: { dLat: 0.004, landAngleRange: [-Math.PI * 0.90, -Math.PI * 0.10] },
};
