/**
 * 圣经目录选择（全系列共用组件，寻到 D-392）：旧约 / 新约 + 书卷 + 章号。
 * 一律两栏：左书卷右章号。手机（narrow）从底部升起；宽屏（wide）同一个样子，缩成居中的小面板。
 *
 * 正本只在 01AskBible `components/shared/bible-catalog/`，兄弟仓库里的是副本，不要直接改：
 * 改正本后在 01AskBible 跑 `npm run shared:sync`。
 * 只用浏览器自带接口，不依赖任何框架；颜色、留白、层级由宿主用 `--bcat-*` 变量给（见 README）。
 */

export type BibleCatalogBook = {
  /** 宿主自己的书卷编号，原样传回 onPick */
  id: string;
  /** 正典序号 1–66 */
  number: number;
  name: string;
  chapters: number;
  summary?: string;
  /** 文体标签 */
  tags?: string[];
  /** 年代 */
  era?: string;
  /** 左栏右侧的小字；不传显示章数（例：听到显示课数） */
  badge?: string;
};

/** 书卷卡下面的入口（例：听到「约翰·麦克阿瑟 58 课」） */
export type BibleCatalogLink = { label: string; note?: string; onClick: () => void };

export type BibleCatalogSection = {
  id: string;
  title: string;
  testament: "old" | "new";
  /** 分类色，任意 CSS 颜色（通常是 var(--…)） */
  accent: string;
  books: BibleCatalogBook[];
};

export type BibleCatalogLabels = {
  title: string;
  close: string;
  back: string;
  oldTestament: string;
  newTestament: string;
  finished: string;
  chapterCount: (total: number) => string;
  readCount: (read: number, total: number) => string;
  continueAt: (chapter: number) => string;
  chapterAria: (chapter: number, read: boolean) => string;
};

export type BibleCatalogOptions = {
  sections: BibleCatalogSection[];
  currentBookId: string;
  currentChapter: number;
  layout: "narrow" | "wide";
  labels: BibleCatalogLabels;
  /** 某卷读过的章；不传就不显示进度、已读标记和「接着读」 */
  readChapters?: (bookId: string) => ReadonlySet<number>;
  panelClass?: string;
  /** 直接嵌在页面里（不弹层、没有标题和关闭键）；高度自动占满到 --bcat-embed-bottom */
  embedded?: boolean;
  /** 只显示这一约，不出旧约 / 新约切换（宿主自己有分类栏时用） */
  lockTestament?: "old" | "new";
  /** 先选中哪一卷；不传就是 currentBookId */
  selectedBookId?: string;
  /** 某卷哪些章有内容，其余变灰不能点；返回 null 表示还不知道，全部可点 */
  contentChapters?: (bookId: string) => ReadonlySet<number> | null;
  /** 书卷卡下面的入口 */
  cardLinks?: (bookId: string) => BibleCatalogLink[];
  onSelect?: (bookId: string) => void;
  onPick: (bookId: string, chapter: number) => void;
  /** 收起动画结束、节点已移除后调用一次 */
  onClosed: () => void;
  /** 左上角返回键；不传就不显示 */
  onBack?: () => void;
  onHaptic?: (kind: "selection" | "light") => void;
};

export type BibleCatalogHandle = {
  update: (patch: Partial<BibleCatalogOptions>) => void;
  /** 播收起动画再移除 */
  close: () => void;
  /** 立即移除，不触发 onClosed */
  destroy: () => void;
};

const CLOSE_FALLBACK_MS = 420;
const NO_CHAPTERS: ReadonlySet<number> = new Set();
let openCount = 0;
let savedBodyOverflow = "";

type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | boolean | undefined | ((e: Event) => void)>;

function h(tag: string, attrs: Attrs, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (typeof value === "function") el.addEventListener(key, value);
    else if (key === "accent") el.style.setProperty("--bcat-accent", String(value));
    else el.setAttribute(key, value === true ? "" : value);
  }
  if (tag === "button") el.setAttribute("type", "button");
  for (const child of children) if (child) el.append(child);
  return el;
}

function icon(d: string, size: number): SVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.75");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

const ICON_BACK = "M14.5 6 9 12l5.5 6";
const ICON_FORWARD = "m9.5 6 5.5 6-5.5 6";

/** 接着读：读过的最大章 + 1；已到末章则取最小的未读章；没读过或已读完返回 null */
export function continueChapter(total: number, read: ReadonlySet<number>): number | null {
  if (total < 1 || read.size === 0 || read.size >= total) return null;
  const max = Math.max(...read);
  if (max < total && !read.has(max + 1)) return max + 1;
  for (let ch = 1; ch <= total; ch += 1) if (!read.has(ch)) return ch;
  return null;
}

/** 只滚自己的栏，不用 scrollIntoView（它会连带滚动外层页面） */
function reveal(box: HTMLElement | null, el: HTMLElement | null): void {
  if (!box || !el) return;
  const b = box.getBoundingClientRect();
  const e = el.getBoundingClientRect();
  box.scrollTop += e.top + e.height / 2 - (b.top + b.height / 2);
}

export function openBibleCatalog(host: HTMLElement, initial: BibleCatalogOptions): BibleCatalogHandle {
  let opts = initial;
  let selectedId = initial.selectedBookId ?? initial.currentBookId;
  let closing = false;
  let gone = false;
  let closeTimer = 0;

  const allBooks = () => opts.sections.flatMap((s) => s.books);
  const findBook = (id: string) => allBooks().find((b) => b.id === id);
  const sectionOf = (id: string) => opts.sections.find((s) => s.books.some((b) => b.id === id));
  if (!findBook(selectedId)) selectedId = allBooks()[0]?.id ?? "";
  let testament = opts.lockTestament ?? sectionOf(selectedId)?.testament ?? "old";

  const readOf = (id: string) => opts.readChapters?.(id) ?? NO_CHAPTERS;
  const pick = (id: string, chapter: number) => {
    if (closing || gone) return;
    opts.onHaptic?.("light");
    opts.onPick(id, chapter);
  };

  const embedded = initial.embedded === true;
  const root = h("div", { class: `bcat-root${embedded ? " is-embedded" : ""}`, role: "presentation" });
  const backdrop = h("button", { class: "bcat-backdrop", click: () => close() });
  const panel = h("div", embedded ? { role: "region" } : { role: "dialog", "aria-modal": "true" });
  const body = h("div", { class: "bcat-body" });
  if (embedded) root.append(panel);
  else root.append(backdrop, panel);

  // —— 章号格 ——
  function chapterGrid(book: BibleCatalogBook): HTMLElement {
    const read = readOf(book.id);
    const content = opts.contentChapters?.(book.id) ?? null;
    const grid = h("nav", { class: "bcat-chapters", "aria-label": book.name });
    for (let ch = 1; ch <= book.chapters; ch += 1) {
      const current = book.id === opts.currentBookId && ch === opts.currentChapter;
      const isRead = !current && read.has(ch);
      const cls = `bcat-chapter${current ? " is-current" : ""}${isRead ? " is-read" : ""}`;
      grid.append(
        h(
          "button",
          {
            class: cls,
            "aria-label": opts.labels.chapterAria(ch, isRead),
            "aria-current": current ? "page" : undefined,
            disabled: content !== null && !content.has(ch),
            click: () => pick(book.id, ch),
          },
          String(ch),
        ),
      );
    }
    return grid;
  }

  // —— 书卷卡（右栏顶部） ——
  function bookCard(book: BibleCatalogBook, section: BibleCatalogSection): HTMLElement {
    const { labels } = opts;
    const meta = [section.title, labels.chapterCount(book.chapters), book.era].filter(Boolean).join(" · ");
    const inner = h("div", { class: "bcat-card-body" });
    if (book.tags?.length) {
      inner.append(h("p", { class: "bcat-card-tags" }, ...book.tags.map((tag) => h("span", {}, tag))));
    }
    if (book.summary) inner.append(h("p", { class: "bcat-card-summary" }, book.summary));
    if (opts.readChapters) {
      const read = readOf(book.id);
      const done = read.size >= book.chapters;
      const fill = h("i", {});
      fill.style.width = `${Math.min(100, Math.round((read.size / book.chapters) * 100))}%`;
      inner.append(
        h(
          "div",
          { class: "bcat-card-progress" },
          h("span", { class: "bcat-card-track", "aria-hidden": "true" }, fill),
          h("span", {}, done ? labels.finished : labels.readCount(read.size, book.chapters)),
        ),
      );
      const next = continueChapter(book.chapters, read);
      if (next) {
        inner.append(
          h(
            "button",
            { class: "bcat-card-continue", click: () => pick(book.id, next) },
            h("span", {}, labels.continueAt(next)),
            icon(ICON_FORWARD, 14),
          ),
        );
      }
    }
    for (const link of opts.cardLinks?.(book.id) ?? []) {
      inner.append(
        h(
          "button",
          { class: "bcat-card-continue bcat-card-link", click: () => link.onClick() },
          h("span", {}, link.label, link.note ? h("small", {}, link.note) : null),
          icon(ICON_FORWARD, 14),
        ),
      );
    }
    return h(
      "section",
      { class: "bcat-card" },
      h("header", { class: "bcat-card-head" }, h("strong", {}, book.name), h("span", {}, meta)),
      inner.childNodes.length ? inner : null,
    );
  }

  // —— 手机两栏 ——
  function renderBody(): void {
    const { labels } = opts;
    const count = (key: "old" | "new") =>
      opts.sections.reduce((n, s) => n + (s.testament === key ? s.books.length : 0), 0);
    const seg = h("div", { class: "bcat-seg", role: "tablist" });
    for (const key of ["old", "new"] as const) {
      seg.append(
        h(
          "button",
          {
            role: "tab",
            "aria-selected": String(testament === key),
            class: testament === key ? "is-on" : undefined,
            click: () => switchTestament(key),
          },
          key === "old" ? labels.oldTestament : labels.newTestament,
          h("span", { class: "bcat-seg-count" }, String(count(key))),
        ),
      );
    }
    const left = h("div", { class: "bcat-books" });
    for (const section of opts.sections) {
      if (section.testament !== testament) continue;
      const block = h("div", { class: "bcat-block", accent: section.accent });
      block.append(h("p", { class: "bcat-block-title" }, section.title));
      for (const book of section.books) {
        const finished = opts.readChapters && readOf(book.id).size >= book.chapters;
        block.append(
          h(
            "button",
            { class: "bcat-book", "data-book": book.id, click: () => selectBook(book.id) },
            h("span", { class: `bcat-book-name${/^[\u4e00-\u9fff]{7,}$/.test(book.name) ? " is-long" : ""}` }, book.name),
            finished
              ? h("span", { class: "bcat-book-done", role: "img", "aria-label": labels.finished })
              : h("span", { class: "bcat-book-count", "aria-hidden": "true" }, book.badge ?? String(book.chapters)),
          ),
        );
      }
      left.append(block);
    }
    const cols = h("div", { class: "bcat-cols" }, left, h("div", { class: "bcat-right" }));
    body.replaceChildren(...(opts.lockTestament ? [cols] : [seg, cols]));
    markSelected();
    renderRight();
    reveal(left, left.querySelector<HTMLElement>('[aria-current="true"]'));
  }

  function renderRight(): void {
    const right = body.querySelector<HTMLElement>(".bcat-right");
    const book = findBook(selectedId);
    const section = sectionOf(selectedId);
    if (!right || !book || !section) return;
    right.style.setProperty("--bcat-accent", section.accent);
    right.replaceChildren(bookCard(book, section), chapterGrid(book));
    right.scrollTop = 0;
  }

  // —— 选书 / 换约 ——
  function markSelected(): void {
    for (const el of body.querySelectorAll<HTMLElement>("[data-book]")) {
      const on = el.dataset.book === selectedId;
      el.classList.toggle("is-on", on);
      el.classList.toggle("is-reading", el.dataset.book === opts.currentBookId);
      if (on) el.setAttribute("aria-current", "true");
      else el.removeAttribute("aria-current");
    }
  }

  function selectBook(id: string): void {
    opts.onHaptic?.("selection");
    selectedId = id;
    opts.onSelect?.(id);
    markSelected();
    renderRight();
  }

  function switchTestament(next: "old" | "new"): void {
    if (next === testament) return;
    opts.onHaptic?.("selection");
    testament = next;
    if (sectionOf(selectedId)?.testament !== next) {
      const reading = sectionOf(opts.currentBookId)?.testament === next ? opts.currentBookId : undefined;
      selectedId = reading ?? opts.sections.find((s) => s.testament === next)?.books[0]?.id ?? selectedId;
      opts.onSelect?.(selectedId);
    }
    renderBody();
  }

  // —— 整体 ——
  function render(): void {
    const { labels, layout } = opts;
    if (opts.lockTestament) {
      testament = opts.lockTestament;
      if (sectionOf(selectedId)?.testament !== testament) {
        selectedId = opts.sections.find((s) => s.testament === testament && s.books.length)?.books[0]?.id ?? selectedId;
      }
    }
    root.dataset.layout = layout;
    panel.className = ["bcat-panel", opts.panelClass].filter(Boolean).join(" ");
    panel.setAttribute("aria-label", labels.title);
    backdrop.setAttribute("aria-label", labels.close);
    if (embedded) {
      panel.replaceChildren(body);
      renderBody();
      return;
    }
    panel.replaceChildren(
      h(
        "header",
        { class: "bcat-head" },
        opts.onBack
          ? h("button", { class: "bcat-back", "aria-label": labels.back, click: () => opts.onBack?.() }, icon(ICON_BACK, 16))
          : h("span", { "aria-hidden": "true" }),
        h("h2", { class: "bcat-title" }, labels.title),
        h("span", { "aria-hidden": "true" }),
      ),
      body,
      h("button", { class: "bcat-close", click: () => close() }, labels.close),
    );
    renderBody();
  }

  /** 换数据重画时留住各栏滚到的位置 */
  function renderKeepingScroll(): void {
    const boxes = () => [...body.querySelectorAll<HTMLElement>(".bcat-books, .bcat-right")];
    const before = boxes().map((el) => el.scrollTop);
    const key = `${testament}|${selectedId}`;
    render();
    if (`${testament}|${selectedId}` !== key) return;
    boxes().forEach((el, i) => {
      el.scrollTop = before[i] ?? 0;
    });
  }

  /** 嵌入时：量出自己离页面顶部多远，高度由样式算到底栏为止 */
  function measureTop(): void {
    // 宿主直接换掉整页 HTML、没调 destroy 时自己收尾
    if (!root.isConnected) {
      teardown();
      return;
    }
    const top = root.getBoundingClientRect().top + window.scrollY;
    root.style.setProperty("--bcat-embed-top", `${Math.round(top)}px`);
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === "Escape") close();
  }

  function teardown(): void {
    if (gone) return;
    gone = true;
    window.clearTimeout(closeTimer);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", measureTop);
    root.remove();
    if (embedded) return;
    openCount -= 1;
    if (openCount === 0) document.body.style.overflow = savedBodyOverflow;
  }

  function close(): void {
    if (closing || gone) return;
    closing = true;
    if (embedded) {
      teardown();
      opts.onClosed();
      return;
    }
    root.classList.remove("is-open");
    const finish = () => {
      if (gone) return;
      teardown();
      opts.onClosed();
    };
    panel.addEventListener("transitionend", (e) => {
      if (e.target === panel && e.propertyName === "transform") finish();
    });
    // 系统关了动画（减弱动态效果）时没有 transitionend，靠定时收尾
    closeTimer = window.setTimeout(finish, CLOSE_FALLBACK_MS);
  }

  host.append(root);
  if (embedded) {
    window.addEventListener("resize", measureTop);
    measureTop();
  } else {
    if (openCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    openCount += 1;
    document.addEventListener("keydown", onKey);
  }
  render();
  // 先按收起位置排一次版，再加 is-open，滑入动画才会播
  void panel.offsetHeight;
  root.classList.add("is-open");

  return {
    update(patch) {
      const changed = (Object.keys(patch) as (keyof BibleCatalogOptions)[]).some((k) => opts[k] !== patch[k]);
      if (gone || !changed) return;
      opts = { ...opts, ...patch };
      if (patch.selectedBookId) selectedId = patch.selectedBookId;
      if (!findBook(selectedId)) selectedId = findBook(opts.currentBookId)?.id ?? allBooks()[0]?.id ?? "";
      renderKeepingScroll();
    },
    close,
    destroy: teardown,
  };
}
