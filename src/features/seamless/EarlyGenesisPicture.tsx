/**
 * 创 2–7 的整幅画面（D-520）：伊甸与洪水前的地方不可考，不落在真实地图上；
 * 原来在地图里搭的小树、小人换成一幅画铺满，人物仍在下方人物栏。
 */
import '../../styles/seamless/early-genesis-picture.css';
import { resolveAssetUrl } from '../../utils/assetUrl';

const GARDEN = '/banners/stages/eden_garden.webp';
const OUTSIDE = '/banners/eras/era_01_creation.webp';

export function EarlyGenesisPicture({ chapter, preFlood }: { chapter: number; preFlood: boolean }) {
  return (
    <>
      <img class="early-genesis-picture" src={resolveAssetUrl(chapter <= 3 ? GARDEN : OUTSIDE)} alt="" draggable={false} />
      <p className="stage-site-note">{preFlood ? '洪水以前 · 地点不可考' : '伊甸位置不可考'}</p>
    </>
  );
}
