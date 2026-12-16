import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withNewMuscles } from './muscles.ts';

test('withNewMuscles puts new built-in muscles in their own group', () => {
  const mine = [
    { name: 'Glutes', region: 'lower' as const, muscles: ['glutes', 'glute_medius'] },
    { name: 'My legs', region: 'lower' as const, muscles: ['adductors', 'abductors', 'hip_flexors', 'quads'] },
  ];
  const out = withNewMuscles(mine);
  assert.ok(out[0].muscles.includes('glute_minimus') && out[0].muscles.includes('tfl'));
  assert.ok(out[1].muscles.includes('psoas') && out[1].muscles.includes('gracilis'));
  assert.deepEqual(withNewMuscles(out), out);
});
