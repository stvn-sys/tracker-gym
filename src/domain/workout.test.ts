import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoSuggest, bestE1rm, epley, formatDuration, formatTarget, volumeKg, warmupRamp, warmupSets, weekDays, weekNumber, weekStartOf } from './workout.ts';

const done = (weightKg: number, reps: number, isWarmup = false) => ({ weightKg, reps, isWarmup, completedAt: 1 });

test('epley', () => {
  assert.equal(epley(100, 1), 100);
  assert.ok(Math.abs(epley(100, 5) - 116.667) < 0.01);
  assert.equal(epley(0, 5), 0);
});

test('volume and best e1RM ignore warm-ups and unfinished sets', () => {
  const sets = [done(60, 10, true), done(100, 5), done(100, 4), { weightKg: 200, reps: 5, isWarmup: false, completedAt: null }];
  assert.equal(volumeKg(sets), 900);
  assert.ok(Math.abs(bestE1rm(sets) - epley(100, 5)) < 1e-9);
});

test('warm-up ramp rounds to the increment', () => {
  assert.deepEqual(warmupSets(100, 2.5), [{ weightKg: 40, reps: 10 }, { weightKg: 60, reps: 5 }, { weightKg: 80, reps: 3 }]);
  assert.deepEqual(warmupSets(5, 2.5), [{ weightKg: 2.5, reps: 5 }]);
});

test('formatDuration', () => {
  assert.equal(formatDuration(65_000), '1:05');
  assert.equal(formatDuration(3_725_000), '1:02:05');
});

test('formatWorkoutDuration rounds up to minutes', async () => {
  const { formatWorkoutDuration } = await import('./workout.ts');
  assert.equal(formatWorkoutDuration(150_000), '3min');
  assert.equal(formatWorkoutDuration((2 * 3600 + 21 * 60 + 52) * 1000), '2h22m');
  assert.equal(formatWorkoutDuration(2 * 3600 * 1000), '2h');
  assert.equal(formatWorkoutDuration(59 * 60 * 1000 + 1), '1h');
  assert.equal(formatWorkoutDuration(20_000), '1min');
});


test('formatTarget', () => {
  assert.equal(formatTarget({ min: 4, max: 6, rir: 1 }), '4–6');
  assert.equal(formatTarget({ min: 8, max: 8 }), '8');
  assert.equal(formatTarget({ min: null, max: null, rir: 2 }), '');
  assert.equal(formatTarget(null), '');
});

test('warmupRamp counts and weights', () => {
  assert.deepEqual(warmupRamp(100, 2.5, 1), [{ weightKg: 50, reps: 8 }]);
  assert.deepEqual(warmupRamp(100, 2.5, 3).map((s) => s.weightKg), [40, 60, 80]);
  assert.equal(warmupRamp(100, 2.5, 5).length, 5);
  assert.deepEqual(warmupRamp(100, 2.5, 0), []);
  assert.equal(warmupRamp(5, 2.5, 1)[0].weightKg, 2.5);
});

test('autoSuggest progression', () => {
  const t = { min: 4, max: 6 };
  assert.deepEqual(autoSuggest({ weightKg: 100, reps: 6 }, t, 2.5), { weightKg: 102.5, reps: 4 });
  assert.deepEqual(autoSuggest({ weightKg: 100, reps: 5 }, t, 2.5), { weightKg: 100, reps: 6 });
  assert.deepEqual(autoSuggest({ weightKg: 100, reps: 3 }, t, 2.5), { weightKg: 100, reps: 4 });
  assert.deepEqual(autoSuggest({ weightKg: null, reps: 10 }, { min: 8, max: 10 }, 2.5), { weightKg: null, reps: 11 });
  assert.equal(autoSuggest(undefined, t, 2.5), null);
});


test('week helpers', () => {
  const wed = new Date(2026, 11, 9, 15, 30).getTime(); // Wed 9 Dec 2026
  assert.equal(new Date(weekStartOf(wed, 1)).getDate(), 7);
  assert.equal(new Date(weekStartOf(wed, 0)).getDate(), 6);
  const days = weekDays(weekStartOf(wed, 1));
  assert.equal(days.length, 7);
  assert.equal(new Date(days[6]).getDate(), 13);
  assert.equal(weekNumber(new Date(2026, 10, 30).getTime(), wed, 1), 2);
  assert.equal(weekNumber(null, wed, 1), null);
});

test('unilateral sets count both sides', () => {
  const s = { weightKg: 20, reps: 10, weightKgR: 22, repsR: 8, isWarmup: false, completedAt: 1 };
  assert.equal(volumeKg([s]), 20 * 10 + 22 * 8);
  assert.equal(Math.round(bestE1rm([s])), Math.round(Math.max(20 * (1 + 10 / 30), 22 * (1 + 8 / 30))));
});
