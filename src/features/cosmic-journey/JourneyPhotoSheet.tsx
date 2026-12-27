/**
 * 路线实拍卡点开后的整页讲解（事项 243 · T6，按需包，点开才下载）：顶栏（回到飞行）加一块嵌进来的博物馆页，
 * 里面就是天文馆同一张讲解卡 CosmosExhibitCard 与同一个看图器（/museum?embed=1&hall=cosmos-hall&card=<id>&bare=1）。
 * 为什么嵌页而不直接引组件：讲解卡与看图器在博物馆的包里，太空这边再引一份，打包器会把博物馆几个包重新拆分，
 * 迦百农短链的随页预载和博物馆内嵌预载就各多两个文件（实测）。嵌页不动任何包的划分，首屏一个请求都不加。
 * 不带「飞到这里」（人已经在太空里）。Esc 或「回到飞行」收起。
 * T7：同一个整页浮层也装「图片与数据来源」页（hall=cosmos-sources），入口在太空「资料」面板和设置面板，
 * 用 openSourcesSheet() 打开（动态引入，点开才下载；不进首屏、不进博物馆预载）。
 */
import "../../styles/shell/cosmic-photo-card.css";
import { render, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import { SfIcon } from "../../components/SfIcons";
import type { CosmosExhibit } from "../../data/cosmos/cosmosExhibits";
import { docLocaleText } from "../../utils/docLocaleText";

export interface JourneyPhotoSheetProps {
  exhibit: CosmosExhibit;
  onClose: () => void;
}

/** 整页浮层要挂到 #app 下：经文块有位移变换，fixed 会被它框住（同 MuseumPhotoWall 的 AppLayer，那个在博物馆的包里不能引） */
function Layer({ children }: { children: ComponentChildren }) {
  const host = useMemo(() => document.createElement("div"), []);
  useLayoutEffect(() => {
    (document.getElementById("app") ?? document.body).appendChild(host);
    return () => {
      render(null, host);
      host.remove();
    };
  }, [host]);
  useLayoutEffect(() => {
    render(<>{children}</>, host);
  });
  return null;
}

function embedUrl(query: string): string {
  const base = /^\/web(\/|$)/i.test(location.pathname) ? "/web" : "";
  const theme = document.documentElement.getAttribute("data-theme");
  const en = document.documentElement.lang.toLowerCase().startsWith("en");
  return `${base}/museum?embed=1&bare=1&${query}${theme === "dark" || theme === "light" ? `&theme=${theme}` : ""}${en ? "&lang=en" : ""}`;
}

/** 整页浮层 + 顶栏 + 嵌进来的博物馆页：实拍卡讲解页与来源页共用 */
export function EmbedSheet({
  title,
  query,
  backLabel,
  onClose,
}: {
  title: string;
  query: string;
  backLabel: string;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <Layer>
      <div
        className="cosmic-photo-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="cosmic-photo-sheet-bar">
          <button
            type="button"
            className="cosmic-photo-sheet-back"
            onClick={onClose}
          >
            <SfIcon name="chevron-left" size={16} />
            <span>{backLabel}</span>
          </button>
          <span className="cosmic-photo-sheet-title">{title}</span>
          <span className="cosmic-photo-sheet-spacer" aria-hidden="true" />
        </header>
        {!loaded && (
          <p className="cosmic-photo-sheet-wait">
            {docLocaleText("正在打开…", "Opening…")}
          </p>
        )}
        <iframe
          className={`cosmic-photo-sheet-frame${loaded ? " is-loaded" : ""}`}
          src={embedUrl(query)}
          title={title}
          onLoad={() => setLoaded(true)}
        />
      </div>
    </Layer>
  );
}

export function JourneyPhotoSheet({
  exhibit,
  onClose,
}: JourneyPhotoSheetProps) {
  return (
    <EmbedSheet
      title={docLocaleText(exhibit.title.zh, exhibit.title.en)}
      query={`hall=cosmos-hall&card=${encodeURIComponent(exhibit.id)}`}
      backLabel={docLocaleText("回到飞行", "Back to the flight")}
      onClose={onClose}
    />
  );
}

let sourcesHost: HTMLDivElement | null = null;

/** 打开「图片与数据来源」页：太空「资料」面板与设置面板都调它（自己挂一个宿主节点，不占调用方的状态） */
export function openSourcesSheet(backLabel?: string): void {
  if (sourcesHost) return;
  const host = document.createElement("div");
  sourcesHost = host;
  const close = () => {
    render(null, host);
    host.remove();
    sourcesHost = null;
  };
  document.body.appendChild(host);
  render(
    <EmbedSheet
      title={docLocaleText("图片与数据来源", "Image and data credits")}
      query="hall=cosmos-sources"
      backLabel={backLabel ?? docLocaleText("返回", "Back")}
      onClose={close}
    />,
    host,
  );
}
