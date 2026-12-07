import { Pressable, View } from 'react-native';
import { Text } from './Txt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

/** RIR chip colors: red (to failure) → green → blue (easy). Index = RIR, 5 means 5+. */
export const RIR_COLORS = ['#E5484D', '#F76B15', '#F5B400', '#C2C93B', '#3DDC97', '#4FA8FF'];
/** RIR color; the retro look uses the ink for every RIR. */
export const rirColor = (i: number) => (colors.retro ? colors.text : RIR_COLORS[i]);

interface Props {
  field: 'weight' | 'reps';
  rir: number | null;
  onKey: (key: string) => void;
  onRir: (rir: number | null) => void;
  onDone: () => void;
  /** Weight-only quick steps, e.g. [{label:'+2', delta: 2}]. */
  steps?: { label: string; deltaKg: number }[];
  onStep?: (deltaKg: number) => void;
  /** Short line shown above the keys, e.g. the plates for the typed weight. */
  hint?: string | null;
  /** − / + keys: one increment (weight) or one rep. */
  onAdjust?: (dir: -1 | 1) => void;
  /** Hide the pad. */
  onClose?: () => void;
}

export function NumPad({ field, rir, onKey, onRir, onDone, steps, onStep, hint, onAdjust, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', field === 'weight' ? '.' : '', '0', '⌫'];
  return (
    // Extra space under the keys (safe area + about one row) so the bottom row isn't
    // right above the gesture bar.
    <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, padding: 10, paddingBottom: insets.bottom + 40, gap: 8 }}>
      {hint ? <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>{hint}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ color: colors.textDim, fontSize: 12, width: 28 }}>RIR</Text>
        {RIR_COLORS.map((_, i) => rirColor(i)).map((c, i) => (
          <Pressable
            key={i}
            onPress={() => onRir(rir === i ? null : i)}
            style={{
              flex: 1, height: 34, borderRadius: colors.retro ? 0 : 17, alignItems: 'center', justifyContent: 'center',
              backgroundColor: rir === i ? c : 'transparent', borderWidth: 2, borderColor: c,
            }}
          >
            <Text style={{ color: rir === i ? colors.onAccent : c, fontWeight: '800' }}>{i === 5 ? '5+' : i}</Text>
          </Pressable>
        ))}
      </View>
      {field === 'weight' && steps && steps.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {steps.map((s) => (
            <Pressable key={s.label} onPress={() => onStep?.(s.deltaKg)} style={stepBtn()}>
              <Text style={{ color: s.deltaKg < 0 ? colors.textDim : colors.accent, fontWeight: '700' }}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 3, flexDirection: 'row', flexWrap: 'wrap', gap: colors.mf ? 6 : 0 }}>
          {keys.map((k, i) => (
            <Pressable key={i} disabled={!k} onPress={() => onKey(k)}
              style={({ pressed }) => ({ width: colors.mf ? '31.6%' : '33.33%', height: 52, alignItems: 'center', justifyContent: 'center',
                borderRadius: colors.mf ? 14 : 0, backgroundColor: colors.mf && k ? (pressed ? colors.border : colors.surfaceAlt) : 'transparent' })}>
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: colors.mf ? '500' : '400' }}>{k}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          {onClose && (
            <Pressable onPress={onClose} accessibilityLabel="Hide keypad" style={sideKey()}>
              <Text style={{ color: colors.text, fontSize: 18 }}>⌄</Text>
            </Pressable>
          )}
          {onAdjust && (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={() => onAdjust(-1)} style={[sideKey(), { flex: 1 }]}><Text style={{ color: colors.text, fontSize: 20 }}>−</Text></Pressable>
              <Pressable onPress={() => onAdjust(1)} style={[sideKey(), { flex: 1 }]}><Text style={{ color: colors.text, fontSize: 20 }}>+</Text></Pressable>
            </View>
          )}
          <Pressable onPress={onDone} accessibilityLabel={field === 'weight' ? 'Next' : 'Done'}
            style={{ flex: 1, minHeight: 52, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.onAccent, fontSize: colors.mf ? 24 : 16, fontWeight: '700' }}>{colors.mf ? (field === 'weight' ? '→' : '✓') : field === 'weight' ? 'Next' : 'Done'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const sideKey = () => ({
  height: 52, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
} as const);

const stepBtn = () => ({
  flex: 1, height: 36, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
  borderWidth: 1, borderColor: colors.border,
} as const);
