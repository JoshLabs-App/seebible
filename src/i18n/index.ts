/**
 * SeeBible (3D Bible Atlas) — Reactive i18n Store
 * Defaults to Simplified Chinese (`zh-CN`), with `?lang=` or persisted preference to switch to `en`.
 */

import { computed, signal } from '@preact/signals';
import { EN_MESSAGES } from './en';
import { ZH_MESSAGES } from './zh';
import type { AppLocale, I18nMessages } from './types';

export type { AppLocale, I18nMessages } from './types';

const STORAGE_KEY = 'seebible_locale';

function resolveInitialLocale(): AppLocale {
  if (typeof window === 'undefined') return 'zh-CN';
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang')?.trim().toLowerCase() ?? '';
    if (urlLang === 'en' || urlLang.startsWith('en-')) return 'en';
    if (urlLang === 'zh' || urlLang.startsWith('zh-')) return 'zh-CN';

    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh-CN') return saved;
  } catch {
    // Ignore storage/URL access errors
  }
  return 'zh-CN';
}

export const appLocale = signal<AppLocale>(resolveInitialLocale());

export const i18n = computed<I18nMessages>(() =>
  appLocale.value === 'zh-CN' ? ZH_MESSAGES : EN_MESSAGES,
);

export function isZhLocale(): boolean {
  return appLocale.value === 'zh-CN';
}

export function applyLocaleToDocument(locale: AppLocale): void {
  if (typeof document === 'undefined') return;
  const msgs = locale === 'zh-CN' ? ZH_MESSAGES : EN_MESSAGES;
  document.documentElement.lang = locale;
  document.title = msgs.brand.docTitle;
}

export function setAppLocale(locale: AppLocale, persist = true): void {
  appLocale.value = locale;
  applyLocaleToDocument(locale);
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage quota/sandbox errors
    }
  }
}

export function toggleAppLocale(): void {
  setAppLocale(appLocale.value === 'en' ? 'zh-CN' : 'en');
}

/**
 * Helper for bilingual data fields where English is the base configuration.
 * Falls back to English when `zhText` is absent or locale is `en`.
 */
export function pickLocaleText(enText: string, zhText?: string): string {
  if (appLocale.value === 'zh-CN' && zhText && zhText.trim().length > 0) {
    return zhText;
  }
  return enText;
}

// Initialize document lang & title on module load
applyLocaleToDocument(appLocale.value);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    const next: AppLocale = e.newValue === 'en' ? 'en' : 'zh-CN';
    if (appLocale.value !== next) {
      appLocale.value = next;
      applyLocaleToDocument(next);
    }
  });
}
