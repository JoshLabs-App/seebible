import * as THREE from 'three';

export interface EightDirCell {
  /** 0=正前(0°), 1=斜前(45°), 2=正侧(90°), 3=斜后(135°), 4=正后(180°) */
  col: number;
  /** +1 为标准向右朝向，-1 为水平镜像朝左 */
  flipX: number;
}

const ANGLE_T1 = Math.PI / 8;       // 22.5°
const ANGLE_T2 = (Math.PI * 3) / 8; // 67.5°
const ANGLE_T3 = (Math.PI * 5) / 8; // 112.5°
const ANGLE_T4 = (Math.PI * 7) / 8; // 157.5°
const DIR_HYST_RAD = 0.07;          // 约 ±4° 迟滞，防止临界角来回跳向闪烁
const FLIP_HYST_DOT = 0.06;

/**
 * 帝国时代 2 同款 5 角度 + 左右镜像 -> 8 方向格位映射：
 * - moveDir 为单位行进方向（XZ 平面）；
 * - toCam 为从人物中心指向相机的单位向量（XZ 平面）。
 * 当人物迎向镜头跑来时 fwdDot ≈ +1 => col=0 正面；
 * 当人物背对镜头往前跑时 fwdDot ≈ -1 => col=4 背面。
 */
export function computeEightDirCell(
  moveDirX: number,
  moveDirZ: number,
  toCamX: number,
  toCamZ: number,
  prevCell?: EightDirCell,
): EightDirCell {
  const mLen = Math.hypot(moveDirX, moveDirZ);
  const cLen = Math.hypot(toCamX, toCamZ);
  if (mLen < 1e-5 || cLen < 1e-5) {
    return { col: 0, flipX: 1 };
  }
  const fx = moveDirX / mLen;
  const fz = moveDirZ / mLen;
  const cx = toCamX / cLen;
  const cz = toCamZ / cLen;

  // 右手系 XZ 平面右侧向量：R = F × Y = (-fz, 0, fx)
  const fwdDot = Math.max(-1, Math.min(1, fx * cx + fz * cz));
  const rightDot = -fz * cx + fx * cz;
  const angle = Math.acos(fwdDot);

  let col = 0;
  if (angle < ANGLE_T1) col = 0;
  else if (angle < ANGLE_T2) col = 1;
  else if (angle < ANGLE_T3) col = 2;
  else if (angle < ANGLE_T4) col = 3;
  else col = 4;

  if (prevCell !== undefined) {
    const thresholds = [ANGLE_T1, ANGLE_T2, ANGLE_T3, ANGLE_T4];
    if (prevCell.col >= 0 && prevCell.col <= 4 && Math.abs(col - prevCell.col) === 1) {
      const boundary = thresholds[Math.min(col, prevCell.col)];
      if (Math.abs(angle - boundary) < DIR_HYST_RAD) {
        col = prevCell.col;
      }
    }
  }

  // rightDot = dot(moveDir, screenRight)：> 0 表示角色往屏幕右侧前进（图集 45/90/135° 默认朝右，取 +1）；
  // < 0 表示往屏幕左侧前进，需水平镜像 (-1)
  let flipX = col === 0 || col === 4 ? 1 : rightDot < 0 ? -1 : 1;
  if (prevCell !== undefined && col !== 0 && col !== 4 && Math.abs(rightDot) < FLIP_HYST_DOT) {
    flipX = prevCell.flipX;
  }
  return { col, flipX };
}

/**
 * 为 GPU InstancedMesh 注入 per-instance 5 列方向切片 + 可选多行步态帧（animRows）与水平镜像着色器。
 * - aDirCell: vec2(col, flipX)
 * - aAnimRow (当 rows > 1 时启用): float(0..rows-1)，0 为顶行第一帧
 * 保持单兵种 1 个 DrawCall 与完整光照/雾效/透明剔除，边缘内缩 0.3% 杜绝相邻帧采样串色。
 */
export function patchInstancedDirectionalMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial,
  cols: number,
  rows = 1,
): void {
  const safeRows = Math.max(1, Math.floor(rows));
  mat.customProgramCacheKey = () => `instanced-dir-${cols}x${safeRows}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDirCols = { value: cols };
    shader.uniforms.uAnimRows = { value: safeRows };
    const rowAttrDecl = safeRows > 1 ? '\nattribute float aAnimRow;\nvarying float vAnimRow;' : '';
    const rowAttrPass = safeRows > 1 ? '\nvAnimRow = aAnimRow;' : '';
    const rowFragDecl = safeRows > 1 ? '\nvarying float vAnimRow;' : '';
    const rowValueExpr = safeRows > 1 ? 'clamp(floor(vAnimRow + 0.5), 0.0, max(0.0, uAnimRows - 1.0))' : '0.0';

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>\nattribute vec2 aDirCell;\nvarying vec2 vDirCell;${rowAttrDecl}`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvDirCell = aDirCell;${rowAttrPass}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>\nvarying vec2 vDirCell;\nuniform float uDirCols;\nuniform float uAnimRows;${rowFragDecl}`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          float dirLocalX = vDirCell.y < 0.0 ? (1.0 - vMapUv.x) : vMapUv.x;
          float safeLocalX = clamp(dirLocalX, 0.005, 0.995);
          float safeLocalY = clamp(vMapUv.y, 0.005, 0.995);
          float rowFromTop = ${rowValueExpr};
          float dirAtlasV = ((uAnimRows - 1.0 - rowFromTop) + safeLocalY) / max(1.0, uAnimRows);
          vec2 dirAtlasUv = vec2((safeLocalX + vDirCell.x) / max(1.0, uDirCols), dirAtlasV);
          vec4 sampledDiffuseColor = texture2D( map, dirAtlasUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
  mat.needsUpdate = true;
}
