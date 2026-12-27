/**
 * 宇宙之旅配的经文（事项 216）。
 * 中文逐字取自和合本（AskBible `/scripture/cuv-simp/`），英文取自 KJV（`/scripture/kjv/`），
 * 冻结在 docs/cosmic-journey/verses-frozen.json，tests/cosmic-journey.test.mjs 逐字比对。
 * 显示时只做三件事：去掉诗篇题注「（…）」、去掉引语开头的「、去掉节末的逗号；其余一字不改。
 * 经文只作敬拜与惊叹的陪衬，不拿来对应某项天文发现（原则同 src/data/cosmicScriptures.ts 开头）。
 */

export type JourneyVerseId =
  | 'ps24_1'
  | 'ps8_3'
  | 'gen1_16'
  | 'ps19_1'
  | 'ps147_4'
  | 'isa40_26'
  | 'neh9_6'
  | 'ps33_6'
  | 'ps145_3'
  | 'col1_17'
  | 'ps90_2';

export interface JourneyVerse {
  id: JourneyVerseId;
  /** 冻结文本里的定位：书卷代码、章、节 */
  book: string;
  chapter: number;
  verses: number[];
  refZh: string;
  refEn: string;
  /** 逐行显示的分行；各行相连即经文原文 */
  linesZh: string[];
  linesEn: string[];
}

export const JOURNEY_VERSES: Record<JourneyVerseId, JourneyVerse> = {
  ps24_1: {
    id: 'ps24_1', book: 'PSA', chapter: 24, verses: [1], refZh: '诗篇 24:1', refEn: 'Psalm 24:1',
    linesZh: ['地和其中所充满的，', '世界和住在其间的，', '都属耶和华。'],
    linesEn: ['The earth is the LORD’s, and the fulness thereof;', 'the world, and they that dwell therein.'],
  },
  ps8_3: {
    id: 'ps8_3', book: 'PSA', chapter: 8, verses: [3, 4], refZh: '诗篇 8:3-4', refEn: 'Psalm 8:3-4',
    linesZh: ['我观看你指头所造的天，', '并你所陈设的月亮星宿，', '便说：人算甚么，你竟顾念他？', '世人算甚么，你竟眷顾他？'],
    linesEn: [
      'When I consider thy heavens, the work of thy fingers,',
      'the moon and the stars, which thou hast ordained;',
      'What is man, that thou art mindful of him?',
      'and the son of man, that thou visitest him?',
    ],
  },
  gen1_16: {
    id: 'gen1_16', book: 'GEN', chapter: 1, verses: [16], refZh: '创世记 1:16', refEn: 'Genesis 1:16',
    linesZh: ['于是神造了两个大光，', '大的管昼，小的管夜，', '又造众星'],
    linesEn: [
      'And God made two great lights;',
      'the greater light to rule the day,',
      'and the lesser light to rule the night:',
      'he made the stars also.',
    ],
  },
  ps19_1: {
    id: 'ps19_1', book: 'PSA', chapter: 19, verses: [1], refZh: '诗篇 19:1', refEn: 'Psalm 19:1',
    linesZh: ['诸天述说神的荣耀；', '穹苍传扬他的手段。'],
    linesEn: ['The heavens declare the glory of God;', 'and the firmament sheweth his handywork.'],
  },
  ps147_4: {
    id: 'ps147_4', book: 'PSA', chapter: 147, verses: [4, 5], refZh: '诗篇 147:4-5', refEn: 'Psalm 147:4-5',
    linesZh: ['他数点星宿的数目，一一称它的名。', '我们的主为大，最有能力；', '他的智慧无法测度。'],
    linesEn: [
      'He telleth the number of the stars;',
      'he calleth them all by their names.',
      'Great is our Lord, and of great power:',
      'his understanding is infinite.',
    ],
  },
  isa40_26: {
    id: 'isa40_26', book: 'ISA', chapter: 40, verses: [26], refZh: '以赛亚书 40:26', refEn: 'Isaiah 40:26',
    linesZh: ['你们向上举目，看谁创造这万象，', '按数目领出，他一一称其名；', '因他的权能，又因他的大能大力，', '连一个都不缺。'],
    linesEn: [
      'Lift up your eyes on high,',
      'and behold who hath created these things,',
      'that bringeth out their host by number:',
      'he calleth them all by names by the greatness of his might,',
      'for that he is strong in power; not one faileth.',
    ],
  },
  neh9_6: {
    id: 'neh9_6', book: 'NEH', chapter: 9, verses: [6], refZh: '尼希米记 9:6', refEn: 'Nehemiah 9:6',
    linesZh: ['你，惟独你是耶和华！', '你造了天和天上的天，并天上的万象，', '地和地上的万物，海和海中所有的；', '这一切都是你所保存的。', '天军也都敬拜你。'],
    linesEn: [
      'Thou, even thou, art LORD alone;',
      'thou hast made heaven, the heaven of heavens, with all their host,',
      'the earth, and all things that are therein,',
      'the seas, and all that is therein, and thou preservest them all;',
      'and the host of heaven worshippeth thee.',
    ],
  },
  ps33_6: {
    id: 'ps33_6', book: 'PSA', chapter: 33, verses: [6], refZh: '诗篇 33:6', refEn: 'Psalm 33:6',
    linesZh: ['诸天借耶和华的命而造；', '万象借他口中的气而成。'],
    linesEn: ['By the word of the LORD were the heavens made;', 'and all the host of them by the breath of his mouth.'],
  },
  ps145_3: {
    id: 'ps145_3', book: 'PSA', chapter: 145, verses: [3], refZh: '诗篇 145:3', refEn: 'Psalm 145:3',
    linesZh: ['耶和华本为大，该受大赞美；', '其大无法测度。'],
    linesEn: ['Great is the LORD, and greatly to be praised;', 'and his greatness is unsearchable.'],
  },
  col1_17: {
    id: 'col1_17', book: 'COL', chapter: 1, verses: [17], refZh: '歌罗西书 1:17', refEn: 'Colossians 1:17',
    linesZh: ['他在万有之先；', '万有也靠他而立。'],
    linesEn: ['And he is before all things,', 'and by him all things consist.'],
  },
  ps90_2: {
    id: 'ps90_2', book: 'PSA', chapter: 90, verses: [2], refZh: '诗篇 90:2', refEn: 'Psalm 90:2',
    linesZh: ['诸山未曾生出，', '地与世界你未曾造成，', '从亘古到永远，你是神。'],
    linesEn: [
      'Before the mountains were brought forth,',
      'or ever thou hadst formed the earth and the world,',
      'even from everlasting to everlasting, thou art God.',
    ],
  },
};
