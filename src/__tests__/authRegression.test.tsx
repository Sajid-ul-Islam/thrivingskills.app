import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { FeedbackProvider } from '../context/FeedbackContext';
import { HttpClient } from '../services/api/httpClient';
import { AuthService } from '../services/api/authService';
import { SecureStorageService } from '../services/storage/secureStorage';
import { TelemetryService } from '../services/telemetry/telemetryService';
import { SyncQueueManager } from '../services/offline/syncQueue';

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

const AuthTestHarness: React.FC<{
  loginCreds?: { username: string; password: string };
}> = ({ loginCreds = { username: 'user_a', password: 'Password123!' } }) => {
  const { user, token, isAuthenticated, isAuthModalVisible, login, logout } = useAuth();
  return (
    <>
      <Text testID="auth-status">{isAuthenticated ? 'authenticated' : 'signed-out'}</Text>
      <Text testID="auth-user">{user ? `${user.id}:${user.username}` : 'none'}</Text>
      <Text testID="auth-token">{token || 'none'}</Text>
      <Text testID="auth-modal">{isAuthModalVisible ? 'open' : 'closed'}</Text>
      <TouchableOpacity
        testID="btn-login"
        onPress={() => {
          login(loginCreds.username, loginCreds.password).catch(() => {});
        }}
      />
      <TouchableOpacity
        testID="btn-logout"
        onPress={() => {
          logout().catch(() => {});
        }}
      />
    </>
  );
};

function renderAuthHarness(loginCreds?: { username: string; password: string }) {
  return render(
    <FeedbackProvider>
      <AuthProvider>
        <AuthTestHarness loginCreds={loginCreds} />
      </AuthProvider>
    </FeedbackProvider>
  );
}

describe('Authentication Regression Suite', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await SecureStorageService.removeAuthToken();
    HttpClient.setAuthToken(null);
  });

  it('handles repeated logout cleanly and revokes the token only once', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_repeat_token_1',
          user_id: 101,
          user_email: 'user_a@example.com',
          user_display_name: 'User A',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 101,
          slug: 'user_a',
          email: 'user_a@example.com',
          name: 'User A',
          roles: ['subscriber'],
        })
      );

    const revokeSpy = jest.spyOn(AuthService, 'revokeToken').mockResolvedValue(undefined);

    const view = await renderAuthHarness();
    await waitFor(() => expect(view.getByTestId('auth-status').props.children).toBe('signed-out'));

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('authenticated');
      expect(view.getByTestId('auth-token').props.children).toBe('jwt_repeat_token_1');
    });

    // Trigger two rapid consecutive logouts
    await act(async () => {
      fireEvent.press(view.getByTestId('btn-logout'));
      fireEvent.press(view.getByTestId('btn-logout'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('signed-out');
      expect(view.getByTestId('auth-user').props.children).toBe('none');
      expect(view.getByTestId('auth-token').props.children).toBe('none');
      expect(view.getByTestId('auth-modal').props.children).toBe('open');
    });

    expect(revokeSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('jwt_repeat_token_1');
    expect(await HttpClient.getAuthToken()).toBeNull();
  });

  it('clears live auth state even when SecureStore and AsyncStorage fail during logout', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_storage_fail_token',
          user_id: 102,
          user_email: 'user_b@example.com',
          user_display_name: 'User B',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 102,
          slug: 'user_b',
          email: 'user_b@example.com',
          name: 'User B',
          roles: ['subscriber'],
        })
      );

    jest.spyOn(AuthService, 'revokeToken').mockResolvedValue(undefined);
    const captureSpy = jest
      .spyOn(TelemetryService, 'captureException')
      .mockImplementation(() => {});

    const view = await renderAuthHarness({ username: 'user_b', password: 'Password123!' });
    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() =>
      expect(view.getByTestId('auth-status').props.children).toBe('authenticated')
    );

    const removeTokenSpy = jest
      .spyOn(SecureStorageService, 'removeAuthToken')
      .mockRejectedValueOnce(new Error('Keychain locked'));
    const asyncRemoveSpy = jest
      .spyOn(AsyncStorage, 'removeItem')
      .mockRejectedValueOnce(new Error('Disk I/O error'));

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-logout'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('signed-out');
      expect(view.getByTestId('auth-user').props.children).toBe('none');
      expect(view.getByTestId('auth-modal').props.children).toBe('open');
    });

    expect(removeTokenSpy).toHaveBeenCalled();
    expect(asyncRemoveSpy).toHaveBeenCalled();
    expect(await HttpClient.getAuthToken()).toBeNull();
    expect(captureSpy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ operation: 'clear_persisted_session' })
    );
  });

  it('completes offline logout cleanly when token revocation fails with a network error', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_offline_token',
          user_id: 103,
          user_email: 'offline@example.com',
          user_display_name: 'Offline User',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 103,
          slug: 'offline_user',
          email: 'offline@example.com',
          name: 'Offline User',
          roles: ['subscriber'],
        })
      );

    const scopeSpy = jest.spyOn(SyncQueueManager, 'setUserScope');
    const captureSpy = jest
      .spyOn(TelemetryService, 'captureException')
      .mockImplementation(() => {});
    const revokeSpy = jest
      .spyOn(AuthService, 'revokeToken')
      .mockRejectedValueOnce(new Error('Network request failed'));

    const view = await renderAuthHarness({ username: 'offline_user', password: 'Password123!' });
    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() =>
      expect(view.getByTestId('auth-status').props.children).toBe('authenticated')
    );

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-logout'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('signed-out');
      expect(view.getByTestId('auth-modal').props.children).toBe('open');
    });

    expect(revokeSpy).toHaveBeenCalledWith('jwt_offline_token');
    expect(scopeSpy).toHaveBeenLastCalledWith('_guest');
    expect(captureSpy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ operation: 'revoke_token_after_logout' })
    );
  });

  it('switches accounts cleanly across logout -> login without leaking previous user scope or token', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      // User A login
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_account_a',
          user_id: 201,
          user_email: 'a@example.com',
          user_display_name: 'Account A',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 201,
          slug: 'account_a',
          email: 'a@example.com',
          name: 'Account A',
          roles: ['subscriber'],
        })
      )
      // User B login
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_account_b',
          user_id: 202,
          user_email: 'b@example.com',
          user_display_name: 'Account B',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 202,
          slug: 'account_b',
          email: 'b@example.com',
          name: 'Account B',
          roles: ['subscriber'],
        })
      );

    jest.spyOn(AuthService, 'revokeToken').mockResolvedValue(undefined);
    const scopeSpy = jest.spyOn(SyncQueueManager, 'setUserScope');
    const telemetryUserSpy = jest.spyOn(TelemetryService, 'setUser');

    const view = await renderAuthHarness({ username: 'account_a', password: 'Password123!' });
    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-user').props.children).toBe('201:account_a');
      expect(view.getByTestId('auth-token').props.children).toBe('jwt_account_a');
    });

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-logout'));
    });
    await waitFor(() => expect(view.getByTestId('auth-status').props.children).toBe('signed-out'));

    await view.rerender(
      <FeedbackProvider>
        <AuthProvider>
          <AuthTestHarness loginCreds={{ username: 'account_b', password: 'Password123!' }} />
        </AuthProvider>
      </FeedbackProvider>
    );

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('authenticated');
      expect(view.getByTestId('auth-user').props.children).toBe('202:account_b');
      expect(view.getByTestId('auth-token').props.children).toBe('jwt_account_b');
    });

    expect(await HttpClient.getAuthToken()).toBe('jwt_account_b');
    expect(scopeSpy).toHaveBeenLastCalledWith('_u_202');
    expect(telemetryUserSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: '202', username: 'account_b' })
    );
  });

  it('does not block logout when server returns 500 during token revocation', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          token: 'jwt_revoke_500',
          user_id: 301,
          user_email: 'rev500@example.com',
          user_display_name: 'Revoke 500',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          id: 301,
          slug: 'rev500',
          email: 'rev500@example.com',
          name: 'Revoke 500',
          roles: ['subscriber'],
        })
      );

    const captureSpy = jest
      .spyOn(TelemetryService, 'captureException')
      .mockImplementation(() => {});
    jest
      .spyOn(AuthService, 'revokeToken')
      .mockRejectedValueOnce(Object.assign(new Error('HTTP 500'), { status: 500 }));

    const view = await renderAuthHarness({ username: 'rev500', password: 'Password123!' });
    await act(async () => {
      fireEvent.press(view.getByTestId('btn-login'));
    });

    await waitFor(() =>
      expect(view.getByTestId('auth-status').props.children).toBe('authenticated')
    );

    await act(async () => {
      fireEvent.press(view.getByTestId('btn-logout'));
    });

    await waitFor(() => {
      expect(view.getByTestId('auth-status').props.children).toBe('signed-out');
      expect(view.getByTestId('auth-token').props.children).toBe('none');
      expect(view.getByTestId('auth-modal').props.children).toBe('open');
    });

    expect(await SecureStorageService.getAuthToken()).toBeNull();
    expect(captureSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      expect.objectContaining({ operation: 'revoke_token_after_logout' })
    );
  });
});
