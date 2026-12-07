/** Plate calculator: which plates go on each side of a bar for a target weight. */

export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
export const PLATES_LBS = [45, 35, 25, 10, 5, 2.5];

/** Typical empty weight (kg) of each bar type; unknown bars count as 20 kg. */
const BAR_KG: Record<string, number> = {
  'Olympic barbell': 20, "Women's Olympic bar": 15, 'Standard bar': 10, 'EZ bar': 10, 'Trap bar': 25,
  'Safety squat bar': 30, 'Multi-grip bar': 20, 'Cambered bar': 25, 'Axle bar': 15, 'Fixed barbell': 0, 'Technique bar': 7,
};
export const barWeightKg = (barType: string | null | undefined) => (barType && barType in BAR_KG ? BAR_KG[barType] : 20);

/**
 * Greedy plates per side, in the display unit. Returns null when the weight is
 * below the bar; `rest` is what could not be loaded with the given plates.
 */
export function platesPerSide(total: number, bar: number, plates: number[]): { plates: number[]; rest: number } | null {
  if (total < bar) return null;
  let side = Math.round(((total - bar) / 2) * 1000) / 1000;
  const out: number[] = [];
  for (const p of plates) {
    while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 1000) / 1000; }
  }
  return { plates: out, rest: Math.round(side * 2 * 100) / 100 };
}

export interface PlateStock { kg: number; pairs: number }

/** Common gym plate set (pairs). */
/** Common bumper set (pairs). */
export const DEFAULT_BUMPERS: PlateStock[] = [
  { kg: 25, pairs: 1 }, { kg: 20, pairs: 2 }, { kg: 15, pairs: 2 }, { kg: 10, pairs: 2 }, { kg: 5, pairs: 2 },
];

export const DEFAULT_INVENTORY: PlateStock[] = [
  { kg: 25, pairs: 4 }, { kg: 20, pairs: 4 }, { kg: 15, pairs: 2 }, { kg: 10, pairs: 4 },
  { kg: 5, pairs: 4 }, { kg: 2.5, pairs: 4 }, { kg: 1.25, pairs: 2 },
];

/**
 * Plates for one side using only what is in stock (max `perSide[i]` of each).
 * Exact when possible (fewest plates), otherwise the heaviest load below the target.
 * Works in 0.05 kg steps so 1.25 / 0.5 plates add up exactly.
 */
export function platesFromStock(targetKg: number, stock: { kg: number; max: number }[]): { plates: number[]; loadedKg: number; exact: boolean } {
  const U = 20; // units per kg
  const target = Math.max(0, Math.round(targetKg * U));
  // Every single plate you have, light to heavy (0/1 knapsack over individual plates).
  const items: number[] = [];
  for (const s of [...stock].sort((a, b) => a.kg - b.kg)) {
    if (s.kg <= 0) continue;
    for (let c = 0; c < s.max; c++) items.push(s.kg);
  }
  const best = new Array<number>(target + 1).fill(Infinity);
  best[0] = 0;
  const take: Uint8Array[] = [];
  for (const kg of items) {
    const u = Math.round(kg * U);
    const t = new Uint8Array(target + 1);
    // `<=`: on a tie in plate count the later (heavier) plate wins → 20 + 10 over 15 + 15.
    for (let w = target; w >= u; w--) {
      if (best[w - u] + 1 <= best[w]) { best[w] = best[w - u] + 1; t[w] = 1; }
    }
    take.push(t);
  }
  let w = target;
  while (w > 0 && best[w] === Infinity) w--;
  const loaded = w;
  const plates: number[] = [];
  for (let i = items.length - 1; i >= 0 && w > 0; i--) {
    if (take[i][w]) { plates.push(items[i]); w -= Math.round(items[i] * U); }
  }
  plates.sort((a, b) => b - a);
  return { plates, loadedKg: loaded / U, exact: loaded === target };
}
