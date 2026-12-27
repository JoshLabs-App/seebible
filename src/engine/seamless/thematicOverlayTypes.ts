/** 主地图专题图层与古帝国疆域叠加开关类型及精简选项清单 */
export interface ThematicOverlayState {
  tradeRoads: boolean;
  tribes: boolean;
  refugeCities: boolean;
  miracles: boolean;
  empireEpochId: string | null;
}

export const DEFAULT_THEMATIC_OVERLAYS: ThematicOverlayState = {
  tradeRoads: false,
  tribes: false,
  refugeCities: false,
  miracles: false,
  empireEpochId: null,
};

export const IMPERIAL_EPOCH_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'sumer_middle_egypt', label: '列祖与两河城邦' },
  { id: 'egypt_new_kingdom', label: '埃及新王国' },
  { id: 'monarchy_assyria', label: '王国与亚述帝国' },
  { id: 'babylon_persia', label: '巴比伦与波斯' },
  { id: 'intertestamental_400', label: '两约之间 400 年' },
  { id: 'roman_augustus_gospels', label: '罗马盛世与四福音' },
  { id: 'roman_apostolic', label: '使徒行传与罗马大道' },
  { id: 'roman_flavian_revelation', label: '圣殿被毁与拔摩启示' },
];
