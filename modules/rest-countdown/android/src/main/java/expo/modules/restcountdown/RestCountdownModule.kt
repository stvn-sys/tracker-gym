package expo.modules.restcountdown

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL = "rest-countdown"
private const val NOTIFICATION_ID = 47110
private const val ACTION_PREFIX = "expo.modules.restcountdown."

/** Ongoing "Resting" notification counting down to the end of the rest, with Skip / +30 s. */
class RestCountdownModule : Module() {
  companion object {
    @Volatile var instance: RestCountdownModule? = null
  }

  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context unavailable" }

  override fun definition() = ModuleDefinition {
    Name("RestCountdown")
    Events("onAction")

    OnCreate { instance = this@RestCountdownModule }
    OnDestroy { if (instance === this@RestCountdownModule) instance = null }

    Function("show") { endsAtMs: Double, title: String, body: String ->
      show(endsAtMs.toLong(), title, body)
    }

    Function("cancel") {
      NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    }
  }

  fun emit(action: String) {
    sendEvent("onAction", bundleOf("action" to action))
  }

  private fun pending(action: String, code: Int): PendingIntent {
    val intent = Intent(context, RestActionReceiver::class.java).setAction(ACTION_PREFIX + action)
    return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun show(endsAt: Long, title: String, body: String) {
    val ctx = context
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val nm = ctx.getSystemService(NotificationManager::class.java)
      nm?.createNotificationChannel(NotificationChannel(CHANNEL, "Rest timer (countdown)", NotificationManager.IMPORTANCE_LOW))
    }
    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
    val open = launch?.let {
      PendingIntent.getActivity(ctx, 3, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    val left = endsAt - System.currentTimeMillis()
    val builder = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(ctx.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setWhen(endsAt)
      .setShowWhen(true)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .addAction(0, "Skip rest", pending("SKIP", 1))
      .addAction(0, "+30 s", pending("ADD30", 2))
    if (open != null) builder.setContentIntent(open)
    // Disappears when the rest is over (the "Rest over" alert takes over).
    if (left > 0) builder.setTimeoutAfter(left)
    try {
      NotificationManagerCompat.from(ctx).notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // Notification permission not granted.
    }
  }
}

/** Handles the Skip / +30 s buttons and forwards them to JS (when the app is running). */
class RestActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = when (intent.action?.removePrefix(ACTION_PREFIX)) {
      "SKIP" -> "skip"
      "ADD30" -> "add30"
      else -> return
    }
    if (action == "skip") NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    RestCountdownModule.instance?.emit(action)
  }
}
