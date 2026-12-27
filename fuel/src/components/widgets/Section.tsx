import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { colors } from '../../theme/colors';
import { styles } from '../ui';
import type { Macros } from '../../domain/meals';
import { Bar } from './common';

/** Section title with an optional link on the right, above its card. */
export function Section({ title, link, onLink, children }: { title: string; link?: string; onLink?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.section, { marginTop: 0 }]}>{title}</Text>
        {link && (
          <Pressable onPress={onLink} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 15 }}>{link}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString();

/** "Protein   40 / 165 g" with a bar. */
export function GoalRow({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: colors.textDim, fontSize: 15 }}>{label}</Text>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{fmt(value)} / {fmt(goal)} {unit}</Text>
      </View>
      <Bar value={goal > 0 ? value / goal : 0} height={6} />
    </View>
  );
}

export function GoalRows({ total, goal }: { total: Macros; goal: Macros }) {
  return (
    <View style={{ gap: 14 }}>
      <GoalRow label="Calories" value={total.calories} goal={goal.calories} unit="kcal" />
      <GoalRow label="Carbs" value={total.carbsG} goal={goal.carbsG} unit="g" />
      <GoalRow label="Protein" value={total.proteinG} goal={goal.proteinG} unit="g" />
      <GoalRow label="Fat" value={total.fatG} goal={goal.fatG} unit="g" />
    </View>
  );
}

/** Calories and macros in numbers, with each macro's share of the energy. */
export function NutritionFacts({ total }: { total: Macros }) {
  const energy = total.carbsG * 4 + total.proteinG * 4 + total.fatG * 9;
  const rows = [
    { label: 'Calories', value: `${fmt(total.calories)} kcal`, share: null },
    { label: 'Carbs', value: `${total.carbsG.toFixed(1)} g`, share: total.carbsG * 4 },
    { label: 'Protein', value: `${total.proteinG.toFixed(1)} g`, share: total.proteinG * 4 },
    { label: 'Fat', value: `${total.fatG.toFixed(1)} g`, share: total.fatG * 9 },
  ];
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
          <Text style={{ color: colors.text, fontSize: 15, flex: 1, fontWeight: i ? '400' : '700' }}>{r.label}</Text>
          {r.share != null && energy > 0 && <Text style={{ color: colors.textDim, fontSize: 13, marginRight: 14 }}>{Math.round((r.share / energy) * 100)}%</Text>}
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: i ? '500' : '700', minWidth: 70, textAlign: 'right' }}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}
