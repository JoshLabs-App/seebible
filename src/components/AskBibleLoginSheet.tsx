/**
 * 邮箱识别码登录抽屉（iPhone 原生底部抽屉样式）
 * 发送邮件后展示配对识别码，确认由 utils/pendingEmailLogin 守望（关掉抽屉、重载都不丢）；仅服务端未返回识别码时兜底 6 位验证码。
 */

import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  deleteAskBibleAccount,
  sendAskBibleEmailOtp,
  signOutAskBibleSession,
  verifyAskBibleEmailOtp,
  type AskBibleAccountSession,
} from '../utils/askbibleAuth';
import { ASKBIBLE_HANDOFF_URL } from '../utils/authReturn';
import { getRuntimePlatform, isNativeApp, openExternalUrl, triggerHaptic } from '../utils/nativeBridge';
import {
  clearPendingEmailLogin,
  PENDING_EXPIRED_EVENT,
  readPendingEmailLogin,
  savePendingEmailLogin,
} from '../utils/pendingEmailLogin';
import { IosGroup, IosRow, IosSheet } from './IosSheet';

interface AskBibleLoginSheetProps {
  session: AskBibleAccountSession | null;
  onChangeSession: (next: AskBibleAccountSession | null) => void;
  onClose: () => void;
}

export function AskBibleLoginSheet({
  session,
  onChangeSession,
  onClose,
}: AskBibleLoginSheetProps) {
  const [resumed] = useState(() => (session ? null : readPendingEmailLogin()));
  const [email, setEmail] = useState<string>(resumed?.email ?? '');
  const [code, setCode] = useState<string>('');
  const [step, setStep] = useState<'email' | 'verify'>(resumed ? 'verify' : 'email');
  const [link, setLink] = useState<{ pick: number } | null>(resumed);
  const wasSignedOut = useRef(!session);
  const [busy, setBusy] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [deleteBusy, setDeleteBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const sendOtp = useCallback(
    async (targetEmail: string) => {
      if (busy) return;
      setBusy(true);
      setErrorMsg('');
      const res = await sendAskBibleEmailOtp(targetEmail, 'zh-CN', isNativeApp());
      setBusy(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      triggerHaptic('selection');
      setCode('');
      if (res.pendingId && typeof res.pick === 'number') {
        setLink({ pick: res.pick });
        savePendingEmailLogin({
          pendingId: res.pendingId,
          pick: res.pick,
          email: targetEmail.trim().toLowerCase(),
        });
      } else {
        clearPendingEmailLogin();
        setLink(null);
      }
      setStep('verify');
    },
    [busy],
  );

  const handleSend = (e: Event) => {
    e.preventDefault();
    void sendOtp(email);
  };

  // 邮件确认由页面级守望者等（useAskBibleSync）：登录落地就收起抽屉，过期就提示
  useEffect(() => {
    if (session && wasSignedOut.current) {
      triggerHaptic('light');
      onClose();
    }
    wasSignedOut.current = !session;
  }, [session, onClose]);

  useEffect(() => {
    const onExpired = () => {
      setLink(null);
      setStep('email');
      setErrorMsg('登录确认已过期，请重新发送邮件');
    };
    window.addEventListener(PENDING_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(PENDING_EXPIRED_EVENT, onExpired);
  }, []);

  // 安卓两个 App 不能直接共用登录，点一下请「寻到」交过来；iOS 走共享钥匙串，不用点
  const canUseAskBibleApp = getRuntimePlatform() === 'android';
  const handleUseAskBibleApp = () => {
    triggerHaptic('selection');
    setErrorMsg('');
    openExternalUrl(ASKBIBLE_HANDOFF_URL);
  };

  const handleVerify = async (e: Event) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    const res = await verifyAskBibleEmailOtp(email, code);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    triggerHaptic('light');
    onChangeSession(res.session);
    onClose();
  };

  const title = session ? '账号与同步' : step === 'verify' ? '查收确认邮件' : '邮箱登录';

  return (
    <IosSheet title={title} ariaLabel={title} onClose={onClose} className="is-login">
      {session ? (
        <>
          <IosGroup footer="读经记录与浏览进度将在同账号设备间自动同步。">
            <IosRow
              icon="person"
              title={session.user.name}
              sub={session.user.email}
            />
          </IosGroup>
          <IosGroup>
            <button
              type="button"
              className="ios-row is-button ios-row-center is-destructive"
              onClick={() => {
                triggerHaptic('selection');
                void signOutAskBibleSession();
                onChangeSession(null);
              }}
            >
              <span>退出登录</span>
            </button>
          </IosGroup>
          <IosGroup
            footer={
              confirmDelete
                ? '永久删除账号及云端同步的读经进度，操作不可撤销。'
                : undefined
            }
          >
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  className="ios-row is-button ios-row-center is-destructive"
                  disabled={deleteBusy}
                  onClick={async () => {
                    if (deleteBusy) return;
                    setDeleteBusy(true);
                    setErrorMsg('');
                    const res = await deleteAskBibleAccount();
                    setDeleteBusy(false);
                    if (!res.ok) {
                      setErrorMsg(res.error);
                      return;
                    }
                    triggerHaptic('selection');
                    setConfirmDelete(false);
                    onChangeSession(null);
                    onClose();
                  }}
                >
                  <span>{deleteBusy ? '正在删除账号…' : '确认永久删除'}</span>
                </button>
                <button
                  type="button"
                  className="ios-row is-button ios-row-center is-muted"
                  disabled={deleteBusy}
                  onClick={() => {
                    setConfirmDelete(false);
                    setErrorMsg('');
                  }}
                >
                  <span>取消</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="ios-row is-button ios-row-center is-destructive"
                onClick={() => {
                  triggerHaptic('selection');
                  setErrorMsg('');
                  setConfirmDelete(true);
                }}
              >
                <span>删除账号</span>
              </button>
            )}
          </IosGroup>
          {errorMsg && <p className="ios-form-error" role="alert">{errorMsg}</p>}
        </>
      ) : step === 'email' ? (
        <form onSubmit={handleSend}>
          {canUseAskBibleApp && (
            <IosGroup footer="已在「寻到」登录的，点一下就好，不用再收邮件。">
              <IosRow icon="book-open" title="用「寻到」登录" onClick={handleUseAskBibleApp} />
            </IosGroup>
          )}
          <IosGroup footer="输入邮箱后将发送一封确认登录邮件，无需设置密码。">
            <label className="ios-input-row">
              <span className="ios-input-label">邮箱</span>
              <input
                type="email"
                inputMode="email"
                enterKeyHint="send"
                autoComplete="email"
                autoCapitalize="off"
                autoCorrect="off"
                spellcheck={false}
                className="ios-field-input"
                placeholder="name@example.com"
                value={email}
                onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                required
              />
            </label>
          </IosGroup>
          {errorMsg && <p className="ios-form-error" role="alert">{errorMsg}</p>}
          <div className="ios-form-actions">
            <button type="submit" className="ios-primary-btn" disabled={busy || !email.trim()}>
              {busy ? '正在发送…' : '发送登录邮件'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <IosGroup footer={`已发送至 ${email.trim().toLowerCase()}`}>
            {link ? (
              <div className="ios-login-pick-box" data-testid="email-link-pick">
                <span className="ios-login-pick-label">登录识别码</span>
                <strong className="ios-login-pick-code">{link.pick}</strong>
                <p className="ios-login-pick-hint">
                  请打开邮箱中的登录邮件，点击确认并核对上方识别码，本页将自动完成登录。
                </p>
              </div>
            ) : (
              <form className="ios-login-otp-form" onSubmit={handleVerify}>
                <label className="ios-input-row">
                  <span className="ios-input-label">验证码</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    enterKeyHint="done"
                    maxLength={6}
                    className="ios-field-input"
                    placeholder="输入 6 位数字"
                    value={code}
                    onInput={(e) =>
                      setCode((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6))
                    }
                    required
                  />
                </label>
              </form>
            )}
          </IosGroup>
          {errorMsg && <p className="ios-form-error" role="alert">{errorMsg}</p>}
          {!link && (
            <div className="ios-form-actions">
              <button
                type="button"
                className="ios-primary-btn"
                disabled={busy || code.length !== 6}
                onClick={(e) => void handleVerify(e)}
              >
                {busy ? '验证中…' : '登录'}
              </button>
            </div>
          )}
          <IosGroup>
            <button
              type="button"
              className="ios-row is-button ios-row-center"
              disabled={busy}
              onClick={() => void sendOtp(email)}
            >
              <span>{busy ? '正在重发…' : '重新发送邮件'}</span>
            </button>
            <button
              type="button"
              className="ios-row is-button ios-row-center is-muted"
              onClick={() => {
                clearPendingEmailLogin();
                setStep('email');
                setLink(null);
                setErrorMsg('');
              }}
            >
              <span>更换邮箱</span>
            </button>
          </IosGroup>
        </>
      )}
    </IosSheet>
  );
}
