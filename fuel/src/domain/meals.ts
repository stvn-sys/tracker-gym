export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks',
};

/**
 * Quick Add picks the meal from the time of day:
 * before 12:00 breakfast, before 17:00 lunch, before 20:00 dinner, otherwise snacks.
 */
export function mealForTime(d: Date = new Date()): Meal {
  const h = d.getHours();
  if (h < 12) return 'breakfast';
  if (h < 17) return 'lunch';
  if (h < 20) return 'dinner';
  return 'snacks';
}

export interface Macros { calories: number; proteinG: number; fatG: number; carbsG: number }

export const sumMacros = (items: Macros[]): Macros => items.reduce(
  (a, b) => ({ calories: a.calories + b.calories, proteinG: a.proteinG + b.proteinG, fatG: a.fatG + b.fatG, carbsG: a.carbsG + b.carbsG }),
  { calories: 0, proteinG: 0, fatG: 0, carbsG: 0 },
);

/** How the day's calories and macros are divided over the meals, in percent. */
export type MealSplit = Record<Meal, number>;
export const DEFAULT_SPLIT: MealSplit = { breakfast: 30, lunch: 40, dinner: 25, snacks: 5 };

/** One meal's share of the day goal. Shares that don't add up to 100 are scaled so the meals always cover the whole day. */
export function mealGoal(goal: Macros, split: MealSplit, meal: Meal): Macros {
  const sum = MEALS.reduce((a, m) => a + Math.max(0, split[m]), 0);
  const k = sum > 0 ? Math.max(0, split[meal]) / sum : 1 / MEALS.length;
  return { calories: goal.calories * k, proteinG: goal.proteinG * k, fatG: goal.fatG * k, carbsG: goal.carbsG * k };
}

/** "Kwark (Jumbo) · 150 g" → name and portion, for two-line rows. */
export function splitPortion(name: string): { title: string; portion: string | null } {
  const i = name.lastIndexOf(' · ');
  return i > 0 ? { title: name.slice(0, i), portion: name.slice(i + 3) } : { title: name, portion: null };
}

/** Glasses for the water card: 250 ml each, bigger when the goal would need more than 14. */
export function waterGlasses(goalMl: number): { count: number; ml: number } {
  const ml = Math.max(250, Math.ceil(goalMl / 14 / 50) * 50);
  return { count: Math.max(1, Math.ceil(goalMl / ml)), ml };
}

/** How many of each bottle are still needed to reach the goal (rounded up). */
export const bottlesToGoal = (remainingMl: number, bottleMl: number) =>
  remainingMl <= 0 || bottleMl <= 0 ? 0 : Math.ceil(remainingMl / bottleMl);

/** Local calendar date as YYYY-MM-DD, optionally shifted by whole days. */
export function localDate(d = new Date(), offsetDays = 0): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offsetDays);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** A YYYY-MM-DD date moved by whole days. */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d), days);
}

/** Re-orders saved card ids: keeps saved order, drops unknown ids, appends new cards. */
export function mergeOrder(saved: string[] | null, defaults: string[]): string[] {
  const known = new Set(defaults);
  const kept = (saved ?? []).filter((id) => known.has(id));
  return [...kept, ...defaults.filter((id) => !kept.includes(id))];
}
