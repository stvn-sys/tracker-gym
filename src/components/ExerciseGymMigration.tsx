import { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { listExercises } from '../repo/exercises';
import { registerAllAtGyms } from '../repo/exerciseGym';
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
  return null;
}
