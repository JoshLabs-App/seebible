import * as THREE from 'three';
import type { SpecialTerrainProfile } from '../../data/specials/types';
import type { SpecialMoodPalette } from './moodPalette';

export interface SacredAndTerrainParams {
  timeSec: number;
  cloudPillar: number;
  firePillar: number;
  holyBeam: number;
  palette: SpecialMoodPalette;
  pillarAnchor: [number, number, number];
}

export interface SacredAndTerrainRuntime {
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  getTerrainHeight: (x: number, z: number) => number;
  update: (params: SacredAndTerrainParams) => void;
  dispose: () => void;
}

export function computeProfileHeight(profile: SpecialTerrainProfile, x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (profile === 'basin_valley') {
    // 前中景留出造舟/出舟台地，后侧与远周形成连贯稳固的亚拉拉山脊与群峰（第5至6幕山势一脉相承）
    const bowl = Math.max(0, (r - 12) * 0.22);
    const ridgeA = Math.sin(x * 0.095) * Math.cos(z * 0.095) * 2.6;
    const ridgeB = Math.sin(x * 0.21 - z * 0.16) * 0.95;
    const araratPeak = Math.exp(-((x - 1.5) ** 2 + (z + 18) ** 2) / 145) * 9.2;
    const shoulder = Math.exp(-(x ** 2 + (z + 6) ** 2) / 72) * 1.4;
    const flatCore = 1 - THREE.MathUtils.smoothstep(r, 4.5, 13.5);
    const raw = bowl + ridgeA + ridgeB + araratPeak + shoulder - 1.6;
    return Math.min(12.2, THREE.MathUtils.lerp(raw, 0.25, flatCore * 0.88));
  }
  if (profile === 'redsea_gulf') {
    // 无边大海尺度：两岸相距 368m (x=-108 西岸 至 x=+260 东岸)，中间干地大道宽 36m (|z|<=18.0)
    const bankSlopeWest = x < -108 ? Math.min(7.5, (-108 - x) * 0.10) : 0;
    const bankSlopeEast = x > 260 ? Math.min(8.5, (x - 260) * 0.14) : 0;
    const inCorridor = Math.abs(z) <= 18.0 && x >= -112.0 && x <= 264.0;
    const seabed = inCorridor ? -0.20 : -6.5;
    const dunes = Math.sin(x * 0.09 + z * 0.08) * 0.45;
    return Math.max(-6.8, bankSlopeWest + bankSlopeEast + (x >= -108 && x <= 260 ? seabed : 0) + dunes * 0.35);
  }
  // galilee_basin：中间阔湖，四周 22m 外玄武岩高地环抱
  const shoreDist = Math.max(0, r - 22);
  const hills = Math.pow(shoreDist * 0.13, 1.32) + Math.sin(x * 0.1) * Math.cos(z * 0.1) * 1.6;
  return r < 21 ? -3.4 : hills - 1.0;
}

const PILLAR_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PILLAR_FRAG = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uMode;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float edge = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float softEdge = pow(clamp(edge, 0.0, 1.0), 1.45);
    float verticalFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float swirl = sin(vUv.y * 14.0 - uTime * (uMode > 0.5 ? 3.8 : 1.5) + vUv.x * 12.566) * 0.5 + 0.5;
    vec3 col = mix(uOuterColor, uCoreColor, clamp(softEdge * 0.75 + swirl * 0.35, 0.0, 1.0));
    float alpha = softEdge * verticalFade * (0.72 + 0.28 * swirl) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createSacredAndTerrainPrimitive(
  profile: SpecialTerrainProfile,
): SacredAndTerrainRuntime {
  const group = new THREE.Group();
  group.name = 'spectacle-terrain-sacred';

  const terrainGeo =
    profile === 'redsea_gulf'
      ? new THREE.PlaneGeometry(660, 480, 148, 112)
      : new THREE.PlaneGeometry(160, 160, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  if (profile === 'redsea_gulf') {
    terrainGeo.translate(76, 0, 0); // 覆盖 x ∈ [-254, +406]
  }
  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, computeProfileHeight(profile, x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    roughness: 0.90,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'terrain-dem';
  group.add(terrainMesh);

  // 神圣柱体原语组（零造像：云柱、柔和火柱、天光柱）
  const sacredGroup = new THREE.Group();
  sacredGroup.name = 'sacred-phenomena';

  const cloudUniforms = {
    uCoreColor: { value: new THREE.Color() },
    uOuterColor: { value: new THREE.Color() },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uMode: { value: 0 },
  };
  const cloudGeo = new THREE.CylinderGeometry(2.1, 3.0, 24, 24, 8, true);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: PILLAR_VERT,
    fragmentShader: PILLAR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.position.y = 12;
  cloudMesh.name = 'cloud-pillar';
  sacredGroup.add(cloudMesh);

  const fireUniforms = {
    uCoreColor: { value: new THREE.Color() },
    uOuterColor: { value: new THREE.Color() },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uMode: { value: 1 },
  };
  const fireGeo = new THREE.CylinderGeometry(1.4, 2.4, 24, 24, 8, true);
  const fireMat = new THREE.ShaderMaterial({
    uniforms: fireUniforms,
    vertexShader: PILLAR_VERT,
    fragmentShader: PILLAR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fireMesh = new THREE.Mesh(fireGeo, fireMat);
  fireMesh.position.y = 12;
  fireMesh.name = 'fire-pillar';
  sacredGroup.add(fireMesh);

  const fireLight = new THREE.PointLight();
  fireLight.intensity = 0;
  fireLight.distance = 62;
  fireLight.decay = 1.1;
  fireLight.position.set(0, 7, 0);
  sacredGroup.add(fireLight);

  const beamUniforms = {
    uCoreColor: { value: new THREE.Color() },
    uOuterColor: { value: new THREE.Color() },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uMode: { value: 0 },
  };
  const beamGeo = new THREE.ConeGeometry(8.5, 34, 24, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: PILLAR_VERT,
    fragmentShader: PILLAR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 17;
  beamMesh.name = 'holy-beam';
  sacredGroup.add(beamMesh);

  group.add(sacredGroup);

  const update = (p: SacredAndTerrainParams): void => {
    terrainMat.color.copy(p.palette.rock);

    const [ax, , az] = p.pillarAnchor;
    const baseY = computeProfileHeight(profile, ax, az);
    sacredGroup.position.set(ax, Math.max(0, baseY), az);

    cloudMesh.visible = p.cloudPillar > 0.03;
    if (cloudMesh.visible) {
      cloudUniforms.uCoreColor.value.copy(p.palette.foam);
      cloudUniforms.uOuterColor.value.copy(p.palette.hemiSky);
      cloudUniforms.uOpacity.value = p.cloudPillar * 0.72;
      cloudUniforms.uTime.value = p.timeSec;
    }

    fireMesh.visible = p.firePillar > 0.03;
    fireLight.intensity = p.firePillar * 8.5;
    fireLight.color.copy(p.palette.accent);
    if (fireMesh.visible) {
      fireUniforms.uCoreColor.value.copy(p.palette.sun);
      fireUniforms.uOuterColor.value.copy(p.palette.accent);
      fireUniforms.uOpacity.value = p.firePillar * 0.88;
      fireUniforms.uTime.value = p.timeSec;
    }

    beamMesh.visible = p.holyBeam > 0.03;
    if (beamMesh.visible) {
      beamUniforms.uCoreColor.value.copy(p.palette.sun);
      beamUniforms.uOuterColor.value.copy(p.palette.hemiSky);
      beamUniforms.uOpacity.value = p.holyBeam * 0.24;
      beamUniforms.uTime.value = p.timeSec;
    }
  };

  const dispose = (): void => {
    terrainGeo.dispose();
    terrainMat.dispose();
    cloudGeo.dispose();
    cloudMat.dispose();
    fireGeo.dispose();
    fireMat.dispose();
    beamGeo.dispose();
    beamMat.dispose();
  };

  return {
    group,
    terrainMesh,
    getTerrainHeight: (x: number, z: number) => computeProfileHeight(profile, x, z),
    update,
    dispose,
  };
}
