import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { HttpClient } from '../services/api/httpClient';
import { Env } from '../config/env';
import { SyncQueueManager } from '../services/offline/syncQueue';

interface NetworkContextType {
  isOffline: boolean;
  isChecking: boolean;
  lastErrorMessage: string | null;
  retryConnection: (onRecovered?: () => Promise<void> | void) => Promise<boolean>;
  dismissOfflineBanner: () => void;
}

const NetworkContext = createContext<NetworkContextType>({
  isOffline: false,
  isChecking: false,
  lastErrorMessage: null,
  retryConnection: async () => true,
  dismissOfflineBanner: () => {},
});

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOffline, setIsOffline] = useState<boolean>(
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [lastErrorMessage, setLastErrorMessage] = useState<string | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isCheckingRef = useRef<boolean>(false);
  const isOfflineRef = useRef<boolean>(isOffline);
  isOfflineRef.current = isOffline;
  const dismissedUntilRef = useRef<number>(0);
  const offlineDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reachabilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackAbortRef = useRef<AbortController | null>(null);
  const checkSeqRef = useRef<number>(0);

  const clearPendingProbes = useCallback(() => {
    if (offlineDebounceRef.current) {
      clearTimeout(offlineDebounceRef.current);
      offlineDebounceRef.current = null;
    }
    if (reachabilityTimerRef.current) {
      clearTimeout(reachabilityTimerRef.current);
      reachabilityTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (fallbackAbortRef.current) {
      fallbackAbortRef.current.abort();
      fallbackAbortRef.current = null;
    }
  }, []);

  const checkReachability = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.onLine) {
      if (isMountedRef.current) {
        setIsOffline(true);
        setLastErrorMessage('You appear to be offline.');
        setIsChecking(false);
      }
      return false;
    }

    if (isCheckingRef.current) {
      return !isOfflineRef.current;
    }
    const seq = ++checkSeqRef.current;
    isCheckingRef.current = true;
    if (isMountedRef.current) setIsChecking(true);
    clearPendingProbes();

    // On web browser, cross-origin ping to WordPress without Access-Control-Allow-Origin triggers CORS failure.
    // Use native window.navigator.onLine to reliably determine internet reachability without false offline banners.
    if (Platform.OS === 'web') {
      const isOnline =
        typeof window !== 'undefined' && typeof window.navigator !== 'undefined'
          ? window.navigator.onLine
          : true;
      if (isMountedRef.current && checkSeqRef.current === seq) {
        setIsOffline(!isOnline);
        if (isOnline) {
          setLastErrorMessage(null);
          SyncQueueManager.processQueue().catch(() => {});
        }
        setIsChecking(false);
      }
      return isOnline;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    reachabilityTimerRef.current = setTimeout(() => {
      try {
        controller.abort();
      } catch {}
    }, 8000); // 8-second safety window for mobile 3G/4G connections

    try {
      // 1. Primary check: Root WP-JSON index (standard, fast discovery endpoint ~300ms vs 5200ms on /wp/v2/types)
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      };

      const response = await fetch(Env.API_URL, {
        method: 'GET',
        signal: controller.signal,
        headers,
      });

      if (reachabilityTimerRef.current) {
        clearTimeout(reachabilityTimerRef.current);
        reachabilityTimerRef.current = null;
      }

      if (checkSeqRef.current !== seq) return false;
      const ok = response.status >= 200 && response.status < 400;
      if (isMountedRef.current) {
        setIsOffline(!ok);
        if (ok) {
          setLastErrorMessage(null);
          SyncQueueManager.processQueue().catch(() => {});
        }
      }
      return ok;
    } catch {
      if (reachabilityTimerRef.current) {
        clearTimeout(reachabilityTimerRef.current);
        reachabilityTimerRef.current = null;
      }

      // If superseded by a newer check or unmounted, abort fallback pings cleanly
      if (!isMountedRef.current || checkSeqRef.current !== seq) {
        return false;
      }

      // 2. Secondary fallback ping to SITE_URL, then alternate fallback server before concluding offline state
      try {
        const fallbackController = new AbortController();
        fallbackAbortRef.current = fallbackController;
        fallbackTimerRef.current = setTimeout(() => {
          try {
            fallbackController.abort();
          } catch {}
        }, 4000);

        let fallbackOk = false;
        try {
          const fallbackRes = await fetch(Env.SITE_URL, {
            method: 'HEAD',
            signal: fallbackController.signal,
          });
          fallbackOk = fallbackRes.status >= 200 && fallbackRes.status < 400;
        } catch {
          // If primary site URL failed, test configured fallback host (never staging in production)
          const fallbackSiteUrl = Env.FALLBACK_SITE_URL;
          if (checkSeqRef.current === seq && fallbackSiteUrl && fallbackSiteUrl !== Env.SITE_URL) {
            try {
              const altRes = await fetch(fallbackSiteUrl, {
                method: 'HEAD',
                signal: fallbackController.signal,
              });
              fallbackOk = altRes.status >= 200 && altRes.status < 400;
            } catch {}
          }
        }

        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
        if (!isMountedRef.current || checkSeqRef.current !== seq) {
          return false;
        }
        setIsOffline(!fallbackOk);
        if (fallbackOk) {
          setLastErrorMessage(null);
          SyncQueueManager.processQueue().catch(() => {});
        }
        return fallbackOk;
      } catch {
        // Both primary API and site root were unreachable
        if (isMountedRef.current && checkSeqRef.current === seq) {
          setIsOffline(true);
          setLastErrorMessage('Unable to reach Thriving Skills servers.');
        }
        return false;
      }
    } finally {
      if (checkSeqRef.current === seq) {
        isCheckingRef.current = false;
      }
      if (isMountedRef.current && checkSeqRef.current === seq) {
        setIsChecking(false);
      }
    }
  }, [clearPendingProbes]);

  useEffect(() => {
    isMountedRef.current = true;
    HttpClient.setConnectivityListener((online, errorMsg) => {
      if (!isMountedRef.current) return;
      if (online) {
        if (offlineDebounceRef.current) {
          clearTimeout(offlineDebounceRef.current);
          offlineDebounceRef.current = null;
        }
        if (isOfflineRef.current) {
          setIsOffline(false);
          setLastErrorMessage(null);
        }
        // Silently drain offline mutation queue when network recovers
        SyncQueueManager.processQueue().catch(() => {});
      } else {
        if (
          Date.now() < dismissedUntilRef.current ||
          isOfflineRef.current ||
          isCheckingRef.current
        ) {
          return;
        }
        if (offlineDebounceRef.current) return;
        // Debounce transient single-request failures to prevent OfflineBanner layout blinking
        offlineDebounceRef.current = setTimeout(() => {
          offlineDebounceRef.current = null;
          if (!isMountedRef.current || Date.now() < dismissedUntilRef.current) return;
          checkReachability()
            .then((reachable) => {
              if (!isMountedRef.current) return;
              if (!reachable && Date.now() >= dismissedUntilRef.current) {
                setIsOffline(true);
                setLastErrorMessage(errorMsg || 'Limited connectivity.');
              }
            })
            .catch(() => {});
        }, 1500);
      }
    });

    return () => {
      isMountedRef.current = false;
      clearPendingProbes();
      HttpClient.setConnectivityListener(null);
    };
  }, [checkReachability, clearPendingProbes]);

  // Re-check when browser comes back online or app returns to foreground while offline
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        setIsOffline(false);
        setLastErrorMessage(null);
        SyncQueueManager.processQueue().catch(() => {});
      };
      const handleOffline = () => {
        setIsOffline(true);
        setLastErrorMessage('No internet connection detected.');
      };
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && isOffline) {
        checkReachability().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [isOffline, checkReachability]);

  const retryConnection = useCallback(
    async (onRecovered?: () => Promise<void> | void): Promise<boolean> => {
      const online = await checkReachability();
      if (online && onRecovered) {
        await onRecovered();
      }
      return online;
    },
    [checkReachability]
  );

  const dismissOfflineBanner = useCallback(() => {
    dismissedUntilRef.current = Date.now() + 60000;
    setIsOffline(false);
  }, []);

  const value = useMemo<NetworkContextType>(
    () => ({
      isOffline,
      isChecking,
      lastErrorMessage,
      retryConnection,
      dismissOfflineBanner,
    }),
    [isOffline, isChecking, lastErrorMessage, retryConnection, dismissOfflineBanner]
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
};

export const useNetwork = () => useContext(NetworkContext);
