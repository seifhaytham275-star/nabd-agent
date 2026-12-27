package com.nabd.agent.voice

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.*
import android.speech.tts.TextToSpeech
import java.util.Locale

class VoiceController(private val context:Context, private val onText:(String)->Unit, private val onState:(String)->Unit):TextToSpeech.OnInitListener {
    private var recognizer:SpeechRecognizer?=null
    private var tts:TextToSpeech?=TextToSpeech(context,this)
    private var locale=Locale("ar")
    fun setLanguage(tag:String){locale=if(tag=="ar")Locale("ar") else Locale.US; tts?.language=locale}
    override fun onInit(status:Int){if(status==TextToSpeech.SUCCESS){tts?.language=locale;onState("جاهز للصوت / Voice ready")}else onState("TTS unavailable")}
    fun start(){
        if(!SpeechRecognizer.isRecognitionAvailable(context)){onState("Speech recognition unavailable");return}
        stopRecognition()
        recognizer=SpeechRecognizer.createSpeechRecognizer(context).also{r->
            r.setRecognitionListener(object:RecognitionListener{
                override fun onReadyForSpeech(params:Bundle?){onState("Listening…")}
                override fun onBeginningOfSpeech(){}
                override fun onRmsChanged(rmsdB:Float){}
                override fun onBufferReceived(buffer:ByteArray?){}
                override fun onEndOfSpeech(){onState("Processing…")}
                override fun onError(error:Int){onState(if(error==SpeechRecognizer.ERROR_NO_MATCH)"No speech detected" else "Voice paused ($error)")}
                override fun onResults(results:Bundle?){results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.let(onText);onState("Ready")}
                override fun onPartialResults(partialResults:Bundle?){}
                override fun onEvent(eventType:Int,params:Bundle?){}
            })
            val intent=Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply{putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);putExtra(RecognizerIntent.EXTRA_LANGUAGE,locale.toLanguageTag());putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true)}
            r.startListening(intent)
        }
    }
    fun stopRecognition(){recognizer?.cancel();recognizer?.destroy();recognizer=null}
    fun speak(text:String){tts?.speak(text,TextToSpeech.QUEUE_FLUSH,null,"nabd-response")}
    fun close(){stopRecognition();tts?.stop();tts?.shutdown();tts=null}
}
