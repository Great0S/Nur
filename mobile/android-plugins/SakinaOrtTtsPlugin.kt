package studio.nurway.sakina

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtProvider
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import android.app.ActivityManager
import android.content.Context
import android.os.StatFs
import android.util.Base64
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.nio.IntBuffer
import java.nio.LongBuffer
import java.nio.ShortBuffer
import java.security.MessageDigest
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * Native Android ONNX Runtime TTS plugin for Sakina.
 * Runs F5-TTS ONNX graphs outside WebView WASM with multi-threaded CPU, XNNPACK,
 * and optional NNAPI execution providers. Model weights live in app-private
 * filesDir/sakina-tts-models/<modelId>/ (never bundled inside the APK).
 *
 * Requires Gradle dependency in mobile/android/app/build.gradle:
 *   implementation "com.microsoft.onnxruntime:onnxruntime-android:1.21.0"
 */
@CapacitorPlugin(name = "SakinaOrtTts")
class SakinaOrtTtsPlugin : Plugin() {
    private val worker = Executors.newSingleThreadExecutor()
    private val cancelledRequests = Collections.newSetFromMap(ConcurrentHashMap<String, Boolean>())
    private var cancelledDownloadModel: String? = null

    private data class CachedModel(
        val cacheKey: String,
        val modelId: String,
        val env: OrtEnvironment,
        val preprocess: OrtSession,
        val transformer: OrtSession,
        val decode: OrtSession,
        val activeBackend: String,
        val activeThreads: Int,
        val requestedThreads: Int,
        val cpuArenaEnabled: Boolean,
        val sampleRate: Int,
        val targetRms: Float,
        val nfe: Int,
        val phonemeMap: Map<Char, Int>
    )

    @Volatile
    private var cachedModel: CachedModel? = null

    private fun modelsRootDir(): File {
        val dir = File(context.filesDir, "sakina-tts-models")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    private fun modelDir(modelId: String): File {
        val safe = modelId.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        return File(modelsRootDir(), safe)
    }

    private fun deviceMemoryGb(): Double {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return 0.0
        val info = ActivityManager.MemoryInfo()
        am.getMemoryInfo(info)
        return info.totalMem.toDouble() / (1024.0 * 1024.0 * 1024.0)
    }

    private fun freeStorageBytes(): Long {
        val stat = StatFs(context.filesDir.absolutePath)
        return stat.availableBlocksLong * stat.blockSizeLong
    }

    private fun defaultCpuThreads(cores: Int): Int {
        return max(1, ceil(max(1, cores) * 0.4).toInt())
    }

    private fun resolveThreads(requested: Int?, cores: Int): Int {
        val safeCores = max(1, cores)
        val raw = requested ?: defaultCpuThreads(safeCores)
        return raw.coerceIn(1, safeCores)
    }

    @PluginMethod
    fun getCapabilities(call: PluginCall) {
        val cores = max(1, Runtime.getRuntime().availableProcessors())
        val memGb = deviceMemoryGb()
        val providers = JSArray()
        providers.put("cpu")
        try {
            val available = OrtEnvironment.getAvailableProviders()
            if (available.contains(OrtProvider.XNNPACK)) providers.put("xnnpack")
            if (available.contains(OrtProvider.NNAPI)) providers.put("nnapi")
        } catch (_: Exception) {
            /* ignore provider probe failure */
        }
        val res = JSObject()
            .put("nativeOrt", true)
            .put("hardwareConcurrency", cores)
            .put("defaultCpuThreads", defaultCpuThreads(cores))
            .put("deviceMemoryGb", String.format("%.1f", memGb).toDouble())
            .put("cpuArenaAutoEnabled", memGb >= 4.0)
            .put("freeBytes", freeStorageBytes())
            .put("providers", providers)
        call.resolve(res)
    }

    @PluginMethod
    fun getModelState(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val files = call.getArray("files") ?: JSArray()
        if (modelId.isBlank()) {
            call.resolve(JSObject().put("status", "not-downloaded").put("downloadedBytes", 0))
            return
        }
        val dir = modelDir(modelId)
        var downloaded = 0L
        var total = 0L
        var allComplete = files.length() > 0
        for (i in 0 until files.length()) {
            val item = files.getJSONObject(i)
            val name = item.optString("name", "")
            val expected = item.optLong("sizeBytes", 0L)
            total += expected
            val file = File(dir, name)
            val part = File(dir, "$name.part")
            if (file.exists() && (expected <= 0L || file.length() == expected)) {
                downloaded += file.length()
            } else {
                allComplete = false
                if (part.exists()) downloaded += part.length()
            }
        }
        val status = when {
            allComplete -> "ready"
            downloaded > 0L -> "paused"
            else -> "not-downloaded"
        }
        call.resolve(
            JSObject()
                .put("status", status)
                .put("downloadedBytes", downloaded)
                .put("totalBytes", total)
        )
    }

    @PluginMethod
    fun cancelDownload(call: PluginCall) {
        cancelledDownloadModel = call.getString("modelId")
        call.resolve()
    }

    @PluginMethod
    fun downloadModel(call: PluginCall) {
        val modelId = call.getString("modelId") ?: run {
            call.reject("Missing modelId")
            return
        }
        val files = call.getArray("files") ?: run {
            call.reject("Missing files list")
            return
        }
        cancelledDownloadModel = null

        worker.execute {
            try {
                val dir = modelDir(modelId)
                if (!dir.exists()) dir.mkdirs()
                var totalBytes = 0L
                for (i in 0 until files.length()) {
                    totalBytes += files.getJSONObject(i).optLong("sizeBytes", 0L)
                }
                var completedBytes = 0L
                for (i in 0 until files.length()) {
                    if (cancelledDownloadModel == modelId) {
                        call.reject("Download cancelled", "AbortError")
                        return@execute
                    }
                    val spec = files.getJSONObject(i)
                    val name = spec.getString("name")
                    val urlStr = spec.getString("url")
                    val fallbackUrl = spec.optString("fallbackUrl", "")
                    val expectedSize = spec.optLong("sizeBytes", 0L)
                    val expectedSha = spec.optString("sha256", "").lowercase()
                    val dest = File(dir, name)
                    if (dest.exists() && (expectedSize <= 0L || dest.length() == expectedSize)) {
                        completedBytes += dest.length()
                        continue
                    }
                    val part = File(dir, "$name.part")
                    try {
                        downloadFileResumable(modelId, name, urlStr, part, completedBytes, totalBytes)
                    } catch (primaryErr: Exception) {
                        if (fallbackUrl.isNotBlank() && cancelledDownloadModel != modelId) {
                            downloadFileResumable(modelId, name, fallbackUrl, part, completedBytes, totalBytes)
                        } else {
                            throw primaryErr
                        }
                    }
                    if (expectedSha.isNotBlank()) {
                        notifyListeners(
                            "progress",
                            JSObject()
                                .put("modelId", modelId)
                                .put("phase", "verifying")
                                .put("fileName", name)
                                .put("loadedBytes", completedBytes + part.length())
                                .put("totalBytes", totalBytes)
                        )
                        val actual = sha256Hex(part)
                        if (actual != expectedSha) {
                            part.delete()
                            throw IllegalStateException("SHA-256 mismatch for $name")
                        }
                    }
                    if (dest.exists()) dest.delete()
                    if (!part.renameTo(dest)) {
                        throw IllegalStateException("Could not finalize $name in app storage")
                    }
                    completedBytes += dest.length()
                }
                call.resolve(JSObject().put("status", "ready").put("totalBytes", completedBytes))
            } catch (err: Exception) {
                call.reject(err.message ?: "Native model download failed", err)
            }
        }
    }

    private fun downloadFileResumable(
        modelId: String,
        fileName: String,
        urlStr: String,
        partFile: File,
        priorBytes: Long,
        totalBytes: Long
    ) {
        var existing = if (partFile.exists()) partFile.length() else 0L
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            connectTimeout = 20_000
            readTimeout = 30_000
            instanceFollowRedirects = true
            if (existing > 0L) setRequestProperty("Range", "bytes=$existing-")
        }
        try {
            val code = conn.responseCode
            val append = code == HttpURLConnection.HTTP_PARTIAL && existing > 0L
            if (!append) existing = 0L
            if (code !in 200..299) {
                throw IllegalStateException("HTTP $code downloading $fileName")
            }
            val buf = ByteArray(128 * 1024)
            var loaded = existing
            var lastEmit = 0L
            RandomAccessFile(partFile, "rw").use { raf ->
                if (append) raf.seek(existing) else raf.setLength(0L)
                conn.inputStream.use { input ->
                    while (true) {
                        if (cancelledDownloadModel == modelId) {
                            throw IllegalStateException("Download cancelled")
                        }
                        val n = input.read(buf)
                        if (n < 0) break
                        raf.write(buf, 0, n)
                        loaded += n
                        val now = System.currentTimeMillis()
                        if (now - lastEmit >= 120L) {
                            lastEmit = now
                            notifyListeners(
                                "progress",
                                JSObject()
                                    .put("modelId", modelId)
                                    .put("phase", "downloading")
                                    .put("fileName", fileName)
                                    .put("loadedBytes", priorBytes + loaded)
                                    .put("totalBytes", totalBytes)
                            )
                        }
                    }
                }
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun sha256Hex(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buf = ByteArray(1024 * 1024)
        file.inputStream().use { input ->
            while (true) {
                val n = input.read(buf)
                if (n < 0) break
                digest.update(buf, 0, n)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    @PluginMethod
    fun deleteModel(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        worker.execute {
            if (cachedModel?.modelId == modelId) releaseCachedModel()
            if (modelId.isNotBlank()) modelDir(modelId).deleteRecursively()
            call.resolve(JSObject().put("deleted", true))
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        call.getString("requestId")?.let { cancelledRequests.add(it) }
        call.resolve()
    }

    @PluginMethod
    fun dispose(call: PluginCall) {
        worker.execute {
            releaseCachedModel()
            call.resolve()
        }
    }

    private fun releaseCachedModel() {
        cachedModel?.let { m ->
            try { m.preprocess.close() } catch (_: Exception) {}
            try { m.transformer.close() } catch (_: Exception) {}
            try { m.decode.close() } catch (_: Exception) {}
        }
        cachedModel = null
    }

    private fun findModelFile(dir: File, prefix: String): File {
        val candidates = dir.listFiles()?.filter {
            it.isFile && it.name.startsWith(prefix) && it.name.endsWith(".onnx")
        }.orEmpty()
        return candidates.firstOrNull { it.name.contains("int8") }
            ?: candidates.firstOrNull()
            ?: throw IllegalStateException("Missing ONNX file matching '$prefix*.onnx' in ${dir.name}")
    }

    private fun createSession(
        env: OrtEnvironment,
        file: File,
        threads: Int,
        useArena: Boolean,
        preferredBackend: String
    ): Pair<OrtSession, String> {
        val available = try { OrtEnvironment.getAvailableProviders() } catch (_: Exception) { emptySet() }
        val tryOrder = when (preferredBackend) {
            "webgpu", "nnapi" -> listOf("nnapi", "xnnpack", "cpu")
            "cpu", "wasm" -> listOf("cpu")
            else -> listOf("xnnpack", "cpu")
        }
        var lastErr: Exception? = null
        for (ep in tryOrder) {
            try {
                val opts = OrtSession.SessionOptions()
                opts.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                opts.setIntraOpNumThreads(threads)
                opts.setCPUArenaAllocator(useArena)
                opts.setMemoryPatternOptimization(useArena)
                when (ep) {
                    "nnapi" -> if (available.contains(OrtProvider.NNAPI)) opts.addNnapi() else continue
                    "xnnpack" -> if (available.contains(OrtProvider.XNNPACK)) {
                        opts.addXnnpack(mapOf("intra_op_num_threads" to threads.toString()))
                    } else continue
                }
                val session = env.createSession(file.absolutePath, opts)
                opts.close()
                return session to ep
            } catch (err: Exception) {
                lastErr = err
            }
        }
        throw IllegalStateException("${file.name}: ${lastErr?.message ?: "Failed to create ORT session"}")
    }

    private fun ensureLoaded(
        modelId: String,
        preferredBackend: String,
        requestedThreads: Int?,
        requestId: String
    ): CachedModel {
        val cores = max(1, Runtime.getRuntime().availableProcessors())
        val activeThreads = resolveThreads(requestedThreads, cores)
        val useArena = deviceMemoryGb() >= 4.0
        val cacheKey = "$modelId|$preferredBackend|t=$activeThreads|a=${if (useArena) 1 else 0}"
        cachedModel?.let { if (it.cacheKey == cacheKey) return it }

        releaseCachedModel()
        val dir = modelDir(modelId)
        val configFile = File(dir, "config.json")
        if (!configFile.exists()) throw IllegalStateException("Missing config.json for $modelId")
        val cfg = JSONObject(configFile.readText(Charsets.UTF_8))
        val sampleRate = cfg.optJSONObject("audio")?.optInt("sample_rate", 24000) ?: 24000
        val targetRms = (cfg.optJSONObject("inference")?.optDouble("target_rms", 0.15) ?: 0.15).toFloat()
        val nfe = cfg.optJSONObject("inference")?.optInt("nfe", 32) ?: 32
        val phonemeMap = HashMap<Char, Int>()
        val rawMap = cfg.optJSONObject("phoneme_id_map")
        if (rawMap != null) {
            val keys = rawMap.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                if (k.isNotEmpty()) {
                    val arr = rawMap.optJSONArray(k)
                    val id = if (arr != null && arr.length() > 0) arr.optInt(0) else rawMap.optInt(k)
                    phonemeMap[k[0]] = id
                }
            }
        }

        val env = OrtEnvironment.getEnvironment()
        val preFile = findModelFile(dir, "F5_Preprocess")
        val trFile = findModelFile(dir, "model")
        val decFile = findModelFile(dir, "F5_Decode")

        emitProgress(requestId, "loading-model", 1, 4, preFile.name)
        val (preSession, _) = createSession(env, preFile, activeThreads, useArena, "cpu")
        emitProgress(requestId, "loading-model", 2, 4, trFile.name)
        val (trSession, activeEp) = createSession(env, trFile, activeThreads, useArena, preferredBackend)
        emitProgress(requestId, "loading-model", 3, 4, decFile.name)
        val (decSession, _) = createSession(env, decFile, activeThreads, useArena, "cpu")

        val loaded = CachedModel(
            cacheKey = cacheKey,
            modelId = modelId,
            env = env,
            preprocess = preSession,
            transformer = trSession,
            decode = decSession,
            activeBackend = activeEp,
            activeThreads = activeThreads,
            requestedThreads = requestedThreads ?: activeThreads,
            cpuArenaEnabled = useArena,
            sampleRate = sampleRate,
            targetRms = targetRms,
            nfe = nfe,
            phonemeMap = phonemeMap
        )
        cachedModel = loaded
        return loaded
    }

    private fun emitProgress(
        requestId: String,
        phase: String,
        step: Int,
        totalSteps: Int,
        fileName: String = "",
        chunkIndex: Int = 1,
        totalChunks: Int = 1
    ) {
        notifyListeners(
            "progress",
            JSObject()
                .put("requestId", requestId)
                .put("phase", phase)
                .put("step", step)
                .put("totalSteps", totalSteps)
                .put("fileName", fileName)
                .put("chunkIndex", chunkIndex)
                .put("totalChunks", totalChunks)
        )
    }

    @PluginMethod
    fun synthesize(call: PluginCall) {
        val requestId = call.getString("requestId") ?: "nat-${System.currentTimeMillis()}"
        val modelId = call.getString("modelId") ?: run {
            call.reject("Missing modelId")
            return
        }
        val text = call.getString("text") ?: ""
        val speed = (call.getFloat("speed") ?: 1.0f).coerceIn(0.5f, 2.0f)
        val requestedNfe = call.getInt("nfeSteps")
        val preferredBackend = call.getString("preferredBackend") ?: "auto"
        val requestedThreads = if (call.hasOption("requestedThreads") && !call.data.isNull("requestedThreads")) {
            call.getInt("requestedThreads")
        } else null
        val refTranscript = call.getString("refTranscript") ?: ""
        val refFileName = call.getString("refFileName") ?: "silma-ref-voice-commercial.wav"

        cancelledRequests.remove(requestId)

        worker.execute {
            try {
                val loadStart = System.nanoTime()
                val model = ensureLoaded(modelId, preferredBackend, requestedThreads, requestId)
                val loadMs = ((System.nanoTime() - loadStart) / 1_000_000L).toInt()
                if (cancelledRequests.contains(requestId)) {
                    call.reject("Synthesis cancelled", "AbortError")
                    return@execute
                }

                val refFile = File(modelDir(modelId), refFileName)
                if (!refFile.exists()) throw IllegalStateException("Missing reference audio $refFileName")
                val refSamples = normalizeRms(parseWavMono(refFile.readBytes(), model.sampleRate), model.targetRms)
                val effectiveNfe = when (requestedNfe) {
                    8, 16, 32 -> requestedNfe
                    else -> model.nfe
                }

                val synthStart = System.nanoTime()
                val pcm = runF5SingleChunk(model, refSamples, refTranscript, text, speed, effectiveNfe, requestId)
                val wavBytes = encodeWavPcm16(pcm, model.sampleRate)
                val synthMs = max(1L, (System.nanoTime() - synthStart) / 1_000_000L).toInt()
                val audioDurationMs = max(1L, (pcm.size.toLong() * 1000L) / model.sampleRate).toInt()

                call.resolve(
                    JSObject()
                        .put("wavBase64", Base64.encodeToString(wavBytes, Base64.NO_WRAP))
                        .put("sampleRate", model.sampleRate)
                        .put("synthTimeMs", synthMs)
                        .put("modelLoadTimeMs", loadMs)
                        .put("audioDurationMs", audioDurationMs)
                        .put("backend", model.activeBackend)
                        .put("activeThreads", model.activeThreads)
                        .put("requestedThreads", model.requestedThreads)
                        .put("cpuArenaEnabled", model.cpuArenaEnabled)
                        .put("nfeSteps", effectiveNfe)
                        .put("chunks", 1)
                )
            } catch (err: Exception) {
                call.reject(err.message ?: "Native ONNX synthesis failed", err)
            } finally {
                cancelledRequests.remove(requestId)
            }
        }
    }

    private fun tokenize(map: Map<Char, Int>, text: String): List<Int> {
        val out = ArrayList<Int>(text.length)
        for (ch in text) {
            val id = map[ch] ?: if (ch.isWhitespace()) map[' '] else null
            if (id != null) out.add(id)
        }
        return out
    }

    private fun runF5SingleChunk(
        model: CachedModel,
        refSamples: FloatArray,
        refTranscript: String,
        genText: String,
        speed: Float,
        effectiveNfe: Int,
        requestId: String
    ): FloatArray {
        val trimmedRef = refTranscript.trimEnd()
        val refTokens = tokenize(model.phonemeMap, trimmedRef)
        val suffix = when {
            trimmedRef.endsWith("。") -> " "
            trimmedRef.endsWith(".") -> "  "
            else -> ".  "
        }
        val suffixTokens = tokenize(model.phonemeMap, suffix)
        var cleanGen = genText.trim()
        if (cleanGen.isNotEmpty() && !Regex("[.!?؟؛\\s]$").containsMatchIn(cleanGen)) {
            cleanGen = "$cleanGen."
        }
        val genTokens = tokenize(model.phonemeMap, cleanGen)
        if (genTokens.isEmpty()) return FloatArray(0)

        val refIdsSize = max(1, refTokens.size + suffixTokens.size)
        val allIds = IntArray(refTokens.size + suffixTokens.size + genTokens.size)
        var cursor = 0
        refTokens.forEach { allIds[cursor++] = it }
        suffixTokens.forEach { allIds[cursor++] = it }
        genTokens.forEach { allIds[cursor++] = it }

        val refFrames = (refSamples.size / 256) + 1
        val genFrames = floor((refFrames.toDouble() / refIdsSize) * genTokens.size / speed).toInt()
        val maxDuration = max(refFrames + 8, refFrames + genFrames).toLong()

        val env = model.env
        val preInputNames = model.preprocess.inputNames.toList()
        val audioInputName = preInputNames.getOrElse(0) { "audio" }
        val textInputName = preInputNames.getOrElse(1) { "text_ids" }
        val durInputName = preInputNames.getOrElse(2) { "max_duration" }

        val audioInfo = model.preprocess.inputInfo[audioInputName]?.info as? TensorInfo
        val useFloatAudio = audioInfo?.type?.name?.contains("FLOAT") == true
        val audioTensor = if (useFloatAudio) {
            OnnxTensor.createTensor(env, FloatBuffer.wrap(refSamples), longArrayOf(1, 1, refSamples.size.toLong()))
        } else {
            val pcm16 = ShortArray(refSamples.size) { i ->
                (refSamples[i] * 32767f).roundToInt().coerceIn(-32768, 32767).toShort()
            }
            OnnxTensor.createTensor(env, ShortBuffer.wrap(pcm16), longArrayOf(1, 1, pcm16.size.toLong()))
        }
        val textTensor = OnnxTensor.createTensor(env, IntBuffer.wrap(allIds), longArrayOf(1, allIds.size.toLong()))
        val durTensor = OnnxTensor.createTensor(env, LongBuffer.wrap(longArrayOf(maxDuration)), longArrayOf(1))

        val preRes = try {
            model.preprocess.run(mapOf(audioInputName to audioTensor, textInputName to textTensor, durInputName to durTensor))
        } finally {
            audioTensor.close()
            textTensor.close()
            durTensor.close()
        }

        val trIn = model.transformer.inputNames.toList()
        val trOut = model.transformer.outputNames.toList()
        val decIn = model.decode.inputNames.toList()
        val baseSteps = max(1, model.nfe - 1)
        val steps = max(1, min(baseSteps, effectiveNfe - 1))

        var noiseTensor: OnnxTensor = preRes.get(0) as OnnxTensor
        val ropeCosQ = preRes.get(1) as OnnxTensor
        val ropeSinQ = preRes.get(2) as OnnxTensor
        val ropeCosK = preRes.get(3) as OnnxTensor
        val ropeSinK = preRes.get(4) as OnnxTensor
        val catMelText = preRes.get(5) as OnnxTensor
        val catMelTextDrop = preRes.get(6) as OnnxTensor
        val refSignalLen = preRes.get(7) as OnnxTensor

        var stepTensor = OnnxTensor.createTensor(env, IntBuffer.wrap(intArrayOf(0)), longArrayOf(1))
        var ownsNoise = false
        var currentStepResult: OrtSession.Result? = null

        try {
            for (step in 0 until steps) {
                if (cancelledRequests.contains(requestId)) {
                    throw IllegalStateException("Synthesis cancelled")
                }
                val feed = mapOf(
                    trIn[0] to noiseTensor,
                    trIn[1] to ropeCosQ,
                    trIn[2] to ropeSinQ,
                    trIn[3] to ropeCosK,
                    trIn[4] to ropeSinK,
                    trIn[5] to catMelText,
                    trIn[6] to catMelTextDrop,
                    trIn[7] to stepTensor
                )
                val nextResult = model.transformer.run(feed)
                val prevResult = currentStepResult
                val prevStep = stepTensor
                val nextNoise = nextResult.get(trOut[0]).get() as OnnxTensor
                val nextGraphStep = nextResult.get(trOut[1]).get() as OnnxTensor

                noiseTensor = nextNoise
                ownsNoise = true
                if (steps < baseSteps && step + 1 < steps) {
                    val mappedIdx = ((step + 1).toDouble() * (baseSteps - 1) / max(steps - 1, 1)).roundToInt()
                    stepTensor = OnnxTensor.createTensor(env, IntBuffer.wrap(intArrayOf(mappedIdx)), longArrayOf(1))
                } else {
                    stepTensor = nextGraphStep
                }
                prevStep.close()
                prevResult?.close()
                currentStepResult = nextResult
                emitProgress(requestId, "ode", step + 1, steps)
            }

            val decFeed = HashMap<String, OnnxTensor>()
            for (name in decIn) {
                decFeed[name] = if (name.contains("ref_signal_len")) refSignalLen else noiseTensor
            }
            model.decode.run(decFeed).use { decRes ->
                val raw = decRes.get(0).value
                return when (raw) {
                    is Array<*> -> {
                        val inner = (raw[0] as? Array<*>)?.get(0)
                        when (inner) {
                            is ShortArray -> FloatArray(inner.size) { i -> inner[i] / 32768f }
                            is FloatArray -> inner.copyOf()
                            else -> FloatArray(0)
                        }
                    }
                    else -> FloatArray(0)
                }
            }
        } finally {
            try { stepTensor.close() } catch (_: Exception) {}
            currentStepResult?.close()
            preRes.close()
            if (ownsNoise) {
                /* closed via currentStepResult */
            }
        }
    }

    private fun parseWavMono(bytes: ByteArray, targetSampleRate: Int): FloatArray {
        val bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        var offset = 12
        var format = 1
        var channels = 1
        var sampleRate = targetSampleRate
        var bits = 16
        var dataOffset = -1
        var dataSize = 0
        while (offset + 8 <= bytes.size) {
            val id = String(bytes, offset, 4, Charsets.US_ASCII)
            val size = bb.getInt(offset + 4)
            val start = offset + 8
            if (id == "fmt " && size >= 16) {
                format = bb.getShort(start).toInt() and 0xFFFF
                channels = bb.getShort(start + 2).toInt() and 0xFFFF
                sampleRate = bb.getInt(start + 4)
                bits = bb.getShort(start + 14).toInt() and 0xFFFF
            } else if (id == "data") {
                dataOffset = start
                dataSize = min(size, bytes.size - start)
                break
            }
            offset = start + size + (size and 1)
        }
        if (dataOffset < 0 || dataSize <= 0) throw IllegalStateException("Invalid reference WAV file")
        val bps = bits / 8
        val frameSize = bps * channels
        val frames = dataSize / frameSize
        val mono = FloatArray(frames)
        for (i in 0 until frames) {
            var sum = 0f
            for (ch in 0 until channels) {
                val p = dataOffset + i * frameSize + ch * bps
                sum += when {
                    format == 3 && bits == 32 -> bb.getFloat(p)
                    bits == 16 -> bb.getShort(p) / 32768f
                    bits == 32 -> bb.getInt(p) / 2147483648f
                    else -> throw IllegalStateException("Unsupported WAV bit depth: $bits")
                }
            }
            mono[i] = sum / channels
        }
        if (sampleRate == targetSampleRate) return mono
        val outLen = max(1, (frames.toDouble() * targetSampleRate / sampleRate).roundToInt())
        val resampled = FloatArray(outLen)
        val ratio = (frames - 1).toDouble() / max(outLen - 1, 1)
        for (i in 0 until outLen) {
            val idx = i * ratio
            val lo = floor(idx).toInt()
            val hi = min(frames - 1, lo + 1)
            val frac = (idx - lo).toFloat()
            resampled[i] = mono[lo] * (1f - frac) + mono[hi] * frac
        }
        return resampled
    }

    private fun normalizeRms(samples: FloatArray, targetRms: Float): FloatArray {
        if (samples.isEmpty()) return samples
        var sumSq = 0.0
        for (s in samples) sumSq += s * s
        val rms = sqrt(sumSq / samples.size).toFloat()
        if (rms <= 1e-6f || rms >= targetRms) return samples
        val gain = targetRms / rms
        return FloatArray(samples.size) { i -> (samples[i] * gain).coerceIn(-1f, 1f) }
    }

    private fun encodeWavPcm16(samples: FloatArray, sampleRate: Int): ByteArray {
        var peak = 0f
        for (s in samples) peak = max(peak, abs(s))
        val scale = if (peak > 0.99f) 0.99f / peak else 1f
        val dataBytes = samples.size * 2
        val out = ByteArrayOutputStream(44 + dataBytes)
        val hdr = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
        hdr.put("RIFF".toByteArray(Charsets.US_ASCII))
        hdr.putInt(36 + dataBytes)
        hdr.put("WAVE".toByteArray(Charsets.US_ASCII))
        hdr.put("fmt ".toByteArray(Charsets.US_ASCII))
        hdr.putInt(16)
        hdr.putShort(1)
        hdr.putShort(1)
        hdr.putInt(sampleRate)
        hdr.putInt(sampleRate * 2)
        hdr.putShort(2)
        hdr.putShort(16)
        hdr.put("data".toByteArray(Charsets.US_ASCII))
        hdr.putInt(dataBytes)
        out.write(hdr.array())
        val pcm = ByteBuffer.allocate(dataBytes).order(ByteOrder.LITTLE_ENDIAN)
        for (s in samples) {
            val v = (s * scale).coerceIn(-1f, 1f)
            pcm.putShort((if (v < 0f) v * 32768f else v * 32767f).roundToInt().toShort())
        }
        out.write(pcm.array())
        return out.toByteArray()
    }

    override fun handleOnDestroy() {
        releaseCachedModel()
        worker.shutdownNow()
        super.handleOnDestroy()
    }
}
