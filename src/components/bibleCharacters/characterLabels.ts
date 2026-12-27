// 由 BibleCharactersDrawer.tsx 原样搬出的标签常量
import type { ArchaeologicalCertainty, SceneId } from '../../cartridges/types';
import { BIBLE_ERAS, type BibleEraId } from '../../data/bibleWorldTypes';

export const CERTAINTY_META: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'cert-certain' },
  mainstream: { label: '主流拟定', cls: 'cert-mainstream' },
  debated: { label: '两说并陈', cls: 'cert-debated' },
};

export const SCENE_SHORT_LABELS: Record<SceneId, string> = {
  creation: '太初六日创造 3D',
  ch27: '创 27 别是巴帐棚 3D',
  ch33: '创 33 雅博渡口 3D',
  exodus: '西奈山与会幕 3D',
  kingdom: '所罗门圣殿 3D',
  galilee: '加利利海 3D',
  athens: '雅典亚略巴古 3D',
  patmos: '拔摩海岛与七教会 3D',
  moriah: '摩利亚山献以撒 3D',
  carmel: '迦密山求火 3D',
  calvary: '各各他与空坟墓 3D',
};

export const ERA_LABEL_BY_ID: Record<BibleEraId, string> = Object.fromEntries(
  BIBLE_ERAS.map((era) => [era.id, era.shortLabel]),
) as Record<BibleEraId, string>;
