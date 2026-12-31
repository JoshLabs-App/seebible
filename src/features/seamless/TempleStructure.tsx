/**
 * 所罗门圣殿「整体与结构」（第二期）：平面图、纵剖面图、南立面图。
 * 全部按经文肘制比例用 SVG 代码绘制（1 肘 = 7 个图单位），线条与标注规范化；
 * 尺寸以列王纪上 6–7 章、历代志下 3–4 章为准，米制换算（1 肘约 0.457 米）标注为学者重建口径。
 * 经文未记的部分（祭司内院范围、至圣所上方空间用途、殿廊高度异文）在图注里逐项分清，
 * 不画成事实。点图上的分区可跳到导览对应站（整体经站点到细节）。
 * 视觉为羊皮古卷样板（D-595，规格见 docs/MUSEUM-DIAGRAM-STYLE.md）：纸面由 CSS 程序纹理生成，
 * 墨线经 feTurbulence 位移出手工绘感——滤镜只作用于图形，绝不作用于文字，标注永远清晰可读。
 */
import { useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import '../../styles/seamless/museum-3d.css';
import '../../styles/seamless/temple-tour.css';

type ViewKey = 'plan' | 'section' | 'elevation';

const VIEWS: { key: ViewKey; label: string }[] = [
  { key: 'plan', label: '平面图' },
  { key: 'section', label: '纵剖面图' },
  { key: 'elevation', label: '南立面图' },
];

interface ZoneProps {
  stop: number;
  label: string;
  onJump: (stop: number) => void;
  children: preact.ComponentChildren;
}

function Zone({ stop, label, onJump, children }: ZoneProps) {
  return (
    <g
      className="temple-structure-zone"
      role="button"
      aria-label={'跳到导览：' + label}
      onClick={() => onJump(stop)}
      filter="url(#ts-rough)"
    >
      <title>{label} · 点按跳到这一站</title>
      {children}
    </g>
  );
}

/** 羊皮古卷手绘感滤镜定义（三视图共用同一 id，每幅图只挂一份）。 */
function ParchmentDefs() {
  return (
    <defs>
      <filter id="ts-rough" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="2" seed="7" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
      </filter>
    </defs>
  );
}

/** 古地图式双线框：外粗内细，绕整幅图一圈，只描边不拦点按。 */
function ParchmentFrame({ w, h }: { w: number; h: number }) {
  return (
    <g aria-hidden="true" style="pointer-events:none">
      <rect x={10} y={10} width={w - 20} height={h - 20} className="ts-frame ts-frame-outer" />
      <rect x={19} y={19} width={w - 38} height={h - 38} className="ts-frame ts-frame-inner" />
    </g>
  );
}

function PlanView({ onJump }: { onJump: (s: number) => void }) {
  return (
    <svg viewBox="0 0 980 620" className="temple-structure-svg" role="img" aria-label="所罗门圣殿平面图">
      <ParchmentDefs />
      <ParchmentFrame w={980} h={620} />
      {/* 祭司内院（范围为重建示意） */}
      <Zone stop={1} label="祭司内院与铜祭坛" onJump={onJump}>
        <rect x={672} y={110} width={288} height={400} className="tsz-court" />
      </Zone>
      <text x={811} y={138} textAnchor="middle" className="ts-text-sm">
        祭司内院（范围为重建示意）
      </text>
      {/* 铜祭坛 20×20 */}
      <Zone stop={1} label="铜祭坛" onJump={onJump}>
        <rect x={742} y={240} width={140} height={140} className="tsz-bronze" />
      </Zone>
      <text x={812} y={305} textAnchor="middle" className="ts-text">
        铜祭坛
      </text>
      <text x={812} y={326} textAnchor="middle" className="ts-text-sm">
        20 × 20 肘
      </text>
      {/* 铜海 Ø10（殿的东南） */}
      <Zone stop={1} label="铜海" onJump={onJump}>
        <circle cx={702} cy={458} r={34} className="tsz-bronze" />
      </Zone>
      <text x={702} y={463} textAnchor="middle" className="ts-text-sm">
        铜海
      </text>
      {/* 盆座：殿前南北各五 */}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={'ln' + i} filter="url(#ts-rough)">
          <rect x={752 + i * 44} y={168} width={24} height={24} className="tsz-bronze" />
          <rect x={752 + i * 44} y={420} width={24} height={24} className="tsz-bronze" />
        </g>
      ))}
      <text x={840} y={160} textAnchor="middle" className="ts-text-sm">
        盆座十个（南北各五）
      </text>
      {/* 旁屋（北、南、西三面，下宽五肘、中六肘、上七肘，图按上层七肘外轮廓） */}
      <g filter="url(#ts-rough)">
        <rect x={170} y={191} width={490} height={49} className="tsz-side" />
        <rect x={170} y={380} width={490} height={49} className="tsz-side" />
        <rect x={121} y={191} width={49} height={238} className="tsz-side" />
      </g>
      <text x={415} y={221} textAnchor="middle" className="ts-text-sm">
        旁屋三层
      </text>
      <text x={415} y={410} textAnchor="middle" className="ts-text-sm">
        旁屋三层
      </text>
      <text x={146} y={315} textAnchor="middle" className="ts-text-sm" transform="rotate(-90 146 315)">
        旁屋
      </text>
      {/* 主殿三区：至圣所 20 / 圣所 40 / 殿廊 10，宽 20 */}
      <Zone stop={4} label="至圣所" onJump={onJump}>
        <rect x={170} y={240} width={140} height={140} className="tsz-mostholy" />
      </Zone>
      <Zone stop={3} label="圣所" onJump={onJump}>
        <rect x={310} y={240} width={280} height={140} className="tsz-holy" />
      </Zone>
      <Zone stop={2} label="殿廊与铜柱" onJump={onJump}>
        <rect x={590} y={240} width={70} height={140} className="tsz-porch" />
      </Zone>
      <text x={240} y={266} textAnchor="middle" className="ts-text">
        至圣所
      </text>
      <text x={240} y={362} textAnchor="middle" className="ts-text-sm">
        20 × 20 肘
      </text>
      <text x={450} y={305} textAnchor="middle" className="ts-text">
        圣所
      </text>
      <text x={450} y={326} textAnchor="middle" className="ts-text-sm">
        40 × 20 肘
      </text>
      <text x={625} y={296} textAnchor="middle" className="ts-text-sm">
        殿廊
      </text>
      <text x={625} y={315} textAnchor="middle" className="ts-text-sm">
        10 肘
      </text>
      {/* 铜柱（廊前，图中放大示意） */}
      <Zone stop={2} label="雅斤与波阿斯" onJump={onJump}>
        <circle cx={676} cy={266} r={13} className="tsz-bronze" />
        <circle cx={676} cy={354} r={13} className="tsz-bronze" />
      </Zone>
      <text x={676} y={230} textAnchor="middle" className="ts-text-sm">
        铜柱
      </text>
      {/* 约柜位置 */}
      <rect x={205} y={288} width={44} height={44} className="tsz-ark" filter="url(#ts-rough)" />
      <text x={227} y={313} textAnchor="middle" className="ts-text-sm">
        柜
      </text>
      {/* 朝向 */}
      <g className="ts-compass">
        <circle cx={60} cy={122} r={30} className="ts-compass-ring" />
        <line x1={60} y1={150} x2={60} y2={104} />
        <path d="M60 92 L52 110 L68 110 Z" />
        <text x={60} y={84} textAnchor="middle" className="ts-text-sm">
          北
        </text>
        <text x={60} y={176} textAnchor="middle" className="ts-text-sm">
          殿门朝东
        </text>
        <line x1={28} y1={192} x2={84} y2={192} />
        <path d="M92 192 L80 186 L80 198 Z" />
      </g>
      {/* 底部尺寸线：20 / 40 / 10 */}
      <g className="ts-dim">
        <line x1={170} y1={540} x2={660} y2={540} />
        <line x1={170} y1={530} x2={170} y2={550} />
        <line x1={310} y1={530} x2={310} y2={550} />
        <line x1={590} y1={530} x2={590} y2={550} />
        <line x1={660} y1={530} x2={660} y2={550} />
        <text x={240} y={566} textAnchor="middle">
          至圣所 20 肘
        </text>
        <text x={450} y={566} textAnchor="middle">
          圣所 40 肘
        </text>
        <text x={625} y={566} textAnchor="middle">
          廊 10 肘
        </text>
        <text x={415} y={592} textAnchor="middle">
          主殿内长 60 肘（约 27.4 米）+ 殿廊 10 肘
        </text>
      </g>
      {/* 左侧宽尺寸线 */}
      <g className="ts-dim">
        <line x1={96} y1={240} x2={96} y2={380} />
        <line x1={86} y1={240} x2={106} y2={240} />
        <line x1={86} y1={380} x2={106} y2={380} />
        <text x={76} y={310} textAnchor="middle" transform="rotate(-90 76 310)">
          宽 20 肘（约 9.1 米）
        </text>
      </g>
    </svg>
  );
}

function SectionView({ onJump }: { onJump: (s: number) => void }) {
  return (
    <svg viewBox="0 0 980 620" className="temple-structure-svg" role="img" aria-label="所罗门圣殿纵剖面图">
      <defs>
        <pattern id="ts-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="9" height="9" className="tsz-hatchbg" />
          <line x1="0" y1="0" x2="0" y2="9" className="tsz-hatchline" />
        </pattern>
        <filter id="ts-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
        </filter>
      </defs>
      <ParchmentFrame w={980} h={620} />
      {/* 基座与地面 */}
      <rect x={130} y={480} width={560} height={22} className="tsz-side" filter="url(#ts-rough)" />
      <line x1={60} y1={502} x2={940} y2={502} className="ts-ground" />
      {/* 至圣所上方空间（用途为学者推定） */}
      <rect x={170} y={270} width={140} height={70} fill="url(#ts-hatch)" className="tsz-outline" filter="url(#ts-rough)" />
      <text x={240} y={300} textAnchor="middle" className="ts-text-sm">
        上方空间
      </text>
      <text x={240} y={319} textAnchor="middle" className="ts-text-sm">
        （用途推定）
      </text>
      {/* 三区主体 */}
      <Zone stop={4} label="至圣所" onJump={onJump}>
        <rect x={170} y={340} width={140} height={140} className="tsz-mostholy" />
      </Zone>
      <Zone stop={3} label="圣所" onJump={onJump}>
        <rect x={318} y={270} width={272} height={210} className="tsz-holy" />
      </Zone>
      <Zone stop={2} label="殿廊" onJump={onJump}>
        <rect x={590} y={270} width={70} height={210} className="tsz-porch" />
      </Zone>
      {/* 屋顶 */}
      <rect x={162} y={254} width={506} height={16} className="tsz-roof" filter="url(#ts-rough)" />
      {/* 隔墙与幔子 */}
      <rect x={310} y={340} width={8} height={140} className="tsz-wall" filter="url(#ts-rough)" />
      <line x1={322} y1={340} x2={322} y2={480} className="ts-veil" />
      <text x={330} y={330} className="ts-text-sm">
        幔子
      </text>
      {/* 约柜与大基路伯（高十肘） */}
      <rect x={212} y={446} width={56} height={34} className="tsz-ark" filter="url(#ts-rough)" />
      <path d="M240 446 C 205 400, 182 402, 178 372 C 205 388, 226 392, 240 410 C 254 392, 275 388, 302 372 C 298 402, 275 400, 240 446 Z" className="tsz-cherub" filter="url(#ts-rough)" />
      <text x={240} y={530} textAnchor="middle" className="ts-text-sm">
        大基路伯高 10 肘，翅膀遮掩约柜
      </text>
      {/* 圣所陈设示意：灯台与香坛 */}
      <g className="tsz-gold" filter="url(#ts-rough)">
        <rect x={352} y={428} width={10} height={52} />
        <rect x={560} y={428} width={10} height={52} />
        <circle cx={357} cy={420} r={7} />
        <circle cx={565} cy={420} r={7} />
        <rect x={338} y={440} width={16} height={40} />
      </g>
      <text x={450} y={398} textAnchor="middle" className="ts-text">
        圣所（长 40 肘 · 高 30 肘）
      </text>
      <text x={240} y={415} textAnchor="middle" className="ts-text-sm">
        至圣所
      </text>
      <text x={240} y={434} textAnchor="middle" className="ts-text-sm">
        20 × 20 × 20 肘
      </text>
      <text x={625} y={300} textAnchor="middle" className="ts-text-sm">
        殿廊
      </text>
      {/* 高窗（王上 6:4） */}
      {[360, 430, 500].map((x) => (
        <rect key={x} x={x} y={286} width={26} height={18} className="tsz-window" />
      ))}
      <text x={443} y={330} textAnchor="middle" className="ts-text-sm">
        高窗（王上 6:4）
      </text>
      {/* 右侧高尺寸线 */}
      <g className="ts-dim">
        <line x1={880} y1={270} x2={880} y2={480} />
        <line x1={870} y1={270} x2={890} y2={270} />
        <line x1={870} y1={480} x2={890} y2={480} />
        <text x={906} y={375} textAnchor="middle" transform="rotate(-90 906 375)">
          高 30 肘（约 13.7 米）
        </text>
        <line x1={770} y1={340} x2={770} y2={480} />
        <line x1={760} y1={340} x2={780} y2={340} />
        <line x1={760} y1={480} x2={780} y2={480} />
        <text x={796} y={410} textAnchor="middle" transform="rotate(-90 796 410)">
          至圣所高 20 肘
        </text>
      </g>
      {/* 底部长度线 */}
      <g className="ts-dim">
        <line x1={170} y1={556} x2={660} y2={556} />
        <line x1={170} y1={546} x2={170} y2={566} />
        <line x1={310} y1={546} x2={310} y2={566} />
        <line x1={590} y1={546} x2={590} y2={566} />
        <line x1={660} y1={546} x2={660} y2={566} />
        <text x={240} y={582} textAnchor="middle">
          20 肘
        </text>
        <text x={450} y={582} textAnchor="middle">
          40 肘
        </text>
        <text x={625} y={582} textAnchor="middle">
          10 肘
        </text>
      </g>
    </svg>
  );
}

function ElevationView({ onJump }: { onJump: (s: number) => void }) {
  return (
    <svg viewBox="0 0 980 600" className="temple-structure-svg" role="img" aria-label="所罗门圣殿南立面图">
      <ParchmentDefs />
      <ParchmentFrame w={980} h={600} />
      <line x1={60} y1={470} x2={940} y2={470} className="ts-ground" />
      {/* 主体：左至圣所段 / 中圣所段 / 右殿廊段（自南望，殿门在东端） */}
      <Zone stop={4} label="至圣所（西段）" onJump={onJump}>
        <rect x={170} y={260} width={140} height={210} className="tsz-mostholy" />
      </Zone>
      <Zone stop={3} label="圣所（中段）" onJump={onJump}>
        <rect x={310} y={260} width={280} height={210} className="tsz-holy" />
      </Zone>
      <Zone stop={2} label="殿廊（东段）" onJump={onJump}>
        <rect x={590} y={260} width={70} height={210} className="tsz-porch" />
      </Zone>
      {/* 屋顶压顶 */}
      <rect x={162} y={244} width={506} height={16} className="tsz-roof" filter="url(#ts-rough)" />
      {/* 高窗一排 */}
      {[345, 415, 485].map((x) => (
        <rect key={x} x={x} y={282} width={28} height={20} className="tsz-window" />
      ))}
      <text x={450} y={338} textAnchor="middle" className="ts-text-sm">
        高窗
      </text>
      {/* 南旁屋三层（每层高五肘） */}
      <g filter="url(#ts-rough)">
        <rect x={196} y={365} width={398} height={105} className="tsz-side" />
        <line x1={196} y1={400} x2={594} y2={400} className="ts-tier" />
        <line x1={196} y1={435} x2={594} y2={435} className="ts-tier" />
      </g>
      <text x={395} y={392} textAnchor="middle" className="ts-text-sm">
        旁屋下层
      </text>
      <text x={395} y={427} textAnchor="middle" className="ts-text-sm">
        旁屋中层
      </text>
      <text x={395} y={462} textAnchor="middle" className="ts-text-sm">
        旁屋上层（每层高 5 肘）
      </text>
      <text x={240} y={300} textAnchor="middle" className="ts-text">
        至圣所段
      </text>
      <text x={450} y={352} textAnchor="middle" className="ts-text">
        圣所段
      </text>
      <text x={625} y={292} textAnchor="middle" className="ts-text-sm">
        殿廊
      </text>
      {/* 廊前铜柱（南柱雅斤，含柱头高共 23 肘） */}
      <g className="tsz-bronze" filter="url(#ts-rough)">
        <rect x={742} y={309} width={20} height={161} />
        <rect x={734} y={290} width={36} height={19} />
        <rect x={730} y={282} width={44} height={8} />
      </g>
      <text x={752} y={262} textAnchor="middle" className="ts-text-sm">
        雅斤（南柱）
      </text>
      <text x={752} y={492} textAnchor="middle" className="ts-text-sm">
        柱身 18 肘 + 柱头 5 肘
      </text>
      <text x={240} y={530} textAnchor="middle" className="ts-text-sm">
        自南面望：至圣所在西（左），殿门朝东（右）
      </text>
      {/* 尺寸线 */}
      <g className="ts-dim">
        <line x1={880} y1={260} x2={880} y2={470} />
        <line x1={870} y1={260} x2={890} y2={260} />
        <line x1={870} y1={470} x2={890} y2={470} />
        <text x={906} y={365} textAnchor="middle" transform="rotate(-90 906 365)">
          高 30 肘（约 13.7 米）
        </text>
        <line x1={170} y1={540} x2={660} y2={540} />
        <line x1={170} y1={530} x2={170} y2={550} />
        <line x1={660} y1={530} x2={660} y2={550} />
        <text x={415} y={566} textAnchor="middle">
          全长 70 肘（约 32.0 米，含殿廊）
        </text>
      </g>
    </svg>
  );
}

const VIEW_NOTES: Record<ViewKey, string[]> = {
  plan: [
    '分区与尺寸：经文写明（列王纪上 6:2–3、16–17；7:39）。',
    '祭司内院的范围、旁屋出入口的位置，经文未记，图中为重建示意，不作事实。',
    '铜海在殿的东南、盆座南北各五、铜柱在廊前左右：经文写明（列王纪上 7:21、39）。',
  ],
  section: [
    '主殿高三十肘、至圣所二十肘见方高二十肘：经文写明（列王纪上 6:2、20）。',
    '至圣所上方那十肘空间作什么用，经文未记；学者多推定为阁楼或储藏，本图只标「用途推定」。',
    '殿廊的高：历代志下 3:4 记一百二十肘，多数学者认为传抄有误，本图与主殿同高三十肘绘制，并在此标明异文。',
  ],
  elevation: [
    '旁屋三层、每层高五肘，下层宽五肘、中层六肘、上层七肘：经文写明（列王纪上 6:5–6、10）。',
    '铜柱柱身十八肘、柱头五肘（列王纪上 7:15–16）；柱头高另有三肘一说（列王纪下 25:17），详见铜柱细节页。',
    '高窗的位置经文只记「开了有窗棂的窗」（列王纪上 6:4），具体数目与间距为重建示意。',
  ],
};

export function TempleStructure({
  onClose,
  onJumpToStop,
}: {
  onClose: () => void;
  onJumpToStop: (stop: number) => void;
}) {
  const [view, setView] = useState<ViewKey>('plan');
  return (
    <div className="museum-3d-layer" role="dialog" aria-label="所罗门圣殿整体与结构">
      <figure>
        <div className="temple-structure-head">
          <strong>整体与结构 · 所罗门圣殿</strong>
          <span className="temple-tour-grade">结构示意图</span>
        </div>
        <div className="temple-structure-tabs" role="tablist" aria-label="结构图切换">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              className={view === v.key ? 'is-active' : ''}
              onClick={() => setView(v.key)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="temple-structure-stage">
          {view === 'plan' && <PlanView onJump={onJumpToStop} />}
          {view === 'section' && <SectionView onJump={onJumpToStop} />}
          {view === 'elevation' && <ElevationView onJump={onJumpToStop} />}
        </div>
        <button type="button" className="temple-tour-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={14} />
          <span>返回导览</span>
        </button>
        <figcaption className="temple-tour-panel">
          <span>
            按经文肘制比例绘制（1 肘约 0.457 米，此换算为多数学者如此重建）。点图上的分区，可以跳到导览对应的一站细看。
          </span>
          <div className="temple-tour-actions">
            <button type="button" className="is-primary" onClick={() => onJumpToStop(0)}>
              看全景总览
            </button>
          </div>
          {VIEW_NOTES[view].map((n) => (
            <span key={n} className="temple-tour-ref">
              {n}
            </span>
          ))}
        </figcaption>
      </figure>
    </div>
  );
}
