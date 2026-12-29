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
    val context=LocalContext.current
    val prefs=remember { context.getSharedPreferences("aura_local",0) }
    val scope=rememberCoroutineScope()
    val ar=language=="ar"
    var appQuery by remember { mutableStateOf("") }
    var items by remember { mutableStateOf(parseCached(prefs.getString("composio_catalog","[]") ?: "[]")) }
    var taskQuery by remember { mutableStateOf("") }
    var tools by remember { mutableStateOf(emptyList<ComposioToolItem>()) }
    var selected by remember { mutableStateOf<ComposioToolItem?>(null) }
    var arguments by remember { mutableStateOf("{}") }
    var agent by remember { mutableStateOf("JARVIS") }
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var output by remember { mutableStateOf("") }
    var confirmExecution by remember { mutableStateOf(false) }

    fun refreshApps() {
        busy=true
        scope.launch {
            try {
                val path="/api/integrations/composio"+if(appQuery.isBlank()) "" else "?search="+Uri.encode(appQuery)
                val raw=withContext(Dispatchers.IO){api.get(path)}
                val array=JSONObject(raw).optJSONArray("items") ?: JSONArray()
                items=parseCached(array.toString())
                prefs.edit().putString("composio_catalog",array.toString()).apply()
                status=if(ar) "تم تحديث كتالوج التطبيقات." else "App catalog refreshed."
            } catch(e:Exception) { status=e.message ?: "Could not refresh apps." }
            finally { busy=false }
        }
    }

    fun searchTools() {
        if(taskQuery.trim().length<3) return
        busy=true
        output=""
        scope.launch {
            try {
                val raw=withContext(Dispatchers.IO) {
                    api.post("/api/integrations/composio/tools",JSONObject().put("query",taskQuery.trim()))
                }
                val root=JSONObject(raw)
                val schemas=root.optJSONObject("toolSchemas") ?: JSONObject()
                val results=root.optJSONArray("results") ?: JSONArray()
                val found=linkedMapOf<String,ComposioToolItem>()
                for(i in 0 until results.length()) {
                    val result=results.optJSONObject(i) ?: continue
                    for(key in listOf("primary_tool_slugs","related_tool_slugs")) {
                        val slugs=result.optJSONArray(key) ?: JSONArray()
                        for(j in 0 until slugs.length()) {
                            val slug=slugs.optString(j)
                            if(slug.isBlank() || found.containsKey(slug)) continue
                            val schema=schemas.optJSONObject(slug) ?: JSONObject()
                            found[slug]=ComposioToolItem(slug,schema.optString("toolkit"),schema.optString("description"))
                        }
                    }
                }
                tools=found.values.toList()
                status=if(tools.isEmpty()) (if(ar) "لا توجد أدوات مطابقة." else "No matching tools found.") else ""
            } catch(e:Exception) { status=e.message ?: "Tool search failed." }
            finally { busy=false }
        }
    }

    fun runTool(confirmed:Boolean) {
        val tool=selected ?: return
        val args=try { JSONObject(arguments.ifBlank{"{}"}) } catch(_:Exception) {
            output=if(ar) "صيغة JSON غير صحيحة." else "Arguments must be valid JSON."
            return
        }
        busy=true
        confirmExecution=false
        scope.launch {
            try {
                val raw=withContext(Dispatchers.IO) {
                    api.post("/api/integrations/composio/execute",
                        JSONObject().put("toolSlug",tool.slug).put("agent",agent)
                            .put("arguments",args).put("confirm",confirmed))
                }
                val result=JSONObject(raw)
                output=result.optJSONObject("data")?.toString(2) ?: result.toString(2)
                status=if(ar) "اكتمل تنفيذ الأداة." else "Tool execution completed."
            } catch(e:Exception) {
                val error=e.message ?: "Tool execution failed."
                if(!confirmed && error.contains("HTTP 409")) confirmExecution=true else output=error
            } finally { busy=false }
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(if(ar) "Composio · مركز التكاملات" else "Composio · Integration Hub",style=MaterialTheme.typography.titleLarge)
        Text(if(ar) "Composio هو بوابة التطبيقات والأدوات المشتركة لكل الوكلاء." else "Composio is the shared app and tool gateway for all agents.",style=MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(12.dp))
        LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(8.dp)) {
            item {
                Text(if(ar) "التطبيقات المتاحة" else "Available apps",style=MaterialTheme.typography.titleMedium)
                OutlinedTextField(appQuery,{appQuery=it},Modifier.fillMaxWidth(),label={Text(if(ar) "ابحث عن تطبيق" else "Search apps")},singleLine=true)
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                    Button(enabled=!busy,onClick={refreshApps()}) { Text(if(ar) "تحديث التطبيقات" else "Refresh apps") }
                    OutlinedButton(enabled=!busy,onClick={appQuery="";refreshApps()}) { Text(if(ar) "الكل" else "All") }
                }
                if(status.isNotBlank()) Text(status,style=MaterialTheme.typography.bodySmall)
            }
            items(items,key={it.slug}) { item ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                            Text(item.name,style=MaterialTheme.typography.titleMedium)
                            AssistChip(onClick={},label={Text(if(item.connected) "Connected" else "Available")})
                        }
                        if(item.description.isNotBlank()) Text(item.description,style=MaterialTheme.typography.bodySmall)
                        if(!item.connected) OutlinedButton(enabled=!busy,onClick={
                            busy=true
                            scope.launch {
                                try {
                                    val raw=withContext(Dispatchers.IO){api.post("/api/integrations/composio",JSONObject().put("toolkit",item.slug))}
                                    val url=JSONObject(raw).getString("redirectUrl")
                                    CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(context,Uri.parse(url))
                                    status=if(ar) "أكمل التفويض في الصفحة المفتوحة." else "Complete authorization in the opened page."
                                } catch(e:Exception) { status=e.message ?: "Connection failed." }
                                finally { busy=false }
                            }
                        }) { Text(if(ar) "ربط التطبيق" else "Connect app") }
                    }
                }
            }
            item {
                HorizontalDivider(Modifier.padding(vertical=8.dp))
                Text(if(ar) "اكتشاف أدوات Composio" else "Discover Composio tools",style=MaterialTheme.typography.titleMedium)
                Text(if(ar) "اكتب المهمة المطلوبة للعثور على الأدوات المناسبة." else "Describe the task to discover matching connected tools.",style=MaterialTheme.typography.bodySmall)
                OutlinedTextField(taskQuery,{taskQuery=it},Modifier.fillMaxWidth(),label={Text(if(ar) "مثال: ابحث عن رسائل Gmail" else "Example: Search Gmail messages")},minLines=2)
                Button(enabled=!busy&&taskQuery.trim().length>=3,onClick={searchTools()},modifier=Modifier.fillMaxWidth()) {
                    Text(if(busy) "Working…" else if(ar) "ابحث عن الأدوات" else "Search tools")
                }
            }
            items(tools,key={it.slug}) { tool ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(10.dp)) {
                        Text(tool.slug,style=MaterialTheme.typography.labelLarge)
                        if(tool.toolkit.isNotBlank()) Text(tool.toolkit,style=MaterialTheme.typography.labelSmall)
                        if(tool.description.isNotBlank()) Text(tool.description,style=MaterialTheme.typography.bodySmall)
                        TextButton(onClick={selected=tool;arguments="{}";output=""}) { Text(if(selected?.slug==tool.slug) (if(ar) "محدد" else "Selected") else (if(ar) "اختيار الأداة" else "Select tool")) }
                    }
                }
            }
            item {
                selected?.let { tool ->
                    HorizontalDivider(Modifier.padding(vertical=8.dp))
                    Text(if(ar) "تنفيذ الأداة" else "Execute tool",style=MaterialTheme.typography.titleMedium)
                    Text(tool.slug,style=MaterialTheme.typography.labelLarge)
                    Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically) {
                        Text(if(ar) "الوكيل:" else "Agent:")
                        Spacer(Modifier.width(8.dp))
                        TextButton(onClick={
                            val agents=listOf("JARVIS","KAREN","DUM-E","VISION","FRIDAY","EDITH")
                            agent=agents[(agents.indexOf(agent)+1)%agents.size]
                        }) { Text(agent) }
                    }
                    OutlinedTextField(arguments,{arguments=it},Modifier.fillMaxWidth(),label={Text(if(ar) "وسائط الأداة بصيغة JSON" else "Tool arguments (JSON)")},minLines=3)
                    Button(enabled=!busy,onClick={runTool(false)},modifier=Modifier.fillMaxWidth()) { Text(if(ar) "تنفيذ الأداة" else "Run tool") }
                    if(output.isNotBlank()) Text(output,style=MaterialTheme.typography.bodySmall)
                }
            }
        }
        if(busy) LinearProgressIndicator(Modifier.fillMaxWidth())
    }
    if(confirmExecution) AlertDialog(
        onDismissRequest={confirmExecution=false},
        title={Text(if(ar) "تأكيد الإجراء الخارجي" else "Confirm external action")},
        text={Text(if(ar) "الأداة قد ترسل أو تعدّل أو تحذف بيانات في خدمة خارجية. راجع اسم الأداة والوسائط قبل التأكيد." else "This tool may send, modify, or delete data in an external service. Review the tool and arguments before confirming.")},
        confirmButton={TextButton(onClick={runTool(true)}){Text(if(ar) "تأكيد التنفيذ" else "Confirm execution")}},
        dismissButton={TextButton(onClick={confirmExecution=false}){Text(if(ar) "إلغاء" else "Cancel")}}
    )
}

private fun parseCached(raw:String):List<IntegrationItem> = try {
    val array=JSONArray(raw)
    (0 until array.length()).map { i ->
        val o=array.getJSONObject(i)
        IntegrationItem(o.optString("name",o.optString("slug")),o.optString("slug"),o.optString("description"),o.optBoolean("connected"))
    }
} catch(_:Exception) { emptyList() }
