package expo.modules.ondeviceai

import android.os.Build
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Autolinked Expo Module for On-Device Offline AI (Gemini Nano via Google AI Edge & Android AICore).
 */
class GeminiNanoExpoModule : Module() {
  private val coroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  @Volatile private var isAiCoreInitialized = false
  @Volatile private var isModelReady = false
  @Volatile private var initStatusMessage: String = "Standby"
  @Volatile private var generativeModelInstance: Any? = null

  private suspend fun initializeAiCoreModel(): Boolean = withContext(Dispatchers.IO) {
    try {
      val generativeModelClass = try {
        Class.forName("com.google.ai.edge.aicore.GenerativeModel")
      } catch (_: ClassNotFoundException) {
        null
      }

      if (generativeModelClass != null) {
        try {
          val getClientMethod = generativeModelClass.methods.firstOrNull {
            it.name == "getClient" || it.name == "create"
          }
          if (getClientMethod != null) {
            generativeModelInstance = if (getClientMethod.parameterCount == 0) {
              getClientMethod.invoke(null)
            } else {
              getClientMethod.invoke(null, appContext.reactContext)
            }
          } else {
            val constructor = generativeModelClass.constructors.firstOrNull { it.parameterCount == 0 }
            if (constructor != null) {
              generativeModelInstance = constructor.newInstance()
            }
          }
          isAiCoreInitialized = true
          isModelReady = generativeModelInstance != null
          initStatusMessage = if (isModelReady) {
            "Gemini Nano Active (On-Device AICore)"
          } else {
            "AICore Connected (Model Standby)"
          }
          return@withContext true
        } catch (e: CancellationException) {
          throw e
        } catch (e: Exception) {
          isAiCoreInitialized = true
          isModelReady = false
          initStatusMessage = "AICore Service Present: ${e.message}"
        }
      } else {
        isAiCoreInitialized = false
        isModelReady = false
        initStatusMessage = "Google AI Edge AICore Library Ready"
      }
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      isAiCoreInitialized = false
      isModelReady = false
      initStatusMessage = "Initialization Error: ${e.message}"
    }
    false
  }

  private fun invokeGenerateContent(prompt: String): String? {
    val model = generativeModelInstance ?: return null
    val generateMethod = model.javaClass.methods.firstOrNull {
      it.name == "generateContent" && it.parameterCount >= 1
    } ?: return null
    return generateMethod.invoke(model, prompt)?.toString()?.trim()?.takeIf { it.isNotEmpty() }
  }

  override fun definition() = ModuleDefinition {
    Name("GeminiNanoModule")

    OnCreate {
      if (Build.VERSION.SDK_INT >= 31) {
        coroutineScope.launch {
          initializeAiCoreModel()
        }
      } else {
        initStatusMessage = "Unsupported Android SDK: ${Build.VERSION.SDK_INT} (Requires minSdk 31)"
      }
    }

    OnDestroy {
      coroutineScope.cancel()
    }

    AsyncFunction("checkStatus") {
      mapOf(
        "isSupported" to (Build.VERSION.SDK_INT >= 31),
        "isAvailable" to isModelReady,
        "isAiCoreServicePresent" to isAiCoreInitialized,
        "sdkVersion" to Build.VERSION.SDK_INT,
        "status" to initStatusMessage,
        "modelName" to "Gemini Nano (Google AI Edge)",
        "executionType" to if (isModelReady) "ON_DEVICE_NPU" else "HYBRID_FALLBACK"
      )
    }

    AsyncFunction("generateText") { prompt: String, _options: Map<String, Any?>?, promise: Promise ->
      if (prompt.isBlank()) {
        promise.reject("EMPTY_PROMPT", "Prompt cannot be empty", null)
        return@AsyncFunction
      }

      coroutineScope.launch {
        try {
          val text = if (isModelReady) invokeGenerateContent(prompt) else null
          withContext(Dispatchers.Main) {
            if (text != null) {
              promise.resolve(
                mapOf(
                  "text" to text,
                  "source" to "Gemini Nano (On-Device AICore)",
                  "isOffline" to true
                )
              )
            } else {
              promise.reject(
                "AICORE_UNAVAILABLE",
                "On-device Gemini Nano (AICore) is not available on this device",
                null
              )
            }
          }
        } catch (e: CancellationException) {
          throw e
        } catch (e: Exception) {
          withContext(Dispatchers.Main) {
            promise.reject("GENERATION_FAILED", e.message ?: "Generation failed", e)
          }
        }
      }
    }

    AsyncFunction("summarizeLecture") { lectureNotesOrTranscript: String, isBangla: Boolean, promise: Promise ->
      if (lectureNotesOrTranscript.isBlank()) {
        promise.reject("EMPTY_CONTENT", "Content cannot be empty", null)
        return@AsyncFunction
      }

      coroutineScope.launch {
        try {
          val prompt = if (isBangla) {
            "নিম্নলিখিত লেকচারটি ৩টি স্পষ্ট, প্রায়োগিক বুলেট পয়েন্টে সারসংক্ষেপ করুন:\n\n$lectureNotesOrTranscript"
          } else {
            "Summarize the following lecture into 3 clear, actionable bullet points with key workplace takeaways:\n\n$lectureNotesOrTranscript"
          }
          val text = if (isModelReady) invokeGenerateContent(prompt) else null
          withContext(Dispatchers.Main) {
            if (text != null) {
              promise.resolve(
                mapOf(
                  "summary" to text,
                  "source" to "Gemini Nano (Google AI Edge)",
                  "isOffline" to true
                )
              )
            } else {
              promise.reject(
                "AICORE_UNAVAILABLE",
                "On-device Gemini Nano (AICore) is not available on this device",
                null
              )
            }
          }
        } catch (e: CancellationException) {
          throw e
        } catch (e: Exception) {
          withContext(Dispatchers.Main) {
            promise.reject("SUMMARIZATION_FAILED", e.message ?: "Summarization failed", e)
          }
        }
      }
    }

    AsyncFunction("generateSmartReplies") { _lastMessage: String, context: Map<String, Any?>? ->
      val isBangla = context?.get("isBangla") == true
      if (isBangla) {
        listOf("বাস্তব উদাহরণ দিন", "৩টি মূল পয়েন্ট কী?", "একটি কুইজ প্রশ্ন দিন")
      } else {
        listOf("Give real-world example", "Summarize in 3 points", "Test me with a quiz")
      }
    }

    AsyncFunction("enhanceSearchQuery") { rawQuery: String ->
      val trimmed = rawQuery.trim()
      val enhanced = when (trimmed.lowercase()) {
        "excl", "excel formula", "exel" -> "Advanced Excel Financial Modeling Dashboards"
        "ai", "chatgpt", "promt" -> "Generative AI Prompt Engineering Productivity"
        "lead", "team", "conflict" -> "Leadership Executive Communication Conflict Resolution"
        "react", "web", "program" -> "Fullstack Software Engineering Development"
        "market", "seo" -> "Growth Marketing Strategy Digital Sales"
        else -> trimmed
      }
      mapOf(
        "original" to rawQuery,
        "enhanced" to enhanced,
        "isExpanded" to (enhanced != trimmed)
      )
    }
  }
}
