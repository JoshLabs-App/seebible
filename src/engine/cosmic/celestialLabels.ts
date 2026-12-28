/**
 * 太空段的天体名称（事项 216 第三轮）：看得到的天体都标名字，跟着天体走，靠近屏幕边缘淡出，
 * 同屏最多 8 个，按优先级（屏幕上越大越优先）留下互不相压的那些。
 * 这里只出位置和名称的键（nameKey），文字由界面层按语言取（i18n 的 cosmic.names）。
 */
import * as THREE from 'three';
import type { CosmicBodyId } from '../../data/cosmicScriptures';
import type { CosmicAnchorPin, CosmicUniverseSystem } from '../CosmicUniverseSystem';
import { LOCAL_GROUP } from './DeepCosmosRenderer';
import { EARTH_RADIUS, SOLAR_PLANET_LABELS, latLonToSphereVec3, smooth01 } from './cosmicShared';

const MAX_LABELS = 10; // 太阳系全景要同屏标太阳+八大行星

interface Candidate extends CosmicAnchorPin {
  priority: number;
  widthPx: number;
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpD = new THREE.Vector3();

export function projectSpaceLabelsImpl(
  this: CosmicUniverseSystem,
  level: number,
  viewportW: number,
  viewportH: number,
  sunBodyScale: number,
): CosmicAnchorPin[] {
  const camera = this.camera;
  const narrow = viewportW < 520;
  const left = narrow ? 30 : 44;
  const right = viewportW - (narrow ? 72 : 96);
  const top = 78;
  const bottom = viewportH - 112;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const pxPerUnit = (worldPos: THREE.Vector3) => viewportH / (2 * Math.max(0.5, camera.position.distanceTo(worldPos)) * tanHalfFov);
  const candidates: Candidate[] = [];

  const push = (
    worldPos: THREE.Vector3,
    radiusWorld: number,
    opts: {
      id: string;
      nameKey: string;
      label: string;
      subLabel: string;
      targetLevel: number;
      priority: number;
      bodyId?: CosmicBodyId;
      isPrimary?: boolean;
      isBelow?: boolean;
      gapPx?: number;
      alpha?: number;
      widthPx?: number;
    },
  ) => {
    this.tmpVec.copy(worldPos).project(camera);
    if (this.tmpVec.z <= -1 || this.tmpVec.z >= 1) return;
    const rPx = radiusWorld * pxPerUnit(worldPos);
    let sx = (this.tmpVec.x * 0.5 + 0.5) * viewportW;
    const cy = (-this.tmpVec.y * 0.5 + 0.5) * viewportH;
    // 天体本身至少有一部分在画面里
    if (sx < -rPx || sx > viewportW + rPx || cy < -rPx || cy > viewportH + rPx) return;
    const gap = opts.gapPx ?? 7;
    let sy = opts.isBelow ? cy + rPx + gap + 7 : cy - rPx - gap;
    if (rPx > 48) {
      // 天体大到占了一大片：名字夹回可见范围里，贴着它露出来的那一边
      sx = Math.max(left + 34, Math.min(right - 34, sx));
      sy = Math.max(top + 30, Math.min(bottom - 30, sy));
    }
    if (sx < left || sx > right || sy < top || sy > bottom) return;
    const edge = Math.min(sx - left, right - sx, sy - top, bottom - sy);
    const alpha = Math.min(1, edge / 26) * (opts.alpha ?? 1);
    if (alpha < 0.06) return;
    const isSelected = !!opts.bodyId && this.selectedBodyId === opts.bodyId;
    candidates.push({
      id: opts.id,
      nameKey: opts.nameKey,
      label: opts.label,
      subLabel: opts.subLabel,
      targetLevel: opts.targetLevel,
      bodyId: opts.bodyId,
      isPrimary: opts.isPrimary,
      isCompact: true,
      isBelow: opts.isBelow,
      isSelected,
      alpha,
      x: sx,
      y: sy,
      visible: true,
      priority: opts.priority + Math.min(24, rPx / 6) + (isSelected ? 20 : 0),
      widthPx: opts.widthPx ?? 58,
    });
  };

  if (level < 1.75) {
    const p = latLonToSphereVec3(32.15, 35.51, EARTH_RADIUS).applyMatrix4(this.earthSystemGroup.matrixWorld);
    if (tmpA.copy(p).sub(this.tmpEarthWorld).normalize().dot(tmpB.copy(camera.position).sub(this.tmpEarthWorld).normalize()) > 0.15) {
      push(p, 0, { id: 'canaan_globe', nameKey: '', label: '迦南 · 圣地', subLabel: '点击推进中东全图', targetLevel: 0.48, priority: 30, isPrimary: true, widthPx: 84 });
    }
  }

  // 地球与月球：地球小到不再占满画面才标；月球离地球够开才标
  if (level >= 1.6 && level < 2.6) {
    const solarWorldScale = this.solarRenderer.group.scale.x;
    const earthR = this.earthSystemGroup.scale.x * EARTH_RADIUS;
    const earthPx = earthR * pxPerUnit(this.tmpEarthWorld);
    if (level < 2.02 && this.moonMesh.visible) {
      this.moonMesh.getWorldPosition(tmpA);
      push(tmpA, earthR * 0.27, { id: 'moon_pin', nameKey: 'moon', label: '月球', subLabel: '', targetLevel: 1.8, priority: 9 });
    }
    if (level >= 1.75) {
      if (earthPx < viewportH * 0.2) {
        push(this.tmpEarthWorld, earthR, {
          id: 'solar_pin_earth', nameKey: 'earth', label: SOLAR_PLANET_LABELS.earth.name, subLabel: '点击沿轨道飞近地球',
          targetLevel: 1.5, priority: SOLAR_PLANET_LABELS.earth.priority, bodyId: 'earth', isPrimary: true,
        });
      }
      // 太阳被地球圆面挡在背后（日出一站）时不标「太阳」，免得字落在地球上
      tmpC.copy(this.tmpSunWorld).project(camera);
      tmpD.copy(this.tmpEarthWorld).project(camera);
      const sunBehindEarth = Math.hypot((tmpC.x - tmpD.x) * 0.5 * viewportW, (tmpC.y - tmpD.y) * 0.5 * viewportH) < earthPx;
      if (!sunBehindEarth) push(this.tmpSunWorld, 4.65 * solarWorldScale * sunBodyScale, {
        id: 'solar_pin_sun', nameKey: 'sun', label: '太阳', subLabel: '点击查读太阳经文', targetLevel: 2.45, priority: 9, bodyId: 'sun', isBelow: true,
      });
      for (const p of this.solarRenderer.getPlanetWorldPositions()) {
        if (p.id === 'earth') continue;
        const meta = SOLAR_PLANET_LABELS[p.id];
        push(p.worldPos, p.radius * solarWorldScale, {
          id: `solar_pin_${p.id}`, nameKey: p.id, label: meta.name, subLabel: meta.sub, targetLevel: 2.45, priority: meta.priority, bodyId: p.id,
        });
      }
      const rig = this.flightRig;
      if (rig && rig.weight > 0.3 && level > 1.985 && level < 2.1) {
        push(rig.beltWorld, 0, { id: 'belt_pin', nameKey: 'belt', label: '小行星带', subLabel: '', targetLevel: 2.04, priority: 7, widthPx: 72 });
      }
    }
  }

  // 银河：太阳系所在的位置（猎户臂）与银河系中心
  if (level >= 2.6 && level < 3.9) {
    tmpA.copy(this.milkyWayRenderer.solarAnchorLocal).applyMatrix4(this.milkyWayRenderer.group.matrixWorld);
    push(tmpA, 0, {
      id: 'solar_arm_pin', nameKey: 'solarSystem', label: '太阳系', subLabel: '猎户座旋臂 · 距银心约 2.6 万光年 · 点击进入太阳系',
      targetLevel: 2.45, priority: 20, isPrimary: true, widthPx: 96,
    });
    if (level >= 2.95) {
      tmpB.setFromMatrixPosition(this.milkyWayRenderer.group.matrixWorld);
      push(tmpB, 0, { id: 'galactic_center_pin', nameKey: 'galacticCenter', label: '银河系中心', subLabel: '', targetLevel: 3.45, priority: 12, isBelow: true, gapPx: 12, widthPx: 96 });
    }
  }

  // 银河系之外：银河系自己，和本星系群里画出来的四个星系
  this.flightRig?.deepLabels(level, this.deepRoot, push);
  if (level >= 3.3 && level < 5.0) {
    const localVis = smooth01(3.3, 3.5, level) * (1 - smooth01(4.6, 4.95, level));
    if (level >= 3.7) {
      tmpA.setFromMatrixPosition(this.milkyWayRenderer.group.matrixWorld);
      const mwR = 24;
      push(tmpA, mwR * 0.5, { id: 'milky_way_pin', nameKey: 'milkyWay', label: '银河系', subLabel: '点击返回我们的星系', targetLevel: 3.45, priority: 18, alpha: localVis, widthPx: 80 });
    }
    for (const g of LOCAL_GROUP) {
      tmpB.set(g.pos[0], g.pos[1], g.pos[2]).applyMatrix4(this.deepCosmos.localGroup.matrixWorld);
      push(tmpB, g.radius * 0.42, {
        id: `galaxy_pin_${g.id}`, nameKey: g.id, label: g.id, subLabel: '', targetLevel: 4.25,
        priority: g.id === 'andromeda' ? 16 : g.id === 'triangulum' ? 11 : 8, alpha: localVis, widthPx: 120,
      });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const placed: Candidate[] = [];
  for (const c of candidates) {
    if (placed.length >= MAX_LABELS) break;
    const overlaps = placed.some((p) => Math.abs(p.x - c.x) < (p.widthPx + c.widthPx) * 0.5 && Math.abs(p.y - c.y) < 24);
    if (overlaps && !c.isSelected) continue;
    placed.push(c);
  }
  return placed.map(({ priority: _priority, widthPx: _widthPx, ...pin }) => pin);
}
