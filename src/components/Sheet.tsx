import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Txt';
import { Icon } from './Icon';
import { useKeyboardHeight } from './useKeyboardHeight';
import { colors } from '../theme/colors';

/**
 * Tall bottom sheet ("popup") with a title, an optional back arrow for drilling
 * down (Machines › Pin loaded › Aura › Leg Extension) and a Done button.
 */
export function Sheet({ visible, title, crumb, onBack, onClose, children }: {
  visible: boolean; title: string; crumb?: string; onBack?: () => void; onClose: () => void; children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onBack ?? onClose}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000b' }} onPress={onClose} />
      <View style={{
        position: 'absolute', left: 0, right: 0, top: insets.top + 28, bottom: 0, paddingBottom: keyboard,
        backgroundColor: colors.bg, borderTopLeftRadius: colors.retro ? 0 : 24, borderTopRightRadius: colors.retro ? 0 : 24,
        borderWidth: 1, borderBottomWidth: 0, borderColor: colors.border, overflow: 'hidden',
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
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.text }}>
            <Text style={{ color: colors.bg, fontWeight: '700' }}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Square checkbox: filled white with a black check when on. */
export function CheckBox({ checked, onPress }: { checked: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked }}
      style={{
        width: 28, height: 28, borderRadius: colors.retro ? 0 : 7, alignItems: 'center', justifyContent: 'center',
        backgroundColor: checked ? colors.text : 'transparent', borderWidth: 2, borderColor: checked ? colors.text : colors.textDim,
      }}>
      {checked && <Icon name="check" size={20} color={colors.bg} />}
    </Pressable>
  );
}

/**
 * Row of a checklist: name, a dim line under it (weights, counts), an underlined
 * link ("Edit weight", "Machines") and a checkbox on the right. No pictures.
 */
export function CheckRow({ title, sub, link, onLink, checked, onToggle, children }: {
  title: string; sub?: string; link?: string; onLink?: () => void; checked: boolean; onToggle: () => void; children?: ReactNode;
}) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable style={{ flex: 1, minWidth: 0, gap: 2 }} onPress={onLink ?? onToggle}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
          {!!sub && <Text style={{ color: colors.textDim, fontSize: 14 }} numberOfLines={2}>{sub}</Text>}
          {!!link && <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline', marginTop: 2 }}>{link}</Text>}
        </Pressable>
        <CheckBox checked={checked} onPress={onToggle} />
      </View>
      {children}
    </View>
  );
}

/** Header row on a gym page: title, a summary under it and a chevron; opens a sheet. */
export function OpenRow({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={{ color: colors.textDim, fontSize: 14 }} numberOfLines={2}>{sub}</Text>}
      </View>
      <Icon name="chevron" size={18} color={colors.textDim} />
    </Pressable>
  );
}
