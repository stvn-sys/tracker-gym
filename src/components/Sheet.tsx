import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Txt';
import { Icon } from './Icon';
import { useKeyboardHeight } from './useKeyboardHeight';
import { colors } from '../theme/colors';

const native = Platform.OS !== 'web';

/**
 * Tall bottom sheet ("popup") with a title, an optional back arrow for drilling
 * down (Machines › Weight stack › Aura › Leg Extension) and a Done button.
 */
export function Sheet({ visible, title, crumb, onBack, onClose, onClosed, children }: {
  visible: boolean; title: string; crumb?: string; onBack?: () => void; onClose: () => void;
  /** Called after the slide-down animation, when the sheet is gone. */
  onClosed?: () => void; children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const { height } = useWindowDimensions();
  const [v] = useState(() => new Animated.Value(0));
  // Stays mounted while it slides out.
  const [shown, setShown] = useState(visible);
  const [prev, setPrev] = useState(visible);
  if (prev !== visible) { setPrev(visible); if (visible) setShown(true); }
  // Latest onClosed without restarting the animation when the parent re-renders.
  const closedRef = useRef(onClosed);
  useEffect(() => { closedRef.current = onClosed; });
  const visRef = useRef(visible);
  useEffect(() => {
    visRef.current = visible;
    if (visible) Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    else Animated.timing(v, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(({ finished }) => { if (finished && !visRef.current) { setShown(false); closedRef.current?.(); } });
  }, [visible, v]);
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={() => {
      // Android back while typing only closes the keyboard (and saves the field), not the popup.
      if (Keyboard.isVisible()) { Keyboard.dismiss(); return; }
      (onBack ?? onClose)();
    }}>
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000b', opacity: v }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View style={{
        position: 'absolute', left: 0, right: 0, top: insets.top + 28, bottom: 0, paddingBottom: keyboard,
        backgroundColor: colors.bg, borderTopLeftRadius: colors.retro ? 0 : 24, borderTopRightRadius: colors.retro ? 0 : 24,
        borderWidth: 1, borderBottomWidth: 0, borderColor: colors.border, overflow: 'hidden',
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
      }}>
        <View style={{ alignItems: 'center', paddingTop: 8 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10 }}>
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={10} accessibilityLabel="Back" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="back" size={24} color={colors.text} />
            </Pressable>
          ) : <View style={{ width: 4 }} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            {!!crumb && <Text style={{ color: colors.textDim, fontSize: 12 }} numberOfLines={1}>{crumb}</Text>}
            <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 22, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.text }}>
            <Text style={{ textTransform: 'uppercase', color: colors.bg, fontWeight: '700' }}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

/** Header row on a gym page: title, a summary under it and a chevron; opens a sheet. */
export function OpenRow({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={{ color: colors.textDim, fontSize: 14 }} numberOfLines={2}>{sub}</Text>}
      </View>
      <Icon name="chevron" size={18} color={colors.textDim} />
    </Pressable>
  );
}
