import type { SceneId } from '../../cartridges/types';
import { IosGroup, IosRow, IosSheet, IosSwitch } from '../../components/IosSheet';
import { i18n } from '../../i18n';
import { dragControlMode, themeMode, type MonumentInspectData } from '../../state/worldSignals';

export interface ExploreSheetModalProps {
  exploreOpen: boolean;
  monument: MonumentInspectData | null;
  isDeepSpaceMode: boolean;
  isBibleAtlasMode: boolean;
  onCloseExplore: () => void;
  onCloseMonument: () => void;
  onOpenSeamless: () => void;
  onOpenBooks: () => void;
  onOpenCharacters: () => void;
  onOpenHistory: () => void;
  onOpenArchitectureLab: () => void;
  onToggleTheme: () => void;
  onToggleDragMode: () => void;
  onEnterScene: (sceneId: SceneId) => void;
}

export function ExploreSheetModal({
  exploreOpen,
  monument,
  isDeepSpaceMode,
  isBibleAtlasMode,
  onCloseExplore,
  onCloseMonument,
  onOpenSeamless,
  onOpenBooks,
  onOpenCharacters,
  onOpenHistory,
  onOpenArchitectureLab,
  onToggleTheme,
  onToggleDragMode,
  onEnterScene,
}: ExploreSheetModalProps) {
  const msg = i18n.value;
  return (
    <>
      {monument && (
        <IosSheet
          className="is-monument"
          title={monument.title}
          subtitle={monument.subtitle}
          ariaLabel={monument.title}
          onClose={onCloseMonument}
        >
          <div className="ios-monument-stage">
            <img src={monument.spriteUrl} alt={monument.title} />
          </div>
          {monument.syncNote && <p className="ios-monument-sync">{monument.syncNote}</p>}
          <p className="ios-monument-text">{monument.detail}</p>
          {monument.sceneId && (
            <div className="ios-monument-action">
              <IosGroup>
                <IosRow
                  title={msg.monument.enterScene}
                  onClick={() => {
                    if (monument.sceneId) onEnterScene(monument.sceneId);
                  }}
                />
              </IosGroup>
            </div>
          )}
        </IosSheet>
      )}

      {exploreOpen && (
        <IosSheet
          title={msg.explore.title}
          ariaLabel={msg.header.exploreTitle}
          onClose={onCloseExplore}
        >
          <IosGroup>
            <IosRow
              icon="globe"
              title={msg.explore.seamlessTitle}
              sub={msg.explore.seamlessSub}
              onClick={onOpenSeamless}
            />
            <IosRow
              icon="book-open"
              title={msg.explore.booksTitle}
              sub={msg.explore.booksSub}
              onClick={onOpenBooks}
            />
            <IosRow
              icon="compass"
              title={msg.explore.charactersTitle}
              sub={msg.explore.charactersSub}
              onClick={onOpenCharacters}
            />
            <IosRow
              icon="lineage"
              title={msg.explore.historyTitle}
              sub={msg.explore.historySub}
              onClick={onOpenHistory}
            />
            <IosRow
              icon="mountain"
              title={msg.explore.architectureTitle}
              sub={msg.explore.architectureSub}
              onClick={onOpenArchitectureLab}
            />
          </IosGroup>

          <IosGroup>
            <IosRow
              icon={themeMode.value === 'light' ? 'moon' : 'sun'}
              title={msg.explore.themeLabel}
              value={
                themeMode.value === 'light' ? msg.explore.themeLight : msg.explore.themeDark
              }
              trailing={
                <IosSwitch
                  label={msg.explore.themeLabel}
                  checked={themeMode.value === 'dark'}
                  onChange={onToggleTheme}
                />
              }
            />
            {!isDeepSpaceMode && !isBibleAtlasMode && (
              <IosRow
                icon="hand-tap"
                title={msg.explore.dragLabel}
                sub={msg.explore.dragSub}
                value={
                  dragControlMode.value === 'pan'
                    ? msg.explore.dragCurrentPan
                    : msg.explore.dragCurrentOrbit
                }
                onClick={onToggleDragMode}
              />
            )}
          </IosGroup>
        </IosSheet>
      )}
    </>
  );
}
