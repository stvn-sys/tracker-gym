import { useCallback, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Text } from '../Txt';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useDataVersion } from '../DataVersion';
import { useSQLiteContext } from 'expo-sqlite';
import { CommitInput } from '../CommitInput';
import { showAlert } from '../Dialog';
import { VolumeList } from './RoutineMuscles';
import { Button, Card, inputStyle, SectionTitle, styles } from '../ui';
import { DAYS, startOrResume } from '../widgets/WodCard';
import { exportRoutine } from '../../repo/sharing';
import { WorkoutChips } from './WorkoutChips';
import { deleteGroup, getGroup, renameGroup, reorderRoutines, setActiveGroup, setGroupSchedule, type RoutineGroup } from '../../repo/routines';
import { usePrefs } from '../Prefs';
import { Segmented } from '../SettingsUI';
import { repsLabel } from '../../repo/routines';
import { colors } from '../../theme/colors';

/** A routine: its workouts, volume per muscle, share/delete. Used by the routine page and the Workout tab. */
export function RoutineDetail({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const db = useSQLiteContext();
  const { bump } = useDataVersion();
  const { prefs } = usePrefs();
  const [g, setG] = useState<RoutineGroup | null>(null);

  const reload = useCallback(() => {
    getGroup(db, id).then(setG);
  }, [db, id]);
  useFocusEffect(reload);

  if (!g) return <View style={styles.screen} />;

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= g.workouts.length) return;
    const next = [...g.workouts];
    [next[i], next[j]] = [next[j], next[i]];
    setG({ ...g, workouts: next });
    await reorderRoutines(db, next.map((w) => w.id));
  };

  const remove = () => showAlert(`Delete ${g.name}?`, 'Its workouts are deleted too. Your workout history is kept.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteGroup(db, g.id); if (embedded) bump(); else router.back(); } },
  ]);

  return (
    <View style={{ gap: 12 }}>
      {!embedded && <Stack.Screen options={{ title: g.name }} />}
      <Text style={styles.dim}>Routine name (tap to rename)</Text>
      <CommitInput key={g.id} initial={g.name} placeholder="Routine name" placeholderTextColor={colors.textDim}
        onCommit={async (t) => { if (t.trim()) { await renameGroup(db, g.id, t); reload(); } }}
        style={[inputStyle, { fontSize: 20, fontWeight: '800' }]} />
      <Segmented options={[{ label: 'Cycle', value: 'cycle' }, { label: 'Fixed days', value: 'fixed' }]}
        value={g.schedule ?? (prefs.schedule === 'rotation' ? 'cycle' : 'fixed')}
        onChange={async (v) => { await setGroupSchedule(db, g.id, v); reload(); bump(); }} />
      <Text style={[styles.dim, { fontSize: 12 }]}>
        {(g.schedule ?? (prefs.schedule === 'rotation' ? 'cycle' : 'fixed')) === 'cycle'
          ? 'Workouts go in order; “Next workout” is the one after the last you did. Days are ignored.'
          : 'Each workout is planned on its weekday(s). Done for today? “Next workout” shows the next planned day.'}
      </Text>
      {g.isActive ? (
        <Text style={{ color: colors.success, fontWeight: '700' }}>● Active routine. Your next workout comes from here.</Text>
      ) : (
        <Button label="Make this my active routine" variant="ghost" onPress={async () => { await setActiveGroup(db, g.id); reload(); }} />
      )}

      <SectionTitle>Workouts</SectionTitle>
      {g.workouts.map((w, i) => (
        <Card key={w.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: '800', fontSize: 17 }]}>{w.name}</Text>
              <Text style={{ color: colors.accent, fontSize: 13 }}>{w.weekdays.map((d) => DAYS[d]).join(' + ') || 'No days assigned'}</Text>
              <View style={{ marginTop: 4 }}><WorkoutChips w={w} /></View>
            </View>
            <Small label="▲" disabled={i === 0} onPress={() => move(i, -1)} />
            <Small label="▼" disabled={i === g.workouts.length - 1} onPress={() => move(i, 1)} />
            <Small label="Share" onPress={async () => {
              const code = await exportRoutine(db, g.id, w.id);
              await Share.share({ message: `${w.name} — open Kinetic › Workout › Import routine from someone and paste this:\n\n${code}`, title: w.name });
            }} />
            <Small label="Edit" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: w.id } })} />
          </View>
          {w.exercises.map((e, n) => (
            <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.text}><Text style={styles.dim}>{n + 1}. </Text>{e.exerciseName}</Text>
              <Text style={styles.dim}>{e.targetSets} × {repsLabel(e.targetReps, e.targetRepsMax)}</Text>
            </View>
          ))}
          <Pressable onPress={() => startOrResume(db, w.id)}
            style={{ marginTop: 4, borderRadius: colors.retro ? 0 : 12, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.accentDim }}>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>Start {w.name}</Text>
          </Pressable>
        </Card>
      ))}
      <Button label="+ Add workout" variant="ghost" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new', group: g.id } })} />

      <SectionTitle>Volume per muscle</SectionTitle>
      <Card>
        <VolumeList workouts={g.workouts} />
      </Card>

      <View style={{ marginTop: 16, gap: 10 }}>
        <Button label="Share routine" variant="ghost" onPress={async () => {
          const code = await exportRoutine(db, g.id);
          await Share.share({ message: `${g.name} — open Kinetic › Workout › Import routine from someone and paste this:\n\n${code}`, title: g.name });
        }} />
        <Button label="Delete routine" variant="danger" onPress={remove} />
      </View>
    </View>
  );
}

function Small({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}
      style={{ minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
