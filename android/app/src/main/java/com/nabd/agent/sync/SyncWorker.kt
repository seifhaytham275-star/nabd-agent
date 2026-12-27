package com.nabd.agent.sync

import android.content.Context
import androidx.work.*
import com.nabd.agent.data.LocalDatabase
import com.nabd.agent.network.NabdApi
import com.nabd.agent.security.SecureSession
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class SyncWorker(ctx:Context,params:WorkerParameters):CoroutineWorker(ctx,params){
    override suspend fun doWork():Result {
        val dao=LocalDatabase.get(applicationContext).dao()
        val session=SecureSession(applicationContext)
        if(session.token.isNullOrBlank())return Result.success()
        val api=NabdApi{session.token}
        return try {
            dao.outbox().forEach { item ->
                when(item.kind){
                    "memory"->api.post("/api/memory",JSONObject(item.payload))
                    "task"->api.post("/api/tasks",JSONObject(item.payload))
                    "chat"->api.post("/api/chat",JSONObject(item.payload))
                }
                dao.removeOutbox(item.id)
            }
            Result.success()
        }catch(_:Exception){Result.retry()}
    }
    companion object {
        fun schedule(context:Context){val request=PeriodicWorkRequestBuilder<SyncWorker>(15,TimeUnit.MINUTES).setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();WorkManager.getInstance(context).enqueueUniquePeriodicWork("nabd-sync",ExistingPeriodicWorkPolicy.KEEP,request)}
        fun now(context:Context){val r=OneTimeWorkRequestBuilder<SyncWorker>().setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();WorkManager.getInstance(context).enqueue(r)}
    }
}
