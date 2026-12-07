/**
 * Equipment types and the per-equipment defaults for new exercises.
 * Everything is in kg; the lbs setting only changes what is displayed.
 */
export const EQUIPMENT = [
  'barbell', 'dumbbell', 'cable', 'machine', 'smith',
  'plate', 'bodyweight', 'band', 'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Bar', dumbbell: 'Dumbbell', cable: 'Cable',
  machine: 'Machine', smith: 'Smith', plate: 'Weight plate',
  bodyweight: 'Bodyweight', band: 'Assisted', other: 'Other',
};

/** Default "+" step in kg for a new exercise of this equipment type. */
export const DEFAULT_INCREMENT_KG: Record<Equipment, number> = {
  barbell: 2.5, dumbbell: 2, cable: 2.5, machine: 5, smith: 2.5,
  plate: 2.5, bodyweight: 2.5, band: 5, other: 2.5,
};

/** Default add-on plates (kg) you can hang on a stack for small jumps. */
export const DEFAULT_ADDON_PLATES_KG: Partial<Record<Equipment, number[]>> = {};

export const isCable = (e: Equipment) => e === 'cable';
export const isMachine = (e: Equipment) => e === 'machine';

/** Uni/bilateral applies to dumbbells, cables and machines. */
/** Bilateral / unilateral applies to every equipment type. */
export const supportsLaterality = (_e: Equipment) => true;
/** Brand + series applies to machines (and smith machines). */
export const supportsBrand = (e: Equipment, variant?: string | null) => isMachine(e) || e === 'smith' || (e === 'band' && variant === 'Machine');
/** Number of pulleys used on a cable exercise. */
export const PULLEY_OPTIONS = [1, 2, 3, 4] as const;
/** Pulleys only apply to cables. Attachments are per equipment type (Settings). */
export const supportsPulleys = isCable;
export const supportsAttachment = supportsPulleys;
/** Add-on plates only make sense on a weight stack (cables, pin-loaded machines). */
export const supportsAddonPlates = (e: Equipment, machineLoad?: MachineLoad | null) =>
  isCable(e) || (isMachine(e) && machineLoad === 'pin') || (isMachine(e) && machineLoad == null);
/** Equipment with a weight before anything is added (empty bar, sled, stack start). */
export const supportsStartWeight = (e: Equipment) => e === 'barbell' || e === 'smith' || e === 'cable' || e === 'machine';
export type MachineLoad = 'pin' | 'plate' | 'assisted';
export const MACHINE_LOADS = [{ value: 'pin', label: 'Pin' }, { value: 'plate', label: 'Plate' }, { value: 'assisted', label: 'Assisted (−kg)' }] as const;
/** Equipment offered in pickers ("band"/Assisted was folded into Machine and Other). */
export const EQUIPMENT_SHOWN = EQUIPMENT.filter((e) => e !== 'band');

export type Laterality = 'bilateral' | 'unilateral';

/** Kinds of bar for the "Bar" equipment type. */
export const BAR_TYPES = [
  'Olympic barbell', "Women's Olympic bar", 'Standard bar', 'EZ bar', 'Trap bar', 'Safety squat bar',
  'Multi-grip bar', 'Cambered bar', 'Axle bar', 'Fixed barbell', 'Technique bar',
] as const;
/** Typical empty weight (kg) of each bar type. */
export const BAR_WEIGHTS_KG: Record<string, number> = {
  'Olympic barbell': 20, "Women's Olympic bar": 15, 'Standard bar': 10, 'EZ bar': 10, 'Trap bar': 25,
  'Safety squat bar': 30, 'Multi-grip bar': 20, 'Cambered bar': 25, 'Axle bar': 15, 'Fixed barbell': 0, 'Technique bar': 7,
};
export const supportsBarType = (e: Equipment) => e === 'barbell';

/**
 * Variants that decide how a set's weight is entered. "band" is the Assisted
 * equipment type (id kept for existing data): assisted by a machine or a band.
 */
export const VARIANTS: Partial<Record<Equipment, string[]>> = {
  bodyweight: ['Bodyweight', 'Weighted'],
  band: ['Machine', 'Band'],
};
export const supportsVariant = (e: Equipment) => !!VARIANTS[e];

/**
 * How the weight of a set is entered and shown:
 *  - weight:   normal external load (kg)
 *  - none:     reps only (plain bodyweight)
 *  - added:    bodyweight plus extra weight, shown as +kg
 *  - assisted: bodyweight minus assistance, shown as −kg
 */
export type LoadMode = 'weight' | 'none' | 'added' | 'assisted';
export function loadMode(e: { equipment: Equipment; variant?: string | null; machineLoad?: MachineLoad | null }): LoadMode {
  if (e.equipment === 'machine' && e.machineLoad === 'assisted') return 'assisted';
  const v = e.variant ?? '';
  if (v.startsWith('Assisted')) return 'assisted';
  if (e.equipment === 'bodyweight') return v === 'Weighted' ? 'added' : 'none';
  if (e.equipment === 'band') return 'assisted';
  return 'weight';
}

export const CABLE_ATTACHMENTS = [
  'D-handle', 'Bar', 'EZ bar', 'Rope', 'V-handle', 'Lat bar', 'Wide row bar',
  'MAG grip', 'Cuff', 'Ankle strap', 'No attachment',
] as const;

/** Increase a weight by one step; on a stack, the add-on plate is added on top. */
export function stepWeight(weightKg: number, incrementKg: number, direction: 1 | -1 = 1): number {
  const next = weightKg + direction * incrementKg;
  return Math.max(0, Math.round(next * 100) / 100);
}

/**
 * One-line description of an exercise's equipment, with its sub-type:
 * "Bar · Trap bar", "Cable · 2 pulleys · Rope", "Machine · Matrix Versa".
 */
export function equipmentDetail(
  e: EqLike & { equipment: Equipment; variant?: string | null; barType?: string | null; pulleys?: number | null; attachment?: string | null; brandId?: string | null; seriesId?: string | null },
  brands: { id: string; name: string; series: { id: string; name: string }[] }[] = [],
): string {
  const l = equipmentLines(e, brands);
  return [l.equipment, l.sub, l.attachment].filter(Boolean).join(' · ');
}

type EqLike = { equipment: Equipment; laterality?: Laterality | null; machineLoad?: MachineLoad | null; variant?: string | null; barType?: string | null; pulleys?: number | null; attachment?: string | null; brandId?: string | null; seriesId?: string | null };

/** Equipment split in three lines: type, sub-type ("2 pulleys", "Olympic barbell", "Matrix Versa"), attachment. */
export function equipmentLines(e: EqLike, brands: { id: string; name: string; series: { id: string; name: string }[] }[] = []) {
  const top: string[] = [EQUIPMENT_LABEL[e.equipment]];
  if (e.equipment === 'machine' && e.machineLoad) top.push(e.machineLoad === 'plate' ? 'Plate-loaded' : 'Pin-loaded');
  if (e.equipment === 'band' && e.variant) top.push(e.variant);
  const sub: string[] = [];
  if (e.brandId) {
    const b = brands.find((x) => x.id === e.brandId);
    const s = b?.series.find((x) => x.id === e.seriesId);
    if (b) sub.push([b.name, s?.name].filter(Boolean).join(' '));
  }
  if (e.equipment === 'barbell' && e.barType) sub.push(e.barType);
  if (e.equipment === 'bodyweight' && e.variant && e.variant !== VARIANTS.bodyweight![0]) sub.push(e.variant);
  if (e.equipment === 'cable' && e.pulleys) sub.push(`${e.pulleys} ${e.pulleys === 1 ? 'pulley' : 'pulleys'}`);
  if (e.laterality === 'unilateral') sub.push('Unilateral');
  return { equipment: top.join(' · '), sub: sub.join(' · ') || null, attachment: e.attachment || null };
}

/**
 * Exercise details as labeled lines:
 *   Machine: Leg Extension · Brand: Matrix • Versa · Type: Pin-Loaded
 *   (+ Attachment, Side) — only the lines that apply.
 */
export function detailLines(
  e: EqLike & { machineId?: string | null },
  brands: { id: string; name: string; series: { id: string; name: string }[] }[] = [],
  machines: { id: string; name: string }[] = [],
): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  const m = e.machineId ? machines.find((x) => x.id === e.machineId) : null;
  if (m) out.push({ label: 'Machine', value: m.name });
  const b = e.brandId ? brands.find((x) => x.id === e.brandId) : null;
  const s = b?.series.find((x) => x.id === e.seriesId);
  if (b) out.push({ label: 'Brand', value: [b.name, s?.name].filter(Boolean).join(' • ') });
  let type: string;
  if (e.equipment === 'machine') type = e.machineLoad === 'plate' ? 'Plate-Loaded' : e.machineLoad === 'pin' ? 'Pin-Loaded' : e.machineLoad === 'assisted' ? 'Assisted' : 'Machine';
  else {
    const parts: string[] = [EQUIPMENT_LABEL[e.equipment]];
    if (e.equipment === 'barbell' && e.barType) parts.push(e.barType);
    if (e.equipment === 'cable' && e.pulleys) parts.push(`${e.pulleys} ${e.pulleys === 1 ? 'pulley' : 'pulleys'}`);
    if ((e.equipment === 'band' || e.equipment === 'bodyweight') && e.variant && e.variant !== VARIANTS[e.equipment]?.[0]) parts.push(e.variant);
    type = parts.join(' · ');
  }
  out.push({ label: 'Type', value: type });
  if (e.attachment) out.push({ label: 'Attachment', value: e.attachment });
  if (e.laterality === 'unilateral') out.push({ label: 'Side', value: 'Unilateral' });
  return out;
}
