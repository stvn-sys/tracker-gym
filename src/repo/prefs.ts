import type { SQLiteDatabase } from 'expo-sqlite';
import { BAR_TYPES, BAR_WEIGHTS_KG, EQUIPMENT, type Equipment } from '../data/equipment';
import type { Accent, ThemeName } from '../theme/colors';
import { DEFAULT_INVENTORY, type PlateStock } from '../domain/plates';
import type { MuscleGroupDef } from '../data/muscles';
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
}

export function newGym(name: string, from?: Partial<GymSetup>): GymSetup {
  return {
    id: `gym-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    equipment: from?.equipment ? [...from.equipment] : [...EQUIPMENT],
    barTypes: from?.barTypes ? [...from.barTypes] : [...BAR_TYPES],
    barWeights: { ...(from?.barWeights ?? BAR_WEIGHTS_KG) },
    brandIds: from?.brandIds ?? null,
    attachmentsByEq: JSON.parse(JSON.stringify(from?.attachmentsByEq ?? {})),
    plateInventory: (from?.plateInventory ?? DEFAULT_INVENTORY).map((p) => ({ ...p })),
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
  // Gyms, each with its own equipment, bars, brands, attachments and plates
  gymList: GymSetup[];
  // Gym used for new exercises and when no workout gym is known
  currentGymId: string | null;
  // The gym questionnaire has been done (shown once after the update that added gyms)
  gymSetupDone: boolean;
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
  autoRest: true, unilateralRest: 60, prefill: true, keepAwake: true,
  vibrate: true, sound: false, warn10: false,
  schedule: 'weekdays', weekStart: 1,
  lengthUnit: 'cm',
  muscleGroups: null,
  gymList: [],
  currentGymId: null,
  gymSetupDone: false,
  healthConnect: { enabled: false, lastSync: null },
  autoMacros: { on: false, rateKgWeek: 0, lastRun: null, tdee: null, slopeKgWeek: null },
  theme: 'retro', accent: 'blue', retroBg: '#000000', retroInk: '#FFFFFF', retroDefaulted: true,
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
  // The retro look became the default: switch once, the old look stays selectable.
  if (!stored.retroDefaulted) { p.theme = 'retro'; p.retroDefaulted = true; }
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
