import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, useWindowDimensions } from 'react-native';
import { usePreventRemove } from 'expo-router';

const native = Platform.OS !== 'web';

/**
 * The running workout grows up out of the mini workout bar when it opens, and
 * shrinks back down into it when you leave (back arrow, back gesture/button).
 * Call `skipNext()` before leaving in another way (discard), which closes it normally.
 */
export function useMinimize() {
  const { height } = useWindowDimensions();
  const [v] = useState(() => new Animated.Value(0)); // 0 = in the bar, 1 = full screen
  const skip = useRef(false);

  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v]);

  const [prevent, setPrevent] = useState(true);
  usePreventRemove(prevent, ({ data, repeat }) => {
    const t = data.action.type;
    setPrevent(false);
    if (skip.current || (t !== 'GO_BACK' && t !== 'POP')) { repeat(); return; }
    skip.current = true;
    Animated.timing(v, { toValue: 0, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => repeat());
  });

  const style = {
    flex: 1,
    overflow: 'hidden' as const,
    opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
    borderRadius: v.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }),
    transform: [
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [height * 0.44, 0] }) },
      { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
      { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.08, 1] }) },
    ],
  };
  return { style, skipNext: () => { skip.current = true; } };
}
