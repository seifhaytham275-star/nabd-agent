package com.nabd.agent.sync

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.*
import java.time.DayOfWeek
import java.time.Duration
import java.time.ZonedDateTime
import java.time.temporal.TemporalAdjusters
import java.util.concurrent.TimeUnit

class WeeklyMeetingReminderWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channelId = "aura_team_meeting"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(NotificationChannel(channelId, "AURA TEAM meetings", NotificationManager.IMPORTANCE_DEFAULT))
        }
        val notification = NotificationCompat.Builder(applicationContext, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("AURA TEAM · Weekly meeting")
            .setContentText("Your six-minute team meeting is scheduled for Thursday at 9:00 AM.")
            .setAutoCancel(true)
            .build()
        manager.notify(6209, notification)
        return Result.success()
    }

    companion object {
        fun schedule(context: Context) {
            val now = ZonedDateTime.now()
            var next = now.with(TemporalAdjusters.nextOrSame(DayOfWeek.THURSDAY))
                .withHour(9).withMinute(0).withSecond(0).withNano(0)
            if (!next.isAfter(now)) next = next.plusWeeks(1)
            val delay = Duration.between(now, next).toMillis()
            val request = PeriodicWorkRequestBuilder<WeeklyMeetingReminderWorker>(7, TimeUnit.DAYS)
                .setInitialDelay(delay, TimeUnit.MILLISECONDS)
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "aura-weekly-team-meeting", ExistingPeriodicWorkPolicy.UPDATE, request
            )
        }
    }
}
