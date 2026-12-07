import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitStack } from './stack.ts';

const stack = Array.from({ length: 21 }, (_, i) => 5 + i * 5);

test('pin and mini plates', () => {
  assert.deepEqual(fitStack(45, stack, [1.25, 2.5]), { pinKg: 45, minis: [], totalKg: 45, exact: true });
  assert.deepEqual(fitStack(46.25, stack, [1.25, 2.5]), { pinKg: 45, minis: [1.25], totalKg: 46.25, exact: true });
  assert.deepEqual(fitStack(48.75, stack, [1.25, 2.5]), { pinKg: 45, minis: [1.25, 2.5], totalKg: 48.75, exact: true });
  const off = fitStack(47, stack, []);
  assert.equal(off.pinKg, 45);
  assert.equal(off.exact, false);
  assert.equal(fitStack(2, stack, []).pinKg, 5);
});
