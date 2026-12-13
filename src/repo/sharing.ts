/**
 * Sharing: a readable workout summary, and routine export/import as a text code
 * other people can paste into their app.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { detailLines, loadMode, type Equipment } from '../data/equipment';
import type { Muscle } from '../data/muscles';
import { formatWorkoutDuration, sidesOf } from '../domain/workout';
import { formatWeight } from '../domain/units';
import { createBrand, createSeries, listBrands } from './brands';
import { createExercise, getExercise, type ExerciseInput } from './exercises';
import { createRoutine, listGroups, workoutListId } from './routines';
import type { WorkoutDetail } from './workouts';

/** Superset letter per exercise (A, B, …), by first appearance. */
export function supersetLetters(exercises: { supersetId: string | null }[]) {
  const ids = [...new Set(exercises.map((e) => e.supersetId).filter((x): x is string => !!x))];
  return (sid: string | null) => (sid ? String.fromCharCode(65 + ids.indexOf(sid)) : null);
}

/** Summary of a logged workout for the share sheet, in a Discord code block. */
export async function workoutSummary(db: SQLiteDatabase, w: WorkoutDetail, unit: 'kg' | 'lbs', machines: { id: string; name: string }[] = []) {
  const brands = await listBrands(db);
  const letter = supersetLetters(w.exercises);
  const date = new Date(w.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const lines = [`${w.name} — ${date}${w.gym ? ` · ${w.gym}` : ''}`];
  if (w.endedAt) lines.push(`Duration: ${formatWorkoutDuration(w.endedAt - w.startedAt)}`);
  let volume = 0;
  let sets = 0;
  let lastSuperset: string | null = null;
  for (const e of w.exercises) {
    const done = e.sets.filter((s) => !s.isWarmup && s.completedAt);
    if (!done.length) continue;
    const mode = loadMode(e.exercise);
    lines.push('');
    const L = letter(e.supersetId);
    if (L && e.supersetId !== lastSuperset) lines.push(`== Superset ${L} ==`);
    lastSuperset = e.supersetId;
    lines.push(`${L ? `${L}${w.exercises.filter((x) => x.supersetId === e.supersetId).indexOf(e) + 1}. ` : ''}${e.exercise.name}`);
    lines.push(...detailLines(e.exercise, brands, machines).map((l) => `${l.label}: ${l.value}`));
    done.forEach((s, i) => {
      sets++;
      const sides = sidesOf(s);
      const part = (kg: number | null, reps: number | null) => {
        if (mode === 'weight' && kg && reps) volume += kg * reps;
        const wt = mode === 'none' || kg == null ? '' : `${mode === 'assisted' ? '-' : mode === 'added' ? '+' : ''}${formatWeight(kg, unit)} x `;
        return `${wt}${reps ?? '-'}`;
      };
      lines.push(`  ${i + 1}) ${sides.length > 1 ? `L ${part(sides[0].weightKg, sides[0].reps)} / R ${part(sides[1].weightKg, sides[1].reps)}` : part(s.weightKg, s.reps)}`);
    });
  }
  lines.push('', `${sets} sets${volume ? ` · ${formatWeight(volume, unit)} total volume` : ''}`, 'Logged with Kinetic');
  return '```\n' + lines.join('\n') + '\n```';
}

/* ---------- Routine export / import ---------- */

const TAG = 'KINETIC-ROUTINE:';

interface SharedExercise extends Omit<ExerciseInput, 'brandId' | 'seriesId'> { brand: string | null; series: string | null }
interface SharedWorkout {
  name: string; weekdays: number[];
  items: { ex: SharedExercise; sets: number; reps: number; repsMax: number | null; superset: string | null }[];
}
interface SharedRoutine { v: 1; name: string; workouts: SharedWorkout[] }

/** Export a routine group (or just one of its workouts) as a shareable text code. */
export async function exportRoutine(db: SQLiteDatabase, groupId: string, onlyWorkoutId?: string): Promise<string> {
  const g = (await listGroups(db)).find((x) => x.id === groupId);
  if (!g) throw new Error('Routine not found');
  const brands = await listBrands(db);
  const workouts: SharedWorkout[] = [];
  for (const w of g.workouts.filter((x) => !onlyWorkoutId || x.id === onlyWorkoutId)) {
    const items: SharedWorkout['items'] = [];
    for (const it of w.exercises) {
      const e = await getExercise(db, it.exerciseId);
      if (!e) continue;
      const { id: _id, builtinKey: _b, brandId, seriesId, ...rest } = e;
      const b = brands.find((x) => x.id === brandId);
      items.push({
        ex: { ...rest, brand: b?.name ?? null, series: b?.series.find((s) => s.id === seriesId)?.name ?? null },
        sets: it.targetSets, reps: it.targetReps, repsMax: it.targetRepsMax, superset: it.supersetId,
      });
    }
    workouts.push({ name: w.name, weekdays: w.weekdays, items });
  }
  const data: SharedRoutine = { v: 1, name: onlyWorkoutId ? workouts[0]?.name ?? g.name : g.name, workouts };
  return `${TAG}${JSON.stringify(data)}`;
}

/** Imports a shared routine as a new routine; missing exercises/brands are created. */
export async function importRoutine(db: SQLiteDatabase, text: string): Promise<{ name: string; workouts: number; newExercises: number }> {
  const i = text.indexOf(TAG);
  if (i < 0) throw new Error('This is not a Kinetic routine code.');
  let data: SharedRoutine;
  try { data = JSON.parse(text.slice(i + TAG.length).trim()); } catch { throw new Error('The routine code is incomplete.'); }
  if (data.v !== 1 || !Array.isArray(data.workouts)) throw new Error('Unknown routine format.');

  let newExercises = 0;
  const findOrCreate = async (x: SharedExercise): Promise<string> => {
    const hit = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM exercises WHERE deleted_at IS NULL AND name = ? COLLATE NOCASE AND equipment = ?', x.name, x.equipment);
    if (hit) return hit.id;
    let brandId: string | null = null;
    let seriesId: string | null = null;
    if (x.brand) {
      const brands = await listBrands(db);
      const b = brands.find((y) => y.name.toLowerCase() === x.brand!.toLowerCase());
      brandId = b?.id ?? await createBrand(db, x.brand);
      if (x.series) {
        const s = b?.series.find((y) => y.name.toLowerCase() === x.series!.toLowerCase());
        seriesId = s?.id ?? await createSeries(db, brandId, x.series);
      }
    }
    const { brand: _b, series: _s, ...rest } = x;
    newExercises++;
    // Codes from older app versions may miss newer fields.
    const defaults: Partial<ExerciseInput> = {
      incrementKg: 2.5, addonPlatesKg: [], laterality: null, attachment: null, pulleys: null, restSeconds: null,
      barType: null, notes: null, variant: null, machineLoad: null, startWeightKg: null, repMin: null, repMax: null,
    };
    return createExercise(db, {
      ...(defaults as ExerciseInput), ...rest, brandId, seriesId,
      equipment: rest.equipment as Equipment,
      primaryMuscle: rest.primaryMuscle as Muscle,
      secondaryMuscles: (rest.secondaryMuscles ?? []) as Muscle[],
    });
  };

  // Imported workouts join your one list of workouts.
  const groupId = await workoutListId(db);
  for (const w of data.workouts) {
    const exercises = [];
    for (const it of w.items) {
      exercises.push({ exerciseId: await findOrCreate(it.ex), targetSets: it.sets, targetReps: it.reps, targetRepsMax: it.repsMax, supersetId: it.superset });
    }
    await createRoutine(db, { groupId, name: w.name, weekdays: w.weekdays ?? [], exercises });
  }
  return { name: data.name, workouts: data.workouts.length, newExercises };
}
