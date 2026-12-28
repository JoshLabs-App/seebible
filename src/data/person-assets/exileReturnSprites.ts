/** 被掳巴比伦与波斯归回时期人物专属立牌 */
import type { PersonAssetSpec } from '../personRegistryTypes';

export const EXILE_RETURN_SPRITES: readonly PersonAssetSpec[] = [
  {
    personId: 'jeremiah',
    tier: 'T0',
    variants: [
      {
        variantId: 'anathoth',
        label: '亚拿突先知耶利米',
        lifeStage: 'prime',
        scripturalAgeNote: '耶 36:4-6 书写书卷时期',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['耶 36:4-6 耶利米召了尼利亚的儿子巴录来，写书卷'],
        spriteUrl: '/sprites/persons/jeremiah/prime_anathoth_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'ezekiel',
    tier: 'T0',
    variants: [
      {
        variantId: 'chebar',
        label: '迦巴鲁河边以西结',
        lifeStage: 'prime',
        scripturalAgeNote: '结 1:1-3 被掳巴比伦第五年',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['结 1:1-3 在迦巴鲁河边被掳的人中，祭司布西的儿子以西结'],
        spriteUrl: '/sprites/persons/ezekiel/prime_chebar_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'daniel',
    tier: 'T0',
    variants: [
      {
        variantId: 'babylon_court',
        label: '巴比伦少年但以理',
        lifeStage: 'youth',
        scripturalAgeNote: '但 1:4, 6 年少被掳时期',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['但 1:4, 6 年少没有残疾、俊美、通达各样学问的少年人'],
        spriteUrl: '/sprites/persons/daniel/youth_babylon_court_stand.webp',
        defaultSize: 0.86,
      },
      {
        variantId: 'persian_court',
        label: '波斯朝廷老年但以理',
        lifeStage: 'elder',
        scripturalAgeNote: '但 6:28; 10:1 波斯古列年间年老',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['但 6:28; 10:1 波斯王古列年间年老的但以理'],
        spriteUrl: '/sprites/persons/daniel/elder_persian_court_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'zerubbabel',
    tier: 'T0',
    variants: [
      {
        variantId: 'return',
        label: '归回建殿省长所罗巴伯',
        lifeStage: 'prime',
        scripturalAgeNote: '拉 3:2; 该 1:12 被掳归回重建圣殿',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['拉 3:2; 该 1:12 撒拉铁的儿子所罗巴伯领犹大余民重建圣殿'],
        spriteUrl: '/sprites/persons/zerubbabel/prime_return_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'esther',
    tier: 'T0',
    variants: [
      {
        variantId: 'persian_queen',
        label: '波斯王后以斯帖',
        lifeStage: 'youth',
        scripturalAgeNote: '斯 2:17; 5:1 波斯王宫时期',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['斯 2:17; 5:1 以斯帖穿上朝服，进王宫的内院'],
        spriteUrl: '/sprites/persons/esther/youth_persian_queen_stand.webp',
        defaultSize: 0.82,
      },
    ],
  },
  {
    personId: 'nehemiah',
    tier: 'T0',
    variants: [
      {
        variantId: 'jerusalem_wall',
        label: '重修城墙省长尼希米',
        lifeStage: 'prime',
        scripturalAgeNote: '尼 2:17; 5:14 犹大省长',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['尼 2:17 我们来重建耶路撒冷的城墙', '尼 5:14 作犹大省长'],
        spriteUrl: '/sprites/persons/nehemiah/prime_jerusalem_wall_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'nebuchadnezzar',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '巴比伦王尼布甲尼撒',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 24; 但 1–4 新巴比伦帝国君王',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['但 1:1 巴比伦王尼布甲尼撒来到耶路撒冷', '但 4:30 这大巴比伦不是我用大能大力建为京都'],
        costumeNote: '经文未记具体袍色，取新巴比伦王室流苏缠裹袍与冠冕',
        spriteUrl: '/sprites/persons/nebuchadnezzar/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'ezra',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '文士以斯拉',
        lifeStage: 'elder',
        scripturalAgeNote: '拉 7:6; 尼 8:2 敏捷的文士与祭司',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['拉 7:6 这以斯拉从巴比伦上来，他是敏捷的文士', '尼 8:2 祭司以斯拉将律法书带到听了能明白的男女会众面前'],
        costumeNote: '经文记携律法书宣读，取波斯归回时期文士祭司常服',
        spriteUrl: '/sprites/persons/ezra/elder_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'mordecai',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '末底改',
        lifeStage: 'elder',
        scripturalAgeNote: '斯 2:5; 8:15 书珊城朝臣',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['斯 8:15 末底改穿着蓝色白色的朝服，头戴大金冠冕，又穿紫色细麻布的外袍，从王面前出来'],
        spriteUrl: '/sprites/persons/mordecai/elder_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'ahasuerus',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '波斯王亚哈随鲁',
        lifeStage: 'prime',
        scripturalAgeNote: '斯 1:1–2 书珊城波斯君王',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['斯 1:1–2 亚哈随鲁作王，从印度直到古实……在书珊城的宫登基'],
        costumeNote: '经文未记具体袍色，取阿契美尼德波斯帝王宽袖朝服',
        spriteUrl: '/sprites/persons/ahasuerus/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'zedekiah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '犹大王西底家',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 24:18; 耶 37 犹大末代君王',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['王下 24:18 西底家登基的时候年二十一岁，在耶路撒冷作王十一年'],
        costumeNote: '经文未记袍色，取铁器末期犹大王室常服',
        spriteUrl: '/sprites/persons/zedekiah/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
];
