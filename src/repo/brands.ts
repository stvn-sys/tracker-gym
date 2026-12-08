import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, now } from '../domain/ids';

/** What a series is for: pin / plate / assisted machines or smith machines (null = not set yet). */
export type SeriesLoad = 'pin' | 'plate' | 'assisted' | 'smith';
export interface Series { id: string; brandId: string; name: string; loadType: SeriesLoad | null }
export interface Brand { id: string; name: string; series: Series[] }

export async function listBrands(db: SQLiteDatabase): Promise<Brand[]> {
  const brands = await db.getAllAsync<{ id: string; name: string }>(
    'SELECT id, name FROM machine_brands WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE',
  );
  const series = await db.getAllAsync<{ id: string; brand_id: string; name: string; load_type: string | null }>(
    'SELECT id, brand_id, name, load_type FROM machine_series WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE',
  );
  return brands.map((b) => ({
    ...b,
    series: series.filter((s) => s.brand_id === b.id).map((s) => ({ id: s.id, brandId: s.brand_id, name: s.name, loadType: (s.load_type as Series['loadType']) ?? null })),
  }));
}

/** Creates a brand, or returns the existing one with the same name. */
export async function createBrand(db: SQLiteDatabase, name: string) {
  const hit = await db.getFirstAsync<{ id: string }>('SELECT id FROM machine_brands WHERE deleted_at IS NULL AND name = ? COLLATE NOCASE', name.trim());
  if (hit) return hit.id;
  const id = newId();
  await db.runAsync('INSERT INTO machine_brands (id, name, updated_at) VALUES (?, ?, ?)', id, name.trim(), now());
  return id;
}

export async function createSeries(db: SQLiteDatabase, brandId: string, name: string, loadType: SeriesLoad | null = null) {
  // The brand already has this series (same name and type, or untyped): use that one.
  const hit = await db.getFirstAsync<{ id: string; load_type: string | null }>(
    'SELECT id, load_type FROM machine_series WHERE deleted_at IS NULL AND brand_id = ? AND name = ? COLLATE NOCASE AND (load_type IS ? OR load_type IS NULL) ORDER BY rowid LIMIT 1',
    brandId, name.trim(), loadType,
  );
  if (hit) { if (!hit.load_type && loadType) await setSeriesLoad(db, hit.id, loadType); return hit.id; }
  const id = newId();
  await db.runAsync(
    'INSERT INTO machine_series (id, brand_id, name, load_type, updated_at) VALUES (?, ?, ?, ?, ?)',
    id, brandId, name.trim(), loadType, now(),
  );
  return id;
}

export const renameBrand = (db: SQLiteDatabase, id: string, name: string) =>
  db.runAsync('UPDATE machine_brands SET name = ?, updated_at = ? WHERE id = ?', name.trim(), now(), id);
export const deleteBrand = (db: SQLiteDatabase, id: string) =>
  db.runAsync('UPDATE machine_brands SET deleted_at = ?, updated_at = ? WHERE id = ?', now(), now(), id);
export const renameSeries = (db: SQLiteDatabase, id: string, name: string) =>
  db.runAsync('UPDATE machine_series SET name = ?, updated_at = ? WHERE id = ?', name.trim(), now(), id);
export const deleteSeries = (db: SQLiteDatabase, id: string) =>
  db.runAsync('UPDATE machine_series SET deleted_at = ?, updated_at = ? WHERE id = ?', now(), now(), id);

/**
 * Once: series with the same brand, name and type (e.g. old Assisted series that became
 * Weight stack next to existing ones) become one. Returns copy id → kept id.
 */
export async function mergeDuplicateSeries(db: SQLiteDatabase): Promise<Map<string, string>> {
  const rows = await db.getAllAsync<{ id: string; brand_id: string; name: string; load_type: string | null }>(
    'SELECT id, brand_id, name, load_type FROM machine_series WHERE deleted_at IS NULL ORDER BY rowid',
  );
  const keep = new Map<string, string>();
  const map = new Map<string, string>();
  for (const r of rows) {
    const k = `${r.brand_id}|${r.name.trim().toLowerCase()}|${r.load_type ?? ''}`;
    const first = keep.get(k);
    if (first) map.set(r.id, first); else keep.set(k, r.id);
  }
  if (!map.size) return map;
  const setups = await db.getAllAsync<{ exercise_id: string; gym_id: string; setup: string }>('SELECT exercise_id, gym_id, setup FROM exercise_gym');
  await db.withTransactionAsync(async () => {
    for (const [from, to] of map) {
      await db.runAsync('UPDATE exercises SET series_id = ? WHERE series_id = ?', to, from);
      await db.runAsync('UPDATE machine_series SET deleted_at = ?, updated_at = ? WHERE id = ?', now(), now(), from);
    }
    for (const s of setups) {
      try {
        const o = JSON.parse(s.setup);
        if (o.seriesId && map.has(o.seriesId)) {
          o.seriesId = map.get(o.seriesId);
          await db.runAsync('UPDATE exercise_gym SET setup = ? WHERE exercise_id = ? AND gym_id = ?', JSON.stringify(o), s.exercise_id, s.gym_id);
        }
      } catch { /* skip */ }
    }
  });
  return map;
}

export const setSeriesLoad = (db: SQLiteDatabase, id: string, loadType: SeriesLoad | null) =>
  db.runAsync('UPDATE machine_series SET load_type = ?, updated_at = ? WHERE id = ?', loadType, now(), id);
