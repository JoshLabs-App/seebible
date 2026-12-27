package me.askbible.seebible

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat

/**
 * 封装系统 MediaSessionCompat（锁屏 / 蓝牙耳机媒体控制）与 AudioManager 音频焦点协调。
 */
class AudioSessionHelper(
    context: Context,
    private val onPlay: () -> Unit,
    private val onPause: () -> Unit,
) {
    private val appContext = context.applicationContext
    private val audioManager = appContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    @Volatile
    private var focusGranted = false
    @Volatile
    private var isPlaying = false
    private var lastServicePlaying = false
    private var lastServiceTitle = ""
    private var lastServiceSubtitle = ""

    fun isCurrentlyPlaying(): Boolean = isPlaying

    private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
            AudioManager.AUDIOFOCUS_LOSS,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
            -> {
                focusGranted = false
                if (isPlaying) {
                    isPlaying = false
                    updatePlaybackState(playing = false, positionMs = 0L)
                    onPause()
                }
            }
        }
    }

    private val focusRequest: AudioFocusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build(),
        )
        .setAcceptsDelayedFocusGain(false)
        .setOnAudioFocusChangeListener(focusChangeListener)
        .build()

    private val mediaSession: MediaSessionCompat = MediaSessionCompat(appContext, "SeeBibleAudio").apply {
        setCallback(
            object : MediaSessionCompat.Callback() {
                override fun onPlay() {
                    onPlay.invoke()
                }

                override fun onPause() {
                    onPause.invoke()
                }

                override fun onStop() {
                    onPause.invoke()
                }
            },
        )
    }

    fun syncPlayback(
        playing: Boolean,
        title: String,
        subtitle: String,
        positionSec: Double,
        durationSec: Double,
    ) {
        isPlaying = playing
        // 注意：HTML5 <audio> 由 Chromium WebView 自行管理 Android AudioFocus。
        // 此处严禁再调用 audioManager.requestAudioFocus()，否则会抢走同进程 WebView 焦点导致音频刚播即被强制暂停。

        val durationMs = if (durationSec > 0.0) (durationSec * 1000.0).toLong() else -1L
        val positionMs = if (positionSec >= 0.0) (positionSec * 1000.0).toLong() else 0L

        val metadataBuilder = MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title.ifBlank { "看到 · 圣经世界" })
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, subtitle.ifBlank { "圣经伴读" })
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "看到 · 圣经世界")
        if (durationMs > 0L) {
            metadataBuilder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
        }
        mediaSession.setMetadata(metadataBuilder.build())

        updatePlaybackState(playing = playing, positionMs = positionMs)
        mediaSession.isActive = playing || title.isNotBlank()
        if (playing != lastServicePlaying || (playing && (title != lastServiceTitle || subtitle != lastServiceSubtitle))) {
            lastServicePlaying = playing
            lastServiceTitle = title
            lastServiceSubtitle = subtitle
            MediaPlaybackService.sync(
                context = appContext,
                playing = playing,
                title = title,
                subtitle = subtitle,
                sessionToken = mediaSession.sessionToken,
            )
        }
    }

    private fun updatePlaybackState(playing: Boolean, positionMs: Long) {
        val state = if (playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED
        val speed = if (playing) 1.0f else 0.0f
        val actions = PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_STOP

        val playbackState = PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, positionMs, speed)
            .build()
        mediaSession.setPlaybackState(playbackState)
    }

    private fun requestFocus() {
        if (focusGranted) return
        val result = audioManager.requestAudioFocus(focusRequest)
        focusGranted = (result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
    }

    private fun abandonFocus() {
        if (!focusGranted) return
        audioManager.abandonAudioFocusRequest(focusRequest)
        focusGranted = false
    }

    fun release() {
        lastServicePlaying = false
        MediaPlaybackService.stop(appContext)
        abandonFocus()
        mediaSession.isActive = false
        mediaSession.release()
    }
}
