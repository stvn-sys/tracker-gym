import { useMemo } from 'react';
import { buildGroups, DEFAULT_GROUPS } from '../data/muscles';
import { usePrefs } from './Prefs';

/** The user's muscle groups (or the built-in ones), with lookups. */
export function useMuscleGroups() {
  const { prefs } = usePrefs();
  const defs = prefs.muscleGroups;
  return useMemo(() => buildGroups(defs ?? DEFAULT_GROUPS), [defs]);
}
