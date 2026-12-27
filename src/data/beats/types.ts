/**
 * 经文分幕索引（Scene Beats）强类型定义 —— 舞台剧模式的唯一剧本数据源（DECISIONS D-7）
 *
 * 一「幕」是一段连续经文里的一个场景：在哪里、谁在场、发生了什么。
 * 数据按卷存放在 public/data/beats/{bookId}.json，由 scripts/check-beats.mjs 在构建前硬校验：
 * 节范围连续不重叠、发生地在地标库内、人物在本卷人物表内、每项挂经文出处。
 */

export interface BeatPerson {
  /** 和合本译名（该幕当时的称呼，如「亚伯兰」） */
  zh: string;
  /** 立牌资产沿用的人物 ID（personAssets.ts），缺省即本条目的 key */
  spriteId?: string;
  /** 人物简介来源：AskBible 人物图鉴 ID（askbibleFigures.ts）；没有简介的人物不填 */
  figureId?: string;
}

export interface SceneItem {
  /** 物件种类（sceneKinds.ts 的 key） */
  kind: string;
  /** 经文给出的数目（没给就不填） */
  count?: number;
  /** 出处，必须在这一幕的节范围内，如「创 24:10」 */
  ref: string;
}

/**
 * 露天台口：经文写的是地标库里没有的一处露天场地（湖岸、旷野某处），台口直接落在这里。
 * 坐标只作示意，必须同时写 approx 与 placeNote 说明依据。
 */
export interface BeatStageSpot {
  lat: number;
  lon: number;
  /** 「回现场」按钮上显示的地名（经文称呼） */
  label: string;
  /** 台口周围多少公里内不铺自动村庄与村民驼队（露天场景，经文没写村子） */
  clearKm?: number;
}

export interface SceneBeat {
  /** 起止节号（含两端，同一章内） */
  from: number;
  to: number;
  /** 幕名 */
  title: string;
  /** 一句事件，只写经文记载的内容 */
  event: string;
  /** 发生地（区别于仅被提及的地）：地标库 ID；经文未能确指时为 null */
  placeId: string | null;
  /** 经文里对这个地方的称呼 */
  placeLabel: string;
  /** 发生地的经文出处，如「创 33:18」 */
  placeRef: string;
  /** 这一幕里人物从 placeId 走到的另一处地标（行程幕） */
  toPlaceId?: string;
  /** 经文未记确切地点，placeId 只是承上文或就近的地标 */
  approx?: boolean;
  /** 家谱、名单、长篇讲论：镜头安静不换场 */
  quiet?: boolean;
  /** 地点无法确指时的说明 */
  placeNote?: string;
  /** 露天台口（不在地标库的发生地）；placeId 仍填就近地标，供资料卡与路线使用 */
  stage?: BeatStageSpot;
  /** 在场人物（本卷 people 表的 key） */
  cast: string[];
  /** 这一幕经文明确提到的道具、牲畜、人群 */
  scene?: SceneItem[];
}

export interface BookBeats {
  version: number;
  bookId: string;
  people: Record<string, BeatPerson>;
  /** 章号 -> 该章各幕（按节序） */
  chapters: Record<string, SceneBeat[]>;
}
