import ExpoModulesCore

public class SslcommerzNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SslcommerzNative")

    Function("isSdkLinked") { () -> Bool in
      return false
    }

    AsyncFunction("startPayment") { (_ params: [String: Any], promise: Promise) in
      promise.resolve([
        "status": "UNAVAILABLE",
        "errorMessage": "SSLCommerz iOS native SDK is not linked in this binary."
      ])
    }
  }
}
