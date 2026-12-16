import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_WEIGHT_LISTS, EQUIPMENT, type Equipment, type WeightListEq, type CustomEquipment } from '../data/equipment';
import type { Accent, ThemeName } from '../theme/colors';
import { barWeightKg, DEFAULT_BUMPERS, DEFAULT_INVENTORY, type PlateStock } from '../domain/plates';
import { NO_MUSCLE_EDITS, withNewMuscles, type MuscleEdits, type MuscleGroupDef } from '../data/muscles';
import { getJSON, setJSON } from './kv';

/** One gym and what it has. brandIds null = every machine brand. */
export interface GymSetup {
  id: string;
  name: string;
  equipment: Equipment[];
  barTypes: string[];
  barWeights: Record<string, number>;
  brandIds: string[] | null;
  attachmentsByEq: Partial<Record<Equipment, string[]>>;
  plateInventory: PlateStock[];
  /** Bumper plates (pairs), kept apart from the normal plates. */
  bumperInventory: PlateStock[];
  /** Dumbbell / kettlebell / medicine ball weights this gym has (kg). */
  weightLists: Record<WeightListEq, number[]>;
  /** Series this gym has (null = every series of its brands). */
  seriesIds: string[] | null;
  /** Machines (stations) at this gym, e.g. Matrix Versa Leg Extension. */
  machines: Machine[];
  /** Brands shown under Cables at this gym (their stations are machines of kind 'cable'). */
  cableBrandIds?: string[];
  /** Categories this gym shares with the other gyms that share them (one common pool). */
  shared: Partial<Record<ShareKey, boolean>>;
}

/** A machine/station at a gym with its own settings (separate from exercises). */
export interface Machine {
  id: string;
  name: string;
  brandId: string | null;
  seriesId: string | null;
  load: 'pin' | 'plate';
  /** Assisted machine (dip/chin, Nordic…): the weight is help, logged as −kg. */
  assisted?: boolean;
  /** Cable station: number of pulleys (1–4). */
  pulleys?: number;
  /** Plate-loaded: number of horns plates go on (default 2, one per side). */
  horns?: 1 | 2;
  unit: 'kg' | 'lbs';
  /** Pin-loaded: every weight on the stack, in kg, light to heavy. */
  stackKg: number[];
  /** Mini/add-on plates for the stack, in kg. */
  miniPlatesKg: number[];
  /** Normal machine or a smith machine (smith machines have a bar with a base weight). */
  kind?: 'machine' | 'smith' | 'cable';
  /** Attachments this machine has (on top of the gym's attachments for every machine). */
  attachments?: string[];
  /** Smith machine: weight of the empty bar (kg); null = the bar weight of the exercise. */
  baseKg?: number | null;
}

export const SHARE_KEYS = ['brands', 'series', 'machines', 'bars', 'plates', 'weights', 'attachments'] as const;
export type ShareKey = (typeof SHARE_KEYS)[number];
/** Which gym fields each shareable category covers. */
export const SHARE_FIELDS: Record<ShareKey, (keyof GymSetup)[]> = {
  brands: ['brandIds'], series: ['seriesIds'], machines: ['machines'],
  bars: ['barTypes', 'barWeights'], plates: ['plateInventory', 'bumperInventory'], weights: ['weightLists'], attachments: ['attachmentsByEq'],
};

export const newMachine = (name: string, from?: Partial<Machine>): Machine => ({
  id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
  name, brandId: null, seriesId: null, load: 'pin', unit: 'kg',
  stackKg: Array.from({ length: 21 }, (_, i) => 5 + i * 5), miniPlatesKg: [], kind: 'machine', attachments: [], baseKg: null,
  ...from,
});

export const isSmith = (m: Machine) => m.kind === 'smith';

/**
 * Does this gym have the series? Only when it has a machine of it, or you added the
 * series to this gym yourself (an explicit list; "all series" no longer counts).
 */
export const gymHasSeries = (g: GymSetup, seriesId: string) =>
  g.machines.some((m) => m.seriesId === seriesId) || !!g.seriesIds?.includes(seriesId);
/** Does this gym have the brand: a machine of it, one of its series, or you added it here. */
export const gymHasBrand = (g: GymSetup, b: { id: string; series: { id: string }[] }) =>
  g.machines.some((m) => m.brandId === b.id) || !!g.brandIds?.includes(b.id) || !!g.cableBrandIds?.includes(b.id) || b.series.some((s) => gymHasSeries(g, s.id));

/** Empty-bar weight of a bar / smith exercise at a gym: the smith machine's own base weight, else the bar's. */
export function barBaseKg(ex: { equipment: Equipment; barType?: string | null; machineId?: string | null }, g: GymSetup): number {
  if (ex.equipment === 'smith' && ex.machineId) {
    const m = g.machines.find((x) => x.id === ex.machineId);
    if (m?.baseKg != null) return m.baseKg;
  }
  return g.barWeights[ex.barType ?? ''] ?? barWeightKg(ex.barType);
}

export function newGym(name: string, from?: Partial<GymSetup>): GymSetup {
  return {
    id: `gym-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    equipment: from?.equipment ? [...from.equipment] : [...EQUIPMENT],
    barTypes: from?.barTypes ? [...from.barTypes] : [],
    barWeights: { ...(from?.barWeights ?? {}) },
    brandIds: from?.brandIds ?? null,
    attachmentsByEq: JSON.parse(JSON.stringify(from?.attachmentsByEq ?? {})),
    plateInventory: (from?.plateInventory ?? DEFAULT_INVENTORY).map((p) => ({ ...p })),
    bumperInventory: (from?.bumperInventory ?? DEFAULT_BUMPERS).map((p) => ({ ...p })),
    weightLists: JSON.parse(JSON.stringify(from?.weightLists ?? DEFAULT_WEIGHT_LISTS)),
    seriesIds: from?.seriesIds ?? null,
    machines: (from?.machines ?? []).map((m) => ({ ...m, stackKg: [...m.stackKg], miniPlatesKg: [...m.miniPlatesKg], attachments: [...(m.attachments ?? [])] })),
    shared: { ...(from?.shared ?? {}) },
  };
}

/** App preferences (Settings). Stored as one JSON value under "prefs". */
export interface Prefs {
  name: string;
  // First-launch questionnaire done
  onboarded: boolean;
  heightCm: number | null;
  activity: 'sedentary' | 'light' | 'moderate' | 'very';
  // Workout
  autoRest: boolean;        // start the rest timer when a set is checked
  unilateralRest: number;   // default rest (s) for unilateral exercises
  prefill: boolean;         // pre-fill weight/reps from the last session
  keepAwake: boolean;       // not used on web
  /** Second column of the set table: last session or the Auto suggestion. */
  prevColumn: 'previous' | 'auto';
  /** Kettlebell / medicine ball added to existing gyms. */
  eqV2: boolean;
  // Timer alerts
  vibrate: boolean;
  sound: boolean;
  warn10: boolean;          // extra buzz 10 s before rest ends
  // Plan & schedule
  schedule: 'weekdays' | 'rotation';
  weekStart: 0 | 1;         // 0 = Sunday, 1 = Monday
  // Units
  lengthUnit: 'cm' | 'in';
  // Your muscle groups (Settings › Muscle groups); null = the built-in groups
  muscleGroups: MuscleGroupDef[] | null;
  /** Renamed, added and deleted muscles. */
  muscleEdits: MuscleEdits;
  /** Duplicate series were merged once. */
  seriesMerged: boolean;
  /** Gyms' brand/series lists were trimmed once to what they have machines of. */
  ownLinesV1: boolean;
  /** Your own equipment types and with which gyms their exercises are shared. */
  customEquipment: CustomEquipment[];
  // Gyms, each with its own equipment, bars, brands, attachments and plates
  gymList: GymSetup[];
  // Gym used for new exercises and when no workout gym is known
  currentGymId: string | null;
  // The gym questionnaire has been done (shown once after the update that added gyms)
  gymSetupDone: boolean;
  /** Common pool for shared gym categories (see GymSetup.shared). */
  sharedGym: Partial<GymSetup>;
  /** Existing exercises were given a setup at every gym (once, when the library became per gym). */
  exGymMigrated: boolean;
  /** Muscle groups were reset to the new standard list (once). */
  groupsV2: boolean;
  // Android Health Connect sync
  healthConnect: { enabled: boolean; lastSync: number | null };
  // Calorie/macro targets that follow the weight trend (weekly)
  autoMacros: { on: boolean; rateKgWeek: number; lastRun: number | null; tdee: number | null; slopeKgWeek: number | null };
  // Look
  theme: ThemeName;
  accent: Accent;
  // Retro look: background and ink (text/lines) colors
  retroBg: string;
  retroInk: string;
  // The switch to the retro look as default has been applied (once)
  retroDefaulted: boolean;
  // Reminders
  remindWorkout: { on: boolean; hour: number; minute: number };
  remindWeigh: { on: boolean; hour: number; minute: number };
  remindWater: { on: boolean; everyHours: number; from: number; to: number };
  remindMeals: Record<'breakfast' | 'lunch' | 'dinner', { on: boolean; hour: number; minute: number }>;
}

export const DEFAULT_PREFS: Prefs = {
  name: '',
  onboarded: false, heightCm: null, activity: 'moderate',
  autoRest: true, unilateralRest: 60, prefill: true, keepAwake: true, prevColumn: 'auto', eqV2: true,
  vibrate: true, sound: false, warn10: false,
  schedule: 'weekdays', weekStart: 1,
  lengthUnit: 'cm',
  muscleGroups: null,
  muscleEdits: NO_MUSCLE_EDITS,
  seriesMerged: false,
  ownLinesV1: false,
  customEquipment: [],
  gymList: [],
  currentGymId: null,
  gymSetupDone: false,
  sharedGym: {},
  exGymMigrated: false,
  groupsV2: true,
  healthConnect: { enabled: false, lastSync: null },
  autoMacros: { on: false, rateKgWeek: 0, lastRun: null, tdee: null, slopeKgWeek: null },
  theme: 'mf', accent: 'blue', retroBg: '#000000', retroInk: '#FFFFFF', retroDefaulted: true,
  remindWorkout: { on: false, hour: 17, minute: 30 },
  remindWeigh: { on: false, hour: 7, minute: 30 },
  remindWater: { on: false, everyHours: 2, from: 9, to: 21 },
  remindMeals: {
    breakfast: { on: false, hour: 9, minute: 0 }, lunch: { on: false, hour: 13, minute: 0 }, dinner: { on: false, hour: 19, minute: 0 },
  },
};

export async function loadPrefs(db: SQLiteDatabase): Promise<Prefs> {
  const stored = await getJSON<Partial<Prefs> & Legacy>(db, 'prefs', {});
  const { gyms, equipment, attachments, attachmentsByEq, barTypes, barWeights, plateInventory, ...rest } = stored;
  const p: Prefs = { ...DEFAULT_PREFS, ...rest };
  if (!stored.gymList) {
    // Before gyms had their own setup: the old global settings become every gym's setup.
    const template: Partial<GymSetup> = {
      equipment, barTypes, barWeights, plateInventory,
      attachmentsByEq: attachmentsByEq ?? (attachments ? { cable: attachments } : undefined),
    };
    const names = gyms?.length ? gyms : stored.onboarded ? ['My gym'] : [];
    p.gymList = names.map((n) => newGym(n, template));
    p.currentGymId = p.gymList[0]?.id ?? null;
    p.gymSetupDone = false;
  }
  // New installs have no old exercises to give a per-gym setup.
  if (!stored.onboarded && stored.exGymMigrated === undefined) p.exGymMigrated = true;
  // Sharing between gyms was removed: every gym keeps its own copy of what it shared.
  p.gymList = p.gymList.map((g) => {
    let out: GymSetup = { ...g, shared: {} };
    for (const k of SHARE_KEYS) {
      if (!g.shared?.[k]) continue;
      for (const f of SHARE_FIELDS[k]) if (p.sharedGym?.[f] !== undefined) out = { ...out, [f]: JSON.parse(JSON.stringify(p.sharedGym[f])) };
    }
    return out;
  });
  p.sharedGym = {};
  // Gyms saved before machines/sharing existed.
  p.gymList = p.gymList.map((g) => ({
    ...g, seriesIds: g.seriesIds ?? null, shared: g.shared ?? {},
    bumperInventory: g.bumperInventory ?? DEFAULT_BUMPERS.map((x) => ({ ...x })),
    weightLists: { ...DEFAULT_WEIGHT_LISTS, ...(g.weightLists ?? {}) },
    // Kettlebells and medicine balls became equipment types: gyms with dumbbells get them once.
    // Kettlebell and medicine ball were removed as equipment types.
    equipment: g.equipment.filter((e) => e !== 'kettlebell' && e !== 'medicine_ball'),
    machines: (g.machines ?? []).map((m) => {
      // "Assisted" stopped being a load type: it is a switch on a pin / plate machine now.
      const old = (m.load as string) === 'assisted';
      return { ...m, kind: m.kind ?? 'machine', attachments: m.attachments ?? [], baseKg: m.baseKg ?? null, load: old ? 'pin' : m.load, assisted: old || !!m.assisted };
    }),
  }));
  p.eqV2 = true;
  // Once: a gym's brands/series are only the ones it has machines of (older versions
  // turned "all series" into a full list, so every gym showed every series).
  if (!p.ownLinesV1) {
    p.gymList = p.gymList.map((g) => ({
      ...g,
      seriesIds: [...new Set(g.machines.map((m) => m.seriesId).filter((x): x is string => !!x))],
      brandIds: [...new Set(g.machines.map((m) => m.brandId).filter((x): x is string => !!x))],
    }));
    p.ownLinesV1 = true;
  }
  // Reminders were removed from Kinetic: make sure none stay scheduled.
  p.remindWorkout = { ...p.remindWorkout, on: false };
  // The muscle group list changed: custom groups go back to the new standard list once.
  if (!stored.groupsV2) { p.muscleGroups = null; p.groupsV2 = true; }
  // Built-in muscles added later (e.g. hip rotators) go into their standard group in your own group list.
  if (p.muscleGroups) p.muscleGroups = withNewMuscles(p.muscleGroups);
  // The look is fixed now (Settings › Look was removed): MacroFactor-like black & white.
  p.theme = 'mf'; p.retroDefaulted = true;
  return p;
}

/** Fields from before gyms (still in stored prefs of older installs). */
interface Legacy {
  gyms?: string[]; equipment?: Equipment[]; attachments?: string[];
  attachmentsByEq?: Partial<Record<Equipment, string[]>>; barTypes?: string[];
  barWeights?: Record<string, number>; plateInventory?: PlateStock[];
}

export const savePrefs = (db: SQLiteDatabase, p: Prefs) => setJSON(db, 'prefs', p);

/** Rest for an exercise: its own setting, else the unilateral or normal default. */
export const defaultRestFor = (e: { restSeconds: number | null; laterality: string | null }, prefs: Pick<Prefs, 'unilateralRest'>, normal: number) =>
  e.restSeconds ?? (e.laterality === 'unilateral' ? prefs.unilateralRest : normal);
