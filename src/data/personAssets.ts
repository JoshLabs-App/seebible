/**
 * 标准圣经人物美术资产注册表与统一解析器
 *
 * 职责：
 * 1. 聚合各历史时期人物专属立牌（T0/T1）与 11 档历史时代通用原型（T2）；
 * 2. 提供 resolvePersonSprite(personId, eraStage, options?)，统一通过 resolveAssetUrl 寻址；
 * 3. 提供轻量按需加载器 loadPersonIndex() / loadBookPersons(bookId) / loadBookChapterCast(bookId)。
 */

import type { ClothingEraStage } from '../cartridges/types';
import { fetchPackJson, resolveAssetUrl } from '../utils/assetUrl';
import { ERA_ARCHETYPE_FALLBACKS } from './person-assets/archetypes';
import { EDEN_TO_ISAAC_SPRITES } from './person-assets/edenToIsaacSprites';
import { EGYPT_AND_MOSES_SPRITES } from './person-assets/egyptAndMosesSprites';
import { EXILE_RETURN_SPRITES } from './person-assets/exileReturnSprites';
import { JACOB_AND_JOSEPH_SPRITES } from './person-assets/jacobAndJosephSprites';
import { KINGDOM_PROPHETS_SPRITES } from './person-assets/kingdomProphetsSprites';
import { NT_SPRITES } from './person-assets/ntSprites';
import { WILDERNESS_AND_JUDGES_SPRITES } from './person-assets/wildernessAndJudgesSprites';
import { EXTENDED_CAST_SPRITES } from './person-assets/extendedCastSprites';
import { EXTENDED_CAST_SPRITES_2 } from './person-assets/extendedCastSprites2';
import { EXTENDED_CAST_PACK } from './person-assets/extendedCastPack';
import { T1_COMPLETE_PACK } from './person-assets/t1CompletePack';
import type {
  ArchetypeRole,
  BookChapterCastMap,
  CanonicalPersonDetail,
  CanonicalPersonIndexEntry,
  ChapterCastEntry,
  PersonAssetSpec,
  PersonLifeStage,
  PersonVisualVariant,
} from './personRegistryTypes';

export { ERA_ARCHETYPE_FALLBACKS };

/** 人物专属美术资产清单（T0 / T1 已出图资产真源） */
export const PERSON_SPRITE_REGISTRY: readonly PersonAssetSpec[] = [
  ...EDEN_TO_ISAAC_SPRITES,
  ...JACOB_AND_JOSEPH_SPRITES,
  ...EGYPT_AND_MOSES_SPRITES,
  ...WILDERNESS_AND_JUDGES_SPRITES,
  ...KINGDOM_PROPHETS_SPRITES,
  ...EXILE_RETURN_SPRITES,
  ...NT_SPRITES,
  ...EXTENDED_CAST_SPRITES,
  ...EXTENDED_CAST_SPRITES_2,
  ...EXTENDED_CAST_PACK,
  ...T1_COMPLETE_PACK,
  {
    personId: 'zechariah',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '先知撒迦利亚',
        lifeStage: 'prime',
        scripturalAgeNote: '亚 1:1; 拉 5:1 被掳归回先知',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['亚 1:1 耶和华的话临到易多的孙子比利家的儿子先知撒迦利亚'],
        costumeNote: '经文未记衣着，取波斯归回时期先知常服',
        spriteUrl: '/sprites/persons/zechariah/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'bartholomew',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '使徒巴多罗买',
        lifeStage: 'prime',
        scripturalAgeNote: '太 10:3; 约 1:45 拿但业/巴多罗买',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['约 1:47 耶稣看见拿但业来，就指着他说：看哪，这是个真以色列人'],
        costumeNote: '经文未记衣着，取一世纪加利利门徒常服',
        spriteUrl: '/sprites/persons/bartholomew/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'james_alphaeus',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚勒腓的儿子雅各',
        lifeStage: 'prime',
        scripturalAgeNote: '太 10:3; 徒 1:13 十二使徒之一',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['太 10:3 亚勒腓的儿子雅各和达太'],
        costumeNote: '经文未记衣着，取一世纪加利利门徒常服',
        spriteUrl: '/sprites/persons/james_alphaeus/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'simon_zealot',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '奋锐党的西门',
        lifeStage: 'prime',
        scripturalAgeNote: '路 6:15; 徒 1:13 十二使徒之一',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['路 6:15 还有称为奋锐党的西门'],
        costumeNote: '经文未记衣着，取一世纪犹太门徒常服',
        spriteUrl: '/sprites/persons/simon_zealot/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'thaddaeus',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '使徒达太',
        lifeStage: 'prime',
        scripturalAgeNote: '太 10:3; 约 14:22 十二使徒之一',
        eraStage: 'stage4_galilee_first_century',
        scripturalBasis: ['约 14:22 犹大（不是加略人犹大）问耶稣说'],
        costumeNote: '经文未记衣着，取一世纪加利利门徒常服',
        spriteUrl: '/sprites/persons/thaddaeus/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'pilate',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '巡抚彼拉多',
        lifeStage: 'prime',
        scripturalAgeNote: '太 27:2; 约 18–19 犹太罗马巡抚',
        eraStage: 'stage5_greco_roman_acts',
        scripturalBasis: ['太 27:2 把他捆绑，解去交给巡抚彼拉多'],
        costumeNote: '经文记任罗马巡抚，取罗马紫边托加官服',
        spriteUrl: '/sprites/persons/pilate/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'jonah',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '先知约拿',
        lifeStage: 'prime',
        scripturalAgeNote: '拿 1–4 迦特希弗先知',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['拿 1:1 耶和华的话临到亚米太的儿子约拿'],
        costumeNote: '经文未记衣着，取铁器时代以色列先知常服',
        spriteUrl: '/sprites/persons/jonah/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'sennacherib',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚述王西拿基立',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 18–19; 赛 36–37 亚述帝国君王',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王下 18:13 亚述王西拿基立上来攻击犹大的一切坚固城'],
        costumeNote: '经文未记袍色，取新亚述帝国王袍与亚述王冠',
        spriteUrl: '/sprites/persons/sennacherib/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'asaph',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '诗班长亚萨',
        lifeStage: 'prime',
        scripturalAgeNote: '代上 16:5; 诗 50, 73–83 利未伶长',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['代上 16:5 为首的是亚萨……鼓瑟弹琴'],
        costumeNote: '经文记利未赞美诗班首领，取素白细麻袍与十弦琴',
        spriteUrl: '/sprites/persons/asaph/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'shulammite',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '书拉密女',
        lifeStage: 'youth',
        scripturalAgeNote: '歌 6:13 雅歌女主',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['歌 6:13 回来，回来，书拉密女；你回来，你回来，使我们得观看你'],
        costumeNote: '经文未记具体袍色，取铁器时代以色列少女常服',
        spriteUrl: '/sprites/persons/shulammite/prime_stand.webp',
        defaultSize: 0.87,
      },
    ],
  },
  {
    personId: 'abiathar',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '祭司亚比亚他',
        lifeStage: 'prime',
        scripturalAgeNote: '撒上 22:20; 王上 2:26 大卫时期祭司',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['撒上 22:20 亚希米勒的儿子亚比亚他逃到大卫那里'],
        costumeNote: '经文记供祭司职分，取素白细麻祭司袍与布冠',
        spriteUrl: '/sprites/persons/abiathar/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'ahaz',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '犹大王亚哈斯',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 16; 赛 7 犹大君王',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['赛 7:3 你和你的儿子施亚雅述出去迎接亚哈斯'],
        costumeNote: '经文未记袍色，取铁器时代犹大王室常服',
        spriteUrl: '/sprites/persons/ahaz/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'asa',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '犹大王亚撒',
        lifeStage: 'prime',
        scripturalAgeNote: '王上 15:9–14; 代下 14 犹大敬虔君王',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王上 15:11 亚撒效法他祖大卫行耶和华眼中看为正的事'],
        costumeNote: '经文未记袍色，取铁器时代犹大王室常服',
        spriteUrl: '/sprites/persons/asa/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'benaiah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '军长比拿雅',
        lifeStage: 'prime',
        scripturalAgeNote: '撒下 23:20–23; 王上 2:35 大卫与所罗门军长',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['撒下 23:20 耶何耶大的儿子比拿雅行过大能的事'],
        costumeNote: '经文记持枪勇将，取铁器时代以色列皮铜护甲与长枪',
        spriteUrl: '/sprites/persons/benaiah/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'caleb',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '迦勒',
        lifeStage: 'elder',
        scripturalAgeNote: '民 13:30; 书 14:10–11 专心跟从主的老将',
        eraStage: 'stage3b_exodus_bronze',
        scripturalBasis: ['书 14:11 无论是争战，是出入，我的力量那时如何，现在还是如何'],
        costumeNote: '经文未记衣着，取晚青铜至铁器初年以色列族长常服',
        spriteUrl: '/sprites/persons/caleb/elder_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'nathan',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '先知拿单',
        lifeStage: 'prime',
        scripturalAgeNote: '撒下 7; 12; 王上 1 大卫宫廷先知',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['撒下 12:7 拿单对大卫说：你就是那人'],
        costumeNote: '经文未记衣着，取铁器时代以色列先知常服',
        spriteUrl: '/sprites/persons/nathan/prime_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'bathsheba',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '拔示巴',
        lifeStage: 'prime',
        scripturalAgeNote: '撒下 11; 王上 1–2 所罗门之母',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王上 2:19 拔示巴进到所罗门王那里……王在右边设一位给太后坐'],
        costumeNote: '经文未记袍色，取铁器时代以色列王室女眷常服',
        spriteUrl: '/sprites/persons/bathsheba/prime_stand.webp',
        defaultSize: 0.88,
      },
    ],
  },
  {
    personId: 'eli',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '祭司以利',
        lifeStage: 'elder',
        scripturalAgeNote: '撒上 1–4 示罗年老祭司',
        eraStage: 'stage3b_exodus_bronze',
        scripturalBasis: ['撒上 4:18 以利年纪老迈，身体沉重'],
        costumeNote: '经文记任示罗祭司，取素白细麻祭司袍与布冠',
        spriteUrl: '/sprites/persons/eli/elder_stand.webp',
        defaultSize: 0.95,
      },
    ],
  },
  {
    personId: 'haman',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚甲族哈曼',
        lifeStage: 'prime',
        scripturalAgeNote: '斯 3–7 波斯宫廷大臣',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['斯 3:1 亚哈随鲁王抬举亚甲族哈米大他的儿子哈曼'],
        costumeNote: '经文未记具体袍色，取阿契美尼德波斯重臣朝服',
        spriteUrl: '/sprites/persons/haman/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'cyrus',
    tier: 'T0',
    variants: [
      {
        variantId: 'default',
        label: '波斯王古列',
        lifeStage: 'prime',
        scripturalAgeNote: '拉 1:1; 赛 45:1 下诏放回被掳之民',
        eraStage: 'stage3e_persian_return',
        scripturalBasis: ['拉 1:1 耶和华激动波斯王古列的心，使他下诏通告全国'],
        costumeNote: '经文未记具体袍色，取阿契美尼德波斯帝王宽袖朝服与冠冕',
        spriteUrl: '/sprites/persons/cyrus/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'hananiah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '哈拿尼雅（沙得拉）',
        lifeStage: 'prime',
        scripturalAgeNote: '但 1:6-7; 3:12-30 巴比伦宫廷犹大青年',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['但 1:6 他们中间有犹大族的人：但以理、哈拿尼雅、米沙利、亚撒利雅'],
        costumeNote: '经文未记具体袍色，取新巴比伦宫廷犹大书记官与贵族长袍',
        spriteUrl: '/sprites/persons/hananiah/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'mishael',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '米沙利（米煞）',
        lifeStage: 'prime',
        scripturalAgeNote: '但 1:6-7; 3:12-30 巴比伦省总理同伴',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['但 2:49 王照但以理所求的，派沙得拉、米煞、亚伯尼歌管理巴比伦省的事务'],
        costumeNote: '经文未记具体袍色，取新巴比伦时期犹大青年文官深色滚边长袍',
        spriteUrl: '/sprites/persons/mishael/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'azariah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚撒利雅（亚伯尼歌）',
        lifeStage: 'prime',
        scripturalAgeNote: '但 1:6-7; 3:12-30 犹大青年被掳臣宰',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['但 3:16 沙得拉、米煞、亚伯尼歌对王说'],
        costumeNote: '经文未记具体袍色，取新巴比伦省官吏细羊毛织锦长袍',
        spriteUrl: '/sprites/persons/azariah/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'baruch',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '巴录',
        lifeStage: 'prime',
        scripturalAgeNote: '耶 36:4-32; 45:1 耶利米的忠心文士',
        eraStage: 'stage3d_exile_babylon',
        scripturalBasis: ['耶 36:4 耶利米召了尼利亚的儿子巴录来；巴录就从耶利米口中，将耶和华对他所说的一切话写在书卷上'],
        costumeNote: '经文记其持书卷与墨盒，取犹大王国末期文士素麻长袍与皮卷轴',
        spriteUrl: '/sprites/persons/baruch/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'naaman',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '乃缦',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 5:1-19 亚兰王的大能元帅',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王下 5:1 亚兰王的元帅乃缦在他主人面前为尊为大'],
        costumeNote: '铁器时代亚兰将领短袖青铜鳞片皮甲与披肩长袍，非古罗马样式',
        spriteUrl: '/sprites/persons/naaman/prime_stand.webp',
        defaultSize: 0.98,
      },
    ],
  },
  {
    personId: 'gehazi',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '基哈西',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 4:12-37; 5:20-27 先知以利沙的仆人',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王下 4:12 以利沙对仆人基哈西说'],
        costumeNote: '铁器时代北国以色列先知门徒粗麻短袍、布束腰与手杖',
        spriteUrl: '/sprites/persons/gehazi/prime_stand.webp',
        defaultSize: 0.92,
      },
    ],
  },
  {
    personId: 'jezebel',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '耶洗别',
        lifeStage: 'prime',
        scripturalAgeNote: '王上 16:31; 21:5-25; 王下 9:30-37 西顿王女、亚哈王后',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王上 16:31 娶了西顿王谒巴力的女儿耶洗别为妻'],
        costumeNote: '腓尼基推罗紫染多层王后长袍与黎凡特金饰头冠',
        spriteUrl: '/sprites/persons/jezebel/prime_stand.webp',
        defaultSize: 0.94,
      },
    ],
  },
  {
    personId: 'adonijah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚多尼雅',
        lifeStage: 'prime',
        scripturalAgeNote: '王上 1:5-53; 2:13-25 大卫第四子',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王上 1:5 那时，哈及的儿子亚多尼雅自尊，说：我必作王'],
        costumeNote: '铁器时代以色列王室公子绛红刺绣外袍与腰佩短剑',
        spriteUrl: '/sprites/persons/adonijah/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'joram_israel',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '以色列王约兰',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 3:1-27; 9:14-24 亚哈之子、北国以色列王',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王下 3:1 犹大王约沙法十八年，亚哈的儿子约兰在撒玛利亚登基作了以色列王'],
        costumeNote: '铁器时代北国以色列君王紫褐织锦战袍与金额带',
        spriteUrl: '/sprites/persons/joram_israel/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
  {
    personId: 'amaziah',
    tier: 'T1',
    variants: [
      {
        variantId: 'default',
        label: '亚玛谢',
        lifeStage: 'prime',
        scripturalAgeNote: '王下 14:1-20; 代下 25:1-28 犹大王',
        eraStage: 'stage3c_iron_kingdom',
        scripturalBasis: ['王下 14:1 以色列王约哈斯的儿子约阿施第二年，犹大王约阿施的儿子亚玛谢登基'],
        costumeNote: '铁器时代南国犹大君王深青金边朝服与束发王冠',
        spriteUrl: '/sprites/persons/amaziah/prime_stand.webp',
        defaultSize: 0.96,
      },
    ],
  },
];

const PERSON_ASSET_MAP = new Map<string, PersonAssetSpec>(
  PERSON_SPRITE_REGISTRY.map((spec) => [spec.personId, spec]),
);

export interface ResolvedPersonSprite {
  spriteUrl: string;
  defaultSize: number;
  isCustomAsset: boolean;
  resolvedVariantId: string;
  /** 若目标时代/年龄暂缺专属资产，标明发生回退的警示原因 */
  fallbackWarning?: string;
}

const LIFE_STAGE_HEIGHT_FACTOR: Record<PersonLifeStage, number> = {
  infant: 0.42,
  child: 0.66,
  youth: 0.86,
  prime: 1.0,
  elder: 0.96,
};

/**
 * 统一解析某位人物在指定时代与年龄段下的合法贴图路径。
 * 严禁跨时代或跨年龄静默降级（如请求 12 岁耶稣绝不返回 30 岁耶稣立牌）。
 */
export function resolvePersonSprite(
  personId: string,
  eraStage: ClothingEraStage,
  options?: {
    lifeStage?: PersonLifeStage;
    variantId?: string;
    pose?: string;
    fallbackRole?: ArchetypeRole;
  },
): ResolvedPersonSprite {
  const spec = PERSON_ASSET_MAP.get(personId);
  if (spec && spec.variants.length > 0) {
    const matched = options?.variantId
      ? spec.variants.find((v) => v.variantId === options.variantId && v.eraStage === eraStage)
      : options?.lifeStage
        ? spec.variants.find((v) => v.eraStage === eraStage && v.lifeStage === options.lifeStage)
        : spec.variants.find((v) => v.eraStage === eraStage);

    if (matched) {
      const poseUrl = options?.pose && matched.poses ? matched.poses[options.pose] : undefined;
      return {
        spriteUrl: resolveAssetUrl(poseUrl || matched.spriteUrl),
        defaultSize: matched.defaultSize,
        isCustomAsset: true,
        resolvedVariantId: matched.variantId,
      };
    }
  }

  const eraPool = ERA_ARCHETYPE_FALLBACKS[eraStage] || {};
  const role: ArchetypeRole =
    options?.fallbackRole || (options?.lifeStage === 'child' && eraPool.child ? 'child' : 'clansman');
  const fallback =
    eraPool[role] ||
    eraPool.clansman ||
    eraPool.patriarch ||
    eraPool.townswoman || { spriteUrl: '/sprites/clansman.webp', defaultSize: 0.88 };
  const poseUrl = options?.pose && fallback.poses ? fallback.poses[options.pose] : undefined;
  const ageFactor =
    options?.lifeStage && !(role === 'child' && eraPool.child)
      ? LIFE_STAGE_HEIGHT_FACTOR[options.lifeStage]
      : 1.0;

  return {
    spriteUrl: resolveAssetUrl(poseUrl || fallback.spriteUrl),
    defaultSize: Number((fallback.defaultSize * ageFactor).toFixed(2)),
    isCustomAsset: false,
    resolvedVariantId: `archetype:${eraStage}:${role}`,
    fallbackWarning: `Missing exact sprite for ${personId} (${eraStage}/${options?.lifeStage || 'any'}), using ${eraStage}:${role}`,
  };
}

/** 获取人物已注册的专属多时期立牌变体列表 */
export function getPersonVariants(personId: string): readonly PersonVisualVariant[] {
  return PERSON_ASSET_MAP.get(personId)?.variants ?? [];
}

// ---------------------------------------------------------------------------
// 轻量按需数据加载器（从 public/data/persons/ 懒加载并内存缓存）
// ---------------------------------------------------------------------------

export function loadPersonIndex(): Promise<CanonicalPersonIndexEntry[]> {
  return fetchPackJson<CanonicalPersonIndexEntry[]>('/data/persons/persons-index.json');
}

export function loadBookPersons(bookId: string): Promise<CanonicalPersonDetail[]> {
  return fetchPackJson<CanonicalPersonDetail[]>(
    `/data/persons/by-book/${encodeURIComponent(bookId)}.json`,
  );
}

/** 按书卷懒加载该卷每一章的圣经人物出场倒排表 */
export function loadBookChapterCast(bookId: string): Promise<BookChapterCastMap> {
  return fetchPackJson<BookChapterCastMap>(
    `/data/persons/by-chapter/${encodeURIComponent(bookId)}.json`,
  );
}

/** 列出指定书卷+章节中圣经记载的所有出场人物 */
export async function getChapterCast(
  bookId: string,
  chapter: number,
): Promise<ChapterCastEntry[]> {
  const map = await loadBookChapterCast(bookId);
  return map[String(chapter)] || [];
}
