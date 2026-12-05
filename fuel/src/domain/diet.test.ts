import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDiet } from './diet.ts';

const T = (o: Partial<{ analysis: string[]; allergens: string[]; labels: string[]; ingredients: string[] }>) =>
  ({ analysis: [], allergens: [], labels: [], ingredients: [], ...o });

test('vegan', () => {
  assert.equal(checkDiet(T({ analysis: ['en:vegan'] }), 'vegan', []).fits, true);
  const milk = checkDiet(T({ analysis: ['en:non-vegan'], allergens: ['en:milk'] }), 'vegan', []);
  assert.equal(milk.fits, false);
  assert.match(milk.problems[0], /milk/);
  assert.deepEqual(checkDiet(T({}), 'vegan', []).unknown, ['vegan status unknown']);
});

test('vegetarian and pescatarian with fish', () => {
  const tuna = T({ analysis: ['en:non-vegetarian'], allergens: ['en:fish'] });
  assert.equal(checkDiet(tuna, 'vegetarian', []).fits, false);
  assert.equal(checkDiet(tuna, 'pescatarian', []).problems.length, 0);
  assert.equal(checkDiet(T({ ingredients: ['en:chicken'] }), 'pescatarian', []).fits, false);
});

test('avoid flags', () => {
  assert.deepEqual(checkDiet(T({ allergens: ['en:gluten', 'en:milk'] }), 'none', ['gluten', 'lactose']).problems, ['contains gluten', 'contains milk (lactose)']);
  assert.equal(checkDiet(T({ allergens: ['en:milk'], labels: ['en:lactose-free'] }), 'none', ['lactose']).fits, true);
  assert.equal(checkDiet(T({}), 'none', []).fits, true);
});
