package com.nabd.agent.data

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "messages")
data class MessageEntity(@PrimaryKey val id:String, val role:String, val content:String, val createdAt:Long, val synced:Boolean=false)
@Entity(tableName = "memories")
data class MemoryEntity(@PrimaryKey val id:String, val content:String, val createdAt:Long, val synced:Boolean=false)
@Entity(tableName = "tasks")
data class TaskEntity(@PrimaryKey val id:String, val title:String, val done:Boolean=false, val createdAt:Long, val synced:Boolean=false)
@Entity(tableName = "outbox")
data class OutboxEntity(@PrimaryKey(autoGenerate=true) val id:Long=0, val kind:String, val payload:String, val createdAt:Long=System.currentTimeMillis(), val attempts:Int=0)

@Dao
interface NabdDao {
    @Query("SELECT * FROM messages ORDER BY createdAt") fun messages(): Flow<List<MessageEntity>>
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putMessage(item:MessageEntity)
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putMessages(items:List<MessageEntity>)
    @Query("SELECT * FROM memories ORDER BY createdAt DESC") fun memories(): Flow<List<MemoryEntity>>
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putMemory(item:MemoryEntity)
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putMemories(items:List<MemoryEntity>)
    @Query("SELECT * FROM tasks ORDER BY createdAt DESC") fun tasks(): Flow<List<TaskEntity>>
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putTask(item:TaskEntity)
    @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun putTasks(items:List<TaskEntity>)
    @Query("SELECT * FROM outbox ORDER BY id") suspend fun outbox():List<OutboxEntity>
    @Insert suspend fun enqueue(item:OutboxEntity)
    @Query("DELETE FROM outbox WHERE id=:id") suspend fun removeOutbox(id:Long)
    @Query("UPDATE outbox SET attempts=attempts+1 WHERE id=:id") suspend fun retry(id:Long)
}
@Database(entities=[MessageEntity::class,MemoryEntity::class,TaskEntity::class,OutboxEntity::class],version=1,exportSchema=true)
abstract class LocalDatabase:RoomDatabase(){
    abstract fun dao():NabdDao
    companion object { @Volatile private var INSTANCE:LocalDatabase?=null
        fun get(context:Context)=INSTANCE?: synchronized(this){INSTANCE?:Room.databaseBuilder(context,LocalDatabase::class.java,"nabd.db").build().also{INSTANCE=it}}
    }
}
