import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftExercise, toBlocks } from './order.ts';

// a1,a2,a3 superset A; b single; c1,c2 superset C; d single
const sid: Record<string, string | null> = { a1: 'A', a2: 'A', a3: 'A', b: null, c1: 'C', c2: 'C', d: null };
const of = (id: string) => sid[id];
const order = ['a1', 'a2', 'a3', 'b', 'c1', 'c2', 'd'];

test('toBlocks groups supersets', () => {
  assert.deepEqual(toBlocks(order, of), [['a1', 'a2', 'a3'], ['b'], ['c1', 'c2'], ['d']]);
});

test('shift inside a superset', () => {
  assert.deepEqual(shiftExercise(order, 'a3', -2, of), ['a3', 'a1', 'a2', 'b', 'c1', 'c2', 'd']);
  assert.deepEqual(shiftExercise(order, 'a1', 1, of), ['a2', 'a1', 'a3', 'b', 'c1', 'c2', 'd']);
});

test('shift a single over blocks', () => {
  assert.deepEqual(shiftExercise(order, 'b', 1, of), ['a1', 'a2', 'a3', 'c1', 'c2', 'b', 'd']);
  assert.deepEqual(shiftExercise(order, 'd', -1, of), ['a1', 'a2', 'a3', 'b', 'd', 'c1', 'c2']);
  assert.deepEqual(shiftExercise(order, 'b', -1, of), ['b', 'a1', 'a2', 'a3', 'c1', 'c2', 'd']);
});

test('shift a superset out of its group moves the whole block', () => {
  assert.deepEqual(shiftExercise(order, 'a3', 1, of), ['b', 'a1', 'a2', 'a3', 'c1', 'c2', 'd']);
  assert.deepEqual(shiftExercise(order, 'c1', -1, of), ['a1', 'a2', 'a3', 'c1', 'c2', 'b', 'd']);
  assert.deepEqual(shiftExercise(order, 'b', 0, of), order);
});
