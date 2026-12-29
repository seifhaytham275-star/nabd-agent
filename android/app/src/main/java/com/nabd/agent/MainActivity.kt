package com.nabd.agent

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Build
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.nabd.agent.data.*
import com.nabd.agent.network.NabdApi
import com.nabd.agent.security.SecureSession
import com.nabd.agent.sync.SyncWorker
import com.nabd.agent.sync.WeeklyMeetingReminderWorker
import com.nabd.agent.voice.VoiceController
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

class MainActivity : ComponentActivity() {
    private var oauthStatus by mutableStateOf("")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleOAuthIntent(intent)
        val session = SecureSession(this)
        val dao = LocalDatabase.get(this).dao()
        SyncWorker.schedule(this)
        WeeklyMeetingReminderWorker.schedule(this)
        setContent { NabdApp(session, dao, oauthStatus) }
    }
    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleOAuthIntent(intent)
    }
    private fun handleOAuthIntent(intent: android.content.Intent?) {
        val status = intent?.data?.takeIf { it.scheme == "nabd" && it.host == "oauth" }?.getQueryParameter("status")
        if (status != null) oauthStatus = when (status) {
            "connected" -> "Google account connected"
            "denied" -> "Google permission denied"
            else -> "Google connection: $status"
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NabdApp(session: SecureSession, dao: NabdDao, oauthStatus: String) {
    val context = LocalContext.current
    val localPrefs = remember { context.getSharedPreferences("aura_local", 0) }
    var language by remember { mutableStateOf(localPrefs.getString("language", "ar") ?: "ar") }
    var tab by remember { mutableStateOf("chat") }
    var signedIn by remember { mutableStateOf(!session.token.isNullOrBlank()) }
    var input by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("جاري تشغيل التطبيق...") }
    var busy by remember { mutableStateOf(false) }
    val messages by dao.messages().collectAsState(initial = emptyList())
    val memories by dao.memories().collectAsState(initial = emptyList())
    val tasks by dao.tasks().collectAsState(initial = emptyList())
    val api = remember { NabdApi { session.token } }
    val scope = rememberCoroutineScope()
    val voice = remember { VoiceController(context, { heard -> input = heard; tab = "voice" }, { status = it }) }
    DisposableEffect(Unit) { onDispose { voice.close() } }

    LaunchedEffect(Unit) {
        if (!signedIn) {
            busy = true
            try {
                val token = withContext(Dispatchers.IO) { api.login() }
                session.token = token
                signedIn = true
                status = "Connected"
            } catch (e: Exception) {
                status = e.message ?: "Connection failed"
            } finally {
                busy = false
            }
        }
    }
    val mic = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) { voice.setLanguage(language); voice.start() }
        else status = "Microphone permission denied"
    }
    val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(tab) {
        if (tab == "meeting" && Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    MaterialTheme(colorScheme = darkColorScheme(
        primary = androidx.compose.ui.graphics.Color(0xFF59D9E8),
        background = androidx.compose.ui.graphics.Color(0xFF080D16),
        surface = androidx.compose.ui.graphics.Color(0xFF111B2A)
    )) {
        CompositionLocalProvider(
            androidx.compose.ui.platform.LocalLayoutDirection provides
                if (language == "ar") androidx.compose.ui.unit.LayoutDirection.Rtl else androidx.compose.ui.unit.LayoutDirection.Ltr
        ) {
            Scaffold(
                topBar = {
                    TopAppBar(
                        title = { Text("AURA TEAM") },
                        actions = {
                            TextButton(onClick = { language = if (language == "ar") "en" else "ar"; localPrefs.edit().putString("language", language).apply() }) {
                                Text(if (language == "ar") "EN" else "عربي")
                            }
                        }
                    )
                },
                bottomBar = {
                    if (signedIn) {
                        NavigationBar {
                            val tabs = listOf("chat", "meeting", "study", "research", "voice", "memory", "tasks", "services", "approvals")
                            tabs.forEach { key ->
                                NavigationBarItem(
                                    selected = tab == key,
                                    onClick = { tab = key },
                                    icon = {
                                        Icon(
                                            imageVector = when (key) {
                                                "chat" -> Icons.Default.Chat
                                                "meeting" -> Icons.Default.Groups
                                                "study" -> Icons.Default.School
                                                "research" -> Icons.Default.Search
                                                "voice" -> Icons.Default.Mic
                                                "memory" -> Icons.Default.Psychology
                                                "tasks" -> Icons.Default.CheckCircle
                                                "approvals" -> Icons.Default.VerifiedUser
                                                else -> Icons.Default.Cloud
                                            },
                                            contentDescription = key
                                        )
                                    },
                                    label = {
                                        Text(when (key) {
                                            "chat" -> if (language == "ar") "المحادثة" else "Chat"
                                            "meeting" -> "MEETING"
                                            "study" -> "VISION"
                                            "research" -> if (language == "ar") "بحث" else "Research"
                                            "voice" -> if (language == "ar") "صوت" else "Voice"
                                            "memory" -> if (language == "ar") "الذاكرة" else "Memory"
                                            "tasks" -> if (language == "ar") "المهام" else "Tasks"
                                            "approvals" -> if (language == "ar") "الموافقات" else "Approvals"
                                            else -> if (language == "ar") "الخدمات" else "Services"
                                        })
                                    }
                                )
                            }
                        }
                    }
                }
            ) { innerPadding ->
                if (!signedIn) {
                    Column(
                        Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        CircularProgressIndicator()
                        Text(if (language == "ar") "جاري تشغيل AURA TEAM..." else "Starting AURA TEAM...")
                        Text(status)
                    }
                } else {
                    when (tab) {
                        "meeting" -> MeetingScreen(api, language)
                        "study" -> StudyScreen(api, language)
                        "research" -> ResearchScreen(api, language)
                        "services" -> ComposioIntegrationsScreen(api, language)
                        "chat" -> {
                            Column(Modifier.fillMaxSize().padding(innerPadding).padding(12.dp)) {
                                Text(if (language == "ar") "محادثاتك" else "Conversation", style = MaterialTheme.typography.titleLarge)
                                LazyColumn(Modifier.weight(1f)) {
                                    items(messages) { message ->
                                        Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                            Text((if (message.role == "user") "You: " else "AURA: ") + message.content, Modifier.padding(12.dp))
                                        }
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    OutlinedTextField(
                                        input, { input = it }, Modifier.weight(1f),
                                        placeholder = { Text(if (language == "ar") "اكتب رسالة..." else "Message...") }
                                    )
                                    IconButton(enabled = !busy, onClick = {
                                        val message = input.trim()
                                        if (message.isNotEmpty()) {
                                            input = ""
                                            busy = true
                                            scope.launch {
                                                dao.putMessage(MessageEntity(UUID.randomUUID().toString(), "user", message, System.currentTimeMillis()))
                                                try {
                                                    val reply = withContext(Dispatchers.IO) { api.chat(message, language) }
                                                    dao.putMessage(MessageEntity(UUID.randomUUID().toString(), "assistant", reply, System.currentTimeMillis()))
                                                    status = "Synced"
                                                } catch (e: Exception) {
                                                    status = e.message ?: "Chat request failed"
                                                } finally { busy = false }
                                            }
                                        }
                                    }) { Icon(Icons.Default.Send, contentDescription = "Send") }
                                }
                                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                            }
                        }
                        "voice" -> {
                            Column(
                                Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Icon(Icons.Default.GraphicEq, contentDescription = null, modifier = Modifier.size(72.dp))
                                Text(if (language == "ar") "المحادثة الصوتية" else "Voice Conversation", style = MaterialTheme.typography.headlineMedium)
                                Text(status)
                                Button(onClick = {
                                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) voice.start()
                                    else mic.launch(Manifest.permission.RECORD_AUDIO)
                                }) { Icon(Icons.Default.Mic, contentDescription = null); Text(if (language == "ar") "ابدأ الاستماع" else "Start listening") }
                                OutlinedButton(onClick = { voice.stopRecognition() }) { Text(if (language == "ar") "إيقاف" else "Stop") }
                                OutlinedTextField(input, { input = it }, label = { Text(if (language == "ar") "النص المسموع" else "Recognized text") })
                                Button(enabled = input.isNotBlank() && !busy, onClick = {
                                    val message = input
                                    input = ""
                                    busy = true
                                    scope.launch {
                                        try {
                                            val reply = withContext(Dispatchers.IO) { api.chat(message, language) }
                                            voice.speak(reply)
                                            dao.putMessage(MessageEntity(UUID.randomUUID().toString(), "assistant", reply, System.currentTimeMillis()))
                                        } catch (e: Exception) { status = e.message ?: "Voice request failed" }
                                        finally { busy = false }
                                    }
                                }) { Text(if (language == "ar") "إرسال للمساعد" else "Send to assistant") }
                            }
                        }
                        "memory" -> {
                            var memory by remember { mutableStateOf("") }
                            Column(Modifier.fillMaxSize().padding(innerPadding).padding(12.dp)) {
                                OutlinedTextField(memory, { memory = it }, Modifier.fillMaxWidth(), label = { Text(if (language == "ar") "ذاكرة جديدة" else "New memory") })
                                Button(onClick = {
                                    if (memory.isNotBlank()) {
                                        val value = memory
                                        memory = ""
                                        scope.launch {
                                            dao.putMemory(MemoryEntity(UUID.randomUUID().toString(), value, System.currentTimeMillis()))
                                            try { withContext(Dispatchers.IO) { api.post("/api/memory", org.json.JSONObject().put("content", value)) } }
                                            catch (_: Exception) { status = "Saved locally" }
                                        }
                                    }
                                }) { Text(if (language == "ar") "حفظ" else "Save") }
                                LazyColumn { items(memories) { Text("• " + it.content, Modifier.padding(8.dp)) } }
                            }
                        }
                        "tasks" -> {
                            var title by remember { mutableStateOf("") }
                            Column(Modifier.fillMaxSize().padding(innerPadding).padding(12.dp)) {
                                OutlinedTextField(title, { title = it }, Modifier.fillMaxWidth(), label = { Text(if (language == "ar") "مهمة جديدة" else "New task") })
                                Button(onClick = {
                                    if (title.isNotBlank()) {
                                        val value = title
                                        title = ""
                                        scope.launch {
                                            dao.putTask(TaskEntity(UUID.randomUUID().toString(), value, createdAt = System.currentTimeMillis()))
                                            try { withContext(Dispatchers.IO) { api.post("/api/tasks", org.json.JSONObject().put("title", value)) } }
                                            catch (_: Exception) { status = "Saved locally" }
                                        }
                                    }
                                }) { Text(if (language == "ar") "إضافة مهمة" else "Add task") }
                                LazyColumn { items(tasks) { Text((if (it.done) "✓ " else "○ ") + it.title, Modifier.padding(8.dp)) } }
                            }
                        }
                        "approvals" -> {
                            var approvals by remember { mutableStateOf(emptyList<org.json.JSONObject>()) }
                            LaunchedEffect(Unit) {
                                try {
                                    val raw = withContext(Dispatchers.IO) { api.get("/api/approvals") }
                                    val array = org.json.JSONObject(raw).getJSONArray("approvals")
                                    approvals = (0 until array.length()).map { array.getJSONObject(it) }
                                } catch (e: Exception) { status = e.message ?: "Could not load approvals" }
                            }
                            Column(Modifier.fillMaxSize().padding(innerPadding).padding(16.dp)) {
                                Text(if (language == "ar") "مراجعة الإجراءات الخارجية" else "Review external actions", style = MaterialTheme.typography.titleLarge)
                                LazyColumn {
                                    items(approvals) { item ->
                                        Card(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                                            Column(Modifier.padding(12.dp)) {
                                                Text(item.optString("title"), style = MaterialTheme.typography.titleMedium)
                                                Text(item.optString("description"))
                                                Row {
                                                    Button(onClick = {
                                                        scope.launch {
                                                            try {
                                                                withContext(Dispatchers.IO) { api.post("/api/approvals", org.json.JSONObject().put("id", item.optString("id")).put("decision", "approve")) }
                                                                approvals = approvals.filterNot { it.optString("id") == item.optString("id") }
                                                            } catch (e: Exception) { status = e.message ?: "Approval failed" }
                                                        }
                                                    }) { Text(if (language == "ar") "موافقة" else "Approve") }
                                                    Spacer(Modifier.width(8.dp))
                                                    OutlinedButton(onClick = {
                                                        scope.launch {
                                                            try {
                                                                withContext(Dispatchers.IO) { api.post("/api/approvals", org.json.JSONObject().put("id", item.optString("id")).put("decision", "reject")) }
                                                                approvals = approvals.filterNot { it.optString("id") == item.optString("id") }
                                                            } catch (e: Exception) { status = e.message ?: "Rejection failed" }
                                                        }
                                                    }) { Text(if (language == "ar") "رفض" else "Reject") }
                                                }
                                            }
                                        }
                                    }
                                }
                                Text(status)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun GoogleServicesScreen(api:NabdApi,language:String,oauthStatus:String){
    val context=LocalContext.current
    val scope= rememberCoroutineScope()
    var result by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)}
    var to by remember{mutableStateOf("")};var subject by remember{mutableStateOf("")};var body by remember{mutableStateOf("")}
    var eventTitle by remember{mutableStateOf("")};var eventStart by remember{mutableStateOf("")};var eventEnd by remember{mutableStateOf("")}
    var confirmSend by remember{mutableStateOf(false)}
    Column(Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState())){
        Text(if(language=="ar")"الخدمات المتصلة" else "Connected Services",style=MaterialTheme.typography.titleLarge)
        Button(enabled=!busy,onClick={busy=true;scope.launch{try{val raw=withContext(Dispatchers.IO){api.post("/api/integrations/google/native-start",org.json.JSONObject())};CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(context,Uri.parse(org.json.JSONObject(raw).getString("url")))}catch(e:Exception){result=e.message?: "Google OAuth failed"}finally{busy=false}}}){Text(if(language=="ar")"ربط Google" else "Connect Google")}
        Text(if(oauthStatus.isNotBlank())oauthStatus else "OAuth")
        Divider(Modifier.padding(vertical=10.dp))
        Text("Gmail",style=MaterialTheme.typography.titleMedium)
        Button(enabled=!busy,onClick={busy=true;scope.launch{try{result=withContext(Dispatchers.IO){api.get("/api/integrations/google/gmail")}}catch(e:Exception){result=e.message?: "Gmail unavailable"}finally{busy=false}}}){Text(if(language=="ar")"عرض الوارد" else "Read inbox")}
        OutlinedTextField(to,{to=it},Modifier.fillMaxWidth(),label={Text("To")})
        OutlinedTextField(subject,{subject=it},Modifier.fillMaxWidth(),label={Text("Subject")})
        OutlinedTextField(body,{body=it},Modifier.fillMaxWidth(),label={Text("Message")})
        Button(enabled=!busy&&to.contains("@")&&subject.isNotBlank()&&body.isNotBlank(),onClick={confirmSend=true}){Text(if(language=="ar")"إرسال بريد" else "Send email")}
        if(confirmSend) AlertDialog(onDismissRequest={confirmSend=false},title={Text(if(language=="ar")"تأكيد إرسال البريد" else "Confirm email")},text={Text("$to · $subject")},confirmButton={TextButton(onClick={confirmSend=false;busy=true;scope.launch{try{result=withContext(Dispatchers.IO){api.post("/api/integrations/google/gmail",org.json.JSONObject().put("to",to).put("subject",subject).put("body",body).put("confirm",true))}}catch(e:Exception){result=e.message?: "Send failed"}finally{busy=false}}}){Text(if(language=="ar")"إرسال" else "Send")}},dismissButton={TextButton(onClick={confirmSend=false}){Text(if(language=="ar")"إلغاء" else "Cancel")}})
        Divider(Modifier.padding(vertical=10.dp))
        Text("Google Calendar",style=MaterialTheme.typography.titleMedium)
        Button(enabled=!busy,onClick={busy=true;scope.launch{try{result=withContext(Dispatchers.IO){api.get("/api/integrations/google/calendar")}}catch(e:Exception){result=e.message?: "Calendar unavailable"}finally{busy=false}}}){Text(if(language=="ar")"عرض الأحداث القادمة" else "Upcoming events")}
        OutlinedTextField(eventTitle,{eventTitle=it},Modifier.fillMaxWidth(),label={Text(if(language=="ar")"عنوان الحدث" else "Event title")})
        OutlinedTextField(eventStart,{eventStart=it},Modifier.fillMaxWidth(),label={Text("Start (ISO-8601)")},placeholder={Text("2027-01-01T10:00:00+02:00")})
        OutlinedTextField(eventEnd,{eventEnd=it},Modifier.fillMaxWidth(),label={Text("End (ISO-8601)")},placeholder={Text("2027-01-01T11:00:00+02:00")})
        Button(enabled=!busy&&eventTitle.isNotBlank()&&eventStart.isNotBlank()&&eventEnd.isNotBlank(),onClick={busy=true;scope.launch{try{result=withContext(Dispatchers.IO){api.post("/api/integrations/google/calendar",org.json.JSONObject().put("title",eventTitle).put("start",eventStart).put("end",eventEnd))}}catch(e:Exception){result=e.message?: "Event creation failed"}finally{busy=false}}}){Text(if(language=="ar")"إنشاء حدث" else "Create event")}
        Divider(Modifier.padding(vertical=10.dp))
        Text("Google Drive",style=MaterialTheme.typography.titleMedium)
        Button(enabled=!busy,onClick={busy=true;scope.launch{try{result=withContext(Dispatchers.IO){api.get("/api/integrations/google/drive")}}catch(e:Exception){result=e.message?: "Drive unavailable"}finally{busy=false}}}){Text(if(language=="ar")"عرض الملفات" else "List files")}
        if(busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if(result.isNotBlank())Text(result,Modifier.fillMaxWidth().padding(vertical=12.dp),style=MaterialTheme.typography.bodySmall)
    }
}
