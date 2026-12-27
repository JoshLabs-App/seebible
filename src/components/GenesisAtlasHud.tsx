/**
 * 《创世记》全境古邦国、全部 10 条史诗路线、城邑建筑与地理特色导览浮层（GenesisAtlasHud）
 *
 * 在创世全图模式下（isGenesisPanoramaMode === true 且未进入太空层级）：
 * 1. 顶部快速导航条：创世全境 + 「创世路线 (10)」切换胶囊 + 七大古邦国快速聚焦；
 * 2. 左侧停靠（自然悬于空旷地中海上空、不遮挡任何古文明城邦）的「创世记全部路线 (10 条)」完整清单：
 *    - 按创 8–50 章时间轴完整列出从挪亚方舟、亚伯拉罕四次大行程、迎娶利百加、以撒南地争井、雅各哈兰往返、以扫西珥之路，到约瑟下埃及与归葬麦比拉洞全部 10 条路线；
 *    - 支持「全部显示 / 聚光单条」一键切换；
 *    - 点击任一路线即时在 4K 三维地图上点亮流光轨迹与方向光标、自动取景聚焦整条路线，并展开经文原典与可逐站点击飞抵的经停城邑链；
 * 3. 点击任一城邑/三维建筑后，浮现博物馆级「古邦与建筑特色详情卡」。
 */

import { useRef } from 'preact/hooks';
import type { ArchaeologicalCertainty } from '../cartridges/types';
import { useDismissOnOutsideTap } from '../hooks/useDismissOnOutsideTap';
import {
  GENESIS_LANDMARK_SPOTS,
  GENESIS_REALMS,
  GENESIS_ROUTES,
  type GenesisLandmarkSpot,
  type GenesisRealmId,
  type GenesisRouteSpec,
} from '../data/genesisWorldAtlas';
import { SfIcon } from './SfIcons';

interface GenesisAtlasHudProps {
  visible: boolean;
  activeRealmId: GenesisRealmId | null;
  selectedSpotId: string | null;
  activeRouteId: string | null;
  showAllRoutes: boolean;
  routesPanelOpen: boolean;
  onSelectRealm: (realmId: GenesisRealmId | null) => void;
  onSelectSpot: (spot: GenesisLandmarkSpot) => void;
  onSelectRoute: (route: GenesisRouteSpec | null) => void;
  onToggleShowAllRoutes: () => void;
  onToggleRoutesPanel: () => void;
  onCloseSpot: () => void;
  onEnterCh33: () => void;
  onOpenFullBibleAtlas: () => void;
}

const CERTAINTY_META: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'cert-certain' },
  mainstream: { label: '主流拟定', cls: 'cert-mainstream' },
  debated: { label: '两说并陈', cls: 'cert-debated' },
};

const SPOT_BY_ID = new Map<string, GenesisLandmarkSpot>(
  GENESIS_LANDMARK_SPOTS.map((sp) => [sp.id, sp]),
);

const GENESIS_TIMELINE_NODES: {
  id: string;
  routeId: string;
  yearText: string;
  label: string;
  syncNote: string;
  tone: 'primeval' | 'abraham' | 'jacob' | 'esau' | 'joseph';
}[] = [
  {
    id: 'gt_noah',
    routeId: 'route_noah_babel',
    yearText: '上古洪水后',
    label: '挪亚与巴别',
    syncNote: '苏美尔城邦初兴',
    tone: 'primeval',
  },
  {
    id: 'gt_abraham',
    routeId: 'route_abraham_call',
    yearText: '约前 2091',
    label: '亚伯拉罕出吾珥',
    syncNote: '吉萨金字塔已立',
    tone: 'abraham',
  },
  {
    id: 'gt_moriah',
    routeId: 'route_abraham_moriah',
    yearText: '约前 2050',
    label: '摩利亚与以撒',
    syncNote: '吾珥第三王朝期',
    tone: 'abraham',
  },
  {
    id: 'gt_jacob',
    routeId: 'route_jacob_odyssey',
    yearText: '约前 1929',
    label: '雅各返迦南',
    syncNote: '中王国 · 二里头前夕',
    tone: 'jacob',
  },
  {
    id: 'gt_joseph',
    routeId: 'route_joseph_egypt',
    yearText: '约前 1876',
    label: '约瑟与全家下埃及',
    syncNote: '汉谟拉比 · 夏二里头',
    tone: 'joseph',
  },
];

function shortSpotName(spot: GenesisLandmarkSpot): string {
  return spot.name.split(' · ')[0].split('（')[0];
}

export function GenesisAtlasHud({
  visible,
  activeRealmId,
  selectedSpotId,
  activeRouteId,
  showAllRoutes,
  routesPanelOpen,
  onSelectRealm,
  onSelectSpot,
  onSelectRoute,
  onToggleShowAllRoutes,
  onToggleRoutesPanel,
  onCloseSpot,
  onEnterCh33,
  onOpenFullBibleAtlas,
}: GenesisAtlasHudProps) {
  const legendRef = useRef<HTMLElement | null>(null);
  const routeNoteRef = useRef<HTMLElement | null>(null);
  const realmCardRef = useRef<HTMLElement | null>(null);
  const spotCardRef = useRef<HTMLElement | null>(null);

  const selectedSpot = selectedSpotId ? SPOT_BY_ID.get(selectedSpotId) ?? null : null;
  const activeRealm = activeRealmId
    ? GENESIS_REALMS.find((r) => r.id === activeRealmId) ?? null
    : null;

  const ignoreOutside = '.pins-layer button, .genesis-realms-strip, .bible-timeline-dock';
  useDismissOnOutsideTap(
    legendRef,
    visible && routesPanelOpen && !selectedSpot,
    onToggleRoutesPanel,
    { ignoreSelector: ignoreOutside },
  );
  useDismissOnOutsideTap(
    routeNoteRef,
    visible && !selectedSpot && Boolean(activeRouteId),
    () => onSelectRoute(null),
    { ignoreSelector: ignoreOutside },
  );
  useDismissOnOutsideTap(
    realmCardRef,
    visible && !selectedSpot && Boolean(activeRealm),
    () => onSelectRealm(null),
    { ignoreSelector: ignoreOutside },
  );
  useDismissOnOutsideTap(
    spotCardRef,
    visible && Boolean(selectedSpot),
    onCloseSpot,
    { ignoreSelector: ignoreOutside },
  );

  if (!visible) return null;

  const pool = activeRealmId
    ? GENESIS_LANDMARK_SPOTS.filter((s) => s.realmId === activeRealmId)
    : GENESIS_LANDMARK_SPOTS;

  const handleNextSpot = () => {
    if (pool.length === 0) return;
    if (!selectedSpot) {
      onSelectSpot(pool[0]);
      return;
    }
    const idx = pool.findIndex((s) => s.id === selectedSpot.id);
    const next = pool[(idx + 1) % pool.length];
    onSelectSpot(next);
  };

  return (
    <>
      {/* 顶部古邦国与创世全路线快速导航横条 */}
      <nav className="genesis-realms-strip" aria-label="创世记七大古邦国与全部路线导航">
        <button
          type="button"
          className={`realm-chip${activeRealmId === null && activeRouteId === null ? ' is-active' : ''}`}
          onClick={() => onSelectRealm(null)}
        >
          创世全境 (7古邦 · 19城)
        </button>
        <button
          type="button"
          className={`realm-chip is-route-trigger${routesPanelOpen || activeRouteId !== null ? ' is-active' : ''}`}
          onClick={onToggleRoutesPanel}
        >
          <SfIcon name="lineage" size={12} />
          <span>创世路线 ({GENESIS_ROUTES.length})</span>
        </button>
        <button
          type="button"
          className="realm-chip is-route-trigger"
          onClick={onOpenFullBibleAtlas}
          title="切换至全圣经 32 条路线（含保罗四次旅行、出埃及、耶稣生平与世界同期文明对照）"
        >
          <SfIcon name="globe" size={12} />
          <span>保罗与全圣经 (32)</span>
        </button>
        {GENESIS_REALMS.map((realm) => (
          <button
            key={realm.id}
            type="button"
            className={`realm-chip${activeRealmId === realm.id ? ' is-active' : ''}`}
            onClick={() => onSelectRealm(realm.id)}
          >
            {realm.name}
          </button>
        ))}
      </nav>

      {/* 透明印刻在地图左缘海面上的 10 条路线图例（零厚重底框、零白卡片遮挡，宛如博物图册直接印于海面之上！） */}
      {routesPanelOpen && !selectedSpot && (
        <aside ref={legendRef} className="genesis-map-legend" aria-label="创世记全部路线图例">
          <div className="genesis-legend-head">
            <span className="genesis-legend-title">创世路线 · {GENESIS_ROUTES.length}</span>
            <button
              type="button"
              className={`genesis-legend-mode${showAllRoutes ? ' is-on' : ''}`}
              onClick={onToggleShowAllRoutes}
            >
              {showAllRoutes ? '全线' : '主干'}
            </button>
            <button
              type="button"
              className="genesis-legend-close"
              aria-label="隐藏路线图例"
              onClick={onToggleRoutesPanel}
            >
              <SfIcon name="xmark" size={11} />
            </button>
          </div>

          <div className="genesis-legend-rows">
            {GENESIS_ROUTES.map((route) => {
              const isSelected = activeRouteId === route.id;
              return (
                <button
                  key={route.id}
                  type="button"
                  className={`genesis-legend-row${isSelected ? ' is-selected' : ''}`}
                  onClick={() => onSelectRoute(isSelected ? null : route)}
                >
                  <span className={`legend-swatch tone-${route.tone}`} aria-hidden="true" />
                  <span className="legend-order">{String(route.order).padStart(2, '0')}</span>
                  <span className="legend-name">{route.shortLabel}</span>
                  <span className="legend-era">{route.eraTag}</span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* 选中某条古商道时，在左下海面空白处浮现透明印刻经文与可逐站飞抵的城邑链（零重弹窗遮挡！） */}
      {!selectedSpot && activeRouteId && (() => {
        const route = GENESIS_ROUTES.find((r) => r.id === activeRouteId);
        if (!route) return null;
        return (
          <aside ref={routeNoteRef} className="genesis-route-map-note" aria-label="当前聚焦路线经文与经停城邑">
            <div className="route-note-head">
              <span className={`legend-swatch tone-${route.tone}`} aria-hidden="true" />
              <strong>{route.label}</strong>
              <span className="route-note-meta">
                {route.eraTag} · {route.distanceKm}
              </span>
              <button
                type="button"
                className="route-note-clear"
                onClick={() => onSelectRoute(null)}
              >
                全部路线
              </button>
            </div>
            <p className="route-note-quote">{route.scriptureKey}</p>
            <div className="genesis-route-waypoints" aria-label="路线经停城邑">
              {route.spotIds.map((sid, idx) => {
                const sp = SPOT_BY_ID.get(sid);
                if (!sp) return null;
                return (
                  <span key={`${route.id}-${sid}-${idx}`} className="genesis-wp-wrap">
                    <button
                      type="button"
                      className="genesis-waypoint-chip"
                      onClick={() => onSelectSpot(sp)}
                    >
                      <span className="genesis-wp-idx">{idx + 1}</span>
                      <span>{shortSpotName(sp)}</span>
                    </button>
                    {idx < route.spotIds.length - 1 && (
                      <SfIcon name="chevron-right" size={10} className="genesis-wp-sep" />
                    )}
                  </span>
                );
              })}
            </div>
          </aside>
        );
      })()}

      {/* 当未选中具体名城但聚焦了某个古邦（且路线清单收起或已切至古邦）时，给出古邦概况微卡 */}
      {!selectedSpot && activeRealm && (
        <aside ref={realmCardRef} className="genesis-spot-card is-realm-card" aria-label="古邦国概况">
          <div className="genesis-card-head">
            <div className="genesis-card-tags">
              <span className="genesis-realm-badge">{activeRealm.ancientTitle}</span>
              <span className="genesis-era-tag">{activeRealm.eraNote}</span>
            </div>
            <button
              type="button"
              className="genesis-close-btn"
              aria-label="返回创世全览"
              onClick={() => onSelectRealm(null)}
            >
              <SfIcon name="xmark" size={14} />
            </button>
          </div>
          <h3 className="genesis-card-title">{activeRealm.name}</h3>
          <p className="genesis-card-desc">{activeRealm.summary}</p>
          <div className="genesis-spot-pills">
            {pool.map((sp) => (
              <button
                key={sp.id}
                type="button"
                className="genesis-mini-spot-btn"
                onClick={() => onSelectSpot(sp)}
              >
                <SfIcon name="map-pin" size={11} />
                <span>{sp.name}</span>
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* 创世全图底部紧凑年代线（创 8 至创 50 族长纪年，未展开名城详卡与路线注脚时自然铺展于底缘） */}
      {!selectedSpot && !activeRouteId && (
        <nav className="bible-timeline-dock is-genesis-theme" aria-label="创世记列祖历史年代线">
          <button
            type="button"
            className="timeline-all-btn is-active"
            onClick={() => onToggleRoutesPanel()}
          >
            <strong>创世记</strong>
            <span>10 条路线</span>
          </button>
          <div className="timeline-track-area">
            <div className="timeline-axis-line" aria-hidden="true" />
            <div className="timeline-nodes">
              {GENESIS_TIMELINE_NODES.map((node) => {
                const route = GENESIS_ROUTES.find((r) => r.id === node.routeId) ?? null;
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={`timeline-node${activeRouteId === node.routeId ? ' is-active' : ''}`}
                    onClick={() => onSelectRoute(route)}
                  >
                    <span className="timeline-year">{node.yearText}</span>
                    <span className={`timeline-dot tone-${node.tone}`} aria-hidden="true" />
                    <strong className="timeline-era-name">{node.label}</strong>
                    <span className="timeline-world-sync">{node.syncNote}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* 选中具体名城 / 建筑时的博物馆级特色详卡 */}
      {selectedSpot && (() => {
        const cert = CERTAINTY_META[selectedSpot.certainty];
        return (
          <aside ref={spotCardRef} className="genesis-spot-card" aria-label="创世记地标建筑与地理特色">
            <div className="genesis-card-head">
              <div className="genesis-card-tags">
                <span className="genesis-realm-badge">{selectedSpot.ancientRealm}</span>
                <span className="genesis-era-tag">
                  {selectedSpot.chapterTag} · 海拔 {selectedSpot.elevText}
                </span>
                <span className={`cert-badge ${cert.cls}`}>
                  <span className="cert-dot" />
                  <span>{cert.label}</span>
                </span>
              </div>
              <button
                type="button"
                className="genesis-close-btn"
                aria-label="关闭地标详情"
                onClick={onCloseSpot}
              >
                <SfIcon name="xmark" size={14} />
              </button>
            </div>

            <h3 className="genesis-card-title">{selectedSpot.name}</h3>

            <div className="genesis-feature-strip">
              <div className="genesis-feature-row">
                <span className="genesis-feature-label">标志建筑</span>
                <strong>{selectedSpot.buildingName}</strong>
              </div>
              <div className="genesis-feature-row">
                <span className="genesis-feature-label">地理特色</span>
                <span>{selectedSpot.featureTag}</span>
              </div>
            </div>

            <blockquote className="genesis-scripture-quote">{selectedSpot.scriptureKey}</blockquote>

            <p className="genesis-card-desc">
              <strong>建筑与器物考据：</strong>
              {selectedSpot.architectureNote}
            </p>
            <p className="genesis-card-desc">
              <strong>地貌实貌：</strong>
              {selectedSpot.geographyFeature}
            </p>

            <div className="genesis-card-actions">
              {selectedSpot.isCh33Entry ? (
                <button type="button" className="genesis-action-primary" onClick={onEnterCh33}>
                  <SfIcon name="mountain" size={13} />
                  <span>落入创 33 章 30m 实景现场</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="genesis-action-secondary"
                  onClick={onCloseSpot}
                >
                  <SfIcon name="globe" size={13} />
                  <span>{activeRouteId ? '返回路线全景' : '回到创世全图'}</span>
                </button>
              )}
              <button type="button" className="genesis-action-secondary" onClick={handleNextSpot}>
                <span>下一处地标</span>
                <SfIcon name="chevron-right" size={13} />
              </button>
            </div>
          </aside>
        );
      })()}
    </>
  );
}
