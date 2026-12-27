package com.nabd.agent.security

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class SecureSession(context:Context) {
    private val prefs = EncryptedSharedPreferences.create(
        context, "nabd_secure_session",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )
    var token:String?
        get()=prefs.getString("session_token",null)
        set(value){prefs.edit().apply{if(value==null)remove("session_token") else putString("session_token",value)}.apply()}
}
