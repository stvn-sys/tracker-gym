import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from '../Txt';
import { formatBodyweight, fromDisplay, toDisplay } from '../../domain/units';
import { localDate } from '../../domain/meals';
import { bodyweightOn, logBodyweight } from '../../repo/bodyweight';
import { getGoalWeight, setGoalWeight } from '../../repo/kv';
import { colors } from '../../theme/colors';
import { EntryModal, num } from '../EntryModal';
import { Icon } from '../Icon';
import { useProfile } from '../ProfileContext';
import { Card } from '../ui';
import { useLoad } from './common';
import { Section } from './Section';

/** Weight of the day with − and + (0.1 per tap); tap the number to type it, or the goal to change it. */
export function WeightQuick({ date }: { date: string }) {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const unit = profile.unit;
  const [edit, setEdit] = useState<'weight' | 'goal' | null>(null);
  // Shown right away while quick taps are still being saved.
  const [draft, setDraft] = useState<number | null>(null);
  const saving = useRef(0);
  const [data, bump] = useLoad(async () => {
    const d = { kg: await bodyweightOn(db, date), goal: await getGoalWeight(db) };
    if (saving.current === 0) setDraft(null);
    return d;
  }, [db, date]);

  const future = date > localDate();
  const kg = draft ?? data?.kg ?? null;
  const save = async (next: number) => {
    setDraft(next);
    saving.current += 1;
    try { await logBodyweight(db, next, date); } finally { saving.current -= 1; }
    bump();
  };
  const step = (d: number) => {
    if (kg == null) { setEdit('weight'); return; }
    const shown = Math.round(toDisplay(kg, unit) * 10 + d) / 10;
    if (shown > 0) save(Math.round(fromDisplay(shown, unit) * 100) / 100);
  };

  return (
    <Section title="Weight" link="See progress" onLink={() => router.navigate('/weight')}>
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <Pressable onPress={() => setEdit('goal')} hitSlop={10}>
          <Text style={{ color: data?.goal != null ? colors.textDim : colors.accent, fontSize: 14 }}>
            {data?.goal != null ? `Goal: ${formatBodyweight(data.goal, unit)}` : 'Set a goal weight'}
          </Text>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
          <Round icon="minus" label="Weight down" onPress={() => step(-1)} disabled={future} />
          <Pressable onPress={() => setEdit('weight')} disabled={future} style={{ minWidth: 130, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontSize: 30, fontWeight: '700' }}>{kg != null ? formatBodyweight(kg, unit) : `– ${unit}`}</Text>
          </Pressable>
          <Round icon="plus" label="Weight up" onPress={() => step(1)} disabled={future} />
        </View>
      </Card>
      <EntryModal
        visible={edit != null}
        title={edit === 'goal' ? 'Goal weight' : 'Log weight'}
        fields={[{ key: 'w', label: edit === 'goal' ? `Goal (${unit}), empty for none` : `Weight (${unit})`, numeric: true,
          initial: edit === 'goal' ? (data?.goal != null ? formatBodyweight(data.goal, unit, false) : '') : (kg != null ? formatBodyweight(kg, unit, false) : '') }]}
        onClose={() => setEdit(null)}
        onSave={async (v) => {
          const val = num(v.w);
          const next = val != null && val > 0 ? Math.round(fromDisplay(val, unit) * 100) / 100 : null;
          if (edit === 'goal') { await setGoalWeight(db, next); bump(); } else if (next != null) await save(next); else return;
          setEdit(null);
        }}
      />
    </Section>
  );
}

function Round({ icon, label, onPress, disabled }: { icon: 'plus' | 'minus'; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}
      style={{ width: 40, height: 40, borderRadius: colors.retro ? 0 : 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Icon name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}
