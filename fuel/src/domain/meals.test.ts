import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bottlesToGoal, DEFAULT_SPLIT, localDate, mealForTime, mealGoal, MEALS, mergeOrder, shiftDate, splitPortion, sumMacros, waterGlasses } from './meals.ts';

const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);

test('quick add meal by time', () => {
  assert.equal(mealForTime(at(7)), 'breakfast');
  assert.equal(mealForTime(at(11, 59)), 'breakfast');
  assert.equal(mealForTime(at(12)), 'lunch');
  assert.equal(mealForTime(at(16, 59)), 'lunch');
  assert.equal(mealForTime(at(17)), 'dinner');
  assert.equal(mealForTime(at(20)), 'snacks');
  assert.equal(mealForTime(at(23, 59)), 'snacks');
});

test('bottles to goal', () => {
  assert.equal(bottlesToGoal(1500, 500), 3);
  assert.equal(bottlesToGoal(1600, 500), 4);
  assert.equal(bottlesToGoal(0, 500), 0);
});

test('sumMacros', () => {
  assert.deepEqual(sumMacros([{ calories: 100, proteinG: 10, fatG: 1, carbsG: 5 }, { calories: 50, proteinG: 0, fatG: 2, carbsG: 10 }]),
    { calories: 150, proteinG: 10, fatG: 3, carbsG: 15 });
});

test('localDate with offset crosses months', () => {
  assert.equal(localDate(new Date(2026, 0, 31), 1), '2026-02-01');
});

test('mergeOrder keeps saved order and adds new cards', () => {
  assert.deepEqual(mergeOrder(['b', 'x', 'a'], ['a', 'b', 'c']), ['b', 'a', 'c']);
  assert.deepEqual(mergeOrder(null, ['a', 'b']), ['a', 'b']);
});

test('meal goals are shares of the day goal and always cover the whole day', () => {
  const day = { calories: 2000, proteinG: 160, fatG: 80, carbsG: 200 };
  assert.equal(mealGoal(day, DEFAULT_SPLIT, 'lunch').calories, 800);
  const odd = { breakfast: 20, lunch: 20, dinner: 10, snacks: 0 };
  assert.equal(mealGoal(day, odd, 'breakfast').calories, 800);
  assert.equal(mealGoal(day, odd, 'snacks').calories, 0);
  const zero = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };
  assert.equal(sumMacros(MEALS.map((m) => mealGoal(day, zero, m))).calories, 2000);
});

test('portion is split off the food name', () => {
  assert.deepEqual(splitPortion('Kwark (Jumbo) · 150 g'), { title: 'Kwark (Jumbo)', portion: '150 g' });
  assert.deepEqual(splitPortion('Banana'), { title: 'Banana', portion: null });
});

test('water glasses cover the goal', () => {
  assert.deepEqual(waterGlasses(3000), { count: 12, ml: 250 });
  const big = waterGlasses(5000);
  assert.ok(big.count <= 14 && big.count * big.ml >= 5000);
});

test('shiftDate crosses months and years', () => {
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDate('2026-03-01', -1), '2026-02-28');
});
