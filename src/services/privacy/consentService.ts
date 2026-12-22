import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PrivacyConsentState {
  telemetryAndCrashConsent: boolean;
  pushTokenConsent: boolean;
  decidedAt: string;
  version: number;
}

const CONSENT_STORAGE_KEY = '@thrivingskill_privacy_consent_v1';
const CONSENT_VERSION = 1;

let cachedConsent: PrivacyConsentState | null = null;
let hasHydrated = false;

export const ConsentService = {
  async getConsentState(): Promise<PrivacyConsentState | null> {
    if (hasHydrated) return cachedConsent;
    try {
      const raw = await AsyncStorage.getItem(CONSENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PrivacyConsentState;
        if (parsed && typeof parsed.telemetryAndCrashConsent === 'boolean') {
          cachedConsent = parsed;
        }
      }
    } catch {
      // Fall back to null (prompt user)
    } finally {
      hasHydrated = true;
    }
    return cachedConsent;
  },

  hasTelemetryConsent(): boolean {
    return Boolean(cachedConsent?.telemetryAndCrashConsent);
  },

  hasPushConsent(): boolean {
    return Boolean(cachedConsent?.pushTokenConsent);
  },

  async saveConsentState(options: {
    telemetryAndCrashConsent: boolean;
    pushTokenConsent: boolean;
  }): Promise<PrivacyConsentState> {
    const next: PrivacyConsentState = {
      telemetryAndCrashConsent: options.telemetryAndCrashConsent,
      pushTokenConsent: options.pushTokenConsent,
      decidedAt: new Date().toISOString(),
      version: CONSENT_VERSION,
    };
    cachedConsent = next;
    hasHydrated = true;
    try {
      await AsyncStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Best-effort persistence
    }
    return next;
  },

  async revokeAllConsent(): Promise<PrivacyConsentState> {
    return this.saveConsentState({
      telemetryAndCrashConsent: false,
      pushTokenConsent: false,
    });
  },
};
