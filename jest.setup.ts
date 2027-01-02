// Jest test environment setup — prevents unmocked network calls in CI
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => (mockStorage.has(key) ? mockStorage.get(key)! : null)),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage.set(key, String(value));
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStorage.delete(key);
    }),
    clear: jest.fn(async () => {
      mockStorage.clear();
    }),
    getAllKeys: jest.fn(async () => Array.from(mockStorage.keys())),
    multiGet: jest.fn(async (keys: string[]) => keys.map((k) => [k, mockStorage.get(k) ?? null])),
    multiSet: jest.fn(async (pairs: [string, string][]) => {
      pairs.forEach(([k, v]) => mockStorage.set(k, String(v)));
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach((k) => mockStorage.delete(k));
    }),
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

jest.mock(
  'expo-haptics',
  () => ({
    impactAsync: jest.fn(async () => undefined),
    notificationAsync: jest.fn(async () => undefined),
    selectionAsync: jest.fn(async () => undefined),
    ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  }),
  { virtual: true }
);

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  wrap: jest.fn((Component: any) => Component),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
}));

jest.mock('expo-image', () => {
  const React = require('react');
  const { Image: RNImage, ImageBackground: RNImageBackground } = require('react-native');

  const ExpoImageMock = React.forwardRef((props: any, ref: any) =>
    React.createElement(RNImage, { ...props, ref })
  );
  ExpoImageMock.displayName = 'ExpoImageMock';
  ExpoImageMock.prefetch = jest.fn(async () => true);
  ExpoImageMock.clearDiskCache = jest.fn(async () => true);
  ExpoImageMock.clearMemoryCache = jest.fn(async () => true);

  const ExpoImageBackgroundMock = React.forwardRef((props: any, ref: any) =>
    React.createElement(RNImageBackground, { ...props, ref })
  );
  ExpoImageBackgroundMock.displayName = 'ExpoImageBackgroundMock';

  return {
    __esModule: true,
    Image: ExpoImageMock,
    ImageBackground: ExpoImageBackgroundMock,
  };
});

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: any[]) => any, ...args: any[]) => {
    if (typeof fn === 'function') fn(...args);
  },
}));

jest.mock('@expo/ui', () => {
  const React = require('react');
  const { View, Switch: RNSwitch, Modal: RNModal } = require('react-native');

  return {
    __esModule: true,
    Host: ({ children, style, accessibilityLabel, testID }: any) =>
      React.createElement(View, { style, accessibilityLabel, testID }, children),
    Switch: ({ value, onValueChange, disabled, testID }: any) =>
      React.createElement(RNSwitch, { value, onValueChange, disabled, testID }),
    BottomSheet: ({ isPresented, onDismiss, children, testID }: any) =>
      isPresented
        ? React.createElement(
            RNModal,
            { visible: true, transparent: true, onRequestClose: onDismiss, testID },
            children
          )
        : null,
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, Image, ScrollView, StyleSheet } = require('react-native');

  const AnimatedView = React.forwardRef((props: any, ref: any) =>
    React.createElement(View, {
      ...props,
      style: Array.isArray(props.style) ? StyleSheet.flatten(props.style) : props.style,
      ref,
    })
  );
  AnimatedView.displayName = 'ReanimatedViewMock';

  const AnimatedText = React.forwardRef((props: any, ref: any) =>
    React.createElement(Text, { ...props, ref })
  );
  AnimatedText.displayName = 'ReanimatedTextMock';

  const AnimatedImage = React.forwardRef((props: any, ref: any) =>
    React.createElement(Image, { ...props, ref })
  );
  AnimatedImage.displayName = 'ReanimatedImageMock';

  const AnimatedScrollView = React.forwardRef((props: any, ref: any) =>
    React.createElement(ScrollView, { ...props, ref })
  );
  AnimatedScrollView.displayName = 'ReanimatedScrollViewMock';

  return {
    __esModule: true,
    default: {
      View: AnimatedView,
      Text: AnimatedText,
      Image: AnimatedImage,
      ScrollView: AnimatedScrollView,
      createAnimatedComponent: (Component: any) => Component,
    },
    View: AnimatedView,
    Text: AnimatedText,
    Image: AnimatedImage,
    ScrollView: AnimatedScrollView,
    useSharedValue: (initial: any) => {
      const ref = React.useRef(null);
      if (!ref.current) {
        const sv: any = { value: initial };
        sv.get = () => sv.value;
        sv.set = (next: any) => {
          sv.value = typeof next === 'function' ? next(sv.value) : next;
        };
        ref.current = sv;
      }
      return ref.current;
    },
    useReducedMotion: () => false,
    useAnimatedStyle: (updater: () => any) => updater(),
    withDelay: (_delayMs: number, value: any) => value,
    withTiming: (toValue: any, _config?: any, callback?: (finished?: boolean) => void) => {
      if (callback) callback(true);
      return toValue;
    },
    withSpring: (toValue: any, _config?: any, callback?: (finished?: boolean) => void) => {
      if (callback) callback(true);
      return toValue;
    },
    withSequence: (...values: any[]) => values[values.length - 1],
    withRepeat: (value: any) => value,
    cancelAnimation: jest.fn(),
    interpolate: (value: number, inputRange: number[], outputRange: number[]) => {
      if (!inputRange || inputRange.length < 2) return outputRange[0] ?? 0;
      if (value <= inputRange[0]) return outputRange[0];
      const last = inputRange.length - 1;
      if (value >= inputRange[last]) return outputRange[last];
      for (let i = 0; i < last; i += 1) {
        if (value >= inputRange[i] && value <= inputRange[i + 1]) {
          const ratio = (value - inputRange[i]) / Math.max(1e-6, inputRange[i + 1] - inputRange[i]);
          return outputRange[i] + ratio * (outputRange[i + 1] - outputRange[i]);
        }
      }
      return outputRange[0];
    },
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
    Easing: {
      linear: (t: number) => t,
      cubic: (t: number) => t * t * t,
      sin: (t: number) => Math.sin((t * Math.PI) / 2),
      out: (fn: (t: number) => number) => fn,
      in: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      bezier: () => (t: number) => t,
    },
    runOnJS: (fn: (...args: any[]) => any) => fn,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');

  const createMockGesture = () => {
    const gesture: any = {
      activeOffsetY: () => gesture,
      activeOffsetX: () => gesture,
      failOffsetX: () => gesture,
      failOffsetY: () => gesture,
      minDistance: () => gesture,
      maxDuration: () => gesture,
      numberOfTaps: () => gesture,
      onStart: () => gesture,
      onBegin: () => gesture,
      onUpdate: () => gesture,
      onChange: () => gesture,
      onEnd: () => gesture,
      onFinalize: () => gesture,
      enabled: () => gesture,
      runOnJS: () => gesture,
    };
    return gesture;
  };

  return {
    GestureHandlerRootView: ({ children, ...props }: any) =>
      React.createElement(View, props, children),
    GestureDetector: ({ children }: any) => children,
    Gesture: {
      Pan: createMockGesture,
      Tap: createMockGesture,
      Simultaneous: (..._gestures: any[]) => createMockGesture(),
      Exclusive: (..._gestures: any[]) => createMockGesture(),
      Race: (..._gestures: any[]) => createMockGesture(),
    },
  };
});

jest.mock('react-native-keyboard-controller', () => {
  const { KeyboardAvoidingView, ScrollView } = require('react-native');
  const defaultState = {
    isVisible: false,
    height: 0,
    duration: 0,
    timestamp: 0,
    target: -1,
    type: 'default',
    appearance: 'default',
  };
  return {
    __esModule: true,
    KeyboardProvider: ({ children }: any) => children,
    KeyboardAvoidingView,
    KeyboardAwareScrollView: ScrollView,
    useKeyboardState: (selector?: (state: typeof defaultState) => any) =>
      selector ? selector(defaultState) : defaultState,
    KeyboardController: {
      dismiss: jest.fn(),
      setFocusTo: jest.fn(),
    },
  };
});

// Default global fetch guard: fail loudly if any test forgets to mock fetch
globalThis.fetch = jest.fn(() =>
  Promise.reject(new Error('Unmocked network request attempted during Jest unit tests'))
) as unknown as typeof fetch;

beforeEach(() => {
  mockStorage.clear();
});
