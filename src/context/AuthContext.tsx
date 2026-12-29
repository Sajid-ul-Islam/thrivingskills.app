import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { AppState, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WpUser } from '../types';
import { Env } from '../config/env';
import { UserProfile, UserService } from '../services/api/userService';
import { HttpClient } from '../services/api/httpClient';
import {
  AuthService,
  isValidSessionTokenFormat,
  isJwtTokenExpired,
} from '../services/api/authService';
import { Endpoints } from '../services/api/endpoints';
import { SyncQueueManager } from '../services/offline/syncQueue';
import { SecureStorageService } from '../services/storage/secureStorage';
import { TelemetryService } from '../services/telemetry/telemetryService';
import { useFeedbackActions } from './FeedbackContext';
import {
  loginWpUser,
  registerWpUser,
  verifyWpRegistrationOtp,
  confirmWpPasswordResetWithSession,
} from '../services/wordpressApi';
import { CHECKOUT_AUTOFILL_KEY } from '../services/checkout/checkoutHelpers';

export type { UserProfile };

const AUTH_USER_STORAGE_KEY = '@thrivingskill_auth_user';
const AUTH_TOKEN_STORAGE_KEY = '@thrivingskill_auth_token';
const AUTH_ADMIN_BYPASS_KEY = '@thrivingskill_admin_bypass';
const ALT_ADMIN_BYPASS_KEY = '@ts_auth_admin_bypass';
const AUTH_DEV_MODE_KEY = '@ts_dev_mode_unlocked';

/**
 * Strict administrator check based only on verified WordPress server roles.
 * Matches server-side `manage_options` capability (`administrator`/`admin` only;
 * editorial `editor` and course `instructor` roles do not grant full app admin bypass).
 */
export function isUserAdmin(user: UserProfile | WpUser | null | undefined): boolean {
  if (!user) return false;
  const adminRoles = new Set(['administrator', 'admin']);
  if (Array.isArray(user.roles)) {
    if (user.roles.some((r) => typeof r === 'string' && adminRoles.has(r.toLowerCase().trim()))) {
      return true;
    }
  }
  if (typeof (user as any).role === 'string') {
    const r = (user as any).role.toLowerCase().trim();
    if (adminRoles.has(r)) return true;
  }
  return false;
}

const isDevMode = typeof __DEV__ !== 'undefined' && __DEV__;

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDevMode: boolean;
  canBypassCourseLocks: boolean;
  isLoading: boolean;
  isGuest: boolean;
  isAuthModalVisible: boolean;
  setAuthModalVisible: (visible: boolean) => void;
  sessionExpiredNotice: boolean;
  clearSessionExpiredNotice: () => void;
  login: (username: string, password: string, dismissModal?: boolean) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string,
    phone?: string,
    fullName?: string
  ) => Promise<{
    success: boolean;
    emailSent: boolean;
    requiresVerification?: boolean;
    autoLoggedIn: boolean;
    message?: string;
    devVerificationOtp?: string;
    assignedUsername?: string;
  } | void>;
  verifyRegistrationOtp: (email: string, otp: string) => Promise<void>;
  confirmPasswordReset: (login: string, key: string, newPassword: string) => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>, syncToServer?: boolean) => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
  isSyncingProfile: boolean;
  logout: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  continueAsGuest: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const feedback = useFeedbackActions();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [isAuthModalVisible, setAuthModalVisible] = useState<boolean>(false);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<boolean>(false);
  const activeSessionRef = useRef<boolean>(false);
  const isHandlingUnauthorizedRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const hasRestoredRef = useRef<boolean>(false);
  const userRef = useRef<UserProfile | null>(null);
  const tokenRef = useRef<string | null>(null);
  userRef.current = user;
  tokenRef.current = token;

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(false);
  }, []);

  const clearPersistedSession = useCallback(async () => {
    const results = await Promise.allSettled([
      AsyncStorage.removeItem(AUTH_USER_STORAGE_KEY),
      AsyncStorage.removeItem(AUTH_TOKEN_STORAGE_KEY),
      SecureStorageService.removeAuthToken(),
      AsyncStorage.removeItem(AUTH_ADMIN_BYPASS_KEY),
      AsyncStorage.removeItem(ALT_ADMIN_BYPASS_KEY),
      AsyncStorage.removeItem(CHECKOUT_AUTOFILL_KEY),
    ]);
    try {
      NativeModules.Networking?.clearCookies?.(() => {});
    } catch {}
    const failure = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    );
    if (failure) {
      console.warn('Failed to clear one or more persisted session values:', failure.reason);
      TelemetryService.captureException(failure.reason, { operation: 'clear_persisted_session' });
    }
  }, []);

  const clearSessionAndPromptLogin = useCallback(
    async (showExpiredFeedback: boolean = true) => {
      activeSessionRef.current = false;
      userRef.current = null;
      tokenRef.current = null;
      HttpClient.setAuthToken(null);
      SyncQueueManager.setUserScope('_guest');
      TelemetryService.setUser(null);
      if (isMountedRef.current) {
        setUser(null);
        setToken(null);
        setIsGuest(false);
        if (showExpiredFeedback) {
          setSessionExpiredNotice(true);
        }
        setAuthModalVisible(true);
      }
      await clearPersistedSession();
      if (showExpiredFeedback) {
        feedback?.showToast?.({
          message: 'Your session expired. Please sign in again.',
          type: 'warning',
        });
      }
    },
    [clearPersistedSession, feedback]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    HttpClient.setUnauthorizedListener(() => {
      if (isHandlingUnauthorizedRef.current || !activeSessionRef.current) {
        return;
      }
      isHandlingUnauthorizedRef.current = true;
      clearSessionAndPromptLogin(true).finally(() => {
        isHandlingUnauthorizedRef.current = false;
      });
    });

    return () => {
      HttpClient.setUnauthorizedListener(null);
    };
  }, [clearSessionAndPromptLogin]);

  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;
    (async () => {
      try {
        const [savedUser, secureToken] = await Promise.all([
          AsyncStorage.getItem(AUTH_USER_STORAGE_KEY),
          SecureStorageService.getAuthToken(),
        ]);

        // Clean up any legacy dev/bypass flags from AsyncStorage
        AsyncStorage.multiRemove([
          AUTH_ADMIN_BYPASS_KEY,
          ALT_ADMIN_BYPASS_KEY,
          AUTH_DEV_MODE_KEY,
        ]).catch(() => {});

        if (savedUser) {
          let parsedUser: UserProfile | null = null;
          try {
            parsedUser = JSON.parse(savedUser);
          } catch (parseErr) {
            console.warn('Failed to parse saved auth user:', parseErr);
            await clearPersistedSession();
          }

          if (parsedUser && (parsedUser.id || parsedUser.email || parsedUser.username)) {
            // Sanitize legacy mock avatar from local storage
            if (
              parsedUser.avatar &&
              (parsedUser.avatar.includes('unsplash.com') ||
                parsedUser.avatar.includes('randomuser.me') ||
                parsedUser.avatar.includes('i.pravatar.cc') ||
                parsedUser.avatar.includes('mock'))
            ) {
              parsedUser.avatar = '';
            }

            const candidateToken = isValidSessionTokenFormat(secureToken)
              ? secureToken
              : isValidSessionTokenFormat(parsedUser.token)
                ? parsedUser.token
                : null;

            if (!candidateToken) {
              // No real token (e.g. missing SecureStore or legacy `ts_session_` placeholder): force re-login.
              await clearSessionAndPromptLogin(true);
              return;
            }

            const validationStatus = await AuthService.verifySession(candidateToken);
            if (!isMountedRef.current) return;

            if (validationStatus === 'invalid') {
              await clearSessionAndPromptLogin(true);
              return;
            }

            const { token: _omitToken, ...userWithoutToken } = parsedUser;
            const restoredUser: UserProfile = {
              ...userWithoutToken,
              token: candidateToken,
            };

            activeSessionRef.current = true;
            userRef.current = restoredUser;
            tokenRef.current = candidateToken;
            HttpClient.setAuthToken(candidateToken);
            SyncQueueManager.setUserScope(restoredUser.id ? `_u_${restoredUser.id}` : '_guest');
            TelemetryService.setUser(
              restoredUser.id
                ? {
                    id: String(restoredUser.id),
                    username: restoredUser.username,
                    role: restoredUser.roles?.[0],
                  }
                : null
            );
            setUser(restoredUser);
            setToken(candidateToken);
            setSessionExpiredNotice(false);
            setIsGuest(false);

            // Ensure hardware-backed SecureStore holds the validated token and purge plaintext copy
            if (!secureToken) {
              await SecureStorageService.setAuthToken(candidateToken);
            }
            if (parsedUser.token) {
              AsyncStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(userWithoutToken)).catch(
                () => {}
              );
            }

            if (validationStatus === 'valid') {
              authActionsRef.current.refreshUserProfile().catch(() => {});
            }
          } else if (parsedUser) {
            await clearPersistedSession();
          }
        } else {
          if (secureToken) {
            await SecureStorageService.removeAuthToken();
          }
          // Mandatory login required per client change request (no unauthenticated guest bypass)
          setIsGuest(false);
        }
      } catch (e) {
        console.warn('Failed to restore auth state:', e);
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    })();
  }, [clearPersistedSession, clearSessionAndPromptLogin]);

  const isAdmin = isUserAdmin(user);
  // Strict role isolation: never grant course-lock bypass to normal student accounts in __DEV__ builds.
  const canBypassCourseLocks = isAdmin;

  const saveUserSession = async (
    loggedInUser: WpUser | UserProfile,
    dismissModal: boolean = true
  ) => {
    const userToken = loggedInUser.token;
    if (!isValidSessionTokenFormat(userToken)) {
      throw new Error('Authentication did not return a valid session token.');
    }
    const { token: _omitToken, ...userWithoutToken } = loggedInUser as UserProfile;
    const userWithToken: UserProfile = {
      ...userWithoutToken,
      token: userToken,
    };
    activeSessionRef.current = true;
    isHandlingUnauthorizedRef.current = false;
    userRef.current = userWithToken;
    tokenRef.current = userToken;
    setSessionExpiredNotice(false);
    HttpClient.setAuthToken(userToken);
    SyncQueueManager.setUserScope(userWithToken.id ? `_u_${userWithToken.id}` : '_guest');
    TelemetryService.setUser(
      userWithToken.id
        ? {
            id: String(userWithToken.id),
            username: userWithToken.username,
            role: userWithToken.roles?.[0],
          }
        : null
    );
    setToken(userToken);
    setUser(userWithToken);
    setIsGuest(false);
    if (dismissModal) {
      setAuthModalVisible(false);
    }

    try {
      await Promise.all([
        AsyncStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(userWithoutToken)),
        SecureStorageService.setAuthToken(userToken),
      ]);
    } catch (e) {
      console.warn('Failed to persist user session:', e);
    }
  };

  const [isSyncingProfile, setIsSyncingProfile] = useState<boolean>(false);

  /**
   * Refreshes user profile from https://thrivingskill.com/wp-json/wp/v2/users/me
   * Auto-syncs any updates customer made on the actual website into the app
   */
  const refreshUserProfile = async (): Promise<UserProfile | null> => {
    const currentToken = tokenRef.current || (await SecureStorageService.getAuthToken());
    if (!isValidSessionTokenFormat(currentToken)) return null;
    if (isJwtTokenExpired(currentToken)) {
      await clearSessionAndPromptLogin(true);
      return null;
    }

    setIsSyncingProfile(true);
    try {
      const serverUser = await UserService.getCurrentUser();
      if (!activeSessionRef.current || !isMountedRef.current) {
        return null;
      }
      if (serverUser) {
        const currentUser = userRef.current;
        const mergedUser: UserProfile = {
          ...currentUser,
          ...serverUser,
          phone: serverUser.phone || currentUser?.phone || '',
          city: serverUser.city || currentUser?.city || '',
          description: serverUser.description || currentUser?.description || '',
          avatar: serverUser.avatar || currentUser?.avatar || '',
          cover_photo: serverUser.cover_photo || currentUser?.cover_photo || '',
          social: serverUser.social || currentUser?.social,
          token: currentToken,
        };
        const { token: _omitToken, ...mergedUserWithoutToken } = mergedUser;
        userRef.current = mergedUser;
        setUser(mergedUser);
        await AsyncStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(mergedUserWithoutToken));
        return mergedUser;
      }
    } catch {
      // Graceful offline catch
    } finally {
      if (isMountedRef.current) {
        setIsSyncingProfile(false);
      }
    }
    return null;
  };

  // Auto-sync profile from site when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && userRef.current && activeSessionRef.current) {
        authActionsRef.current.refreshUserProfile().catch(() => {});
      }
    });
    return () => sub.remove();
  }, []);

  /**
   * Updates user profile in app and automatically synchronizes to live website
   */
  const updateUserProfile = async (
    updates: Partial<UserProfile>,
    syncToServer: boolean = true
  ): Promise<void> => {
    const currentUser = userRef.current;
    const currentToken = tokenRef.current;
    if (!currentUser) return;
    const updatedUser: UserProfile = {
      ...currentUser,
      ...updates,
      displayName: updates.name || updates.displayName || currentUser.displayName,
      name: updates.name !== undefined ? updates.name : currentUser.name || currentUser.displayName,
    };
    const { token: _omitUpdatedToken, ...updatedToPersist } = updatedUser;
    userRef.current = updatedUser;
    setUser(updatedUser);

    try {
      await AsyncStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(updatedToPersist));
    } catch (e) {
      console.warn('Failed to persist user profile update:', e);
    }

    if (syncToServer && currentToken) {
      try {
        const serverUser = await UserService.updateProfile({
          name: updatedUser.name || updatedUser.displayName,
          first_name: updatedUser.first_name,
          last_name: updatedUser.last_name,
          description: updatedUser.description,
          phone: updatedUser.phone,
          city: updatedUser.city,
          avatar: updatedUser.avatar,
          cover_photo: updatedUser.cover_photo,
          social: updatedUser.social,
        });
        if (!activeSessionRef.current || !isMountedRef.current) return;
        if (serverUser) {
          const syncedUser: UserProfile = {
            ...updatedUser,
            ...serverUser,
            token: currentToken,
          };
          const { token: _omitSyncedToken, ...syncedToPersist } = syncedUser;
          userRef.current = syncedUser;
          setUser(syncedUser);
          await AsyncStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(syncedToPersist));
        }
      } catch {
        if (!activeSessionRef.current) return;
        // Enqueue offline sync if network is down
        try {
          await SyncQueueManager.enqueue(
            'UPDATE_PROFILE',
            Endpoints.WORDPRESS.CURRENT_USER,
            {
              name: updatedUser.name || updatedUser.displayName,
              first_name: updatedUser.first_name,
              last_name: updatedUser.last_name,
              description: updatedUser.description,
              meta: {
                phone: updatedUser.phone,
                city: updatedUser.city,
                avatar_url: updatedUser.avatar,
                cover_photo: updatedUser.cover_photo,
                social: updatedUser.social,
              },
            },
            'POST'
          );
        } catch {}
      }
    }
  };

  const login = async (username: string, password: string, dismissModal: boolean = true) => {
    setIsLoading(true);
    try {
      const loggedInUser = await loginWpUser(username, password);
      await saveUserSession(loggedInUser, dismissModal);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    username: string,
    email: string,
    password: string,
    phone?: string,
    fullName?: string
  ): Promise<{
    success: boolean;
    emailSent: boolean;
    requiresVerification?: boolean;
    autoLoggedIn: boolean;
    message?: string;
    devVerificationOtp?: string;
    assignedUsername?: string;
  }> => {
    setIsLoading(true);
    try {
      const regRes = await registerWpUser({
        username,
        email,
        password,
        confirm_password: password,
        phone,
        name: fullName,
      });

      const resolvedUsername =
        typeof regRes?.username === 'string' && regRes.username.trim().length > 0
          ? regRes.username.trim()
          : username;

      if (regRes?.requires_verification || regRes?.status === 'verification_required') {
        const allowNonProdOtpHint = isDevMode || Env.currentEnvironment === 'staging';
        const rawHint = regRes?.staging_verification_otp ?? regRes?.dev_verification_otp;
        return {
          success: true,
          emailSent: regRes?.mail_sent !== false,
          requiresVerification: true,
          autoLoggedIn: false,
          message: typeof regRes.message === 'string' ? regRes.message : undefined,
          assignedUsername: resolvedUsername,
          devVerificationOtp:
            allowNonProdOtpHint && typeof rawHint === 'string' ? rawHint : undefined,
        };
      }

      if (isValidSessionTokenFormat(regRes?.token)) {
        HttpClient.setAuthToken(regRes.token);
        const autoVerifiedUser: WpUser = {
          id: regRes.user_id || 0,
          username: resolvedUsername || email.split('@')[0],
          email: regRes.email || email,
          displayName:
            regRes.user_display_name || fullName || resolvedUsername || email.split('@')[0],
          token: regRes.token,
          roles: ['subscriber'],
        };
        await saveUserSession(autoVerifiedUser, true);
        return {
          success: true,
          emailSent: Boolean(regRes?.mail_sent),
          requiresVerification: false,
          autoLoggedIn: true,
          assignedUsername: resolvedUsername,
        };
      }

      let autoLoggedIn = false;
      // Fallback for legacy endpoints without OTP pre-verification
      try {
        await login(username, password, false);
        autoLoggedIn = true;
        if (fullName || phone) {
          await updateUserProfile(
            {
              name: fullName || undefined,
              phone: phone || undefined,
            },
            false
          );
        }
      } catch (loginErr) {
        console.warn('Auto-login deferred after registration:', loginErr);
      }

      return {
        success: true,
        emailSent: true,
        requiresVerification: false,
        autoLoggedIn,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyRegistrationOtp = async (email: string, otp: string): Promise<void> => {
    setIsLoading(true);
    try {
      const res = await verifyWpRegistrationOtp(email, otp);
      const verifiedUser: WpUser = {
        id: res.user_id || 0,
        username: res.username || email.split('@')[0],
        email: res.email || email,
        displayName: res.user_display_name || res.username || email.split('@')[0],
        token: res.token,
        roles: ['subscriber'],
      };
      await saveUserSession(verifiedUser, true);
    } finally {
      setIsLoading(false);
    }
  };

  const confirmPasswordReset = async (loginParam: string, key: string, newPassword: string) => {
    setIsLoading(true);
    try {
      const resetRes = await confirmWpPasswordResetWithSession(loginParam, key, newPassword);
      if (isValidSessionTokenFormat(resetRes?.token)) {
        const siteHost =
          Env.SITE_URL.replace(/^https?:\/\//i, '').split('/')[0] || 'thrivingskill.com';
        const resolvedUsername = resetRes.username || loginParam.trim();
        const resetUser: WpUser = {
          id: resetRes.user_id || 0,
          username: resolvedUsername,
          email:
            resetRes.email ||
            (loginParam.includes('@') ? loginParam.trim() : `${resolvedUsername}@${siteHost}`),
          displayName: resetRes.user_display_name || resolvedUsername,
          token: resetRes.token,
          roles:
            Array.isArray(resetRes.roles) && resetRes.roles.length > 0
              ? resetRes.roles
              : ['subscriber'],
        };
        await saveUserSession(resetUser, true);
        return;
      }
      // Fallback for older companion plugin versions without token issuance on reset confirm
      await login(loginParam, newPassword);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    // Session teardown must never depend on SecureStore being readable. In particular,
    // do not await storage before clearing the live session: a storage failure must not
    // leave a learner authenticated.
    const currentToken = tokenRef.current;
    activeSessionRef.current = false;
    isHandlingUnauthorizedRef.current = false;
    userRef.current = null;
    tokenRef.current = null;
    setSessionExpiredNotice(false);
    HttpClient.setAuthToken(null);
    SyncQueueManager.setUserScope('_guest');
    TelemetryService.setUser(null);
    setToken(null);
    setUser(null);
    setIsGuest(false);
    setAuthModalVisible(true);

    // Local cleanup and server-side revocation are best effort. The learner is already
    // signed out locally and presented with sign-in if either operation fails.
    await clearPersistedSession();
    if (isValidSessionTokenFormat(currentToken)) {
      void AuthService.revokeToken(currentToken).catch((error) => {
        console.warn('Failed to revoke the server session after local logout:', error);
        TelemetryService.captureException(error, { operation: 'revoke_token_after_logout' });
      });
    }
  };

  const deleteAccount = async (password: string): Promise<void> => {
    if (!user || !token) {
      throw new Error('You must be signed in to delete your account.');
    }
    const uid = user.id;
    await UserService.deleteAccount(uid, password);
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const userScopedKeys = allKeys.filter((k) => k.includes(`_u_${uid}`));
      await (userScopedKeys.length > 0
        ? AsyncStorage.multiRemove(userScopedKeys)
        : Promise.resolve());
    } catch {}
    await logout();
  };

  const continueAsGuest = () => {
    setIsGuest(true);
    setAuthModalVisible(false);
  };

  const authActionsRef = useRef({
    login,
    register,
    verifyRegistrationOtp,
    confirmPasswordReset,
    updateUserProfile,
    refreshUserProfile,
    logout,
    deleteAccount,
    continueAsGuest,
  });
  authActionsRef.current = {
    login,
    register,
    verifyRegistrationOtp,
    confirmPasswordReset,
    updateUserProfile,
    refreshUserProfile,
    logout,
    deleteAccount,
    continueAsGuest,
  };

  const stableLogin = useCallback(
    (username: string, password: string, dismissModal?: boolean) =>
      authActionsRef.current.login(username, password, dismissModal),
    []
  );
  const stableRegister = useCallback(
    (username: string, email: string, password: string, phone?: string, fullName?: string) =>
      authActionsRef.current.register(username, email, password, phone, fullName),
    []
  );
  const stableVerifyRegistrationOtp = useCallback(
    (email: string, code: string) => authActionsRef.current.verifyRegistrationOtp(email, code),
    []
  );
  const stableConfirmPasswordReset = useCallback(
    (loginParam: string, key: string, newPassword: string) =>
      authActionsRef.current.confirmPasswordReset(loginParam, key, newPassword),
    []
  );
  const stableUpdateUserProfile = useCallback(
    (updates: Partial<UserProfile>, syncToServer?: boolean) =>
      authActionsRef.current.updateUserProfile(updates, syncToServer),
    []
  );
  const stableRefreshUserProfile = useCallback(
    () => authActionsRef.current.refreshUserProfile(),
    []
  );
  const stableLogout = useCallback(() => authActionsRef.current.logout(), []);
  const stableDeleteAccount = useCallback(
    (password: string) => authActionsRef.current.deleteAccount(password),
    []
  );
  const stableContinueAsGuest = useCallback(() => authActionsRef.current.continueAsGuest(), []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isAuthenticated: !!user,
      isAdmin,
      isDevMode,
      canBypassCourseLocks,
      isLoading,
      isGuest,
      isAuthModalVisible,
      setAuthModalVisible,
      sessionExpiredNotice,
      clearSessionExpiredNotice,
      login: stableLogin,
      register: stableRegister,
      verifyRegistrationOtp: stableVerifyRegistrationOtp,
      confirmPasswordReset: stableConfirmPasswordReset,
      updateUserProfile: stableUpdateUserProfile,
      refreshUserProfile: stableRefreshUserProfile,
      isSyncingProfile,
      logout: stableLogout,
      deleteAccount: stableDeleteAccount,
      continueAsGuest: stableContinueAsGuest,
    }),
    [
      user,
      token,
      isAdmin,
      canBypassCourseLocks,
      isLoading,
      isGuest,
      isAuthModalVisible,
      setAuthModalVisible,
      sessionExpiredNotice,
      clearSessionExpiredNotice,
      stableLogin,
      stableRegister,
      stableVerifyRegistrationOtp,
      stableConfirmPasswordReset,
      stableUpdateUserProfile,
      stableRefreshUserProfile,
      isSyncingProfile,
      stableLogout,
      stableDeleteAccount,
      stableContinueAsGuest,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
