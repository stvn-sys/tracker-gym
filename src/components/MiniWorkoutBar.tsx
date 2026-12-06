import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import { formatDuration } from '../domain/workout';
import { getActiveWorkout, getWorkout } from '../repo/workouts';
import { colors } from '../theme/colors';
import { useLiveRest } from './liveRest';
import { openWorkout } from './widgets/WodCard';
import { useLoad } from './widgets/common';

/**
 * Minimized workout, docked above the tab bar like a music player's mini bar:
 * name, elapsed time, current exercise and set, rest countdown. Tap to reopen.
 */
export function MiniWorkoutBar() {
  const db = useSQLiteContext();
  const [w] = useLoad(async () => {
    const a = await getActiveWorkout(db);
    return a ? getWorkout(db, a.id) : null;
  }, [db]);
  const restEndsAt = useLiveRest();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!w) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [w]);
  if (!w) return null;

  const current = w.exercises.find((e) => e.sets.some((s) => !s.isWarmup && !s.completedAt));
  const working = current?.sets.filter((s) => !s.isWarmup) ?? [];
  const setNo = working.filter((s) => s.completedAt).length + 1;
  const restLeft = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;
  const total = w.exercises.reduce((a, e) => a + e.sets.filter((s) => !s.isWarmup).length, 0);
  const done = w.exercises.reduce((a, e) => a + e.sets.filter((s) => !s.isWarmup && s.completedAt).length, 0);

  return (
    <Pressable onPress={() => openWorkout(w.id)}
      style={{ marginHorizontal: 8, marginTop: 6, marginBottom: 2, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9 }}>
        <View style={{ width: 8, height: 8, borderRadius: colors.retro ? 0 : 4, backgroundColor: colors.success }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.text, fontWeight: '800' }} numberOfLines={1}>
            {w.name} <Text style={{ color: colors.textDim, fontWeight: '600' }}>· {formatDuration(now - w.startedAt)}</Text>
          </Text>
          <Text style={{ color: colors.textDim, fontSize: 12 }} numberOfLines={1}>
            {current ? `${current.exercise.name} · set ${Math.min(setNo, working.length)}/${working.length}` : 'All sets done — tap to finish'}
          </Text>
        </View>
        {restLeft > 0 ? (
          <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.accentDim }}>
            <Text style={{ color: colors.accent, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              Rest {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, '0')}
            </Text>
          </View>
        ) : (
          <Text style={{ color: colors.accent, fontWeight: '800' }}>Open ›</Text>
        )}
      </View>
      <View style={{ height: 3, backgroundColor: colors.surfaceAlt }}>
        <View style={{ height: 3, width: `${total ? (done / total) * 100 : 0}%`, backgroundColor: colors.accent }} />
      </View>
    </Pressable>
  );
}
