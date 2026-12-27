/**
 * 博物馆单件展品「3D 转着看」小舞台（O-64）：点开才动态加载本模块与 three，关闭即全部释放。
 * 拖动旋转、滚轮 / 双指缩放、默认缓慢自转；相机按模型包围盒自动取景。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface MuseumModelStage {
  dispose: () => void;
}

export function mountMuseumModelStage(
  host: HTMLElement,
  url: string,
  onState: (s: 'loading' | 'ready' | 'failed') => void,
): MuseumModelStage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4a3a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(4, 8, 5);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;
  controls.enablePan = false;
  // 用户一碰就停自转，免得和手势打架
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
  });

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let disposed = false;
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  };

  onState('loading');
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
    url,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);
      scene.add(model);
      const radius = size.length() * 0.5 || 1;
      // 整件都要进画面：竖屏时以较窄的横向视角为准
      const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
      const halfFov = Math.min(halfV, Math.atan(Math.tan(halfV) * camera.aspect));
      const dist = radius / Math.sin(halfFov);
      camera.position.set(0.75, 0.45, 0.75).normalize().multiplyScalar(dist);
      camera.near = dist / 100;
      camera.far = dist * 20;
      camera.updateProjectionMatrix();
      controls.minDistance = radius * 0.5;
      controls.maxDistance = dist * 3;
      controls.target.set(0, 0, 0);
      controls.update();
      onState('ready');
      loop();
    },
    undefined,
    () => !disposed && onState('failed'),
  );

  return {
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
