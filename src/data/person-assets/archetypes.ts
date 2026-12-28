import type { ClothingEraStage } from '../../cartridges/types';
import type { ArchetypeRole } from '../personRegistryTypes';

/** 11 档历史时代通用原型回退池（严禁跨时代穿帮回退） */
export const ERA_ARCHETYPE_FALLBACKS: Record<
  ClothingEraStage,
  Partial<Record<ArchetypeRole, { spriteUrl: string; poses?: Record<string, string>; defaultSize: number }>>
> = {
  stage0_eden: {
    // 创 1-2 未堕落期严禁回退至编织长袍
  },
  stage1_skins: {
    clansman: { spriteUrl: '/sprites/archetypes/stage1_skins_clansman.webp', defaultSize: 0.90 },
    patriarch: { spriteUrl: '/sprites/archetypes/stage1_skins_clansman.webp', defaultSize: 0.92 },
    matriarch: { spriteUrl: '/sprites/archetypes/stage1_skins_matriarch.webp', defaultSize: 0.86 },
    townswoman: { spriteUrl: '/sprites/archetypes/stage1_skins_matriarch.webp', defaultSize: 0.86 },
  },
  stage2_patriarch_wool: {
    patriarch: {
      spriteUrl: '/sprites/patriarch.webp',
      poses: { bow: '/sprites/jacob_bow.webp' },
      defaultSize: 0.94,
    },
    matriarch: {
      spriteUrl: '/sprites/matriarch.webp',
      poses: {
        walk1: '/sprites/matriarch_walk1.webp',
        walk2: '/sprites/matriarch_walk2.webp',
      },
      defaultSize: 0.88,
    },
    child: { spriteUrl: '/sprites/archetypes/stage2_patriarch_child.webp', defaultSize: 0.66 },
    clansman: { spriteUrl: '/sprites/clansman.webp', defaultSize: 0.86 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage3_joseph_egypt: {
    patriarch: { spriteUrl: '/sprites/patriarch.webp', defaultSize: 0.94 },
    matriarch: { spriteUrl: '/sprites/matriarch.webp', defaultSize: 0.88 },
    clansman: { spriteUrl: '/sprites/archetypes/stage3_egypt_official.webp', defaultSize: 0.92 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage3b_exodus_bronze: {
    patriarch: { spriteUrl: '/sprites/patriarch.webp', defaultSize: 0.94 },
    priest: { spriteUrl: '/sprites/archetypes/stage3b_high_priest.webp', defaultSize: 1.0 },
    clansman: { spriteUrl: '/sprites/clansman.webp', defaultSize: 0.86 },
    matriarch: { spriteUrl: '/sprites/matriarch.webp', defaultSize: 0.88 },
  },
  stage3c_iron_kingdom: {
    king: { spriteUrl: '/sprites/archetypes/stage3c_judah_king.webp', defaultSize: 0.98 },
    priest: { spriteUrl: '/sprites/archetypes/stage3b_high_priest.webp', defaultSize: 1.0 },
    prophet: { spriteUrl: '/sprites/scenes/carmel_elijah_praying.webp', defaultSize: 1.0 },
    clansman: { spriteUrl: '/sprites/clansman.webp', defaultSize: 0.88 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage3d_exile_babylon: {
    patriarch: { spriteUrl: '/sprites/archetypes/stage3d_babylon_exile.webp', defaultSize: 0.92 },
    clansman: { spriteUrl: '/sprites/archetypes/stage3d_babylon_exile.webp', defaultSize: 0.92 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage3e_persian_return: {
    king: { spriteUrl: '/sprites/archetypes/stage3e_persian_governor.webp', defaultSize: 0.96 },
    patriarch: { spriteUrl: '/sprites/archetypes/stage3e_persian_governor.webp', defaultSize: 0.94 },
    clansman: { spriteUrl: '/sprites/archetypes/stage3e_persian_governor.webp', defaultSize: 0.94 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage4_galilee_first_century: {
    clansman: { spriteUrl: '/sprites/archetypes/stage4_galilee_fisherman.webp', defaultSize: 0.92 },
    apostle: { spriteUrl: '/sprites/archetypes/stage4_galilee_fisherman.webp', defaultSize: 0.92 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage4b_jerusalem_temple: {
    teacher: { spriteUrl: '/sprites/archetypes/stage4b_jerusalem_pharisee.webp', defaultSize: 0.94 },
    priest: { spriteUrl: '/sprites/archetypes/stage4b_jerusalem_pharisee.webp', defaultSize: 0.94 },
    clansman: { spriteUrl: '/sprites/archetypes/stage4b_jerusalem_pharisee.webp', defaultSize: 0.94 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
  stage5_greco_roman_acts: {
    soldier: { spriteUrl: '/sprites/archetypes/stage5_roman_centurion.webp', defaultSize: 0.96 },
    philosopher: { spriteUrl: '/sprites/scenes/athens_philosophers.webp', defaultSize: 1.05 },
    council: { spriteUrl: '/sprites/scenes/athens_areopagus_council.webp', defaultSize: 1.15 },
    townswoman: { spriteUrl: '/sprites/townswoman.webp', defaultSize: 0.84 },
  },
};
