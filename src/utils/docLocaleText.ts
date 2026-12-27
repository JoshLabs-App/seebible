/**
 * 按界面语言取一边文字，但不引整个 i18n（i18n 一进某个按需包，打包器会把它从启动包里拆成独立文件，多一个启动请求）。
 * 读 <html lang>（界面切语言时 i18n 的 applyLocaleToDocument 会写它）。博物馆首页、天文馆、共用小标签 CosmosKindTag 用它；
 * 取舍：不会在语言切换那一刻自动重画，下一次渲染才换。
 */
export function docLocaleText(zh: string, en: string): string {
  return typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('en') ? en : zh;
}
