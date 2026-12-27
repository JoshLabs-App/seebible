package me.askbible.seebible

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.support.v4.media.session.MediaSessionCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.media.app.NotificationCompat.MediaStyle

/**
 * 轻量前台媒体播放保活服务（Android 12–16 锁屏朗读不断线）。
 */
class MediaPlaybackService : Service() {

    companion object {
        private const val CHANNEL_ID = "seebible_playback"
        private const val NOTIF_ID = 3651
        private const val ACTION_SYNC = "me.askbible.seebible.action.MEDIA_SYNC"
        private const val EXTRA_TITLE = "title"
        private const val EXTRA_SUBTITLE = "subtitle"
        private const val EXTRA_TOKEN = "token"

        fun sync(
            context: Context,
            playing: Boolean,
            title: String,
            subtitle: String,
            sessionToken: MediaSessionCompat.Token,
        ) {
            val appCtx = context.applicationContext
            if (!playing) {
                stop(appCtx)
                return
            }
            val intent = Intent(appCtx, MediaPlaybackService::class.java).apply {
                action = ACTION_SYNC
                putExtra(EXTRA_TITLE, title.ifBlank { "看到 · 圣经世界" })
                putExtra(EXTRA_SUBTITLE, subtitle.ifBlank { "圣经伴读" })
                putExtra(EXTRA_TOKEN, sessionToken)
            }
            runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    appCtx.startForegroundService(intent)
                } else {
                    appCtx.startService(intent)
                }
            }
        }

        fun stop(context: Context) {
            val appCtx = context.applicationContext
            runCatching {
                appCtx.stopService(Intent(appCtx, MediaPlaybackService::class.java))
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureChannel()
        val title = intent?.getStringExtra(EXTRA_TITLE)?.ifBlank { "看到 · 圣经世界" } ?: "看到 · 圣经世界"
        val subtitle = intent?.getStringExtra(EXTRA_SUBTITLE)?.ifBlank { "圣经伴读" } ?: "圣经伴读"
        @Suppress("DEPRECATION")
        val token: MediaSessionCompat.Token? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent?.getParcelableExtra(EXTRA_TOKEN, MediaSessionCompat.Token::class.java)
        } else {
            intent?.getParcelableExtra(EXTRA_TOKEN)
        }

        val notification = buildNotification(title, subtitle, token)
        val fgType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
        } else {
            0
        }
        runCatching {
            ServiceCompat.startForeground(this, NOTIF_ID, notification, fgType)
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        runCatching {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        }
        super.onDestroy()
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return
        val ch = NotificationChannel(
            CHANNEL_ID,
            "朗读伴读播放",
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            setShowBadge(false)
            setSound(null, null)
        }
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(
        title: String,
        subtitle: String,
        token: MediaSessionCompat.Token?,
    ): Notification {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val contentIntent = PendingIntent.getActivity(this, 0, launchIntent, piFlags)

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setContentIntent(contentIntent)
            .setOngoing(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

        if (token != null) {
            builder.setStyle(MediaStyle().setMediaSession(token))
        }
        return builder.build()
    }
}
