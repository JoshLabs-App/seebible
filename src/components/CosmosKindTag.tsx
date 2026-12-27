/**
 * 共用小标签（事项 243）：一个很小的圆角字标，写明眼前的画面是实拍、合成纹理、示意还是艺术家构想。
 * 属性只有两个：类型 kind，和可选的一句说明 note（中英成对，放在 data/cosmosKinds.ts）。
 * 太空段读数旁、「资料」里天体名字旁、后面的天文馆、实拍卡、来源页都用这一个，别另做第二个。
 * 语言读 <html lang>，不引 i18n（见 utils/docLocaleText.ts，免得启动包多拆出一个文件）。颜色只读令牌；不用 Emoji；字不进图，由程序按界面语言写。
 */
import '../styles/cosmos-kind-tag.css';
import { COSMOS_KIND_LABEL, type CosmosKind, type CosmosText } from '../data/cosmosKinds';
import { docLocaleText } from '../utils/docLocaleText';

export interface CosmosKindTagProps {
  kind: CosmosKind;
  note?: CosmosText;
}

export function CosmosKindTag({ kind, note }: CosmosKindTagProps) {
  const label = COSMOS_KIND_LABEL[kind];
  const text = docLocaleText(label.zh, label.en);
  const tip = note ? `${text} · ${docLocaleText(note.zh, note.en)}` : text;
  return (
    <span className={`cosmos-kind-tag is-${kind}`} data-kind={kind} role="note" title={tip} aria-label={tip}>
      {text}
    </span>
  );
}
