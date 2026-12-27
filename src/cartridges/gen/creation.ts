/**
 * 《创世记》第 1 章 · 创世之前至六日受造 3D 实景卡带
 *
 * 严格执行圣经受造时序铁律（零超前、零穿帮）：
 * - 第 0 日（创 1:1–2）：太初渊面黑暗，无天空、无旱地、无草木、无日月星辰；
 * - 第 1 日（创 1:3–5）：神说「要有光」，纯粹太初圣光破开深渊，依然无云层、无旱地、无太阳星辰；
 * - 第 2 日（创 1:6–8）：空气穹苍展开，上下水分开，仍无旱地草木与星辰；
 * - 第 3 日（创 1:9–13）：旱地露出，青草与结果子的树木生出，仍无日月星辰与人工农田；
 * - 第 4 日（创 1:14–19）：穹苍大光（日、月）与众星首次显现，分管昼夜节令；
 * - 第 5–6 日（创 1:20–2:3）：生命丰盛，天地万物造齐，神看着一切所造的都甚好，第七日定为圣日。
 */

import type { ChapterCartridge } from '../types';

export const CREATION_CARTRIDGE: ChapterCartridge = {
  sceneId: 'creation',
  bookId: 'GEN',
  bookName: '创世记',
  chapter: 1,
  title: '创世之前 · 太初有光与六日受造',
  subtitle: '渊面黑暗 · 要有光 · 穹苍与旱地 · 日月星辰与安息日',
  returnLatLon: [32.2, 35.5],
  eraStage: 'stage0_eden',
  audioUrl: 'https://media.fhl.net/unvdavid/1/1_001.mp3',
  durationSec: 185,
  bigIdea:
    '在时间、空间、陆地与星辰存在之前，唯有神在太初说话；六日受造按先预备舞台（光、穹苍、陆地）再充满舞台（星辰、海空、大地生灵）的秩序逐层展开。',

  landmarks: [
    {
      id: 'primordial_deep',
      name: '渊面黑暗 · 太初之水',
      hebrewSub: 'תְּהוֹם · Tehom（创 1:2 创世之初）',
      wx: 0,
      wz: 0,
      elevationMeters: 0,
      certainty: 'certain',
      modernSite: '创世之前尚未分化天地陆海之原始深渊',
      summary: '地是空虚混沌，渊面黑暗；神的灵运行在水面上。此时尚未有天空、旱地、草木或日月星辰。',
      biblicalAnchor: '创 1:1–2；约 1:1–3',
      cameraPreset: {
        offset: [14.0, 9.5, 16.0],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'first_light_expanse',
      name: '太初圣光与空气穹苍',
      hebrewSub: 'אוֹר · רָקִיעַ（第一至二日）',
      wx: -4.0,
      wz: -4.0,
      elevationMeters: 0,
      certainty: 'certain',
      modernSite: '光暗分开与上下诸水隔开的苍穹',
      summary: '神说「要有光」，就有了光（第一日）；继而在诸水之间造出穹苍，将穹苍以下的水与以上的水分开（第二日）。',
      biblicalAnchor: '创 1:3–8',
      cameraPreset: {
        offset: [15.5, 10.5, 16.5],
        lookAtOffset: [0, 2.2, 0],
      },
    },
    {
      id: 'dry_land_flora',
      name: '旱地显露与青草果树',
      hebrewSub: 'יַבָּשָׁה · 第三日陆海分界',
      wx: 2.0,
      wz: 2.0,
      elevationMeters: 180,
      certainty: 'certain',
      modernSite: '诸水聚在一处、旱地露出、发生青草与结种子的树木',
      summary: '第三日海水聚为洋海，原始陆地升出水面，大地上长出青草与各从其类的菜蔬果树（尚无人工耕作农田）。',
      biblicalAnchor: '创 1:9–13',
      cameraPreset: {
        offset: [12.5, 8.8, 13.8],
        lookAtOffset: [0, 1.4, 0],
      },
    },
    {
      id: 'luminaries_heavens',
      name: '穹苍日月与众星宿',
      hebrewSub: 'מְאֹרֹת · 第四至六日造齐万物',
      wx: 0,
      wz: -6.0,
      elevationMeters: 300,
      certainty: 'certain',
      modernSite: '定节令、日子、年岁的穹苍大光与繁星',
      summary: '第四日神造两个大光并造众星摆列在天空，随后海空大地充满生灵，照神形像造人，第七日赐福定为圣日。',
      biblicalAnchor: '创 1:14–2:3；诗 19:1',
      cameraPreset: {
        offset: [17.0, 11.2, 18.5],
        lookAtOffset: [0, 2.8, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [-8, -6],
    [0, 0],
    [8, 6],
  ],
  esauSeirRoutePoints: [
    [0, 0],
    [4, -4],
  ],

  acts: [
    {
      id: 'act_day0',
      index: 0,
      shortLabel: '创世之前',
      title: '太初渊面黑暗 · 神的灵运行水上',
      versesLabel: '创 1:1–2',
      startVerse: 1,
      endVerse: 2,
      landmarkId: 'primordial_deep',
      tagline: '起初，神创造天地。地是空虚混沌，渊面黑暗',
      interactive: {
        kind: 'creation_day',
        promptTitle: '按《创世记》1 章严格时序逐日展开创造',
        promptHint: '点击推进受造日序（第 0–6 日），每日严禁出现尚未受造之物',
      },
    },
    {
      id: 'act_day1_2',
      index: 1,
      shortLabel: '光与穹苍',
      title: '第一日要有光 · 第二日诸水穹苍',
      versesLabel: '创 1:3–8',
      startVerse: 3,
      endVerse: 4,
      landmarkId: 'first_light_expanse',
      tagline: '神说：要有光，就有了光。神把光暗分开了',
      interactive: {
        kind: 'creation_day',
        promptTitle: '推进六日受造次序',
        promptHint: '光与穹苍已立，旱地草木与日月星辰尚待后日受造',
      },
    },
    {
      id: 'act_day3',
      index: 2,
      shortLabel: '旱地草木',
      title: '第三日陆海分开，青草果树生出',
      versesLabel: '创 1:9–13',
      startVerse: 5,
      endVerse: 5,
      landmarkId: 'dry_land_flora',
      tagline: '普天下的水要聚在一处，使旱地露出来',
      interactive: {
        kind: 'creation_day',
        promptTitle: '推进六日受造次序',
        promptHint: '陆地与原生态果树初生，仍无人工耕作农田与日月星辰',
      },
    },
    {
      id: 'act_day4_6',
      index: 3,
      shortLabel: '星辰与安息',
      title: '第四日日月星辰 · 第六日万物造齐',
      versesLabel: '创 1:14–2:3',
      startVerse: 6,
      endVerse: 7,
      landmarkId: 'luminaries_heavens',
      tagline: '神看着一切所造的都甚好，第七日定为圣日',
      interactive: {
        kind: 'creation_day',
        promptTitle: '推进六日受造次序',
        promptHint: '日月星辰摆列穹苍，天地万物造齐进入安息',
      },
    },
  ],

  verses: [
    {
      verse: 1,
      startSec: 0,
      endSec: 22,
      text: '起初，神创造天地。（创 1:1）',
      actId: 'act_day0',
      landmarkId: 'primordial_deep',
      sceneFact: '太初无垠之初，时空与天地由此开启。',
      routeProgress: 0.0,
    },
    {
      verse: 2,
      startSec: 22,
      endSec: 46,
      text: '地是空虚混沌，渊面黑暗；神的灵运行在水面上。（创 1:2）',
      actId: 'act_day0',
      landmarkId: 'primordial_deep',
      sceneFact: '第 0 日：深渊漆黑幽静，无陆地、无云层、无星光。',
      routeProgress: 0.05,
    },
    {
      verse: 3,
      startSec: 46,
      endSec: 74,
      text: '神说：「要有光」，就有了光。神看光是好的，就把光暗分开了。（创 1:3–4）',
      actId: 'act_day1_2',
      landmarkId: 'first_light_expanse',
      sceneFact: '第 1 日：纯粹太初柔和圣光划破深渊，尚未造太阳与山川。',
      routeProgress: 0.2,
    },
    {
      verse: 4,
      startSec: 74,
      endSec: 102,
      text: '神说：「诸水之间要有空气，将水分为上下。」神就造出空气，将空气以下的水、空气以上的水分开了。（创 1:6–7）',
      actId: 'act_day1_2',
      landmarkId: 'first_light_expanse',
      sceneFact: '第 2 日：湛蓝穹苍在渊水之上展开。',
      routeProgress: 0.38,
    },
    {
      verse: 5,
      startSec: 102,
      endSec: 132,
      text: '神说：「天下的水要聚在一处，使旱地露出来。」……神说：「地要发生青草和结种子的菜蔬，并结果子的树木，各从其类。」（创 1:9, 11）',
      actId: 'act_day3',
      landmarkId: 'dry_land_flora',
      sceneFact: '第 3 日：岩石岛陆浮出海洋，原始青草与果树次第生长。',
      routeProgress: 0.56,
    },
    {
      verse: 6,
      startSec: 132,
      endSec: 160,
      text: '神说：「天上要有光体，可以分昼夜，作记号，定节令、日子、年岁。」……于是神造了两个大光，大的管昼，小的管夜，又造众星。（创 1:14, 16）',
      actId: 'act_day4_6',
      landmarkId: 'luminaries_heavens',
      sceneFact: '第 4 日：太阳、明月与繁星首次升临穹苍之上。',
      routeProgress: 0.78,
    },
    {
      verse: 7,
      startSec: 160,
      endSec: 185,
      text: '神看着一切所造的都甚好。有晚上，有早晨，是第六日。天地万物都造齐了。（创 1:31–2:1）',
      actId: 'act_day4_6',
      landmarkId: 'luminaries_heavens',
      sceneFact: '第 6 日：大地葱郁生机盎然，与宇宙穹苍和谐一体。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'cre_order_lit',
      category: 'hebrew',
      categoryLabel: '受造结构',
      title: '前三日「搭舞台」与后三日「填居民」的工整对称',
      verses: '创 1:3–31',
      certainty: 'certain',
      hebrewTerm: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים',
      hebrewTranslit: 'Bereshit bara Elohim',
      hebrewMeaning: '起初，神（从无到有地）创造',
      oneLineInsight: '第 1/4 日（光与光体）、第 2/5 日（海天与鱼鸟）、第 3/6 日（陆地草木与走兽人类）严丝合缝对应。',
      detail:
        '希伯来动词 bara（创造）在旧约中唯独以神为主语。创世记 1 章并非先造太阳再有光，而是刻意将光放在第一日、将古近东列邦膜拜的日月星辰放在第四日并仅称为「两个大光」，宣告万象皆为受造之仆。',
      crossRef: '约 1:1–5；来 11:3',
      focusLandmarkId: 'first_light_expanse',
    },
    {
      id: 'cre_cosmic_link',
      category: 'world',
      categoryLabel: '宇宙对照',
      title: '从「创世之前」无缝衔接右侧宇宙尺度巡礼',
      verses: '诗 90:2',
      certainty: 'certain',
      oneLineInsight: '可随时点击右侧尺度栏「太阳系 / 银河系 / 无限」，把创 1:16「又造众星」拉到真实宇宙深空感受震撼。',
      detail:
        '在旧约全部篇幅中，创世记 1:16 只用极克制的四个字「又造众星」带过如今人类望远镜所见的千亿星系，衬托造物主超越空间与时间的无垠伟力。',
      crossRef: '诗 8:3–4；赛 40:26',
      focusLandmarkId: 'luminaries_heavens',
    },
  ],
};
