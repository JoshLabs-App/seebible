/**
 * 旧系统兜底（O-38 / D-373）：源码里全站断点写 `@container app (...)`、视口单位写 cqh/cqw，
 * 让电脑网页的手机框与真机走同一套规则。iOS 15 / 老 WebView 不认容器查询，
 * 构建时自动补一份等价的旧写法，只在不支持时生效：
 *   1. `@container app (q) {…}` → 追加 `@supports not (container-type: size) { @media (q) {…} }`
 *   2. 含 cqh/cqw 的声明 → 追加 `@supports not (container-type: size) { 选择器 { 属性: vh/vw 版 } }`
 * 源码只维护一份，不要手写这些兜底。
 */
const CQ_UNIT_RE = /(\d*\.?\d+)cq(h|w)\b/g;
const NOT_SUPPORTED = 'not (container-type: size)';

function toViewportUnits(value) {
  return value.replace(CQ_UNIT_RE, (_, n, axis) => `${n}v${axis}`);
}

/** @returns {import('postcss').Plugin} */
export function viewportFallback() {
  return {
    postcssPlugin: 'seebible-viewport-fallback',
    OnceExit(root, { AtRule, Rule }) {
      const containerRules = [];
      root.walkAtRules('container', (at) => {
        if (/^app\s*\(/.test(at.params)) containerRules.push(at);
      });
      for (const at of containerRules) {
        const media = new AtRule({ name: 'media', params: at.params.replace(/^app\s*/, '') });
        at.each((node) => {
          media.append(node.clone());
        });
        const supports = new AtRule({ name: 'supports', params: NOT_SUPPORTED });
        supports.append(media);
        at.after(supports);
      }

      const pending = new Map();
      root.walkDecls((decl) => {
        CQ_UNIT_RE.lastIndex = 0;
        if (!CQ_UNIT_RE.test(decl.value)) return;
        const rule = decl.parent;
        if (!rule || rule.type !== 'rule') return;
        // 已在兜底块里的（第 1 步复制出来的）直接改成 vh/vw
        if (rule.parent?.type === 'atrule' && rule.parent.name === 'media' && rule.parent.parent?.name === 'supports') {
          decl.value = toViewportUnits(decl.value);
          return;
        }
        // 在 @container 里的声明，旧系统整块都不认，已由第 1 步的 @media 副本兜底
        if (rule.parent?.type === 'atrule' && rule.parent.name === 'container') return;
        if (!pending.has(rule)) pending.set(rule, []);
        pending.get(rule).push(decl);
      });
      for (const [rule, decls] of pending) {
        const copy = new Rule({ selector: rule.selector });
        for (const d of decls) copy.append(d.clone({ value: toViewportUnits(d.value) }));
        const supports = new AtRule({ name: 'supports', params: NOT_SUPPORTED });
        supports.append(copy);
        rule.after(supports);
      }
    },
  };
}
viewportFallback.postcss = true;
