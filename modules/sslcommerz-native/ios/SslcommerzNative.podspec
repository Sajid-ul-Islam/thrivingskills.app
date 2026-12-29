Pod::Spec.new do |s|
  s.name           = 'SslcommerzNative'
  s.version        = '1.0.0'
  s.summary        = 'Expo native module bridge for SSLCommerz Native SDK'
  s.description    = 'Optional native SSLCommerz checkout bridge with automatic WebView fallback.'
  s.author         = 'Thriving Skills'
  s.homepage       = 'https://thrivingskill.com'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
