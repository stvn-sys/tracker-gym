/**
 * Muscles you can pick for an exercise. Ids of the original muscles are kept so
 * existing exercises keep working; labels were made more specific.
 */
const BUILTIN_MUSCLES = [
  'upper_chest', 'chest', 'lower_chest',
  'front_delts', 'side_delts', 'rear_delts', 'subscapularis', 'infraspinatus', 'supraspinatus',
  'lats', 'teres_major', 'traps', 'mid_traps', 'rhomboids', 'lower_back',
  'biceps', 'brachialis', 'triceps', 'forearms', 'forearm_extensors', 'brachioradialis', 'wrist_deviators',
  'neck', 'neck_extensors', 'scalenes', 'levator_scapulae',
  'abs', 'obliques',
  'hip_flexors', 'glutes', 'glute_medius', 'glute_minimus', 'deep_hip_rotators', 'tfl', 'abductors', 'adductors',
  'sartorius', 'psoas', 'pectineus', 'gracilis',
  'quads', 'hamstrings', 'calves', 'soleus', 'tibialis',
] as const;
/** A muscle id: a built-in one above, or one you added ("custom-…"). */
export type Muscle = string;
type BuiltinMuscle = (typeof BUILTIN_MUSCLES)[number];

const BUILTIN_LABEL: Record<BuiltinMuscle, string> = {
  upper_chest: 'Upper chest', chest: 'Mid chest', lower_chest: 'Lower chest',
  front_delts: 'Front delts', side_delts: 'Side delts', rear_delts: 'Rear delts',
  subscapularis: 'Subscapularis', infraspinatus: 'Infraspinatus / teres minor', supraspinatus: 'Supraspinatus',
  lats: 'Lats', teres_major: 'Teres major', traps: 'Upper traps', mid_traps: 'Mid/lower traps', rhomboids: 'Rhomboids', lower_back: 'Erectors',
  biceps: 'Biceps', brachialis: 'Brachialis', triceps: 'Triceps', forearms: 'Forearm flexors', forearm_extensors: 'Forearm extensors',
  brachioradialis: 'Brachioradialis', wrist_deviators: 'Wrist deviators',
  neck: 'Neck flexors', neck_extensors: 'Neck extensors', scalenes: 'Scalenes', levator_scapulae: 'Levator scapulae',
  abs: 'Abs', obliques: 'Obliques',
  hip_flexors: 'Hip flexors', glutes: 'Glute max', glute_medius: 'Glute medius', glute_minimus: 'Glute minimus',
  deep_hip_rotators: 'Deep hip rotators', tfl: 'TFL', abductors: 'Abductors', adductors: 'Adductors',
  sartorius: 'Sartorius', psoas: 'Psoas', pectineus: 'Pectineus', gracilis: 'Gracilis',
  quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves (gastrocnemius)', soleus: 'Soleus', tibialis: 'Tibialis',
};

/** Your changes to the muscle list (Settings › Muscle groups): new names, added and deleted muscles. */
export interface MuscleEdits { names: Record<string, string>; custom: { id: string; label: string }[]; removed: string[] }
export const NO_MUSCLE_EDITS: MuscleEdits = { names: {}, custom: [], removed: [] };

/** Every muscle you can pick (built-in minus deleted, plus your own). Updated by applyMuscleEdits. */
export const MUSCLES: Muscle[] = [...BUILTIN_MUSCLES];
/** Display name of each muscle (your names override the built-in ones). Updated by applyMuscleEdits. */
export const MUSCLE_LABEL: Record<Muscle, string> = { ...BUILTIN_LABEL };

/** Applies your muscle edits to MUSCLES and MUSCLE_LABEL (in place, like the theme colors). */
export function applyMuscleEdits(e: MuscleEdits | null | undefined) {
  const edits = e ?? NO_MUSCLE_EDITS;
  const list = [...BUILTIN_MUSCLES.filter((m) => !edits.removed.includes(m)), ...edits.custom.map((c) => c.id).filter((id) => !edits.removed.includes(id))];
  MUSCLES.splice(0, MUSCLES.length, ...list);
  for (const k of Object.keys(MUSCLE_LABEL)) delete MUSCLE_LABEL[k];
  Object.assign(MUSCLE_LABEL, BUILTIN_LABEL, Object.fromEntries(edits.custom.map((c) => [c.id, c.label])), edits.names);
}
/** Label for any muscle id, also one that was deleted. */
export const muscleLabel = (m: Muscle) => MUSCLE_LABEL[m] ?? (BUILTIN_LABEL as Record<string, string>)[m] ?? m;

export { EQUIPMENT, EQUIPMENT_LABEL, type Equipment } from './equipment.ts';

/** Muscle groups: specific muscles roll up to these (library filter, picker sections). */
export const MUSCLE_GROUPS: Record<string, Muscle[]> = {
  Chest: ['upper_chest', 'chest', 'lower_chest'],
  Lats: ['lats', 'teres_major'],
  Shoulders: ['front_delts', 'side_delts', 'rear_delts', 'subscapularis', 'infraspinatus', 'supraspinatus'],
  'Upper back': ['traps', 'mid_traps', 'rhomboids'],
  Triceps: ['triceps'],
  Biceps: ['biceps', 'brachialis'],
  Forearms: ['forearms', 'forearm_extensors', 'brachioradialis', 'wrist_deviators'],
  Neck: ['neck', 'neck_extensors', 'scalenes', 'levator_scapulae'],
  Erectors: ['lower_back'],
  Quads: ['quads'],
  Hamstrings: ['hamstrings'],
  Thighs: ['adductors', 'abductors', 'hip_flexors', 'psoas', 'sartorius', 'pectineus', 'gracilis'],
  Glutes: ['glutes', 'glute_medius', 'glute_minimus', 'deep_hip_rotators', 'tfl'],
  Calves: ['calves', 'soleus', 'tibialis'],
  Core: ['abs', 'obliques'],
};

/** Big groups in pickers: each holds smaller groups (Back › Lats, Upper back, Erectors). Groups not listed stand alone. */
export const PARENT_GROUPS: { name: string; groups: string[] }[] = [
  { name: 'Chest', groups: ['Chest'] },
  { name: 'Back', groups: ['Lats', 'Upper back', 'Erectors'] },
  { name: 'Shoulders', groups: ['Shoulders'] },
  { name: 'Arms', groups: ['Biceps', 'Triceps', 'Forearms'] },
  { name: 'Neck', groups: ['Neck'] },
  { name: 'Legs', groups: ['Quads', 'Hamstrings', 'Thighs', 'Glutes', 'Calves'] },
  { name: 'Core', groups: ['Core'] },
];

/** The big groups for a list of (possibly custom) group names, in picker order. */
export function parentGroups(names: string[]): { name: string; groups: string[] }[] {
  const out = PARENT_GROUPS.map((p) => ({ name: p.name, groups: p.groups.filter((g) => names.includes(g)) })).filter((p) => p.groups.length);
  const used = new Set(out.flatMap((p) => p.groups));
  for (const g of names) if (!used.has(g)) out.push({ name: g, groups: [g] });
  return out;
}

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
  // Deleted muscles drop out of every group.
  const all = defs.map((g) => ({ ...g, muscles: g.muscles.filter((m) => MUSCLES.includes(m)) }));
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

/** Adds built-in muscles that are in none of your groups to the group they belong to by default. */
export function withNewMuscles(groups: MuscleGroupDef[]): MuscleGroupDef[] {
  const used = new Set(groups.flatMap((g) => g.muscles));
  const out = groups.map((g) => ({ ...g, muscles: [...g.muscles] }));
  for (const def of DEFAULT_GROUPS) {
    const missing = def.muscles.filter((m) => !used.has(m));
    if (!missing.length) continue;
    // Same group by name, else the group that holds most of the default group's other muscles.
    const target = out.find((g) => g.name === def.name)
      ?? out.find((g) => def.muscles.some((m) => g.muscles.includes(m)));
    if (target) { target.muscles.push(...missing); missing.forEach((m) => used.add(m)); }
  }
  return out;
}
