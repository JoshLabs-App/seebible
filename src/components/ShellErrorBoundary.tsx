import { Component, type ComponentChildren } from 'preact';
import { isDynamicChunkError, markBootFatal, tryAutoChunkReload } from '../utils/bootHealth';

interface Props {
  children: ComponentChildren;
}

interface State {
  hasError: boolean;
}

export class ShellErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(err: unknown): void {
    if (isDynamicChunkError(err) && tryAutoChunkReload()) return;
    const reason = err instanceof Error ? err.message : String(err || 'render_error');
    markBootFatal(reason);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isEn = typeof document !== 'undefined' && /^en/i.test(document.documentElement.lang || '');
    return (
      <div role="alert" data-seebible-error-boundary="1" className="seebible-error-fallback">
        <p className="seebible-error-fallback__title">
          {isEn ? 'Page could not load' : '页面加载遇到问题'}
        </p>
        <p className="seebible-error-fallback__desc">
          {isEn ? 'Please reload to restore the 3D Bible Atlas.' : '请轻点下方按钮重新载入三维圣经地图。'}
        </p>
        <button
          type="button"
          className="seebible-error-fallback__btn"
          onClick={() => window.location.reload()}
        >
          {isEn ? 'Reload' : '重新加载'}
        </button>
      </div>
    );
  }
}
