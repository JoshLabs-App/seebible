/**
 * 地图地名 / 城标对应的博物馆展馆（D-389）：点这些地名就地弹展馆详情（简介 + 全馆照片瀑布流 + 各展品），
 * 不飞镜头、不跳博物馆页。只列有展馆的城（专题馆「文物印证圣经」展品出自各地，没有单一地名，不列）；没有展馆的地名保持原来的地标卡。
 * 新展馆上线时在这里加一行，`check:archaeology` 会核对展馆 id 存在于微包索引、地标 id 存在于地标表。
 */
export const MUSEUM_HALL_BY_LANDMARK: Readonly<Record<string, string>> = {
  ke_jerusalem_temple: 'jerusalem',
  gp_jerusalem: 'jerusalem',
  ap_jerusalem: 'jerusalem',
  gen_ur: 'ur_shinar',
  gen_babel: 'ur_shinar',
  gen_goshen: 'egypt_goshen',
  gen_memphis_on: 'egypt_goshen',
  ex_rameses: 'egypt_goshen',
  ex_sinai: 'sinai_tabernacle',
  ex_jericho: 'jericho_shiloh',
  gp_jericho_nt: 'jericho_shiloh',
  ex_shiloh: 'jericho_shiloh',
  ke_babylon: 'babylon',
  gen_nineveh: 'nineveh_susa',
  ke_nineveh: 'nineveh_susa',
  ke_susa: 'nineveh_susa',
  gp_bethlehem: 'bethlehem_nazareth',
  gp_nazareth: 'bethlehem_nazareth',
  gp_capernaum: 'capernaum',
  ap_athens: 'athens_ephesus',
  ap_ephesus: 'athens_ephesus',
  ap_rome: 'rome_patmos',
  ap_patmos: 'rome_patmos',
};

export function museumHallForLandmark(landmarkId: string | null | undefined): string | null {
  return (landmarkId && MUSEUM_HALL_BY_LANDMARK[landmarkId]) || null;
}
