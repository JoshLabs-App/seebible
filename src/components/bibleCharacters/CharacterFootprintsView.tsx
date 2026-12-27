// 由 BibleCharactersDrawer.tsx 原样搬出的「人物足迹」视图
import type { SceneId } from '../../cartridges/types';
import type { BibleCharacterSpec } from '../../data/bibleCharacters';
import { getPersonVariants } from '../../data/personAssets';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { SfIcon } from '../SfIcons';
import { CERTAINTY_META, ERA_LABEL_BY_ID, SCENE_SHORT_LABELS } from './characterLabels';

type PersonVariant = ReturnType<typeof getPersonVariants>[number];

export interface CharacterFootprintsViewProps {
  selectedChar: BibleCharacterSpec | null;
  selectedCharacterId: string | null;
  activeStop: BibleCharacterSpec['stops'][number] | null;
  safeStopIndex: number;
  selectedVariants: readonly PersonVariant[];
  activeVariant: PersonVariant | null;
  activeVariantIdx: number;
  setActiveVariantIdx: (idx: number) => void;
  characterById: Record<string, BibleCharacterSpec>;
  filteredCharacters: BibleCharacterSpec[];
  characters: BibleCharacterSpec[];
  packLoading: boolean;
  handlePickCharacter: (char: BibleCharacterSpec, jumpToFootprints?: boolean) => void;
  onSelectCharacter: (char: BibleCharacterSpec | null) => void;
  onSelectStop: (char: BibleCharacterSpec, stopIndex: number) => void;
  onEnter3dScene: (sceneId: SceneId) => void;
}

export function CharacterFootprintsView({
  selectedChar,
  selectedCharacterId,
  activeStop,
  safeStopIndex,
  selectedVariants,
  activeVariant,
  activeVariantIdx,
  setActiveVariantIdx,
  characterById,
  filteredCharacters,
  characters,
  packLoading,
  handlePickCharacter,
  onSelectCharacter,
  onSelectStop,
  onEnter3dScene,
}: CharacterFootprintsViewProps) {
  return (
    <>
      {selectedChar && activeStop ? (
        <div className="char-detail-panel">
          <div className="char-detail-top-actions">
            <button
              type="button"
              className="char-back-btn"
              onClick={() => onSelectCharacter(null)}
            >
              <SfIcon name="chevron-left" size={13} />
              <span>返回人物列表</span>
            </button>
            {selectedChar.sceneId && (
              <button
                type="button"
                className="char-3d-btn"
                onClick={() => onEnter3dScene(selectedChar.sceneId!)}
              >
                <SfIcon name="mountain" size={12} />
                <span>{SCENE_SHORT_LABELS[selectedChar.sceneId]}</span>
              </button>
            )}
          </div>

          {/* 人物头衔与核心信息卡 */}
          <div className="char-hero-card">
            <div className="char-hero-top">
              {activeVariant && (
                <div className="char-hero-portrait-frame">
                  <img
                    src={resolveAssetUrl(activeVariant.spriteUrl)}
                    alt={`${selectedChar.name} - ${activeVariant.label}`}
                    className={`char-hero-portrait-img${activeVariant.lifeStage === 'infant' ? ' is-wide' : ''}`}
                    loading="lazy"
                  />
                </div>
              )}
              <div className="char-hero-info">
                <div className="char-hero-head">
                  <div>
                    <h3 className="char-hero-name">{selectedChar.name}</h3>
                    <p className="char-hero-title">{selectedChar.title}</p>
                  </div>
                  <span className={`char-cert-badge ${CERTAINTY_META[selectedChar.certainty].cls}`}>
                    {CERTAINTY_META[selectedChar.certainty].label}
                  </span>
                </div>
                <div className="char-meta-row">
                  <span className="char-meta-tag">
                    {ERA_LABEL_BY_ID[selectedChar.eraId]}
                  </span>
                  <span className="char-meta-tag">{selectedChar.yearSpan}</span>
                </div>
              </div>
            </div>
            {selectedVariants.length > 1 && (
              <div className="char-variant-switcher">
                <div className="char-variant-pills" role="group" aria-label="生命阶段与时期服装">
                  {selectedVariants.map((variant, idx) => (
                    <button
                      key={variant.variantId}
                      type="button"
                      className={`char-variant-pill${
                        idx === activeVariantIdx ? ' is-active' : ''
                      }`}
                      onClick={() => setActiveVariantIdx(idx)}
                    >
                      {variant.label}
                    </button>
                  ))}
                </div>
                {activeVariant?.scripturalAgeNote && (
                  <p className="char-variant-note">{activeVariant.scripturalAgeNote}</p>
                )}
              </div>
            )}
            <p className="char-hero-summary">{selectedChar.summary}</p>
            <blockquote className="char-key-verse">{selectedChar.keyVerse}</blockquote>
            {selectedChar.writtenBooks.length > 0 && (
              <div className="char-written-books">
                <SfIcon name="book-open" size={12} />
                <span>所写经卷：{selectedChar.writtenBooks.join('、')}</span>
              </div>
            )}
          </div>

          {/* 人生足迹进度条与导航 */}
          <div className="char-stops-section">
            <div className="char-stops-header">
              <strong className="char-stops-heading">
                人生足迹 ({safeStopIndex + 1} / {selectedChar.stops.length})
              </strong>
              <div className="char-stops-nav">
                <button
                  type="button"
                  className="char-step-btn"
                  disabled={safeStopIndex <= 0}
                  onClick={() => onSelectStop(selectedChar, safeStopIndex - 1)}
                  aria-label="上一站"
                >
                  <SfIcon name="chevron-left" size={13} />
                  <span>上一站</span>
                </button>
                <button
                  type="button"
                  className="char-step-btn"
                  disabled={safeStopIndex >= selectedChar.stops.length - 1}
                  onClick={() => onSelectStop(selectedChar, safeStopIndex + 1)}
                  aria-label="下一站"
                >
                  <span>下一站</span>
                  <SfIcon name="chevron-right" size={13} />
                </button>
              </div>
            </div>

            {/* 横向足迹节点进度条 */}
            <div className="char-progress-track" role="list" aria-label="足迹站节点">
              {selectedChar.stops.map((stop, idx) => {
                const isCurrent = idx === safeStopIndex;
                const isVisited = idx < safeStopIndex;
                return (
                  <button
                    key={`${selectedChar.id}-stop-${stop.order}`}
                    type="button"
                    role="listitem"
                    className={`char-progress-node${isCurrent ? ' is-current' : ''}${
                      isVisited ? ' is-visited' : ''
                    }`}
                    onClick={() => onSelectStop(selectedChar, idx)}
                    title={`${stop.order}. ${stop.placeName}`}
                  >
                    <span className="char-node-dot">{stop.order}</span>
                    <span className="char-node-label">{stop.placeName.split('（')[0]}</span>
                  </button>
                );
              })}
            </div>

            {/* 当前站详卡 */}
            <div className="char-active-stop-card">
              <div className="char-stop-title-row">
                <span className="char-stop-badge">第 {activeStop.order} 站</span>
                <strong className="char-stop-place">{activeStop.placeName}</strong>
              </div>
              <div className="char-stop-coords">
                <SfIcon name="map-pin" size={11} />
                <span>
                  {activeStop.bookRef} · {activeStop.lat.toFixed(2)}N, {activeStop.lon.toFixed(2)}E
                </span>
              </div>
              <h4 className="char-stop-event">{activeStop.eventTitle}</h4>
              <p className="char-stop-detail">{activeStop.detail}</p>
              {activeStop.writtenNote && (
                <div className="char-stop-written-note">
                  <SfIcon name="book-open" size={12} />
                  <span>{activeStop.writtenNote}</span>
                </div>
              )}
            </div>
          </div>

          {/* 同代人物快速跳转 */}
          {selectedChar.contemporaryIds.length > 0 && (
            <div className="char-related-box">
              <span className="char-related-label">同代人物对照：</span>
              <div className="char-related-chips">
                {selectedChar.contemporaryIds.map((cid) => {
                  const target = characterById[cid];
                  if (!target) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      className="char-related-chip"
                      onClick={() => handlePickCharacter(target, true)}
                    >
                      <span>{target.name}</span>
                      <SfIcon name="chevron-right" size={11} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="chars-list-grid">
          {packLoading && characters.length === 0 ? (
            <p className="chars-empty">正在加载圣经人物档案…</p>
          ) : filteredCharacters.length === 0 ? (
            <p className="chars-empty">未找到匹配的人物，请调整搜索关键词。</p>
          ) : (
            filteredCharacters.map((char) => {
              const rawThumb = getPersonVariants(char.id)[0]?.spriteUrl;
              const thumbUrl = rawThumb ? resolveAssetUrl(rawThumb) : undefined;
              return (
                <button
                  key={char.id}
                  type="button"
                  className={`char-list-card${
                    selectedCharacterId === char.id ? ' is-selected' : ''
                  }`}
                  onClick={() => handlePickCharacter(char, false)}
                >
                  <div className="char-list-row">
                    {thumbUrl && (
                      <div className="char-list-thumb-wrap">
                        <img
                          src={thumbUrl}
                          alt={char.name}
                          className="char-list-thumb-img"
                          loading="lazy"
                        />
                      </div>
                    )}
                    <div className="char-list-body">
                      <div className="char-card-head">
                        <div className="char-card-name-row">
                          <strong className="char-card-name">{char.name}</strong>
                          <span className="char-card-testament">
                            {char.testament === 'ot' ? '旧约' : '新约'}
                          </span>
                        </div>
                        <span className="char-card-stops-pill">{char.stops.length} 站</span>
                      </div>
                      <span className="char-card-title">{char.title}</span>
                      <div className="char-card-foot">
                        <span className="char-card-era">{ERA_LABEL_BY_ID[char.eraId]}</span>
                        <span className={`char-cert-dot ${CERTAINTY_META[char.certainty].cls}`}>
                          {CERTAINTY_META[char.certainty].label}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </>
  );
}
