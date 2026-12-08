/**
 * Per-gym setup of an exercise. An exercise is a movement shared by all gyms (name,
 * muscles, rep range, notes); the machine, brand/series, type, attachment, units and
 * mini plates can differ per gym. A gym "has" an exercise once it has a setup for it.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { now } from '../domain/ids';
import type { Exercise, ExerciseInput } from './exercises';
import { customOf } from '../data/equipment';

export const GYM_FIELDS = [
  'machineId', 'brandId', 'seriesId', 'machineLoad', 'attachment', 'barType', 'pulleys', 'inputUnit', 'addonPlatesKg',
] as const;
export type GymSetupFields = Pick<Exercise, (typeof GYM_FIELDS)[number]>;

export const pickSetup = (e: ExerciseInput | Exercise): GymSetupFields =>
  Object.fromEntries(GYM_FIELDS.map((k) => [k, e[k] ?? null])) as GymSetupFields;

/** All setups of one gym, by exercise id. */
export async function setupsForGym(db: SQLiteDatabase, gymId: string): Promise<Map<string, GymSetupFields>> {
  const rows = await db.getAllAsync<{ exercise_id: string; setup: string }>('SELECT exercise_id, setup FROM exercise_gym WHERE gym_id = ?', gymId);
  const out = new Map<string, GymSetupFields>();
  for (const r of rows) { try { out.set(r.exercise_id, JSON.parse(r.setup)); } catch { /* skip */ } }
  return out;
}

/** The exercise as set up at a gym; `atGym` false when that gym has no setup yet. */
export type GymExercise = Exercise & { atGym: boolean };
/** Free weights and bodyweight are the same at every gym: one exercise, one setup, one history. */
export const SHARED_EQUIPMENT = ['dumbbell', 'barbell', 'plate', 'bodyweight'] as const;
/** Shared between gyms: free weights / bodyweight, or a custom type synced with this gym (or with all). */
export function isSharedExercise(e: { equipment: string; variant?: string | null }, gymId?: string | null) {
  if ((SHARED_EQUIPMENT as readonly string[]).includes(e.equipment)) return true;
  const c = customOf(e);
  if (!c || c.sync === 'none') return false;
  return c.sync === 'all' || (!!gymId && c.sync.includes(gymId));
}

export function applySetup(e: Exercise, setup: GymSetupFields | undefined, gymId?: string): GymExercise {
  if (isSharedExercise(e, gymId)) return { ...e, atGym: true };
  return setup ? { ...e, ...setup, addonPlatesKg: setup.addonPlatesKg ?? [], atGym: true } : { ...e, atGym: false };
}

export async function forGym(db: SQLiteDatabase, list: Exercise[], gymId: string): Promise<GymExercise[]> {
  const map = await setupsForGym(db, gymId);
  return list.map((e) => applySetup(e, map.get(e.id), gymId));
}

export async function saveSetup(db: SQLiteDatabase, exerciseId: string, gymId: string, setup: GymSetupFields) {
  await db.runAsync(
    `INSERT INTO exercise_gym (exercise_id, gym_id, setup, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(exercise_id, gym_id) DO UPDATE SET setup = excluded.setup, updated_at = excluded.updated_at`,
    exerciseId, gymId, JSON.stringify(setup), now(),
  );
}

/** One-time: every existing exercise gets its current equipment as setup at every gym. */
export async function registerAllAtGyms(db: SQLiteDatabase, list: Exercise[], gymIds: string[]) {
  await db.withTransactionAsync(async () => {
    for (const gid of gymIds) for (const e of list) {
      await db.runAsync('INSERT OR IGNORE INTO exercise_gym (exercise_id, gym_id, setup, updated_at) VALUES (?, ?, ?, ?)',
        e.id, gid, JSON.stringify(pickSetup(e)), now());
    }
  });
}

/** Give a new (duplicated) gym the same exercise setups as another gym. */
export async function copyGymSetups(db: SQLiteDatabase, fromGymId: string, toGymId: string) {
  await db.runAsync(
    `INSERT OR REPLACE INTO exercise_gym (exercise_id, gym_id, setup, updated_at)
     SELECT exercise_id, ?, setup, ? FROM exercise_gym WHERE gym_id = ?`,
    toGymId, Date.now(), fromGymId,
  );
}
