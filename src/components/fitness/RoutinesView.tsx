import { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Txt';
import * as Clipboard from 'expo-clipboard';
import { showAlert } from '../Dialog';
import { useKeyboardHeight } from '../useKeyboardHeight';
import { importRoutine } from '../../repo/sharing';
import { WeekStrip } from './WeekStrip';
import { RoutineDetail } from './RoutineDetail';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { workoutListId } from '../../repo/routines';
import { useDataVersion } from '../DataVersion';
import { colors } from '../../theme/colors';
import { Button, inputStyle, styles } from '../ui';
import { WodCard } from '../widgets/WodCard';

/** Your workouts, one list (no routines). */
export function RoutinesView() {
  const db = useSQLiteContext();
  const [listId, setListId] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const keyboard = useKeyboardHeight();
  const { bump } = useDataVersion();
  const reload = useCallback(() => { workoutListId(db).then(setListId); }, [db]);
  useFocusEffect(reload);
  const startImport = () => setImporting('');

  return (
    <View style={{ gap: 20 }}>
      {listId && (
        <RoutineDetail id={listId} embedded onImport={startImport}>
          <WeekStrip />
          <WodCard />
        </RoutineDetail>
      )}
      {importModal()}
    </View>
  );

  function importModal() {
    return (
      <Modal visible={importing != null} transparent animationType="slide" onRequestClose={() => setImporting(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => setImporting(null)} />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 20, borderTopRightRadius: colors.retro ? 0 : 20, padding: 16, gap: 10, marginBottom: keyboard }}>
          <Text style={[styles.section, { marginTop: 0 }]}>Import workouts</Text>
          <Text style={styles.dim}>Paste the code someone shared with you (it starts with KINETIC-ROUTINE:).</Text>
          <TextInput value={importing ?? ''} onChangeText={setImporting} multiline placeholder="Paste here" placeholderTextColor={colors.textDim}
            style={[inputStyle, { minHeight: 90, maxHeight: 180, textAlignVertical: 'top' }]} />
          {Platform.OS !== 'web' && <Button label="Paste from clipboard" variant="ghost" onPress={async () => setImporting(await Clipboard.getStringAsync())} />}
          <Button label="Import" onPress={async () => {
            try {
              const r = await importRoutine(db, importing ?? '');
              setImporting(null);
              reload(); bump();
              showAlert('Imported', `${r.workouts} workout${r.workouts === 1 ? '' : 's'} added${r.newExercises ? `, ${r.newExercises} new exercise${r.newExercises === 1 ? '' : 's'} added to your library` : ''}.`);
            } catch (e) { showAlert('Could not import', (e as Error).message); }
          }} />
        </View>
      </Modal>
    );
  }
}
