import type { SQLiteDatabase } from 'expo-sqlite';
import type { Muscle } from '../data/muscles';
import { newId, now } from '../domain/ids';

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  position: number;
  targetSets: number;
  targetReps: number;
  /** Top of the rep range (null = a single rep target). */
  targetRepsMax: number | null;
  /** RIR target per working set (null = none, -1 = to failure); null = no RIR targets. */
  setRir: (number | null)[] | null;
  /** Exercises sharing this id are done as a superset. */
  supersetId: string | null;
}

/** A "workout" in the UI: one training day (e.g. Upper), with weekdays. */
export interface Routine {
  id: string;
  groupId: string | null;
  name: string;
  position: number;
  weekdays: number[];
  exercises: RoutineExercise[];
}

export async function listRoutines(db: SQLiteDatabase): Promise<Routine[]> {
  const routines = await db.getAllAsync<{ id: string; name: string; position: number; weekdays: string; group_id: string | null }>(
    'SELECT id, name, position, weekdays, group_id FROM routines WHERE deleted_at IS NULL ORDER BY position',
  );
  const items = await db.getAllAsync<{
    id: string; routine_id: string; exercise_id: string; name: string; primary_muscle: string; secondary_muscles: string;
    position: number; target_sets: number; target_reps: number; target_reps_max: number | null; superset_id: string | null; set_rir: string | null;
  }>(
    `SELECT re.id, re.routine_id, re.exercise_id, e.name, e.primary_muscle, e.secondary_muscles, re.position, re.target_sets, re.target_reps, re.target_reps_max, re.superset_id, re.set_rir
     FROM routine_exercises re JOIN exercises e ON e.id = re.exercise_id
     WHERE re.deleted_at IS NULL AND e.deleted_at IS NULL ORDER BY re.position`,
  );
  return routines.map((r) => ({
    id: r.id,
    groupId: r.group_id,
    name: r.name,
    position: r.position,
    weekdays: JSON.parse(r.weekdays),
    exercises: items
      .filter((i) => i.routine_id === r.id)
      .map((i) => ({
        id: i.id, exerciseId: i.exercise_id, exerciseName: i.name,
        primaryMuscle: i.primary_muscle as Muscle, secondaryMuscles: JSON.parse(i.secondary_muscles),
        position: i.position, targetSets: i.target_sets, targetReps: i.target_reps, targetRepsMax: i.target_reps_max, supersetId: i.superset_id, setRir: parseRir(i.set_rir),
      })),
  }));
}

export function parseRir(v: string | null): (number | null)[] | null {
  if (!v) return null;
  try { const a = JSON.parse(v); return Array.isArray(a) ? a.map((x) => (typeof x === 'number' ? x : null)) : null; } catch { return null; }
}

/** First routine (in list order) assigned to this weekday (0 = Sunday). */
export const routineForWeekday = (routines: Routine[], weekday: number) =>
  routines.find((r) => r.weekdays.includes(weekday)) ?? null;

export interface RoutineInput {
  groupId?: string | null;
  name: string;
  weekdays: number[];
  exercises: { exerciseId: string; targetSets: number; targetReps: number; targetRepsMax?: number | null; supersetId?: string | null; setRir?: (number | null)[] | null }[];
}

export async function getRoutine(db: SQLiteDatabase, id: string): Promise<Routine | null> {
  return (await listRoutines(db)).find((r) => r.id === id) ?? null;
}

export async function writeItems(db: SQLiteDatabase, routineId: string, items: RoutineInput['exercises']) {
  const t = now();
  await db.runAsync(
    'UPDATE routine_exercises SET deleted_at = ?, updated_at = ? WHERE routine_id = ? AND deleted_at IS NULL',
    t, t, routineId,
  );
  for (const [i, it] of items.entries()) {
    await db.runAsync(
      'INSERT INTO routine_exercises (id, routine_id, exercise_id, position, target_sets, target_reps, target_reps_max, superset_id, set_rir, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      newId(), routineId, it.exerciseId, i, it.targetSets, it.targetReps,
      it.targetRepsMax && it.targetRepsMax > it.targetReps ? it.targetRepsMax : null, it.supersetId ?? null,
      it.setRir && it.setRir.some((r) => r != null) ? JSON.stringify(it.setRir.slice(0, it.targetSets)) : null, t,
    );
  }
}

export async function createRoutine(db: SQLiteDatabase, input: RoutineInput): Promise<string> {
  const id = newId();
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ n: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS n FROM routines WHERE deleted_at IS NULL',
    );
    const groupId = input.groupId ?? (await activeGroupId(db));
    await db.runAsync(
      'INSERT INTO routines (id, name, position, weekdays, group_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, input.name.trim(), pos?.n ?? 0, JSON.stringify(input.weekdays), groupId, now(),
    );
    await writeItems(db, id, input.exercises);
  });
  return id;
}

export async function updateRoutine(db: SQLiteDatabase, id: string, input: RoutineInput) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE routines SET name = ?, weekdays = ?, updated_at = ? WHERE id = ?',
      input.name.trim(), JSON.stringify(input.weekdays), now(), id,
    );
    await writeItems(db, id, input.exercises);
  });
}

export async function deleteRoutine(db: SQLiteDatabase, id: string) {
  const t = now();
  await db.runAsync('UPDATE routines SET deleted_at = ?, updated_at = ? WHERE id = ?', t, t, id);
}

/** Saves a new order (array of routine ids, top to bottom). */
export async function reorderRoutines(db: SQLiteDatabase, ids: string[]) {
  await db.withTransactionAsync(async () => {
    const t = now();
    for (const [i, id] of ids.entries()) {
      await db.runAsync('UPDATE routines SET position = ?, updated_at = ? WHERE id = ?', i, t, id);
    }
  });
}

/* ---------- Routine groups ("Routines" in the UI): a set of workouts ---------- */

export type ScheduleMode = 'cycle' | 'fixed';
/** schedule null = set before routines had their own (follows the old global setting). */
export interface RoutineGroup { id: string; name: string; position: number; isActive: boolean; schedule: ScheduleMode | null; workouts: Routine[] }

export async function listGroups(db: SQLiteDatabase): Promise<RoutineGroup[]> {
  const groups = await db.getAllAsync<{ id: string; name: string; position: number; is_active: number; schedule: string | null }>(
    'SELECT id, name, position, is_active, schedule FROM routine_groups WHERE deleted_at IS NULL ORDER BY position',
  );
  const workouts = await listRoutines(db);
  return groups.map((g) => ({
    id: g.id, name: g.name, position: g.position, isActive: !!g.is_active, schedule: (g.schedule as ScheduleMode | null) ?? null,
    workouts: workouts.filter((w) => w.groupId === g.id),
  }));
}

export async function getGroup(db: SQLiteDatabase, id: string) {
  return (await listGroups(db)).find((g) => g.id === id) ?? null;
}

export async function activeGroupId(db: SQLiteDatabase): Promise<string | null> {
  const r = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM routine_groups WHERE deleted_at IS NULL ORDER BY is_active DESC, position LIMIT 1',
  );
  return r?.id ?? null;
}

/** Workouts of the active routine (used for "workout of the day"). */
export async function activeWorkouts(db: SQLiteDatabase): Promise<Routine[]> {
  const gid = await activeGroupId(db);
  const all = await listRoutines(db);
  return gid ? all.filter((w) => w.groupId === gid) : all;
}

export async function createGroup(db: SQLiteDatabase, name: string, schedule: ScheduleMode | null = null): Promise<string> {
  const id = newId();
  const pos = await db.getFirstAsync<{ n: number }>('SELECT COALESCE(MAX(position) + 1, 0) AS n FROM routine_groups WHERE deleted_at IS NULL');
  const hasActive = await db.getFirstAsync<{ id: string }>('SELECT id FROM routine_groups WHERE deleted_at IS NULL AND is_active = 1');
  await db.runAsync('INSERT INTO routine_groups (id, name, position, is_active, schedule, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    id, name.trim(), pos?.n ?? 0, hasActive ? 0 : 1, schedule, now());
  return id;
}

/** The one list of workouts (routines were removed; a hidden group holds them). */
export async function workoutListId(db: SQLiteDatabase): Promise<string> {
  return (await activeGroupId(db)) ?? createGroup(db, 'Workouts', 'fixed');
}

export async function renameGroup(db: SQLiteDatabase, id: string, name: string) {
  await db.runAsync('UPDATE routine_groups SET name = ?, updated_at = ? WHERE id = ?', name.trim(), now(), id);
}

export async function setActiveGroup(db: SQLiteDatabase, id: string) {
  const t = now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE routine_groups SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END, updated_at = ?', id, t);
  });
}

/** Deletes the routine and its workouts (past workout history is kept). */
export async function deleteGroup(db: SQLiteDatabase, id: string) {
  const t = now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE routine_groups SET deleted_at = ?, updated_at = ?, is_active = 0 WHERE id = ?', t, t, id);
    await db.runAsync('UPDATE routines SET deleted_at = ?, updated_at = ? WHERE group_id = ? AND deleted_at IS NULL', t, t, id);
  });
}

export async function reorderGroups(db: SQLiteDatabase, ids: string[]) {
  await db.withTransactionAsync(async () => {
    const t = now();
    for (const [i, id] of ids.entries()) await db.runAsync('UPDATE routine_groups SET position = ?, updated_at = ? WHERE id = ?', i, t, id);
  });
}

/** Next workout of the active routine after the most recently finished one (rotation mode). */
export async function nextInRotation(db: SQLiteDatabase): Promise<Routine | null> {
  const list = await activeWorkouts(db);
  if (!list.length) return null;
  const last = await db.getFirstAsync<{ routine_id: string }>(
    `SELECT routine_id FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL AND routine_id IS NOT NULL
     ORDER BY started_at DESC LIMIT 1`,
  );
  const i = list.findIndex((w) => w.id === last?.routine_id);
  return list[(i + 1) % list.length];
}

/** "8–12" for a range, "8" for a single target. */
export const repsLabel = (min: number, max: number | null | undefined) => (max && max > min ? `${min}–${max}` : `${min}`);

/**
 * Turns a logged workout into a routine workout: same exercises, order, supersets,
 * set counts and the rep range you did. Exercises deleted from the library since
 * then are brought back. Goes into the active routine (one is created if needed).
 */
export async function routineFromWorkout(db: SQLiteDatabase, w: { name: string; exercises: { exercise: { id: string }; supersetId: string | null; sets: { reps: number | null; isWarmup: boolean; completedAt: number | null }[] }[] }) {
  const t = now();
  const group = await db.getFirstAsync<{ id: string }>('SELECT id FROM routine_groups WHERE deleted_at IS NULL ORDER BY is_active DESC, position LIMIT 1');
  const groupId = group?.id ?? await createGroup(db, 'My routine');
  const exercises = w.exercises.map((e) => {
    const done = e.sets.filter((s) => !s.isWarmup && s.reps != null);
    const reps = done.map((s) => s.reps!).filter((r) => r > 0);
    return {
      exerciseId: e.exercise.id,
      targetSets: Math.max(1, done.length),
      targetReps: reps.length ? Math.min(...reps) : 8,
      targetRepsMax: reps.length ? Math.max(...reps) : 12,
      supersetId: e.supersetId,
    };
  });
  for (const e of exercises) await db.runAsync('UPDATE exercises SET deleted_at = NULL, updated_at = ? WHERE id = ?', t, e.exerciseId);
  return createRoutine(db, { groupId, name: w.name, weekdays: [], exercises });
}

export const setGroupSchedule = (db: SQLiteDatabase, id: string, schedule: ScheduleMode) =>
  db.runAsync('UPDATE routine_groups SET schedule = ?, updated_at = ? WHERE id = ?', schedule, now(), id);

/**
 * The next workout of the active routine. Cycle: the one after the last finished.
 * Fixed: today's workout, unless it is already done today (or there is none) —
 * then the next weekday that has one. `daysAhead` is 0 for today.
 */
export async function nextWorkout(db: SQLiteDatabase, fallback: ScheduleMode, now = new Date()): Promise<{ routine: Routine; daysAhead: number } | null> {
  const gid = await activeGroupId(db);
  const g = gid ? await getGroup(db, gid) : null;
  const mode = g?.schedule ?? fallback;
  if (mode === 'cycle') {
    const r = await nextInRotation(db);
    return r ? { routine: r, daysAhead: 0 } : null;
  }
  const list = await activeWorkouts(db);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const doneToday = new Set((await db.getAllAsync<{ routine_id: string }>(
    'SELECT routine_id FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL AND routine_id IS NOT NULL AND started_at >= ?', startOfDay,
  )).map((r) => r.routine_id));
  for (let d = 0; d < 7; d++) {
    const day = (now.getDay() + d) % 7;
    const r = list.find((w) => w.weekdays.includes(day) && !(d === 0 && doneToday.has(w.id)));
    if (r) return { routine: r, daysAhead: d };
  }
  return null;
}
