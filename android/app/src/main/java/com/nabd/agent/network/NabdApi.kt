package com.nabd.agent.network

import com.nabd.agent.BuildConfig
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

class NabdApi(private val token:()->String?) {
    private val client=OkHttpClient.Builder().retryOnConnectionFailure(true).build()
    private val json="application/json; charset=utf-8".toMediaType()
    private fun request(path:String)=Request.Builder().url(BuildConfig.API_BASE_URL+path).header("Accept","application/json").apply{token()?.let{header("Authorization","Bearer $it")}}
    private fun execute(req:Request):String { client.newCall(req).execute().use { r -> val body=r.body?.string().orEmpty(); if(!r.isSuccessful) throw IOException("HTTP ${r.code}: ${JSONObject(body.ifBlank{"{}"}).optString("error","Request failed")}"); return body } }
    fun login(password:String):String { val body=JSONObject().put("password",password).toString().toRequestBody(json); val req=Request.Builder().url(BuildConfig.API_BASE_URL+"/api/auth/login").post(body).build(); return JSONObject(execute(req)).getString("token") }
    fun chat(message:String,language:String):String { val body=JSONObject().put("message",message).put("language",language).toString().toRequestBody(json); return JSONObject(execute(request("/api/chat").post(body).build())).optString("reply") }
    fun get(path:String)=execute(request(path).get().build())
    fun post(path:String,body:JSONObject)=execute(request(path).post(body.toString().toRequestBody(json)).build())
}
