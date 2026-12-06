import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { showAlert } from '../Dialog';
import { router } from 'expo-router';
import { WorkoutChips } from '../fitness/WorkoutChips';
import { useSQLiteContext } from 'expo-sqlite';
import { loadPrefs } from '../../repo/prefs';
import { nextWorkout } from '../../repo/routines';
import { usePrefs } from '../Prefs';
import { getActiveWorkout, startWorkout } from '../../repo/workouts';
import { colors } from '../../theme/colors';
import { styles } from '../ui';
import { useLoad, WidgetCard } from './common';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const openWorkout = (id: string) => router.push({ pathname: '/workout/[id]', params: { id } });

/** Start a routine, or resume the workout in progress. */
export async function startOrResume(db: Parameters<typeof startWorkout>[0], routineId: string | null) {
  const active = await getActiveWorkout(db);
  if (active) {
    showAlert('Workout in progress', `Resume "${active.name}" first, or finish/discard it.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Resume', onPress: () => openWorkout(active.id) },
    ]);
    return;
  }
  const prefs = await loadPrefs(db);
  const go = async (gym: string | null) => openWorkout(await startWorkout(db, routineId, prefs.prefill, gym));
  const names = prefs.gymList.map((g) => g.name);
  if (names.length > 1) {
    showAlert('Where are you training?', 'The gym decides which plates, bars and attachments are used. Edit gyms in Settings › Gyms.', [
      ...names.map((g) => ({ text: g, onPress: () => { go(g); } })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
    return;
  }
  await go(names[0] ?? null);
}

export function WodCard() {
  const db = useSQLiteContext();
  const { prefs } = usePrefs();
  const fallback = prefs.schedule === 'rotation' ? 'cycle' : 'fixed';
  const [data] = useLoad(async () => ({
    next: await nextWorkout(db, fallback),
    active: await getActiveWorkout(db),
  }), [db, fallback]);
  const wod = data?.next?.routine ?? null;
  const ahead = data?.next?.daysAhead ?? 0;
  const active = data?.active;
  const when = ahead === 0 ? '' : ahead === 1 ? ' · tomorrow' : ` · ${DAYS[(new Date().getDay() + ahead) % 7]}`;

  return (
    <WidgetCard title={`Next workout${when}`}>
      <Text style={[styles.text, { fontSize: 24, fontWeight: '800' }]}>{wod ? wod.name : 'Nothing planned'}</Text>
      {wod && <WorkoutChips w={wod} />}
      <Text style={styles.dim} numberOfLines={3}>
        {wod ? wod.exercises.map((e) => e.exerciseName).join(' · ') : 'Nothing scheduled. You can still start an empty workout.'}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {active ? (
          <Btn label={`Resume ${active.name}`} color={colors.success} onPress={() => openWorkout(active.id)} />
        ) : (
          <Btn label={wod ? 'Start workout' : 'Start empty workout'} color={colors.accent} onPress={() => startOrResume(db, wod?.id ?? null)} />
        )}
      </View>
    </WidgetCard>
  );
}

function Btn({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1, backgroundColor: color, borderRadius: colors.retro ? 0 : 12, paddingVertical: 12, alignItems: 'center' }}>
      <Text style={{ color: colors.onAccent, fontWeight: '800', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}
