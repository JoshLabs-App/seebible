import type { MiniDioramaRenderer } from '../MiniDioramaRenderer';
import * as THREE from 'three';
import type { ChapterCartridge } from '../../cartridges/types';
import { buildExtraDioramaScene, type ExtraDioramaSceneId } from '../ExtraDioramaScenes';

/** 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） */

export function buildExtraScene(this: MiniDioramaRenderer, kind: ExtraDioramaSceneId, cartridge: ChapterCartridge): void {
  const groundGeo = new THREE.PlaneGeometry(54, 54, 48, 48);
  groundGeo.rotateX(-Math.PI * 0.5);
  const pos = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleElevation(x, z);
    pos.setY(i, y);

    if (kind === 'carmel' && y < -0.6) {
      col.copy(this.palette.waterShallow).lerp(this.palette.rockSand, 0.35);
    } else if (y > 2.2) {
      col.copy(this.palette.rockOchre).lerp(this.palette.rockCrest, 0.48);
    } else if (y > 0.4) {
      col.copy(this.palette.lush).lerp(this.palette.rockOchre, 0.42);
    } else {
      col.copy(this.palette.rockDeep).lerp(this.palette.lush, 0.35);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  this.rootGroup.add(groundMesh);
  this.disposables.push(groundGeo, groundMat);

  const { update } = buildExtraDioramaScene(
    kind,
    this.rootGroup,
    {
      rockDeep: this.palette.rockDeep,
      rockOchre: this.palette.rockOchre,
      rockCrest: this.palette.rockCrest,
      altarStone: this.palette.altarStone,
      lush: this.palette.lush,
      waterDeep: this.palette.waterDeep,
      cosmicGold: this.palette.cosmicGold,
      skyTop: this.palette.skyTop,
    },
    (url, x, z, h, aspect) => {
      const sp = this.loadGroundedSprite(url, h * aspect, h);
      sp.position.set(x, this.sampleElevation(x, z), z);
      this.rootGroup.add(sp);
    },
    (x, z) => this.sampleElevation(x, z),
  );
  this.extraSceneUpdater = update;
  void cartridge;
}

export function addOliveGrove(this: MiniDioramaRenderer, spots: Array<[number, number, number]>, parent?: THREE.Object3D): void {
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 0.72, 6);
  trunkGeo.translate(0, 0.36, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: this.palette.rockDeep });
  const crownGeo = new THREE.DodecahedronGeometry(0.68, 1);
  crownGeo.scale(1.15, 0.74, 1.15);
  crownGeo.translate(0, 1.02, 0);
  const crownMat = new THREE.MeshLambertMaterial({ color: this.palette.lush });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  spots.forEach(([x, z, s], idx) => {
    const y = this.sampleElevation(x, z);
    // 橄榄树高按真实自然比例控制在人高至一层石屋之间，绝不遮盖或压倒宏伟圣殿与会堂
    const treeScale = s * 0.78;
    pos.set(x, y - 0.04, z);
    quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), idx * 1.37);
    scl.set(treeScale, treeScale * (0.9 + (idx % 3) * 0.08), treeScale);
    mat4.compose(pos, quat, scl);
    trunks.setMatrixAt(idx, mat4);
    crowns.setMatrixAt(idx, mat4);
  });
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  (parent ?? this.rootGroup).add(trunks, crowns);
  this.disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);
}

export function createWaterPlane(this: MiniDioramaRenderer, size: number, yPos: number, shoreSlopeMode: 'galilee' | 'open'): void {
  const waterGeo = new THREE.PlaneGeometry(size, size, 84, 84);
  waterGeo.rotateX(-Math.PI * 0.5);
  this.waterUniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uDeep: { value: this.palette.waterDeep.clone() },
    uShallow: { value: this.palette.waterShallow.clone() },
    uFoam: { value: this.palette.waterFoam.clone() },
  };
  const isGalilee = shoreSlopeMode === 'galilee';
  const waterMat = new THREE.ShaderMaterial({
    uniforms: this.waterUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      uniform float uStorm;
      varying vec3 vWorldPos;
      varying float vCrest;
      void main() {
        vec3 p = position;
        float amp = mix(0.045, 0.46, uStorm);
        float spd = mix(1.05, 3.2, uStorm);
        float w1 = sin(p.x * 0.42 + uTime * spd) * cos(p.z * 0.34 - uTime * spd * 0.85);
        float w2 = sin((p.x * 0.72 - p.z * 0.56) + uTime * spd * 1.45) * 0.55;
        float h = (w1 + w2) * amp;
        p.y += h;
        vCrest = clamp((h / max(0.05, amp)) * 0.5 + 0.5, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStorm;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec3 vWorldPos;
      varying float vCrest;
      void main() {
        float distShore = ${
          isGalilee
            ? 'clamp((vWorldPos.x * 0.68 + vWorldPos.z * 0.78 + 8.5) / 14.0, 0.0, 1.0)'
            : 'clamp(length(vWorldPos.xz) / 22.0, 0.0, 1.0)'
        };
        vec3 baseCol = mix(uShallow, uDeep, distShore);
        baseCol = mix(baseCol, uDeep * 0.58, uStorm * 0.65);
        float shimmer = sin(vWorldPos.x * 1.5 + uTime * 1.7) * cos(vWorldPos.z * 1.4 - uTime * 1.3);
        float foamMask = smoothstep(0.68, 0.94, vCrest) * mix(0.2, 0.88, uStorm);
        float shoreFoam = (1.0 - smoothstep(0.0, 0.16, distShore)) * (0.4 + 0.22 * shimmer);
        vec3 col = mix(baseCol, uFoam, clamp(foamMask + shoreFoam * 0.5, 0.0, 0.92));
        col += uFoam * max(0.0, shimmer) * (1.0 - uStorm) * 0.08;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = yPos;
  this.rootGroup.add(waterMesh);
  this.disposables.push(waterGeo, waterMat);
}

export function update(this: MiniDioramaRenderer, elapsedSec: number, dtSec: number, cameraTheta: number): void {
  for (const h of this.billboardHolders) {
    h.rotation.y = cameraTheta;
  }
  if (this.waterUniforms) {
    this.waterUniforms.uTime.value = elapsedSec;
  }

  if (this.activeKind === 'moriah' || this.activeKind === 'carmel' || this.activeKind === 'calvary') {
    this.extraSceneUpdater?.(elapsedSec);
    return;
  }

  if (this.activeKind === 'creation') {
    const d = this.creationDay;
    // 严格受造时序可见性控制（绝不允许未受造之物提前出现！）
    if (this.creationFirstLightMesh) {
      this.creationFirstLightMesh.visible = d >= 1 && d < 4;
      this.creationFirstLightMesh.material.opacity = d >= 1 && d < 4 ? 0.65 + 0.15 * Math.sin(elapsedSec * 1.6) : 0;
    }
    if (this.creationLandGroup) {
      this.creationLandGroup.visible = d >= 3;
    }
    if (this.creationFloraGroup) {
      this.creationFloraGroup.visible = d >= 3;
    }
    if (this.creationLuminariesGroup) {
      this.creationLuminariesGroup.visible = d >= 4;
      this.creationLuminariesGroup.rotation.y = elapsedSec * 0.03;
    }
    if (this.creationBirdsGroup) {
      this.creationBirdsGroup.visible = d >= 5;
      this.creationBirdsGroup.rotation.y = elapsedSec * 0.42;
    }

    const bgTarget =
      d === 0
        ? this.palette.cosmicAbyss
        : d === 1
          ? this.palette.rockDeep
          : d === 2
            ? this.palette.cosmicAtmo
            : this.palette.skyTop;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(bgTarget, 1 - Math.exp(-3.5 * dtSec));
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.scene.background as THREE.Color);
      this.scene.fog.density = d === 0 ? 0.018 : 0.0085;
    }
    this.sunLight.intensity = d === 0 ? 0.12 : d === 1 ? 0.82 : d === 2 ? 1.15 : 1.65;
    this.hemiLight.intensity = d === 0 ? 0.14 : d === 1 ? 0.65 : 1.18;
    return;
  }

  if (this.activeKind === 'exodus') {
    const targetFire = this.exodusNightFire ? 1 : 0;
    this.exodusFireBlend += (targetFire - this.exodusFireBlend) * (1 - Math.exp(-3.2 * dtSec));
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.palette.skyTop).lerp(this.palette.cosmicAbyss, this.exodusFireBlend * 0.9);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.palette.fog).lerp(this.palette.cosmicAbyss, this.exodusFireBlend * 0.85);
    }
    this.sunLight.intensity = THREE.MathUtils.lerp(1.75, 0.25, this.exodusFireBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.2, 0.36, this.exodusFireBlend);
    this.accentPointLight.intensity = this.exodusFireBlend * (3.6 + Math.sin(elapsedSec * 5.2) * 0.45);

    this.pillarMeshes.forEach((seg, idx) => {
      seg.material.color
        .copy(this.palette.altarStone)
        .lerp(this.palette.cosmicGold, this.exodusFireBlend);
      seg.material.emissiveIntensity =
        0.08 + this.exodusFireBlend * (0.95 + Math.sin(elapsedSec * 4.0 + idx) * 0.22);
      seg.position.x = -1.5 + Math.sin(elapsedSec * 0.9 + idx * 0.7) * 0.18;
    });

    if (this.mosesHolder && this.mosesCurve) {
      const pt = this.mosesCurve.getPointAt(Math.max(0.05, Math.min(0.95, this.mosesProgress)));
      this.mosesHolder.position.set(pt.x, this.sampleExodusHeight(pt.x, pt.z), pt.z);
    }
    return;
  }

  if (this.activeKind === 'kingdom') {
    const targetGlory = this.templeGloryOn ? 1 : 0;
    this.templeGloryBlend += (targetGlory - this.templeGloryBlend) * (1 - Math.exp(-2.8 * dtSec));
    if (this.arkHolder && this.arkCurve) {
      const pt = this.arkCurve.getPointAt(Math.max(0.04, Math.min(0.96, this.arkProgress)));
      this.arkHolder.position.set(pt.x, this.sampleKingdomHeight(pt.x, pt.z), pt.z);
    }
    if (this.gloryCloudGroup) {
      this.gloryCloudGroup.visible = this.templeGloryBlend > 0.02;
      this.gloryCloudGroup.position.y = Math.sin(elapsedSec * 0.8) * 0.22;
      this.gloryCloudGroup.children.forEach((ch) => {
        const m = (ch as THREE.Mesh).material as THREE.MeshLambertMaterial;
        m.opacity = this.templeGloryBlend * 0.68;
      });
    }
    this.accentPointLight.intensity = this.templeGloryBlend * 2.8;
    return;
  }

  if (this.activeKind === 'galilee') {
    const stormEase = 1 - Math.exp(-3.4 * dtSec);
    this.stormIntensity += (this.targetStormIntensity - this.stormIntensity) * stormEase;
    if (this.waterUniforms) {
      this.waterUniforms.uStorm.value = this.stormIntensity;
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.palette.skyTop).lerp(this.palette.waterDeep, this.stormIntensity * 0.72);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.palette.fog).lerp(this.palette.waterDeep, this.stormIntensity * 0.68);
      this.scene.fog.density = 0.0085 + this.stormIntensity * 0.011;
    }
    this.sunLight.intensity = 1.65 - this.stormIntensity * 0.85;

    if (this.boatHolder && this.boatCurve) {
      this.boatProgress +=
        (this.targetBoatProgress - this.boatProgress) * (1 - Math.exp(-4.5 * dtSec));
      const pt = this.boatCurve.getPointAt(Math.max(0.02, Math.min(0.98, this.boatProgress)));
      const bobAmp = 0.05 + this.stormIntensity * 0.34;
      const bob = Math.sin(elapsedSec * (1.8 + this.stormIntensity * 2.4)) * bobAmp;
      this.boatHolder.position.set(pt.x, 0.14 + bob, pt.z);
      const childMesh = this.boatHolder.children[0];
      if (childMesh) {
        childMesh.rotation.z =
          Math.cos(elapsedSec * (1.5 + this.stormIntensity * 2.8)) *
          (0.025 + this.stormIntensity * 0.16);
      }
    }
    return;
  }

  if (this.activeKind === 'athens') {
    if (this.paulHolder && this.paulCurve) {
      const pt = this.paulCurve.getPointAt(Math.max(0.02, Math.min(0.98, this.paulProgress)));
      this.paulHolder.position.set(pt.x, this.sampleAthensHeight(pt.x, pt.z), pt.z);
    }
    if (this.altarGlowRing) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.8);
      this.altarGlowRing.material.opacity = this.altarFocusActive
        ? 0.55 + pulse * 0.42
        : 0.22 + pulse * 0.15;
      const sc = this.altarFocusActive ? 1.12 + pulse * 0.18 : 1.0;
      this.altarGlowRing.scale.set(sc, sc, 1);
    }
    return;
  }

  if (this.activeKind === 'patmos') {
    const targetDawn = this.patmosLampsLit ? 1 : 0;
    this.patmosDawnBlend += (targetDawn - this.patmosDawnBlend) * (1 - Math.exp(-3.0 * dtSec));
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background
        .copy(this.palette.waterDeep)
        .lerp(this.palette.skyTop, 0.42 + this.patmosDawnBlend * 0.58);
    }
    this.sunLight.intensity = 1.05 + this.patmosDawnBlend * 0.85;
    this.accentPointLight.intensity = 0.6 + this.patmosDawnBlend * 3.2;

    this.patmosFlameMeshes.forEach((f, idx) => {
      const flicker = 0.85 + 0.25 * Math.sin(elapsedSec * 5.2 + idx * 1.1);
      const sc = (0.55 + this.patmosDawnBlend * 0.85) * flicker;
      f.scale.set(sc, sc * 1.35, sc);
      f.material.opacity = 0.35 + this.patmosDawnBlend * 0.65;
    });
  }
}
