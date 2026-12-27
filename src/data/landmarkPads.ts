/**
 * 地名图片的地形底座（D-559）：由 scripts/gen-landmark-pads.py 生成，不要手改。
 * 每项 [经度, 纬度, 压平高度（米）, 是否躺平图 1/0, 底座半宽占图宽的比例（直立图按图里底座实测；躺平图 0.45）]；半径与过渡带在 src/engine/seamless/demPad.ts。
 */
export const LANDMARK_PADS: readonly (readonly [number, number, number, number, number])[] = [
  [44.3, 39.7, 4869.0, 0, 0.493], // gen_ararat 亚拉腊雪山 · 方舟
  [35.1, 31.53, 925.7, 0, 0.385], // gen_hebron 希伯仑 · 幔利橡树
  [35.24, 32.41, 279.2, 0, 0.488], // gen_dothan 多坍平原
  [35.45, 30.35, 1014.2, 0, 0.421], // gen_seir 西珥山 · 以东
  [35.41, 30.32, 1094.0, 0, 0.314], // ex_mount_hor 何珥山
  [33.97, 28.54, 1975.8, 1, 0.45], // ex_sinai 西奈山 · 何烈山
  [35.02, 28.49, 273.3, 1, 0.45], // ex_midian 米甸旷野
  [35.44, 31.87, -184.2, 0, 0.327], // ex_jericho 耶利哥
  [35.29, 32.05, 684.3, 1, 0.45], // ex_shiloh 示罗
  [35.73, 31.77, 556.2, 1, 0.45], // ex_nebo 尼波山与摩押平原
  [34.42, 30.65, 431.3, 1, 0.45], // ex_kadesh 加低斯巴尼亚
  [34.15, 29.85, 494.4, 1, 0.45], // ex_paran 巴兰旷野
  [35.002, 31.64, 434.3, 0, 0.352], // ke_adullam 亚杜兰洞
  [35.388, 31.456, -335.1, 0, 0.354], // ke_engedi 隐基底
  [35.195, 32.276, 390.9, 0, 0.421], // ke_samaria 撒玛利亚王都
  [35.075, 32.668, 315.7, 1, 0.45], // ke_carmel 迦密山
  [52.891, 29.935, 1643.7, 0, 0.493], // ke_persepolis 波斯波利斯
  [35.2978, 32.7021, 367.7, 0, 0.393], // gp_nazareth 拿撒勒
  [35.2075, 31.7044, 739.0, 0, 0.398], // gp_bethlehem 伯利恒
  [35.3391, 32.7472, 241.8, 0, 0.382], // gp_cana 加利利迦拿
  [35.6942, 33.2484, 381.2, 0, 0.441], // gp_caesarea_philippi 该撒利亚腓立比与黑门山
  [35.51, 32.15, -222.2, 1, 0.45], // penuel_jabbok 雅博与示剑
  [35.6497, 32.8256, -188.3, 0, 0.434], // gp_gerasa 格拉森 / 加大拉东岸
  [35.2852, 32.2096, 521.2, 0, 0.485], // gp_sychar 叙加雅各井
  [35.2614, 31.7714, 629.7, 0, 0.442], // gp_bethany_olives 伯大尼与橄榄山
  [34.9894, 31.8394, 237.0, 0, 0.493], // gp_emmaus 以马忤斯
  [24.2869, 41.0131, 92.6, 0, 0.322], // ap_philippi 腓立比
  [22.8789, 37.9056, 85.6, 0, 0.452], // ap_corinth 哥林多
  [35.28, 32.22, 718.5, 0, 0.439], // ex_shechem_ebal 示剑与以巴路山
  [35.57, 33.02, 195.7, 1, 0.45], // ex_hazor 夏琐
  [35.261, 31.917, 823.9, 1, 0.45], // ex_ai 艾城
  [35.184, 32.585, 147.0, 1, 0.45], // ex_megiddo 米吉多
  [35.81, 31.8, 866.2, 1, 0.45], // ex_heshbon 希实本
  [35.652, 33.249, 199.7, 1, 0.45], // ke_dan 但城
  [34.847, 31.7, 163.3, 1, 0.45], // ke_gath 迦特
  [34.849, 31.565, 255.4, 1, 0.45], // ke_lachish 拉吉
  [35.934, 31.954, 819.8, 1, 0.45], // sam_rabbah 拉巴 · 亚扪王城
  [34.976, 31.751, 222.7, 1, 0.45], // sam_bethshemesh 伯示麦
  [35.1, 31.81, 711.5, 1, 0.45], // ex_kiriath_jearim 基列耶琳
  [35.231, 31.853, 749.3, 1, 0.45], // ex_ramah 拉玛
  [35.185, 31.835, 826.5, 1, 0.45], // ex_mizpah 米斯巴
  [35.231, 31.823, 795.8, 1, 0.45], // ke_gibeah 基比亚与挪伯
  [35.328, 32.558, 80.5, 1, 0.45], // ke_jezreel 耶斯列
  [35.214, 31.637, 765.6, 1, 0.45], // ke_tekoa 提哥亚
  [35.261, 31.814, 672.0, 1, 0.45], // ke_anathoth 亚拿突
  [35.276, 31.871, 574.0, 0, 0.441], // sam_michmash 密抹
  [35.003, 31.613, 452.0, 1, 0.45], // sam_keilah 基伊拉
  [35.369, 32.645, 143.2, 1, 0.45], // sam_endor 隐多珥
  [35.687, 32.4, 353.5, 1, 0.45], // sam_jabesh 基列雅比
  [35.3472, 32.6305, 239.5, 1, 0.45], // gp_nain 拿因城
  [35.4342, 31.8535, -189.3, 1, 0.45], // gp_jericho_nt 新约耶利哥
  [35.418, 32.495, 350.1, 1, 0.45], // ke_gilboa 基利波山
  [31.1889, 38.3056, 1155.1, 1, 0.45], // ap_antioch_pisidia 彼西底安提阿
  [32.96, 29.3, 125.5, 1, 0.45], // ex_elim 玛拉与以琳
];

/** 躺平贴地的地名图（地面小景类）；其余是直立的建筑 / 山体 / 塔 */
export const FLAT_LANDMARK_PICTURES: ReadonlySet<string> = new Set([
  'goshen_farmstead',
  'jordan_river_bank',
  'midian_camp',
  'mount_carmel_summit',
  'mount_of_beatitudes',
  'mudbrick_courtyard',
  'nt_antioch_pisidia',
  'nt_bethsaida',
  'nt_fair_havens',
  'nt_jericho',
  'nt_lystra',
  'nt_miletus',
  'nt_nain',
  'ot_ai',
  'ot_anathoth',
  'ot_aphek',
  'ot_ashdod',
  'ot_ashkelon',
  'ot_bethshemesh',
  'ot_dan',
  'ot_edrei',
  'ot_elim',
  'ot_endor',
  'ot_ezion_geber',
  'ot_gath',
  'ot_gaza',
  'ot_gerar',
  'ot_gibeah',
  'ot_gilboa',
  'ot_hazor',
  'ot_heshbon',
  'ot_jabbok_ford',
  'ot_jabesh',
  'ot_jezreel',
  'ot_joppa',
  'ot_kadesh',
  'ot_keilah',
  'ot_kiriath_jearim',
  'ot_lachish',
  'ot_mahanaim',
  'ot_megiddo',
  'ot_mizpah',
  'ot_nebo',
  'ot_paran',
  'ot_rabbah',
  'ot_ramah',
  'ot_red_sea',
  'ot_succoth',
  'ot_tekoa',
  'ot_zarephath',
  'ot_ziklag',
  'ot_ziph',
  'shiloh_tabernacle_court',
  'sinai_tabernacle',
]);
