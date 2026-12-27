/**
 * 真实比例耶路撒冷城外农田带选址（纯数据，无 three 依赖，门禁直接加载）（D-350 接入 D-358 新城）：按各时代真实城墙轮廓，在墙外 45–560 米一圈
 * 确定性生成约 22 块 AoE2 式农田（1 单位 = 1 米），避开城墙、城门出入口、城外地标与街道。
 *
 * 方位分配（以城区中心为准）：北面台地以麦田、犁地、麦茬为主；西坡亚麻、菜园；南面汲沦—欣嫩汇流处王园
 * （尼 3:15）以菜园为主；东面橄榄山坡少量休耕与大麦。
 * 人物按 AoE2 惯例放大：整组按 FARM_UNIT 放大（农夫 4 × 1.4 = 5.6 米，与城内行人 PERSON_HEIGHT 一致）。
 */
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { CityEraPhase } from '../livingCityTypes';
import type { CityLayout } from './cityLayout';
import type { FarmFieldKind, FarmFieldSpec } from './farmFields';
import { distToPolygonEdge, makeRng, nearestOnPolyline, pointInPolygon, rectCorners, type XZ } from './geo';

/** 构建器内部 1 单位折合多少米 */
export const FARM_UNIT = 1.4;
const TARGET = 22;
const WALL_GAP = 45;
const MAX_FROM_WALL = 560;
const GRID_LIMIT = 1150;

interface SectorPlan {
  kinds: Array<[FarmFieldKind, string]>;
}

const SECTORS: Record<'n' | 'e' | 's' | 'w', SectorPlan> = {
  n: {
    kinds: [
      ['wheat', '申 8:8 那地有小麦、大麦'],
      ['ploughed', '路 9:62 手扶着犁；申 22:10'],
      ['barley', '得 1:22 收大麦的时候'],
      ['stubble', '利 23:22 不可割尽田角；申 24:19 忘下一捆'],
      ['wheat', '诗 81:16 上好的麦子'],
      ['barley', '赛 28:25 大麦种在定处'],
      ['fallow', '出 23:10–11 第七年要叫地歇息'],
    ],
  },
  e: {
    kinds: [
      ['fallow', '赛 5:2 刨挖园子，捡去石头'],
      ['barley', '得 2:23 直到收完了大麦和小麦'],
    ],
  },
  s: {
    kinds: [
      ['garden', '尼 3:15 王园；王上 21:2 给我作菜园'],
      ['garden', '申 11:10 用脚浇灌如同浇灌菜园'],
      ['flax', '箴 31:13 寻找羊绒和麻'],
      ['wheat', '得 2:3 在收割的人身后拾取麦穗'],
    ],
  },
  w: {
    kinds: [
      ['flax', '书 2:6 摆在房顶上的麻秸'],
      ['barley', '赛 17:5 拾取遗落的穗子'],
      ['ploughed', '赛 28:24–26 耕地撒种'],
      ['garden', '传 2:5 修造园囿'],
      ['stubble', '得 2:7 在捆中拾取打下的穗子'],
    ],
  },
};

function sectorOf(dx: number, dz: number): keyof typeof SECTORS {
  // 本地 z 轴朝南（北为 -z）
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  if (deg < 45 || deg >= 315) return 'n';
  if (deg < 135) return 'e';
  if (deg < 225) return 's';
  return 'w';
}

function eraPhaseOf(era: RealJerusalemEra): CityEraPhase {
  return era === 'herod' || era === 'nehemiah' ? 'second_temple' : 'first_temple';
}

function pointInRect(x: number, z: number, r: { x: number; z: number; w: number; d: number; rot: number }, pad: number): boolean {
  const dx = x - r.x;
  const dz = z - r.z;
  const u = dx * Math.cos(r.rot) + dz * Math.sin(r.rot);
  const v = -dx * Math.sin(r.rot) + dz * Math.cos(r.rot);
  return Math.abs(u) < r.w / 2 + pad && Math.abs(v) < r.d / 2 + pad;
}

/** 按时代布局生成农田数据（米）；纯函数，门禁脚本可直接调用核对 */
export function planFarmBelt(layout: CityLayout, era: RealJerusalemEra): FarmFieldSpec[] {
  const outer = layout.outer;
  const cx = outer.reduce((s, p) => s + p[0], 0) / outer.length;
  const cz = outer.reduce((s, p) => s + p[1], 0) / outer.length;
  const outsideMonuments = layout.monuments.filter((m) => !pointInPolygon(m.x, m.z, outer));
  const rng = makeRng(era.length * 977 + outer.length * 13);
  const placed: Array<{ x: number; z: number; w: number; d: number; rot: number; sector: keyof typeof SECTORS }> = [];

  for (let tries = 0; tries < 9000 && placed.length < TARGET; tries++) {
    const ang = rng() * Math.PI * 2;
    // 先找出该方向上城墙边缘，再往外推 WALL_GAP..MAX_FROM_WALL
    let edgeR = 0;
    for (let r = 0; r < 2000; r += 10) {
      if (!pointInPolygon(cx + Math.cos(ang) * r, cz + Math.sin(ang) * r, outer)) {
        edgeR = r;
        break;
      }
    }
    const w = 38 + rng() * 26;
    const d = 26 + rng() * 18;
    const halfDiag = Math.hypot(w, d) / 2;
    const out = WALL_GAP + halfDiag + Math.pow(rng(), 1.4) * (MAX_FROM_WALL - WALL_GAP);
    const x = cx + Math.cos(ang) * (edgeR + out);
    const z = cz + Math.sin(ang) * (edgeR + out);
    if (Math.abs(x) > GRID_LIMIT - halfDiag || Math.abs(z) > GRID_LIMIT - halfDiag) continue;
    const rot = ang + Math.PI / 2 + (rng() - 0.5) * 0.25;
    const corners: XZ[] = rectCorners(x, z, w, d, 0).map(([px, pz]) => {
      const lx = px - x;
      const lz = pz - z;
      return [x + lx * Math.cos(rot) - lz * Math.sin(rot), z + lx * Math.sin(rot) + lz * Math.cos(rot)];
    });
    const pts: XZ[] = [[x, z], ...corners];
    if (pts.some(([px, pz]) => pointInPolygon(px, pz, outer) || distToPolygonEdge(px, pz, outer) < WALL_GAP)) continue;
    if (layout.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 70 + halfDiag)) continue;
    if (outsideMonuments.some((m) => pts.some(([px, pz]) => pointInPolygon(px, pz, m.footprint)) || distToPolygonEdge(x, z, m.footprint) < halfDiag + 15)) continue;
    if (layout.streets.some((s) => nearestOnPolyline(x, z, s.line).dist < s.width * 0.5 + halfDiag + 6)) continue;
    const cand = { x, z, w, d, rot, sector: sectorOf(x - cx, z - cz) };
    if (placed.some((p) => pts.some(([px, pz]) => pointInRect(px, pz, p, 10)) || pointInRect(p.x, p.z, cand, 10) || Math.hypot(p.x - x, p.z - z) < 30)) continue;
    // 东面橄榄山以橄榄林为主，农田最多 3 块
    if (cand.sector === 'e' && placed.filter((p) => p.sector === 'e').length >= 3) continue;
    placed.push(cand);
  }

  const used: Record<string, number> = { n: 0, e: 0, s: 0, w: 0 };
  const phase = eraPhaseOf(era);
  return placed.map((p, i) => {
    const list = SECTORS[p.sector].kinds;
    const [kind, sourceRef] = list[used[p.sector]++ % list.length];
    return {
      id: `real_farm_${era}_${i}`,
      kind,
      x: p.x,
      z: p.z,
      w: p.w,
      d: p.d,
      rot: p.rot,
      sourceRef,
      certainty: '主流拟定',
      eraPhases: [phase],
    };
  });
}
