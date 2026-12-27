import * as THREE from 'three';
import { footprintGroundY } from './footprintGround';
import type {
  SpecialChapterSpec,
  SpecialCrowdGroupSpec,
  SpecialEntityPlacementMode,
  SpecialModelAssetSpec,
  SpecialSpriteAssetSpec,
} from '../../data/specials/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { computeEightDirCell, patchInstancedDirectionalMaterial } from './directionalSpriteSheet';
import { buildClosedTebahArkMesh, buildWarhorsePairGroup } from './spectacleModelAddons';

export interface AuditableEntity {
  id: string;
  label: string;
  kind: 'model' | 'sprite' | 'crowd';
  placement: SpecialEntityPlacementMode;
  object: THREE.Object3D;
  visible: boolean;
  draftOffset: number;
  deckHeight: number;
  localForward: THREE.Vector3;
  moveDir: THREE.Vector3 | null;
  chaseSpeed: number;
  hasDirectionalSheet: boolean;
  getBox: () => THREE.Box3;
  /** 坡地落脚采样半宽；0 表示只按中心点贴地 */
  groundHalfW?: number;
}

export interface CastUpdateParams {
  actIndex: number;
  timeSec: number;
  celestialHour: number;
  waterLevel: number;
  stormIntensity: number;
  seaParting: number;
  getTerrainHeight: (x: number, z: number) => number;
  getWaterHeight: (x: number, z: number, waterLevel: number, storm: number, parting: number, timeSec: number) => number;
  camera: THREE.Camera;
  spriteTint: THREE.Color;
  torchColor: THREE.Color;
  dustColor: THREE.Color;
}

export interface CastAndPropsRuntime {
  group: THREE.Group;
  entities: Map<string, AuditableEntity>;
  loadErrors: string[];
  waitReady: () => Promise<void>;
  update: (params: CastUpdateParams) => void;
  dispose: () => void;
}

interface ModelRecord {
  spec: SpecialModelAssetSpec;
  wrapper: THREE.Group;
  entity: AuditableEntity;
  placeholder: THREE.Mesh;
}

interface SpriteRecord {
  spec: SpecialSpriteAssetSpec;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  entity: AuditableEntity;
}

interface CrowdRecord {
  spec: SpecialCrowdGroupSpec;
  mesh: THREE.InstancedMesh;
  mat: THREE.MeshStandardMaterial;
  aspect: number;
  offsets: Array<{ u: number; v: number; phase: number; scale: number }>;
  entity: AuditableEntity;
  dirCols: number;
  dirRows: number;
  dirAttr: THREE.InstancedBufferAttribute | null;
  rowAttr: THREE.InstancedBufferAttribute | null;
  lastAct: number;
  lastYaw: number;
}

const MAX_TORCHES = 900;
const MAX_DUST = 320;

function createTorchGlowTexture(): THREE.DataTexture {
  const size = 48;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ux = (x / (size - 1)) * 2 - 1;
      const vy = (y / (size - 1)) * 2 - 1;
      const d2 = ux * ux + vy * vy;
      const alpha = Math.exp(-d2 * 4.5) * Math.max(0, 1 - d2);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

export function createCastAndPropsPrimitive(spec: SpecialChapterSpec): CastAndPropsRuntime {
  const group = new THREE.Group();
  group.name = 'spectacle-cast-props';

  const entities = new Map<string, AuditableEntity>();
  const loadErrors: string[] = [];
  const pendingPromises: Promise<void>[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  const spritePlaneGeo = new THREE.PlaneGeometry(1, 1);
  spritePlaneGeo.translate(0, 0.5, 0);
  disposables.push(spritePlaneGeo);

  const shadowCircleGeo = new THREE.CircleGeometry(0.45, 16);
  shadowCircleGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowCircleGeo);

  const shadowMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  disposables.push(shadowMat);

  // 夜间百万大军火把星河粒子图层（1 个 DrawCall，零颜色字面量）
  const torchPositions = new Float32Array(MAX_TORCHES * 3);
  const torchGeo = new THREE.BufferGeometry();
  const torchPosAttr = new THREE.BufferAttribute(torchPositions, 3);
  torchGeo.setAttribute('position', torchPosAttr);
  torchGeo.setDrawRange(0, 0);
  const torchTex = createTorchGlowTexture();
  const torchMat = new THREE.PointsMaterial({
    size: 1.55,
    map: torchTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const torchPoints = new THREE.Points(torchGeo, torchMat);
  torchPoints.name = 'march-torch-starfield';
  torchPoints.frustumCulled = false;
  group.add(torchPoints);
  disposables.push(torchGeo, torchTex, torchMat);

  // 追兵战车滚滚扬尘粒子图层（1 个 DrawCall，纯数学柔边雾点，零硬编码颜色）
  const dustPositions = new Float32Array(MAX_DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  const dustPosAttr = new THREE.BufferAttribute(dustPositions, 3);
  dustGeo.setAttribute('position', dustPosAttr);
  dustGeo.setDrawRange(0, 0);
  const dustMat = new THREE.PointsMaterial({
    size: 6.2,
    map: torchTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'chase-dust-plume';
  dustPoints.frustumCulled = false;
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  const modelRecords: ModelRecord[] = [];
  const spriteRecords: SpriteRecord[] = [];
  const crowdRecords: CrowdRecord[] = [];

  const placeholderGeo = new THREE.BoxGeometry(2.4, 1.4, 4.2);
  placeholderGeo.translate(0, 0.7, 0);
  const placeholderMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  disposables.push(placeholderGeo, placeholderMat);

  let gltfLoaderPromise: Promise<{ loadAsync: (url: string) => Promise<{ scene: THREE.Group }> }> | null = null;
  const getGltfLoader = () => {
    if (!gltfLoaderPromise) {
      gltfLoaderPromise = import('three/examples/jsm/loaders/GLTFLoader.js').then(
        ({ GLTFLoader }) => new GLTFLoader(),
      );
    }
    return gltfLoaderPromise;
  };

  // 1. 模型加载（带底边归零归一化）
  for (const mSpec of spec.models) {
    const wrapper = new THREE.Group();
    wrapper.name = `model-${mSpec.id}`;
    wrapper.position.set(...mSpec.position);
    wrapper.rotation.y = mSpec.rotationY ?? 0;

    const placeholder = new THREE.Mesh(placeholderGeo, placeholderMat);
    placeholder.castShadow = true;
    placeholder.receiveShadow = true;
    wrapper.add(placeholder);
    group.add(wrapper);

    const localFwdVec = mSpec.localForward
      ? new THREE.Vector3(...mSpec.localForward).normalize()
      : new THREE.Vector3(1, 0, 0);

    const entity: AuditableEntity = {
      id: mSpec.id,
      label: mSpec.label,
      kind: 'model',
      placement: mSpec.placement,
      object: wrapper,
      visible: true,
      draftOffset: 0,
      deckHeight: 0,
      localForward: localFwdVec,
      moveDir: null,
      chaseSpeed: 0,
      hasDirectionalSheet: false,
      getBox: () => new THREE.Box3().setFromObject(wrapper),
    };
    entities.set(mSpec.id, entity);
    modelRecords.push({ spec: mSpec, wrapper, entity, placeholder });

    if (mSpec.replaceCutawayArk) {
      const root = buildClosedTebahArkMesh(disposables);
      root.scale.setScalar(mSpec.scale);
      wrapper.remove(placeholder);
      wrapper.add(root);
    } else {
      const url = resolveAssetUrl(mSpec.url);
      const p = getGltfLoader()
        .then((loader) => loader.loadAsync(url))
        .then((gltf) => {
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const center = box.getCenter(new THREE.Vector3());
          root.position.set(-center.x * mSpec.scale, -box.min.y * mSpec.scale, -center.z * mSpec.scale);
          root.scale.setScalar(mSpec.scale);
          root.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              disposables.push(mesh.geometry);
              if (Array.isArray(mesh.material)) {
                mesh.material.forEach((mm) => disposables.push(mm));
              } else if (mesh.material) {
                disposables.push(mesh.material);
              }
            }
          });
          wrapper.remove(placeholder);
          wrapper.add(root);
          if (mSpec.attachHorses) {
            const postBox = new THREE.Box3().setFromObject(root);
            const horses = buildWarhorsePairGroup(Math.max(1.2, postBox.max.x - 0.14), disposables);
            wrapper.add(horses);
          }
        })
        .catch((err: unknown) => {
          loadErrors.push(`模型加载失败 ${mSpec.id}: ${String(err)}`);
        });
      pendingPromises.push(p);
    }
  }

  // 2. 人物与走兽立牌
  for (const sSpec of spec.sprites) {
    const mat = new THREE.MeshStandardMaterial({
      transparent: true,
      alphaTest: 0.42,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    disposables.push(mat);

    const pivot = new THREE.Group();
    pivot.name = `sprite-${sSpec.id}`;
    pivot.position.set(...sSpec.position);
    group.add(pivot);

    const mesh = new THREE.Mesh(spritePlaneGeo, mat);
    mesh.name = `sprite-card-${sSpec.id}`;
    mesh.scale.set(sSpec.height * 0.82, sSpec.height, 1);
    mesh.castShadow = true;
    pivot.add(mesh);

    const shadowMesh = new THREE.Mesh(shadowCircleGeo, shadowMat);
    shadowMesh.name = `shadow-${sSpec.id}`;
    shadowMesh.scale.setScalar(sSpec.height * 0.4);
    group.add(shadowMesh);

    const entity: AuditableEntity = {
      id: sSpec.id,
      label: sSpec.label,
      kind: 'sprite',
      placement: sSpec.placement,
      object: pivot,
      visible: true,
      draftOffset: 0,
      deckHeight: sSpec.deckHeight ?? 0,
      localForward: new THREE.Vector3(0, 0, 1),
      moveDir: null,
      chaseSpeed: 0,
      hasDirectionalSheet: Boolean(sSpec.directionalSheet),
      getBox: () => new THREE.Box3().setFromObject(pivot),
    };
    entities.set(sSpec.id, entity);
    spriteRecords.push({ spec: sSpec, pivot, mesh, mat, shadowMesh, entity });

    const url = resolveAssetUrl(sSpec.url);
    const p = texLoader
      .loadAsync(url)
      .then((tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        disposables.push(tex);
        mat.map = tex;
        if (tex.image && tex.image.width && tex.image.height) {
          const aspect = tex.image.width / tex.image.height;
          mesh.scale.set(sSpec.height * aspect, sSpec.height, 1);
        }
        mat.needsUpdate = true;
      })
      .catch((err: unknown) => {
        loadErrors.push(`立牌加载失败 ${sSpec.id}: ${String(err)}`);
      });
    pendingPromises.push(p);
  }

  // 3. GPU InstancedMesh 史诗群体洪流与营帐海（alphaTest 硬裁剪激活 GPU Early-Z，杜绝重叠透明 Overdraw）
  for (const cSpec of spec.crowds) {
    const dirCols = cSpec.directionalSheet?.cols ?? 1;
    const dirRows = Math.max(1, cSpec.directionalSheet?.rows ?? 1);
    const isDirectional = Boolean(cSpec.directionalSheet && dirCols > 1);
    const mat = new THREE.MeshStandardMaterial({
      transparent: false,
      alphaTest: 0.44,
      depthWrite: true,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    if (isDirectional || dirRows > 1) {
      patchInstancedDirectionalMaterial(mat, dirCols, dirRows);
    }
    disposables.push(mat);

    let crowdGeo: THREE.BufferGeometry = spritePlaneGeo;
    let dirAttr: THREE.InstancedBufferAttribute | null = null;
    let rowAttr: THREE.InstancedBufferAttribute | null = null;
    if (isDirectional || dirRows > 1) {
      crowdGeo = spritePlaneGeo.clone();
      const dirArr = new Float32Array(cSpec.count * 2);
      for (let i = 0; i < cSpec.count; i++) {
        dirArr[i * 2] = 0;
        dirArr[i * 2 + 1] = 1;
      }
      dirAttr = new THREE.InstancedBufferAttribute(dirArr, 2);
      dirAttr.setUsage(THREE.DynamicDrawUsage);
      crowdGeo.setAttribute('aDirCell', dirAttr);
      if (dirRows > 1) {
        const rowArr = new Float32Array(cSpec.count);
        for (let i = 0; i < cSpec.count; i++) {
          rowArr[i] = i % dirRows;
        }
        rowAttr = new THREE.InstancedBufferAttribute(rowArr, 1);
        rowAttr.setUsage(THREE.DynamicDrawUsage);
        crowdGeo.setAttribute('aAnimRow', rowAttr);
      }
      disposables.push(crowdGeo);
    }

    const mesh = new THREE.InstancedMesh(crowdGeo, mat, cSpec.count);
    mesh.name = `crowd-${cSpec.id}`;
    mesh.castShadow = cSpec.count <= 80;
    mesh.frustumCulled = false;
    group.add(mesh);

    const offsets: Array<{ u: number; v: number; phase: number; scale: number }> = [];
    for (let i = 0; i < cSpec.count; i++) {
      // 低差异 Halton/黄金比例分布，保证几百上千个实例铺开均匀密实而不扎堆重叠
      const gx = ((i * 0.61803398875) % 1) - 0.5;
      const gzSeed = Math.sin(i * 78.233 + cSpec.id.length * 1.9) * 43758.5453;
      const gz = gzSeed - Math.floor(gzSeed) - 0.5;
      offsets.push({
        u: gx * 2,
        v: gz * 2,
        phase: (i * 0.73) % (Math.PI * 2),
        scale: 0.88 + ((i % 7) * 0.038),
      });
    }

    const entity: AuditableEntity = {
      id: cSpec.id,
      label: cSpec.label,
      kind: 'crowd',
      placement: cSpec.placement,
      object: mesh,
      visible: true,
      draftOffset: 0,
      deckHeight: 0,
      localForward: new THREE.Vector3(0, 0, 1),
      moveDir: null,
      chaseSpeed: 0,
      hasDirectionalSheet: isDirectional,
      getBox: () => new THREE.Box3().setFromObject(mesh),
    };
    entities.set(cSpec.id, entity);
    const rec: CrowdRecord = {
      spec: cSpec,
      mesh,
      mat,
      aspect: 0.78,
      offsets,
      entity,
      dirCols,
      dirRows,
      dirAttr,
      rowAttr,
      lastAct: -1,
      lastYaw: Number.NaN,
    };
    crowdRecords.push(rec);

    const url = resolveAssetUrl(cSpec.directionalSheet ? cSpec.directionalSheet.url : cSpec.url);
    const p = texLoader
      .loadAsync(url)
      .then((tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        disposables.push(tex);
        mat.map = tex;
        if (tex.image && tex.image.width && tex.image.height) {
          const actualRows = tex.image.height >= tex.image.width * 0.55 ? rec.dirRows : 1;
          if (actualRows !== rec.dirRows) {
            rec.dirRows = actualRows;
            if (rec.dirCols > 1 || actualRows > 1) {
              patchInstancedDirectionalMaterial(mat, rec.dirCols, actualRows);
            }
            if (rec.rowAttr && actualRows <= 1) {
              (rec.rowAttr.array as Float32Array).fill(0);
              rec.rowAttr.needsUpdate = true;
            }
          }
          rec.aspect = (tex.image.width / rec.dirCols) / (tex.image.height / actualRows);
        }
        mat.needsUpdate = true;
      })
      .catch((err: unknown) => {
        loadErrors.push(`群像加载失败 ${cSpec.id}: ${String(err)}`);
      });
    pendingPromises.push(p);
  }

  const dummy = new THREE.Object3D();

  const resolveY = (
    placement: SpecialEntityPlacementMode,
    x: number,
    z: number,
    baseY: number,
    p: CastUpdateParams,
    halfW = 0,
  ): number => {
    const terrainY = halfW > 0 ? footprintGroundY(p.getTerrainHeight, x, z, halfW, p.camera.position.x, p.camera.position.z) : p.getTerrainHeight(x, z);
    if (placement === 'air') return Math.max(terrainY + 4, p.waterLevel + 4, baseY);
    if (placement === 'float') {
      const waterY = p.getWaterHeight(x, z, p.waterLevel, p.stormIntensity, p.seaParting, p.timeSec);
      return Math.max(terrainY, waterY);
    }
    return terrainY;
  };

  const computeChasePhase = (timeSec: number, speed: number): number => {
    if (speed <= 0) return 1;
    // 无头定格快照 (timeSec < 0.05) 停在最具张力的 65% 冲锋半途，实时播放则循环奔袭逼近
    if (timeSec < 0.05) return 0.65;
    return (0.65 + timeSec * speed) % 1.0;
  };

  const update = (p: CastUpdateParams): void => {
    const camPos = p.camera.position;
    let dustCursor = 0;

    const emitDust = (x: number, y: number, z: number, count: number, spread: number, seed: number) => {
      for (let i = 0; i < count && dustCursor < MAX_DUST; i++) {
        const s1 = Math.sin((i + seed) * 19.31 + p.timeSec * 1.4);
        const s2 = Math.cos((i + seed) * 37.7 + p.timeSec * 0.9);
        const backDist = 1.8 + ((i * 0.618 + p.timeSec * 0.45) % 1) * spread * 1.6;
        dustPositions[dustCursor * 3] = x - backDist;
        dustPositions[dustCursor * 3 + 1] = y + 0.6 + ((i % 6) * 0.42) + Math.abs(s2) * 0.8;
        dustPositions[dustCursor * 3 + 2] = z + s1 * spread * 0.7;
        dustCursor++;
      }
    };

    for (const rec of modelRecords) {
      const override = rec.spec.actPositions?.[p.actIndex];
      const vis =
        override?.visible !== undefined ? override.visible : rec.spec.visibleInActs.includes(p.actIndex);
      rec.wrapper.visible = vis;
      rec.entity.visible = vis;
      if (!vis) continue;

      const baseTarget = override?.position ?? rec.spec.position;
      let px = baseTarget[0];
      const py = baseTarget[1];
      let pz = baseTarget[2];
      let yaw = override?.rotationY ?? rec.spec.rotationY ?? 0;

      if (override?.chaseFrom) {
        const dx = baseTarget[0] - override.chaseFrom[0];
        const dz = baseTarget[2] - override.chaseFrom[2];
        const dist = Math.hypot(dx, dz);
        const speed = override.chaseSpeed ?? 0.14;
        const k = computeChasePhase(p.timeSec, speed);
        px = THREE.MathUtils.lerp(override.chaseFrom[0], baseTarget[0], k);
        pz = THREE.MathUtils.lerp(override.chaseFrom[2], baseTarget[2], k);

        if (dist > 0.05) {
          const dir = new THREE.Vector3(dx / dist, 0, dz / dist);
          rec.entity.moveDir = dir;
          rec.entity.chaseSpeed = speed;
          if (rec.spec.autoAlignHeading !== false) {
            const lf = rec.entity.localForward;
            const localYaw = Math.atan2(-lf.z, lf.x);
            const moveYaw = Math.atan2(-dir.z, dir.x);
            const offsetYaw = override.rotationY ?? 0;
            yaw = moveYaw - localYaw + offsetYaw;
          }
        } else {
          rec.entity.moveDir = null;
          rec.entity.chaseSpeed = 0;
        }
      } else {
        rec.entity.moveDir = null;
        rec.entity.chaseSpeed = 0;
      }

      const y = resolveY(rec.spec.placement, px, pz, py, p);
      rec.wrapper.position.set(px, y, pz);
      rec.wrapper.rotation.y = yaw;

      if (override?.dustTrail) {
        emitDust(px, y, pz, 42, 5.2, px * 0.3);
      }

      if (rec.spec.placement === 'float') {
        const terrainY = p.getTerrainHeight(px, pz);
        const waterY = p.getWaterHeight(px, pz, p.waterLevel, p.stormIntensity, p.seaParting, p.timeSec);
        const isFloating = waterY > terrainY + 0.08;
        const rockFactor = isFloating ? 0.02 + p.stormIntensity * 0.07 : 0;
        rec.wrapper.rotation.x = Math.sin(p.timeSec * 1.9 + px) * rockFactor;
        rec.wrapper.rotation.z = Math.cos(p.timeSec * 1.5 + pz) * rockFactor * 1.1;
      } else {
        rec.wrapper.rotation.x = override?.chaseFrom && p.timeSec > 0.05 ? Math.sin(p.timeSec * 12 + px) * 0.025 : 0;
        rec.wrapper.rotation.z = 0;
      }
    }

    for (const rec of spriteRecords) {
      const override = rec.spec.actPositions?.[p.actIndex];
      const vis =
        override?.visible !== undefined ? override.visible : rec.spec.visibleInActs.includes(p.actIndex);
      rec.pivot.visible = vis;
      rec.shadowMesh.visible = vis && rec.spec.placement === 'ground';
      rec.entity.visible = vis;
      if (!vis) continue;

      const baseTarget = override?.position ?? rec.spec.position;
      let px = baseTarget[0];
      const py = baseTarget[1];
      let pz = baseTarget[2];
      if (override?.chaseFrom) {
        const k = computeChasePhase(p.timeSec, override.chaseSpeed ?? 0.14);
        px = THREE.MathUtils.lerp(override.chaseFrom[0], baseTarget[0], k);
        pz = THREE.MathUtils.lerp(override.chaseFrom[2], baseTarget[2], k);
      }
      const deckH = override?.deckHeight ?? rec.spec.deckHeight ?? 0;
      rec.entity.deckHeight = deckH;
      const halfW = rec.spec.placement === 'ground' && deckH === 0 ? Math.abs(rec.mesh.scale.x) * 0.45 : 0;
      rec.entity.groundHalfW = halfW;
      const y = resolveY(rec.spec.placement, px, pz, py, p, halfW) + deckH;
      rec.pivot.position.set(px, y, pz);
      rec.pivot.lookAt(camPos.x, y, camPos.z);

      const pose = override?.pose ?? rec.spec.pose ?? 'stand';
      if (pose === 'recline') {
        rec.mesh.rotation.z = Math.PI * 0.43;
        rec.mesh.position.set(rec.spec.height * 0.36, 0.16, 0);
      } else {
        rec.mesh.rotation.z = 0;
        rec.mesh.position.set(0, 0, 0);
      }

      rec.mat.color.copy(p.spriteTint).multiplyScalar(1.18);
      rec.shadowMesh.position.set(px, y + 0.04, pz);
    }

    const isNight = p.celestialHour >= 18.5 || p.celestialHour <= 5.8;
    let torchCursor = 0;

    for (const rec of crowdRecords) {
      const override = rec.spec.actCenters?.[p.actIndex];
      const vis =
        override?.visible !== undefined ? override.visible : rec.spec.visibleInActs.includes(p.actIndex);
      rec.mesh.visible = vis;
      rec.entity.visible = vis;
      if (!vis) continue;

      const baseCenter = override?.center ?? rec.spec.center;
      let cx = baseCenter[0];
      const cy = baseCenter[1];
      let cz = baseCenter[2];
      if (override?.chaseFrom) {
        const dx = baseCenter[0] - override.chaseFrom[0];
        const dz = baseCenter[2] - override.chaseFrom[2];
        const dist = Math.hypot(dx, dz);
        rec.entity.moveDir = dist > 0.05 ? new THREE.Vector3(dx / dist, 0, dz / dist) : null;
        rec.entity.chaseSpeed = override.chaseSpeed ?? 0.14;
        const k = computeChasePhase(p.timeSec, rec.entity.chaseSpeed);
        cx = THREE.MathUtils.lerp(override.chaseFrom[0], baseCenter[0], k);
        cz = THREE.MathUtils.lerp(override.chaseFrom[2], baseCenter[2], k);
      } else {
        rec.entity.moveDir = null;
        rec.entity.chaseSpeed = 0;
      }
      if (override?.dustTrail) {
        emitDust(cx, resolveY(rec.spec.placement, cx, cz, cy, p), cz, 86, 9.5, cx * 0.2);
      }
      const sx = override?.spreadX ?? rec.spec.spreadX;
      const sz = override?.spreadZ ?? rec.spec.spreadZ;
      const formation = override?.formation ?? rec.spec.formation ?? 'scatter';
      const flowSpeed = override?.flowSpeed ?? rec.spec.flowSpeed ?? 0;
      const torchGlow = override?.torchGlow ?? rec.spec.torchGlow ?? false;

      if (!override?.chaseFrom && (formation === 'column' || flowSpeed > 0)) {
        rec.entity.moveDir = new THREE.Vector3(1, 0, 0);
      }

      rec.mat.color.copy(p.spriteTint).multiplyScalar(1.12);

      const camYaw = Math.atan2(camPos.x - cx, camPos.z - cz);
      const isStaticCrowd = flowSpeed === 0 && !override?.chaseFrom && !(isNight && torchGlow) && rec.dirRows <= 1;
      if (isStaticCrowd && rec.lastAct === p.actIndex && Math.abs(camYaw - rec.lastYaw) < 0.008) {
        continue;
      }

      const cols = Math.max(4, Math.ceil(Math.sqrt(rec.offsets.length * (sx / Math.max(1, sz)))));
      const rows = Math.max(2, Math.ceil(rec.offsets.length / cols));
      const baseRate = rec.spec.directionalSheet?.strideRate ?? 5.4;
      const isMoving = flowSpeed > 0.05 || Boolean(override?.chaseFrom);
      const strideRate = isMoving ? baseRate : 1.4;

      rec.offsets.forEach((off, idx) => {
        let localX = off.u * sx;
        let localZ = off.v * sz;

        if (formation === 'column') {
          // 蜿蜒前进的宽阔大迁徙长河，沿 X 轴周期滚动行进
          const rawU = (off.u * 0.5 + 0.5) + (flowSpeed * p.timeSec) / Math.max(4, sx * 2);
          const wrappedU = (rawU - Math.floor(rawU) - 0.5) * 2;
          localX = wrappedU * sx;
          const meander = Math.sin((cx + localX) * 0.14) * Math.min(1.4, sz * 0.22);
          localZ = off.v * sz + meander;
        } else if (formation === 'phalanx') {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const nu = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
          const nv = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
          localX = nu * sx + off.u * (sx / cols) * 0.35;
          localZ = nv * sz + off.v * (sz / rows) * 0.35;
        } else if (formation === 'encampment') {
          localX = off.u * sx;
          localZ = off.v * sz + Math.sin(off.u * 5.0) * 1.4;
        }

        const wx = cx + localX;
        const wz = cz + localZ;
        const h = rec.spec.height * off.scale;
        const wy = resolveY(rec.spec.placement, wx, wz, cy, p, rec.spec.placement === 'ground' ? h * rec.aspect * 0.45 : 0);
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, camYaw, 0);
        dummy.scale.set(h * rec.aspect, h, 1);
        dummy.updateMatrix();
        rec.mesh.setMatrixAt(idx, dummy.matrix);

        if (rec.dirAttr) {
          const mv = rec.entity.moveDir;
          const cell = mv
            ? computeEightDirCell(mv.x, mv.z, camPos.x - wx, camPos.z - wz)
            : { col: 0, flipX: 1 };
          rec.dirAttr.setXY(idx, cell.col, cell.flipX);
        }

        if (rec.rowAttr && rec.dirRows > 1) {
          const frame = Math.floor(p.timeSec * strideRate + off.phase * 1.6) % rec.dirRows;
          rec.rowAttr.setX(idx, frame);
        }

        if (isNight && torchGlow && idx % 2 === 0 && torchCursor < MAX_TORCHES) {
          torchPositions[torchCursor * 3] = wx;
          torchPositions[torchCursor * 3 + 1] = wy + h * 1.05 + Math.sin(p.timeSec * 5 + off.phase) * 0.08;
          torchPositions[torchCursor * 3 + 2] = wz;
          torchCursor++;
        }
      });
      rec.mesh.instanceMatrix.needsUpdate = true;
      if (rec.lastAct !== p.actIndex) {
        rec.mesh.computeBoundingBox();
        rec.lastAct = p.actIndex;
      }
      rec.lastYaw = camYaw;
      if (rec.dirAttr) rec.dirAttr.needsUpdate = true;
      if (rec.rowAttr) rec.rowAttr.needsUpdate = true;
    }

    torchPoints.visible = torchCursor > 0;
    if (torchPoints.visible) {
      torchGeo.setDrawRange(0, torchCursor);
      torchPosAttr.needsUpdate = true;
      torchMat.color.copy(p.torchColor);
      torchMat.opacity = 0.78 + Math.sin(p.timeSec * 3.8) * 0.10;
    }

    dustPoints.visible = dustCursor > 0;
    if (dustPoints.visible) {
      dustGeo.setDrawRange(0, dustCursor);
      dustPosAttr.needsUpdate = true;
      dustMat.color.copy(p.dustColor);
      dustMat.opacity = 0.42;
    }
  };

  const dispose = (): void => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    entities,
    loadErrors,
    waitReady: async () => {
      await Promise.all(pendingPromises);
    },
    update,
    dispose,
  };
}
