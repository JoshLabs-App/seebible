import type { RefObject } from 'preact';
import { useRef } from 'preact/hooks';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import { i18n } from '../../i18n';
import {
  activeCartridge,
  audioErrorMsg,
  cosmicScaleLevel,
  currentVerseNum,
  isLoadingAudio,
  isPlayingAudio,
  selectedLandmarkId,
  sheetSnap,
} from '../../state/worldSignals';
import { buildCuvChapterAudioUrl } from '../../utils/askbibleBridge';
import { syncAudioPlayback, triggerHaptic } from '../../utils/nativeBridge';
import { claimChapterAudio, type ChapterAudioLease } from '../../utils/chapterAudioEngine';

export function emitAudioSync(audio: HTMLAudioElement | null, playing: boolean): void {
  const liveCart = activeCartridge.value;
  const msg = i18n.value;
  const resolvedUrl = buildCuvChapterAudioUrl(liveCart.bookId, liveCart.chapter) || liveCart.audioUrl;
  const duration =
    audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : liveCart.durationSec;
  const pos = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  syncAudioPlayback({
    playing,
    title: `${liveCart.bookName} ${msg.common.chapterUnit(liveCart.chapter)}`,
    subtitle: msg.audio.subtitleSuffix,
    url: resolvedUrl,
    positionSec: pos,
    durationSec: duration,
  });
}

export function useChapterAudio(worldRef: RefObject<BibleWorldScene | null>) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const leaseRef = useRef<ChapterAudioLease | null>(null);

  const resetAudio = () => {
    leaseRef.current?.release();
    leaseRef.current = null;
    audioRef.current = null;
    isPlayingAudio.value = false;
    emitAudioSync(null, false);
  };

  const controlAudio = (mode: 'toggle' | 'play' | 'pause') => {
    const curCart = activeCartridge.value;
    const resolvedAudioUrl = buildCuvChapterAudioUrl(curCart.bookId, curCart.chapter) || curCart.audioUrl;
    let audio = audioRef.current;

    if (mode === 'pause') {
      audio?.pause();
      isLoadingAudio.value = false;
      isPlayingAudio.value = false;
      emitAudioSync(audio, false);
      return;
    }

    if (!audio) {
      const lease = claimChapterAudio();
      leaseRef.current = lease;
      audio = lease.audio;
      audio.preload = 'auto';
      audio.src = resolvedAudioUrl;
      const on = { signal: lease.signal };
      // 被无缝地图借走：本舞台立即视为停播，下次播放重新借用
      lease.signal.addEventListener('abort', () => {
        if (leaseRef.current === lease) leaseRef.current = null;
        if (audioRef.current === lease.audio) audioRef.current = null;
        isLoadingAudio.value = false;
        isPlayingAudio.value = false;
      });
      audio.addEventListener('timeupdate', () => {
        if (!audio) return;
        const liveCart = activeCartridge.value;
        const t = audio.currentTime;
        const matchedIdx = liveCart.verses.findIndex((v) => t >= v.startSec && t < v.endSec);
        if (matchedIdx >= 0) {
          const cur = liveCart.verses[matchedIdx];
          const next = liveCart.verses[Math.min(liveCart.verses.length - 1, matchedIdx + 1)];
          const segFrac = Math.max(
            0,
            Math.min(1, (t - cur.startSec) / Math.max(0.2, cur.endSec - cur.startSec)),
          );
          worldRef.current?.setRouteProgress(
            cur.routeProgress + (next.routeProgress - cur.routeProgress) * segFrac,
          );
          if (cur.verse !== currentVerseNum.value) {
            const prevLandmarkId = selectedLandmarkId.value;
            currentVerseNum.value = cur.verse;
            selectedLandmarkId.value = cur.landmarkId;
            if (
              cur.landmarkId !== prevLandmarkId &&
              cosmicScaleLevel.value < 0.055 &&
              !worldRef.current?.hasRecentManualInput(12000)
            ) {
              worldRef.current?.flyToLandmark(cur.landmarkId);
            }
          }
        }
      }, on);
      audio.addEventListener('playing', () => {
        isLoadingAudio.value = false;
        audioErrorMsg.value = '';
        isPlayingAudio.value = true;
        emitAudioSync(audio, true);
      }, on);
      audio.addEventListener('waiting', () => {
        if (!audio?.paused) isLoadingAudio.value = true;
      }, on);
      audio.addEventListener('canplay', () => {
        isLoadingAudio.value = false;
      }, on);
      audio.addEventListener('play', () => {
        isPlayingAudio.value = true;
        emitAudioSync(audio, true);
      }, on);
      audio.addEventListener('pause', () => {
        isLoadingAudio.value = false;
        isPlayingAudio.value = false;
        emitAudioSync(audio, false);
      }, on);
      audio.addEventListener('ended', () => {
        isLoadingAudio.value = false;
        isPlayingAudio.value = false;
        emitAudioSync(audio, false);
      }, on);
      audio.addEventListener('error', () => {
        isLoadingAudio.value = false;
        isPlayingAudio.value = false;
        audioErrorMsg.value = i18n.value.audio.loadFailed;
        emitAudioSync(audio, false);
      }, on);
      audioRef.current = audio;
    }

    const shouldPause = mode === 'toggle' && (isPlayingAudio.value || isLoadingAudio.value);
    if (shouldPause) {
      audio.pause();
      isLoadingAudio.value = false;
      isPlayingAudio.value = false;
      emitAudioSync(audio, false);
    } else if (!isPlayingAudio.value || mode === 'play') {
      audioErrorMsg.value = '';
      isLoadingAudio.value = true;
      const cue = curCart.verses.find((v) => v.verse === currentVerseNum.value);
      if (cue && (audio.currentTime < 1 || audio.currentTime >= curCart.durationSec - 1)) {
        try {
          audio.currentTime = cue.startSec;
        } catch {
          // 音频尚未加载元数据时允许从头起播
        }
      }
      audio
        .play()
        .then(() => {
          isLoadingAudio.value = false;
          isPlayingAudio.value = true;
          emitAudioSync(audio, true);
          if (sheetSnap.value !== 'peek') {
            sheetSnap.value = 'peek';
            worldRef.current?.setBottomSheetRatio(0.16);
          }
        })
        .catch(() => {
          isLoadingAudio.value = false;
          isPlayingAudio.value = false;
          audioErrorMsg.value = i18n.value.audio.notReady;
          emitAudioSync(audio, false);
        });
    }
  };

  const togglePlayAudio = () => {
    triggerHaptic('selection');
    controlAudio('toggle');
  };

  return { audioRef, resetAudio, controlAudio, togglePlayAudio };
}
