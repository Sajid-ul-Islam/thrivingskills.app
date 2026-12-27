import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SecureStorageService } from '../services/storage/secureStorage';
import { BrandDrawer } from '../components/common/BrandDrawer';
import { ThemeProvider } from '../context/ThemeContext';
import { LanguageProvider } from '../context/LanguageContext';
import { NetworkProvider } from '../context/NetworkContext';
import { FeedbackProvider } from '../context/FeedbackContext';
import { AuthProvider } from '../context/AuthContext';
import { GamificationProvider } from '../context/GamificationContext';
import { SaaSProvider } from '../context/SaaSContext';
import { LearningProvider } from '../context/LearningContext';
import { YouTubeProvider } from '../context/YouTubeContext';
import { ModalProvider } from '../context/ModalContext';
import { AppModalHost } from '../components/common/AppModalHost';

jest.mock('react-native-safe-area-context', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const insets = { top: 24, right: 0, bottom: 16, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const SafeAreaInsetsContext = ReactActual.createContext(insets);
  return {
    SafeAreaProvider: ({ children }: any) =>
      ReactActual.createElement(
        SafeAreaInsetsContext.Provider,
        { value: insets },
        ReactActual.createElement(View, { style: { flex: 1 } }, children)
      ),
    SafeAreaView: ({ children, style }: any) =>
      ReactActual.createElement(View, { style }, children),
    SafeAreaInsetsContext,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

jest.mock('react-native-webview', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    WebView: ReactActual.forwardRef((props: any, _ref: any) =>
      ReactActual.createElement(View, { testID: 'mock-webview', ...props })
    ),
  };
});

jest.mock('react-native-youtube-iframe', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: (props: any) => ReactActual.createElement(View, { testID: 'mock-yt', ...props }),
  };
});

jest.mock('expo-notifications', () => ({
  __esModule: true,
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-updates', () => ({
  isEnabled: false,
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(async () => ({ isNew: false })),
  reloadAsync: jest.fn(async () => undefined),
}));

function makeSignedMockJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature_stub`;
}

function makeJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null),
    },
    text: async () => JSON.stringify(body),
    json: async () => body,
  } as unknown as Response;
}

describe('Full App Logout UI Transition (Android Fabric Modal Race Regression)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('tears down ModernPopup native Modal before logout and presents in-surface AuthModal login with visible toast', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const activeToken = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 501,
      iat: nowSec,
      exp: nowSec + 604800,
    });

    await AsyncStorage.setItem(
      '@thrivingskill_auth_user',
      JSON.stringify({
        id: 501,
        username: 'student_qa',
        email: 'student_qa@example.com',
        displayName: 'Student QA',
        roles: ['subscriber'],
      })
    );
    await SecureStorageService.setAuthToken(activeToken);

    (globalThis.fetch as jest.Mock).mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/wp/v2/users/me')) {
        return makeJsonResponse(
          {
            id: 501,
            slug: 'student_qa',
            name: 'Student QA',
            email: 'student_qa@example.com',
            roles: ['subscriber'],
          },
          200
        );
      }
      if (url.includes('/revoke-token') || url.includes('/auth/logout')) {
        return makeJsonResponse({ status: 'success', revoked: true }, 200);
      }
      return makeJsonResponse([], 200);
    });

    const App = require('../../App').default;
    const errorSpy = jest.spyOn(console, 'error');

    const view = await render(<App />);

    await waitFor(() => {
      expect(view.getByText('Get Started')).toBeTruthy();
    });

    await fireEvent.press(view.getByText('Get Started'));

    await waitFor(() => {
      expect(view.getByLabelText('Profile')).toBeTruthy();
    });
    await fireEvent.press(view.getByLabelText('Profile'));

    await waitFor(() => {
      expect(view.getByText('Student Profile')).toBeTruthy();
      expect(view.getByLabelText('Sign Out')).toBeTruthy();
    });

    // Tap Sign Out row -> opens ModernPopup ("Sign out of this device?")
    await fireEvent.press(view.getByLabelText('Sign Out'));

    await waitFor(() => {
      expect(view.getByText('Sign out of this device?')).toBeTruthy();
    });

    // Confirm Sign Out inside ModernPopup
    const signOutButtons = view.getAllByLabelText('Sign Out');
    const confirmPopupBtn = signOutButtons[signOutButtons.length - 1];
    await fireEvent.press(confirmPopupBtn);

    // ModernPopup native Modal must be torn down while in-surface AuthModal & toast render cleanly
    await waitFor(() => {
      expect(view.queryByText('Sign out of this device?')).toBeNull();
      expect(view.getByTestId('auth-modal-overlay')).toBeTruthy();
      expect(view.getByText('Welcome Back, Professional')).toBeTruthy();
      expect(view.getByText('Sign In with Credentials')).toBeTruthy();
      expect(
        view.getByText('Signed out successfully', { includeHiddenElements: true })
      ).toBeTruthy();
    });

    const boundaryErrors = errorSpy.mock.calls.filter((args) =>
      String(args[0] || '').includes('AppErrorBoundary')
    );
    expect(boundaryErrors).toHaveLength(0);

    errorSpy.mockRestore();
    await view.unmount();
  });

  it('resets authInitialMode back to login on logout after an initial Get Started -> Sign In session', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const activeToken = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 502,
      iat: nowSec,
      exp: nowSec + 604800,
    });

    (globalThis.fetch as jest.Mock).mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/learnpress/v1/token')) {
        return makeJsonResponse(
          {
            token: activeToken,
            user_id: 502,
            user_login: 'flow_student',
            user_email: 'flow_student@example.com',
            user_display_name: 'Flow Student',
          },
          200
        );
      }
      if (url.includes('/wp/v2/users/me')) {
        return makeJsonResponse(
          {
            id: 502,
            slug: 'flow_student',
            name: 'Flow Student',
            email: 'flow_student@example.com',
            roles: ['subscriber'],
          },
          200
        );
      }
      if (url.includes('/revoke-token') || url.includes('/auth/logout')) {
        return makeJsonResponse({ status: 'success', revoked: true }, 200);
      }
      return makeJsonResponse([], 200);
    });

    const App = require('../../App').default;
    const view = await render(<App />);

    // First launch unauthenticated: tap "Get Started" (which sets authInitialMode to 'register')
    await waitFor(() => {
      expect(view.getByText('Get Started')).toBeTruthy();
    });
    await fireEvent.press(view.getByText('Get Started'));

    await waitFor(() => {
      expect(view.getByText('Create Your Free Account')).toBeTruthy();
    });

    // Switch to Sign In tab and log in
    await fireEvent.press(view.getAllByText('Sign In')[0]);
    await waitFor(() => {
      expect(view.getByPlaceholderText('e.g. user@thrivingskill.com or username')).toBeTruthy();
    });

    await fireEvent.changeText(
      view.getByPlaceholderText('e.g. user@thrivingskill.com or username'),
      'flow_student'
    );
    await fireEvent.changeText(view.getByPlaceholderText('Enter your password'), 'ValidPass1234!');
    await fireEvent.press(view.getByText('Sign In with Credentials'));

    await waitFor(() => {
      expect(view.queryByTestId('auth-modal-overlay')).toBeNull();
    });

    // Navigate to Profile and tap Sign Out
    await fireEvent.press(view.getByLabelText('Profile'));
    await waitFor(() => {
      expect(view.getByLabelText('Sign Out')).toBeTruthy();
    });
    await fireEvent.press(view.getByLabelText('Sign Out'));

    await waitFor(() => {
      expect(view.getByText('Sign out of this device?')).toBeTruthy();
    });

    const signOutButtons = view.getAllByLabelText('Sign Out');
    await fireEvent.press(signOutButtons[signOutButtons.length - 1]);

    // AuthModal must open in 'login' mode ("Welcome Back, Professional"), NOT 'register'
    await waitFor(() => {
      expect(view.queryByText('Sign out of this device?')).toBeNull();
      expect(view.getByTestId('auth-modal-overlay')).toBeTruthy();
      expect(view.getByText('Welcome Back, Professional')).toBeTruthy();
    });

    await view.unmount();
  });

  it('unmounts BrandDrawer native Modal cleanly before running logout and opening AuthModal', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const activeToken = makeSignedMockJwt({
      iss: 'tsmb',
      sub: 503,
      iat: nowSec,
      exp: nowSec + 604800,
    });

    await AsyncStorage.setItem(
      '@thrivingskill_auth_user',
      JSON.stringify({
        id: 503,
        username: 'drawer_student',
        email: 'drawer_student@example.com',
        displayName: 'Drawer Student',
        roles: ['subscriber'],
      })
    );
    await SecureStorageService.setAuthToken(activeToken);

    (globalThis.fetch as jest.Mock).mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/wp/v2/users/me')) {
        return makeJsonResponse(
          {
            id: 503,
            slug: 'drawer_student',
            name: 'Drawer Student',
            email: 'drawer_student@example.com',
            roles: ['subscriber'],
          },
          200
        );
      }
      if (url.includes('/revoke-token') || url.includes('/auth/logout')) {
        return makeJsonResponse({ status: 'success', revoked: true }, 200);
      }
      return makeJsonResponse([], 200);
    });

    const onCloseDrawer = jest.fn();
    const view = await render(
      <ThemeProvider>
        <LanguageProvider>
          <NetworkProvider>
            <FeedbackProvider>
              <AuthProvider>
                <GamificationProvider>
                  <SaaSProvider>
                    <LearningProvider>
                      <YouTubeProvider>
                        <ModalProvider>
                          <BrandDrawer
                            visible={true}
                            onClose={onCloseDrawer}
                            onNavigateTab={jest.fn()}
                          />
                          <AppModalHost
                            onNavigateTab={jest.fn()}
                            onNavigateToCourse={jest.fn()}
                            onOpenYouTube={jest.fn()}
                          />
                        </ModalProvider>
                      </YouTubeProvider>
                    </LearningProvider>
                  </SaaSProvider>
                </GamificationProvider>
              </AuthProvider>
            </FeedbackProvider>
          </NetworkProvider>
        </LanguageProvider>
      </ThemeProvider>
    );

    // Dismiss BrandSplashScreen once restored session finishes loading
    await waitFor(() => {
      expect(view.getByText('Get Started')).toBeTruthy();
    });
    await fireEvent.press(view.getByText('Get Started'));

    await waitFor(() => {
      expect(view.getByLabelText('Sign Out')).toBeTruthy();
      expect(view.queryAllByLabelText('Close Drawer').length).toBeGreaterThan(0);
    });

    await fireEvent.press(view.getByLabelText('Sign Out'));

    await waitFor(() => {
      expect(onCloseDrawer).toHaveBeenCalled();
      expect(view.queryAllByLabelText('Close Drawer')).toHaveLength(0);
      expect(view.getByTestId('auth-modal-overlay')).toBeTruthy();
      expect(view.getByText('Welcome Back, Professional')).toBeTruthy();
    });

    await view.unmount();
  });
});
