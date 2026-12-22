import { TelemetryService } from './telemetryService';

type ReactNativeErrorHandler = (error: unknown, isFatal?: boolean) => void;

interface ReactNativeErrorUtils {
  getGlobalHandler?: () => ReactNativeErrorHandler | undefined;
  setGlobalHandler?: (handler: ReactNativeErrorHandler) => void;
}

let installed = false;

/**
 * Reports failures that occur outside React rendering (for example, async event
 * handlers) while preserving React Native's existing fatal-error behavior.
 * Native process crashes cannot be recovered in JavaScript; Sentry's native SDK
 * records those when configured, and this handler covers the JS gap.
 */
export function installGlobalErrorHandlers(): void {
  if (installed) return;
  installed = true;

  const errorUtils = (
    globalThis as typeof globalThis & {
      ErrorUtils?: ReactNativeErrorUtils;
    }
  ).ErrorUtils;
  const previousHandler = errorUtils?.getGlobalHandler?.();

  errorUtils?.setGlobalHandler?.((error, isFatal) => {
    TelemetryService.captureException(error, {
      source: 'react_native_global_error_handler',
      isFatal: Boolean(isFatal),
    });
    previousHandler?.(error, isFatal);
  });

  // React Native's ErrorUtils does not consistently receive browser promise
  // rejections, so also register browser-level listeners when running in a DOM environment.
  // Note: React Native defines `globalThis.window = globalThis` on Android/iOS without `addEventListener`.
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('error', (event) => {
      TelemetryService.captureException(event.error || new Error(event.message), {
        source: 'window_error',
      });
    });
    window.addEventListener('unhandledrejection', (event) => {
      TelemetryService.captureException(event.reason, { source: 'unhandled_rejection' });
    });
  }
}
