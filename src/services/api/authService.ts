import { ApiError, HttpClient } from './httpClient';
import { Endpoints } from './endpoints';
import { Env } from '../../config/env';
import { WpUser } from '../../types';

export interface TokenResponse {
  token: string;
  user_email: string;
  user_nicename?: string;
  user_display_name?: string;
  user_id?: string | number;
}

export interface PasswordResetConfirmResult {
  success: boolean;
  token?: string;
  user_id?: string | number;
  username?: string;
  email?: string;
  user_display_name?: string;
  roles?: string[];
}

export type SessionValidationStatus = 'valid' | 'invalid' | 'offline';

/**
 * Extended 30-second timeout for email/SMTP-backed auth endpoints (registration email OTP,
 * resend email OTP, and password reset emails) so slow SMTP handshakes do not abort at 15s.
 */
export const AUTH_MAIL_TIMEOUT_MS = 30000;

export function isValidSessionTokenFormat(token?: string | null): token is string {
  return (
    typeof token === 'string' && token.trim().length > 0 && !token.trim().startsWith('ts_session_')
  );
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64String(input: string): string {
  if (typeof atob === 'function') {
    return atob(input);
  }
  let output = '';
  const clean = input.replace(/=+$/, '');
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = BASE64_ALPHABET.indexOf(clean[i]);
    const c2 = BASE64_ALPHABET.indexOf(clean[i + 1]);
    const c3 = i + 2 < clean.length ? BASE64_ALPHABET.indexOf(clean[i + 2]) : -1;
    const c4 = i + 3 < clean.length ? BASE64_ALPHABET.indexOf(clean[i + 3]) : -1;
    if (c1 < 0 || c2 < 0) break;
    output += String.fromCharCode((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) {
      output += String.fromCharCode(((c2 & 15) << 4) | (c3 >> 2));
    }
    if (c4 >= 0) {
      output += String.fromCharCode(((c3 & 3) << 6) | c4);
    }
  }
  return output;
}

export function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = decodeBase64String(padded);
    const jsonStr = decodeURIComponent(
      binary
        .split('')
        .map((ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    const parsed = JSON.parse(jsonStr);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isJwtTokenExpired(token: string, nowMs: number = Date.now()): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return false;
  }
  return payload.exp * 1000 <= nowMs;
}

export function getJwtRemainingMs(token: string, nowMs: number = Date.now()): number | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return null;
  }
  return payload.exp * 1000 - nowMs;
}

export function isJwtExpiringSoon(
  token: string,
  thresholdMs: number = 15 * 60 * 1000,
  nowMs: number = Date.now()
): boolean {
  const remaining = getJwtRemainingMs(token, nowMs);
  if (remaining === null) return false;
  return remaining <= thresholdMs;
}

function isNetworkFailureError(err: any): boolean {
  const msg = String(err?.message || '');
  return (
    err?.status === 0 ||
    err?.code === 'NETWORK_ERROR' ||
    msg.includes('Failed to fetch') ||
    msg.includes('Network request failed') ||
    msg.includes('Network error')
  );
}

function isTimeoutError(err: any): boolean {
  return err?.status === 408 || err?.code === 'REQUEST_TIMEOUT';
}

function isServerBlockedError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '');
  const dataStr = typeof err?.data === 'string' ? err.data.toLowerCase() : '';
  return (
    err?.status === 403 &&
    (code === 'HTTP_403' ||
      msg.includes('just a moment') ||
      msg.includes('cloudflare') ||
      msg.includes('enable javascript') ||
      msg.includes('html') ||
      dataStr.includes('cf-mitigated') ||
      dataStr.includes('just a moment') ||
      dataStr.includes('cloudflare') ||
      dataStr.includes('challenge-platform') ||
      dataStr.includes('<!doctype') ||
      dataStr.includes('<html'))
  );
}

function isPluginUnavailableError(err: any): boolean {
  return err?.status === 404 || err?.code === 'rest_no_route';
}

export class AuthService {
  /**
   * CR-04: Log in user using WordPress credentials via Native LearnPress JWT token endpoint.
   * Never fabricates a client session or token on network errors.
   */
  static async login(username: string, password: string): Promise<WpUser> {
    try {
      const data = await HttpClient.post<TokenResponse>(
        Endpoints.LEARNPRESS.TOKEN,
        {
          username: username.trim(),
          password,
        },
        { skipAuth: true }
      );

      const token = data?.token;
      if (!isValidSessionTokenFormat(token)) {
        throw new ApiError(
          'Authentication did not return a valid session token.',
          401,
          'INVALID_TOKEN_RESPONSE',
          data
        );
      }
      HttpClient.setAuthToken(token);

      // Fetch authentic WordPress profile to obtain real roles (e.g. administrator).
      // Suppress central 401 handler so a restricted /users/me never clears the new token.
      let userProfile: any = null;
      try {
        userProfile = await HttpClient.get<any>(Endpoints.WORDPRESS.CURRENT_USER, undefined, {
          suppressUnauthorizedHandler: true,
          allowFallback: false,
        });
      } catch {
        // Fallback if user profile endpoint is restricted
      }

      const roles: string[] =
        Array.isArray(userProfile?.roles) && userProfile.roles.length > 0
          ? userProfile.roles
          : ['subscriber'];

      const siteHost =
        Env.SITE_URL.replace(/^https?:\/\//i, '').split('/')[0] || 'thrivingskill.com';

      return {
        id: userProfile?.id || data.user_id || 'wp-user',
        username: userProfile?.slug || userProfile?.name || username.trim(),
        email: userProfile?.email || data.user_email || `${username.trim()}@${siteHost}`,
        displayName: userProfile?.name || data.user_display_name || username.trim(),
        avatar: userProfile?.avatar_urls?.['96'] || userProfile?.avatar_urls?.['48'] || '',
        token,
        roles,
      };
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      if (isServerBlockedError(err)) {
        throw new ApiError(
          'Server security check (Cloudflare) is blocking app requests. Please try again later or sign in via the website.',
          403,
          'SERVER_BLOCKED',
          err
        );
      }
      if (isPluginUnavailableError(err)) {
        throw new ApiError(
          'Login service is not connected on the server. Please sign in via the website.',
          404,
          'PLUGIN_UNAVAILABLE',
          err
        );
      }
      throw err;
    }
  }

  /**
   * Verify an active session token against the server (`tsmb` 7-day JWTs via `/wp/v2/users/me`
   * and LearnPress JWTs via `/learnpress/v1/token/validate`), distinguishing server rejection
   * (`invalid`) from transient network unavailability (`offline`).
   */
  static async verifySession(token?: string): Promise<SessionValidationStatus> {
    const activeToken = token || (await HttpClient.getAuthToken());
    if (!isValidSessionTokenFormat(activeToken) || isJwtTokenExpired(activeToken)) {
      return 'invalid';
    }

    const payload = decodeJwtPayload(activeToken);
    const requestOptions = {
      headers: { Authorization: `Bearer ${activeToken}` },
      skipAuth: true,
      retries: 0,
      suppressUnauthorizedHandler: true,
    };

    try {
      if (payload?.iss === 'tsmb') {
        const me = await HttpClient.get<any>(
          Endpoints.WORDPRESS.CURRENT_USER,
          { context: 'edit' },
          requestOptions
        );
        return me && me.id ? 'valid' : 'invalid';
      }

      try {
        await HttpClient.post(Endpoints.LEARNPRESS.TOKEN_VALIDATE, {}, requestOptions);
        return 'valid';
      } catch (lpErr: any) {
        if (lpErr?.status === 404 || lpErr?.code === 'rest_no_route') {
          const me = await HttpClient.get<any>(
            Endpoints.WORDPRESS.CURRENT_USER,
            { context: 'edit' },
            requestOptions
          );
          return me && me.id ? 'valid' : 'invalid';
        }
        throw lpErr;
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        return 'invalid';
      }
      return 'offline';
    }
  }

  /**
   * Validate existing JWT token
   */
  static async validateToken(token?: string): Promise<boolean> {
    return (await this.verifySession(token)) === 'valid';
  }

  /**
   * Best-effort server-side revocation for active TSMB bearer tokens.
   */
  static async revokeToken(token?: string): Promise<void> {
    const activeToken = token || (await HttpClient.getAuthToken());
    if (!isValidSessionTokenFormat(activeToken)) return;
    try {
      await HttpClient.post(
        Endpoints.COMPANION.REVOKE_TOKEN,
        {},
        {
          headers: { Authorization: `Bearer ${activeToken}` },
          skipAuth: true,
          retries: 0,
          suppressUnauthorizedHandler: true,
        }
      );
    } catch {
      // Logout must stay resilient offline or on servers without companion revocation support.
    }
  }

  /**
   * CR-04: Register a new student account directly in LearnPress/WordPress.
   * Succeeds only after server confirmation; never fabricates a local session on network failure.
   */
  static async register(userData: {
    username: string;
    email: string;
    password: string;
    confirm_password?: string;
    phone?: string;
    name?: string;
    first_name?: string;
    last_name?: string;
  }): Promise<any> {
    const nameParts = (userData.name || '').trim().split(/\s+/);
    const firstName = userData.first_name || nameParts[0] || '';
    const lastName = userData.last_name || nameParts.slice(1).join(' ') || '';

    const payload: Record<string, any> = {
      username: userData.username.trim(),
      email: userData.email.trim(),
      password: userData.password,
      confirm_password: userData.confirm_password || userData.password,
    };

    if (firstName) payload.first_name = firstName;
    if (lastName) payload.last_name = lastName;
    if (userData.name) {
      payload.name = userData.name.trim();
      payload.display_name = userData.name.trim();
    }

    if (userData.phone) {
      payload.phone = userData.phone;
      payload.phone_number = userData.phone;
      payload.billing_phone = userData.phone;
      payload._lp_custom_register_form = {
        phone: userData.phone,
        phone_number: userData.phone,
        'Phone Number': userData.phone,
      };
    }

    try {
      try {
        return await HttpClient.post(Endpoints.COMPANION.REGISTER, payload, {
          skipAuth: true,
          timeoutMs: AUTH_MAIL_TIMEOUT_MS,
        });
      } catch (companionErr: any) {
        // Fall back to LearnPress native registration endpoint only if companion route is absent (404/rest_no_route)
        if (companionErr?.status === 404 || companionErr?.code === 'rest_no_route') {
          const fallbackUsername =
            payload.username ||
            `${
              payload.email
                .split('@')[0]
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '') || 'student'
            }${Math.floor(100 + Math.random() * 900)}`;
          return await HttpClient.post(
            Endpoints.LEARNPRESS.TOKEN_REGISTER,
            { ...payload, username: fallbackUsername },
            {
              skipAuth: true,
              timeoutMs: AUTH_MAIL_TIMEOUT_MS,
            }
          );
        }
        throw companionErr;
      }
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      throw err;
    }
  }

  /**
   * Complete email OTP verification after companion registration
   */
  static async verifyRegistrationOtp(
    email: string,
    otp: string
  ): Promise<{
    verified?: boolean;
    token?: string;
    user_id?: string | number;
    username?: string;
    email?: string;
    user_display_name?: string;
  }> {
    try {
      const res = await HttpClient.post<any>(
        Endpoints.COMPANION.VERIFY_REGISTRATION,
        {
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        },
        { skipAuth: true, timeoutMs: AUTH_MAIL_TIMEOUT_MS }
      );
      if (res?.token) {
        HttpClient.setAuthToken(res.token);
      }
      return res;
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      throw err;
    }
  }

  /**
   * Resend email OTP verification code for pending registration
   */
  static async resendRegistrationOtp(email: string): Promise<{
    status?: string;
    code?: number;
    message?: string;
    expires_in?: number;
    dev_verification_otp?: string;
    staging_verification_otp?: string;
  }> {
    try {
      return await HttpClient.post<any>(
        Endpoints.COMPANION.RESEND_REGISTRATION,
        {
          email: email.trim().toLowerCase(),
        },
        { skipAuth: true, timeoutMs: AUTH_MAIL_TIMEOUT_MS }
      );
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      throw err;
    }
  }

  /**
   * Request password reset
   */
  static async resetPassword(email: string): Promise<any> {
    try {
      return await HttpClient.post(
        Endpoints.LEARNPRESS.USER_RESET_PASSWORD,
        { user_login: email.trim() },
        { skipAuth: true, timeoutMs: AUTH_MAIL_TIMEOUT_MS }
      );
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      if (isServerBlockedError(err)) {
        throw new ApiError(
          'Server security check (Cloudflare) is blocking password reset requests. Please reset your password via the website.',
          403,
          'SERVER_BLOCKED',
          err
        );
      }
      if (isPluginUnavailableError(err)) {
        throw new ApiError(
          'Password reset service is not connected on the server. Please reset your password via the website.',
          404,
          'PLUGIN_UNAVAILABLE',
          err
        );
      }
      throw err;
    }
  }

  /**
   * Complete password reset or new user password setup via WordPress REST API and
   * return any fresh session token issued by the companion plugin.
   */
  static async confirmPasswordResetWithSession(
    login: string,
    key: string,
    newPassword: string
  ): Promise<PasswordResetConfirmResult> {
    const cleanLogin = login.trim();
    const cleanKey = key.trim();
    if (!cleanLogin || !cleanKey || !newPassword) {
      throw new Error('Username, verification key, and new password are required.');
    }

    try {
      const res = await HttpClient.post<{
        status?: string;
        code?: number;
        message?: string;
        token?: string;
        user_id?: string | number;
        username?: string;
        email?: string;
        user_display_name?: string;
        roles?: string[];
      }>(
        Endpoints.COMPANION.CONFIRM_PASSWORD_RESET,
        {
          login: cleanLogin,
          key: cleanKey,
          password: newPassword,
        },
        { skipAuth: true, timeoutMs: AUTH_MAIL_TIMEOUT_MS }
      );
      if (isValidSessionTokenFormat(res?.token)) {
        HttpClient.setAuthToken(res.token);
      }
      return {
        success: true,
        token: isValidSessionTokenFormat(res?.token) ? res.token : undefined,
        user_id: res?.user_id,
        username: typeof res?.username === 'string' ? res.username : undefined,
        email: typeof res?.email === 'string' ? res.email : undefined,
        user_display_name:
          typeof res?.user_display_name === 'string' ? res.user_display_name : undefined,
        roles: Array.isArray(res?.roles) ? res.roles : undefined,
      };
    } catch (err: any) {
      if (isTimeoutError(err)) {
        const timeoutDetail = String(err?.message || '').trim();
        throw new ApiError(
          timeoutDetail
            ? `Connection timed out (${timeoutDetail}). Please check your internet connection and try again.`
            : 'Connection timed out while reaching the server. Please check your internet connection and try again.',
          408,
          'REQUEST_TIMEOUT',
          err
        );
      }
      if (isNetworkFailureError(err)) {
        const rawDetail = String(err?.message || '').trim();
        const detail =
          rawDetail && rawDetail !== 'NETWORK_ERROR'
            ? `Could not connect to server: ${rawDetail}`
            : 'Could not connect to server. Please check your internet connection and try again.';
        throw new ApiError(detail, 0, 'NETWORK_ERROR', err);
      }
      if (err?.status === 404 || err?.code === 'rest_no_route') {
        throw new Error(
          'In-app password reset endpoint is unavailable on the server. Please open the password reset link from your email in a browser.'
        );
      }
      const msg = String(err?.message || '');
      if (
        err?.code === 'invalid_reset_key' ||
        err?.code === 'invalidkey' ||
        err?.code === 'expiredkey' ||
        msg.toLowerCase().includes('invalid') ||
        msg.toLowerCase().includes('expired')
      ) {
        throw new Error(
          'This password reset link is invalid or has expired. Please request a new link.'
        );
      }
      throw new Error(
        msg || 'Could not reset password. Please check your reset link and try again.'
      );
    }
  }

  /**
   * Complete password reset or new user password setup via WordPress REST API.
   * Never scrapes HTML login pages or spoofs browser User-Agent headers.
   */
  static async confirmPasswordReset(
    login: string,
    key: string,
    newPassword: string
  ): Promise<boolean> {
    await this.confirmPasswordResetWithSession(login, key, newPassword);
    return true;
  }
}
