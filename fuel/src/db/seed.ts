import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, now } from '../domain/ids';

const flag = async (db: SQLiteDatabase, key: string) =>
  !!(await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key));
const setFlag = (db: SQLiteDatabase, key: string) =>
  db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, '1', ?)", key, now());

/** First launch: nothing premade; you build your own library and routines. */
export async function seedIfEmpty(db: SQLiteDatabase) {
  if (await flag(db, 'seeded')) return;
  for (const f of ['seeded', 'seededV3', 'seededPlan', 'seededV4', 'seededV5']) await setFlag(db, f);
}

/** Default water bottles (added once, editable). */
export async function seedV2(db: SQLiteDatabase) {
  if (await flag(db, 'seededV2')) return;
  await db.withTransactionAsync(async () => {
    const t = now();
    for (const [i, [name, ml]] of ([['Glass', 250], ['Bottle', 500], ['Large bottle', 750], ['1 L bottle', 1000]] as const).entries()) {
      await db.runAsync('INSERT INTO water_bottles (id, name, ml, position, updated_at) VALUES (?, ?, ?, ?, ?)', newId(), name, ml, i, t);
    }
    await setFlag(db, 'seededV2');
  });
}

