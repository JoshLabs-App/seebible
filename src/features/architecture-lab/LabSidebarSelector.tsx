import { IosSegmented } from '../../components/IosSheet';
import type { ArchitectureLabTab } from './labShared';

export interface LabSidebarSelectorProps {
  activeTab: ArchitectureLabTab;
  onSelectTab: (tab: ArchitectureLabTab) => void;
}

export function LabSidebarSelector({
  activeTab,
  onSelectTab,
}: LabSidebarSelectorProps) {
  return (
    <IosSegmented<ArchitectureLabTab>
      label="实验室模式切换"
      value={activeTab}
      options={[
        { value: 'scale', label: '真实比例尺' },
        { value: 'cutaway', label: '建筑剖面馆' },
      ]}
      onChange={onSelectTab}
    />
  );
}
