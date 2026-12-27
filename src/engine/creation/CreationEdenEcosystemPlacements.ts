/** 伊甸园林植物、飞禽、百兽与始祖立牌分布清单（自 CreationEdenSanctuaryBuilder 原样拆出）。 */
import type { EdenSpritePlacement } from './CreationEdenSanctuaryBuilder';

/**
 * 构建丰饶伊甸园林植物、水畔飞禽、和睦百兽与未堕落始祖完整分布清单
 * （所有立牌纹理均为正方形 1:1，使用等宽高 size 彻底杜绝人物/树木拉伸变形；
 *   中央留出视线通廊，确保亚当夏娃在繁花清泉中央清晰醒目、绝不被树干遮挡）
 */
export function buildEdenEcosystemPlacements(): EdenSpritePlacement[] {
  const items: EdenSpritePlacement[] = [];

  // ── A. 半环形剧场式立体伊甸百果园林（西南向主镜头视野扇区 100% 敞开无高树！让始祖立于开阔花茵清泉前清晰醒目） ──
  const floraSpecs: Array<[string, number, number, number]> = [
    // 1) 溪岸与泉边低矮芦苇及果藤（高仅 2.1~3.4，绝不遮挡人物与动物）
    ['/sprites/flora/reed_clump.webp', 2.2, 5.2, 1.6],
    ['/sprites/flora/reed_clump.webp', 2.1, 6.4, -2.2],
    ['/sprites/flora/reed_clump.webp', 2.3, -4.6, 3.8],
    ['/sprites/flora/reed_clump.webp', 2.2, -9.2, 5.0],
    ['/sprites/flora/reed_clump.webp', 2.3, 10.8, 2.4],
    ['/sprites/flora/reed_clump.webp', 2.2, 3.6, -5.2],
    ['/sprites/flora/reed_clump.webp', 2.3, 0.8, 7.8],
    ['/sprites/flora/reed_clump.webp', 2.2, 1.4, 12.6],
    ['/sprites/flora/grapevine.webp', 3.4, -5.8, -2.6],
    ['/sprites/flora/grapevine.webp', 3.5, 4.8, 4.8],
    ['/sprites/flora/grapevine.webp', 3.4, 7.2, -3.4],
    ['/sprites/flora/grapevine.webp', 3.5, -7.8, -0.8],
    ['/sprites/flora/grapevine.webp', 3.4, 1.8, 9.2],

    // 2) 泉池后岸与左右两翼盛放的百果内环（粉白盛放杏花、红果石榴、无花果、橄榄、乳香，半月形环抱始祖与清泉后方）
    ['/sprites/flora/almond.webp', 8.4, 7.4, -4.8],
    ['/sprites/flora/pomegranate.webp', 8.5, 8.6, -0.6],
    ['/sprites/flora/fig_tree.webp', 8.6, 7.8, 3.8],
    ['/sprites/flora/almond.webp', 8.2, 2.4, -7.2],
    ['/sprites/flora/pomegranate.webp', 8.2, -2.6, -6.8],
    ['/sprites/flora/olive_tree.webp', 8.4, -6.8, -5.4],
    ['/sprites/flora/fig_tree.webp', 8.4, 5.8, 7.8],
    ['/sprites/flora/almond.webp', 8.2, 2.2, 10.8],
    ['/sprites/flora/frankincense.webp', 7.4, 10.2, -4.2],
    ['/sprites/flora/frankincense.webp', 7.2, -9.6, -3.8],
    ['/sprites/flora/pomegranate.webp', 8.4, 9.8, 6.2],

    // 3) 溪谷绿洲椰枣棕林（全部退在泉池后岸与两翼外缘，绝不落入西南镜头前景！）
    ['/sprites/flora/date_palm.webp', 11.2, 9.6, -2.4],
    ['/sprites/flora/date_palm.webp', 11.4, 4.8, -9.2],
    ['/sprites/flora/date_palm.webp', 10.8, -4.8, -9.2],
    ['/sprites/flora/date_palm.webp', 11.0, 11.4, 2.6],
    ['/sprites/flora/date_palm.webp', 10.8, 8.2, 10.6],
    ['/sprites/flora/date_palm.webp', 10.6, -10.8, -6.8],

    // 4) 中外环丰茂果林与灌木群落
    ['/sprites/flora/almond.webp', 8.6, 12.6, -6.8],
    ['/sprites/flora/pomegranate.webp', 8.6, 13.4, -0.8],
    ['/sprites/flora/fig_tree.webp', 9.0, 12.8, 7.2],
    ['/sprites/flora/olive_tree.webp', 8.6, 0.2, -11.4],
    ['/sprites/flora/almond.webp', 8.4, -11.4, -4.6],
    ['/sprites/flora/pomegranate.webp', 8.4, -12.8, -1.2],
    ['/sprites/flora/olive_tree.webp', 8.6, 4.2, 13.4],
    ['/sprites/flora/frankincense.webp', 7.6, 8.2, -11.8],
    ['/sprites/flora/acacia_shrub.webp', 3.8, -10.6, 2.6],
    ['/sprites/flora/acacia_shrub.webp', 3.9, 14.2, 4.2],
    ['/sprites/flora/acacia_shrub.webp', 3.8, -2.2, 12.8],
    ['/sprites/flora/acacia_shrub.webp', 3.9, 11.4, -10.2],

    // 5) 远景高大黎巴嫩香柏与古橡树冠背景墙
    ['/sprites/flora/cedar_lebanon.webp', 13.6, 6.8, -15.2],
    ['/sprites/flora/cedar_lebanon.webp', 14.0, -1.2, -15.8],
    ['/sprites/flora/cedar_lebanon.webp', 13.4, -8.8, -14.2],
    ['/sprites/flora/cedar_lebanon.webp', 13.8, 15.2, -9.2],
    ['/sprites/flora/cedar_lebanon.webp', 13.4, 16.4, -1.8],
    ['/sprites/sacred_oak.webp', 12.2, 15.8, 6.8],
    ['/sprites/sacred_oak.webp', 12.0, 10.4, 14.8],
    ['/sprites/sacred_oak.webp', 11.8, 1.2, 16.2],
    ['/sprites/sacred_oak.webp', 12.0, -14.2, -8.4],
  ];

  for (const [url, size, x, z] of floraSpecs) {
    items.push({ url, size, x, z, category: 'tree', roamRadius: 0, roamSpeed: 0 });
  }

  // ── B. 第五日起显现的园中飞禽与水鸟（白鸽、涉水白鹳、花间鹌鹑、林冠雄鹰，环绕清泉与果枝） ──
  const gardenBirdSpecs: Array<[string, number, number, number, number, number, number]> = [
    ['/sprites/fauna/dove.webp', 1.65, -2.8, 1.4, 0.32, 0.45, 0.14],
    ['/sprites/fauna/dove.webp', 1.55, 0.6, 2.2, 0.38, 0.52, 0.16],
    ['/sprites/fauna/dove.webp', 1.6, -0.4, -2.6, 0.36, 0.48, 0.15],
    ['/sprites/fauna/dove.webp', 1.5, 3.6, -1.8, 0.42, 0.5, 0.18],
    ['/sprites/fauna/dove.webp', 1.55, -5.6, 1.2, 0.38, 0.46, 0.14],
    ['/sprites/fauna/stork.webp', 2.45, -3.4, 3.6, 0.22, 0.22, 0.0],
    ['/sprites/fauna/stork.webp', 2.35, 0.2, 4.2, 0.24, 0.2, 0.0],
    ['/sprites/fauna/stork.webp', 2.35, -7.4, 4.4, 0.25, 0.24, 0.0],
    ['/sprites/fauna/quail.webp', 1.4, -4.4, 0.4, 0.28, 0.36, 0.0],
    ['/sprites/fauna/quail.webp', 1.35, 2.6, 4.8, 0.28, 0.34, 0.0],
    ['/sprites/fauna/eagle.webp', 2.5, 3.2, -9.4, 1.6, 0.38, 0.35],
    ['/sprites/fauna/eagle.webp', 2.4, 9.2, -6.4, 1.8, 0.34, 0.32],
  ];

  for (const [url, size, x, z, roamRadius, roamSpeed, bobAmp] of gardenBirdSpecs) {
    items.push({
      url,
      size,
      x,
      z,
      category: 'bird_perched',
      roamRadius,
      roamSpeed,
      bobAmp,
    });
  }

  // ── C. 第六日上显现的园中百兽与温顺牲畜（分布在开阔花茵与溪岸，无遮挡清晰可见，狮羊小鹿和睦共处） ──
  const beastSpecs: Array<[string, number, number, number, number, number]> = [
    // 前景与侧翼开阔草茵：小鹿瞪羚溪边饮水、洁白羊羔与温顺雄狮并卧食草
    ['/sprites/fauna/gazelle.webp', 3.05, 2.4, 2.6, 0.48, 0.22],
    ['/sprites/fauna/gazelle.webp', 2.85, 3.8, 3.6, 0.45, 0.2],
    ['/sprites/fauna/gazelle.webp', 2.9, -5.8, 2.8, 0.5, 0.22],
    ['/sprites/fauna/lamb.webp', 2.05, -3.2, -0.8, 0.38, 0.2],
    ['/sprites/fauna/lamb.webp', 1.95, -4.2, -0.2, 0.36, 0.19],
    ['/sprites/fauna/lion.webp', 3.55, -4.8, -1.5, 0.42, 0.15],
    ['/sprites/fauna/ibex.webp', 2.9, 3.2, -2.4, 0.48, 0.2],
    ['/sprites/fauna/ibex.webp', 2.75, -1.8, -3.8, 0.46, 0.19],

    // 园中丰富野地走兽（金钱豹、林间棕熊、花草赤狐、灰狼、草甸鸵鸟）
    ['/sprites/fauna/leopard.webp', 3.0, 5.4, -0.4, 0.5, 0.17],
    ['/sprites/fauna/bear.webp', 3.45, -7.4, -2.8, 0.48, 0.14],
    ['/sprites/fauna/fox.webp', 2.15, -1.2, 5.2, 0.48, 0.24],
    ['/sprites/fauna/fox.webp', 2.05, 4.6, 1.2, 0.46, 0.23],
    ['/sprites/fauna/wolf.webp', 2.65, -7.8, 1.4, 0.48, 0.18],
    ['/sprites/fauna/lamb.webp', 1.95, -6.8, 1.9, 0.38, 0.2],
    ['/sprites/fauna/ostrich.webp', 3.5, 6.8, 6.2, 0.65, 0.2],
    ['/sprites/fauna/ostrich.webp', 3.35, 8.4, 5.0, 0.62, 0.19],

    // 温顺六畜群落（牛、绵羊、山羊、野驴、绿洲骆驼）
    ['/sprites/cattle_graze1.webp', 3.55, -5.2, 6.4, 0.52, 0.15],
    ['/sprites/cattle.webp', 3.65, -7.2, 7.4, 0.5, 0.14],
    ['/sprites/sheep.webp', 2.4, 1.8, 6.6, 0.52, 0.19],
    ['/sprites/sheep.webp', 2.3, 3.2, 7.4, 0.48, 0.18],
    ['/sprites/sheep.webp', 2.25, 0.6, 7.8, 0.46, 0.2],
    ['/sprites/goat.webp', 2.5, -5.4, -6.4, 0.52, 0.19],
    ['/sprites/goat.webp', 2.4, -7.2, -5.6, 0.5, 0.18],
    ['/sprites/donkey_graze.webp', 3.15, 7.4, -5.8, 0.55, 0.17],
    ['/sprites/donkey.webp', 3.2, 9.2, -4.8, 0.52, 0.16],
    ['/sprites/camel.webp', 4.35, 10.6, 0.8, 0.6, 0.14],
    ['/sprites/camel_walk1.webp', 4.2, -10.8, 0.6, 0.6, 0.15],
  ];

  for (const [url, size, x, z, roamRadius, roamSpeed] of beastSpecs) {
    items.push({ url, size, x, z, category: 'beast', roamRadius, roamSpeed });
  }

  // ── D. 第六日下显现的未堕落始祖亚当与夏娃（并肩立于敞亮园心碧玉清泉前岸花茵正中，零前景树木遮挡，清晰醒目！） ──
  items.push(
    {
      url: '/sprites/persons/adam/prime_unfallen_stand.webp',
      size: 10.2,
      x: -1.4,
      z: -0.9,
      category: 'human',
      roamRadius: 0,
      roamSpeed: 0,
    },
    {
      url: '/sprites/persons/eve/prime_unfallen_stand.webp',
      size: 9.8,
      x: -0.2,
      z: 1.4,
      category: 'human',
      roamRadius: 0,
      roamSpeed: 0,
    },
  );

  return items;
}
