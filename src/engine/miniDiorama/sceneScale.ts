/**
 * 统一 3D 实景比例标尺（严格以单人身高 = 2.0 沙盘单位为基准，强制拉开体量层次！）：
 * 史诗奇观(7.5–8.4x) > 圣幕院落(5.9x) > 公共会堂/柱廊/岩洞(4.6–4.9x) > 古城群(3.8x) > 民居院落(2.7x) > 渔舟/小屋(1.9–2.2x) > 帐棚/多人(1.15–1.65x) > 单人(1.0x)
 */
export const SCENE_SCALE = {
  humanSingle: 2.05,
  humanTrio: 2.45,
  humanQuartet: 2.85,
  arkProcession: 3.35,
  tribalTent: 2.2,
  houseSmall: 3.85,
  boatMigdal: 4.35,
  houseCluster: 5.35,
  cityQuarter: 7.8,
  civicHall: 9.4,
  patmosGrotto: 10.2,
  tabernacleComplex: 11.8,
  solomonTemple: 15.2,
  parthenonWonder: 16.8,
} as const;
