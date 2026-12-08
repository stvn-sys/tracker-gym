import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapToList, stepInList, WEIGHT_CATALOG, stepWeight, supportsAttachment, supportsBrand, supportsLaterality } from './equipment.ts';

test('stepWeight adds/subtracts and never goes below 0', () => {
  assert.equal(stepWeight(20, 2), 22);
  assert.equal(stepWeight(30, 2.27), 32.27);
  assert.equal(stepWeight(30, 1.25), 31.25);
  assert.equal(stepWeight(1, 2.5, -1), 0);
});

test('option availability per equipment', () => {
  assert.ok(supportsLaterality('dumbbell') && supportsLaterality('cable') && supportsLaterality('machine'));
  assert.ok(supportsLaterality('barbell'));
  assert.ok(supportsAttachment('cable') && !supportsAttachment('machine'));
  assert.ok(supportsBrand('machine') && supportsBrand('smith') && !supportsBrand('dumbbell') && !supportsBrand('cable'));
});

test('equipmentDetail describes the sub-type', async () => {
  const { equipmentDetail } = await import('./equipment.ts');
  assert.equal(equipmentDetail({ equipment: 'barbell', barType: 'Trap bar' }), 'Bar · Trap bar');
  assert.equal(equipmentDetail({ equipment: 'cable', pulleys: 2, attachment: 'Rope' }), 'Cable · 2 pulleys · Rope');
  const brands = [{ id: 'm', name: 'Matrix', series: [{ id: 'v', name: 'Versa' }] }];
  assert.equal(equipmentDetail({ equipment: 'machine', brandId: 'm', seriesId: 'v' }, brands), 'Machine · Matrix Versa');
});

test('detail lines: machine, brand, type', async () => {
  const { detailLines } = await import('./equipment.ts');
  const brands = [{ id: 'm', name: 'Matrix', series: [{ id: 'v', name: 'Versa' }] }];
  assert.deepEqual(detailLines({ equipment: 'machine', machineLoad: 'pin', brandId: 'm', seriesId: 'v', machineId: 'x' }, brands, [{ id: 'x', name: 'Leg Extension' }]), [
    { label: 'Machine', value: 'Leg Extension' }, { label: 'Brand', value: 'Matrix • Versa' }, { label: 'Type', value: 'Weight stack' },
  ]);
  assert.deepEqual(detailLines({ equipment: 'cable', pulleys: 2, attachment: 'Cuff', laterality: 'unilateral' }).map((l) => l.label), ['Type', 'Attachment', 'Side']);
});

test('weight lists: step and snap', () => {
  const l = [10, 12, 14, 16, 20];
  assert.equal(stepInList(l, 12, 1), 14);
  assert.equal(stepInList(l, 13, 1), 14);
  assert.equal(stepInList(l, 13, -1), 12);
  assert.equal(stepInList(l, 20, 1), 20);
  assert.equal(stepInList(l, null, 1), 10);
  assert.equal(stepInList([], 10, 1), null);
  assert.equal(snapToList(l, 17), 16);
  assert.equal(snapToList(l, 18), 20);
  assert.ok(WEIGHT_CATALOG.dumbbell.includes(22.5));
});
