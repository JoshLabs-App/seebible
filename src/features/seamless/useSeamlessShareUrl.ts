/**
 * 地址栏实时同步与深链落地（landmark / route / person / era / book / ch / tab）
 * 薄壳：主 chunk 只保留 15 行包装器，全部同步逻辑在 useSeamlessShareUrlImpl 异步 chunk
 * （SeamlessAtlasView chunk 有 44KB gzip 冻结预算，拆出去才不超）
 */

import { useEffect, useRef } from 'preact/hooks';
import type { SeamlessShareUrlState } from './useSeamlessShareUrlImpl';

export function useSeamlessShareUrlSync(getState: () => SeamlessShareUrlState): void {
  const getRef = useRef<(() => SeamlessShareUrlState) | null>(null);
  getRef.current = getState;
  useEffect(() => {
    let alive = true;
    void import('./useSeamlessShareUrlImpl').then((m) => {
      if (alive) m.startShareUrlSync(() => getRef.current?.() ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);
}
