import { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { runAutoMacros } from '../repo/autoMacros';
import { useDataVersion } from './DataVersion';
import { usePrefs } from './Prefs';

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Weekly update of calorie/macro targets from the weight trend (Settings › Nutrition & goals). */
export function AutoMacrosSync() {
  const db = useSQLiteContext();
  const { prefs, setPrefs } = usePrefs();
  const { bump } = useDataVersion();
  const a = prefs.autoMacros;
  useEffect(() => {
    if (!a.on || (a.lastRun && Date.now() - a.lastRun < WEEK_MS)) return;
    runAutoMacros(db, a.rateKgWeek).then((r) => {
      setPrefs({ autoMacros: { ...a, lastRun: Date.now(), tdee: r?.tdee ?? a.tdee, slopeKgWeek: r?.slopeKgPerWeek ?? a.slopeKgWeek } });
      if (r) bump();
    });
  }, [db, a, setPrefs, bump]);
  return null;
}
