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
private data class ComposioToolItem(val slug:String,val toolkit:String,val description:String)

@Composable
fun ComposioIntegrationsScreen(api:NabdApi, language:String) {
    val context= LocalContext.current
    val prefs= remember { context.getSharedPreferences("aura_local",0) }
    val scope= rememberCoroutineScope()
    val ar=language=="ar"
    var query by remember { mutableStateOf("") }
    var items by remember { mutableStateOf(parseCached(prefs.getString("composio_catalog","[]") ?: "[]")) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf(if(items.isEmpty()) "Catalog not loaded yet" else "Loaded from this device") }
    var toolQuery by remember { mutableStateOf("") }
    var toolItems by remember { mutableStateOf(emptyList<ComposioToolItem>()) }
    var selectedTool by remember { mutableStateOf<ComposioToolItem?>(null) }
    var arguments by remember { mutableStateOf("{}") }
    var selectedAgent by remember { mutableStateOf("JARVIS") }
    var showAgentMenu by remember { mutableStateOf(false) }
    var confirmTool by remember { mutableStateOf(false) }
    var toolResult by remember { mutableStateOf("") }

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

    fun searchTools() {
        if(toolQuery.trim().length<3) return
        busy=true
        toolResult=""
        scope.launch {
            try {
                val raw=withContext(Dispatchers.IO) {
                    api.post("/api/integrations/composio/tools",JSONObject().put("query",toolQuery.trim()))
                }
                val root=JSONObject(raw)
                val schemas=root.optJSONObject("toolSchemas") ?: JSONObject()
                val results=root.optJSONArray("results") ?: JSONArray()
                val parsed=linkedMapOf<String,ComposioToolItem>()
                for(i in 0 until results.length()) {
                    val result=results.optJSONObject(i) ?: continue
                    val slugs=result.optJSONArray("primary_tool_slugs") ?: JSONArray()
                    val related=result.optJSONArray("related_tool_slugs") ?: JSONArray()
                    for(source in listOf(slugs,related)) for(j in 0 until source.length()) {
                        val slug=source.optString(j)
                        if(slug.isBlank() || parsed.containsKey(slug)) continue
                        val schema=schemas.optJSONObject(slug) ?: JSONObject()
                        parsed[slug]=ComposioToolItem(slug,schema.optString("toolkit"),schema.optString("description"))
                    }
                }
                toolItems=parsed.values.toList()
                toolResult=if(toolItems.isEmpty()) (if(ar) "لم يتم العثور على أدوات مطابقة." else "No matching tools found.") else ""
            } catch(e:Exception) { toolResult=e.message ?: "Tool search failed." }
            finally { busy=false }
        }
    }

    fun executeTool(confirmed:Boolean) {
        val tool=selectedTool ?: return
        val parsedArgs=try { JSONObject(arguments.ifBlank{"{}"}) } catch(_:Exception) {
            toolResult=if(ar) "صيغة JSON غير صحيحة." else "Arguments must be valid JSON."
            return
        }
        busy=true
        confirmTool=false
        scope.launch {
            try {
                val raw=withContext(Dispatchers.IO) {
                    api.post("/api/integrations/composio/execute",
                        JSONObject().put("toolSlug",tool.slug).put("agent",selectedAgent)
                            .put("arguments",parsedArgs).put("confirm",confirmed))
                }
                val root=JSONObject(raw)
                toolResult=root.optJSONObject("data")?.toString(2) ?: root.toString(2)
            } catch(e:Exception) {
                val error=e.message ?: "Tool execution failed."
                if(!confirmed && error.contains("HTTP 409")) confirmTool=true else toolResult=error
            } finally { busy=false }
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(if(ar) "Composio · مركز التكاملات" else "Composio · Integration Hub",style=MaterialTheme.typography.titleLarge)
        Text(if(ar) "اربط التطبيقات وابحث عن الأدوات المتاحة للوكلاء." else "Connect apps and discover tools available to your agents.",style=MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(12.dp))
        Text(if(ar) "التطبيقات والحسابات" else "Apps and connected accounts",style=MaterialTheme.typography.titleMedium)
        OutlinedTextField(query,{query=it},Modifier.fillMaxWidth(),label={Text(if(ar) "ابحث عن تطبيق" else "Search apps")},singleLine=true)
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Button(enabled=!busy,onClick={refresh()}) { Text(if(busy) "Loading…" else if(ar) "تحديث التطبيقات" else "Refresh apps") }
            OutlinedButton(enabled=!busy,onClick={query="";refresh()}) { Text(if(ar) "الكل" else "All") }
        }
        Text(message,style=MaterialTheme.typography.bodySmall)
        LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(8.dp)) {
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
                            }) { Text(if(ar) "ربط التطبيق" else "Connect app") }
                        }
                    }
                }
            }
            item {
                HorizontalDivider(Modifier.padding(vertical=8.dp))
                Text(if(ar) "اكتشاف أدوات Composio" else "Discover Composio tools",style=MaterialTheme.typography.titleMedium)
                Text(if(ar) "اكتب المهمة المطلوبة، وسيبحث Composio عن الأدوات المتاحة وحالات الاتصال." else "Describe the task. Composio will find matching tools and connection requirements.",style=MaterialTheme.typography.bodySmall)
                OutlinedTextField(toolQuery,{toolQuery=it},Modifier.fillMaxWidth(),label={Text(if(ar) "مثال: ابحث عن رسائل Gmail" else "Example: Search Gmail messages")},minLines=2)
                Button(enabled=!busy&&toolQuery.trim().length>=3,onClick={searchTools()},modifier=Modifier.fillMaxWidth()) {
                    Text(if(busy) "Searching…" else if(ar) "ابحث عن الأدوات" else "Search tools")
                }
                toolItems.forEach { tool ->
                    Card(Modifier.fillMaxWidth().padding(vertical=4.dp),onClick={
                        selectedTool=tool
                        arguments="{}"
                        toolResult=""
                    }) {
                        Column(Modifier.padding(10.dp)) {
                            Text(tool.slug,style=MaterialTheme.typography.labelLarge)
                            if(tool.toolkit.isNotBlank()) Text(tool.toolkit,style=MaterialTheme.typography.labelSmall)
                            if(tool.description.isNotBlank()) Text(tool.description,style=MaterialTheme.typography.bodySmall)
                            if(selectedTool?.slug==tool.slug) Text(if(ar) "محدد" else "Selected",color=MaterialTheme.colorScheme.primary)
                        }
                    }
                }
                selectedTool?.let { tool ->
                    HorizontalDivider(Modifier.padding(vertical=8.dp))
                    Text(if(ar) "تنفيذ الأداة" else "Execute tool",style=MaterialTheme.typography.titleMedium)
                    Text(tool.slug,style=MaterialTheme.typography.labelLarge)
                    Box {
                        OutlinedButton(onClick={showAgentMenu=true}) { Text(if(ar) "الوكيل: " else "Agent: " + selectedAgent) }
                        DropdownMenu(expanded=showAgentMenu,onDismissRequest={showAgentMenu=false}) {
                            listOf("JARVIS","KAREN","DUM-E","VISION","FRIDAY","EDITH").forEach { agent ->
                                DropdownMenuItem(text={Text(agent)},onClick={selectedAgent=agent;showAgentMenu=false})
                            }
                        }
                    }
                    OutlinedTextField(arguments,{arguments=it},Modifier.fillMaxWidth(),label={Text(if(ar) "وسائط الأداة بصيغة JSON" else "Tool arguments (JSON)")},minLines=3)
                    Button(enabled=!busy,onClick={executeTool(false)},modifier=Modifier.fillMaxWidth()) {
                        Text(if(ar) "تنفيذ الأداة" else "Run tool")
                    }
                    if(toolResult.isNotBlank()) Text(toolResult,style=MaterialTheme.typography.bodySmall)
                }
                if(toolResult.isNotBlank() && selectedTool==null) Text(toolResult,style=MaterialTheme.typography.bodySmall)
            }
        }
    }
    if(confirmTool) AlertDialog(
        onDismissRequest={confirmTool=false},
        title={Text(if(ar) "تأكيد الإجراء الخارجي" else "Confirm external action")},
        text={Text(if(ar) "الأداة قد ترسل أو تعدّل أو تحذف بيانات في خدمة خارجية. راجع اسم الأداة والوسائط قبل التأكيد." else "This tool may send, modify, or delete data in an external service. Review the tool and arguments before confirming.")},
        confirmButton={TextButton(onClick={executeTool(true)}){Text(if(ar) "تأكيد التنفيذ" else "Confirm execution")}},
        dismissButton={TextButton(onClick={confirmTool=false}){Text(if(ar) "إلغاء" else "Cancel")}}
    )
}

private fun parseCached(raw:String):List<IntegrationItem> = try {
    val array=JSONArray(raw)
    (0 until array.length()).map { i ->
        val o=array.getJSONObject(i)
        IntegrationItem(o.optString("name",o.optString("slug")),o.optString("slug"),o.optString("description"),o.optBoolean("connected"))
    }
} catch(_:Exception) { emptyList() }
