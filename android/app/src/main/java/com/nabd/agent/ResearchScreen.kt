package com.nabd.agent

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.nabd.agent.network.NabdApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

@Composable
fun ResearchScreen(api: NabdApi, language: String) {
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var mode by remember { mutableStateOf("web") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var rows by remember { mutableStateOf(listOf<JSONObject>()) }
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(if (language == "ar") "بحث الويب والصور" else "Web & Image Research", style = MaterialTheme.typography.headlineSmall)
        OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), label = { Text(if (language == "ar") "اكتب ما تريد البحث عنه" else "What should Nabd research?") }, singleLine = true)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = mode == "web", onClick = { mode = "web" }, label = { Text(if (language == "ar") "بحث ويب" else "Web") })
            FilterChip(selected = mode == "images", onClick = { mode = "images" }, label = { Text(if (language == "ar") "صور" else "Images") })
            Spacer(Modifier.weight(1f))
            Button(enabled = query.isNotBlank() && !loading, onClick = {
                loading = true; error = ""; rows = emptyList()
                scope.launch {
                    try {
                        val raw = withContext(Dispatchers.IO) {
                            api.post("/api/research", JSONObject().put("query", query.trim()).put("mode", mode))
                        }
                        val json = JSONObject(raw)
                        val array = json.optJSONArray(if (mode == "images") "images" else "results")
                        rows = if (array == null) emptyList() else (0 until array.length()).map { array.getJSONObject(it) }
                    } catch (e: Exception) { error = e.message ?: "Research failed" }
                    finally { loading = false }
                }
            }) { Text(if (language == "ar") "ابحث" else "Search") }
        }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 8.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(rows) { row ->
                if (mode == "images") {
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(10.dp)) {
                            AsyncImage(model = row.optString("thumbnailUrl"), contentDescription = row.optString("title"), modifier = Modifier.fillMaxWidth().heightIn(max = 220.dp))
                            Text(row.optString("title"), style = MaterialTheme.typography.titleSmall)
                            Text(row.optString("sourceUrl"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
                        }
                    }
                } else {
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp)) {
                            Text(row.optString("title"), style = MaterialTheme.typography.titleMedium)
                            Text(row.optString("snippet"), style = MaterialTheme.typography.bodyMedium)
                            Text(row.optString("url"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
                        }
                    }
                }
            }
        }
    }
}
