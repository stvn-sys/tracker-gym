import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from '../Txt';
import { usePrefs } from '../Prefs';
import { activeWorkouts } from '../../repo/routines';
import { weekDays, weekNumber, weekStartOf } from '../../domain/workout';
import { colors } from '../../theme/colors';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEK_MS = 7 * 86_400_000;

interface WeekData { done: Map<number, string>; planned: Set<number>; first: number | null }

/**
 * Week calendar for the top of Workout: one column per day with its date, a filled dot on
 * days you trained, an outlined dot on planned days (fixed weekdays), today highlighted.
 * ‹ › flip weeks; tapping a trained day opens that workout.
 */
export function WeekStrip() {
  const db = useSQLiteContext();
  const { prefs } = usePrefs();
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<WeekData | null>(null);
  // Today's date is read when the screen gets focus (the strip follows the clock across midnight then).
  const [today, setToday] = useState(() => new Date().setHours(0, 0, 0, 0));
  const start = weekStartOf(today, prefs.weekStart) + offset * WEEK_MS;
  const weekFrom = weekStartOf(start + 3_600_000 * 12, prefs.weekStart);
  const days = weekDays(weekFrom);

  // Bumped on focus so a workout finished elsewhere shows up when you come back.
  const [tick, setTick] = useState(0);
  useFocusEffect(useCallback(() => {
    setToday(new Date().setHours(0, 0, 0, 0));
    setTick((t) => t + 1);
  }, []));

  useEffect(() => {
    let live = true;
    (async () => {
      const rows = await db.getAllAsync<{ id: string; started_at: number }>(
        'SELECT id, started_at FROM workouts WHERE deleted_at IS NULL AND ended_at IS NOT NULL AND started_at >= ? AND started_at < ? ORDER BY started_at',
        weekFrom, weekDays(weekFrom)[6] + 86_400_000,
      );
      const first = await db.getFirstAsync<{ t: number | null }>('SELECT MIN(started_at) AS t FROM workouts WHERE deleted_at IS NULL AND ended_at IS NOT NULL');
      const routines = await activeWorkouts(db);
      const done = new Map<number, string>();
      for (const r of rows) done.set(new Date(r.started_at).setHours(0, 0, 0, 0), r.id);
      if (live) setData({ done, planned: new Set(routines.flatMap((r) => r.weekdays)), first: first?.t ?? null });
    })();
    return () => { live = false; };
  }, [db, weekFrom, tick]);

  const week = weekNumber(data?.first ?? null, days[0], prefs.weekStart);
  const month = new Date(days[3]).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: colors.text, fontWeight: '600', fontSize: 15 }}>
          {week ? `Week ${week}` : 'This week'}<Text style={{ color: colors.textDim, fontWeight: '400', fontSize: 15 }}>  ·  {month}</Text>
        </Text>
        <Pressable hitSlop={8} onPress={() => setOffset((o) => o - 1)} style={{ paddingHorizontal: 10 }}><Text style={{ color: colors.textDim, fontSize: 20 }}>‹</Text></Pressable>
        <Pressable hitSlop={8} disabled={offset >= 0} onPress={() => setOffset((o) => Math.min(0, o + 1))} style={{ paddingHorizontal: 10, opacity: offset >= 0 ? 0.3 : 1 }}>
          <Text style={{ color: colors.textDim, fontSize: 20 }}>›</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {days.map((d) => {
          const date = new Date(d);
          const isToday = d === today;
          const doneId = data?.done.get(d);
          const planned = data?.planned.has(date.getDay()) && d >= today;
          return (
            <Pressable key={d} disabled={!doneId} onPress={() => doneId && router.push({ pathname: '/history/[id]', params: { id: doneId } })}
              style={{ alignItems: 'center', gap: 6, flex: 1 }}>
              <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '500' }}>{LETTERS[date.getDay()]}</Text>
              <View style={{ width: 36, height: 36, borderRadius: colors.retro ? 0 : 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: isToday ? colors.accent : 'transparent', borderWidth: colors.retro && isToday ? 2 : 0, borderColor: colors.text }}>
                <Text style={{ color: isToday ? colors.onAccent : d > today ? colors.textDim : colors.text, fontWeight: '600', fontSize: 15 }}>{date.getDate()}</Text>
              </View>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: doneId ? colors.text : 'transparent', borderWidth: planned && !doneId ? 1 : 0, borderColor: colors.textDim }} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
