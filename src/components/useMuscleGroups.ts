import { useMemo } from 'react';
import { buildGroups, DEFAULT_GROUPS } from '../data/muscles';
import { usePrefs } from './Prefs';

/** The user's muscle groups (or the built-in ones), with lookups. */
export function useMuscleGroups() {
  const { prefs } = usePrefs();
  const defs = prefs.muscleGroups;
  const edits = prefs.muscleEdits; // MUSCLES / MUSCLE_LABEL follow these (applied in PrefsProvider)
  return useMemo(() => buildGroups(edits ? (defs ?? DEFAULT_GROUPS) : DEFAULT_GROUPS), [defs, edits]);
}
