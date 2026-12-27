import { IosGroup, IosRow, IosSegmented, IosSheet, IosSwitch } from '../../components/IosSheet';
import { ANDROID_APK_FILENAME, ANDROID_APK_URL } from '../../data/downloadLinks';
import { appLocale, i18n, setAppLocale } from '../../i18n';
import { themeMode } from '../../state/worldSignals';
import { BRAND_META, buildAskBibleReadUrl } from '../../utils/askbibleBridge';
import { isNativeApp, openExternalUrl, triggerHaptic, type PackStatusInfo } from '../../utils/nativeBridge';

export interface SettingsSheetModalProps {
  appVersion: string;
  appBuildTime: string;
  packStatus: PackStatusInfo;
  checkingUpdate: boolean;
  checkUpdateMsg: string;
  shareMsg: string;
  installPromptMsg: string;
  embed: boolean;
  deepLinkLang: 'zh-CN' | 'zh-TW' | 'en';
  bookId: string;
  chapter: number;
  onClose: () => void;
  onToggleTheme: () => void;
  onShare: () => void;
  onInstall: () => void;
  onCheckUpdate: () => void;
}

export function SettingsSheetModal({
  appVersion,
  appBuildTime,
  packStatus,
  checkingUpdate,
  checkUpdateMsg,
  shareMsg,
  installPromptMsg,
  embed,
  deepLinkLang,
  bookId,
  chapter,
  onClose,
  onToggleTheme,
  onShare,
  onInstall,
  onCheckUpdate,
}: SettingsSheetModalProps) {
  const msg = i18n.value;
  return (
    <IosSheet title={msg.settings.title} ariaLabel={msg.settings.title} onClose={onClose}>
      <IosGroup>
        <IosRow
          title={msg.settings.languageLabel}
          sub={msg.settings.languageSub}
          icon="globe"
          stacked
          trailing={
            <IosSegmented<'zh-CN' | 'en'>
              label={msg.settings.languageLabel}
              value={appLocale.value === 'en' ? 'en' : 'zh-CN'}
              options={[
                { value: 'zh-CN', label: msg.settings.languageZh },
                { value: 'en', label: msg.settings.languageEn },
              ]}
              onChange={(v) => {
                triggerHaptic('selection');
                setAppLocale(v);
              }}
            />
          }
        />
        <IosRow
          title={msg.settings.appearanceLabel}
          icon={themeMode.value === 'light' ? 'moon' : 'sun'}
          trailing={
            <IosSwitch
              label={msg.settings.appearanceLabel}
              checked={themeMode.value === 'dark'}
              onChange={onToggleTheme}
            />
          }
        />
      </IosGroup>

      {!embed && (
        <IosGroup>
          <IosRow
            title={msg.settings.openAskBible}
            sub={`${msg.brand.full} · ${BRAND_META.domain}`}
            icon="book-open"
            onClick={() =>
              openExternalUrl(
                buildAskBibleReadUrl(bookId, chapter, appLocale.value === 'en' ? 'en' : deepLinkLang),
              )
            }
          />
          <IosRow
            title={msg.settings.shareTitle}
            sub={shareMsg || undefined}
            icon="share"
            onClick={onShare}
          />
          {!isNativeApp() && (
            <IosRow
              title={msg.settings.installAction}
              sub={installPromptMsg || msg.settings.installDefaultHint}
              icon="plus"
              onClick={onInstall}
            />
          )}
          <IosRow
            title={msg.settings.androidTitle}
            sub={msg.settings.androidDesc}
            icon="download"
            href={ANDROID_APK_URL}
            download={ANDROID_APK_FILENAME}
          />
        </IosGroup>
      )}

      <IosGroup footer={msg.brand.familyFooter}>
        <IosRow
          title={msg.settings.versionPrefix(appVersion)}
          sub={
            (appBuildTime
              ? `${appLocale.value === 'en' ? 'Updated' : '更新时间'} ${appBuildTime} · `
              : '') +
            (packStatus.platform === 'android'
              ? msg.settings.platformAndroid
              : packStatus.platform === 'ios'
                ? msg.settings.platformIos
                : msg.settings.platformWeb) +
            ' · ' +
            (packStatus.isHotPack ? msg.settings.hotPack : msg.settings.builtinPack)
          }
        />
        <IosRow
          title={checkingUpdate ? msg.settings.checkingUpdate : msg.settings.checkUpdate}
          sub={checkUpdateMsg || undefined}
          icon="refresh"
          disabled={checkingUpdate}
          onClick={onCheckUpdate}
        />
      </IosGroup>
    </IosSheet>
  );
}
