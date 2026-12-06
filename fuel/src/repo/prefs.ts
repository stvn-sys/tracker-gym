import type { SQLiteDatabase } from 'expo-sqlite';
import type { Accent, ThemeName } from '../theme/colors';
import { getJSON, setJSON } from './kv';

import type { Avoid, Diet } from '../domain/diet';
export type { Avoid, Diet };

/** App preferences (Settings). Stored as one JSON value under "prefs". */
export interface Prefs {
  name: string;
  // First-launch questionnaire done
  onboarded: boolean;
  heightCm: number | null;
  activity: 'sedentary' | 'light' | 'moderate' | 'very';
  weekStart: 0 | 1;         // 0 = Sunday, 1 = Monday
  lengthUnit: 'cm' | 'in';
  // Diet preference and things to avoid; checked when adding food
  diet: Diet;
  avoid: Avoid[];
  // Calorie/macro targets that follow the weight trend (weekly)
  autoMacros: { on: boolean; rateKgWeek: number; lastRun: number | null; tdee: number | null; slopeKgWeek: number | null };
  // Look
  theme: ThemeName;
  accent: Accent;
  // Retro look: background and ink (text/lines) colors
  retroBg: string;
  retroInk: string;
  retroDefaulted: boolean;
  // Reminders
  remindWeigh: { on: boolean; hour: number; minute: number };
  remindWater: { on: boolean; everyHours: number; from: number; to: number };
  remindMeals: Record<'breakfast' | 'lunch' | 'dinner', { on: boolean; hour: number; minute: number }>;
}

export const DEFAULT_PREFS: Prefs = {
  name: '',
  onboarded: false, heightCm: null, activity: 'moderate',
  weekStart: 1,
  lengthUnit: 'cm',
  diet: 'none', avoid: [],
  autoMacros: { on: false, rateKgWeek: 0, lastRun: null, tdee: null, slopeKgWeek: null },
  theme: 'retro', accent: 'green', retroBg: '#000000', retroInk: '#FFFFFF', retroDefaulted: true,
  remindWeigh: { on: false, hour: 7, minute: 30 },
  remindWater: { on: false, everyHours: 2, from: 9, to: 21 },
  remindMeals: {
    breakfast: { on: false, hour: 9, minute: 0 }, lunch: { on: false, hour: 13, minute: 0 }, dinner: { on: false, hour: 19, minute: 0 },
  },
};

export async function loadPrefs(db: SQLiteDatabase): Promise<Prefs> {
  const stored = await getJSON<Partial<Prefs>>(db, 'prefs', {});
  const p = { ...DEFAULT_PREFS, ...stored };
  // The retro look became the default: switch once, the old look stays selectable.
  if (!stored.retroDefaulted) { p.theme = 'retro'; p.retroDefaulted = true; }
  return p;
}

export const savePrefs = (db: SQLiteDatabase, p: Prefs) => setJSON(db, 'prefs', p);
