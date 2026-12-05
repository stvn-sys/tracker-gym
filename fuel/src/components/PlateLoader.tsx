import { Pressable, Text, View } from 'react-native';
import { barWeightKg, PLATES_KG, platesPerSide } from '../domain/plates';
import type { Exercise } from '../repo/exercises';
import { colors } from '../theme/colors';
import { styles } from './ui';

/** Plate colors (kg, competition style). */
const PLATE_COLOR: Record<number, string> = { 25: '#E5484D', 20: '#3B82F6', 15: '#EAB308', 10: '#22C55E', 5: '#E5E7EB', 2.5: '#4B5563', 1.25: '#9CA3AF' };
const PLATE_H: Record<number, number> = { 25: 96, 20: 96, 15: 84, 10: 70, 5: 54, 2.5: 42, 1.25: 34 };

/** Does this exercise get the plate loader (bars, smith, plate-loaded machines)? */
export const usesPlates = (e: Exercise) =>
  e.equipment === 'barbell' || e.equipment === 'smith' || (e.equipment === 'machine' && e.machineLoad === 'plate');

/**
 * Visual plate loader (kg): one side of the bar with the plates on it, and
 * − / + per plate. Changing plates sets the weight of the selected set.
 * Sides: both sides are loaded the same; unilateral exercises count one side.
 */
export function PlateLoader({ exercise, weightKg, setLabel, onChange }: {
  exercise: Exercise; weightKg: number | null; setLabel: string; onChange: (kg: number) => void;
}) {
  const start = exercise.startWeightKg ?? (exercise.equipment === 'machine' ? 0 : barWeightKg(exercise.barType));
  const sides = exercise.laterality === 'unilateral' ? 1 : 2;
  // Plates on one side that make up (weight − start) / sides.
  const load = Math.max(0, (weightKg ?? start) - start) / sides;
  const perSide = platesPerSide(start + 2 * load, start, PLATES_KG)?.plates ?? [];
  const counts = new Map<number, number>();
  for (const p of perSide) counts.set(p, (counts.get(p) ?? 0) + 1);
  const total = (list: number[]) => Math.round((start + sides * list.reduce((a, b) => a + b, 0)) * 100) / 100;
  const change = (p: number, d: 1 | -1) => {
    const next = [...perSide];
    if (d > 0) next.push(p);
    else { const i = next.lastIndexOf(p); if (i < 0) return; next.splice(i, 1); }
    onChange(total(next));
  };
  const sorted = [...perSide].sort((a, b) => b - a);

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10, marginTop: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 }}>PLATES · {setLabel.toUpperCase()}</Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '900' }}>{total(perSide)} <Text style={{ fontSize: 13, color: colors.textDim }}>kg</Text></Text>
      </View>

      {/* Bar: sleeve with plates from the collar outwards */}
      <View style={{ height: 104, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 14, height: 30, borderRadius: 3, backgroundColor: '#6B7280' }} />
        {sorted.map((p, i) => (
          <View key={i} style={{ width: p >= 10 ? 16 : 12, height: PLATE_H[p], marginLeft: 2, borderRadius: 3, backgroundColor: PLATE_COLOR[p], alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p === 5 ? '#111' : '#fff', fontSize: 9, fontWeight: '800', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' }}>{p}</Text>
          </View>
        ))}
        <View style={{ flex: 1, height: 12, marginLeft: 2, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: '#9CA3AF' }} />
      </View>
      <Text style={[styles.dim, { fontSize: 12 }]}>
        {exercise.equipment === 'machine' ? `Machine ${start} kg` : `Bar ${start} kg`} + {sides === 2 ? '2 × ' : ''}{Math.round(perSide.reduce((a, b) => a + b, 0) * 100) / 100} kg{sides === 2 ? ' per side' : ''}
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PLATES_KG.map((p) => {
          const n = counts.get(p) ?? 0;
          return (
            <View key={p} style={{ width: '23%', flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surfaceAlt, borderTopWidth: 3, borderTopColor: PLATE_COLOR[p] }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{p}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable onPress={() => change(p, -1)} disabled={!n} hitSlop={6} style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, opacity: n ? 1 : 0.35 }}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>−</Text>
                </Pressable>
                <Text style={{ color: n ? colors.accent : colors.textDim, fontWeight: '800', minWidth: 12, textAlign: 'center' }}>{n}</Text>
                <Pressable onPress={() => change(p, 1)} hitSlop={6} style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>+</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
