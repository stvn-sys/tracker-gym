import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barWeightKg, PLATES_KG, platesPerSide } from './plates.ts';

test('plates per side', () => {
  assert.deepEqual(platesPerSide(100, 20, PLATES_KG), { plates: [25, 15], rest: 0 });
  assert.deepEqual(platesPerSide(62.5, 20, PLATES_KG), { plates: [20, 1.25], rest: 0 });
  assert.deepEqual(platesPerSide(21, 20, PLATES_KG), { plates: [], rest: 1 });
  assert.equal(platesPerSide(10, 20, PLATES_KG), null);
  assert.equal(barWeightKg('EZ bar'), 10);
  assert.equal(barWeightKg(null), 20);
});

test('plates from stock use only what you have', async () => {
  const { platesFromStock } = await import('./plates.ts');
  const noTwentyFive = [{ kg: 20, max: 4 }, { kg: 10, max: 4 }, { kg: 5, max: 4 }, { kg: 2.5, max: 4 }];
  assert.deepEqual(platesFromStock(25, noTwentyFive), { plates: [20, 5], loadedKg: 25, exact: true });
  assert.deepEqual(platesFromStock(30, noTwentyFive), { plates: [20, 10], loadedKg: 30, exact: true });
  // Only one 20 available: 40 needs 20 + 10 + 10.
  assert.deepEqual(platesFromStock(40, [{ kg: 20, max: 1 }, { kg: 10, max: 2 }]).plates, [20, 10, 10]);
  // Not possible exactly → heaviest below.
  const r = platesFromStock(13, [{ kg: 5, max: 2 }]);
  assert.deepEqual(r, { plates: [5, 5], loadedKg: 10, exact: false });
  assert.equal(platesFromStock(0, noTwentyFive).plates.length, 0);
  assert.deepEqual(platesFromStock(30, [{ kg: 20, max: 4 }, { kg: 15, max: 2 }, { kg: 10, max: 4 }]).plates, [20, 10]);
});
