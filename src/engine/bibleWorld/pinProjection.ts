/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import { GENESIS_LANDMARK_SPOTS } from '../../data/genesisWorldAtlas';
import { sampleLevantElevation } from '../levantTerrain';
import { ProjectedPin, ProjectedRealmLabel, ProjectedRouteLabel } from './worldHelpers';

export function projectMiniScenePinsImpl(bw: any, w: number, h: number): void {
    if (!bw.callbacks.onPinsProject) return;
    const v = new THREE.Vector3();
    const pins: ProjectedPin[] = [];
    for (const lm of bw.cartridge.landmarks) {
      const y = bw.miniDiorama.sampleElevation(lm.wx, lm.wz) + 2.6;
      v.set(lm.wx, y, lm.wz).project(bw.camera);
      if (v.z > -1 && v.z < 1 && Math.abs(v.x) <= 0.98 && Math.abs(v.y) <= 0.96) {
        pins.push({
          id: lm.id,
          x: (v.x * 0.5 + 0.5) * w,
          y: (-v.y * 0.5 + 0.5) * h,
          visible: true,
        });
      }
    }
    bw.callbacks.onPinsProject(pins, [], []);
}

export function projectLandmarkPinsImpl(bw: any, w: number, h: number): void {
    if (!bw.callbacks.onPinsProject) return;
    const v = new THREE.Vector3();
    const candidates: ProjectedPin[] = [];
    const realmLabels: ProjectedRealmLabel[] = [];
    const isMacroView = bw.spherical.radius >= 120;

    if (!isMacroView) {
      // 创 33 章 30m 现场近景：投射雅博河东平原、疏割、示剑等本地精细坐标
      for (const lm of bw.cartridge.landmarks) {
        const y = sampleLevantElevation(lm.wx, lm.wz) + 1.35;
        v.set(lm.wx, y, lm.wz).project(bw.camera);
        if (v.z < 1 && Math.abs(v.x) <= 1.02 && Math.abs(v.y) <= 1.02) {
          candidates.push({
            id: lm.id,
            x: (v.x * 0.5 + 0.5) * w,
            y: (-v.y * 0.5 + 0.5) * h,
            visible: true,
          });
        }
      }
      bw.callbacks.onPinsProject(candidates, []);
      return;
    }

    // 创世记 19 处古邦名城与特色建筑：按选中优先 -> 当前古邦优先 -> 战略权重排序，并执行与顶栏/彼此防重叠剔除
    const sortedSpots = [...GENESIS_LANDMARK_SPOTS].sort((a, b) => {
      if (a.id === bw.activeGenesisSpotId) return -1;
      if (b.id === bw.activeGenesisSpotId) return 1;
      const aIn = !bw.activeGenesisRealmFilter || a.realmId === bw.activeGenesisRealmFilter ? 1 : 0;
      const bIn = !bw.activeGenesisRealmFilter || b.realmId === bw.activeGenesisRealmFilter ? 1 : 0;
      if (aIn !== bIn) return bIn - aIn;
      return b.priority - a.priority;
    });

    // 投影至每座古建筑基座正下方（配合 .is-genesis-pin 向下偏移 6px），让帝国时代建筑屋顶、塔尖、金字塔与城门 100% 无遮挡展现！
    // 特例：埃及歌珊地紧邻南侧孟菲斯大金字塔尖，高空全图时将歌珊名牌置于其屋顶正上方（避免压住吉萨大金字塔尖）！
    for (const spot of sortedSpots) {
      const entry = bw.genesisLandmarksSystem?.landmarks.get(spot.id);
      if (!entry || !entry.isVisible) continue;
      const pinAbove = spot.id === 'gen_goshen' && bw.spherical.radius > 900;
      v.set(entry.wx, entry.groundY, entry.wz).project(bw.camera);
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h - (pinAbove ? 72 : 0);
      if (v.z < 1 && sx >= 56 && sx <= w - 92 && sy >= 96 && sy <= h - 34) {
        candidates.push({
          id: spot.id,
          label: spot.name,
          subTag: spot.chapterTag,
          featureTag: spot.buildingName.split('（')[0].slice(0, 12),
          isMacro: true,
          isSelected: spot.id === bw.activeGenesisSpotId || Boolean(spot.isCh33Entry),
          x: sx,
          y: sy,
          visible: true,
        });
      }
    }

    const minDx = bw.spherical.radius < 700 ? 96 : 122;
    const minDy = bw.spherical.radius < 700 ? 38 : 44;
    const accepted: ProjectedPin[] = [];
    for (const c of candidates) {
      const hit = accepted.some(
        (a) => Math.abs(a.x - c.x) < minDx && Math.abs(a.y - c.y) < minDy,
      );
      if (!hit) {
        accepted.push(c);
      }
    }

    // 创世全图古邦国领土水印名称：与已接受的名城标签统一做防重叠避让，彻底消除「雅博与示剑」压在「迦南应许之地」上面的叠字！
    if (bw.genesisLandmarksSystem && bw.spherical.radius >= 520) {
      for (const rEntry of bw.genesisLandmarksSystem.realms.values()) {
        if (bw.activeGenesisRealmFilter && rEntry.realm.id !== bw.activeGenesisRealmFilter) {
          continue;
        }
        v.set(rEntry.wx, rEntry.groundY + 18, rEntry.wz).project(bw.camera);
        const rx = (v.x * 0.5 + 0.5) * w;
        const ry = (-v.y * 0.5 + 0.5) * h;
        const hitsPin = accepted.some(
          (p) => Math.abs(p.x - rx) < 142 && ry >= p.y - 92 && ry <= p.y + 46,
        );
        const hitsRealm = realmLabels.some(
          (r) => Math.abs(r.x - rx) < 146 && Math.abs(r.y - ry) < 48,
        );
        if (v.z < 1 && !hitsPin && !hitsRealm && rx >= 72 && rx <= w - 108 && ry >= 112 && ry <= h - 42) {
          realmLabels.push({
            id: rEntry.realm.id,
            name: rEntry.realm.name,
            ancientTitle: rEntry.realm.ancientTitle,
            x: rx,
            y: ry,
            visible: true,
          });
        }
      }
    }
    // 直接投影在 3D 古商道丝带上的可点击路线名（自动避让名城胶囊与古邦水印，零重叠！）
    const routeLabels: ProjectedRouteLabel[] = [];
    if (bw.genesisLandmarksSystem && bw.spherical.radius >= 380) {
      const anchors = bw.genesisLandmarksSystem
        .getRouteLabelAnchors()
        .sort((a: any, b: any) => Number(b.isActive) - Number(a.isActive) || Number(b.isTrunk) - Number(a.isTrunk) || a.order - b.order);
      for (const a of anchors) {
        v.copy(a.worldPos).project(bw.camera);
        if (v.z <= -1 || v.z >= 1) continue;
        const rx = (v.x * 0.5 + 0.5) * w;
        const ry = (-v.y * 0.5 + 0.5) * h;
        if (rx < 156 || rx > w - 112 || ry < 108 || ry > h - 42) continue;
        const hitsPin = accepted.some(
          (p) => Math.abs(p.x - rx) < 108 && Math.abs(p.y - ry) < 38,
        );
        const hitsRealm = realmLabels.some(
          (r) => Math.abs(r.x - rx) < 108 && Math.abs(r.y - ry) < 34,
        );
        const hitsRoute = routeLabels.some(
          (rl) => Math.abs(rl.x - rx) < 118 && Math.abs(rl.y - ry) < 26,
        );
        if (!a.isActive && (hitsPin || hitsRealm || hitsRoute)) continue;
        routeLabels.push({
          id: a.id,
          order: a.order,
          shortLabel: a.shortLabel,
          eraTag: a.eraTag,
          tone: a.tone,
          isActive: a.isActive,
          x: rx,
          y: ry,
          visible: true,
        });
      }
    }
    bw.callbacks.onPinsProject(accepted, realmLabels, routeLabels);
}
