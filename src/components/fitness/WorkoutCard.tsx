import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { Icon } from '../Icon';
import { useProfile } from '../ProfileContext';
import { useMuscleGroups } from '../useMuscleGroups';
import { topGroups } from '../../domain/volume';
import { repsLabel, type Routine } from '../../repo/routines';
import { colors } from '../../theme/colors';
import { estimateMinutes } from './WorkoutChips';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "10 exercises · 18 sets · ~60 min" */
export function useWorkoutMeta() {
  const { profile } = useProfile();
  return (w: Routine) => {
    const sets = w.exercises.reduce((a, e) => a + e.targetSets, 0);
    const n = w.exercises.length;
    return `${n} ${n === 1 ? 'exercise' : 'exercises'} · ${sets} sets · ~${estimateMinutes(sets, profile.restSeconds, n)} min`;
  };
}

/** The muscle groups a workout trains, most sets first. */
export function useWorkoutGroups() {
  const { groupOf } = useMuscleGroups();
  return (w: Routine) => topGroups(w.exercises, groupOf);
}

/** Round pill with a muscle group name; `more` = the "+N" pill. */
export function GroupChip({ label, more, small }: { label: string; more?: boolean; small?: boolean }) {
  return (
    <View style={{ paddingHorizontal: small ? 10 : 11, paddingVertical: small ? 4 : 5, borderRadius: colors.retro ? 0 : 6,
      backgroundColor: more ? 'transparent' : colors.surfaceAlt, borderWidth: more ? 1 : 0, borderColor: colors.border }}>
      <Text style={{ color: more ? colors.textDim : colors.text, fontSize: small ? 12 : 13, fontWeight: '500' }}>{label}</Text>
    </View>
  );
}

/** Up to `max` group chips plus a "+N" chip for the rest. */
export function GroupChips({ groups, max = 4, small }: { groups: string[]; max?: number; small?: boolean }) {
  if (!groups.length) return null;
  const shown = groups.length > max + 1 ? groups.slice(0, max) : groups;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {shown.map((g) => <GroupChip key={g} label={g} small={small} />)}
      {shown.length < groups.length && <GroupChip label={`+${groups.length - shown.length}`} more small={small} />}
    </View>
  );
}

/** Small round play button. */
export function PlayButton({ label, onPress, filled }: { label: string; onPress: () => void; filled?: boolean }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={{ width: 44, height: 44, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', justifyContent: 'center',
        backgroundColor: filled ? colors.accent : colors.bg, borderWidth: filled ? 0 : 1, borderColor: colors.border }}>
      <Icon name="play" size={18} color={filled ? colors.onAccent : colors.text} />
    </Pressable>
  );
}

/** "Every day", "Mon–Fri" or "Sun · Wed · Fri" (week starts Monday). */
export function daysLabel(weekdays: number[]): string {
  if (!weekdays.length) return 'No days';
  if (weekdays.length === 7) return 'Every day';
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => weekdays.includes(d));
  const pos = (d: number) => (d + 6) % 7;
  const contiguous = order.length >= 3 && order.every((d, i) => i === 0 || pos(d) === pos(order[i - 1]) + 1);
  return contiguous ? `${DAYS[order[0]]}–${DAYS[order[order.length - 1]]}` : order.map((d) => DAYS[d]).join(' · ');
}

/**
 * A workout of a routine: compact (name, days, sets/time, muscle groups, ▶). Tap to open the
 * exercise list; ⋯ holds edit / share / move / duplicate / delete.
 */
export function WorkoutCard({ w, showDays, onStart, onMenu }: {
  w: Routine; showDays: boolean; onStart: () => void; onMenu: () => void;
}) {
  const [open, setOpen] = useState(false);
  const meta = useWorkoutMeta()(w);
  const groups = useWorkoutGroups()(w);
  const days = showDays ? daysLabel(w.weekdays) : '';
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 6, borderWidth: colors.retro ? 2 : 0, borderColor: colors.text,
      paddingLeft: 16, paddingRight: 14, paddingTop: 14, paddingBottom: open ? 6 : 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => setOpen((o) => !o)} style={{ flex: 1, minWidth: 0, gap: 2 }} accessibilityRole="button" accessibilityLabel={`${w.name}, ${open ? 'close' : 'open'}`}>
          <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{w.name}</Text>
          {days ? <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>{days}</Text> : null}
          <Text style={{ color: colors.textDim, fontSize: 13 }}>{meta}</Text>
          {!open && groups.length > 0 && (
            <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '500', marginTop: 6 }} numberOfLines={1}>
              {groups.length > 6 ? `${groups.slice(0, 5).join(' · ')} · +${groups.length - 5}` : groups.join(' · ')}
            </Text>
          )}
        </Pressable>
        {open && (
          <Pressable accessibilityLabel={`${w.name} options`} onPress={onMenu} hitSlop={4}
            style={{ width: 44, height: 44, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt }}>
            <Icon name="more" size={18} color={colors.text} />
          </Pressable>
        )}
        <PlayButton label={`Start ${w.name}`} onPress={onStart} filled={open} />
      </View>
      {open && (
        <>
          <GroupChips groups={groups} max={5} small />
          <View style={{ height: 1, backgroundColor: colors.surfaceAlt }} />
          <Pressable onPress={() => setOpen(false)}>
            {w.exercises.map((e) => (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 34, gap: 8 }}>
                <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 15, flex: 1 }} numberOfLines={1}>{e.exerciseName}</Text>
                <Text style={{ color: colors.textDim, fontSize: 13 }}>{e.targetSets} × {repsLabel(e.targetReps, e.targetRepsMax)}</Text>
              </View>
            ))}
            {w.exercises.length === 0 && <Text style={{ color: colors.textDim, paddingVertical: 8 }}>No exercises yet — ⋯ › Edit workout.</Text>}
          </Pressable>
        </>
      )}
    </View>
  );
}

/** Thin dashed "+ Add …" row. */
export function DashedAdd({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ height: 50, borderRadius: colors.retro ? 0 : 6, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.textDim, fontSize: 15, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}
