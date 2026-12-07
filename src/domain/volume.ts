import { MUSCLES, type Muscle } from '../data/muscles.ts';

export interface VolumeWorkout {
  weekdays: number[];
  exercises: { primaryMuscle: Muscle; secondaryMuscles: Muscle[]; targetSets: number }[];
}

/**
 * Planned working sets per muscle per week. A workout counts once per assigned
 * weekday (at least once if it has no days). Secondary muscles count half a set.
 */
export function weeklyVolume(workouts: VolumeWorkout[]): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const w of workouts) {
    const times = Math.max(1, w.weekdays.length);
    for (const e of w.exercises) {
      out[e.primaryMuscle] += e.targetSets * times;
      for (const s of e.secondaryMuscles) if (s !== e.primaryMuscle) out[s] += 0.5 * e.targetSets * times;
    }
  }
  return out;
}

/** Blend two #rrggbb colors; t = 0 gives a, t = 1 gives b. */
export function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const k = Math.max(0, Math.min(1, t));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

export interface VolumeSource { workout: string; exercise: string; sets: number; secondary: boolean; times: number }

/** Which exercises make up a muscle's weekly sets (most first). */
export function volumeBreakdown(
  workouts: (VolumeWorkout & { name?: string; exercises: (VolumeWorkout['exercises'][number] & { exerciseName?: string })[] })[],
  muscle: Muscle,
): VolumeSource[] {
  const out: VolumeSource[] = [];
  for (const w of workouts) {
    const times = Math.max(1, w.weekdays.length);
    for (const e of w.exercises) {
      const primary = e.primaryMuscle === muscle;
      const secondary = !primary && e.secondaryMuscles.includes(muscle);
      if (!primary && !secondary) continue;
      out.push({ workout: w.name ?? '', exercise: e.exerciseName ?? '', sets: (secondary ? 0.5 : 1) * e.targetSets * times, secondary, times });
    }
  }
  return out.sort((a, b) => b.sets - a.sets);
}

/**
 * Muscle groups a workout trains, most sets first (secondary muscles count half),
 * e.g. ["Glutes", "Quads", "Hamstrings"]. `groupOf` maps a muscle to its group name.
 */
export function topGroups(
  exercises: { primaryMuscle: Muscle; secondaryMuscles: Muscle[]; targetSets: number }[],
  groupOf: (m: Muscle) => string,
): string[] {
  const sets = new Map<string, number>();
  const add = (m: Muscle, n: number) => { const g = groupOf(m); sets.set(g, (sets.get(g) ?? 0) + n); };
  for (const e of exercises) {
    add(e.primaryMuscle, e.targetSets);
    for (const s of e.secondaryMuscles) if (s !== e.primaryMuscle) add(s, 0.5 * e.targetSets);
  }
  return [...sets.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([g]) => g);
}
