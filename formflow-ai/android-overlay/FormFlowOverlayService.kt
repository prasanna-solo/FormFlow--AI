package ai.formflow.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.ImageButton
import androidx.core.app.NotificationCompat

/**
 * Native Android SYSTEM_ALERT_WINDOW floating bubble service (Wispr Flow style)
 * for Outside-the-App strictly voice-only guidance when filling other apps/forms.
 */
class FormFlowOverlayService : Service() {
    private var windowManager: WindowManager? = null
    private var bubbleView: View? = null
    private var isVoiceActive = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        startForegroundNotification()
        attachFloatingBubble()
    }

    private fun startForegroundNotification() {
        val channelId = "formflow_voice_overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "FormFlow Voice Bubble",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
        }
        val notification: Notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle("FormFlow AI Voice Ready")
            .setContentText("Tap the floating bubble for voice-only help.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .build()
        startForeground(101, notification)
    }

    private fun attachFloatingBubble() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            stopSelf()
            return
        }
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.END
            x = 24
            y = 48
        }

        val button = ImageButton(this).apply {
            setImageResource(android.R.drawable.ic_btn_speak_now)
            contentDescription = "FormFlow AI Voice Assistant"
            setBackgroundResource(android.R.drawable.dialog_holo_dark_frame)
            setPadding(28, 28, 28, 28)
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        button.setOnTouchListener { v, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX - (event.rawX - touchX).toInt()
                    params.y = initialY - (event.rawY - touchY).toInt()
                    windowManager?.updateViewLayout(v, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val moved = Math.abs(event.rawX - touchX) > 10 || Math.abs(event.rawY - touchY) > 10
                    if (!moved) {
                        isVoiceActive = !isVoiceActive
                        // Broadcast voice-only Gemini Live session toggle back to WebView bridge
                        sendBroadcast(Intent("ai.formflow.assistant.TOGGLE_VOICE").apply {
                            putExtra("active", isVoiceActive)
                        })
                    }
                    true
                }
                else -> false
            }
        }

        bubbleView = button
        windowManager?.addView(bubbleView, params)
    }

    override fun onDestroy() {
        bubbleView?.let { windowManager?.removeView(it) }
        super.onDestroy()
    }
}

class FormFlowWebBridge(private val webView: WebView) {
    @JavascriptInterface
    fun hasOverlayPermission(): Boolean {
        val ctx = webView.context
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(ctx)
        } else true
    }

    @JavascriptInterface
    fun requestOverlayPermission() {
        val ctx = webView.context
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                android.net.Uri.parse("package:${ctx.packageName}")
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(intent)
        }
    }

    @JavascriptInterface
    fun startBubbleOverlay(languageCode: String) {
        val ctx = webView.context
        val intent = Intent(ctx, FormFlowOverlayService::class.java).apply {
            putExtra("language", languageCode)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent)
        } else {
            ctx.startService(intent)
        }
    }

    @JavascriptInterface
    fun stopBubbleOverlay() {
        val ctx = webView.context
        ctx.stopService(Intent(ctx, FormFlowOverlayService::class.java))
    }
}
