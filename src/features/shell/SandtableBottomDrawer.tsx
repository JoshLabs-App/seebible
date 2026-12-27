import { BottomSheet } from '../../components/BottomSheet';
import '../../styles/shell/bottom-sheet.css';

export interface SandtableBottomDrawerProps {
  onSelectVerse: (verseNum: number) => void;
  onFlyToLandmark: (landmarkId: string) => void;
  onTogglePlay: () => void;
  onToggleRanks: () => void;
  onStepBow: () => void;
  onBuildAltarStone: () => void;
  onStepCreationDay: () => void;
  onToggleExodusPillar: () => void;
  onToggleTempleGlory: () => void;
  onToggleGalileeStorm: () => void;
  onStepGalileeBoat: () => void;
  onToggleAthensAltar: () => void;
  onTogglePatmosLamps: () => void;
  onSheetRatioChange: (ratio: number) => void;
  embedMode?: boolean;
}

export function SandtableBottomDrawer(props: SandtableBottomDrawerProps) {
  return <BottomSheet {...props} />;
}
