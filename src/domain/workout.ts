/** Pure workout helpers (no DB, no React) so they can be unit tested. */

export interface SetLike {
  weightKg: number | null;
  reps: number | null;
  /** Right side of a unilateral set. */
  weightKgR?: number | null;
  repsR?: number | null;
  isWarmup: boolean;
  completedAt: number | null;
}

/** Both sides of a set as separate (weight, reps) pairs; one pair for a normal set. */
export function sidesOf(s: Pick<SetLike, 'weightKg' | 'reps' | 'weightKgR' | 'repsR'>): { weightKg: number | null; reps: number | null }[] {
  return s.repsR != null || s.weightKgR != null ? [{ weightKg: s.weightKg, reps: s.reps }, { weightKg: s.weightKgR ?? null, reps: s.repsR ?? null }] : [{ weightKg: s.weightKg, reps: s.reps }];
}

/** Epley estimated 1RM: weight × (1 + reps / 30). A single is its own 1RM. */
export function epley(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/** Total volume (kg × reps) of completed working sets. */
export function volumeKg(sets: SetLike[]): number {
  let sum = 0;
  for (const s of sets) {
    if (!s.completedAt || s.isWarmup) continue;
    for (const x of sidesOf(s)) if (x.weightKg && x.reps) sum += x.weightKg * x.reps;
  }
  return sum;
}

/** Best e1RM among completed working sets (sets above 12 reps are ignored as too inaccurate). */
export function bestE1rm(sets: SetLike[], maxReps = 12): number {
  let best = 0;
  for (const s of sets) {
    if (!s.completedAt || s.isWarmup) continue;
    for (const x of sidesOf(s)) if (x.weightKg && x.reps && x.reps <= maxReps) best = Math.max(best, epley(x.weightKg, x.reps));
  }
  return best;
}

/**
 * Warm-up ramp toward the first working weight: 40%×10, 60%×5, 80%×3,
 * rounded down to the exercise's increment. Skips steps that round to 0.
 */
export function warmupSets(workingKg: number, incrementKg: number): { weightKg: number; reps: number }[] {
  const step = incrementKg > 0 ? incrementKg : 2.5;
  const out: { weightKg: number; reps: number }[] = [];
  for (const [pct, reps] of [[0.4, 10], [0.6, 5], [0.8, 3]] as const) {
    const w = Math.floor((workingKg * pct) / step) * step;
    if (w > 0 && !out.some((o) => o.weightKg === w)) out.push({ weightKg: Math.round(w * 100) / 100, reps });
  }
  return out;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

/**
 * Workout length in minutes/hours only, rounded up to the next minute:
 * 2m30s → "3min", 2h21m52s → "2h22m", 2h00m00s → "2h".
 */
export function formatWorkoutDuration(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  if (totalMin < 60) return `${totalMin}min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m ? `${h}h${m}m` : `${h}h`;
}

/** RIR target meaning "to failure" (shown as F). */
export const RIR_FAIL = -1;

/** Rep range target of a set (rir is old data and no longer used). */
export interface SetTarget { min: number | null; max: number | null; rir?: number | null }

/** "4–6", "8"; empty when there's no target. */
export function formatTarget(t: SetTarget | null | undefined): string {
  if (!t) return '';
  return t.min != null ? (t.max != null && t.max > t.min ? `${t.min}–${t.max}` : `${t.min}`) : '';
}

/**
 * N warm-up sets ramping up to the working weight: 1 → 50%×8, 2 → 50%×8, 75%×3,
 * 3 → 40%×10, 60%×5, 80%×3; more sets spread evenly from 40% to 85%.
 */
export function warmupRamp(workingKg: number, incrementKg: number, n: number): { weightKg: number; reps: number }[] {
  const step = incrementKg > 0 ? incrementKg : 2.5;
  const plan: [number, number][] =
    n <= 0 ? [] : n === 1 ? [[0.5, 8]] : n === 2 ? [[0.5, 8], [0.75, 3]] : n === 3 ? [[0.4, 10], [0.6, 5], [0.8, 3]]
      : Array.from({ length: n }, (_, i) => [0.4 + (0.45 * i) / (n - 1), Math.max(1, Math.round(10 - (8 * i) / (n - 1)))]);
  return plan.map(([pct, reps]) => ({ weightKg: Math.round(Math.max(step, Math.floor((workingKg * pct) / step) * step) * 100) / 100, reps }));
}

/**
 * "Auto" suggestion for a set from the same set last session and its target:
 * reach the top of the rep range → add one increment and go back
 * to the bottom of the range; below the range → same weight, aim for the bottom; else same weight, one more rep.
 */
export function autoSuggest(
  prev: { weightKg: number | null; reps: number | null } | undefined,
  target: SetTarget | null | undefined,
  incrementKg: number,
): { weightKg: number | null; reps: number } | null {
  if (!prev || prev.reps == null) return null;
  const min = target?.min ?? prev.reps;
  const max = target?.max != null && target.max >= min ? target.max : min;
  const step = incrementKg > 0 ? incrementKg : 2.5;
  if (prev.weightKg == null) return { weightKg: null, reps: prev.reps >= max ? prev.reps + 1 : Math.max(prev.reps, min) };
  if (prev.reps >= max) return { weightKg: Math.round((prev.weightKg + step) * 100) / 100, reps: min };
  if (prev.reps < min) return { weightKg: prev.weightKg, reps: min };
  return { weightKg: prev.weightKg, reps: Math.min(prev.reps + 1, max) };
}

const DAY_MS = 86_400_000;

/** Midnight (local) of the first day of the week containing `t`; weekStart 0 = Sunday, 1 = Monday. */
export function weekStartOf(t: number, weekStart: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  const back = (d.getDay() - weekStart + 7) % 7;
  d.setDate(d.getDate() - back);
  return d.getTime();
}

/** The 7 local midnights of a week (DST-safe: built from calendar dates). */
export function weekDays(start: number): number[] {
  const d0 = new Date(start);
  return Array.from({ length: 7 }, (_, i) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i).getTime());
}

/** "Week N" counted from the week of `first` (1-based); null without a first workout. */
export function weekNumber(first: number | null, t: number, weekStart: number): number | null {
  if (first == null) return null;
  const a = weekStartOf(first, weekStart);
  const b = weekStartOf(t, weekStart);
  return Math.max(1, Math.round((b - a) / (7 * DAY_MS)) + 1);
}
