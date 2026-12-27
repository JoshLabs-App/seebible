import { useEffect, useState } from 'preact/hooks';

/** 按需动态加载组件与关联样式的通用 Hook，首次激活前零网络请求 */
export function useLazyModule<T>(active: boolean, loader: () => Promise<T>): T | null {
  const [loaded, setLoaded] = useState<T | null>(null);
  useEffect(() => {
    if (!active || loaded) return;
    let alive = true;
    void loader().then((mod) => {
      if (alive) setLoaded(() => mod);
    });
    return () => {
      alive = false;
    };
  }, [active, loaded]);
  return loaded;
}
