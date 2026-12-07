import { useState } from 'react';
import { newGym, SHARE_FIELDS, SHARE_KEYS, type GymSetup, type ShareKey } from '../repo/prefs';
import { usePrefs } from './Prefs';

/**
 * Gyms and their setups. `current` is the gym used for new exercises; `forName`
 * finds a workout's gym by name (falls back to current). Without any gym a default
 * setup is used so screens always have one.
 */
export function useGyms() {
  const { prefs, setPrefs } = usePrefs();
  const [fallback] = useState(() => newGym('My gym'));
  // A shared category reads from (and writes to) the common pool.
  const resolve = (g: GymSetup): GymSetup => {
    let out = g;
    for (const k of SHARE_KEYS) {
      if (!g.shared?.[k]) continue;
      for (const f of SHARE_FIELDS[k]) if (prefs.sharedGym[f] !== undefined) out = { ...out, [f]: prefs.sharedGym[f] };
    }
    return out;
  };
  const raw = prefs.gymList;
  const list = raw.map(resolve);
  const current = list.find((g) => g.id === prefs.currentGymId) ?? list[0] ?? fallback;
  const forName = (name: string | null | undefined) => list.find((g) => g.name === name) ?? current;
  const update = (id: string, patch: Partial<GymSetup>) => {
    if (!list.some((g) => g.id === id)) {
      // Editing the fallback before any gym exists: save it as a real gym.
      setPrefs({ gymList: [{ ...current, ...patch }], currentGymId: current.id });
      return;
    }
    const g = raw.find((x) => x.id === id)!;
    const own: Partial<GymSetup> = {};
    const pool: Partial<GymSetup> = {};
    for (const [f, v] of Object.entries(patch) as [keyof GymSetup, never][]) {
      const k = SHARE_KEYS.find((key) => SHARE_FIELDS[key].includes(f));
      if (k && g.shared?.[k]) pool[f] = v; else own[f] = v;
    }
    setPrefs({
      gymList: raw.map((x) => (x.id === id ? { ...x, ...own } : x)),
      ...(Object.keys(pool).length ? { sharedGym: { ...prefs.sharedGym, ...pool } } : {}),
    });
  };
  /** Turn sharing of a category on/off for a gym. Turning on: the pool starts from this gym if empty. */
  const setShared = (id: string, key: ShareKey, on: boolean) => {
    const g = raw.find((x) => x.id === id);
    if (!g) return;
    const view = resolve(g);
    const fields = SHARE_FIELDS[key];
    const poolPatch: Partial<GymSetup> = {};
    const own: Partial<GymSetup> = { shared: { ...g.shared, [key]: on } };
    for (const f of fields) {
      if (on && prefs.sharedGym[f] === undefined) (poolPatch as Record<string, unknown>)[f] = g[f];
      // Turning off keeps a private copy of what was shared.
      if (!on) (own as Record<string, unknown>)[f] = view[f];
    }
    setPrefs({ gymList: raw.map((x) => (x.id === id ? { ...x, ...own } : x)), sharedGym: { ...prefs.sharedGym, ...poolPatch } });
  };
  /** One-off copy of everything (except name) from another gym. */
  const copyFrom = (id: string, fromId: string) => {
    const from = list.find((x) => x.id === fromId);
    if (!from) return;
    const { id: _i, name: _n, shared: _s, ...rest } = newGym('', from);
    update(id, rest);
  };
  const add = (name: string, from?: Partial<GymSetup>) => {
    const g = newGym(name, from);
    setPrefs({ gymList: [...list, g], currentGymId: prefs.currentGymId ?? g.id });
    return g;
  };
  const remove = (id: string) => {
    const next = list.filter((g) => g.id !== id);
    setPrefs({ gymList: next, currentGymId: prefs.currentGymId === id ? next[0]?.id ?? null : prefs.currentGymId });
  };
  return { list, current, forName, update, add, remove, setShared, copyFrom, setCurrent: (id: string) => setPrefs({ currentGymId: id }) };
}
