import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, now } from '../domain/ids';
import { volumeKg, warmupRamp, warmupSets, type SetTarget } from '../domain/workout';
import { mapExercise, type Exercise } from './exercises';
import { parseRir, writeItems } from './routines';

export interface WorkoutSet {
  id: string;
  workoutExerciseId: string;
  position: number;
  weightKg: number | null;
  reps: number | null;
  /** Right side of a unilateral set (weightKg/reps are the left side). */
  weightKgR: number | null;
  repsR: number | null;
  rir: number | null;
  isWarmup: boolean;
  completedAt: number | null;
  /** Target from the routine: rep range and RIR (-1 = to failure). */
  targetMin: number | null;
  targetMax: number | null;
  targetRir: number | null;
}

export interface WorkoutExercise {
  id: string;
  exercise: Exercise;
  position: number;
  note: string | null;
  /** Exercises sharing this id are done as a superset. */
  supersetId: string | null;
  sets: WorkoutSet[];
  /** Working sets from the last finished session of this exercise (for the "previous" column). */
  previous: WorkoutSet[];
}

export interface Workout {
  id: string;
  routineId: string | null;
  name: string;
  startedAt: number;
  endedAt: number | null;
  note: string | null;
  /** Gym where it was done (from Settings › Gyms). */
  gym: string | null;
}

export interface WorkoutDetail extends Workout {
  exercises: WorkoutExercise[];
}

interface SetRow {
  id: string; workout_exercise_id: string; position: number; weight_kg: number | null;
  reps: number | null; weight_kg_r?: number | null; reps_r?: number | null; rir: number | null; is_warmup: number; completed_at: number | null;
  target_min?: number | null; target_max?: number | null; target_rir?: number | null;
}
const mapSet = (r: SetRow): WorkoutSet => ({
  id: r.id, workoutExerciseId: r.workout_exercise_id, position: r.position, weightKg: r.weight_kg,
  reps: r.reps, weightKgR: r.weight_kg_r ?? null, repsR: r.reps_r ?? null, rir: r.rir, isWarmup: !!r.is_warmup, completedAt: r.completed_at,
  targetMin: r.target_min ?? null, targetMax: r.target_max ?? null, targetRir: r.target_rir ?? null,
});

interface WorkoutRow {
  id: string; routine_id: string | null; name: string; started_at: number; ended_at: number | null; note: string | null; gym: string | null;
}
const mapWorkout = (r: WorkoutRow): Workout => ({
  id: r.id, routineId: r.routine_id, name: r.name, startedAt: r.started_at, endedAt: r.ended_at, note: r.note, gym: r.gym ?? null,
});

/** Completed working sets of the most recent finished workout that included this exercise. */
export async function lastSessionSets(db: SQLiteDatabase, exerciseId: string, excludeWorkoutId?: string, gym?: string | null) {
  // Prefer the last session at the same gym (machines differ between gyms), else any gym.
  const we = await db.getFirstAsync<{ id: string }>(
    `SELECT we.id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
     WHERE we.exercise_id = ? AND we.deleted_at IS NULL AND w.deleted_at IS NULL AND w.ended_at IS NOT NULL
       AND w.id != ?
       AND EXISTS (SELECT 1 FROM sets s WHERE s.workout_exercise_id = we.id AND s.deleted_at IS NULL
                   AND s.completed_at IS NOT NULL AND s.is_warmup = 0)
     ORDER BY (CASE WHEN COALESCE(w.gym, '') = COALESCE(?, '') THEN 0 ELSE 1 END), w.started_at DESC LIMIT 1`,
    exerciseId, excludeWorkoutId ?? '', gym ?? null,
  );
  if (!we) return [];
  const rows = await db.getAllAsync<SetRow>(
    `SELECT * FROM sets WHERE workout_exercise_id = ? AND deleted_at IS NULL AND is_warmup = 0
     AND completed_at IS NOT NULL ORDER BY position`,
    we.id,
  );
  return rows.map(mapSet);
}

async function insertSet(db: SQLiteDatabase, weId: string, position: number, weightKg: number | null, reps: number | null, isWarmup = false, target?: SetTarget | null, right?: { kg: number | null; reps: number | null }) {
  const id = newId();
  await db.runAsync(
    'INSERT INTO sets (id, workout_exercise_id, position, weight_kg, reps, weight_kg_r, reps_r, is_warmup, target_min, target_max, target_rir, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, weId, position, weightKg, reps, right?.kg ?? null, right?.reps ?? null, isWarmup ? 1 : 0, target?.min ?? null, target?.max ?? null, target?.rir ?? null, now(),
  );
  return id;
}

/** Create sets for an exercise, pre-filled from its last session. */
/** Targets for a routine exercise: the rep range on every set, plus that set's RIR. */
export interface ExerciseTargets { min: number | null; max: number | null; rir: (number | null)[] | null }
const targetFor = (t: ExerciseTargets | null | undefined, i: number): SetTarget | null =>
  t ? { min: t.min, max: t.max, rir: t.rir?.[i] ?? null } : null;

async function prefillSets(db: SQLiteDatabase, weId: string, exerciseId: string, targetSets: number, targetReps: number | null, usePrevious = true, gym: string | null = null, targets?: ExerciseTargets | null) {
  const prev = usePrevious ? await lastSessionSets(db, exerciseId, undefined, gym) : [];
  const count = Math.max(targetSets, 1);
  const lat = await db.getFirstAsync<{ laterality: string | null }>('SELECT laterality FROM exercises WHERE id = ?', exerciseId);
  const uni = lat?.laterality === 'unilateral';
  for (let i = 0; i < count; i++) {
    const p = prev[i] ?? prev[prev.length - 1];
    await insertSet(db, weId, i, p?.weightKg ?? null, p?.reps ?? targetReps, false, targetFor(targets, i),
      p && (p.weightKgR != null || p.repsR != null) ? { kg: p.weightKgR, reps: p.repsR }
        : uni ? { kg: p?.weightKg ?? null, reps: p?.reps ?? targetReps } : undefined);
  }
}

export async function addExerciseToWorkout(
  db: SQLiteDatabase, workoutId: string, exerciseId: string, targetSets = 3, targetReps: number | null = null, usePrevious = true,
  targets: ExerciseTargets | null = null,
) {
  const pos = await db.getFirstAsync<{ n: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS n FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL',
    workoutId,
  );
  const weId = newId();
  await db.runAsync(
    'INSERT INTO workout_exercises (id, workout_id, exercise_id, position, updated_at) VALUES (?, ?, ?, ?, ?)',
    weId, workoutId, exerciseId, pos?.n ?? 0, now(),
  );
  const w = await db.getFirstAsync<{ gym: string | null }>('SELECT gym FROM workouts WHERE id = ?', workoutId);
  await prefillSets(db, weId, exerciseId, targetSets, targetReps, usePrevious, w?.gym ?? null, targets);
  return weId;
}

export async function startWorkout(db: SQLiteDatabase, routineId: string | null, usePrevious = true, gym: string | null = null): Promise<string> {
  const id = newId();
  await db.withTransactionAsync(async () => {
    const routine = routineId
      ? await db.getFirstAsync<{ name: string }>('SELECT name FROM routines WHERE id = ?', routineId)
      : null;
    const t = now();
    await db.runAsync(
      'INSERT INTO workouts (id, routine_id, name, started_at, gym, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, routineId, routine?.name ?? 'Workout', t, gym, t,
    );
    if (!routineId) return;
    const items = await db.getAllAsync<{ exercise_id: string; target_sets: number; target_reps: number; target_reps_max: number | null; superset_id: string | null; set_rir: string | null }>(
      `SELECT re.exercise_id, re.target_sets, re.target_reps, re.target_reps_max, re.superset_id, re.set_rir FROM routine_exercises re
       JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id = ? AND re.deleted_at IS NULL AND e.deleted_at IS NULL ORDER BY re.position`,
      routineId,
    );
    const groupIds = new Map<string, string>(); // routine superset id -> this workout's superset id
    for (const it of items) {
      const weId = await addExerciseToWorkout(db, id, it.exercise_id, it.target_sets, it.target_reps, usePrevious,
        { min: it.target_reps, max: it.target_reps_max ?? it.target_reps, rir: parseRir(it.set_rir) });
      if (it.superset_id) {
        if (!groupIds.has(it.superset_id)) groupIds.set(it.superset_id, newId());
        await db.runAsync('UPDATE workout_exercises SET superset_id = ? WHERE id = ?', groupIds.get(it.superset_id)!, weId);
      }
    }
  });
  return id;
}

export async function getActiveWorkout(db: SQLiteDatabase): Promise<Workout | null> {
  const r = await db.getFirstAsync<WorkoutRow>(
    'SELECT * FROM workouts WHERE ended_at IS NULL AND deleted_at IS NULL ORDER BY started_at DESC LIMIT 1',
  );
  return r ? mapWorkout(r) : null;
}

export async function getWorkout(db: SQLiteDatabase, id: string): Promise<WorkoutDetail | null> {
  const w = await db.getFirstAsync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', id);
  if (!w) return null;
  const wes = await db.getAllAsync<{ we_id: string; position: number; note: string | null; superset_id: string | null } & Parameters<typeof mapExercise>[0]>(
    `SELECT we.id AS we_id, we.position, we.note, we.superset_id, e.* FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position`,
    id,
  );
  const sets = await db.getAllAsync<SetRow>(
    `SELECT s.* FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ? AND s.deleted_at IS NULL ORDER BY s.is_warmup DESC, s.position`,
    id,
  );
  const exercises: WorkoutExercise[] = [];
  for (const r of wes) {
    const exercise = mapExercise(r);
    exercises.push({
      id: r.we_id,
      exercise,
      position: r.position,
      note: r.note,
      supersetId: r.superset_id,
      sets: sets.filter((s) => s.workout_exercise_id === r.we_id).map(mapSet),
      previous: await lastSessionSets(db, exercise.id, id, w.gym),
    });
  }
  return { ...mapWorkout(w), exercises };
}

export async function updateSet(db: SQLiteDatabase, setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'weightKgR' | 'repsR' | 'rir' | 'completedAt'>>) {
  const cols: string[] = [];
  const vals: (number | null)[] = [];
  if ('weightKg' in patch) { cols.push('weight_kg = ?'); vals.push(patch.weightKg ?? null); }
  if ('reps' in patch) { cols.push('reps = ?'); vals.push(patch.reps ?? null); }
  if ('weightKgR' in patch) { cols.push('weight_kg_r = ?'); vals.push(patch.weightKgR ?? null); }
  if ('repsR' in patch) { cols.push('reps_r = ?'); vals.push(patch.repsR ?? null); }
  if ('rir' in patch) { cols.push('rir = ?'); vals.push(patch.rir ?? null); }
  if ('completedAt' in patch) { cols.push('completed_at = ?'); vals.push(patch.completedAt ?? null); }
  if (!cols.length) return;
  await db.runAsync(`UPDATE sets SET ${cols.join(', ')}, updated_at = ? WHERE id = ?`, ...vals, now(), setId);
}

/** Adds a working set copying the last one. */
/** Adds the same exercise again right after this one, with a copy of its sets (not checked off). */
export async function duplicateWorkoutExercise(db: SQLiteDatabase, workoutId: string, we: WorkoutExercise) {
  const weId = newId();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE workout_exercises SET position = position + 1, updated_at = ? WHERE workout_id = ? AND position > ? AND deleted_at IS NULL', now(), workoutId, we.position);
    await db.runAsync('INSERT INTO workout_exercises (id, workout_id, exercise_id, position, updated_at) VALUES (?, ?, ?, ?, ?)', weId, workoutId, we.exercise.id, we.position + 1, now());
    for (const st of we.sets) {
      await insertSet(db, weId, st.position, st.weightKg, st.reps, st.isWarmup, { min: st.targetMin, max: st.targetMax, rir: st.targetRir }, { kg: st.weightKgR, reps: st.repsR });
    }
  });
  return weId;
}

export async function addSet(db: SQLiteDatabase, weId: string) {
  const last = await db.getFirstAsync<SetRow>(
    'SELECT * FROM sets WHERE workout_exercise_id = ? AND deleted_at IS NULL AND is_warmup = 0 ORDER BY position DESC LIMIT 1',
    weId,
  );
  await insertSet(db, weId, (last?.position ?? -1) + 1, last?.weight_kg ?? null, last?.reps ?? null, false,
    last ? { min: last.target_min ?? null, max: last.target_max ?? null, rir: last.target_rir ?? null } : null,
    last ? { kg: last.weight_kg_r ?? null, reps: last.reps_r ?? null } : undefined);
}

export async function deleteSet(db: SQLiteDatabase, setId: string) {
  const t = now();
  await db.runAsync('UPDATE sets SET deleted_at = ?, updated_at = ? WHERE id = ?', t, t, setId);
}

/** Inserts a warm-up ramp based on the first working set's weight. Returns false if there is no weight yet. */
export async function addWarmups(db: SQLiteDatabase, we: WorkoutExercise): Promise<boolean> {
  const firstWorking = we.sets.find((s) => !s.isWarmup && s.weightKg);
  if (!firstWorking?.weightKg) return false;
  const ramp = warmupSets(firstWorking.weightKg, 2.5);
  await db.withTransactionAsync(async () => {
    for (const [i, w] of ramp.entries()) await insertSet(db, we.id, i, w.weightKg, w.reps, true);
  });
  return ramp.length > 0;
}

/** Set the number of warm-up sets: unfinished warm-ups are rebuilt as a ramp to the first working weight. */
export async function setWarmupCount(db: SQLiteDatabase, we: WorkoutExercise, n: number, incrementKg: number): Promise<boolean> {
  const firstWorking = we.sets.find((s) => !s.isWarmup && s.weightKg);
  const done = we.sets.filter((s) => s.isWarmup && s.completedAt).length;
  const want = Math.max(done, n);
  if (want > done && !firstWorking?.weightKg) return false;
  const ramp = firstWorking?.weightKg ? warmupRamp(firstWorking.weightKg, incrementKg, want) : [];
  await db.withTransactionAsync(async () => {
    for (const s of we.sets.filter((x) => x.isWarmup && !x.completedAt)) await deleteSet(db, s.id);
    for (let i = done; i < want; i++) await insertSet(db, we.id, -want + i, ramp[i].weightKg, ramp[i].reps, true);
  });
  return true;
}

/** Swap keeps the number of sets; unfinished sets are re-filled from the new exercise's history. */
export async function swapExercise(db: SQLiteDatabase, we: WorkoutExercise, newExerciseId: string) {
  await db.withTransactionAsync(async () => {
    const t = now();
    await db.runAsync('UPDATE workout_exercises SET exercise_id = ?, updated_at = ? WHERE id = ?', newExerciseId, t, we.id);
    const prev = await lastSessionSets(db, newExerciseId);
    const working = we.sets.filter((s) => !s.isWarmup && !s.completedAt);
    for (const [i, s] of working.entries()) {
      const p = prev[i] ?? prev[prev.length - 1];
      await updateSet(db, s.id, { weightKg: p?.weightKg ?? null, reps: p?.reps ?? s.reps });
    }
    for (const s of we.sets.filter((x) => x.isWarmup && !x.completedAt)) await deleteSet(db, s.id);
  });
}

export async function setExerciseNote(db: SQLiteDatabase, weId: string, note: string) {
  await db.runAsync('UPDATE workout_exercises SET note = ?, updated_at = ? WHERE id = ?', note.trim() || null, now(), weId);
}

export async function removeWorkoutExercise(db: SQLiteDatabase, weId: string) {
  const t = now();
  await db.runAsync('UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE id = ?', t, t, weId);
}

/** Finish: drops sets that were never checked off, and exercises left with no sets. */
export async function finishWorkout(db: SQLiteDatabase, workoutId: string) {
  await db.withTransactionAsync(async () => {
    const t = now();
    await db.runAsync(
      `UPDATE sets SET deleted_at = ?, updated_at = ? WHERE completed_at IS NULL AND deleted_at IS NULL
       AND workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
      t, t, workoutId,
    );
    await db.runAsync(
      `UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE workout_id = ? AND deleted_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM sets s WHERE s.workout_exercise_id = workout_exercises.id AND s.deleted_at IS NULL)`,
      t, t, workoutId,
    );
    await db.runAsync('UPDATE workouts SET ended_at = ?, updated_at = ? WHERE id = ?', t, t, workoutId);
  });
}

export async function discardWorkout(db: SQLiteDatabase, workoutId: string) {
  const t = now();
  await db.runAsync('UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = ?', t, t, workoutId);
}

export interface WorkoutSummary extends Workout {
  exerciseNames: string[];
  volumeKg: number;
  setCount: number;
}

export async function listHistory(db: SQLiteDatabase): Promise<WorkoutSummary[]> {
  const ws = await db.getAllAsync<WorkoutRow>(
    'SELECT * FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL ORDER BY started_at DESC',
  );
  const rows = await db.getAllAsync<{ workout_id: string; name: string; we_id: string } & SetRow>(
    `SELECT we.workout_id, e.name, we.id AS we_id, s.* FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     JOIN workouts w ON w.id = we.workout_id
     LEFT JOIN sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL
     WHERE we.deleted_at IS NULL AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
     ORDER BY we.position`,
  );
  return ws.map((w) => {
    const mine = rows.filter((r) => r.workout_id === w.id);
    const sets = mine.filter((r) => r.id).map(mapSet);
    return {
      ...mapWorkout(w),
      exerciseNames: [...new Set(mine.map((r) => r.name))],
      volumeKg: volumeKg(sets),
      setCount: sets.filter((s) => !s.isWarmup).length,
    };
  });
}

/** Every completed working set of an exercise with its workout date (for 1RM history). */
export async function exerciseSetHistory(db: SQLiteDatabase, exerciseId: string) {
  const rows = await db.getAllAsync<SetRow & { started_at: number; workout_id: string }>(
    `SELECT s.*, w.started_at, w.id AS workout_id FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE we.exercise_id = ? AND s.deleted_at IS NULL AND we.deleted_at IS NULL AND w.deleted_at IS NULL
       AND s.completed_at IS NOT NULL AND s.is_warmup = 0
     ORDER BY w.started_at`,
    exerciseId,
  );
  return rows.map((r) => ({ ...mapSet(r), startedAt: r.started_at, workoutId: r.workout_id }));
}


/* ---------- Supersets ---------- */

/** Links two workout exercises into one superset (joining an existing one if either is in one). */
export async function linkSuperset(db: SQLiteDatabase, a: WorkoutExercise, b: WorkoutExercise) {
  const sid = a.supersetId ?? b.supersetId ?? newId();
  const t = now();
  await db.runAsync('UPDATE workout_exercises SET superset_id = ?, updated_at = ? WHERE id IN (?, ?)', sid, t, a.id, b.id);
  // Keep superset members next to each other: move b right after a.
  const rows = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM workout_exercises WHERE workout_id = (SELECT workout_id FROM workout_exercises WHERE id = ?) AND deleted_at IS NULL ORDER BY position',
    a.id,
  );
  const order = rows.map((r) => r.id).filter((id) => id !== b.id);
  order.splice(order.indexOf(a.id) + 1, 0, b.id);
  for (const [i, id] of order.entries()) await db.runAsync('UPDATE workout_exercises SET position = ? WHERE id = ?', i, id);
}

export async function unlinkSuperset(db: SQLiteDatabase, we: WorkoutExercise) {
  await db.runAsync('UPDATE workout_exercises SET superset_id = NULL, updated_at = ? WHERE id = ?', now(), we.id);
  // A superset of one is no superset: clear a lone remaining partner.
  if (we.supersetId) {
    const left = await db.getAllAsync<{ id: string }>('SELECT id FROM workout_exercises WHERE superset_id = ? AND deleted_at IS NULL', we.supersetId);
    if (left.length === 1) await db.runAsync('UPDATE workout_exercises SET superset_id = NULL WHERE id = ?', left[0].id);
  }
}

/**
 * Writes a workout back into its routine workout: exercise order, supersets and,
 * for exercises you trained, the number of working sets and reps (from the last
 * set). Exercises you did not get to keep their planned sets and reps; exercises
 * you removed during the workout are removed. Call this before finishWorkout().
 */
export async function updateRoutineFromWorkout(db: SQLiteDatabase, workoutId: string) {
  const w = await getWorkout(db, workoutId);
  if (!w?.routineId) return false;
  const planned = await db.getAllAsync<{ exercise_id: string; target_sets: number; target_reps: number; target_reps_max: number | null; set_rir: string | null }>(
    'SELECT exercise_id, target_sets, target_reps, target_reps_max, set_rir FROM routine_exercises WHERE routine_id = ? AND deleted_at IS NULL',
    w.routineId,
  );
  const plan = new Map(planned.map((p) => [p.exercise_id, p]));
  const items = w.exercises.map((e) => {
    const done = e.sets.filter((s) => !s.isWarmup && s.completedAt);
    const before = plan.get(e.exercise.id);
    // A planned rep range is kept as is; a single rep target follows what you did.
    const keepRange = !!before?.target_reps_max;
    return done.length
      ? { exerciseId: e.exercise.id, targetSets: done.length, supersetId: e.supersetId,
          targetReps: keepRange ? before!.target_reps : done[done.length - 1].reps ?? before?.target_reps ?? 8,
          targetRepsMax: keepRange ? before!.target_reps_max : null, setRir: parseRir(before?.set_rir ?? null) }
      : { setRir: parseRir(before?.set_rir ?? null), exerciseId: e.exercise.id, targetSets: before?.target_sets ?? Math.max(1, e.sets.filter((s) => !s.isWarmup).length),
          targetReps: before?.target_reps ?? 8, targetRepsMax: before?.target_reps_max ?? null, supersetId: e.supersetId };
  });
  await db.withTransactionAsync(async () => { await writeItems(db, w.routineId!, items); });
  return true;
}

/** Saves a new exercise order for a workout (ids in the new order). */
export async function reorderWorkoutExercises(db: SQLiteDatabase, ids: string[]) {
  const t = now();
  await db.withTransactionAsync(async () => {
    for (const [i, id] of ids.entries()) await db.runAsync('UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ?', i, t, id);
  });
}
