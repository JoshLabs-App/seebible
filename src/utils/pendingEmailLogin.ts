/**
 * 等待邮件确认的登录：由页面级守护者轮询，不依赖登录抽屉是否还开着（D-525）。
 * 等待逻辑是全系列共用的 shared/email-login（正本在寻到仓），这里只接看到的会话与界面事件。
 */

import { createEmailLoginWait, type PendingEmailLogin } from '../shared/email-login/email-login';
import { pollAskBibleEmailLink, type AskBibleAccountSession, type EmailLinkPollResult } from './askbibleAuth';

/** useAskBibleSync 为了不把本模块拉进首屏，直接读同名键 */
const wait = createEmailLoginWait('askbible.web.pending-email-login.v1');
const PENDING_EVENT = 'seebible:pending-login';
export const PENDING_EXPIRED_EVENT = 'seebible:pending-login-expired';

export const readPendingEmailLogin = wait.pending;
export const clearPendingEmailLogin = wait.clear;

export function savePendingEmailLogin(p: Omit<PendingEmailLogin, 'expiresAt'>): void {
  wait.save(p);
  window.dispatchEvent(new Event(PENDING_EVENT));
}

/** 开始守护；返回停止函数 */
export function watchPendingEmailLogin(
  onSession: (session: AskBibleAccountSession) => void,
  poll: (pendingId: string) => Promise<EmailLinkPollResult> = pollAskBibleEmailLink,
): () => void {
  return wait.watch({
    poll,
    onSession,
    onExpired: () => window.dispatchEvent(new Event(PENDING_EXPIRED_EVENT)),
  });
}
