/**
 * 嵌入页按地点打开时的底部小条（D-542）：小窗口里先让读者看见地点在哪，资料卡点了才展开。
 * 同时把这个地点设成地图上的主地名，其余地名退成弱化层。
 */

import { useEffect } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import type { BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import { CERTAINTY_META } from './seamlessHelpers';
import '../../styles/seamless/landmark-peek.css';

interface EmbedLandmarkPeekProps {
  landmark: BibleLandmarkSpec;
  /** 地图首帧好了才能设主地名 */
  ready: boolean;
  engineRef: { current: { setChapterFocusPlaces(ids: readonly string[] | null): void } | null };
  onOpen: () => void;
}

export function EmbedLandmarkPeek({ landmark, ready, engineRef, onOpen }: EmbedLandmarkPeekProps) {
  useEffect(() => {
    if (ready) engineRef.current?.setChapterFocusPlaces([landmark.id]);
  }, [ready, landmark.id]);
  const name = landmark.name.split('·')[0].trim();
  return (
    <section className="landmark-peek-dock">
      <button type="button" className="landmark-peek" aria-label={`${name}，点按看资料`} onClick={onOpen}>
        <span className="landmark-peek-name">{name}</span>
        <span className={`seamless-cert-badge ${CERTAINTY_META[landmark.certainty].cls}`}>{CERTAINTY_META[landmark.certainty].label}</span>
        <span className="landmark-peek-more">看资料<SfIcon name="chevron-up" size={12} /></span>
      </button>
    </section>
  );
}
