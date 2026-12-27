/**
 * 地图路线显示方式（D-399）：默认只把本章路线画醒目，其余全书路线退成细淡底纹，不挡地名和地形。
 * 设置里打开「全部路线同样醒目」后恢复所有路线一样粗一样亮。存在本机，下次打开照旧。
 */

import { signal } from '@preact/signals';

const KEY = 'seebible:all-routes-vivid';

function load(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export const allRoutesVivid = signal<boolean>(load());

export function setAllRoutesVivid(on: boolean): void {
  allRoutesVivid.value = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* 隐私模式忽略 */
  }
}
