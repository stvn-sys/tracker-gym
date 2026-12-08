import { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { listExercises } from '../repo/exercises';
import { registerAllAtGyms } from '../repo/exerciseGym';
import { mergeDuplicateSeries } from '../repo/brands';
import { useDataVersion } from './DataVersion';
import { usePrefs } from './Prefs';

/** Once: exercises from before the per-gym library are set up at every existing gym. */
export function ExerciseGymMigration() {
  const db = useSQLiteContext();
  const { prefs, setPrefs } = usePrefs();
  const { bump } = useDataVersion();
  const ids = prefs.gymList.map((g) => g.id).join(',');
  useEffect(() => {
    // After the gym questionnaire, so it doesn't run while gyms are being set up.
    if (prefs.exGymMigrated || !ids || !prefs.gymSetupDone) return;
    (async () => {
      await registerAllAtGyms(db, await listExercises(db), ids.split(','));
      setPrefs({ exGymMigrated: true });
      bump();
    })();
  }, [db, prefs.exGymMigrated, prefs.gymSetupDone, ids, setPrefs, bump]);
  // Once: duplicate series (same brand, name and type) become one, in gyms and exercises too.
  const gymList = prefs.gymList;
  useEffect(() => {
    if (prefs.seriesMerged) return;
    (async () => {
      const map = await mergeDuplicateSeries(db);
      const to = (id: string | null) => (id && map.get(id)) || id;
      setPrefs({
        seriesMerged: true,
        gymList: gymList.map((g) => ({
          ...g,
          seriesIds: g.seriesIds ? [...new Set(g.seriesIds.map((x) => to(x)!))] : null,
          machines: g.machines.map((m) => ({ ...m, seriesId: to(m.seriesId) })),
        })),
      });
      if (map.size) bump();
    })();
  }, [db, prefs.seriesMerged, gymList, setPrefs, bump]);
  return null;
}
