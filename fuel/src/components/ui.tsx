import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Txt';
import { colors } from '../theme/colors';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  if (wrap) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {children}
    </ScrollView>
  );
}

export function Button({ label, onPress, variant = 'primary' }: { label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger' }) {
  const bg = variant === 'primary' ? colors.accent : 'transparent';
  const fg = variant === 'primary' ? colors.onAccent : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: bg, borderRadius: colors.retro ? 0 : 6, paddingVertical: colors.mf ? 13 : 14, alignItems: 'center', borderWidth: variant === 'primary' && !colors.retro ? 0 : colors.retro ? 2 : 1, borderColor: variant === 'danger' ? colors.danger : colors.retro ? colors.text : colors.border }}>
      <Text style={{ textTransform: colors.mf ? 'none' : 'uppercase', color: fg, fontWeight: colors.mf ? '600' : '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export const inputStyle = {
  get color() { return colors.text; },
  get backgroundColor() { return colors.retro ? colors.bg : colors.surfaceAlt; },
  get borderRadius() { return colors.retro ? 0 : colors.mf ? 4 : 12; },
  get borderWidth() { return colors.retro ? 1 : 0; },
  get borderColor() { return colors.border; },
  paddingHorizontal: 14, paddingVertical: 12, fontSize: 16,
};

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  card: colors.retro
    ? { backgroundColor: colors.bg, borderRadius: colors.retro ? 0 : 0, padding: 16, borderWidth: 2, borderColor: colors.text }
    : { backgroundColor: colors.surface, borderRadius: colors.mf ? 6 : 18, padding: 16 },
  section: { textTransform: 'uppercase', color: colors.text, fontSize: colors.mf ? 15 : 22, fontWeight: colors.mf ? '700' : '800', marginTop: 10, letterSpacing: colors.retro ? 0 : colors.mf ? 0.6 : -0.3 },
  text: { color: colors.text, fontSize: 16 },
  dim: { color: colors.textDim, fontSize: 14 },
  chip: colors.retro
    ? { paddingHorizontal: 12, paddingVertical: 7, borderRadius: colors.retro ? 0 : 0, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border }
    : { paddingHorizontal: 12, paddingVertical: 7, borderRadius: colors.mf ? 4 : 999, backgroundColor: colors.mf ? colors.border : colors.surfaceAlt },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontWeight: colors.mf ? '500' : '600' },
  chipTextActive: { color: colors.onAccent },
});

/** Styles are rebuilt when the theme changes (colors is updated in place). */
let cache: { key: string; value: ReturnType<typeof makeStyles> } | null = null;
export const styles = new Proxy({} as ReturnType<typeof makeStyles>, {
  get(_, prop: string) {
    const key = colors.bg + colors.accent + colors.mf;
    if (!cache || cache.key !== key) cache = { key, value: makeStyles() };
    return cache.value[prop as keyof ReturnType<typeof makeStyles>];
  },
});

/** Button that stays at the bottom of a page, above the scrolling content. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {children}
    </View>
  );
}
