/**
 * 立牌坡地落脚高度（运行时与审片共用的单一来源）
 * 立牌是竖直面向镜头的纸片：坡地上取「中心 + 左右两边 + 朝镜头一侧」最高点落脚，
 * 避免上下坡时前方坡面把人下半身吃掉（JOSHUA 2026-12-08）。
 */
export const FOOTPRINT_LIFT = 0.03;

export function footprintGroundY(
  getTerrainHeight: (x: number, z: number) => number,
  x: number,
  z: number,
  halfW: number,
  camX: number,
  camZ: number,
): number {
  let fx = camX - x;
  let fz = camZ - z;
  const len = Math.hypot(fx, fz) || 1;
  fx /= len;
  fz /= len;
  const rx = fz;
  const rz = -fx;
  const front = halfW * 0.7;
  return (
    Math.max(
      getTerrainHeight(x, z),
      getTerrainHeight(x + rx * halfW, z + rz * halfW),
      getTerrainHeight(x - rx * halfW, z - rz * halfW),
      getTerrainHeight(x + fx * front, z + fz * front),
    ) + FOOTPRINT_LIFT
  );
}
