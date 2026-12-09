import { useState } from 'react';
import { Animated, Modal, Pressable, Share, View } from 'react-native';
import { fadeStyle, slideUpStyle, useAppear } from '../motion';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text, TextInput } from '../Txt';
import { Icon } from '../Icon';
import { showAlert } from '../Dialog';
import { useKeyboardHeight } from '../useKeyboardHeight';
import { Button, inputStyle, styles } from '../ui';
import { exportRoutine } from '../../repo/sharing';
import { createGroup, type RoutineGroup, type ScheduleMode } from '../../repo/routines';
import { colors } from '../../theme/colors';

/** Bottom sheet asking for a name. */
export function NamePrompt({ title, initial, placeholder, onSubmit, onClose, numeric }: {
  title: string; initial: string; placeholder: string; onSubmit: (name: string) => void; onClose: () => void; numeric?: boolean;
}) {
  const [v, setV] = useState(initial);
  const keyboard = useKeyboardHeight();
  const { v: a, leave } = useAppear();
  const close = () => leave(onClose);
  const done = () => { const t = v.trim(); if (t) leave(() => onSubmit(t)); };
  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      <Animated.View style={[{ flex: 1, backgroundColor: '#000a' }, fadeStyle(a)]}>
        <Pressable style={{ flex: 1 }} onPress={close} />
      </Animated.View>
      <Animated.View style={[{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 22, borderTopRightRadius: colors.retro ? 0 : 22, padding: 16, paddingBottom: 28, gap: 12, marginBottom: keyboard }, slideUpStyle(a, 400)]}>
        <Text style={[styles.section, { marginTop: 0 }]}>{title}</Text>
        <TextInput value={v} onChangeText={setV} autoFocus selectTextOnFocus placeholder={placeholder} placeholderTextColor={colors.textDim}
          onSubmitEditing={done} style={inputStyle} keyboardType={numeric ? 'decimal-pad' : 'default'} />
        <Button label="Save" onPress={done} />
        <Button label="Cancel" variant="ghost" onPress={close} />
      </Animated.View>
    </Modal>
  );
}

/** Make a routine: ask its name, then how it's planned, then open it. */
export function useNewRoutine() {
  const db = useSQLiteContext();
  const [asking, setAsking] = useState(false);
  const start = () => setAsking(true);
  const prompt = asking ? (
    <NamePrompt title="New routine" initial="" placeholder="e.g. PPL" onClose={() => setAsking(false)} onSubmit={(name) => {
      setAsking(false);
      const make = async (schedule: ScheduleMode) => {
        const id = await createGroup(db, name, schedule);
        router.push({ pathname: '/program/[id]', params: { id } });
      };
      showAlert('How do you plan it?', 'Cycle: workouts in order, the next one after the last you did. Fixed days: each workout on its own weekday(s).', [
        { text: 'Cycle', onPress: () => { make('cycle'); } },
        { text: 'Fixed days', onPress: () => { make('fixed'); } },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }} />
  ) : null;
  return { start, prompt };
}

/** "Workout" title with a ⋯ menu: share all workouts, import. */
export function RoutineHeader({ g, schedule, onChanged, onImport, onDeleted }: {
  g: RoutineGroup; schedule: ScheduleMode; onChanged: () => void; onImport?: () => void; onDeleted?: () => void;
}) {
  const db = useSQLiteContext();

  const menu = () => showAlert('Workouts', undefined, [
    { text: 'Share all workouts', onPress: async () => {
      const code = await exportRoutine(db, g.id);
      await Share.share({ message: `My workouts — open Kinetic › Workout › ⋯ › Import and paste this:\n\n${code}`, title: 'Workouts' });
    } },
    ...(onImport ? [{ text: 'Import workouts', onPress: onImport }] : []),
    { text: 'Cancel', style: 'cancel' as const },
  ]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable onPress={menu} style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: colors.retro ? 0 : -0.6 }} numberOfLines={1}>Workout</Text>
      </Pressable>
      <Pressable accessibilityLabel="Workout options" onPress={menu} hitSlop={4}
        style={{ width: 44, height: 44, borderRadius: colors.retro ? 0 : 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="more" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}
