/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import { resolvePersonSprite } from '../../data/personAssets';
import { BiblicalCaravanSystem } from '../BiblicalCaravanSystem';
import { GenesisWorldLandmarksSystem } from '../GenesisLandmarksBuilder';
import type { MiniDioramaPalette } from '../MiniDioramaRenderer';
import { sampleLevantElevation } from '../levantTerrain';
import { resolveAssetUrl } from '../../utils/assetUrl';

export function buildSettlementsAndActorsImpl(bw: any): void {
    const jacobStandUrl = resolvePersonSprite('jacob', 'stage2_patriarch_wool', {
      lifeStage: 'prime',
    }).spriteUrl;
    const patriarchChildUrl = resolvePersonSprite('joseph', 'stage2_patriarch_wool', {
      lifeStage: 'child',
      fallbackRole: 'child',
    }).spriteUrl;

    bw.texJacobStand = bw.loader.load(jacobStandUrl, () => bw.requestFrames(4));
    bw.texJacobStand.colorSpace = THREE.SRGBColorSpace;
    bw.texJacobBow = bw.loader.load(resolveAssetUrl('/sprites/jacob_bow.webp'), () => bw.requestFrames(4));
    bw.texJacobBow.colorSpace = THREE.SRGBColorSpace;
    bw.texEmbrace = bw.loader.load(resolveAssetUrl('/sprites/jacob_esau_embrace_hd.webp'), () =>
      bw.requestFrames(4),
    );
    bw.texEmbrace.colorSpace = THREE.SRGBColorSpace;

    // 1. 主人雅各（高大醒目走在全队最前头，创 33:3「他自己在他们前头过去」）
    const jacob = bw.makeGroundedSprite(jacobStandUrl, 0.94, 0.95, 'jacob', 0.36);
    bw.jacobActor = jacob.holder;
    bw.jacobMesh = jacob.mesh;
    bw.scene.add(bw.jacobActor);

    // 2. 主人以扫（高大醒目徒步走在四百壮丁最前头，创 33:1「见以扫来了，后头跟着四百人；33:4 以扫跑来迎接他」）
    const esau = bw.makeGroundedSprite('/sprites/esau.webp', 0.96, 0.95, 'esau', 0.36);
    bw.esauActor = esau.holder;
    bw.esauMesh = esau.mesh;
    bw.placeOnGround(bw.esauActor, 10.95, 13.4);
    bw.scene.add(bw.esauActor);

    // 3. 三批连属家眷纵深站位（创 33:1-2：两个使女与4子在前、利亚与7儿女居中、拉结与约瑟在尽后）
    bw.familyRanksGroup = new THREE.Group();
    const addFamilyMember = (
      name: string,
      url: string,
      height: number,
      aspect: number,
      shadowRadius: number,
    ) => {
      const h = bw.makeGroundedSprite(url, height, aspect, 'family_ranks', shadowRadius).holder;
      h.name = name;
      bw.familyRanksGroup.add(h);
    };

    // 第 1 批：两个使女（辟拉、悉帕）+ 4 个孩子（但、拿弗他利、迦得、亚设）
    addFamilyMember('rank_maids_m1', '/sprites/townswoman.webp', 0.76, 0.92, 0.28);
    addFamilyMember('rank_maids_m2', '/sprites/matriarch_walk2.webp', 0.75, 0.92, 0.27);
    addFamilyMember('rank_maids_c1', patriarchChildUrl, 0.62, 0.92, 0.2);
    addFamilyMember('rank_maids_c2', patriarchChildUrl, 0.58, 0.92, 0.18);
    addFamilyMember('rank_maids_c3', patriarchChildUrl, 0.56, 0.92, 0.18);
    addFamilyMember('rank_maids_c4', patriarchChildUrl, 0.52, 0.92, 0.16);

    // 第 2 批：利亚 + 6 子 1 女（流便、西缅、利未、犹大、以萨迦、西布伦、底拿）
    addFamilyMember('rank_leah_m', '/sprites/matriarch_walk1.webp', 0.78, 0.92, 0.28);
    addFamilyMember('rank_leah_c1', '/sprites/clansman.webp', 0.66, 0.92, 0.21);
    addFamilyMember('rank_leah_c2', '/sprites/clansman.webp', 0.63, 0.92, 0.2);
    addFamilyMember('rank_leah_c3', patriarchChildUrl, 0.60, 0.92, 0.19);
    addFamilyMember('rank_leah_c4', patriarchChildUrl, 0.57, 0.92, 0.19);
    addFamilyMember('rank_leah_c5', patriarchChildUrl, 0.54, 0.92, 0.17);
    addFamilyMember('rank_leah_c6', patriarchChildUrl, 0.50, 0.92, 0.16);
    addFamilyMember('rank_leah_c7', '/sprites/townswoman.webp', 0.48, 0.92, 0.16);

    // 第 3 批：拉结 + 年幼约瑟（约前 1730 年生，在最末紧随母亲）
    addFamilyMember('rank_rachel_m', '/sprites/matriarch.webp', 0.77, 0.92, 0.28);
    addFamilyMember('rank_rachel_c1', patriarchChildUrl, 0.50, 0.92, 0.16);

    bw.scene.add(bw.familyRanksGroup);
    bw.layoutFamilyRanks();

    // 4. 示剑城东支搭的游牧帐棚（创 33:18 雅各平平安安到了示剑城东支搭帐棚；行进中的河东牧道上绝不违和插驻扎营帐棚！）
    for (const [tx, tz, url, h] of [
      [-28.2, -8.8, '/sprites/shepherd_tent_side.webp', 1.2],
      [-27.1, -9.9, '/sprites/nomad_tent_black.webp', 1.08],
    ] as const) {
      const tent = bw.makeGroundedSprite(url, h, 1.32, undefined, 0.6).holder;
      bw.placeOnGround(tent, tx, tz);
      bw.scene.add(tent);
    }

    // 5. 启动绵延数公里的纯种独立分群长龙（牧人+牧羊犬巡护）与错落自然的以扫部落群落
    if (bw.esauCurve) {
      bw.caravanSystem = new BiblicalCaravanSystem(
        bw.scene,
        bw.loader,
        bw.esauCurve,
        () => bw.requestFrames(6),
      );
    }

    // 6. 疏割（Tell Deir Alla, wx=9.2, wz=-6.0 约旦河东三角洲沃野）：泥砖房院 + 枝叶牲畜草棚（严格按时序：仅在第17节后显现！）
    bw.succothSettlementGroup = new THREE.Group();
    const homestead = bw.makeGroundedSprite(
      '/sprites/mudbrick_homestead.webp',
      1.28,
      1.35,
      undefined,
      0.7,
    ).holder;
    bw.placeOnGround(homestead, 9.0, -5.8);
    bw.succothSettlementGroup.add(homestead);

    const booth1 = bw.makeGroundedSprite(
      '/sprites/succoth_booth.webp',
      1.12,
      1.2,
      undefined,
      0.58,
    ).holder;
    bw.placeOnGround(booth1, 9.8, -6.0);
    bw.succothSettlementGroup.add(booth1);

    const booth2 = bw.makeGroundedSprite(
      '/sprites/succoth_booth.webp',
      1.02,
      1.2,
      undefined,
      0.55,
    ).holder;
    bw.placeOnGround(booth2, 9.3, -6.5);
    bw.succothSettlementGroup.add(booth2);
    bw.succothSettlementGroup.visible = false;
    bw.scene.add(bw.succothSettlementGroup);

    // 7. 示剑（Tell Balata, wx=-29.6, wz=-9.6）：青铜城门楼 + 摩利橡树 + 可逐石垒筑的原石祭坛
    const shechemGate = bw.makeGroundedSprite(
      '/sprites/city_gatehouse.webp',
      1.95,
      1.38,
      undefined,
      0.95,
    ).holder;
    bw.placeOnGround(shechemGate, -31.4, -9.7);
    bw.scene.add(shechemGate);

    const oak = bw.makeGroundedSprite('/sprites/sacred_oak.webp', 1.85, 1.15, undefined, 0.85)
      .holder;
    bw.placeOnGround(oak, -28.6, -10.6);
    bw.scene.add(oak);

    // 祭坛底座与 5 块原石 + 落成后的完整石坛立牌
    const altarX = -29.4;
    const altarZ = -9.4;
    const altarY = sampleLevantElevation(altarX, altarZ);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: bw.palette.altarStone,
      roughness: 0.9,
    });
    const hitPad = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.1, 16), stoneMat);
    hitPad.position.set(altarX, altarY + 0.05, altarZ);
    hitPad.receiveShadow = true;
    hitPad.userData = { actorId: 'altar_site' };
    bw.interactiveTargets.push(hitPad);
    bw.scene.add(hitPad);

    const stoneOffsets: [number, number, number, number][] = [
      [-0.2, 0.16, -0.12, 0.22],
      [0.2, 0.16, -0.1, 0.21],
      [0.0, 0.17, 0.18, 0.23],
      [-0.1, 0.36, 0.02, 0.19],
      [0.12, 0.38, 0.03, 0.18],
    ];
    bw.altarStones = stoneOffsets.map(([ox, oy, oz, r]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
      m.scale.set(1.2, 0.75, 1.1);
      m.position.set(altarX + ox, altarY + oy, altarZ + oz);
      m.castShadow = true;
      m.visible = false;
      bw.scene.add(m);
      return m;
    });

    const fullAltar = bw.makeGroundedSprite(
      '/sprites/stone_altar.webp',
      1.15,
      1.15,
      'altar_site',
      0.58,
    ).holder;
    bw.placeOnGround(fullAltar, altarX, altarZ);
    fullAltar.visible = false;
    bw.altarFullSprite = fullAltar;
    bw.scene.add(fullAltar);

    bw.updateActorsByProgress(bw.routeProgress);
}

export function buildGenesisContinentLandmarksImpl(bw: any): void {
    const cs = getComputedStyle(document.documentElement);
    const pick = (name: string) => new THREE.Color(cs.getPropertyValue(name).trim());

    bw.genesisLandmarksSystem = new GenesisWorldLandmarksSystem(
      {
        spriteTint: pick('--world-sprite-tint'),
        routePrimeval: pick('--world-route-primeval'),
        routeAbraham: pick('--world-route-abraham'),
        routeJacob: pick('--world-route-jacob'),
        routeEsau: pick('--world-route-esau'),
        routeJoseph: pick('--world-route-joseph'),
        realmBorder: pick('--world-rock-crest'),
      },
      bw.loader,
      bw.shadowBlobTex,
      () => bw.requestFrames(8),
    );
    bw.scene.add(bw.genesisLandmarksSystem.group);
    for (const hit of bw.genesisLandmarksSystem.interactiveMeshes) {
      bw.interactiveTargets.push(hit);
    }
}

export function buildMiniDioramaPaletteImpl(bw: any): MiniDioramaPalette {
    const cs = getComputedStyle(document.documentElement);
    const pick = (name: string) => new THREE.Color(cs.getPropertyValue(name).trim());
    return {
      skyTop: bw.palette.skyTop.clone(),
      fog: bw.palette.fog.clone(),
      sun: bw.palette.sun.clone(),
      hemiSky: bw.palette.hemiSky.clone(),
      hemiGround: bw.palette.hemiGround.clone(),
      rockDeep: bw.palette.rockDeep.clone(),
      rockBasalt: bw.palette.rockBasalt.clone(),
      rockOchre: bw.palette.rockOchre.clone(),
      rockSand: bw.palette.rockSand.clone(),
      rockCrest: bw.palette.rockCrest.clone(),
      lush: bw.palette.riparianLush.clone(),
      reed: bw.palette.riparianReed.clone(),
      waterDeep: bw.palette.waterDeep.clone(),
      waterShallow: bw.palette.waterShallow.clone(),
      waterFoam: bw.palette.waterFoam.clone(),
      trailActive: bw.palette.trailActive.clone(),
      altarStone: bw.palette.altarStone.clone(),
      spriteTint: pick('--world-sprite-tint'),
      cosmicAbyss: pick('--cosmic-abyss'),
      cosmicAtmo: pick('--cosmic-atmo'),
      cosmicGold: pick('--cosmic-hud-gold'),
    };
}
