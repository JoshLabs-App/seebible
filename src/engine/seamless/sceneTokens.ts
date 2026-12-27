/**
 * 3D 现场取色（D-353）：永远读白天（light）令牌，独立小模块，只被 3D 现场构建器引用，不进地图主包。
 */
import { readTokenColor } from './typesAndTargets';

let sceneTokenProbe: HTMLElement | null = null;

/**
 * 3D 现场取色（城、村、农田、道具、日光）：永远取白天（light）令牌。
 * AoE2 式现场始终是白天；界面切深色模式时只让地图底图与 UI 变暗，3D 实景不跟着发褐发黑。
 */
export function readSceneTokenColor(varName: string, fallbackVar?: string): string {
  if (typeof document === 'undefined' || !document.body) return readTokenColor(varName, fallbackVar);
  if (!sceneTokenProbe || !sceneTokenProbe.isConnected) {
    sceneTokenProbe = document.createElement('div');
    sceneTokenProbe.setAttribute('data-theme', 'light');
    sceneTokenProbe.setAttribute('aria-hidden', 'true');
    sceneTokenProbe.style.display = 'none';
    document.body.appendChild(sceneTokenProbe);
  }
  const styles = getComputedStyle(sceneTokenProbe);
  const direct = styles.getPropertyValue(varName).trim();
  if (direct) return direct;
  if (fallbackVar) {
    const fb = styles.getPropertyValue(fallbackVar).trim();
    if (fb) return fb;
  }
  return readTokenColor(varName, fallbackVar);
}
