import type { BibleCatalogLabels } from "./bible-catalog";

/** 共用目录的全部文案；各软件不自己写，改这里一处 */
export function bibleCatalogLabels(locale: "zh-CN" | "zh-TW" | "en" = "zh-CN"): BibleCatalogLabels {
  if (locale === "en") {
    return {
      title: "Go to chapter",
      close: "Close",
      back: "Back to Bible home",
      oldTestament: "Old Testament",
      newTestament: "New Testament",
      finished: "Finished",
      chapterCount: (n) => `${n} chapters`,
      readCount: (read, total) => `Read ${read}/${total}`,
      continueAt: (ch) => `Continue: chapter ${ch}`,
      chapterAria: (ch, read) => (read ? `Chapter ${ch}, read` : `Chapter ${ch}`),
    };
  }
  const tw = locale === "zh-TW";
  return {
    title: tw ? "跳轉章節" : "跳转章节",
    close: tw ? "關閉" : "关闭",
    back: tw ? "返回聖經首頁" : "返回圣经首页",
    oldTestament: tw ? "舊約" : "旧约",
    newTestament: tw ? "新約" : "新约",
    finished: tw ? "已讀完" : "已读完",
    chapterCount: (n) => `共 ${n} 章`,
    readCount: (read, total) => `${tw ? "已讀" : "已读"} ${read}/${total}`,
    continueAt: (ch) => `${tw ? "接著讀" : "接着读"} 第 ${ch} 章`,
    chapterAria: (ch, read) => (read ? `第 ${ch} 章，${tw ? "已讀" : "已读"}` : `第 ${ch} 章`),
  };
}
