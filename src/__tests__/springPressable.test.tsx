import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import { SpringPressable } from '../components/common/SpringPressable';

let mockIsDark = false;

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    isDark: mockIsDark,
    colors: mockIsDark
      ? {
          primary: '#FFFFFF',
          accent: '#E34234',
          accentLight: '#450A0A',
          onPrimary: '#102F53',
          onAccent: '#FFFFFF',
        }
      : {
          primary: '#102F53',
          accent: '#E34234',
          accentLight: '#FEE2E2',
          onPrimary: '#FFFFFF',
          onAccent: '#FFFFFF',
        },
  }),
}));

jest.mock('../hooks/useReducedMotion', () => ({
  useReducedMotion: () => true,
}));

jest.mock('../utils/haptics', () => ({
  triggerHaptic: jest.fn(),
}));

describe('SpringPressable', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockIsDark = false;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('flashes Crimson Red (#E34234) immediately on pressIn and resets 240ms after release', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <SpringPressable testID="navy-btn" style={{ backgroundColor: '#102F53' }} onPress={onPress}>
        <Text style={{ color: '#FFFFFF' }}>Explore Courses</Text>
      </SpringPressable>
    );

    const pressable = getByTestId('navy-btn');
    await act(async () => {
      fireEvent(pressable, 'pressIn');
    });

    // Animated.View is the direct child of Pressable
    expect((pressable.children[0] as any).props.style).toEqual(
      expect.objectContaining({ backgroundColor: '#E34234' })
    );

    await act(async () => {
      fireEvent(pressable, 'pressOut');
      fireEvent.press(pressable);
    });
    expect(onPress).toHaveBeenCalledTimes(1);

    // Still flashing before 240ms elapses
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect((pressable.children[0] as any).props.style).toEqual(
      expect.objectContaining({ backgroundColor: '#E34234' })
    );

    // Resets after 240ms
    await act(async () => {
      jest.advanceTimersByTime(50);
    });
    expect((pressable.children[0] as any).props.style).toEqual(
      expect.objectContaining({ backgroundColor: '#102F53' })
    );
  });

  it('overrides dark-mode foreground text color to pure white (#FFFFFF) while flashing', async () => {
    mockIsDark = true;
    const { getByTestId, getByText } = await render(
      <SpringPressable testID="dark-btn" style={{ backgroundColor: '#FFFFFF' }} onPress={jest.fn()}>
        <Text style={{ color: '#102F53' }}>Enroll Now</Text>
      </SpringPressable>
    );

    // Before press: dark-mode primary button uses #102F53 text
    expect(getByText('Enroll Now').props.style).toEqual({ color: '#102F53' });

    await act(async () => {
      fireEvent(getByTestId('dark-btn'), 'pressIn');
    });

    // While flashing: background is #E34234 and text is overridden to #FFFFFF
    expect(getByText('Enroll Now').props.style).toEqual(
      expect.arrayContaining([{ color: '#102F53' }, { color: '#FFFFFF' }])
    );

    await act(async () => {
      fireEvent(getByTestId('dark-btn'), 'pressOut');
      jest.advanceTimersByTime(250);
    });

    // After reset: text returns to #102F53
    expect(getByText('Enroll Now').props.style).toEqual({ color: '#102F53' });
  });

  it('exposes isPressed to render-prop children and respects flashAccent={false}', async () => {
    const { getByTestId, getByText } = await render(
      <SpringPressable testID="hero-card" flashAccent={false} onPress={jest.fn()}>
        {({ isPressed, isFlashing }) => (
          <Text>{`pressed:${isPressed},flashing:${isFlashing}`}</Text>
        )}
      </SpringPressable>
    );

    expect(getByText('pressed:false,flashing:false')).toBeTruthy();

    await act(async () => {
      fireEvent(getByTestId('hero-card'), 'pressIn');
    });
    expect(getByText('pressed:true,flashing:false')).toBeTruthy();

    await act(async () => {
      fireEvent(getByTestId('hero-card'), 'pressOut');
    });
    expect(getByText('pressed:false,flashing:false')).toBeTruthy();
  });

  it('flashes Crimson Red border and subtle red tint on outline/secondary buttons', async () => {
    const { getByTestId } = await render(
      <SpringPressable
        testID="outline-btn"
        style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}
        onPress={jest.fn()}
      >
        <Text style={{ color: '#102F53' }}>Bundle Courses</Text>
      </SpringPressable>
    );

    const pressable = getByTestId('outline-btn');
    await act(async () => {
      fireEvent(pressable, 'pressIn');
    });

    expect((pressable.children[0] as any).props.style).toEqual(
      expect.objectContaining({ borderColor: '#E34234', backgroundColor: '#FEE2E2' })
    );

    await act(async () => {
      fireEvent(pressable, 'pressOut');
      jest.advanceTimersByTime(250);
    });

    expect((pressable.children[0] as any).props.style).toEqual(
      expect.objectContaining({ borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' })
    );
  });
});
