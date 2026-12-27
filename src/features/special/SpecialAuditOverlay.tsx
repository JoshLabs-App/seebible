import type { ActAuditMetrics } from '../../data/specials/types';

export interface SpecialAuditOverlayProps {
  metrics: ActAuditMetrics | null;
}

export function SpecialAuditOverlay({ metrics }: SpecialAuditOverlayProps) {
  if (!metrics) return null;

  return (
    <>
      {/* 1. 手机黄金构图安全区框 + 焦点投影包围盒 */}
      <div className="sp-audit-layer" aria-hidden="true">
        <div className="sp-audit-safe-band">
          <span className="sp-audit-safe-label">黄金奇观安全区 (16%–70%)</span>
        </div>

        {metrics.focusBoxes.map((box) => {
          if (!box.visible) return null;
          const bad = box.occluded || !box.inSafeZone;
          const leftPct = (box.minX * 100).toFixed(1);
          const topPct = (box.minY * 100).toFixed(1);
          const widthPct = Math.max(4, (box.maxX - box.minX) * 100).toFixed(1);
          const heightPct = Math.max(4, (box.maxY - box.minY) * 100).toFixed(1);
          return (
            <div
              key={box.id}
              className={`sp-audit-focus-box${bad ? ' is-warn' : ''}`}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
            >
              <span className="sp-audit-focus-tag">
                {box.id} · {(box.areaRatio * 100).toFixed(0)}%
                {box.occluded ? ' [遮挡]' : box.inSafeZone ? '' : ' [越区]'}
              </span>
            </div>
          );
        })}
      </div>

      {/* 2. 八项确定性数学体检实时状态卡 */}
      <aside className="sp-audit-hud" aria-label="自审查实时体检面板">
        <div className="sp-audit-head">
          <span>自审查体检 · 第 {metrics.actIndex + 1} 幕</span>
          <span className={`sp-audit-badge${metrics.pass ? '' : ' is-fail'}`}>
            {metrics.pass ? 'PASS' : 'FAIL'}
          </span>
        </div>

        <div className="sp-audit-grid">
          <div className="sp-audit-item">
            <span>零报错</span>
            <span className={metrics.errors.length === 0 ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.errors.length}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>贴地误差</span>
            <span className={metrics.groundingPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.maxGroundError.toFixed(2)}m
            </span>
          </div>
          <div className="sp-audit-item">
            <span>3D穿模</span>
            <span className={metrics.overlapsPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.overlapPairs.length}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>遮挡率</span>
            <span className={metrics.occlusionPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {Math.round(metrics.occlusionRate * 100)}%
            </span>
          </div>
          <div className="sp-audit-item">
            <span>构图安全</span>
            <span className={metrics.compositionPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.compositionPass ? 'OK' : '越界'}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>神学红线</span>
            <span className={metrics.absencePass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.absenceViolations.length === 0 ? '0违规' : `${metrics.absenceViolations.length}违规`}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>DrawCalls</span>
            <span className={metrics.performancePass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.drawCalls}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>横向溢出</span>
            <span className={metrics.viewportPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.viewportOverflowPx}px
            </span>
          </div>
          <div className="sp-audit-item">
            <span>航向对齐</span>
            <span className={metrics.headingPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.headingPass ? '正向' : '横/偏'}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>阵营拓扑</span>
            <span className={metrics.topologyPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.topologyPass ? 'OK' : '失真'}
            </span>
          </div>
          <div className="sp-audit-item">
            <span>大海尺度</span>
            <span className={metrics.scaleHorizonPass ? 'sp-audit-ok' : 'sp-audit-bad'}>
              {metrics.scaleHorizonPass ? 'OK' : '过小'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
