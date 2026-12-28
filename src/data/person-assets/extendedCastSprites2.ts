import type { PersonAssetSpec } from '../personRegistryTypes';

/** 高频补充人物（Batch C12 起） */
export const EXTENDED_CAST_SPRITES_2: readonly PersonAssetSpec[] = [
  {
    personId: 'philip_apostle',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '使徒腓力',
        lifeStage: 'prime',
        scripturalAgeNote: '约 1:43-48; 6:5-7; 14:8 伯赛大加利利使徒',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['约 1:43 耶稣想要往加利利去，遇见腓力，就对他说：来跟从我吧'],
        costumeNote: '第一世纪加利利门徒土赭色亚麻短袍、石板灰羊毛外披与手杖',
        spriteUrl: '/sprites/persons/philip_apostle/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'aristarchus',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚里达古',
        lifeStage: 'prime',
        scripturalAgeNote: '徒 19:29; 20:4; 27:2 帖撒罗尼迦的马其顿同行弟兄',
        eraStage: 'stage5_greco_roman_acts',
        scripturalBasis: ['徒 27:2 又有马其顿的帖撒罗尼迦人亚里达古和我们同去'],
        costumeNote: '第一世纪希腊马其顿素麻短袍、深褐希玛提翁旅行披风与皮书袋',
        spriteUrl: '/sprites/persons/aristarchus/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'claudius_lysias',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '千夫长革老丢·吕西亚',
        lifeStage: 'prime',
        scripturalAgeNote: '徒 21:31–23:30 耶路撒冷安东尼亚营千夫长',
        eraStage: 'stage5_greco_roman_acts',
        scripturalBasis: ['徒 23:26 革老丢·吕西亚请巡抚腓力斯大人安'],
        costumeNote: '第一世纪罗马千夫长肌肉胸甲（lorica musculata）、绯红短袍、统帅披风与军靴',
        spriteUrl: '/sprites/persons/claudius_lysias/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'jeshua',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '大祭司耶书亚',
        lifeStage: 'elder',
        scripturalAgeNote: '拉 3:2; 亚 3:1 归回时期与所罗巴伯同工的大祭司约书亚/耶书亚',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['亚 3:5 我要将洁净的冠冕戴在他头上。他们就把洁净的冠冕戴在他头上，给他穿上华美的衣服'],
        costumeNote: '波斯归回期洁净白麻祭司袍、天蓝以弗得、宝石胸牌与洁净白冠',
        spriteUrl: '/sprites/persons/jeshua/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'phinehas',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '祭司非尼哈',
        lifeStage: 'prime',
        scripturalAgeNote: '民 25:7-13; 书 22:13 以利亚撒的儿子、大发热心的祭司',
        eraStage: 'stage3b_exodus_bronze',
        scripturalBasis: ['民 25:7 祭司亚伦的孙子，以利亚撒的儿子非尼哈看见了，就从会中起来，手里拿着枪'],
        costumeNote: '旷野与进迦南时期祭司白麻袍、蓝红织带、无袖麻布以弗得与铜头长枪',
        spriteUrl: '/sprites/persons/phinehas/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'herod_antipas',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '希律·安提帕',
        lifeStage: 'prime',
        scripturalAgeNote: '路 3:1; 23:7-12 加利利分封的王希律',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['路 23:11 希律和他的兵丁就藐视耶稣，戏弄他，给他穿上华丽衣服'],
        costumeNote: '第一世纪希腊化犹大分封王紫红金边朝服、金额王带与象牙金杖',
        spriteUrl: '/sprites/persons/herod_antipas/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'balak',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '摩押王巴勒',
        lifeStage: 'prime',
        scripturalAgeNote: '民 22–24 西拨的儿子、摩押王',
        eraStage: 'stage3b_exodus_bronze',
        scripturalBasis: ['民 22:4 这时西拨的儿子巴勒作摩押王'],
        costumeNote: '晚青铜时代摩押君王古铜赭靛蓝条纹王袍、高筒金带王冠与王杖',
        spriteUrl: '/sprites/persons/balak/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'balaam',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '巴兰',
        lifeStage: 'prime',
        scripturalAgeNote: '民 22–24 毗夺城比珥的儿子',
        eraStage: 'stage3b_exodus_bronze',
        scripturalBasis: ['民 22:5 他差遣使者往大河边的毗夺去，到比珥的儿子巴兰本乡那里召他来'],
        costumeNote: '两河/亚兰术士先知暗梅紫与赭石纹饰长袍、布头带与木杖',
        spriteUrl: '/sprites/persons/balaam/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'aquila',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚居拉',
        lifeStage: 'prime',
        scripturalAgeNote: '徒 18:2; 罗 16:3 与保罗同业制造帐棚的犹太同工',
        eraStage: 'stage5_greco_roman_acts',
        scripturalBasis: ['徒 18:3 他们本是制造帐棚为业。保罗因与他们同业，就和他们同住作工'],
        costumeNote: '第一世纪罗马—哥林多工匠粗赭麻布短袍、皮围裙与折叠山羊毛帐篷布',
        spriteUrl: '/sprites/persons/aquila/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'priscilla',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '百基拉',
        lifeStage: 'prime',
        scripturalAgeNote: '徒 18:2, 26; 罗 16:3 与亚居拉同心教导亚波罗的基督徒女教师',
        eraStage: 'stage5_greco_roman_acts',
        scripturalBasis: ['徒 18:26 百基拉、亚居拉听见，就接他来，将神的道给他讲解更加详细'],
        costumeNote: '第一世纪犹太—罗马妇人橄榄赭长裙、靛蓝披巾与羊皮书卷，无光环',
        spriteUrl: '/sprites/persons/priscilla/prime_stand.webp',
        defaultSize: 0.92,
      },
    ],
  },
];
