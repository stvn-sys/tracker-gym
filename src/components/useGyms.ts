import { useState } from 'react';
import { newGym, type GymSetup } from '../repo/prefs';
import { usePrefs } from './Prefs';

/**
 * Gyms and their setups. `current` is the gym used for new exercises; `forName`
 * finds a workout's gym by name (falls back to current). Without any gym a default
 * setup is used so screens always have one. Every gym has its own setup (sharing
 * between gyms was removed; Duplicate gym copies one).
 */
export function useGyms() {
  const { prefs, setPrefs } = usePrefs();
  const [fallback] = useState(() => newGym('My gym'));
  const list = prefs.gymList;
  const current = list.find((g) => g.id === prefs.currentGymId) ?? list[0] ?? fallback;
  const forName = (name: string | null | undefined) => list.find((g) => g.name === name) ?? current;
  const update = (id: string, patch: Partial<GymSetup>) => {
    if (!list.some((g) => g.id === id)) {
      // Editing the fallback before any gym exists: save it as a real gym.
      setPrefs({ gymList: [{ ...current, ...patch }], currentGymId: current.id });
      return;
    }
    setPrefs({ gymList: list.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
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
  return { list, current, forName, update, add, remove, setCurrent: (id: string) => setPrefs({ currentGymId: id }) };
}
