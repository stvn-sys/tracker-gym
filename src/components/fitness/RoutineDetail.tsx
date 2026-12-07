import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Text } from '../Txt';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useDataVersion } from '../DataVersion';
import { useSQLiteContext } from 'expo-sqlite';
import { showAlert } from '../Dialog';
import { VolumeList } from './RoutineMuscles';
import { styles } from '../ui';
import { startOrResume } from '../widgets/WodCard';
import { exportRoutine } from '../../repo/sharing';
import { createRoutine, deleteRoutine, getGroup, reorderRoutines, type Routine, type RoutineGroup } from '../../repo/routines';
import { usePrefs } from '../Prefs';
import { useMuscleGroups } from '../useMuscleGroups';
import { MUSCLE_LABEL, MUSCLES } from '../../data/muscles';
import { weeklyVolume } from '../../domain/volume';
import { colors } from '../../theme/colors';
import { RoutineHeader } from './RoutineHeader';
import { DashedAdd, WorkoutCard } from './WorkoutCard';

/**
 * A routine: title with ⋯ menu, its workouts as compact cards, weekly volume.
 * Used by the routine page and the Workout tab (`children` go between the title and the workouts).
 */
export function RoutineDetail({ id, embedded = false, onImport, children }: { id: string; embedded?: boolean; onImport?: () => void; children?: ReactNode }) {
  const db = useSQLiteContext();
  const { version, bump } = useDataVersion();
  const { prefs } = usePrefs();
  const [g, setG] = useState<RoutineGroup | null>(null);

  const reload = useCallback(() => { getGroup(db, id).then(setG); }, [db, id]);
  useFocusEffect(reload);
  // Changes made elsewhere on the page (e.g. the routine menu) bump the data version.
  useEffect(() => { reload(); }, [reload, version]);

  if (!g) return <View />;
  const schedule = g.schedule ?? (prefs.schedule === 'rotation' ? 'cycle' : 'fixed');

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= g.workouts.length) return;
    const next = [...g.workouts];
    [next[i], next[j]] = [next[j], next[i]];
    setG({ ...g, workouts: next });
    await reorderRoutines(db, next.map((w) => w.id));
    bump();
  };

  const workoutMenu = (w: Routine, i: number) => showAlert(w.name, undefined, [
    { text: 'Edit workout', onPress: () => router.push({ pathname: '/routine/[id]', params: { id: w.id } }) },
    { text: 'Share', onPress: async () => {
      const code = await exportRoutine(db, g.id, w.id);
      await Share.share({ message: `${w.name} — open Kinetic › Workout › ⋯ › Import routine and paste this:\n\n${code}`, title: w.name });
    } },
    ...(i > 0 ? [{ text: 'Move up', onPress: () => { move(i, -1); } }] : []),
    ...(i < g.workouts.length - 1 ? [{ text: 'Move down', onPress: () => { move(i, 1); } }] : []),
    { text: 'Duplicate', onPress: async () => {
      await createRoutine(db, {
        groupId: g.id, name: `${w.name} (copy)`, weekdays: [],
        exercises: w.exercises.map((e) => ({ exerciseId: e.exerciseId, targetSets: e.targetSets, targetReps: e.targetReps, targetRepsMax: e.targetRepsMax, supersetId: e.supersetId, setRir: e.setRir })),
      });
      reload(); bump();
    } },
    { text: 'Delete workout', style: 'destructive' as const, onPress: () => showAlert(`Delete ${w.name}?`, 'Your workout history is kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteRoutine(db, w.id); reload(); bump(); } },
    ]) },
    { text: 'Cancel', style: 'cancel' as const },
  ]);

  return (
    <View style={{ gap: 20 }}>
      {!embedded && <Stack.Screen options={{ title: '' }} />}
      <RoutineHeader g={g} schedule={schedule} onChanged={reload} onImport={onImport} onDeleted={() => { if (!embedded) router.back(); }} />
      {children}

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={{ flex: 1, color: colors.text, fontSize: 20, fontWeight: '700' }}>Workouts</Text>
          {g.workouts.length > 0 && <Text style={{ color: colors.textDim, fontSize: 13 }}>{g.workouts.length} · tap to open</Text>}
        </View>
        {g.workouts.map((w, i) => (
          <WorkoutCard key={w.id} w={w} showDays={schedule === 'fixed'} onStart={() => startOrResume(db, w.id)} onMenu={() => workoutMenu(w, i)} />
        ))}
        <DashedAdd label="+ Add workout" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new', group: g.id } })} />
      </View>

      {g.workouts.some((w) => w.exercises.length > 0) && <WeeklyVolume workouts={g.workouts} />}
    </View>
  );
}

/** Totals per body region and the three most-trained muscles; "All muscles" opens the full list. */
function WeeklyVolume({ workouts }: { workouts: Routine[] }) {
  const { REGIONS } = useMuscleGroups();
  const [all, setAll] = useState(false);
  const vol = weeklyVolume(workouts);
  const fmt = (n: number) => Math.round(n * 10) / 10;
  const top = MUSCLES.filter((m) => vol[m] > 0).sort((a, b) => vol[b] - vol[a]).slice(0, 3);
  const max = Math.max(1, ...top.map((m) => vol[m]));
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>Weekly volume</Text>
      <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 18, borderWidth: colors.retro ? 2 : 0, borderColor: colors.text, padding: 16, gap: 12 }}>
        {!all && (
          <>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {REGIONS.map((r) => (
                <View key={r.label} style={{ flex: 1 }}>
                  <Text style={{ color: colors.textDim, fontSize: 13 }}>{r.label}</Text>
                  <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>
                    {fmt(r.muscles.reduce((a, m) => a + vol[m], 0))} <Text style={{ color: colors.textDim, fontSize: 13, fontWeight: '400' }}>sets</Text>
                  </Text>
                </View>
              ))}
            </View>
            {top.map((m) => (
              <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ width: 118, color: colors.textDim, fontSize: 13 }} numberOfLines={1}>{MUSCLE_LABEL[m]}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: colors.retro ? 0 : 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                  <View style={{ width: `${(vol[m] / max) * 100}%`, height: '100%', backgroundColor: colors.accent }} />
                </View>
                <Text style={{ width: 34, textAlign: 'right', color: colors.text, fontSize: 13, fontWeight: '600' }}>{fmt(vol[m])}</Text>
              </View>
            ))}
          </>
        )}
        {all && <VolumeList workouts={workouts} />}
        <Pressable onPress={() => setAll((a) => !a)} hitSlop={6}>
          <Text style={[styles.text, { fontSize: 14, fontWeight: '500' }]}>{all ? 'Show less ‹' : 'All muscles, upper and lower ›'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
