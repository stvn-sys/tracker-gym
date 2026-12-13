import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Txt';
import { platesFromStock } from '../domain/plates';
import { barBaseKg, type Machine } from '../repo/prefs';
import type { Exercise } from '../repo/exercises';
import { colors } from '../theme/colors';
import { mixHex } from '../domain/volume';
import { useGyms } from './useGyms';
import { styles } from './ui';

/** Plate colors (kg, competition style); other sizes are grey. */
const PLATE_COLOR: Record<number, string> = { 25: '#E5484D', 20: '#3B82F6', 15: '#EAB308', 10: '#22C55E', 5: '#E5E7EB', 2.5: '#4B5563', 1.25: '#9CA3AF' };
/** Plate color: competition colors, or shades of the ink in the retro look. */
const plateColor = (kg: number) => (colors.retro ? mixHex(colors.text, colors.bg, Math.max(0, 0.6 - kg / 45)) : PLATE_COLOR[kg] ?? '#6B7280');
const plateH = (kg: number) => Math.max(26, Math.min(96, 30 + kg * 2.7));
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Plates go on one place only: a unilateral exercise, or a plate-loaded machine with one horn. */
export function oneSided(e: Exercise, machines: Machine[]): boolean {
  if (e.laterality === 'unilateral') return true;
  const m = e.equipment === 'machine' && e.machineId ? machines.find((x) => x.id === e.machineId) : undefined;
  return m?.load === 'plate' && m.horns === 1;
}

/** Does this exercise get the plate loader (bars, smith, plate-loaded machines)? */
export const usesPlates = (e: Exercise) =>
  e.equipment === 'barbell' || e.equipment === 'smith' || (e.equipment === 'machine' && e.machineLoad === 'plate');

/**
 * Visual plate loader (kg), using only the plates of the workout's gym (Settings › Gyms).
 * Bars/smith: weight = bar + 2 × plates per side. Plate-loaded machines: just the
 * plates (2 sides). Unilateral exercises are logged per side: weight = plates on one side.
 */
export function PlateLoader({ exercise, weightKg, setLabel, onChange, gymName }: {
  exercise: Exercise; weightKg: number | null; setLabel: string; onChange: (kg: number) => void;
  /** The workout's gym: its bars and plates are used. */
  gymName?: string | null;
}) {
  const prefs = useGyms().forName(gymName);
  const isBar = exercise.equipment === 'barbell' || exercise.equipment === 'smith';
  const unilateral = exercise.laterality === 'unilateral';
  const single = oneSided(exercise, prefs.machines);
  const barKg = isBar && !unilateral ? barBaseKg(exercise, prefs) : 0;
  // Base weight = bar + additional weight (vest, chains, belt…), plates go on top.
  const [extra, setExtra] = useState(0);
  const [bumpers, setBumpers] = useState(false);
  const base = r2(barKg + extra);
  const sides = single ? 1 : 2;
  const mult = single ? 2 : 1;
  const bumperKg = new Set(prefs.bumperInventory.filter((p) => p.pairs > 0).map((p) => p.kg));
  // With bumpers on: bumpers first, normal plates only for the small sizes bumpers don't come in.
  const stock = bumpers
    ? [...prefs.bumperInventory.filter((p) => p.pairs > 0).map((p) => ({ kg: p.kg, max: p.pairs * mult })),
      ...prefs.plateInventory.filter((p) => p.kg < 10 && !bumperKg.has(p.kg)).map((p) => ({ kg: p.kg, max: p.pairs * mult }))]
    : prefs.plateInventory.map((p) => ({ kg: p.kg, max: p.pairs * mult }));
  const isBumper = (kg: number) => bumpers && bumperKg.has(kg);
  const target = Math.max(0, ((weightKg ?? base) - base) / sides);
  const fit = platesFromStock(target, stock);
  const perSide = fit.plates;
  const counts = new Map<number, number>();
  for (const p of perSide) counts.set(p, (counts.get(p) ?? 0) + 1);
  const total = (list: number[]) => r2(base + sides * list.reduce((a, b) => a + b, 0));
  const change = (p: number, d: 1 | -1) => {
    const next = [...perSide];
    if (d > 0) next.push(p);
    else { const i = next.lastIndexOf(p); if (i < 0) return; next.splice(i, 1); }
    onChange(total(next));
  };
  const sizes = [...stock].sort((a, b) => b.kg - a.kg);

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 16, padding: 12, gap: 10, marginTop: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 }}>PLATES · {setLabel.toUpperCase()}</Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '900' }}>{total(perSide)} <Text style={{ fontSize: 13, color: colors.textDim }}>kg{unilateral ? '/side' : ''}</Text></Text>
      </View>

      <View style={{ height: 104, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 14, height: 30, borderRadius: colors.retro ? 0 : 3, backgroundColor: '#6B7280' }} />
        {perSide.map((p, i) => (
          <View key={i} style={{ width: isBumper(p) ? 18 : p >= 10 ? 16 : 12, height: isBumper(p) ? 96 : plateH(p), marginLeft: 2, borderRadius: colors.retro ? 0 : 3,
            backgroundColor: isBumper(p) ? '#1A1A1C' : plateColor(p), borderWidth: isBumper(p) ? 2 : 0, borderColor: plateColor(p), alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: isBumper(p) ? '#fff' : colors.retro ? colors.bg : p === 5 ? '#111' : '#fff', fontSize: 9, fontWeight: '800', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' }}>{p}</Text>
          </View>
        ))}
        <View style={{ flex: 1, height: 12, marginLeft: 2, borderTopRightRadius: colors.retro ? 0 : 4, borderBottomRightRadius: colors.retro ? 0 : 4, backgroundColor: '#9CA3AF' }} />
      </View>
      <Text style={[styles.dim, { fontSize: 12 }]}>
        {isBar && !unilateral ? `Bar ${barKg} kg + ` : ''}{extra ? `${extra} kg extra + ` : ''}{sides === 2 ? '2 × ' : ''}{r2(perSide.reduce((a, b) => a + b, 0))} kg{sides === 2 ? ' per side' : unilateral ? ' on this side' : ' on the horn'}
      </Text>
      {weightKg != null && !fit.exact && (
        <Text style={{ color: colors.danger, fontSize: 12 }}>
          {r2(weightKg)} kg can’t be made with your plates — closest is {total(perSide)} kg. Edit this gym’s plates in Settings › Gyms.
        </Text>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[styles.dim, { fontSize: 12, flex: 1 }]}>Additional</Text>
        <Pressable hitSlop={6} disabled={!extra} onPress={() => setExtra((x) => Math.max(0, r2(x - 2.5)))} style={smallBtn(!extra)}><Text style={{ color: colors.text, fontWeight: '700' }}>−</Text></Pressable>
        <Text style={{ color: extra ? colors.text : colors.textDim, fontWeight: '700', minWidth: 52, textAlign: 'center' }}>{extra} kg</Text>
        <Pressable hitSlop={6} onPress={() => setExtra((x) => r2(x + 2.5))} style={smallBtn(false)}><Text style={{ color: colors.text, fontWeight: '700' }}>+</Text></Pressable>
        {bumperKg.size > 0 && (
          <Pressable onPress={() => setBumpers((b) => !b)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: colors.retro ? 0 : 999, backgroundColor: bumpers ? colors.accent : colors.surfaceAlt }}>
            <Text style={{ color: bumpers ? colors.onAccent : colors.text, fontWeight: '600', fontSize: 13 }}>Bumpers</Text>
          </Pressable>
        )}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {sizes.map(({ kg: p, max }) => {
          const n = counts.get(p) ?? 0;
          return (
            <View key={p} style={{ width: '23%', flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: colors.retro ? 0 : 12, backgroundColor: colors.surfaceAlt, borderTopWidth: 3, borderTopColor: plateColor(p) }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{p}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable onPress={() => change(p, -1)} disabled={!n} hitSlop={6} style={{ width: 24, height: 24, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, opacity: n ? 1 : 0.35 }}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>−</Text>
                </Pressable>
                <Text style={{ color: n ? colors.accent : colors.textDim, fontWeight: '800', minWidth: 12, textAlign: 'center' }}>{n}</Text>
                <Pressable onPress={() => change(p, 1)} disabled={n >= max} hitSlop={6} style={{ width: 24, height: 24, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, opacity: n >= max ? 0.35 : 1 }}>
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

const smallBtn = (off: boolean) => ({
  width: 28, height: 28, borderRadius: colors.retro ? 0 : 14, alignItems: 'center' as const, justifyContent: 'center' as const,
  backgroundColor: colors.surfaceAlt, opacity: off ? 0.35 : 1,
});
