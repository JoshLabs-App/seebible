/**
 * 创世记 32–33 章古近东真实游牧迁徙长龙与部落行军编队系统（GPU InstancedMesh）
 *
 * 彻底解决「牛羊挤成一团大杂烩」与「四百人排成死板方块」两大失真问题：
 * 1. 专属长达 24 世界单位（横跨整个约旦河东平原）的 S 形蜿蜒迁徙长龙走廊（caravanCurve），与远赴示剑路线解耦，绝不挤压！
 * 2. 100% 纯种独立分群（零混杂）+ 群与群之间留出大段空旷草场（创 32:16「每样各分一群……使群与群有空隙」）：
 *    - 前锋五群礼物（5支纯种牧群，每群前有引路仆人、侧后有持杖牧人或迦南牧羊犬巡边看管）：
 *      [群1] 黑褐山羊群 -> 空隙 -> [群2] 白绵羊群 -> 空隙 -> [群3] 单列牵引带驹母驼串 -> 空隙 -> [群4] 牛群 -> 空隙 -> [群5] 驴队
 *    - 中军家眷段：雅各独行在前 -> 使女与四子 -> 利亚与众子 -> 拉结与约瑟（前后留足宽敞间距）
 *    - 后营本营绵延长龙（6支纯种独立牧群一路蜿蜒回溯至东北雅博渡口山麓）：
 *      [群6] 辎重单列驼队 -> 空隙 -> [群7] 第一白绵羊母子牧群(配牧人+牧羊犬) -> 空隙 -> [群8] 本营乳牛群(配牧牛人) ->
 *      空隙 -> [群9] 黑山羊牧群(配牧人+牧羊犬) -> 空隙 -> [群10] 驮运毛驴串 -> 空隙 -> [群11] 殿后大绵羊群(配牧人+双牧羊犬)
 * 3. 迎面以扫四百人：打散死板阅兵豆腐块，改为古近东旷野部落真实的「前锋头目 + 5股高低错落、疏密有致的自然扇形行军群落」！
 */

import * as THREE from 'three';
import { sampleDemWorld, sampleLevantElevation } from './levantTerrain';

export interface MarchAgent {
  curve: 'caravan' | 'esau';
  /** 在专属迁徙长龙曲线上的位置 0..1 */
  baseU: number;
  /** 沿古道横向偏移（每个个体经过最小间距排斥校验，绝不重叠成肉饼！） */
  lateralOffset: number;
  scale: number;
  /** 牧羊犬沿羊群外侧轻快往返巡护的摆幅（普通牲畜为 0） */
  dogPatrolAmp?: number;
  dogPatrolPhase?: number;
}

interface SpeciesBatch {
  inst: THREE.InstancedMesh;
  spriteFacesRight: 1 | -1;
  agents: MarchAgent[];
}

  /**
   * 横贯基列山麓出山口与十公里约旦河东大平原（wx: 8.8..30.5, wz: -5.0..+12.6，全程 100% 旱地平坦草场）
   * 绵延 38 世界单位的浩荡游牧迁徙主走廊，承载 1,300+ 头牛羊驼驴按纯种分群星罗铺展！
   */
export function createGhorCaravanCurve(): THREE.CatmullRomCurve3 {
  const waypoints: [number, number][] = [
    [30.5, -4.2], // 0.00：基列东岭下坡古道远端起点
    [26.6, -4.4], // 0.10：毗努伊勒东侧高地牧道
    [22.8, -4.8], // 0.21：雅博出谷南岸缓坡
    [19.2, -5.0], // 0.31：毗努伊勒山口草坡
    [16.0, -4.6], // 0.40：步入河东开阔大平原北段
    [13.6, -3.4], // 0.48：河东北原宽草甸
    [12.6, -1.8], // 0.54：河东中北原中心道
    [12.2, 0.0],  // 0.60：本营前卫草场
    [12.0, 1.8],  // 0.65：三列家眷与雅各专属开阔区
    [11.8, 3.8],  // 0.71：礼物第5群(驴)与第4群(牛)
    [11.6, 6.0],  // 0.78：礼物第3群(带驹母驼长串)
    [11.4, 8.4],  // 0.86：礼物第2群(白绵羊双分群)
    [11.2, 10.8], // 0.94：礼物第1群(黑山羊双分群)
    [11.0, 12.6], // 1.00：与以扫迎面会面草场
  ];
  return new THREE.CatmullRomCurve3(
    waypoints.map(([wx, wz]) => new THREE.Vector3(wx, sampleLevantElevation(wx, wz) + 0.05, wz)),
  );
}

export class BiblicalCaravanSystem {
  private batches: SpeciesBatch[] = [];
  public readonly caravanCurve: THREE.CatmullRomCurve3;
  private esauCurve: THREE.CatmullRomCurve3;
  private dummy = new THREE.Object3D();
  private tmpPt = new THREE.Vector3();
  private tmpTan = new THREE.Vector3();
  private tmpSide = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private esauReturningSouth = false;

  constructor(
    scene: THREE.Scene,
    loader: THREE.TextureLoader,
    esauCurve: THREE.CatmullRomCurve3,
    onTextureLoaded: () => void,
  ) {
    this.caravanCurve = createGhorCaravanCurve();
    this.esauCurve = esauCurve;

    const sheepAgents: MarchAgent[] = [];
    const goatAgents: MarchAgent[] = [];
    const camelAgents: MarchAgent[] = [];
    const cattleAgents: MarchAgent[] = [];
    const donkeyAgents: MarchAgent[] = [];
    const shepherdAgents: MarchAgent[] = [];
    const dogAgents: MarchAgent[] = [];
    const esauMenAgents: MarchAgent[] = [];

    const detRand = (seed: number) => {
      const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    /**
     * 疏朗纯种畜群生成器（支持主道/东坡/西原错落分群 latCenter + 泊松最小间距排斥 minWorldDist）：
     * 承载 1,300+ 头牛羊的同时保证群群独立留白、群内每只牲畜疏朗自然，绝不糊成一团！
     */
    const addPureFlock = (
      target: MarchAgent[],
      uStart: number,
      uEnd: number,
      latCenter: number,
      halfWidth: number,
      desiredCount: number,
      minWorldDist: number,
      seedBase: number,
      youngRatio = 0.28,
    ) => {
      const placedWorldPts: [number, number][] = [];
      const maxAttempts = desiredCount * 12;
      for (let attempt = 0; attempt < maxAttempts && placedWorldPts.length < desiredCount; attempt++) {
        const r1 = detRand(seedBase + attempt * 17);
        const r2 = detRand(seedBase + attempt * 31);
        // 椭圆圆盘有机采样：让每个羊群/牛群呈现自然云朵状聚落，彻底告别方块切边！
        const rad = Math.sqrt(r1);
        const ang = r2 * Math.PI * 2;
        const uMid = (uStart + uEnd) * 0.5;
        const uHalf = (uEnd - uStart) * 0.5;
        const u = Math.max(0.008, Math.min(0.992, uMid + Math.cos(ang) * rad * uHalf));
        const lat = latCenter + Math.sin(ang) * rad * halfWidth;

        const pt = this.caravanCurve.getPointAt(u);
        const tan = this.caravanCurve.getTangentAt(u).setY(0).normalize();
        const side = new THREE.Vector3().crossVectors(tan, this.up).normalize();
        const wx = pt.x + side.x * lat;
        const wz = pt.z + side.z * lat;

        if (sampleDemWorld(wx, wz).waterWeight > 0.12) continue;

        let tooClose = false;
        for (const [px, pz] of placedWorldPts) {
          if (Math.hypot(wx - px, wz - pz) < minWorldDist) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        placedWorldPts.push([wx, wz]);
        const isYoung = detRand(seedBase + attempt * 71) < youngRatio;
        target.push({
          curve: 'caravan',
          baseU: u,
          lateralOffset: lat,
          scale: isYoung ? 0.62 : 0.86 + detRand(seedBase + attempt * 97) * 0.16,
        });
      }
    };

    /**
     * 为每一支独立纯种牧群配齐领头牧人（明确走在畜群正前方领路！）与外侧往返巡护的迦南牧羊犬
     */
    const addFlockGuardians = (
      uStart: number,
      uEnd: number,
      latCenter: number,
      halfWidth: number,
      dogCount: 0 | 1 | 2,
      phaseSeed: number,
    ) => {
      const uMid = (uStart + uEnd) * 0.5;
      shepherdAgents.push(
        // 领头牧人走在正前方领群，副手在侧后照看乳畜
        { curve: 'caravan', baseU: Math.min(0.994, uEnd + 0.007), lateralOffset: latCenter, scale: 0.96 },
        { curve: 'caravan', baseU: Math.max(0.006, uStart - 0.005), lateralOffset: latCenter - 0.18, scale: 0.88 },
      );
      if (dogCount >= 1) {
        dogAgents.push({
          curve: 'caravan',
          baseU: uMid + 0.004,
          lateralOffset: latCenter + halfWidth + 0.28,
          scale: 0.96,
          dogPatrolAmp: 0.011,
          dogPatrolPhase: phaseSeed,
        });
      }
      if (dogCount >= 2) {
        dogAgents.push({
          curve: 'caravan',
          baseU: uMid - 0.004,
          lateralOffset: latCenter - halfWidth - 0.28,
          scale: 0.94,
          dogPatrolAmp: 0.011,
          dogPatrolPhase: phaseSeed + 2.6,
        });
      }
    };

    // =========================================================================
    // 第一部分：东侧路旁草甸陈列待命的「五群礼物」（共 580 头，创 33:8 以扫刚沿途遇见并询问「我所遇见的这些群畜是什么意思呢？」）
    // 仆人已将其牵引至东侧路旁宽草场分群肃立，绝不挡在主人雅各正前方的中央迎兄大道上！
    // =========================================================================

    // 1A & 1B. 【第一礼 · 黑山羊两分群（220只）】东侧路旁草甸
    addPureFlock(goatAgents, 0.905, 0.952, -2.85, 1.02, 115, 0.155, 100, 0.24);
    addFlockGuardians(0.905, 0.952, -2.85, 1.02, 2, 0.4);

    addPureFlock(goatAgents, 0.835, 0.882, -3.05, 0.98, 105, 0.155, 400, 0.24);
    addFlockGuardians(0.835, 0.882, -3.05, 0.98, 2, 1.5);

    // 2A & 2B. 【第二礼 · 白绵羊两分群（220只）】东侧路旁草甸
    addPureFlock(sheepAgents, 0.76, 0.808, -2.8, 1.04, 115, 0.155, 800, 0.26);
    addFlockGuardians(0.76, 0.808, -2.8, 1.04, 2, 2.2);

    addPureFlock(sheepAgents, 0.688, 0.736, -3.05, 1.0, 105, 0.155, 1200, 0.26);
    addFlockGuardians(0.688, 0.736, -3.05, 1.0, 2, 3.4);

    // 3. 【第三礼 · 奶崽母骆驼群（30母驼+30驼驹=60峰）】东侧路旁草甸
    addPureFlock(camelAgents, 0.608, 0.665, -2.85, 1.05, 60, 0.31, 1600, 0.5);
    shepherdAgents.push({ curve: 'caravan', baseU: 0.672, lateralOffset: -2.85, scale: 0.96 });

    // 4. 【第四礼 · 公牛与母牛牧群（50头）】东侧路旁草甸
    addPureFlock(cattleAgents, 0.532, 0.582, -2.95, 1.12, 50, 0.25, 2200, 0.2);
    addFlockGuardians(0.532, 0.582, -2.95, 1.12, 1, 0.9);

    // 5. 【第五礼 · 母驴与驴驹群（30匹）】东侧路旁草甸
    addPureFlock(donkeyAgents, 0.468, 0.506, -2.8, 0.82, 30, 0.21, 2600, 0.33);
    shepherdAgents.push({ curve: 'caravan', baseU: 0.512, lateralOffset: -2.8, scale: 0.94 });

    // =========================================================================
    // （中央主道最前头 u = 0.865 .. 0.970 100% 留给主人雅各领头在前 + 身后三列家眷，正面迎向对面的主人以扫！）
    // =========================================================================

    // =========================================================================
    // 第二部分：紧随主人雅各与三列家眷之后的浩荡本营长龙（15 支纯种大牧群 = 900+ 头，全场景合计 1,480+ 头！）
    // 沿中央大道、西原草场与东北毗努伊勒山麓绵延十余里，群群相离、每群皆有牧人在前领路与牧羊犬巡边！
    // =========================================================================

    // 【本营 1 · 紧随家眷后的辎重驼群（22峰）】u: 0.785 .. 0.832, 中道
    shepherdAgents.push({ curve: 'caravan', baseU: 0.838, lateralOffset: 0.05, scale: 0.96 });
    addPureFlock(camelAgents, 0.785, 0.832, 0.05, 0.85, 22, 0.38, 3000, 0.15);

    // 【本营 2 · 中道第一白绵羊与羊羔大群（95只）】u: 0.712 .. 0.762, 中道
    addPureFlock(sheepAgents, 0.712, 0.762, 0.05, 1.12, 95, 0.16, 3300, 0.36);
    addFlockGuardians(0.712, 0.762, 0.05, 1.12, 2, 1.1);

    // 【本营 3 · 西原丰草白绵羊大群（90只）】u: 0.700 .. 0.750, 西原草场
    addPureFlock(sheepAgents, 0.7, 0.75, 2.3, 1.08, 90, 0.16, 3700, 0.35);
    addFlockGuardians(0.7, 0.75, 2.3, 1.08, 2, 2.8);

    // 【本营 4 · 中道乳牛牧群（48头）】u: 0.635 .. 0.685, 中道
    addPureFlock(cattleAgents, 0.635, 0.685, -0.05, 1.12, 48, 0.25, 4100, 0.3);
    addFlockGuardians(0.635, 0.685, -0.05, 1.12, 1, 0.6);

    // 【本营 5 · 西原黑褐山羊大群（86只）】u: 0.622 .. 0.672, 西原草场
    addPureFlock(goatAgents, 0.622, 0.672, 2.25, 1.05, 86, 0.16, 4500, 0.34);
    addFlockGuardians(0.622, 0.672, 2.25, 1.05, 2, 3.9);

    // 【本营 6 · 中道粮袋毛驴群（32匹）】u: 0.562 .. 0.602, 中道
    addPureFlock(donkeyAgents, 0.562, 0.602, 0.05, 0.82, 32, 0.22, 4900, 0.25);
    shepherdAgents.push({ curve: 'caravan', baseU: 0.608, lateralOffset: 0.05, scale: 0.94 });

    // 【本营 7 · 西原黄牛牧群（44头）】u: 0.545 .. 0.592, 西原内侧
    addPureFlock(cattleAgents, 0.545, 0.592, 2.1, 1.0, 44, 0.25, 5300, 0.28);
    addFlockGuardians(0.545, 0.592, 2.1, 1.0, 1, 1.9);

    // 【本营 8 · 中道黑山羊大群（85只）】u: 0.482 .. 0.532, 中道
    addPureFlock(goatAgents, 0.482, 0.532, -0.1, 1.08, 85, 0.16, 5700, 0.34);
    addFlockGuardians(0.482, 0.532, -0.1, 1.08, 2, 4.4);

    // 【本营 9 · 西原北段白绵羊大群（88只，避开左侧河岸）】u: 0.468 .. 0.516, 西原内侧
    addPureFlock(sheepAgents, 0.468, 0.516, 1.75, 0.96, 88, 0.16, 6100, 0.35);
    addFlockGuardians(0.468, 0.516, 1.75, 0.96, 2, 2.0);

    // 【本营 10 · 北原中道白绵羊大群（92只）】u: 0.395 .. 0.448, 中道
    addPureFlock(sheepAgents, 0.395, 0.448, -0.2, 1.12, 92, 0.16, 6500, 0.34);
    addFlockGuardians(0.395, 0.448, -0.2, 1.12, 2, 0.3);

    // 【本营 11 · 北原东翼黑山羊大群（82只）】u: 0.352 .. 0.402, 东翼
    addPureFlock(goatAgents, 0.352, 0.402, -2.15, 1.05, 82, 0.16, 6900, 0.33);
    addFlockGuardians(0.352, 0.402, -2.15, 1.05, 2, 3.1);

    // 【本营 12 · 毗努伊勒山口黄牛牧群（40头）】u: 0.285 .. 0.335, 山口主道
    addPureFlock(cattleAgents, 0.285, 0.335, -0.15, 1.02, 40, 0.25, 7300, 0.28);
    addFlockGuardians(0.285, 0.335, -0.15, 1.02, 1, 5.1);

    // 【本营 13 · 雅博南岸缓坡驼队（18峰）】u: 0.218 .. 0.266, 山道
    shepherdAgents.push({ curve: 'caravan', baseU: 0.272, lateralOffset: -0.1, scale: 0.95 });
    addPureFlock(camelAgents, 0.218, 0.266, -0.1, 0.78, 18, 0.38, 7700, 0.15);

    // 【本营 14 · 高阶草坡黑山羊牧群（78只）】u: 0.142 .. 0.192, 山道
    addPureFlock(goatAgents, 0.142, 0.192, 0.1, 1.05, 78, 0.16, 8100, 0.32);
    addFlockGuardians(0.142, 0.192, 0.1, 1.05, 2, 1.7);

    // 【本营 15 · 远方基列山麓殿后白绵羊大群（88只）】u: 0.025 .. 0.088, 远山收尾
    addPureFlock(sheepAgents, 0.025, 0.088, 0.0, 1.12, 88, 0.16, 8500, 0.35);
    addFlockGuardians(0.025, 0.088, 0.0, 1.12, 2, 4.1);

    // =========================================================================
    // 第三部分：迎面以扫足额「四百人」（创 33:1「见以扫来了，后头跟着四百人；33:4 以扫跑来迎接他」）
    // 中青铜时代西珥山地猎手 100% 徒步疾行（当时尚无骑兵骑马，贵族代步亦仅乘驴），主人以扫独自阔步走在最前头，四百壮丁在身后 u >= 0.12 处分 8 股部落簇群紧随！
    // =========================================================================
    const esauBands: { uCenter: number; uSpan: number; latCenter: number; width: number; count: number }[] = [
      { uCenter: 0.14, uSpan: 0.06, latCenter: 0.0, width: 1.35, count: 26 },  // 身后第一亲随小队（给最前头的主人以扫留出醒目领军身位！）
      { uCenter: 0.24, uSpan: 0.09, latCenter: -1.15, width: 1.9, count: 52 }, // 东翼猎手簇群
      { uCenter: 0.29, uSpan: 0.09, latCenter: 1.25, width: 1.9, count: 50 },  // 西翼猎手簇群
      { uCenter: 0.41, uSpan: 0.11, latCenter: -0.2, width: 2.3, count: 64 },  // 中坚主力大股
      { uCenter: 0.53, uSpan: 0.11, latCenter: 1.35, width: 2.0, count: 54 },  // 西侧中军群落
      { uCenter: 0.6, uSpan: 0.11, latCenter: -1.35, width: 2.0, count: 54 },  // 东侧中军群落
      { uCenter: 0.75, uSpan: 0.13, latCenter: 0.2, width: 2.2, count: 56 },   // 后卫部落大队
      { uCenter: 0.9, uSpan: 0.12, latCenter: -0.4, width: 1.9, count: 44 },   // 远方殿后梯队（足额 400 人！）
    ];
    let eSeed = 9000;
    for (const band of esauBands) {
      for (let i = 0; i < band.count; i++) {
        const r = Math.sqrt(detRand(eSeed + i * 17));
        const ang = detRand(eSeed + i * 31) * Math.PI * 2;
        const u = band.uCenter + Math.cos(ang) * r * (band.uSpan * 0.5);
        const lat = band.latCenter + Math.sin(ang) * r * (band.width * 0.5);
        esauMenAgents.push({
          curve: 'esau',
          baseU: Math.max(0.02, Math.min(0.97, u)),
          lateralOffset: lat,
          scale: 0.85 + detRand(eSeed + i * 53) * 0.14,
        });
      }
      eSeed += 300;
    }

    // 注册 8 个单次绘制 GPU InstancedMesh 批次（微缩沙盘真实比例校准：1,400头牛羊驼驴 + 牧人 + 迦南牧羊犬 + 400壮丁同屏满帧！）
    this.batches.push(
      this.createBatch(
        scene,
        loader,
        '/sprites/sheep.webp',
        0.22,
        1.15,
        1,
        sheepAgents,
        new THREE.Color(1.0, 0.98, 0.94),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/sheep.webp',
        0.21,
        1.15,
        1,
        goatAgents,
        new THREE.Color(0.44, 0.34, 0.26),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/camel_walk1.webp',
        0.55,
        1.15,
        1,
        camelAgents,
        new THREE.Color(1, 1, 1),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/cattle_walk1.webp',
        0.38,
        1.18,
        1,
        cattleAgents,
        new THREE.Color(1, 1, 1),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/donkey_walk.webp',
        0.33,
        1.15,
        1,
        donkeyAgents,
        new THREE.Color(1, 1, 1),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/clansman.webp',
        0.58,
        0.92,
        1,
        shepherdAgents,
        new THREE.Color(1, 1, 1),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/shepherd_dog.webp',
        0.3,
        1.22,
        1,
        dogAgents,
        new THREE.Color(1, 1, 1),
        onTextureLoaded,
      ),
      this.createBatch(
        scene,
        loader,
        '/sprites/esau.webp',
        0.56,
        0.92,
        1,
        esauMenAgents,
        new THREE.Color(0.92, 0.86, 0.8),
        onTextureLoaded,
      ),
    );
  }

  private createBatch(
    scene: THREE.Scene,
    loader: THREE.TextureLoader,
    url: string,
    height: number,
    aspect: number,
    spriteFacesRight: 1 | -1,
    agents: MarchAgent[],
    tint: THREE.Color,
    onLoad: () => void,
  ): SpeciesBatch {
    const tex = loader.load(url, onLoad);
    tex.colorSpace = THREE.SRGBColorSpace;

    const geo = new THREE.PlaneGeometry(height * aspect, height);
    geo.translate(0, height * 0.48, 0);

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: tint,
      transparent: true,
      alphaTest: 0.46,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });

    const inst = new THREE.InstancedMesh(geo, mat, agents.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.46,
    });
    inst.frustumCulled = false;
    scene.add(inst);

    return { inst, spriteFacesRight, agents };
  }

  public setEsauReturning(returning: boolean): void {
    this.esauReturningSouth = returning;
  }

  public update(
    _elapsedSec: number,
    _storyRouteOffset: number,
    cameraTheta: number,
    cameraRight: THREE.Vector3,
  ): void {
    // 创 33 章牧人、牧羊犬、牲畜群与以扫四百人保持静态站立贴地（不做原地摇晃/踏步微动，仅随相机转向保持正确朝向）
    for (const batch of this.batches) {
      const { inst, agents, spriteFacesRight } = batch;

      for (let i = 0; i < agents.length; i++) {
        const ag = agents[i];

        if (ag.curve === 'caravan') {
          const u = Math.max(0.01, Math.min(0.992, ag.baseU));

          this.caravanCurve.getPointAt(u, this.tmpPt);
          this.caravanCurve.getTangentAt(u, this.tmpTan);
          this.tmpTan.y = 0;
          this.tmpTan.normalize();
          this.tmpSide.crossVectors(this.tmpTan, this.up).normalize();

          let wx = this.tmpPt.x + this.tmpSide.x * ag.lateralOffset;
          let wz = this.tmpPt.z + this.tmpSide.z * ag.lateralOffset;

          const dem = sampleDemWorld(wx, wz);
          if (dem.waterWeight > 0.14) {
            wx = this.tmpPt.x;
            wz = this.tmpPt.z;
          }

          const screenDot = this.tmpTan.dot(cameraRight);
          const flipX = (screenDot >= 0 ? 1 : -1) * spriteFacesRight;

          const y = sampleLevantElevation(wx, wz) + 0.015;
          this.dummy.position.set(wx, y, wz);
          this.dummy.rotation.set(0, cameraTheta, 0);
          this.dummy.scale.set(ag.scale * flipX, ag.scale, ag.scale);
          this.dummy.updateMatrix();
          inst.setMatrixAt(i, this.dummy.matrix);
        } else {
          // 以扫四百壮丁：静态列阵贴地，始终面向雅各方向（仅退回西珥时转向南）
          const dirSign = this.esauReturningSouth ? 1 : -1;
          const baseShift = this.esauReturningSouth ? 0.18 : 0;
          const u = Math.max(0.02, Math.min(0.96, ag.baseU + baseShift));

          this.esauCurve.getPointAt(u, this.tmpPt);
          this.esauCurve.getTangentAt(u, this.tmpTan);
          this.tmpTan.y = 0;
          this.tmpTan.normalize().multiplyScalar(dirSign);
          this.tmpSide.crossVectors(this.tmpTan, this.up).normalize();

          const wx = this.tmpPt.x + this.tmpSide.x * ag.lateralOffset;
          const wz = this.tmpPt.z + this.tmpSide.z * ag.lateralOffset;
          const y = sampleLevantElevation(wx, wz) + 0.015;

          this.dummy.position.set(wx, y, wz);
          this.dummy.rotation.set(0, cameraTheta, 0);

          const screenDot = this.tmpTan.dot(cameraRight);
          const flipX = (screenDot >= 0 ? 1 : -1) * spriteFacesRight;
          this.dummy.scale.set(ag.scale * flipX, ag.scale, ag.scale);
          this.dummy.updateMatrix();
          inst.setMatrixAt(i, this.dummy.matrix);
        }
      }

      inst.instanceMatrix.needsUpdate = true;
    }
  }
}
