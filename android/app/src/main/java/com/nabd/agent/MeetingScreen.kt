package com.nabd.agent

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.nabd.agent.network.NabdApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

@Composable
fun MeetingScreen(api: NabdApi, language: String) {
    var room by remember { mutableStateOf("team") }
    var messages by remember { mutableStateOf(listOf<JSONObject>()) }
    var input by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val ar = language == "ar"

    fun parse(raw: String): List<JSONObject> {
        val array = JSONObject(raw).optJSONArray("messages") ?: return emptyList()
        return (0 until array.length()).map { array.getJSONObject(it) }
    }
    fun refresh() {
        busy = true
        scope.launch {
            try {
                val raw = withContext(Dispatchers.IO) { api.get("/api/meeting?room=$room") }
                messages = parse(raw)
                status = ""
            } catch (e: Exception) {
                status = e.message ?: "Could not load meeting"
            } finally { busy = false }
        }
    }
    LaunchedEffect(room) { refresh() }

    fun runAction(mode: String, text: String = "") {
        busy = true
        scope.launch {
            try {
                val body = JSONObject().put("room", room).put("mode", mode).put("message", text)
                val raw = withContext(Dispatchers.IO) { api.post("/api/meeting", body) }
                messages = parse(raw)
                input = ""
                status = when (mode) {
                    "weekly" -> if (ar) "اكتمل اجتماع الفريق: ٦ وكلاء، دقيقة لكل وكيل." else "Team meeting completed: six agents, one minute each."
                    "hq_plan" -> if (ar) "اكتمل نقاش HQ والخطة جاهزة." else "HQ discussion completed; plan is ready."
                    else -> ""
                }
            } catch (e: Exception) {
                status = e.message ?: "Meeting request failed"
            } finally { busy = false }
        }
    }

    Column(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("AURA TEAM MEETING", style = MaterialTheme.typography.titleLarge)
        Text(if (ar) "الخميس · 9:00 صباحًا · 6 دقائق · دقيقة لكل وكيل" else "Thursday · 9:00 AM · 6 minutes · 1 minute per agent")
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            SegmentedButton(selected = room == "team", onClick = { room = "team" }, shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2), label = { Text(if (ar) "جروب الفريق" else "Team group") })
            SegmentedButton(selected = room == "hq", onClick = { room = "hq" }, shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2), label = { Text("AGENTS HQ") })
        }
        if (room == "team") {
            Text(if (ar) "أنت والوكلاء الستة في جروب واحد." else "You and all six agents share this group.")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(enabled = !busy, onClick = { runAction("weekly") }, modifier = Modifier.weight(1f)) {
                    Text(if (ar) "ابدأ اجتماع الخميس" else "Run weekly meeting")
                }
                OutlinedButton(enabled = !busy, onClick = { refresh() }) { Text(if (ar) "تحديث" else "Refresh") }
            }
        } else {
            Text(if (ar) "جروب داخلي خاص بالوكلاء فقط؛ يناقشون ويخططون ثم يرسلون لك الخلاصة هنا." else "Private agent-only room. Agents discuss, plan, then publish a summary here.")
            Button(enabled = !busy, onClick = { runAction("hq_plan") }, modifier = Modifier.fillMaxWidth()) {
                Text(if (ar) "شغّل نقاش الوكلاء وخطة العمل" else "Run agent discussion & plan")
            }
        }
        HorizontalDivider()
        LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            items(messages) { item ->
                val role = item.optString("role")
                val content = item.optString("content")
                Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(
                    containerColor = if (role == "You") MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant
                )) {
                    Column(Modifier.padding(12.dp)) {
                        Text(role, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                        Text(content, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (status.isNotBlank()) Text(status, style = MaterialTheme.typography.bodySmall)
        if (room == "team") {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(input, { input = it }, Modifier.weight(1f), enabled = !busy,
                    placeholder = { Text(if (ar) "اكتب للجروب..." else "Message the group...") }, maxLines = 3)
                Spacer(Modifier.width(8.dp))
                IconButton(enabled = !busy && input.isNotBlank(), onClick = { runAction("message", input.trim()) }) {
                    Text("➤")
                }
            }
        }
    }
}
