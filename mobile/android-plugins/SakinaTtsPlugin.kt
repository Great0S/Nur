package studio.nurway.sakina

import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * Native Android TextToSpeech fallback plugin for Sakina.
 * Android WebView does not expose window.speechSynthesis, so this plugin exposes
 * android.speech.tts.TextToSpeech behind Sakina's unified TTS interface.
 */
@CapacitorPlugin(name = "SakinaTts")
class SakinaTtsPlugin : Plugin() {
    private var tts: TextToSpeech? = null
    private var ready: Boolean = false
    private val pendingCalls = ConcurrentHashMap<String, PluginCall>()
    private val initWaiters = mutableListOf<(Boolean) -> Unit>()

    private fun ensureEngine(callback: (Boolean) -> Unit) {
        if (ready && tts != null) {
            callback(true)
            return
        }
        synchronized(initWaiters) {
            initWaiters.add(callback)
            if (tts != null) return
            tts = TextToSpeech(context) { status ->
                val ok = status == TextToSpeech.SUCCESS
                ready = ok
                if (ok) {
                    tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(utteranceId: String?) {}
                        override fun onDone(utteranceId: String?) {
                            if (utteranceId == null) return
                            pendingCalls.remove(utteranceId)?.resolve(JSObject().put("completed", true))
                        }

                        @Deprecated("Deprecated in Android API")
                        override fun onError(utteranceId: String?) {
                            if (utteranceId == null) return
                            pendingCalls.remove(utteranceId)?.reject("Android TTS synthesis failed.")
                        }

                        override fun onError(utteranceId: String?, errorCode: Int) {
                            if (utteranceId == null) return
                            pendingCalls.remove(utteranceId)
                                ?.reject("Android TTS error code: $errorCode")
                        }
                    })
                }
                val waiters: List<(Boolean) -> Unit>
                synchronized(initWaiters) {
                    waiters = initWaiters.toList()
                    initWaiters.clear()
                }
                waiters.forEach { it(ok) }
            }
        }
    }

    @PluginMethod
    fun listVoices(call: PluginCall) {
        ensureEngine { ok ->
            if (!ok) {
                call.reject("Android TextToSpeech engine failed to initialize.")
                return@ensureEngine
            }
            val arr = JSArray()
            val voices = tts?.voices ?: emptySet()
            for (v in voices) {
                val obj = JSObject()
                obj.put("name", v.name)
                obj.put("locale", v.locale.toLanguageTag())
                obj.put("quality", v.quality)
                obj.put("requiresNetwork", v.isNetworkConnectionRequired)
                arr.put(obj)
            }
            call.resolve(JSObject().put("voices", arr))
        }
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: ""
        if (text.isBlank()) {
            call.resolve(JSObject().put("completed", true))
            return
        }
        val langTag = call.getString("lang") ?: "ar-SA"
        val rate = call.getFloat("rate") ?: 1.0f
        val pitch = call.getFloat("pitch") ?: 1.0f
        val requestedVoice = call.getString("voice") ?: ""

        ensureEngine { ok ->
            val engine = tts
            if (!ok || engine == null) {
                call.reject("Android TextToSpeech is unavailable on this device.")
                return@ensureEngine
            }

            engine.stop()
            pendingCalls.values.forEach { prev ->
                prev.resolve(JSObject().put("completed", false))
            }
            pendingCalls.clear()

            val locale = Locale.forLanguageTag(langTag)
            engine.language = locale
            engine.setSpeechRate(rate.coerceIn(0.5f, 2.0f))
            engine.setPitch(pitch.coerceIn(0.5f, 1.8f))

            if (requestedVoice.isNotBlank()) {
                engine.voices?.firstOrNull { it.name == requestedVoice }?.let { chosen ->
                    engine.voice = chosen
                }
            } else {
                val targetPrefix = locale.language.lowercase()
                val maleHints = Regex(
                    "\\b(male|man|tariq|maged|naayf|omar|fahad|hamed|basil|ahmed|daniel|george|alex|david|mark|aaron|guy|andrew|ryan|brian)\\b",
                    RegexOption.IGNORE_CASE
                )
                val matching = engine.voices?.filter {
                    it.locale.language.lowercase() == targetPrefix
                }.orEmpty()
                val preferred = matching.firstOrNull { maleHints.containsMatchIn(it.name) }
                    ?: matching.firstOrNull()
                if (preferred != null) {
                    engine.voice = preferred
                }
            }

            val utteranceId = UUID.randomUUID().toString()
            pendingCalls[utteranceId] = call
            val params = Bundle()
            val res = engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
            if (res == TextToSpeech.ERROR) {
                pendingCalls.remove(utteranceId)
                call.reject("Android TextToSpeech.speak() returned ERROR.")
            }
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        tts?.stop()
        pendingCalls.values.forEach { it.resolve(JSObject().put("completed", false)) }
        pendingCalls.clear()
        call.resolve()
    }

    override fun handleOnDestroy() {
        pendingCalls.clear()
        tts?.stop()
        tts?.shutdown()
        tts = null
        ready = false
        super.handleOnDestroy()
    }
}
