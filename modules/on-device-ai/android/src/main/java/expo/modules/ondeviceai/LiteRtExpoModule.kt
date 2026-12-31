package expo.modules.ondeviceai

import com.google.android.gms.tflite.client.TfLiteInitializationOptions
import com.google.android.gms.tflite.java.TfLite
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.sqrt

/**
 * Autolinked Expo Module for Google LiteRT in Google Play Services.
 * Dynamically loads TensorFlow Lite + optional Drift GPU delegate without APK bloat.
 */
class LiteRtExpoModule : Module() {
  @Volatile private var isInitialized = false
  @Volatile private var isGpuEnabled = false
  @Volatile private var initError: String? = null

  override fun definition() = ModuleDefinition {
    Name("LiteRtModule")

    AsyncFunction("initializeRuntime") { enableGpu: Boolean, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("LITERT_NO_CONTEXT", "React context is unavailable", null)
        return@AsyncFunction
      }

      try {
        val optionsBuilder = TfLiteInitializationOptions.builder()
        if (enableGpu) {
          optionsBuilder.setEnableGpuDelegateSupport(true)
        }
        val options = optionsBuilder.build()

        TfLite.initialize(context, options)
          .addOnSuccessListener {
            isInitialized = true
            isGpuEnabled = enableGpu
            initError = null
            promise.resolve(
              mapOf(
                "isInitialized" to true,
                "isGpuEnabled" to enableGpu,
                "runtimeSource" to "Google Play Services (LiteRT Drift GPU)"
              )
            )
          }
          .addOnFailureListener {
            TfLite.initialize(context)
              .addOnSuccessListener {
                isInitialized = true
                isGpuEnabled = false
                initError = null
                promise.resolve(
                  mapOf(
                    "isInitialized" to true,
                    "isGpuEnabled" to false,
                    "runtimeSource" to "Google Play Services (LiteRT CPU)"
                  )
                )
              }
              .addOnFailureListener { fallbackErr ->
                isInitialized = false
                initError = fallbackErr.message
                promise.reject("LITERT_INIT_FAILED", fallbackErr.message ?: "LiteRT init failed", fallbackErr)
              }
          }
      } catch (e: Exception) {
        isInitialized = false
        initError = e.message
        promise.reject("LITERT_EXCEPTION", e.message ?: "LiteRT exception", e)
      }
    }

    AsyncFunction("getRuntimeStatus") {
      mapOf(
        "isInitialized" to isInitialized,
        "isGpuEnabled" to isGpuEnabled,
        "runtimeSource" to if (isInitialized) "Google Play Services (LiteRT)" else "Not Initialized",
        "lastError" to initError
      )
    }

    AsyncFunction("computeSimilarity") { vectorA: List<Double>, vectorB: List<Double> ->
      val size = vectorA.size
      if (size != vectorB.size || size == 0) {
        return@AsyncFunction 0.0
      }

      var dotProduct = 0.0
      var normA = 0.0
      var normB = 0.0
      for (i in 0 until size) {
        val a = vectorA[i]
        val b = vectorB[i]
        dotProduct += a * b
        normA += a * a
        normB += b * b
      }
      val denominator = sqrt(normA) * sqrt(normB)
      if (denominator > 0.0) dotProduct / denominator else 0.0
    }
  }
}
