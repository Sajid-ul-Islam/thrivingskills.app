package expo.modules.sslcommerznative

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SslcommerzNativeModule : Module() {
  private fun isSdkClassPresent(): Boolean {
    return try {
      Class.forName("com.sslwireless.sslcommerzlibrary.model.initializer.SSLCommerzInitialization")
      true
    } catch (_: ClassNotFoundException) {
      false
    }
  }

  override fun definition() = ModuleDefinition {
    Name("SslcommerzNative")

    Function("isSdkLinked") {
      isSdkClassPresent()
    }

    AsyncFunction("startPayment") { params: Map<String, Any?>, promise: Promise ->
      val activity = appContext.currentActivity
      val tranId = params["tranId"] as? String
      val sessionKey = (params["sessionKey"] as? String)?.trim().orEmpty()

      if (activity == null) {
        promise.resolve(
          mapOf(
            "status" to "FAILED",
            "tranId" to tranId,
            "errorMessage" to "No active Android activity available for SSLCommerz checkout."
          )
        )
        return@AsyncFunction
      }

      if (sessionKey.isEmpty()) {
        promise.resolve(
          mapOf(
            "status" to "UNAVAILABLE",
            "tranId" to tranId,
            "errorMessage" to "Missing server-issued SSLCommerz sessionKey."
          )
        )
        return@AsyncFunction
      }

      if (!isSdkClassPresent()) {
        promise.resolve(
          mapOf(
            "status" to "UNAVAILABLE",
            "tranId" to tranId,
            "errorMessage" to "SSLCommerz Android SDK .aar is not present in modules/sslcommerz-native/android/libs/."
          )
        )
        return@AsyncFunction
      }

      // Server-side Session API model: never accept storePassword on the client.
      // Once the official SSLCommerz .aar is placed in android/libs/, launch the
      // native payment sheet using the server-issued `sessionKey` / `gatewayPageUrl`
      // and resolve with SUCCESS / FAILED / CANCELLED + tranId / valId.
      promise.resolve(
        mapOf(
          "status" to "UNAVAILABLE",
          "tranId" to tranId,
          "errorMessage" to "SSLCommerz native SDK listener hookup pending .aar integration."
        )
      )
    }
  }
}
