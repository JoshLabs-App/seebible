/**
 * 独立「探索」页（与 AskBible 探索页对齐）：
 * 问候与头像（登录账号）/ 账号与读经进度 / 地图与探索 / 设置（主题/语言/分享/版本与检查更新）/ 系列软件推荐。
 * 全部复用 IosGroup / IosRow / IosSwitch / IosSegmented 与 tokens.css 令牌。
 */

import { useState } from 'preact/hooks';
import { APP_BUILD_TIME, getReleaseLabel } from '../data/appVersion';
import { ANDROID_APK_FILENAME, ANDROID_APK_URL } from '../data/downloadLinks';
import { appLocale, i18n, setAppLocale } from '../i18n';
import { applyThemeMode, themeMode } from '../state/worldSignals';
import {
  decorateSiblingSsoUrl,
  type AskBibleAccountSession,
  type AskBibleTodayPlan,
} from '../utils/askbibleAuth';
import { BRAND_META, buildAskBibleReadUrl } from '../utils/askbibleBridge';
import {
  checkPackUpdate,
  commitPendingPackSwap,
  getNativeShellProtocolVersion,
  getPackStatus,
  isNativeApp,
  openExternalUrl,
  shareContent,
  triggerHaptic,
  type PackStatusInfo,
} from '../utils/nativeBridge';
import { IosGroup, IosRow, IosSegmented, IosSwitch } from './IosSheet';
import {
  setSoundscapeEnabled,
  soundscapeEnabled,
} from '../audio/worldSoundscapeEngine';
import { SPECIAL_CHAPTER_CATALOG } from '../data/specials/catalog';
import { SfIcon } from './SfIcons';

interface SiblingAppItem {
  id: string;
  icon: string;
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  taglineEn: string;
  ios?: string;
  googlePlay?: string;
  android?: string;
  web?: string;
}

const SIBLING_APPS: SiblingAppItem[] = [
  {
    id: 'askbible',
    icon: '/sibling-apps/askbible.png',
    nameZh: 'AskBible',
    nameEn: 'AskBible',
    taglineZh: '安静地，回到经文。读经、听经、每日金句与读经计划。',
    taglineEn: 'Quietly, back to Scripture. Read, listen, daily verses and reading plans.',
    ios: 'https://apps.apple.com/app/id6771996188',
    googlePlay: 'https://play.google.com/store/apps/details?id=me.askbible',
    web: 'https://askbible.me/?from=kandao',
  },
  {
    id: 'tingdao',
    icon: '/sibling-apps/tingdao.png',
    nameZh: '听到',
    nameEn: '听到 · Sermons',
    taglineZh: '世界各地的查经与主日讲道，用中文听；按圣经书卷编排，可边听边读。',
    taglineEn: 'Bible studies and Sunday sermons from around the world, in Chinese. Arranged by book.',
    ios: 'https://apps.apple.com/app/id6812104595',
    android: 'https://td-media.askbible.me/download.html',
    web: 'https://td.askbible.me/?from=kandao',
  },
  {
    id: 'chadao',
    icon: '/sibling-apps/chadao.png',
    nameZh: '查到',
    nameEn: '查到 · Group Bible Study',
    taglineZh: '给小组长用的归纳法查经工具：读经、备课、带组、排期，一套做完。',
    taglineEn: 'An inductive Bible study tool for small-group leaders: read, prepare, lead and schedule.',
    ios: 'https://apps.apple.com/app/id6815240486',
    android: 'https://cd.askbible.me/',
  },
  {
    id: 'tovcore',
    icon: '/sibling-apps/tovcore.png',
    nameZh: '诗歌',
    nameEn: 'TovCore',
    taglineZh: '像电影评级一样，看一首诗歌的神学。苹果推荐用 Safari「添加到主屏幕」。',
    taglineEn: 'Worship songs rated like films — for their theology. Add to Home Screen in Safari.',
    android: 'https://tovcore.com/install/',
    web: 'https://tovcore.com/',
  },
];

export interface ExplorePageViewProps {
  accountSession: AskBibleAccountSession | null;
  onOpenLogin: () => void;
  bookId: string;
  bookName: string;
  chapter: number;
  completedCount: number;
  totalChapters: number;
  syncedTodayPlan?: AskBibleTodayPlan | null;
  onSelectPlanChapter?: (kandaoBookId: string, chapter: number) => void;
  onOpenPicker: () => void;
  onGoToRead: () => void;
  onEnterDeepSpace?: () => void;
  onBackToLegacy?: () => void;
  onOpenSpecialChapter?: (specialId: string) => void;
  onOpenMuseum?: () => void;
}

export function ExplorePageView({
  accountSession,
  onOpenLogin,
  bookId,
  bookName,
  chapter,
  completedCount,
  totalChapters,
  syncedTodayPlan,
  onSelectPlanChapter,
  onOpenPicker,
  onGoToRead,
  onEnterDeepSpace,
  onBackToLegacy,
  onOpenSpecialChapter,
  onOpenMuseum,
}: ExplorePageViewProps) {
  const isEn = appLocale.value === 'en';
  const [packStatus, setPackStatus] = useState<PackStatusInfo>(() => getPackStatus());
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [checkUpdateMsg, setCheckUpdateMsg] = useState<string>('');
  const [shareMsg, setShareMsg] = useState<string>('');
  const [copyShareState, setCopyShareState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const displayName = accountSession?.user.name?.trim() || accountSession?.user.email || '';
  const initial = displayName ? displayName.charAt(0).toUpperCase() : '';
  const greetingTitle = accountSession
    ? isEn
      ? `Peace, ${displayName}`
      : `平安，${displayName}`
    : isEn
      ? 'Peace, Pilgrim'
      : '平安，天路客';
  const greetingSub = accountSession
    ? `${accountSession.user.email} · ${isEn ? 'Explore & Settings' : '探索与设置'}`
    : isEn
      ? 'Tap to sign in with AskBible and sync progress'
      : '点击登录 AskBible 账号，同步读经进度';

  const handleCheckUpdate = () => {
    if (checkingUpdate) return;
    triggerHaptic('selection');
    setCheckingUpdate(true);
    setCheckUpdateMsg(i18n.value.settings.checkingMsg);
    void checkPackUpdate()
      .then((res) => {
        const latest = getPackStatus();
        setPackStatus(latest);
        if (!res.reachable) {
          setCheckUpdateMsg(i18n.value.settings.offlineCacheMsg);
        } else if (res.readyToSwap) {
          setCheckUpdateMsg(i18n.value.settings.readyToSwapMsg);
          commitPendingPackSwap();
          if (getNativeShellProtocolVersion() < 1) {
            window.setTimeout(() => window.location.reload(), 350);
          }
        } else if (res.updated) {
          setCheckUpdateMsg(i18n.value.settings.updatedMsg());
        } else {
          setCheckUpdateMsg(i18n.value.settings.upToDateMsg(getReleaseLabel(appLocale.value === 'en')));
        }
      })
      .finally(() => setCheckingUpdate(false));
  };

  const handleCopyShareList = async () => {
    triggerHaptic('selection');
    const text = i18n.value.settings.shareListText;
    let ok = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    setCopyShareState(ok ? 'copied' : 'failed');
    window.setTimeout(() => setCopyShareState('idle'), 2000);
  };

  return (
    <main className="explore-standalone-page" aria-label={isEn ? 'Explore & Settings' : '探索与设置'}>
      <div className="explore-standalone-inner">
        {/* 顶部问候与账号头像行（与 AskBible 探索页对齐） */}
        <header className="explore-hero-row">
          <button
            type="button"
            className="explore-hero-greeting"
            onClick={() => {
              triggerHaptic('selection');
              onOpenLogin();
            }}
          >
            <h1 className="explore-hero-title">{greetingTitle}</h1>
            <p className={`explore-hero-sub${accountSession ? '' : ' is-prompt'}`}>
              {greetingSub}
            </p>
          </button>
          <button
            type="button"
            className="explore-avatar-btn"
            aria-label={isEn ? 'Account and sign in' : '账号与登录'}
            onClick={() => {
              triggerHaptic('selection');
              onOpenLogin();
            }}
          >
            {initial ? (
              <span className="explore-avatar-initial">{initial}</span>
            ) : (
              <SfIcon name="person" size={20} />
            )}
          </button>
        </header>

        {/* 账号与当前读经进度 */}
        <IosGroup>
          <IosRow
            icon="person"
            title={
              accountSession
                ? accountSession.user.name
                : isEn
                  ? 'Sign in with AskBible'
                  : '登录 AskBible 账号'
            }
            sub={
              accountSession
                ? `${accountSession.user.email} · ${isEn ? 'Synced' : '已同步读经进度'}`
                : isEn
                  ? 'Sync reading plans and completed chapters across devices'
                  : '跨设备同步读经计划与章节完成状态'
            }
            value={accountSession ? (isEn ? 'Manage' : '管理') : isEn ? 'Sign in' : '登录'}
            onClick={() => {
              triggerHaptic('selection');
              onOpenLogin();
            }}
          />
          <IosRow
            icon="play-circle"
            title={`${bookName} · ${isEn ? `Chapter ${chapter}` : `第 ${chapter} 章`}`}
            sub={
              isEn
                ? `${completedCount}/${totalChapters} chapters completed · Tap to resume`
                : `已读 ${completedCount}/${totalChapters} 章 · 点击继续听读`
            }
            onClick={() => {
              triggerHaptic('selection');
              onGoToRead();
            }}
          />
          <IosRow
            icon="book-open"
            title={i18n.value.settings.openAskBible}
            sub={`${bookName} ${chapter} · askbible.me`}
            onClick={() => {
              triggerHaptic('light');
              const rawUrl = buildAskBibleReadUrl(
                bookId,
                chapter,
                appLocale.value === 'en' ? 'en' : 'zh-CN',
              );
              void decorateSiblingSsoUrl(rawUrl, accountSession?.sessionToken).then((url) => {
                openExternalUrl(url);
              });
            }}
          />
        </IosGroup>

        {/* 与 AskBible 互通的今日读经计划 */}
        {syncedTodayPlan && syncedTodayPlan.items.length > 0 && (
          <IosGroup
            footer={
              accountSession
                ? isEn
                  ? 'Reading or listening here automatically checks off your AskBible plan.'
                  : '在「看到」与 AskBible 听完或读完本章，两边读经计划自动同步打卡。'
                : isEn
                  ? 'Sign in to sync your reading plan across AskBible and sibling apps.'
                  : '登录后与 AskBible、查到、听到实时同步读经计划与打卡进度。'
            }
          >
            <IosRow
              icon="book-open"
              title={
                isEn
                  ? syncedTodayPlan.planName.en
                  : syncedTodayPlan.planName.zhCN
              }
              value={`${syncedTodayPlan.doneCount}/${syncedTodayPlan.totalCount}`}
            />
            {syncedTodayPlan.items.map((item) => (
              <IosRow
                key={item.itemKey}
                icon={item.done ? 'check' : 'book-open'}
                title={isEn ? item.label.en : item.label.zhCN}
                value={item.done ? (isEn ? 'Done' : '已读') : isEn ? 'Listen' : '听读'}
                onClick={() => {
                  triggerHaptic('selection');
                  onSelectPlanChapter?.(item.kandaoId, item.startChapter);
                }}
              />
            ))}
          </IosGroup>
        )}

        {/* 3D 奇观特别章（真实大地图飞抵对应圣地后无缝进入） */}
        {onOpenSpecialChapter && (
          <IosGroup
            footer={
              isEn
                ? '3D Epic Chapters: flies the Holy Land atlas straight to each site before entering the interactive 3D spectacle.'
                : '3D 奇观特别章：从真实圣地大地图飞抵经文发生地，再无缝潜入立体奇观剧场。'
            }
          >
            {SPECIAL_CHAPTER_CATALOG.map((item) => (
              <IosRow
                key={item.id}
                icon={item.icon}
                title={item.title}
                sub={`${item.chapterLabel} · ${item.placeLabel} · ${item.actsCount} 幕`}
                value={isEn ? 'Enter' : '进入'}
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenSpecialChapter(item.id);
                }}
              />
            ))}
          </IosGroup>
        )}

        {/* 地图与探索工具 */}
        <IosGroup>
          {onOpenMuseum && (
            <IosRow
              icon="book-open"
              title={isEn ? 'Bible Museum Archive' : '圣经博物馆资料库'}
              sub={
                isEn
                  ? 'Frozen sources · Jerusalem S-tier dossier (13 artifacts)'
                  : '冻结史料考据 · 耶路撒冷 S 级定案 14 件典藏展品'
              }
              value={isEn ? 'Enter' : '进入'}
              onClick={() => {
                triggerHaptic('selection');
                onOpenMuseum();
              }}
            />
          )}
          <IosRow
            icon="compass"
            title={isEn ? 'Browse 66 Books' : '圣经书卷目录'}
            sub={isEn ? 'Jump to any book or chapter' : '选择 66 卷与章节直飞现场'}
            onClick={() => {
              triggerHaptic('selection');
              onOpenPicker();
            }}
          />
          {onEnterDeepSpace && (
            <IosRow
              icon="galaxy"
              title={isEn ? 'Enter Deep Space View' : '飞入深空宇宙'}
              sub={isEn ? 'Earth, solar system & galaxy scale' : '地球、太阳系与银河宏观视角'}
              onClick={() => {
                triggerHaptic('light');
                onEnterDeepSpace();
              }}
            />
          )}
          {onBackToLegacy && (
            <IosRow
              icon="map"
              title={isEn ? 'Classic 3D Diorama Mode' : '切换微缩沙盘视图'}
              sub={isEn ? '7 biblical eras miniature scenes' : '七大时代精品微缩实景与人物'}
              onClick={() => {
                triggerHaptic('light');
                onBackToLegacy();
              }}
            />
          )}
        </IosGroup>

        {/* 设置（主题、语言、分享、安装、版本与检查更新） */}
        <IosGroup
          footer={
            checkUpdateMsg ||
            (isEn
              ? 'Updates are checked quietly in the background and applied when idle.'
              : '版本更新会在后台静默检查并在空闲时切换。')
          }
        >
          <IosRow
            icon={themeMode.value === 'light' ? 'moon' : 'sun'}
            title={i18n.value.settings.appearanceLabel}
            trailing={
              <IosSwitch
                label={i18n.value.settings.appearanceLabel}
                checked={themeMode.value === 'dark'}
                onChange={() => {
                  triggerHaptic('selection');
                  const next = themeMode.value === 'light' ? 'dark' : 'light';
                  applyThemeMode(next);
                }}
              />
            }
          />
          <IosRow
            icon={soundscapeEnabled.value ? 'volume' : 'volume-off'}
            title={i18n.value.settings.soundscapeLabel}
            sub={i18n.value.settings.soundscapeSub}
            trailing={
              <IosSwitch
                label={i18n.value.settings.soundscapeLabel}
                checked={soundscapeEnabled.value}
                onChange={(next) => {
                  triggerHaptic('selection');
                  setSoundscapeEnabled(next);
                }}
              />
            }
          />
          <IosRow
            icon="globe"
            title={i18n.value.settings.languageLabel}
            sub={i18n.value.settings.languageSub}
            stacked
            trailing={
              <IosSegmented<'zh-CN' | 'en'>
                label={i18n.value.settings.languageLabel}
                value={appLocale.value === 'en' ? 'en' : 'zh-CN'}
                options={[
                  { value: 'zh-CN', label: i18n.value.settings.languageZh },
                  { value: 'en', label: i18n.value.settings.languageEn },
                ]}
                onChange={(v) => {
                  triggerHaptic('selection');
                  setAppLocale(v);
                }}
              />
            }
          />
          <IosRow
            icon="share"
            title={i18n.value.settings.shareTitle}
            sub={shareMsg || undefined}
            onClick={() => {
              triggerHaptic('light');
              void shareContent({
                title: i18n.value.settings.shareBodyTitle,
                text: i18n.value.settings.shareBodyText,
                url: BRAND_META.url,
              }).then((ok) => {
                if (!isNativeApp()) {
                  setShareMsg(
                    ok
                      ? i18n.value.settings.shareInvoked
                      : i18n.value.settings.shareFallback(BRAND_META.url),
                  );
                }
              });
            }}
          />
          <IosRow
            icon="download"
            title={i18n.value.settings.androidTitle}
            sub={i18n.value.settings.androidDesc}
            href={ANDROID_APK_URL}
            download={ANDROID_APK_FILENAME}
          />
          <IosRow
            icon="settings"
            title={i18n.value.settings.versionPrefix(getReleaseLabel(isEn))}
            sub={
              (APP_BUILD_TIME
                ? `${isEn ? 'Updated' : '更新时间'} ${APP_BUILD_TIME} · `
                : '') +
              (packStatus.platform === 'android'
                ? i18n.value.settings.platformAndroid
                : packStatus.platform === 'ios'
                  ? i18n.value.settings.platformIos
                  : i18n.value.settings.platformWeb) +
              ' · ' +
              (packStatus.isHotPack ? i18n.value.settings.hotPack : i18n.value.settings.builtinPack)
            }
          />
          <IosRow
            icon="refresh"
            title={checkingUpdate ? i18n.value.settings.checkingUpdate : i18n.value.settings.checkUpdate}
            disabled={checkingUpdate}
            onClick={handleCheckUpdate}
          />
        </IosGroup>

        {/* 其它软件推荐（系列软件，与 AskBible 探索页同源） */}
        <section className="explore-sibling-section" aria-label={isEn ? 'More Apps' : '系列软件'}>
          <div className="explore-section-head">
            <h2 className="explore-section-title">{isEn ? 'More Apps' : '系列软件'}</h2>
            <p className="explore-section-sub">
              {isEn
                ? 'A few other things we make, all around Scripture.'
                : '我们做的另外几样，也都围着圣经。'}
            </p>
          </div>

          <div className="explore-sibling-card">
            {SIBLING_APPS.map((app, index) => {
              const name = isEn ? app.nameEn : app.nameZh;
              const tagline = isEn ? app.taglineEn : app.taglineZh;
              const links: { label: string; href: string; primary?: boolean }[] = [];
              if (app.ios) links.push({ label: 'App Store', href: app.ios, primary: true });
              if (app.googlePlay) {
                links.push({ label: 'Google Play', href: app.googlePlay, primary: links.length === 0 });
              }
              if (app.android) {
                links.push({
                  label: isEn ? 'Android' : '安卓下载',
                  href: app.android,
                  primary: links.length === 0,
                });
              }
              if (app.web) {
                links.push({
                  label: isEn ? 'Web' : '网页版',
                  href: app.web,
                  primary: links.length === 0,
                });
              }

              return (
                <div
                  key={app.id}
                  className={`explore-sibling-row${index > 0 ? ' is-divided' : ''}`}
                >
                  <img
                    src={app.icon}
                    alt=""
                    width={42}
                    height={42}
                    loading="lazy"
                    decoding="async"
                    className="explore-sibling-icon"
                  />
                  <div className="explore-sibling-body">
                    <div className="explore-sibling-title">{name}</div>
                    <p className="explore-sibling-desc">{tagline}</p>
                    <div className="explore-sibling-actions">
                      {links.map((link) => (
                        <button
                          key={`${app.id}-${link.label}`}
                          type="button"
                          className={`explore-sibling-pill${link.primary ? ' is-primary' : ''}`}
                          onClick={() => {
                            triggerHaptic('light');
                            void decorateSiblingSsoUrl(
                              link.href,
                              accountSession?.sessionToken,
                            ).then((url) => {
                              openExternalUrl(url);
                            });
                          }}
                        >
                          {link.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="explore-share-list-btn"
            onClick={() => {
              void handleCopyShareList();
            }}
          >
            {copyShareState === 'copied'
              ? i18n.value.settings.copyShareListCopied
              : copyShareState === 'failed'
                ? i18n.value.settings.copyShareListFailed
                : i18n.value.settings.copyShareList}
          </button>
        </section>
      </div>
    </main>
  );
}
