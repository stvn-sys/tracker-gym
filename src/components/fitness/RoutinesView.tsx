import { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Txt';
import * as Clipboard from 'expo-clipboard';
import { showAlert } from '../Dialog';
import { useKeyboardHeight } from '../useKeyboardHeight';
import { importRoutine } from '../../repo/sharing';
import { WeekStrip } from './WeekStrip';
import { DashedAdd } from './WorkoutCard';
import { useNewRoutine } from './RoutineHeader';
import { Icon } from '../Icon';
import { RoutineDetail } from './RoutineDetail';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { listGroups, reorderGroups, type RoutineGroup } from '../../repo/routines';
import { colors } from '../../theme/colors';
import { Button, inputStyle, styles } from '../ui';
import { WodCard } from '../widgets/WodCard';

/** Routines (groups of workouts). Tap one to see its muscles, volume and workouts. */
export function RoutinesView() {
  const db = useSQLiteContext();
  const [groups, setGroups] = useState<RoutineGroup[]>([]);
  const [importing, setImporting] = useState<string | null>(null);
  const keyboard = useKeyboardHeight();
  const reload = useCallback(() => { listGroups(db).then(setGroups); }, [db]);
  useFocusEffect(reload);

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= groups.length) return;
    const next = [...groups];
    [next[i], next[j]] = [next[j], next[i]];
    setGroups(next);
    await reorderGroups(db, next.map((g) => g.id));
  };

  const newRoutine = useNewRoutine();
  const startImport = () => setImporting('');

  if (groups.length === 1) {
    return (
      <View style={{ gap: 20 }}>
        <RoutineDetail id={groups[0].id} embedded onImport={startImport}>
          <WeekStrip />
          <WodCard />
        </RoutineDetail>
        {importModal()}
      </View>
    );
  }

  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: colors.retro ? 0 : -0.6 }}>Workout</Text>
        <Pressable accessibilityLabel="Routine options" hitSlop={4} onPress={() => showAlert('Routines', undefined, [
          { text: 'New routine', onPress: newRoutine.start },
          { text: 'Import routine', onPress: startImport },
          { text: 'Cancel', style: 'cancel' },
        ])} style={{ width: 44, height: 44, borderRadius: colors.retro ? 0 : 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="more" size={20} color={colors.text} />
        </Pressable>
      </View>
      <WeekStrip />
      <WodCard />
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>Routines</Text>
        {groups.map((g, i) => (
          <Pressable key={g.id} onPress={() => router.push({ pathname: '/program/[id]', params: { id: g.id } })}
            style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 18, borderWidth: colors.retro ? 2 : 0, borderColor: colors.text, padding: 16, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{g.name}</Text>
                <Text style={{ color: colors.textDim, fontSize: 13 }}>
                  {g.workouts.length} {g.workouts.length === 1 ? 'workout' : 'workouts'}{g.workouts.length ? ` · ${g.workouts.map((w) => w.name).join(', ')}` : ''}
                </Text>
              </View>
              {g.isActive && (
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: colors.retro ? 0 : 999, borderWidth: 1, borderColor: colors.text }}>
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 12 }}>Active</Text>
                </View>
              )}
              <Small label="▲" disabled={i === 0} onPress={() => move(i, -1)} />
              <Small label="▼" disabled={i === groups.length - 1} onPress={() => move(i, 1)} />
            </View>
          </Pressable>
        ))}
        {groups.length === 0 && <Text style={styles.dim}>No routines yet.</Text>}
        <DashedAdd label="+ New routine" onPress={newRoutine.start} />
        <Pressable onPress={startImport} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: colors.textDim, fontWeight: '500' }}>Import a routine someone shared</Text>
        </Pressable>
      </View>
      {importModal()}
      {newRoutine.prompt}
    </View>
  );

  function importModal() {
    return (
      <Modal visible={importing != null} transparent animationType="slide" onRequestClose={() => setImporting(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => setImporting(null)} />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 20, borderTopRightRadius: colors.retro ? 0 : 20, padding: 16, gap: 10, marginBottom: keyboard }}>
          <Text style={[styles.section, { marginTop: 0 }]}>Import routine</Text>
          <Text style={styles.dim}>Paste the routine code someone shared with you (it starts with KINETIC-ROUTINE:).</Text>
          <TextInput value={importing ?? ''} onChangeText={setImporting} multiline placeholder="Paste here" placeholderTextColor={colors.textDim}
            style={[inputStyle, { minHeight: 90, maxHeight: 180, textAlignVertical: 'top' }]} />
          {Platform.OS !== 'web' && <Button label="Paste from clipboard" variant="ghost" onPress={async () => setImporting(await Clipboard.getStringAsync())} />}
          <Button label="Import" onPress={async () => {
            try {
              const r = await importRoutine(db, importing ?? '');
              setImporting(null);
              reload();
              showAlert('Routine imported', `"${r.name}": ${r.workouts} workout${r.workouts === 1 ? '' : 's'}${r.newExercises ? `, ${r.newExercises} new exercise${r.newExercises === 1 ? '' : 's'} added to your library` : ''}.`);
            } catch (e) { showAlert('Could not import', (e as Error).message); }
          }} />
        </View>
      </Modal>
    );
  }
}

function Small({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}
      style={{ minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
