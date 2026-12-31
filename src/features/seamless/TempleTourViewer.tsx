/**
 * 所罗门圣殿程序化重建导览（第一期）：零 GLB 下载，引擎微包按需加载。
 * 4 站自动行走：院门/祭坛方向 到 圣所入口 到 圣所内 到 幔前。点「下一站」才走，
 * 慢速平移、主体居中、走完即停，不晃不环绕。保守画质：像素比上限 1.5、
 * 阴影关闭、程序化材质无外部贴图；至圣所一组进到幔前才生成。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, PerspectiveCamera, PointLight, Scene, Vector3, WebGLRenderer } from 'three';
import { SfIcon } from '../../components/SfIcons';
import '../../styles/seamless/museum-3d.css';
import '../../styles/seamless/temple-tour.css';

type Grade = '经文写明' | '多数学者如此重建' | '经文有异文';

interface TourStop {
  name: string;
  caption: string;
  grade: Grade;
  ref: string;
  pos: [number, number, number];
  target: [number, number, number];
  zone: 'courtyard' | 'holy' | 'mostHoly';
}

const STOPS: TourStop[] = [
  {
    name: '院门 · 祭坛方向',
    caption: '内院正中是大铜祭坛，长二十肘、宽二十肘、高十肘；右前方是铸成的铜海，立在十二只铜牛背上，海口径十肘。',
    grade: '经文写明',
    ref: '历代志下 4:1–2',
    pos: [99, 15, 30],
    target: [40, 9, -2],
    zone: 'courtyard',
  },
  {
    name: '圣所入口',
    caption: '殿廊前立着两根铜柱，右边的名叫雅斤，左边的名叫波阿斯，柱高十八肘。主殿本身长六十肘、宽二十肘、高三十肘。',
    grade: '经文写明',
    ref: '列王纪上 6:2；7:15–21',
    pos: [54, 12.5, 15],
    target: [14, 13, 0],
    zone: 'courtyard',
  },
  {
    name: '圣所内',
    caption: '圣所长四十肘。两旁各有五个金灯台，北侧摆着陈设饼桌，桌上常摆陈设饼十二个；正前方幔子旁边是金香坛。',
    grade: '经文写明',
    ref: '列王纪上 6:17；7:48–49；利未记 24:5–8',
    pos: [14, 11, 0],
    target: [-34, 9.5, 0],
    zone: 'holy',
  },
  {
    name: '幔前',
    caption: '幔子用蓝色、紫色、朱红色线和细麻织成，上面绣着基路伯。幔子后面是至圣所，长宽高都是二十肘，约柜安放在两个大基路伯的翅膀底下。可以展开幔子，望向至圣所。',
    grade: '经文写明',
    ref: '历代志下 3:14；列王纪上 6:20；8:6–7',
    pos: [-12, 10.5, 0],
    target: [-44, 11, 0],
    zone: 'mostHoly',
  },
];

const WALK_MS = 3200;

export function TempleTourViewer({ onClose }: { onClose: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const builtRef = useRef<{ setVeilOpen?: (open: boolean) => void; setZone?: (z: TourStop['zone']) => void } | null>(null);
  const stopRef = useRef(0);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [stopIdx, setStopIdx] = useState(0);
  const [walking, setWalking] = useState(false);
  const [veilOpen, setVeilOpen] = useState(false);
  const walkToRef = useRef<(idx: number) => void>(() => undefined);

  useEffect(() => {
    let alive = true;
    let cleanup: (() => void) | null = null;
    void (async () => {
      try {
        const engine = await import('../../engine/BiblicalStructures3D');
        if (!alive || !hostRef.current) return;
        const host = hostRef.current;
        const pal = engine.readArchPalette();
        const built = await engine.buildBiblicalStructureAsync('solomon_temple', { palette: pal });
        if (!alive) {
          built.dispose();
          return;
        }
        builtRef.current = built;
        built.setViewMode('cutaway');

        const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(Math.max(300, host.clientWidth), Math.max(260, host.clientHeight));
        renderer.shadowMap.enabled = false;
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        host.innerHTML = '';
        host.appendChild(renderer.domElement);

        const scene = new Scene();
        scene.background = pal.stageBg.clone();
        const camera = new PerspectiveCamera(56, Math.max(300, host.clientWidth) / Math.max(260, host.clientHeight), 0.5, 500);
        scene.add(new HemisphereLight(pal.linen.getHex(), pal.stageFloor.getHex(), 1.65));
        const sun = new DirectionalLight(pal.linen.getHex(), 2.2);
        sun.position.set(60, 90, 60);
        scene.add(sun);
        const inner = new PointLight(pal.goldBright.getHex(), 3.4, 90, 1.2);
        inner.position.set(-10, 12, 0);
        scene.add(inner);
        scene.add(built.group);

        const cur = {
          pos: new Vector3(...STOPS[0].pos),
          target: new Vector3(...STOPS[0].target),
        };
        camera.position.copy(cur.pos);
        camera.lookAt(cur.target);
        built.setZone?.(STOPS[0].zone);

        let anim: { fromPos: Vector3; fromTgt: Vector3; toPos: Vector3; toTgt: Vector3; start: number } | null = null;
        walkToRef.current = (idx: number) => {
          const stop = STOPS[idx];
          anim = {
            fromPos: cur.pos.clone(),
            fromTgt: cur.target.clone(),
            toPos: new Vector3(...stop.pos),
            toTgt: new Vector3(...stop.target),
            start: performance.now(),
          };
          built.setZone?.(stop.zone);
          setWalking(true);
        };

        const ro = new ResizeObserver(() => {
          const w = Math.max(300, host.clientWidth);
          const h = Math.max(260, host.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        ro.observe(host);

        const startTime = performance.now();
        let raf = 0;
        const tick = () => {
          raf = requestAnimationFrame(tick);
          if (anim) {
            const k = Math.min(1, (performance.now() - anim.start) / WALK_MS);
            const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
            cur.pos.lerpVectors(anim.fromPos, anim.toPos, e);
            cur.target.lerpVectors(anim.fromTgt, anim.toTgt, e);
            if (k >= 1) {
              anim = null;
              setWalking(false);
            }
          }
          camera.position.copy(cur.pos);
          camera.lookAt(cur.target);
          built.update((performance.now() - startTime) * 0.001);
          renderer.render(scene, camera);
        };
        tick();
        setState('ready');
        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          built.dispose();
          renderer.dispose();
          builtRef.current = null;
        };
      } catch {
        if (alive) setState('failed');
      }
    })();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      cleanup?.();
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const go = (idx: number) => {
    const next = Math.max(0, Math.min(STOPS.length - 1, idx));
    if (next === stopRef.current) return;
    stopRef.current = next;
    setStopIdx(next);
    walkToRef.current(next);
  };

  const toggleVeil = () => {
    const next = !veilOpen;
    setVeilOpen(next);
    builtRef.current?.setVeilOpen?.(next);
  };

  const stop = STOPS[stopIdx];
  return (
    <div className="museum-3d-layer" role="dialog" aria-label="所罗门圣殿 3D 示意模型">
      <figure>
        <div ref={hostRef} className="museum-3d-stage temple-tour-stage" />
        {state !== 'ready' && <div className="museum-3d-status">{state === 'failed' ? '示意模型暂时打不开' : '正在生成 3D 示意模型…'}</div>}
        <button type="button" className="temple-tour-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={14} />
          <span>返回</span>
        </button>
        <figcaption className="temple-tour-panel">
          <div className="temple-tour-head">
            <strong>
              第 {stopIdx + 1} 站 · {stop.name}
            </strong>
            <span className="temple-tour-grade">{stop.grade}</span>
            <span className="temple-tour-grade">3D 示意模型 · 非精细复原</span>
          </div>
          <span>{stop.caption}</span>
          <span className="temple-tour-ref">{stop.ref} · 尺寸按经文肘制（1 肘约 0.457 米，此换算为多数学者如此重建）</span>
          <div className="temple-tour-actions">
            <button type="button" disabled={stopIdx === 0 || walking} onClick={() => go(stopIdx - 1)}>
              上一站
            </button>
            {stopIdx === STOPS.length - 1 && (
              <button type="button" className="is-primary" onClick={toggleVeil}>
                {veilOpen ? '合上幔子' : '展开幔子'}
              </button>
            )}
            <button type="button" className="is-primary" disabled={stopIdx === STOPS.length - 1 || walking} onClick={() => go(stopIdx + 1)}>
              {walking ? '正在前往…' : '下一站'}
            </button>
          </div>
        </figcaption>
      </figure>
    </div>
  );
}
