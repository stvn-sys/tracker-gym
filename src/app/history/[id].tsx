import { useEffect, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { Text } from '../../components/Txt';
import { showAlert } from '../../components/Dialog';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { rirColor } from '../../components/NumPad';
import { useProfile } from '../../components/ProfileContext';
import { Button, Card, styles } from '../../components/ui';
import { formatWeight } from '../../domain/units';
import { loadMode, type LoadMode } from '../../data/equipment';
import { bestE1rm, formatWorkoutDuration } from '../../domain/workout';
import { discardWorkout, getWorkout, type WorkoutDetail } from '../../repo/workouts';
import { routineFromWorkout } from '../../repo/routines';
import { supersetLetters, workoutSummary } from '../../repo/sharing';
import { useGyms } from '../../components/useGyms';
import { applySetup, setupsForGym } from '../../repo/exerciseGym';
import { colors } from '../../theme/colors';

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const unit = profile.unit;
  const gyms = useGyms();
  const [w, setW] = useState<WorkoutDetail | null>(null);

  const gymList = gyms.list;
  const fallbackGym = gyms.current;
  useEffect(() => {
    (async () => {
      const d = await getWorkout(db, id);
      if (!d) return;
      // Show each exercise as it was set up at this workout's gym.
      const g = gymList.find((x) => x.name === d.gym) ?? fallbackGym;
      const setups = await setupsForGym(db, g.id);
      setW({ ...d, exercises: d.exercises.map((we) => ({ ...we, exercise: applySetup(we.exercise, setups.get(we.exercise.id), g.id) })) });
    })();
  // Gym list changes don't need a reload of the workout.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id]);
  if (!w) return <View style={styles.screen} />;

  const allSets = w.exercises.flatMap((e) => e.sets);
  const letter = supersetLetters(w.exercises);
  const date = new Date(w.startedAt);

  const remove = () =>
    showAlert('Delete this workout?', 'It is removed from your history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await discardWorkout(db, w.id); router.back(); } },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 48 }]}>
      <Stack.Screen options={{ title: w.name }} />
      <Text style={styles.dim}>
        {date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        {w.gym ? ` · ${w.gym}` : ''}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label="Duration" value={w.endedAt ? formatWorkoutDuration(w.endedAt - w.startedAt) : 'In progress'} />
        <Stat label="Sets" value={String(allSets.filter((s) => !s.isWarmup && s.completedAt).length)} />
      </View>

      {w.exercises.map((e, idx) => {
        const e1rm = bestE1rm(e.sets);
        let n = 0;
        const L = letter(e.supersetId);
        const firstOfSuperset = L && w.exercises[idx - 1]?.supersetId !== e.supersetId;
        return (
          <View key={e.id} style={{ gap: 6 }}>
          {firstOfSuperset && <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12, letterSpacing: 0.5, marginTop: 4 }}>SUPERSET {L}</Text>}
          <Card style={{ gap: 6, borderLeftWidth: L ? 3 : 0, borderLeftColor: colors.accent }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[styles.text, { fontWeight: '700', flex: 1 }]}>{L ? `${L}${w.exercises.filter((x) => x.supersetId === e.supersetId).indexOf(e) + 1} · ` : ''}{e.exercise.name}</Text>
              {e1rm > 0 && <Text style={{ color: colors.accent }}>e1RM {formatWeight(e1rm, unit)}</Text>}
            </View>
            {e.note && <Text style={[styles.dim, { fontStyle: 'italic' }]}>📝 {e.note}</Text>}
            {e.sets.map((s) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ width: 22, color: s.isWarmup ? '#F5B400' : colors.textDim, fontWeight: '700' }}>{s.isWarmup ? 'W' : ++n}</Text>
                <Text style={styles.text}>{setLabel(s.weightKg, s.reps, loadMode(e.exercise), unit)}</Text>
                {s.rir != null && (
                  <Text style={{ color: rirColor(s.rir), fontSize: 12, fontWeight: '700' }}>RIR {s.rir === 5 ? '5+' : s.rir}</Text>
                )}
              </View>
            ))}
          </Card>
          </View>
        );
      })}

      <View style={{ marginTop: 16 }}>
        <Button label="Share workout" onPress={async () => {
          const text = await workoutSummary(db, w, unit, gyms.forName(w.gym).machines);
          await Share.share({ message: text, title: w.name });
        }} />
        <View style={{ height: 10 }} />
        <Button label="Save as routine workout" variant="ghost" onPress={async () => {
          const rid = await routineFromWorkout(db, w);
          showAlert('Added to your routine', `"${w.name}" is now a workout you can start again or edit.`, [
            { text: 'OK' }, { text: 'Edit it', onPress: () => router.push({ pathname: '/routine/[id]', params: { id: rid } }) },
          ]);
        }} />
        <View style={{ height: 10 }} />
        <Button label="Delete workout" variant="danger" onPress={remove} />
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, padding: 12 }}>
      <Text style={styles.dim}>{label}</Text>
      <Text style={[styles.text, { fontWeight: '800', fontSize: 17 }]}>{value}</Text>
    </Card>
  );
}

/** "80 kg × 8", "+10 kg × 8", "−20 kg × 8" or "8 reps". */
function setLabel(kg: number | null, reps: number | null, mode: LoadMode, unit: 'kg' | 'lbs') {
  if (mode === 'none' || kg == null) return `${reps ?? '–'} reps`;
  const w = formatWeight(kg, unit);
  return `${mode === 'assisted' ? '−' : mode === 'added' ? '+' : ''}${w} × ${reps ?? '–'}`;
}
