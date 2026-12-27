import AVFoundation
import MediaPlayer
import UIKit

/// 原生音频会话与锁屏/控制中心媒体信息同步（支持后台朗读与线控暂停/继续）。
final class AudioSessionBridge {
    private let onCommand: (String) -> Void
    private var configured = false
    private(set) var isCurrentlyPlaying = false
    private var routeChangeObserver: NSObjectProtocol?
    private var interruptionObserver: NSObjectProtocol?

    init(onCommand: @escaping (String) -> Void) {
        self.onCommand = onCommand
    }

    deinit {
        if let obs = routeChangeObserver { NotificationCenter.default.removeObserver(obs) }
        if let obs = interruptionObserver { NotificationCenter.default.removeObserver(obs) }
    }

    func configureIfNeeded() {
        guard !configured else { return }
        configured = true

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .spokenAudio, options: [.allowAirPlay, .allowBluetoothA2DP])
            try session.setActive(true)
        } catch {
            // 静音或权限受限时保持静默降级
        }

        let center = MPRemoteCommandCenter.shared()
        center.playCommand.isEnabled = true
        center.pauseCommand.isEnabled = true
        center.togglePlayPauseCommand.isEnabled = true

        center.playCommand.addTarget { [weak self] _ in
            self?.onCommand("audioPlay")
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            self?.onCommand("audioPause")
            return .success
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            self?.onCommand("audioToggle")
            return .success
        }

        routeChangeObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] note in
            guard let reasonRaw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
                  let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw),
                  reason == .oldDeviceUnavailable else {
                return
            }
            self?.isCurrentlyPlaying = false
            self?.onCommand("audioPause")
        }

        interruptionObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: nil,
            queue: .main
        ) { [weak self] note in
            guard let typeRaw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: typeRaw),
                  type == .began else {
                return
            }
            self?.isCurrentlyPlaying = false
            self?.onCommand("audioPause")
        }
    }

    func syncPlayback(playing: Bool, title: String, subtitle: String, positionSec: Double, durationSec: Double) {
        isCurrentlyPlaying = playing
        configureIfNeeded()

        var info: [String: Any] = [
            MPMediaItemPropertyTitle: title.isEmpty ? "看到 · 圣经世界" : title,
            MPMediaItemPropertyArtist: subtitle.isEmpty ? "SeeBible · 3D Bible Atlas" : subtitle,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: max(0, positionSec),
            MPNowPlayingInfoPropertyPlaybackRate: playing ? 1.0 : 0.0,
        ]
        if durationSec > 0 {
            info[MPMediaItemPropertyPlaybackDuration] = durationSec
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }
}
