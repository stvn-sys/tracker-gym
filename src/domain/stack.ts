/** Weight stack maths: pin position + mini plates for a weight. */

export interface StackFit { pinKg: number | null; minis: number[]; totalKg: number; exact: boolean }

const r = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Best way to make `targetKg` on a stack: the pin on a step plus any mix of mini
 * plates (each used once). Exact when possible, else the closest weight below
 * (or the lightest step when the target is below the stack).
 */
export function fitStack(targetKg: number, stackKg: number[], miniKg: number[]): StackFit {
  const steps = [...stackKg].sort((a, b) => a - b);
  if (!steps.length) return { pinKg: null, minis: [], totalKg: 0, exact: false };
  // All subsets of the mini plates (there are only a few).
  const subsets: number[][] = [[]];
  for (const m of miniKg) for (const s of [...subsets]) subsets.push([...s, m]);
  let best: StackFit | null = null;
  for (const step of steps) {
    for (const sub of subsets) {
      const total = r(step + sub.reduce((a, b) => a + b, 0));
      if (total > r(targetKg) + 1e-9) continue;
      if (!best || total > best.totalKg || (total === best.totalKg && sub.length < best.minis.length)) {
        best = { pinKg: step, minis: sub.sort((a, b) => a - b), totalKg: total, exact: Math.abs(total - targetKg) < 1e-6 };
      }
    }
  }
  return best ?? { pinKg: steps[0], minis: [], totalKg: steps[0], exact: Math.abs(steps[0] - targetKg) < 1e-6 };
}
