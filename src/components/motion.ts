import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

const native = Platform.OS !== 'web';

/**
 * 0 → 1 when the popup mounts; `leave(done)` animates back to 0 and then calls done
 * (close the popup there, so it animates out before it disappears).
 */
export function useAppear(duration = 220) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v, duration]);
  const leave = useCallback((done: () => void) => {
    Animated.timing(v, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => done());
  }, [v]);
  return { v, leave };
}

/** Styles for the three kinds of motion. */
export const fadeStyle = (v: Animated.Value) => ({ opacity: v });
export const popStyle = (v: Animated.Value) => ({
  opacity: v,
  transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
});
export const slideUpStyle = (v: Animated.Value, distance = 700) => ({
  transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
});
