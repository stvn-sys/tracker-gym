import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from '../Txt';
import { showAlert } from '../Dialog';
import { bottlesToGoal, waterGlasses } from '../../domain/meals';
import { getGoals } from '../../repo/kv';
import { addBottle, deleteBottle, listBottles, logWater, undoWater, waterOn } from '../../repo/water';
import { colors } from '../../theme/colors';
import { EntryModal, num } from '../EntryModal';
import { Card } from '../ui';
import { useLoad } from './common';
import { Section } from './Section';

const fmtMl = (ml: number) => (ml >= 1000 ? `${Math.round(ml / 10) / 100} L` : `${Math.round(ml)} ml`);

/** Tap the next glass (or a bottle) to log water. */
export function WaterCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [adding, setAdding] = useState(false);
  const [data, bump] = useLoad(async () => ({
    total: await waterOn(db, date), bottles: await listBottles(db), goals: await getGoals(db),
  }), [db, date]);
  if (!data) return <Section title="Water"><Card style={{ height: 200 }}>{null}</Card></Section>;

  const goal = data.goals.waterMl;
  const remaining = goal - data.total;
  const glasses = waterGlasses(goal);
  const add = async (ml: number) => { await logWater(db, date, ml); bump(); };

  const removeBottle = (id: string, name: string) => showAlert(`Remove "${name}"?`, undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => { await deleteBottle(db, id); bump(); } },
  ]);
  // The first glass that isn't full yet gets the "+".
  const next = Math.floor(data.total / glasses.ml + 1e-6);

  return (
    <Section title="Water" link={data.total > 0 ? 'Undo' : undefined} onLink={async () => { await undoWater(db, date); bump(); }}>
      <Card style={{ gap: 14 }}>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: colors.textDim, fontSize: 14 }}>Goal: {fmtMl(goal)}</Text>
          <Text style={{ color: colors.text, fontSize: 30, fontWeight: '700' }}>{(data.total / 1000).toFixed(2)} L</Text>
          <Text style={{ color: remaining > 0 ? colors.textDim : colors.success, fontSize: 13, fontWeight: '500' }}>
            {remaining > 0 ? `${fmtMl(remaining)} to go` : 'Goal reached'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          {Array.from({ length: glasses.count }, (_, i) => (
            <Pressable key={i} disabled={i < next} onPress={() => add(glasses.ml)} accessibilityRole="button" accessibilityLabel={i < next ? `Glass ${i + 1}, full` : `Add a glass of ${glasses.ml} ml`}
              style={{ width: `${100 / 7}%`, alignItems: 'center' }}>
              <Glass id={`${date}-${i}`} fill={data.total / glasses.ml - i} plus={i === next} />
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          {data.bottles.map((b) => (
            <Pressable key={b.id} onPress={() => add(b.ml)} onLongPress={() => removeBottle(b.id, b.name)}
              style={{ flexGrow: 1, minWidth: '45%', paddingHorizontal: 10, paddingVertical: 8, borderRadius: colors.retro ? 0 : 6, backgroundColor: colors.surfaceAlt }}>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>{b.name}</Text>
              <Text style={{ color: colors.textDim, fontSize: 12 }}>+{fmtMl(b.ml)}{remaining > 0 ? ` · ${bottlesToGoal(remaining, b.ml)}× to goal` : ''}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setAdding(true)}
            style={{ flexGrow: 1, minWidth: '45%', padding: 10, borderRadius: colors.retro ? 0 : 6, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: colors.textDim, fontWeight: '600' }}>+ Custom bottle</Text>
          </Pressable>
        </View>
        <Text style={{ color: colors.textDim, fontSize: 12, textAlign: 'center' }}>1 glass = {glasses.ml} ml · hold a bottle to remove it</Text>
      </Card>
      <EntryModal
        visible={adding}
        title="New bottle size"
        fields={[{ key: 'name', label: 'Name', placeholder: 'e.g. Gym shaker' }, { key: 'ml', label: 'Size (ml)', numeric: true }]}
        onClose={() => setAdding(false)}
        onSave={async (v) => {
          const ml = num(v.ml);
          if (!ml || ml <= 0) return;
          await addBottle(db, v.name ?? '', ml);
          setAdding(false);
          bump();
        }}
      />
    </Section>
  );
}

const GLASS = 'M3 2h26l-3.500 36a3 3 0 0 1-3 2.700h-13a3 3 0 0 1-3-2.700z';

/** Drawn glass, filled from the bottom (fill 0–1). */
function Glass({ id, fill, plus }: { id: string; fill: number; plus: boolean }) {
  const f = Math.max(0, Math.min(1, fill));
  return (
    <Svg width={32} height={43} viewBox="0 0 32 43">
      <Defs><ClipPath id={`glass-${id}`}><Path d={GLASS} /></ClipPath></Defs>
      <Path d={GLASS} fill={colors.surfaceAlt} />
      {f > 0 && <Rect x={0} y={2 + 39 * (1 - f)} width={32} height={39 * f} fill={colors.accent} clipPath={`url(#glass-${id})`} />}
      <Path d={GLASS} fill="none" stroke={f >= 1 ? colors.accent : colors.textDim} strokeWidth={1.5} />
      {plus && <Path d="M16 15v12M10 21h12" stroke={colors.text} strokeWidth={2.2} strokeLinecap="round" />}
    </Svg>
  );
}
