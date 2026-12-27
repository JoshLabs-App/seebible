/**
 * 登录回跳：邮件确认页「返回 App」与「用寻到登录」都打开 seebible://open?route=/auth-return[#sso=票据]。
 * 只回到当前画面并触发一次登录同步，不跳页、不重载（D-525）。
 */

export const AUTH_RETURN_EVENT = 'seebible:auth-return';

/** 是登录回跳就处理掉并返回 true */
export function handleAuthReturnRoute(safeRoute: string): boolean {
  const m = /^\/auth-return\/?(?:\?[^#]*)?(?:#(.*))?$/.exec(safeRoute);
  if (!m) return false;
  const ticket = new URLSearchParams(m[1] ?? '').get('sso');
  if (ticket && /^[a-f0-9]{64}$/i.test(ticket)) {
    // 票据放进当前网址的 #，由 syncAskBibleSsoSession 统一兑换并抹掉
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#sso=${ticket}`);
  }
  window.dispatchEvent(new Event(AUTH_RETURN_EVENT));
  return true;
}

/**
 * 请「寻到」App 把登录交过来；它没登录时会先在那边登录再自动回来。
 * 用 https 而不是 askbible://：安卓 1.0.0 旧壳的 openExternalUrl 只放行 http(s)，系统会按已验证链接直接打开寻到 App。
 */
export const ASKBIBLE_HANDOFF_URL = 'https://xd.askbible.me/login?handoff=kandao';
