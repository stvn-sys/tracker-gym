import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { showAlert } from '../Dialog';
import { router } from 'expo-router';
import { GroupChips, useWorkoutGroups, useWorkoutMeta } from '../fitness/WorkoutCard';
import { Icon } from '../Icon';
import { useSQLiteContext } from 'expo-sqlite';
import { loadPrefs } from '../../repo/prefs';
import { nextWorkout } from '../../repo/routines';
import { usePrefs } from '../Prefs';
import { getActiveWorkout, startWorkout } from '../../repo/workouts';
import { colors } from '../../theme/colors';
import { useLoad } from './common';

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
  const meta = useWorkoutMeta();
  const groups = useWorkoutGroups();
  const ahead = data?.next?.daysAhead ?? 0;
  const active = data?.active;
  const today = new Date().getDay();
  const label = active ? 'In progress'
    : !wod ? 'Next workout'
    : ahead === 0 && wod.weekdays.includes(today) ? `Today · ${DAY_NAMES[today]}`
    : ahead === 1 ? `Tomorrow · ${DAY_NAMES[(today + 1) % 7]}`
    : ahead > 1 ? `Next · ${DAY_NAMES[(today + ahead) % 7]}` : 'Up next';
  const name = active ? active.name : wod ? wod.name : 'Nothing planned';

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 22, borderWidth: colors.retro ? 2 : 0, borderColor: colors.text, padding: 18, gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.textDim, fontSize: 13, fontWeight: '500' }}>{label}</Text>
        <Text style={{ color: colors.text, fontSize: 32, fontWeight: '700', letterSpacing: colors.retro ? 0 : -0.6 }} numberOfLines={2}>{name}</Text>
        <Text style={{ color: colors.textDim, fontSize: 14 }}>
          {active ? 'Pick up where you left off.' : wod ? meta(wod) : 'Nothing scheduled. You can still start an empty workout.'}
        </Text>
      </View>
      {!active && wod && <GroupChips groups={groups(wod)} />}
      <Pressable onPress={() => (active ? openWorkout(active.id) : startOrResume(db, wod?.id ?? null))}
        style={{ height: 54, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.accent, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={18} color={colors.onAccent} />
        <Text style={{ color: colors.onAccent, fontWeight: '600', fontSize: 17 }}>{active ? `Resume ${active.name}` : wod ? `Start ${wod.name}` : 'Start empty workout'}</Text>
      </Pressable>
    </View>
  );
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
