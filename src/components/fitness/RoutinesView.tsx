import { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Txt';
import * as Clipboard from 'expo-clipboard';
import { showAlert } from '../Dialog';
import { useKeyboardHeight } from '../useKeyboardHeight';
import { importRoutine } from '../../repo/sharing';
import { WorkoutChips } from './WorkoutChips';
import { WeekStrip } from './WeekStrip';
import { RoutineDetail } from './RoutineDetail';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { createGroup, listGroups, reorderGroups, type RoutineGroup } from '../../repo/routines';
import { colors } from '../../theme/colors';
import { Button, Card, inputStyle, styles } from '../ui';
import { DAYS, WodCard } from '../widgets/WodCard';

/** Routines (groups of workouts). Tap one to see its muscles, volume and workouts. */
export function RoutinesView() {
  const db = useSQLiteContext();
  const [groups, setGroups] = useState<RoutineGroup[]>([]);
  const [newName, setNewName] = useState('');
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

  const add = async () => {
    if (!newName.trim()) return;
    const make = async (schedule: 'cycle' | 'fixed') => {
      const id = await createGroup(db, newName, schedule);
      setNewName('');
      router.push({ pathname: '/program/[id]', params: { id } });
    };
    showAlert('How do you plan it?', 'Cycle: workouts in order, the next one after the last you did. Fixed days: each workout on its own weekday(s).', [
      { text: 'Cycle', onPress: () => make('cycle') },
      { text: 'Fixed days', onPress: () => make('fixed') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={{ gap: 12 }}>
      <WeekStrip />
      <WodCard />
      {groups.length === 1 && <RoutineDetail id={groups[0].id} embedded />}
      {groups.length > 1 && groups.map((g, i) => (
        <Pressable key={g.id} onPress={() => router.push({ pathname: '/program/[id]', params: { id: g.id } })}>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '800', fontSize: 19 }]}>{g.name}</Text>
                <Text style={styles.dim}>{g.workouts.length} {g.workouts.length === 1 ? 'workout' : 'workouts'}</Text>
              </View>
              {g.isActive && (
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.success + '26' }}>
                  <Text style={{ color: colors.success, fontWeight: '800', fontSize: 12 }}>ACTIVE</Text>
                </View>
              )}
              <Small label="▲" disabled={i === 0} onPress={() => move(i, -1)} />
              <Small label="▼" disabled={i === groups.length - 1} onPress={() => move(i, 1)} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, gap: 6 }}>
                {g.workouts.map((w) => (
                  <View key={w.id}>
                    <Text style={[styles.text, { fontWeight: '700' }]} numberOfLines={1}>{w.name}</Text>
                    <Text style={{ color: colors.accent, fontSize: 12 }}>{w.weekdays.map((d) => DAYS[d]).join(' + ') || 'No days'}</Text>
                    <WorkoutChips w={w} />
                  </View>
                ))}
                {g.workouts.length === 0 && <Text style={styles.dim}>No workouts yet</Text>}
              </View>
            </View>
          </Card>
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={newName} onChangeText={setNewName} onSubmitEditing={add} placeholder="New routine name, e.g. PPL"
          placeholderTextColor={colors.textDim} style={[inputStyle, { flex: 1, minWidth: 0 }]} />
        <Pressable onPress={add} style={{ paddingHorizontal: 16, borderRadius: colors.retro ? 0 : 12, backgroundColor: colors.accent, justifyContent: 'center' }}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>+ Routine</Text>
        </Pressable>
      </View>
      <Pressable onPress={() => setImporting('')} style={{ alignItems: 'center', paddingVertical: 12 }}>
        <Text style={{ color: colors.accent, fontWeight: '700' }}>Import routine from someone</Text>
      </Pressable>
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
    </View>
  );
}

function Small({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}
      style={{ minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
