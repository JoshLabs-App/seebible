/**
 * 按章运镜共用的陆路走廊（O-45 事项 45，2026-12-24，D-578）：把「两点连直线」改成沿大路走。
 * 只放折点（via），不放经文地名；各卷数据文件按「从哪站到哪站」取中间那几个点。
 * 走法都是通行推定路线（经文只写起讫），依据逐条登记在 docs/CHAPTER-SHOTS.md「事项 45 重画的路线」。
 * 注意：这里的折点必须落在陆地上、离水面和海岸有余量，tests/route-land.test.mjs 守着。
 */
import type { ShotVia } from './types';

type LatLon = readonly [number, number];
const via = (p: LatLon): ShotVia => ({ via: true, lat: p[0], lon: p[1] });
const vias = (pts: readonly LatLon[]): ShotVia[] => pts.map(via);

/**
 * 犹大山地到耶斯列平原的山脊大道（族长路）：南到北依次是 希伯仑、伯利恒、耶路撒冷、拉玛、伯特利、示罗、示剑、多坍、耶斯列。
 * 别是巴在山脊之南，不在这条链上，用 'beersheba' 做起点时从希伯仑算起。
 */
const RIDGE: Record<string, LatLon> = {
  hebron: [31.53, 35.1],
  bethlehem: [31.704, 35.2075],
  jerusalem: [31.778, 35.235],
  ramah: [31.86, 35.23],
  bethel: [31.93, 35.22],
  shiloh: [32.055, 35.29],
  shechem: [32.2137, 35.2818],
  dothan: [32.413, 35.24],
  jezreel: [32.558, 35.328],
};
const RIDGE_ORDER = ['hebron', 'bethlehem', 'jerusalem', 'ramah', 'bethel', 'shiloh', 'shechem', 'dothan', 'jezreel'] as const;
export type RidgeKey = (typeof RIDGE_ORDER)[number] | 'beersheba';

/** 山脊大道上 from 与 to 之间（不含两端）的折点；from 在 to 之南就由南往北，反之由北往南 */
export function ridge(from: RidgeKey, to: RidgeKey): ShotVia[] {
  const idx = (k: RidgeKey): number => (k === 'beersheba' ? -1 : RIDGE_ORDER.indexOf(k));
  const [a, b] = [idx(from), idx(to)];
  const keys = a < b ? RIDGE_ORDER.slice(a + 1, b) : RIDGE_ORDER.slice(b + 1, a).reverse();
  return keys.map((k) => via(RIDGE[k]));
}

/**
 * 迦南到埃及的内陆路（D-551 / D-554：北西奈内陆，离沿海潟湖和海岸十公里以上，不贴海）。
 * 自别是巴往西：内盖夫西缘、北西奈、东三角洲歌珊、安城（赫利奥波利斯）、孟菲斯。
 */
const EGYPT_ROAD: LatLon[] = [[31.1, 34.5], [31.03, 33.85], [30.9, 33.3], [30.72, 32.8], [30.68, 32.35], [30.82, 31.82], [30.48, 31.52], [30.13, 31.31]];
/** 别是巴到埃及：to = goshen 止于东三角洲（不含歌珊点本身，歌珊是各章自己的站）、on 止于安城、memphis 止于安城再往南一站前 */
export function toEgypt(to: 'goshen' | 'on' = 'goshen'): ShotVia[] {
  return (to === 'goshen' ? EGYPT_ROAD.slice(0, 5) : EGYPT_ROAD).map(via);
}
/** 埃及回别是巴（上面的反向） */
export function fromEgypt(from: 'goshen' | 'on' = 'goshen'): ShotVia[] {
  return toEgypt(from).reverse();
}

/**
 * 被掳与归回的北路（肥沃月湾）：耶路撒冷出山地，过示剑、伯珊、约旦河、河东高原到大马色，
 * 再经巴勒贝克、利比拉、哈马、亚勒坡，沿幼发拉底河谷下行，过巴比伦。
 * 各段都是由南往北或由西往东；回程用 reverse。
 */
export const TO_DAMASCUS: ShotVia[] = vias([[31.93, 35.22], [32.2137, 35.2818], [32.5, 35.5], [32.6, 35.6], [32.78, 35.66], [33.13, 35.82]]);
/** 大马色到亚勒坡：不含大马色、不含利比拉（利比拉是几章自己的站），含巴勒贝克 */
export const DAMASCUS_TO_RIBLAH: ShotVia[] = [via([34.0, 36.21])];
/** 利比拉到亚勒坡：哈马、马阿拉 */
export const RIBLAH_TO_ALEPPO: ShotVia[] = vias([[35.1, 36.75], [35.64, 36.68]]);
/** 亚勒坡到幼发拉底河（拉卡）：经米斯基奈（旧称埃玛尔）取直 */
export const ALEPPO_TO_RAQQA: ShotVia[] = [via([36.05, 38.1])];
/** 拉卡到巴比伦：沿河下行（代尔祖尔、马亚丁、阿布卡迈勒、阿纳、希特、拉马迪），不含巴比伦 */
export const RAQQA_TO_BABYLON: ShotVia[] = vias([[35.33, 40.14], [35.02, 40.45], [34.45, 40.92], [34.47, 41.98], [33.64, 42.83], [33.4, 43.3]]);
/** 亚勒坡到哈兰：过幼发拉底河（卡基米施） */
export const ALEPPO_TO_HARAN: ShotVia[] = [via([36.85, 38.0])];
/** 巴比伦到哈兰（亚伯兰来路）：吾珥、巴比伦、希特、阿纳，沿河上行到拉卡 */
export const BABYLON_TO_RAQQA: ShotVia[] = [...RAQQA_TO_BABYLON].reverse();

/** 反向取用：返回新数组，不改原数组 */
export const reversed = <T>(xs: readonly T[]): T[] => [...xs].reverse();

const DAMASCUS = via([33.51, 36.29]);
const RIBLAH = via([34.455, 36.565]);
const ALEPPO = via([36.2, 37.15]);
const RAQQA = via([35.95, 39.0]);
/** 耶路撒冷到利比拉（经大马色）：含大马色和利比拉两个折点（几章里它们另有站名时用 TO_DAMASCUS 自己拼） */
export const TO_HAMATH: ShotVia[] = [...TO_DAMASCUS, DAMASCUS, ...DAMASCUS_TO_RIBLAH, RIBLAH];
/** 利比拉到巴比伦：哈马、亚勒坡、拉卡，沿河下行（含亚勒坡、拉卡折点，不含巴比伦） */
export const EUPHRATES_ROAD: ShotVia[] = [...RIBLAH_TO_ALEPPO, ALEPPO, ...ALEPPO_TO_RAQQA, RAQQA, ...RAQQA_TO_BABYLON];
/** 巴比伦回耶路撒冷（上面两段反过来，止于伯特利折点，之后是耶路撒冷） */
export const BABYLON_TO_JERUSALEM: ShotVia[] = reversed([...TO_HAMATH, ...EUPHRATES_ROAD]);
/** 从亚哈瓦河（希特一带）回耶路撒冷：同上，但从阿纳起 */
export const AHAVA_TO_JERUSALEM: ShotVia[] = [...reversed(RAQQA_TO_BABYLON).slice(2), RAQQA, ...ALEPPO_TO_RAQQA, ALEPPO, ...reversed(RIBLAH_TO_ALEPPO), RIBLAH, ...reversed(DAMASCUS_TO_RIBLAH), DAMASCUS, ...reversed(TO_DAMASCUS)];
/** 亚伯兰与雅各往返吾珥、哈兰的路：吾珥到哈兰沿河上行，哈兰到大马色经亚勒坡、哈马、利比拉 */
export const UR_TO_HARAN: ShotVia[] = [via([32.5, 44.4]), ...reversed(RAQQA_TO_BABYLON), RAQQA];
export const HARAN_TO_DAMASCUS: ShotVia[] = [...reversed(ALEPPO_TO_HARAN), ALEPPO, ...reversed(RIBLAH_TO_ALEPPO), RIBLAH, ...reversed(DAMASCUS_TO_RIBLAH), DAMASCUS];
export const DAMASCUS_TO_HARAN: ShotVia[] = reversed(HARAN_TO_DAMASCUS);
/** 示剑到大马色（经伯珊、约旦河、河东高原）：含示剑，不含大马色 */
export const SHECHEM_TO_DAMASCUS: ShotVia[] = TO_DAMASCUS.slice(1);
/** 大马色到示剑（上面的反向，不含示剑） */
export const DAMASCUS_TO_SHECHEM: ShotVia[] = reversed(TO_DAMASCUS.slice(2));
/** 大马色折点本身，几章要在前后各接一段时用 */
export const DAMASCUS_VIA: ShotVia = DAMASCUS;
/** 耶路撒冷到耶利哥的下坡路（经伯大尼），不含两端 */
export const JERUSALEM_TO_JERICHO: ShotVia[] = vias([[31.775, 35.265], [31.79, 35.3], [31.83, 35.38]]);
/** 耶利哥到摩押高原：渡约旦河口以北的浅滩，绕过死海北岸，不含两端；摩押高原那端是米底巴以南 */
export const JERICHO_TO_MOAB: ShotVia[] = vias([[31.84, 35.57], [31.72, 35.79], [31.55, 35.79]]);
/** 撒玛利亚到利比拉：撒玛利亚在山脊路以北，直接取伯珊、约旦河、河东高原到大马色（含大马色、巴勒贝克、利比拉折点） */
export const SAMARIA_TO_HAMATH: ShotVia[] = [...TO_DAMASCUS.slice(2), DAMASCUS, ...DAMASCUS_TO_RIBLAH, RIBLAH];
/** 拉吉到耶路撒冷：沿以拉谷上山（亚西加、伯示麦、耶琳山区），不含两端；不绕希伯仑 */
export const LACHISH_TO_JERUSALEM: ShotVia[] = vias([[31.64, 34.92], [31.7, 34.99], [31.74, 35.08]]);
