/**
 * Muscles you can pick for an exercise. Ids of the original muscles are kept so
 * existing exercises keep working; labels were made more specific.
 */
export const MUSCLES = [
  'upper_chest', 'chest', 'lower_chest',
  'front_delts', 'side_delts', 'rear_delts', 'subscapularis', 'infraspinatus', 'supraspinatus',
  'lats', 'teres_major', 'traps', 'mid_traps', 'rhomboids', 'lower_back',
  'biceps', 'brachialis', 'triceps', 'forearms', 'forearm_extensors',
  'neck',
  'abs', 'obliques',
  'hip_flexors', 'glutes', 'glute_medius', 'abductors', 'adductors',
  'quads', 'hamstrings', 'calves', 'soleus', 'tibialis',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  upper_chest: 'Upper chest', chest: 'Mid chest', lower_chest: 'Lower chest',
  front_delts: 'Front delts', side_delts: 'Side delts', rear_delts: 'Rear delts',
  subscapularis: 'Subscapularis', infraspinatus: 'Infraspinatus / teres minor', supraspinatus: 'Supraspinatus',
  lats: 'Lats', teres_major: 'Teres major', traps: 'Upper traps', mid_traps: 'Mid/lower traps', rhomboids: 'Rhomboids', lower_back: 'Erectors',
  biceps: 'Biceps', brachialis: 'Brachialis', triceps: 'Triceps', forearms: 'Forearm flexors', forearm_extensors: 'Forearm extensors',
  neck: 'Neck',
  abs: 'Abs', obliques: 'Obliques',
  hip_flexors: 'Hip flexors', glutes: 'Glute max', glute_medius: 'Glute medius', abductors: 'Abductors', adductors: 'Adductors',
  quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves (gastrocnemius)', soleus: 'Soleus', tibialis: 'Tibialis',
};

export { EQUIPMENT, EQUIPMENT_LABEL, type Equipment } from './equipment.ts';

/** Muscle groups: specific muscles roll up to these (library filter, picker sections). */
export const MUSCLE_GROUPS: Record<string, Muscle[]> = {
  Chest: ['upper_chest', 'chest', 'lower_chest'],
  Lats: ['lats', 'teres_major'],
  Shoulders: ['front_delts', 'side_delts', 'rear_delts', 'subscapularis', 'infraspinatus', 'supraspinatus'],
  'Upper back': ['traps', 'mid_traps', 'rhomboids'],
  Triceps: ['triceps'],
  Biceps: ['biceps', 'brachialis'],
  Forearms: ['forearms', 'forearm_extensors'],
  Neck: ['neck'],
  Erectors: ['lower_back'],
  Quads: ['quads'],
  Hamstrings: ['hamstrings'],
  Thighs: ['adductors', 'abductors', 'hip_flexors'],
  Glutes: ['glutes', 'glute_medius'],
  Calves: ['calves', 'soleus', 'tibialis'],
  Core: ['abs', 'obliques'],
};

export const groupOf = (m: Muscle) => Object.entries(MUSCLE_GROUPS).find(([, l]) => l.includes(m))?.[0] ?? 'Other';

/** Two big regions for pickers. Abs and obliques count as lower body. */
export const MUSCLE_REGIONS: { label: string; groups: string[]; muscles: Muscle[] }[] = [
  { label: 'Upper body', groups: ['Chest', 'Lats', 'Shoulders', 'Upper back', 'Triceps', 'Biceps', 'Forearms', 'Neck', 'Erectors'], muscles: [] },
  { label: 'Lower body', groups: ['Quads', 'Hamstrings', 'Thighs', 'Glutes', 'Calves', 'Core'], muscles: [] },
].map((r) => ({ ...r, muscles: r.groups.flatMap((g) => MUSCLE_GROUPS[g]) }));

export interface MuscleGroupDef { name: string; region: 'upper' | 'lower'; muscles: Muscle[] }

/** Built-in groups as editable definitions. */
export const DEFAULT_GROUPS: MuscleGroupDef[] = MUSCLE_REGIONS.flatMap((r) =>
  r.groups.map((g) => ({ name: g, region: r.label === 'Upper body' ? 'upper' as const : 'lower' as const, muscles: [...MUSCLE_GROUPS[g]] })));

/**
 * Lookup tables from a list of group definitions. Muscles in no group land in
 * "Other" so they can still be picked; a muscle in several groups uses the first.
 */
export function buildGroups(defs: MuscleGroupDef[]) {
  const all = [...defs];
  const used = new Set(all.flatMap((g) => g.muscles));
  const rest = MUSCLES.filter((m) => !used.has(m));
  if (rest.length) all.push({ name: 'Other', region: 'upper', muscles: rest });
  const GROUPS: Record<string, Muscle[]> = Object.fromEntries(all.map((g) => [g.name, g.muscles]));
  const owner = new Map<Muscle, string>();
  for (const g of all) for (const m of g.muscles) if (!owner.has(m)) owner.set(m, g.name);
  const REGIONS = (['upper', 'lower'] as const).map((r) => {
    const groups = all.filter((g) => g.region === r).map((g) => g.name);
    return { label: r === 'upper' ? 'Upper body' : 'Lower body', groups, muscles: [...new Set(groups.flatMap((g) => GROUPS[g]))] };
  });
  return { GROUPS, REGIONS, groupOf: (m: Muscle) => owner.get(m) ?? 'Other' };
}
