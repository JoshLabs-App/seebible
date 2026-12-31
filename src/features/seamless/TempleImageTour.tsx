/**
 * 所罗门圣殿「效果图导览」（质量修正，D-593）：主入口导览。
 * 程序化 3D 达不到精美门槛（见 D-593 自评），主导览改用高质量复原效果图：
 * 4 站静态图慢速推近（Ken Burns，只放大不晃动；系统「减少动态效果」时静止），
 * 配经文解说与分级标注，每图明确标注「复原效果图」。
 * 程序化 3D 保留为次级入口「3D 示意模型」（TempleTourViewer），明确标注示意。
 * 效果图为本项目生成的复原效果图（2026-12-31），不是实物照片、不冒充考古实拍。
 */
import { useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import '../../styles/seamless/museum-3d.css';
import '../../styles/seamless/temple-tour.css';

type Grade = '经文写明' | '多数学者如此重建' | '经文有异文';

interface ImageStop {
  name: string;
  caption: string;
  grade: Grade;
  ref: string;
  image: string;
  imageAlt: string;
}

const STOPS: ImageStop[] = [
  {
    name: '院门 · 祭坛方向',
    caption: '内院正中是大铜祭坛，长二十肘、宽二十肘、高十肘；右前方是铸成的铜海，立在十二只铜牛背上，海口径十肘。',
    grade: '经文写明',
    ref: '历代志下 4:1–2',
    image: '/temple-tour/solomon-stop1-courtyard.webp',
    imageAlt: '复原效果图：圣殿内院，铜祭坛与立在铜牛背上的铜海，背景是殿廊与两根铜柱',
  },
  {
    name: '圣所入口',
    caption: '殿廊前立着两根铜柱，右边的名叫雅斤，左边的名叫波阿斯，柱高十八肘。主殿本身长六十肘、宽二十肘、高三十肘。',
    grade: '经文写明',
    ref: '列王纪上 6:2；7:15–21',
    image: '/temple-tour/solomon-stop2-porch.webp',
    imageAlt: '复原效果图：圣殿殿廊入口，两根带石榴柱头的铜柱与包金的殿门',
  },
  {
    name: '圣所内',
    caption: '圣所长四十肘。两旁各有五个金灯台，北侧摆着陈设饼桌，桌上常摆陈设饼十二个；正前方幔子旁边是金香坛。',
    grade: '经文写明',
    ref: '列王纪上 6:17；7:48–49；利未记 24:5–8',
    image: '/temple-tour/solomon-stop3-holy.webp',
    imageAlt: '复原效果图：圣所内部，香柏木雕刻包金墙面、两旁金灯台、陈设饼桌与幔子前的金香坛',
  },
  {
    name: '幔前',
    caption: '幔子用蓝色、紫色、朱红色线和细麻织成，上面绣着基路伯。幔子后面是至圣所，长宽高都是二十肘，约柜安放在两个大基路伯的翅膀底下。',
    grade: '经文写明',
    ref: '历代志下 3:14；列王纪上 6:20；8:6–7',
    image: '/temple-tour/solomon-stop4-veil.webp',
    imageAlt: '复原效果图：绣着基路伯的蓝紫朱红幔子与幔子前的金香坛',
  },
];

export function TempleImageTour({ onClose }: { onClose: () => void }) {
  const [stopIdx, setStopIdx] = useState(0);
  const stop = STOPS[stopIdx];
  return (
    <div className="museum-3d-layer" role="dialog" aria-label="所罗门圣殿复原效果图导览">
      <figure>
        <div className="temple-image-stage">
          <img
            key={stop.image}
            className="temple-image-kenburns"
            src={stop.image}
            alt={stop.imageAlt}
            draggable={false}
          />
          <span className="temple-image-kind">复原效果图</span>
        </div>
        <button type="button" className="temple-tour-back" onClick={onClose}>
          <SfIcon name="chevron-left" size={14} />
          <span>返回</span>
        </button>
        <figcaption className="temple-tour-panel">
          <div className="temple-tour-head">
            <strong>
              第 {stopIdx + 1} 站 · {stop.name}
            </strong>
            <span className="temple-tour-grade">{stop.grade}</span>
          </div>
          <span>{stop.caption}</span>
          <span className="temple-tour-ref">
            {stop.ref} · 尺寸按经文肘制（1 肘约 0.457 米，此换算为多数学者如此重建）· 本站画面为复原效果图，非实物照片；可旋转查看的版本见「3D 示意模型」
          </span>
          <div className="temple-tour-actions">
            <button type="button" disabled={stopIdx === 0} onClick={() => setStopIdx(stopIdx - 1)}>
              上一站
            </button>
            <button
              type="button"
              className="is-primary"
              disabled={stopIdx === STOPS.length - 1}
              onClick={() => setStopIdx(stopIdx + 1)}
            >
              下一站
            </button>
          </div>
        </figcaption>
      </figure>
    </div>
  );
}
