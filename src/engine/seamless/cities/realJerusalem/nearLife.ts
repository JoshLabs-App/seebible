/**
 * 真实比例耶路撒冷近景「过日子的人」一次加载（一个异步小包）：
 * - 城中生活场景（D-357）：选址 cityLifeAnchors.ts，构建 ../jerusalemCityLife.ts；
 * - 干活的人（D-349 接 D-358）：选址 workSiteAnchors.ts（避开生活场景），外观与动画沿用 ../jerusalemWorkSites.ts，
 *   整组按 REAL_WORK_SCALE 放大，每个工作点按中心贴地（TerrainGrid.heightAt）。
 */
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { AnchorBuildContext } from '../../typesAndTargets';
import type { CityEraPhase } from '../livingCityTypes';
import { buildJerusalemCityLife, type CityLifeHandle } from '../jerusalemCityLife';
import { buildJerusalemWorkSites, type WorkSitesHandle } from '../jerusalemWorkSites';
import { deriveRealCityLife, lifePhaseForRealEra } from './cityLifeAnchors';
import type { CityLayout } from './cityLayout';
import type { TerrainGrid } from './terrainGrid';
import { deriveRealWorkSites, REAL_WORK_SCALE } from './workSiteAnchors';

export interface RealWorkSitesHandle {
  handle: WorkSitesHandle;
  count: number;
  resnap: (grid: TerrainGrid) => void;
}

export interface RealNearLife {
  life: CityLifeHandle;
  work: RealWorkSitesHandle;
  phase: CityEraPhase;
}

export function buildRealNearLife(ctx: AnchorBuildContext, layout: CityLayout, era: RealJerusalemEra, templeBuilt: boolean): RealNearLife {
  const placed = deriveRealCityLife(layout, era, templeBuilt);
  const life = buildJerusalemCityLife(ctx, placed.map((p) => p.scene));
  life.group.name = `real-jlm-life-${era}`;

  const S = REAL_WORK_SCALE;
  const works = deriveRealWorkSites(layout, era, placed.map((p) => p.rect));
  const handle = buildJerusalemWorkSites(
    ctx,
    works.map((w) => w.spec),
    `real-jlm-work-${era}`,
  );
  handle.group.scale.setScalar(S);
  const work: RealWorkSitesHandle = { handle, count: works.length, resnap: (grid) => handle.resnap((x, z) => grid.heightAt(x * S, z * S) / S) };
  return { life, work, phase: lifePhaseForRealEra(era) };
}
