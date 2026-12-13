import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from './Txt';
import { fitStack } from '../domain/stack';
import { toDisplay } from '../domain/units';
import type { Exercise } from '../repo/exercises';
import type { Machine } from '../repo/prefs';
import { colors } from '../theme/colors';
import { styles } from './ui';
import { useGyms } from './useGyms';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** The pin-loaded machine of an exercise at a gym (null when none or no stack). */
export function stackMachine(e: Exercise, machines: Machine[]): Machine | null {
  const m = e.machineId ? machines.find((x) => x.id === e.machineId) : null;
  return m && m.load !== 'plate' && m.stackKg.length ? m : null;
}

/** "Pin at 45 kg (+1.25)" for the number pad hint. */
export function stackHint(weightKg: number, m: Machine) {
  const f = fitStack(weightKg, m.stackKg, m.miniPlatesKg);
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const pin = f.pinKg == null ? '–' : `${r2(toDisplay(f.pinKg, m.unit))} ${u}`;
  const minis = f.minis.length ? ` (+${f.minis.map((x) => r2(toDisplay(x, m.unit))).join(' +')})` : '';
  return `Pin at ${pin}${minis}${f.exact ? '' : ' · not exact on this stack'}`;
}

/**
 * Weight stack of a pin-loaded machine: every plate with its label, the pin at the
 * set's weight, tap a plate to move the pin; mini plates toggle on top.
 */
export function StackLoader({ exercise, weightKg, setLabel, onChange, gymName }: {
  exercise: Exercise; weightKg: number | null; setLabel: string; onChange: (kg: number) => void; gymName?: string | null;
}) {
  const machines = useGyms().forName(gymName).machines;
  // Starts collapsed: only the plates around the pin; tap to see the whole stack.
  const [open, setOpen] = useState(false);
  const m = stackMachine(exercise, machines);
  if (!m) return null;
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const steps = [...m.stackKg].sort((a, b) => a - b);
  // No weight yet: no pin until you pick a plate.
  const fit = weightKg == null ? { pinKg: null, minis: [] as number[], totalKg: 0, exact: true } : fitStack(weightKg, steps, m.miniPlatesKg);
  const total = (pin: number, minis: number[]) => r2(pin + minis.reduce((a, b) => a + b, 0));
  return (
    <View style={{ borderWidth: colors.retro ? 2 : 0, borderColor: colors.text, backgroundColor: colors.retro ? colors.bg : colors.surface, borderRadius: colors.retro ? 0 : 16, padding: 12, gap: 10, marginTop: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: colors.textDim, fontSize: 12, letterSpacing: 0.5 }}>STACK · {setLabel.toUpperCase()}</Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '900' }}>{weightKg == null ? '–' : r2(toDisplay(fit.totalKg, m.unit))} <Text style={{ fontSize: 13, color: colors.textDim }}>{u}</Text></Text>
      </View>
      <ScrollView style={{ maxHeight: open ? 280 : undefined }} nestedScrollEnabled scrollEnabled={open}>
        {(() => {
          if (open || steps.length <= 5) return steps;
          const i = fit.pinKg == null ? 0 : Math.max(0, steps.indexOf(fit.pinKg));
          const from = Math.max(0, Math.min(i - 2, steps.length - 5));
          return steps.slice(from, from + 5);
        })().map((kg) => {
          const pin = fit.pinKg === kg;
          const lifted = fit.pinKg != null && kg <= fit.pinKg;
          return (
            <Pressable key={kg} onPress={() => onChange(total(kg, fit.minis))}
              style={{ flexDirection: 'row', alignItems: 'center', height: 24, marginBottom: 2, paddingHorizontal: 10,
                borderWidth: 1, borderColor: lifted ? colors.text : colors.border, backgroundColor: pin ? colors.text : 'transparent' }}>
              <Text style={{ color: pin ? colors.bg : lifted ? colors.text : colors.textDim, fontSize: 13, width: 70 }}>{r2(toDisplay(kg, m.unit))} {u.toUpperCase()}</Text>
              {pin && <Text style={{ color: colors.bg, fontSize: 12, marginLeft: 'auto', letterSpacing: 0.5 }}>◀ PIN</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
      {steps.length > 5 && (
        <Pressable onPress={() => setOpen((o) => !o)} hitSlop={6} style={{ alignItems: 'center', paddingVertical: 2 }}>
          <Text style={{ color: colors.textDim, fontSize: 12, letterSpacing: 0.5 }}>{open ? 'SHOW LESS ▴' : `SHOW FULL STACK (${steps.length}) ▾`}</Text>
        </Pressable>
      )}
      {m.miniPlatesKg.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={styles.dim}>Mini plates</Text>
          {[...m.miniPlatesKg].sort((a, b) => a - b).map((mk) => {
            const on = fit.minis.includes(mk);
            return (
              <Pressable key={mk} onPress={() => onChange(total(fit.pinKg ?? steps[0], on ? fit.minis.filter((x) => x !== mk) : [...fit.minis, mk]))}
                style={{ paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: colors.text, backgroundColor: on ? colors.text : 'transparent', borderRadius: colors.retro ? 0 : 8 }}>
                <Text style={{ color: on ? colors.bg : colors.text, fontSize: 13 }}>+{r2(toDisplay(mk, m.unit))}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {weightKg != null && !fit.exact && (
        <Text style={{ color: colors.textDim, fontSize: 12 }}>{r2(toDisplay(weightKg, m.unit))} {u} isn’t on this stack — closest is {r2(toDisplay(fit.totalKg, m.unit))} {u}.</Text>
      )}
    </View>
  );
}
