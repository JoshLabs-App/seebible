/**
 * 扩展圣地真实海拔剖面路线（O-7 圣地海拔剖面仪深化）
 *
 * 新增 3 条经典圣经地理高程路线：
 * 1. sinai_red_sea：出埃及 · 红海至西奈圣山（出 14–19）
 * 2. carmel_jezreel_tabor：迦密山巅 · 耶斯列平原 · 他泊山（王上 18 / 士 4）
 * 3. hebron_en_gedi_deadsea：希伯仑山地 · 隐基底泉谷 · 死海（创 18 / 撒上 23–24）
 */

import type { ElevationProfileSpec } from './historicalAtlasLayers';

export const EXTRA_ELEVATION_PROFILES: ElevationProfileSpec[] = [
  {
    id: 'sinai_red_sea',
    title: '出埃及 · 红海至西奈圣山',
    subtitle: '红海 0m 攀升至西奈摩西山巅 +2,285m 的旷野长征',
    biblePrinciple:
      '以色列民过红海后进入西奈半岛西岸沙砾荒原（书珥与汛旷野），沿途依绿洲水泉（玛拉、以琳）逐步东折攀入南西奈花岗岩山地。从 0m 海岸线连续抬升 2,285 米至圣山，解释了经文为何记载缺水苦行、山麓拉哈平原可容全会众安营，以及高山极寒与风雷声响。',
    scriptureRef: '出 14:21-22; 15:22-27; 17:1-7; 19:1-20',
    minElevationM: 0,
    maxElevationM: 2450,
    totalDistanceKm: 280,
    points: [
      {
        id: 'reed_sea_crossing',
        distanceKm: 0,
        elevationM: 0,
        label: '红海渡口芦苇海',
        lat: 29.94,
        lon: 32.56,
        note: '海平面 0m 起点（传统定位苏伊士湾北端一带，渡口确切遗址学界仍有多种观点）。',
      },
      {
        id: 'marah_elim',
        distanceKm: 85,
        elevationM: 180,
        label: '玛拉与以琳绿洲',
        lat: 29.3,
        lon: 32.98,
        note: '西奈西岸苦水泉与十二股水泉、七十棵棕树绿洲谷地（传统拟定加兰德勒干河）。',
      },
      {
        id: 'sin_rephidim',
        distanceKm: 195,
        elevationM: 750,
        label: '汛旷野与利非订山谷',
        lat: 28.71,
        lon: 33.62,
        note: '海拔约 +750m 花岗岩峡谷通道（传统拟定法伊兰绿洲一带），以色列人与亚玛力人争战之地。',
      },
      {
        id: 'er_raha_plain',
        distanceKm: 265,
        elevationM: 1570,
        label: '西奈山麓拉哈平原营地',
        lat: 28.562,
        lon: 33.963,
        note: '海拔 +1,570m 的开阔平缓谷地，紧邻陡峭山壁，可供大队会众对着圣山安营。',
      },
      {
        id: 'mount_sinai_peak',
        distanceKm: 280,
        elevationM: 2285,
        label: '西奈圣山（摩西山峰巅）',
        lat: 28.539,
        lon: 33.975,
        note: '海拔 +2,285m（传统定位南西奈杰贝勒穆萨；圣山具体山峰在学界仍有多种定位）。',
      },
    ],
  },
  {
    id: 'carmel_jezreel_tabor',
    title: '迦密山巅 · 耶斯列平原 · 他泊山',
    subtitle: '地中海 0m 越迦密脊、耶斯列谷至他泊山 +575m',
    biblePrinciple:
      '迦密山脊（+546m）如石灰岩长岬切入地中海，南麓以基顺河谷与开阔的耶斯列平原（+45m）相连，米吉多丘陵（+180m）扼守南北国际商道咽喉，东北端孤峰他泊山（+575m）拔地而起。以利亚在山巅求雨望海、基顺河冬雨暴涨冲没战车、底波拉从他泊山俯冲破敌，皆依托这一高差格局。',
    scriptureRef: '王上 18:19-46; 士 4:6-16; 5:19-21',
    minElevationM: 0,
    maxElevationM: 650,
    totalDistanceKm: 62,
    points: [
      {
        id: 'carmel_cape',
        distanceKm: 0,
        elevationM: 0,
        label: '地中海迦密角海岸',
        lat: 32.833,
        lon: 34.967,
        note: '海平面 0m 起点，迦密山脉西北端直抵地中海的天然海岬。',
      },
      {
        id: 'carmel_altar',
        distanceKm: 20,
        elevationM: 546,
        label: '迦密山筑坛处',
        lat: 32.671,
        lon: 35.098,
        note: '迦密山脊制高带（最高 +546m，传统穆赫拉卡祭坛遗址俯瞰地中海与耶斯列平原）。',
      },
      {
        id: 'kishon_jezreel',
        distanceKm: 27,
        elevationM: 45,
        label: '基顺河与耶斯列谷底',
        lat: 32.633,
        lon: 35.145,
        note: '海拔仅 +45m 的低平肥沃冲积谷地，雨季泥泞极易陷落铁战车。',
      },
      {
        id: 'megiddo_pass',
        distanceKm: 36,
        elevationM: 180,
        label: '米吉多古关隘丘陵',
        lat: 32.585,
        lon: 35.184,
        note: '海拔 +180m 战略古丘，扼守沿海大道翻越迦密山麓进入耶斯列平原的隘口。',
      },
      {
        id: 'mount_tabor',
        distanceKm: 62,
        elevationM: 575,
        label: '他泊山巅',
        lat: 32.687,
        lon: 35.391,
        note: '海拔 +575m 孤立圆锥形石灰岩山峰，拔地凌驾耶斯列东北平原之上。',
      },
    ],
  },
  {
    id: 'hebron_en_gedi_deadsea',
    title: '希伯仑山地 · 隐基底泉谷 · 死海',
    subtitle: '犹大高地 +930m 骤降 1,360 米直抵死海 -430m',
    biblePrinciple:
      '希伯仑山地（+930m）高踞犹大中央山脊，往东十余公里即穿过西弗荒漠丘陵骤然跌落犹大旷野断崖。大卫躲避扫罗追捕时，正是利用山地与旷野之间千余米的崖谷高差周旋；而亚伯拉罕从希伯仑幔利橡树下极目东望，亦是从高原高处俯瞰沉陷于裂谷深处的死海盆地。',
    scriptureRef: '创 18:1, 16; 19:27-28; 撒上 23:14-29; 24:1-4',
    minElevationM: -480,
    maxElevationM: 1050,
    totalDistanceKm: 41,
    points: [
      {
        id: 'hebron_mamre',
        distanceKm: 0,
        elevationM: 930,
        label: '希伯仑幔利山地',
        lat: 31.547,
        lon: 35.109,
        note: '犹大中央山脊核心高地（+930m），亚伯拉罕支搭帐棚与大卫初登基作王之地。',
      },
      {
        id: 'ziph_wilderness',
        distanceKm: 12,
        elevationM: 620,
        label: '西弗旷野丘陵',
        lat: 31.478,
        lon: 35.138,
        note: '海拔 +620m 半干旱石灰岩丘陵带，由农耕高地过渡至荒漠牧区。',
      },
      {
        id: 'judean_escarpment',
        distanceKm: 28,
        elevationM: 280,
        label: '犹大旷野断崖上缘',
        lat: 31.468,
        lon: 35.335,
        note: '海拔 +280m 裂谷西缘峭壁台地，由此东望死海盐盆落差逾 700 米。',
      },
      {
        id: 'en_gedi_oasis',
        distanceKm: 36,
        elevationM: -200,
        label: '隐基底绿洲泉洞',
        lat: 31.463,
        lon: 35.388,
        note: '海平面以下 -200m 断崖淡水泉群与岩洞，野山羊盘踞之所（撒上 24）。',
      },
      {
        id: 'dead_sea_west',
        distanceKm: 41,
        elevationM: -430,
        label: '死海西岸盐滩',
        lat: 31.452,
        lon: 35.398,
        note: '海平面以下 -430m 约旦裂谷最低点，盐度极高且沿岸炽热干燥。',
      },
    ],
  },
];
