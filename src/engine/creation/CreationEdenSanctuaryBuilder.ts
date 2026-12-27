/**
 * 《创世记》第 1 章 · 伊甸丰饶园境地景、四道清泉活水、繁花草茵与彩蝶游鱼生态构建器
 *
 * 解决「站在荒山半坡、生态单薄」问题：
 * 1. 柔边有机翡翠园茵草甸基底（自然羽化融入 32m 平缓绿洲地形，零生硬切边）；
 * 2. 园心碧玉活水泉池 + 向四方蜿蜒流淌滋润全园的清澈溪流（实时采样贴合地形）；
 * 3. 260 簇园茵野花点缀 + 36 尾清泉游鱼 + 24 只双翼翩跹彩蝶 + 贴地温润晨雾水汽；
 * 4. 11 类圣经原生态佳美果树香木（无花果、石榴、盛放杏树、橄榄、葡萄藤、椰枣棕、乳香、香柏、古橡、水畔芦苇，严禁堕落后才有的荆棘）
 *    与 18 类海陆空和睦生灵（白鸽、白鹳、鹌鹑、雄鹰、小鹿瞪羚、野山羊、小羊羔与温顺雄狮同处、豹、熊、狐、狼、鸵鸟及牛羊驼驴）。
 *
 * 100% 从 tokens.css 读取色彩令牌，零硬编码色值。
 */

import * as THREE from 'three';

export interface EdenSanctuaryPalette {
  sunCol: THREE.Color;
  lushDeep: THREE.Color;
  lushMid: THREE.Color;
  reedGreen: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterCoast: THREE.Color;
  waterFoam: THREE.Color;
  goldBeam: THREE.Color;
  blossomRose: THREE.Color;
  blossomIvory: THREE.Color;
  butterflyCyan: THREE.Color;
}

export interface EdenSpritePlacement {
  url: string;
  size: number;
  x: number;
  z: number;
  category: 'tree' | 'bird_perched' | 'beast' | 'human';
  roamRadius: number;
  roamSpeed: number;
  bobAmp?: number;
}

interface ButterflyItem {
  holder: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
}

interface StreamFishSeed {
  streamIdx: number;
  progressOffset: number;
  speed: number;
  lateral: number;
  scale: number;
}

export interface EdenSanctuaryGroundRuntime {
  group: THREE.Group;
  sampleTerrain: (getLocalY: (x: number, z: number) => number) => void;
  update: (params: {
    elapsedSec: number;
    floraVis: number;
    seaSkyVis: number;
    beastsVis: number;
    humanVis: number;
    veryGoodVis: number;
  }) => void;
  dispose: () => void;
}

/** 四道从园心活水泉池蜿蜒流出的清澈溪流控制点（局部 x, z 单位） */
const STREAM_PATHS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  // 前溪（西南向）：迎向镜头蜿蜒流过繁花草甸，小鹿白鹳白鸽在溪畔饮水
  [
    [-1.8, 2.2],
    [-4.8, 3.4],
    [-8.6, 4.2],
    [-13.2, 5.8],
    [-18.4, 7.2],
    [-23.5, 8.6],
  ],
  // 东溪：流向石榴与无花果林深处
  [
    [-0.6, 2.1],
    [3.4, 2.6],
    [7.8, 1.8],
    [12.8, 2.9],
    [18.2, 2.1],
    [23.8, 3.0],
  ],
  // 北溪：绕过园心草茵东侧流向远方杏花与香柏林
  [
    [-0.8, 1.2],
    [2.8, -1.8],
    [4.2, -5.8],
    [3.1, -10.6],
    [4.6, -15.8],
    [3.8, -21.5],
  ],
  // 南溪：流向南侧百兽食草绿洲
  [
    [-1.4, 2.8],
    [-0.4, 6.4],
    [1.2, 10.4],
    [0.2, 14.8],
    [1.8, 19.4],
    [1.0, 23.8],
  ],
];

function buildRibbonGeometry(
  pts: ReadonlyArray<[number, number]>,
  halfWidthStart: number,
  halfWidthEnd: number,
  segments = 36,
): { geo: THREE.BufferGeometry; sampleXZ: Array<[number, number]>; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(
    pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  );
  const vertCount = (segments + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];
  const sampleXZ: Array<[number, number]> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const nx = -tan.z;
    const nz = tan.x;
    const hw = THREE.MathUtils.lerp(halfWidthStart, halfWidthEnd, t);

    const lx = pt.x + nx * hw;
    const lz = pt.z + nz * hw;
    const rx = pt.x - nx * hw;
    const rz = pt.z - nz * hw;

    positions[i * 6] = lx;
    positions[i * 6 + 1] = 0.05;
    positions[i * 6 + 2] = lz;
    positions[i * 6 + 3] = rx;
    positions[i * 6 + 4] = 0.05;
    positions[i * 6 + 5] = rz;

    uvs[i * 4] = 0;
    uvs[i * 4 + 1] = t;
    uvs[i * 4 + 2] = 1;
    uvs[i * 4 + 3] = t;

    sampleXZ.push([lx, lz], [rx, rz]);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, sampleXZ, curve };
}

export function createEdenSanctuaryGround(
  palette: EdenSanctuaryPalette,
): EdenSanctuaryGroundRuntime {
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];
  const group = new THREE.Group();

  // 1. 柔边有机翡翠园茵基底（细分网格实时贴合地形，彻底消除生硬圆盘悬空或半坡切割）
  const meadowRadius = 27.5;
  const meadowGeo = new THREE.PlaneGeometry(meadowRadius * 2, meadowRadius * 2, 34, 34);
  meadowGeo.rotateX(-Math.PI * 0.5);
  const meadowBaseXZ: Array<[number, number]> = [];
  const meadowPos = meadowGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < meadowPos.count; i++) {
    meadowBaseXZ.push([meadowPos.getX(i), meadowPos.getZ(i)]);
  }

  const meadowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uVis: { value: 0 },
      uTime: { value: 0 },
      uLushDeep: { value: palette.lushDeep.clone() },
      uLushMid: { value: palette.lushMid.clone() },
      uReed: { value: palette.reedGreen.clone() },
      uSun: { value: palette.sunCol.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uVis;
      uniform float uTime;
      uniform vec3 uLushDeep;
      uniform vec3 uLushMid;
      uniform vec3 uReed;
      uniform vec3 uSun;
      varying vec2 vUv;

      float hash2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float n1 = noise2(p * 4.5);
        float n2 = noise2(p * 11.0 + 3.7);
        float organicR = length(p) + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.07;
        float mask = smoothstep(0.98, 0.36, organicR);
        if (mask < 0.005 || uVis < 0.005) discard;

        // 园心清泉周边更浓翠湿润，外缘向天然河谷草甸柔和过渡
        float gladeGlow = exp(-dot(p, p) * 2.6);
        vec3 baseCol = mix(uReed, uLushMid, smoothstep(0.95, 0.25, organicR));
        baseCol = mix(baseCol, uLushDeep, n1 * 0.48 + gladeGlow * 0.28);
        float dappledLight = smoothstep(0.48, 0.85, noise2(p * 9.5 + vec2(uTime * 0.018, -uTime * 0.014)));
        baseCol = mix(baseCol, uSun, dappledLight * 0.14 + gladeGlow * 0.08);

        gl_FragColor = vec4(baseCol, mask * 0.78 * uVis);
      }
    `,
  });
  const meadowMesh = new THREE.Mesh(meadowGeo, meadowMat);
  meadowMesh.renderOrder = 1;
  group.add(meadowMesh);
  disposables.push(meadowGeo, meadowMat);

  // 2. 园心碧玉活水清泉池（衬在亚当与夏娃身后偏右，让纯净清澈碧水把始祖剪影衬托得一目了然！）
  const poolCenter: [number, number] = [2.2, -0.8];
  const poolGeo = new THREE.PlaneGeometry(10.8, 8.6, 16, 16);
  poolGeo.rotateX(-Math.PI * 0.5);
  const poolPos = poolGeo.getAttribute('position') as THREE.BufferAttribute;
  const poolBaseXZ: Array<[number, number]> = [];
  for (let i = 0; i < poolPos.count; i++) {
    const px = poolPos.getX(i) + poolCenter[0];
    const pz = poolPos.getZ(i) + poolCenter[1];
    poolPos.setX(i, px);
    poolPos.setZ(i, pz);
    poolBaseXZ.push([px, pz]);
  }

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uVis: { value: 0 },
      uTime: { value: 0 },
      uDeep: { value: palette.waterDeep.clone() },
      uShallow: { value: palette.waterShallow.clone() },
      uCoast: { value: palette.waterCoast.clone() },
      uFoam: { value: palette.waterFoam.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uVis;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uCoast;
      uniform vec3 uFoam;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float angle = atan(p.y, p.x);
        float wobble = 0.08 * sin(angle * 3.0 + 0.8) + 0.05 * cos(angle * 5.0 - 0.4);
        float r = length(p * vec2(1.0, 1.08)) + wobble;
        float edge = smoothstep(0.95, 0.62, r);
        if (edge < 0.005 || uVis < 0.005) discard;

        float ripple1 = sin(r * 18.0 - uTime * 1.65) * 0.5 + 0.5;
        float ripple2 = sin(p.x * 11.0 + p.y * 9.0 + uTime * 1.15) * 0.5 + 0.5;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.0, 0.72, r));
        col = mix(col, uCoast, smoothstep(0.52, 0.90, r));
        float sparkle = pow(ripple1 * ripple2, 3.2) * smoothstep(0.92, 0.25, r);
        col = mix(col, uFoam, sparkle * 0.55 + smoothstep(0.76, 0.93, r) * 0.26);

        gl_FragColor = vec4(col, edge * 0.90 * uVis);
      }
    `,
  });
  const poolMesh = new THREE.Mesh(poolGeo, waterMat);
  poolMesh.renderOrder = 2;
  group.add(poolMesh);
  disposables.push(poolGeo, waterMat);

  // 3. 四道蜿蜒清泉溪流（滋润园子四方）
  const streamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uVis: { value: 0 },
      uTime: { value: 0 },
      uDeep: { value: palette.waterDeep.clone() },
      uShallow: { value: palette.waterShallow.clone() },
      uCoast: { value: palette.waterCoast.clone() },
      uFoam: { value: palette.waterFoam.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uVis;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uCoast;
      uniform vec3 uFoam;
      varying vec2 vUv;

      void main() {
        float across = abs(vUv.x - 0.5) * 2.0;
        float bankMask = smoothstep(1.0, 0.42, across);
        float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.80, vUv.y);
        float alpha = bankMask * endFade * 0.86 * uVis;
        if (alpha < 0.005) discard;

        float flow = sin(vUv.y * 32.0 - uTime * 2.1 + across * 3.0) * 0.5 + 0.5;
        vec3 col = mix(uDeep, uShallow, across * 0.72);
        col = mix(col, uCoast, smoothstep(0.45, 0.95, across));
        col = mix(col, uFoam, pow(flow, 4.0) * (1.0 - across) * 0.42);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  disposables.push(streamMat);

  const streamRibbons = STREAM_PATHS.map((pts, idx) => {
    const built = buildRibbonGeometry(pts, idx === 0 ? 1.18 : 0.96, 0.58, 36);
    const mesh = new THREE.Mesh(built.geo, streamMat);
    mesh.renderOrder = 2;
    group.add(mesh);
    disposables.push(built.geo);
    return { ...built, mesh };
  });

  // 4. 园茵野花繁花簇（300 簇：象牙白、暖金、杏粉三色柔和点缀草茵与溪畔，避开泉池中心）
  const flowerCount = 300;
  const flowerGeo = new THREE.CircleGeometry(0.24, 6);
  flowerGeo.rotateX(-Math.PI * 0.5);
  const flowerMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flowerInstanced = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowerInstanced.renderOrder = 3;
  group.add(flowerInstanced);
  disposables.push(flowerGeo, flowerMat);

  const flowerData: Array<{ x: number; z: number; y: number; scale: number; rot: number }> = [];
  const cIvory = palette.blossomIvory.clone();
  const cGold = palette.goldBeam.clone().lerp(palette.sunCol, 0.45);
  const cRose = palette.blossomRose.clone().lerp(palette.blossomIvory, 0.55);

  for (let i = 0; i < flowerCount; i++) {
    const goldenAngle = i * 2.399963;
    let r = 2.4 + Math.sqrt(i / flowerCount) * 21.5;
    let x = Math.cos(goldenAngle) * r;
    let z = Math.sin(goldenAngle) * r;
    // 避开园心活水泉池内部
    const dxPool = x - poolCenter[0];
    const dzPool = z - poolCenter[1];
    if (dxPool * dxPool + dzPool * dzPool < 11.5) {
      r += 3.8;
      x = Math.cos(goldenAngle) * r;
      z = Math.sin(goldenAngle) * r;
    }
    flowerData.push({
      x,
      z,
      y: 0.08,
      scale: 0.72 + (i % 5) * 0.24,
      rot: (i * 1.13) % (Math.PI * 2),
    });
    const col = i % 3 === 0 ? cIvory : i % 3 === 1 ? cGold : cRose;
    flowerInstanced.setColorAt(i, col);
  }
  if (flowerInstanced.instanceColor) flowerInstanced.instanceColor.needsUpdate = true;

  // 5. 园心清泉与四道溪流中的灵动游鱼（36 尾，第五日起显现）
  const streamFishCount = 36;
  const sFishGeo = new THREE.ConeGeometry(0.08, 0.36, 5);
  sFishGeo.rotateZ(-Math.PI * 0.5);
  sFishGeo.scale(1.0, 0.45, 0.32);
  const sFishMat = new THREE.MeshBasicMaterial({
    color: palette.waterFoam.clone().lerp(palette.goldBeam, 0.35),
    transparent: true,
    opacity: 0,
  });
  const sFishInstanced = new THREE.InstancedMesh(sFishGeo, sFishMat, streamFishCount);
  sFishInstanced.renderOrder = 4;
  group.add(sFishInstanced);
  disposables.push(sFishGeo, sFishMat);

  const streamFishSeeds: StreamFishSeed[] = Array.from({ length: streamFishCount }, (_, i) => ({
    streamIdx: i % streamRibbons.length,
    progressOffset: (i / streamFishCount) % 1,
    speed: 0.045 + (i % 4) * 0.012,
    lateral: ((i % 5) - 2) * 0.11,
    scale: 0.75 + (i % 3) * 0.2,
  }));
  const streamBaseY: number[][] = streamRibbons.map((r) => new Array(r.sampleXZ.length / 2).fill(0.07));

  // 6. 24 只双翼翩跹彩蝶（第六日昆虫生态：在杏花、石榴与繁花溪水间飞舞）
  const bfWingGeo = new THREE.BufferGeometry();
  bfWingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0, 0.11,
        0, 0, -0.11,
        0.24, 0.03, 0.14,
        0, 0, -0.11,
        0.24, 0.03, 0.14,
        0.20, 0.02, -0.13,
      ]),
      3,
    ),
  );
  bfWingGeo.computeVertexNormals();
  const bfMats = [
    new THREE.MeshBasicMaterial({
      color: palette.goldBeam.clone().lerp(palette.sunCol, 0.4),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    }),
    new THREE.MeshBasicMaterial({
      color: palette.blossomRose.clone().lerp(palette.blossomIvory, 0.45),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    }),
    new THREE.MeshBasicMaterial({
      color: palette.butterflyCyan.clone().lerp(palette.blossomIvory, 0.35),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    }),
  ];
  disposables.push(bfWingGeo, ...bfMats);

  const butterflies: ButterflyItem[] = Array.from({ length: 24 }, (_, i) => {
    const holder = new THREE.Group();
    const mat = bfMats[i % bfMats.length];
    const leftWing = new THREE.Mesh(bfWingGeo, mat);
    const rightWing = new THREE.Mesh(bfWingGeo, mat);
    rightWing.scale.x = -1;
    holder.add(leftWing, rightWing);
    holder.scale.setScalar(0.95 + (i % 3) * 0.22);
    group.add(holder);
    const ringA = (i / 24) * Math.PI * 2;
    const ringR = 2.8 + (i % 6) * 2.4;
    return {
      holder,
      leftWing,
      rightWing,
      cx: Math.cos(ringA) * ringR,
      cy: 1.05 + (i % 4) * 0.48,
      cz: Math.sin(ringA) * ringR,
      rx: 1.25 + (i % 4) * 0.55,
      rz: 1.05 + (i % 3) * 0.48,
      speed: 0.75 + (i % 5) * 0.14,
      phase: i * 0.83,
    };
  });

  // 7. 贴地温润晨雾水汽（滋润伊甸百果园林）
  const mistGeo = new THREE.PlaneGeometry(34, 34);
  mistGeo.rotateX(-Math.PI * 0.5);
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uVis: { value: 0 },
      uTime: { value: 0 },
      uMist: { value: palette.blossomIvory.clone().lerp(palette.waterFoam, 0.4) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uVis;
      uniform float uTime;
      uniform vec3 uMist;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float soft = smoothstep(0.96, 0.18, r);
        float wisp = sin(p.x * 4.2 + uTime * 0.22) * cos(p.y * 3.8 - uTime * 0.18) * 0.5 + 0.5;
        float alpha = soft * wisp * 0.13 * uVis;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(uMist, alpha);
      }
    `,
  });
  const mistMesh = new THREE.Mesh(mistGeo, mistMat);
  mistMesh.position.y = 0.55;
  mistMesh.renderOrder = 5;
  group.add(mistMesh);
  disposables.push(mistGeo, mistMat);

  const dummy = new THREE.Object3D();

  return {
    group,
    sampleTerrain: (getLocalY) => {
      for (let i = 0; i < meadowBaseXZ.length; i++) {
        const [mx, mz] = meadowBaseXZ[i];
        meadowPos.setY(i, getLocalY(mx, mz) + 0.03);
      }
      meadowPos.needsUpdate = true;

      for (let i = 0; i < poolBaseXZ.length; i++) {
        const [px, pz] = poolBaseXZ[i];
        poolPos.setY(i, getLocalY(px, pz) + 0.06);
      }
      poolPos.needsUpdate = true;

      streamRibbons.forEach((rb, sIdx) => {
        const pos = rb.geo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rb.sampleXZ.length; i++) {
          const [sx, sz] = rb.sampleXZ[i];
          const ly = getLocalY(sx, sz) + 0.055;
          pos.setY(i, ly);
          if (i % 2 === 0) {
            streamBaseY[sIdx][i >> 1] = ly + 0.03;
          }
        }
        pos.needsUpdate = true;
      });

      for (let i = 0; i < flowerData.length; i++) {
        const fd = flowerData[i];
        fd.y = getLocalY(fd.x, fd.z) + 0.065;
        dummy.position.set(fd.x, fd.y, fd.z);
        dummy.rotation.set(0, fd.rot, 0);
        dummy.scale.setScalar(fd.scale);
        dummy.updateMatrix();
        flowerInstanced.setMatrixAt(i, dummy.matrix);
      }
      flowerInstanced.instanceMatrix.needsUpdate = true;

      mistMesh.position.y = getLocalY(0, 0) + 0.58;
    },
    update: ({ elapsedSec, floraVis, seaSkyVis, beastsVis }) => {
      meadowMat.uniforms.uVis.value = floraVis;
      meadowMat.uniforms.uTime.value = elapsedSec;

      waterMat.uniforms.uVis.value = floraVis;
      waterMat.uniforms.uTime.value = elapsedSec;

      streamMat.uniforms.uVis.value = floraVis;
      streamMat.uniforms.uTime.value = elapsedSec;

      flowerMat.opacity = floraVis * 0.92;
      flowerInstanced.visible = floraVis > 0.01;

      mistMat.uniforms.uVis.value = floraVis;
      mistMat.uniforms.uTime.value = elapsedSec;

      // 清泉溪流游鱼（第五日起游动）
      sFishMat.opacity = seaSkyVis * 0.88;
      sFishInstanced.visible = seaSkyVis > 0.01;
      if (sFishInstanced.visible) {
        for (let i = 0; i < streamFishCount; i++) {
          const sf = streamFishSeeds[i];
          const rb = streamRibbons[sf.streamIdx];
          const t = (sf.progressOffset + elapsedSec * sf.speed) % 1;
          const pt = rb.curve.getPoint(t);
          const tan = rb.curve.getTangent(t);
          const segIdx = Math.min(
            streamBaseY[sf.streamIdx].length - 1,
            Math.floor(t * (streamBaseY[sf.streamIdx].length - 1)),
          );
          const nx = -tan.z;
          const nz = tan.x;
          dummy.position.set(
            pt.x + nx * sf.lateral,
            streamBaseY[sf.streamIdx][segIdx],
            pt.z + nz * sf.lateral,
          );
          dummy.rotation.set(0, Math.atan2(-tan.z, tan.x), 0);
          dummy.scale.setScalar(sf.scale * seaSkyVis);
          dummy.updateMatrix();
          sFishInstanced.setMatrixAt(i, dummy.matrix);
        }
        sFishInstanced.instanceMatrix.needsUpdate = true;
      }

      // 第六日昆虫生态：双翼彩蝶在花木间翩跹飞舞
      for (const m of bfMats) {
        m.opacity = beastsVis * 0.94;
      }
      const showBf = beastsVis > 0.01;
      for (const bf of butterflies) {
        bf.holder.visible = showBf;
        if (!showBf) continue;
        const a = bf.phase + elapsedSec * bf.speed;
        const bx = bf.cx + Math.cos(a) * bf.rx;
        const bz = bf.cz + Math.sin(a * 1.3) * bf.rz;
        const by = bf.cy + Math.sin(elapsedSec * 2.4 + bf.phase) * 0.32;
        bf.holder.position.set(bx, by, bz);
        const dx = -Math.sin(a) * bf.rx;
        const dz = Math.cos(a * 1.3) * bf.rz * 1.3;
        bf.holder.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(elapsedSec * 12.5 + bf.phase * 3.1) * 0.68;
        bf.leftWing.rotation.z = flap;
        bf.rightWing.rotation.z = -flap;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
export { buildEdenEcosystemPlacements } from './CreationEdenEcosystemPlacements';

