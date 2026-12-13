import { Platform } from 'react-native';
import {
  AUTH_MAIL_TIMEOUT_MS,
  AuthService,
  isJwtTokenExpired,
  isValidSessionTokenFormat,
} from '../services/api/authService';
import { ApiError, HttpClient } from '../services/api/httpClient';
import { Env } from '../config/env';

function makeSignedMockJwt(payload: Record<string, any>): string {
  const encode = (obj: Record<string, any>) =>
    btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig123`;
}

function safeParseBody(raw: string): Record<string, any> {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function mockJsonResponse(data: any, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (k: string) => (k.toLowerCase() === 'content-type' ? 'application/json' : null),
      forEach: () => {},
    },
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

describe('AuthService (with mocked fetch)', () => {
  const originalPlatformOS = Platform.OS;

  beforeEach(async () => {
    jest.clearAllMocks();
    (Platform as { OS: string }).OS = originalPlatformOS;
    HttpClient.setAuthToken(null);
    await Env.setEnvironment('staging');
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalPlatformOS;
  });

  it('logs in via LearnPress JWT token endpoint and fetches WordPress user profile', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_real_token_123',
          user_id: 42,
          user_email: 'learner@staging.thrivingskill.com',
          user_display_name: 'Sadia Rahman',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 42,
          slug: 'sadia',
          email: 'sadia@staging.thrivingskill.com',
          name: 'Sadia Rahman',
          roles: ['subscriber'],
          avatar_urls: { '96': 'https://staging.thrivingskill.com/avatar.png' },
        })
      );

    const user = await AuthService.login('sadia@staging.thrivingskill.com', 'SecurePassword123!');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://staging.thrivingskill.com/wp-json/learnpress/v1/token'
    );
    expect(user.token).toBe('jwt_real_token_123');
    expect(user.displayName).toBe('Sadia Rahman');
    expect(user.roles).toEqual(['subscriber']);
    expect(await HttpClient.getAuthToken()).toBe('jwt_real_token_123');
  });

  it('never creates a fake web session or tsl_web_dev_jwt token on network failure for login or register', async () => {
    (Platform as { OS: string }).OS = 'web';
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(AuthService.login('user@example.com', 'Password1234!')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      status: 0,
    });
    expect(await HttpClient.getAuthToken()).toBeNull();

    await expect(
      AuthService.register({
        username: 'webuser',
        email: 'webuser@example.com',
        password: 'VeryLongPassword1234!',
      })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      status: 0,
    });
    expect(await HttpClient.getAuthToken()).toBeNull();
  });

  it('rejects 4xx and 5xx responses cleanly for login and register without signing in', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;

    // 4xx on login
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        {
          code: '[lp_jwt_auth] incorrect_password',
          message: 'Wrong password',
          data: { status: 403 },
        },
        403
      )
    );
    await expect(AuthService.login('user@example.com', 'wrong')).rejects.toBeInstanceOf(ApiError);
    expect(await HttpClient.getAuthToken()).toBeNull();

    // 5xx on login
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        { code: 'server_error', message: 'Internal Server Error', data: { status: 500 } },
        500
      )
    );
    await expect(AuthService.login('user@example.com', 'pass')).rejects.toMatchObject({
      status: 500,
    });

    // 4xx on register (Companion returns 400 email-exists — must not mask or create session)
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        { code: 'email-exists', message: 'Email already registered', data: { status: 400 } },
        400
      )
    );
    await expect(
      AuthService.register({
        username: 'dupuser',
        email: 'dup@example.com',
        password: 'VeryLongPassword1234!',
      })
    ).rejects.toMatchObject({ status: 400, message: 'Email already registered' });

    // 5xx on register
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ code: 'bad_gateway', message: 'Bad Gateway', data: { status: 502 } }, 502)
    );
    await expect(
      AuthService.register({
        username: 'srvuser',
        email: 'srv@example.com',
        password: 'VeryLongPassword1234!',
      })
    ).rejects.toMatchObject({ status: 502 });
  });

  it('registers via Companion endpoint first and falls back to LearnPress register endpoint on 404', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse(
          { code: 'rest_no_route', message: 'Not found', data: { status: 404 } },
          404
        )
      )
      .mockResolvedValueOnce(mockJsonResponse({ user_id: 88, status: 200 }, 200));

    const res = await AuthService.register({
      username: 'tanvir2026',
      email: 'tanvir@example.com',
      password: 'VeryLongPassword1234!',
      phone: '01712345678',
      name: 'Tanvir Ahmed',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('/thrivingskill/v1/register');
    expect(fetchMock.mock.calls[1][0]).toContain('/learnpress/v1/token/register');

    const sentPayload = safeParseBody(fetchMock.mock.calls[1][1].body);
    expect(sentPayload.first_name).toBe('Tanvir');
    expect(sentPayload.last_name).toBe('Ahmed');
    expect(sentPayload.billing_phone).toBe('01712345678');
    expect(res).toEqual({ user_id: 88, status: 200 });
  });

  it('validates existing token and returns false for invalid or missing tokens', async () => {
    expect(await AuthService.validateToken()).toBe(false);

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce(
      mockJsonResponse({ data: { status: 200 } }, 200)
    );
    expect(await AuthService.validateToken('valid_tok')).toBe(true);

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce(
      mockJsonResponse(
        { code: 'lp_jwt_auth_invalid_token', message: 'Invalid', data: { status: 403 } },
        403
      )
    );
    expect(await AuthService.validateToken('bad_tok')).toBe(false);
  });

  it('confirms password reset via REST API and rejects invalid/expired keys without HTML scraping', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;

    // Success via Companion REST API
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ status: 'success', code: 200, message: 'Password reset' }, 200)
    );
    await expect(
      AuthService.confirmPasswordReset('tanvir', 'validkey123', 'NewPass123456!')
    ).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toContain('/thrivingskill/v1/auth/reset-password/confirm');
    expect(fetchMock.mock.calls[0][0]).not.toContain('/login/?action=resetpass');
    expect(fetchMock.mock.calls[0][1].headers?.['User-Agent']).toBeUndefined();
    expect(safeParseBody(fetchMock.mock.calls[0][1].body)).toEqual({
      login: 'tanvir',
      key: 'validkey123',
      password: 'NewPass123456!',
    });

    // Invalid/expired key error from REST API
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        {
          code: 'invalid_reset_key',
          message: 'This password reset link is invalid or has expired.',
          data: { status: 400 },
        },
        400
      )
    );

    await expect(
      AuthService.confirmPasswordReset('tanvir', 'badkey', 'NewPass123456!')
    ).rejects.toThrow('invalid or has expired');
  });

  it('rejects fabricated ts_session_ tokens and detects locally expired 7-day tsmb JWTs', async () => {
    expect(isValidSessionTokenFormat('ts_session_123')).toBe(false);
    expect(isValidSessionTokenFormat('')).toBe(false);
    expect(isValidSessionTokenFormat('real_jwt_token')).toBe(true);

    const nowSec = Math.floor(Date.now() / 1000);
    const expiredTsmb = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 42,
      iat: nowSec - 700000,
      exp: nowSec - 60,
    });
    const activeTsmb = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 42,
      iat: nowSec,
      exp: nowSec + 604800,
    });

    expect(isJwtTokenExpired(expiredTsmb)).toBe(true);
    expect(isJwtTokenExpired(activeTsmb)).toBe(false);

    const fetchMock = globalThis.fetch as jest.Mock;
    expect(await AuthService.verifySession('ts_session_42')).toBe('invalid');
    expect(await AuthService.verifySession(expiredTsmb)).toBe('invalid');
    expect(fetchMock).not.toHaveBeenCalled();

    // Valid tsmb token verifies against /wp/v2/users/me rather than /learnpress/v1/token/validate
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ id: 42, name: 'Sadia' }, 200));
    expect(await AuthService.verifySession(activeTsmb)).toBe('valid');
    expect(fetchMock.mock.calls[0][0]).toContain('/wp/v2/users/me');

    // Offline network error preserves offline status rather than invalidating a non-expired session
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await AuthService.verifySession(activeTsmb)).toBe('offline');

    // Server 401 returns invalid immediately
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        { code: 'rest_not_logged_in', message: 'Expired', data: { status: 401 } },
        401
      )
    );
    expect(await AuthService.verifySession(activeTsmb)).toBe('invalid');
  });

  it('rejects login responses that omit a valid token', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ user_id: 10 }, 200));

    await expect(AuthService.login('user@example.com', 'Password1234!')).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_TOKEN_RESPONSE',
    });
  });

  it('registers with mandatory unique email and optional username without requiring phone or name', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        success: true,
        pending_verification: true,
        username: 'chosen_learner',
        message: 'Verification code sent.',
      })
    );

    const res = await AuthService.register({
      username: ' chosen_learner ',
      email: ' newlearner@example.com ',
      password: 'Password1234!',
    });

    expect(res.success).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toContain('/thrivingskill/v1/register');
    const body = safeParseBody(fetchMock.mock.calls[0][1].body);
    expect(body.username).toBe('chosen_learner');
    expect(body.email).toBe('newlearner@example.com');
    expect(body.phone).toBeUndefined();
    expect(body.phone_number).toBeUndefined();
    expect(body.billing_phone).toBeUndefined();
    expect(body.name).toBeUndefined();
  });

  it('falls back to LearnPress /token/register when companion register route is absent (404)', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({ code: 'rest_no_route', message: 'No route found' }, 404)
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: makeSignedMockJwt({
            sub: 99,
            exp: Math.floor(Date.now() / 1000) + 3600,
          }),
          user_id: 99,
        })
      );

    const res = await AuthService.register({
      username: 'sajid_wp',
      email: 'sajid_wp@example.com',
      password: 'Password1234!',
    });

    expect(fetchMock.mock.calls[0][0]).toContain('/thrivingskill/v1/register');
    expect(fetchMock.mock.calls[1][0]).toContain('/learnpress/v1/token/register');
    expect(res.user_id).toBe(99);
  });

  it('uses 30s mail timeout, surfaces 503 email delivery failure without LearnPress fallback, and resends email OTP', async () => {
    expect(AUTH_MAIL_TIMEOUT_MS).toBe(30000);
    const fetchMock = globalThis.fetch as jest.Mock;

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(
        {
          code: 'registration_email_delivery_failed',
          message:
            'Verification email could not be sent right now. Please try again shortly or contact support.',
          data: { status: 503 },
        },
        503
      )
    );

    await expect(
      AuthService.register({
        username: 'mailfail_user',
        email: 'mailfail@example.com',
        password: 'Password1234!',
      })
    ).rejects.toMatchObject({
      status: 503,
      code: 'registration_email_delivery_failed',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        status: 'success',
        code: 200,
        message: 'A new verification code has been sent to your email.',
        expires_in: 900,
      })
    );

    const resendRes = await AuthService.resendRegistrationOtp('  MailFail@Example.com ');
    expect(resendRes.status).toBe('success');
    expect(fetchMock.mock.calls[1][0]).toContain('/thrivingskill/v1/resend-registration');
    expect(safeParseBody(fetchMock.mock.calls[1][1].body)).toEqual({
      email: 'mailfail@example.com',
    });
  });

  it('preserves activeToken and suppresses 401 logout when /wp/v2/users/me returns 401 during login', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const unauthorizedListener = jest.fn();
    HttpClient.setUnauthorizedListener(unauthorizedListener);

    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'lp_fresh_jwt_token',
          user_id: 55,
          user_email: 'learner@staging.thrivingskill.com',
          user_display_name: 'Learner 55',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ code: 'rest_cannot_read', data: { status: 401 } }, 401)
      );

    const user = await AuthService.login('learner@staging.thrivingskill.com', 'Password1234!');

    expect(user.token).toBe('lp_fresh_jwt_token');
    expect(unauthorizedListener).not.toHaveBeenCalled();
    expect(await HttpClient.getAuthToken()).toBe('lp_fresh_jwt_token');

    HttpClient.setUnauthorizedListener(null);
  });

  it('returns fresh tsmb session details from confirmPasswordResetWithSession when provided by backend', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const tsmbToken = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 88,
      ver: 2,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 604800,
    });

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        status: 'success',
        code: 200,
        message: 'Password has been reset successfully.',
        token: tsmbToken,
        user_id: 88,
        username: 'tanvir',
        email: 'tanvir@example.com',
        user_display_name: 'Tanvir',
        roles: ['subscriber'],
      })
    );

    const res = await AuthService.confirmPasswordResetWithSession(
      'tanvir',
      'validkey123',
      'NewPass123456!'
    );

    expect(res.token).toBe(tsmbToken);
    expect(res.user_id).toBe(88);
    expect(res.username).toBe('tanvir');
  });
});
