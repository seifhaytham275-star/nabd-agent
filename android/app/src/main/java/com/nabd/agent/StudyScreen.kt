package com.nabd.agent

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.nabd.agent.network.NabdApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun StudyScreen(api: NabdApi, language: String) {
    val scope = rememberCoroutineScope()
    var subject by remember { mutableStateOf("") }
    var goal by remember { mutableStateOf("") }
    var source by remember { mutableStateOf("") }
    var question by remember { mutableStateOf("") }
    var answer by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Study Team", style = MaterialTheme.typography.headlineSmall)
        Text(if (language == "ar") "مساعد دراسة للشرح وتنظيم المراجعة. الصق ملاحظاتك ليعتمد عليها في الإجابة." else "A study assistant for explanations, revision plans and source-based notes.")
        OutlinedTextField(subject, { subject = it }, Modifier.fillMaxWidth(), label = { Text(if (language == "ar") "المادة والدرس" else "Subject and lesson") })
        OutlinedTextField(goal, { goal = it }, Modifier.fillMaxWidth(), label = { Text(if (language == "ar") "هدفي من الجلسة" else "Session goal") })
        OutlinedTextField(source, { source = it }, Modifier.fillMaxWidth().heightIn(min = 120.dp), label = { Text(if (language == "ar") "المصدر / ملاحظات الدرس" else "Source material / lesson notes") }, minLines = 4)
        OutlinedTextField(question, { question = it }, Modifier.fillMaxWidth().heightIn(min = 90.dp), label = { Text(if (language == "ar") "عايز تذاكر إيه؟" else "What do you want to study?") }, minLines = 3)
        Button(enabled = !loading && question.isNotBlank(), onClick = {
            loading = true
            error = ""
            answer = ""
            val prompt = """
You are the Study Team inside AURA TEAM. Act as two cooperating roles in one response:
1) Gemini Tutor: explain clearly and teach step by step.
2) Notebook-style Source Analyst: prioritize the student's pasted source material, preserve its terminology, distinguish supported facts from missing information, and never invent claims supposedly found in the source.
Coordinate the roles into one consistent answer. Do not claim NotebookLM itself was contacted or that two separate models ran.
Language: ${if (language == "ar") "Egyptian Arabic" else "English"}.
Subject: $subject
Session goal: $goal
Student-provided source material:
$source
Student request:
$question
Give a practical answer. Ground source-specific claims in the pasted material and label extra general explanation separately. End with a short recap and a small self-check.
""".trimIndent()
            scope.launch {
                try {
                    answer = withContext(Dispatchers.IO) { api.chat(prompt, language) }
                } catch (e: Exception) {
                    error = e.message ?: "Study request failed"
                } finally {
                    loading = false
                }
            }
        }) { Text(if (language == "ar") "ابدأ جلسة المذاكرة" else "Start study session") }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
        if (answer.isNotBlank()) Card(Modifier.fillMaxWidth()) { Text(answer, Modifier.padding(16.dp), style = MaterialTheme.typography.bodyLarge) }
    }
}

// Study Team screen uses the configured AI provider through the native API.
