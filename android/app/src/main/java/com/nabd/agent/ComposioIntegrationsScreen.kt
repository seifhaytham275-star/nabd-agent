package com.nabd.agent

import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.nabd.agent.network.NabdApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

private data class IntegrationItem(val name:String,val slug:String,val description:String,val connected:Boolean)

@Composable
fun ComposioIntegrationsScreen(api:NabdApi, language:String) {
    val context= LocalContext.current
    val prefs= remember { context.getSharedPreferences("aura_local",0) }
    val scope= rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var items by remember { mutableStateOf(parseCached(prefs.getString("composio_catalog","[]") ?: "[]")) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf(if(items.isEmpty()) "Catalog not loaded yet" else "Loaded from this device") }
    fun refresh() {
        busy=true
        scope.launch {
            try {
                val path="/api/integrations/composio"+if(query.isBlank()) "" else "?search="+Uri.encode(query)
                val raw=withContext(Dispatchers.IO){api.get(path)}
                val array=JSONObject(raw).optJSONArray("items") ?: JSONArray()
                val parsed=parseCached(array.toString())
                items=parsed
                prefs.edit().putString("composio_catalog",array.toString()).apply()
                message="Updated · saved locally"
            } catch(e:Exception) { message=(e.message ?: "Could not refresh") + " · showing saved data" }
            finally { busy=false }
        }
    }
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(if(language=="ar") "التكاملات" else "Integrations",style=MaterialTheme.typography.titleLarge)
        Text(if(language=="ar") "اربط التطبيقات من كتالوج Composio. حالة الكتالوج المحفوظة تظل متاحة دون إنترنت." else "Connect apps from the Composio catalog. The cached catalog remains available offline.",style=MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(query,{query=it},Modifier.fillMaxWidth(),label={Text(if(language=="ar") "ابحث عن تطبيق" else "Search apps")},singleLine=true)
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Button(enabled=!busy,onClick={refresh()}) { Text(if(busy) "Loading…" else if(language=="ar") "تحديث الكتالوج" else "Refresh catalog") }
            OutlinedButton(enabled=!busy,onClick={query="";refresh()}) { Text(if(language=="ar") "الكل" else "All") }
        }
        Text(message,style=MaterialTheme.typography.bodySmall)
        LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)) {
            items(items,key={it.slug}) { item ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                            Text(item.name,style=MaterialTheme.typography.titleMedium)
                            AssistChip(onClick={},label={Text(if(item.connected) "Connected" else "Available")})
                        }
                        if(item.description.isNotBlank()) Text(item.description,style=MaterialTheme.typography.bodySmall)
                        if(!item.connected) {
                            OutlinedButton(enabled=!busy,onClick={
                                busy=true
                                scope.launch {
                                    try {
                                        val raw=withContext(Dispatchers.IO){api.post("/api/integrations/composio",JSONObject().put("toolkit",item.slug))}
                                        val url=JSONObject(raw).getString("redirectUrl")
                                        CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(context,Uri.parse(url))
                                        message="Complete authorization in the opened page."
                                    } catch(e:Exception) { message=e.message ?: "Connection failed" }
                                    finally { busy=false }
                                }
                            }) { Text(if(language=="ar") "ربط" else "Connect") }
                        }
                    }
                }
            }
        }
    }
}

private fun parseCached(raw:String):List<IntegrationItem> = try {
    val array=JSONArray(raw)
    (0 until array.length()).map { i ->
        val o=array.getJSONObject(i)
        IntegrationItem(o.optString("name",o.optString("slug")),o.optString("slug"),o.optString("description"),o.optBoolean("connected"))
    }
} catch(_:Exception) { emptyList() }
