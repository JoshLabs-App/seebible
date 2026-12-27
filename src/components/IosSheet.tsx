/**
 * iPhone 原生式控件集（单一来源）：底部抽屉（grabber + 导航栏「完成」）、分组列表行、
 * 系统开关、分段控件。全站设置 / 探索 / 建筑近赏统一复用，不再出现网页式居中弹窗与胶囊按钮。
 * 颜色只消费 tokens.css 令牌；样式见 src/styles/ios-sheet.css。
 */
import { useEffect } from 'preact/hooks';
import type { ComponentChildren, RefObject } from 'preact';
import { i18n } from '../i18n';
import { SfIcon, type SfIconName } from './SfIcons';
import '../styles/ios-sheet.css';
import '../styles/ios-sheet-modes.css';

interface IosSheetProps {
  title: string;
  subtitle?: string;
  ariaLabel: string;
  doneLabel?: string;
  onClose: () => void;
  children: ComponentChildren;
  /** 监听的 class 追加（用于特殊尺寸，如建筑近赏、宽版实验室） */
  className?: string;
  /** 固定在导航栏下方、滚动区上方的控件（如分段切换 + 搜索框） */
  headerExtra?: ComponentChildren;
  /** 导航栏左侧操作（如「返回人物列表」） */
  leadingAction?: ComponentChildren;
  /** 宇宙/全书暗夜背景模式 */
  darkSurface?: boolean;
  /** 桌面端停靠在左/右侧，不显示全屏遮罩以保留底层 3D 交互；手机端自动全宽底抽屉 */
  dockSide?: 'left' | 'right';
  /** 内联非模态模式（如半屏伴读抽屉，不锁死上方地图交互） */
  inline?: boolean;
  /** 仅限非模态抽屉：切换半屏/全屏的顶条点击回调 */
  onGrabberClick?: () => void;
  grabberAriaLabel?: string;
  bodyRef?: RefObject<HTMLDivElement>;
  onBodyScroll?: () => void;
}

/** 底部抽屉：点遮罩或「完成」关闭，grabber 与系统一致；安全区底部内边距由样式处理 */
export function IosSheet({
  title,
  subtitle,
  ariaLabel,
  doneLabel,
  onClose,
  children,
  className = '',
  headerExtra,
  leadingAction,
  darkSurface = false,
  dockSide,
  inline = false,
  onGrabberClick,
  grabberAriaLabel,
  bodyRef,
  onBodyScroll,
}: IosSheetProps) {
  useEffect(() => {
    if (inline) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inline, onClose]);

  const sheetCls = [
    'ios-sheet',
    darkSurface ? 'is-dark-surface' : '',
    inline ? 'is-inline' : '',
    dockSide ? `is-dock-${dockSide}` : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const sheetNode = (
    <div className={sheetCls} role="dialog" aria-modal={!inline && !dockSide} aria-label={ariaLabel}>
      {onGrabberClick ? (
        <button
          type="button"
          className="ios-grabber-btn"
          aria-label={grabberAriaLabel ?? '切换抽屉高度'}
          onClick={onGrabberClick}
        >
          <span className="ios-grabber" aria-hidden="true" />
        </button>
      ) : (
        <div className="ios-grabber" aria-hidden="true" />
      )}
      <div className="ios-navbar">
        {leadingAction && <div className="ios-navbar-leading">{leadingAction}</div>}
        <div className="ios-navbar-titles">
          <h2 className="ios-navbar-title">{title}</h2>
          {subtitle && <span className="ios-navbar-sub">{subtitle}</span>}
        </div>
        <button type="button" className="ios-navbar-done" onClick={onClose}>
          {doneLabel ?? i18n.value.common.done}
        </button>
      </div>
      {headerExtra && <div className="ios-pinned-header">{headerExtra}</div>}
      <div className="ios-sheet-body" ref={bodyRef} onScroll={onBodyScroll}>
        {children}
      </div>
    </div>
  );

  if (inline) {
    return sheetNode;
  }

  const scrimCls = `ios-scrim${dockSide ? ` is-dock-scrim is-dock-${dockSide}` : ''}`;

  return (
    <div
      className={scrimCls}
      onClick={(e) => {
        if (!dockSide && e.target === e.currentTarget) onClose();
      }}
    >
      {sheetNode}
    </div>
  );
}

/** 分组列表（inset grouped）：一组若干行，行间细分隔线 */
export function IosGroup({
  children,
  header,
  footer,
  className = '',
}: {
  children: ComponentChildren;
  header?: ComponentChildren;
  footer?: string;
  className?: string;
}) {
  return (
    <section className={`ios-group-wrap ${className}`.trim()}>
      {header && <div className="ios-group-header">{header}</div>}
      <div className="ios-group">{children}</div>
      {footer && <p className="ios-group-footer">{footer}</p>}
    </section>
  );
}

interface IosRowProps {
  title: string;
  sub?: string;
  icon?: SfIconName;
  leading?: ComponentChildren;
  titleExtra?: ComponentChildren;
  /** 右侧值文字，如「当前：暗色」 */
  value?: string;
  selected?: boolean;
  className?: string;
  /** 有 onClick 时出现 disclosure 箭头；无则为纯展示行 */
  onClick?: () => void;
  href?: string;
  download?: string;
  disabled?: boolean;
  /** 右侧自定义控件（如开关、分段）；stacked 时控件独占下一整行（如语言分段） */
  trailing?: ComponentChildren;
  stacked?: boolean;
}

export function IosRow({
  title,
  sub,
  icon,
  leading,
  titleExtra,
  value,
  selected = false,
  className = '',
  onClick,
  href,
  download,
  disabled,
  trailing,
  stacked,
}: IosRowProps) {
  const inner = (
    <>
      {leading}
      {icon && (
        <span className="ios-row-badge" aria-hidden="true">
          <SfIcon name={icon} size={16} />
        </span>
      )}
      <span className="ios-row-main">
        <span className="ios-row-title-row">
          <span className="ios-row-title">{title}</span>
          {titleExtra}
        </span>
        {sub && <span className="ios-row-sub">{sub}</span>}
      </span>
      {value && <span className="ios-row-value">{value}</span>}
      {trailing}
      {(onClick || href) && !trailing && <SfIcon name="chevron-right" size={13} className="ios-row-chev" />}
    </>
  );
  const cls = [
    'ios-row',
    href ? 'is-link' : onClick ? 'is-button' : '',
    stacked ? 'is-stacked' : '',
    selected ? 'is-selected' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  if (href) {
    return (
      <a className={cls} href={href} download={download}>
        {inner}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} disabled={disabled}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}

/** 系统开关（51×31，绿色不用；用强调色令牌） */
export function IosSwitch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`ios-switch${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="ios-switch-knob" />
    </button>
  );
}

/** 分段控件（UISegmentedControl） */
export function IosSegmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="ios-seg" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          className={`ios-seg-item${value === opt.value ? ' is-active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
