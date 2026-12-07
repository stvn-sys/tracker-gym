import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { Text, TextInput } from '../../components/Txt';
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CommitInput } from '../../components/CommitInput';
import { useDataVersion } from '../../components/DataVersion';
import { showAlert } from '../../components/Dialog';
import { usePrefs } from '../../components/Prefs';
import { useProfile } from '../../components/ProfileContext';
import { ensureNotificationPermission } from '../../components/Reminders';
import { ChoiceRow, FieldRow, Group, NavRow, Segmented, Step, TimeRow, ToggleRow } from '../../components/SettingsUI';
import { Button, inputStyle, styles } from '../../components/ui';
import { playBeep, buzz } from '../../components/alerts';
import { APP_VERSION } from '../../data/appInfo';
import { exportAll, exportForFuel, importAll, resetAll } from '../../repo/backup';
import { latestBodyweightKg, logBodyweight } from '../../repo/bodyweight';
import { formatBodyweight, fromDisplay } from '../../domain/units';
import { ACCENTS, colors, isHex, RETRO_PRESETS, type Accent } from '../../theme/colors';
import { copyGymSetups } from '../../repo/exerciseGym';
import { GymEditor } from '../../components/GymEditor';
import { useGyms } from '../../components/useGyms';
import { DEFAULT_GROUPS, MUSCLE_LABEL, MUSCLES, NO_MUSCLE_EDITS, type MuscleGroupDef } from '../../data/muscles';
import { countExercisesWithMuscle, replaceMuscle } from '../../repo/exercises';
import { newId } from '../../domain/ids';
import { Icon } from '../../components/Icon';
import { NamePrompt } from '../../components/fitness/RoutineHeader';

const TITLES: Record<string, string> = {
  profile: 'Profile', inventory: 'Plate inventory', muscles: 'Muscle groups', workout: 'Workout', gyms: 'Gyms', attachments: 'Equipment & attachments', health: 'Health Connect', alerts: 'Timer alerts', reminders: 'Reminders', schedule: 'Plan & schedule',
  units: 'Units & language', goals: 'Nutrition & goals', look: 'Look & Home', data: 'Data & backup', about: 'About',
};

export default function PrefSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { gap: 22, paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: TITLES[section] ?? 'Settings' }} />
      {section?.startsWith('gym-') && <GymSection id={section.slice(4)} />}
      {section === 'profile' && <ProfileSection />}
      {section === 'workout' && <WorkoutSection />}
      {section === 'gyms' && <GymsSection />}
      {section === 'muscles' && <MuscleGroupsSection />}
      {section === 'alerts' && <AlertsSection />}
      {section === 'reminders' && <RemindersSection />}
      {section === 'schedule' && <ScheduleSection />}
      {section === 'units' && <UnitsSection />}
      {section === 'look' && <LookSection />}
      {section === 'data' && <DataSection />}
      {section === 'about' && <AboutSection />}
    </ScrollView>
  );
}


const smallInput = { ...inputStyle, width: 120, textAlign: 'right' as const, paddingVertical: 8 };

function ProfileSection() {
  const db = useSQLiteContext();
  const { bump } = useDataVersion();
  const { prefs, setPrefs } = usePrefs();
  const { profile, update } = useProfile();
  const [bw, setBw] = useState<number | null | undefined>(undefined);
  useEffect(() => { latestBodyweightKg(db).then(setBw); }, [db]);
  return (
    <>
      <Group footer="Used to suggest calorie and macro targets.">
        <FieldRow label="Name">
          <CommitInput initial={prefs.name} onCommit={(t) => setPrefs({ name: t.trim() })}
            placeholder="Optional" placeholderTextColor={colors.textDim} style={[smallInput, { width: 160 }]} />
        </FieldRow>
        <ChoiceRow label="Gender" value={profile.gender ?? ''} onChange={(g) => g && update('gender', g)}
          options={[{ label: 'Male', value: 'male' }, { label: 'Female', value: 'female' }]} />
        <FieldRow label={`Weight (${profile.unit})`}>
          {bw !== undefined && (
            <CommitInput key={`bw-${bw}-${profile.unit}`} initial={bw == null ? '' : formatBodyweight(bw, profile.unit, false)} keyboardType="decimal-pad"
              placeholder="e.g. 80" placeholderTextColor={colors.textDim} style={smallInput}
              onCommit={async (t) => {
                const v = parseFloat(t.replace(',', '.'));
                if (!Number.isFinite(v) || v <= 0) return;
                const kg = Math.round(fromDisplay(v, profile.unit) * 100) / 100;
                await logBodyweight(db, kg);
                setBw(kg);
                bump();
              }} />
          )}
        </FieldRow>
        <FieldRow label={`Height (${prefs.lengthUnit})`}>
          <CommitInput initial={prefs.heightCm == null ? '' : String(Math.round((prefs.lengthUnit === 'in' ? prefs.heightCm / 2.54 : prefs.heightCm) * 10) / 10)} keyboardType="decimal-pad"
            placeholder="e.g. 180" placeholderTextColor={colors.textDim} style={smallInput}
            onCommit={(t) => { const v = parseFloat(t.replace(',', '.')); setPrefs({ heightCm: Number.isFinite(v) && v > 0 ? (prefs.lengthUnit === 'in' ? v * 2.54 : v) : null }); }} />
        </FieldRow>
        <FieldRow label="Age">
          <CommitInput initial={profile.age?.toString() ?? ''} keyboardType="number-pad" placeholder="e.g. 30" placeholderTextColor={colors.textDim}
            onCommit={(t) => { const v = parseInt(t, 10); update('age', Number.isFinite(v) && v > 5 && v < 110 ? v : null); }}
            style={smallInput} />
        </FieldRow>
      </Group>
      <Text style={[styles.dim, { marginHorizontal: 16 }]}>Changing your weight here logs it for today, the same as the Weight card. Your history is in Health › Weight.</Text>
    </>
  );
}

function WorkoutSection() {
  const { prefs, setPrefs } = usePrefs();
  const { profile, update } = useProfile();
  const r = profile.restSeconds;
  return (
    <>
      <Group title="Rest timer">
        <FieldRow label="Default rest">
          <Step label="−" onPress={() => update('restSeconds', Math.max(15, r - 15))} />
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700', width: 52, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
            {Math.floor(r / 60)}:{String(r % 60).padStart(2, '0')}
          </Text>
          <Step label="+" onPress={() => update('restSeconds', Math.min(600, r + 15))} />
        </FieldRow>
        <FieldRow label="Unilateral exercises">
          <Step label="−" onPress={() => setPrefs({ unilateralRest: Math.max(15, prefs.unilateralRest - 15) })} />
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700', width: 52, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
            {Math.floor(prefs.unilateralRest / 60)}:{String(prefs.unilateralRest % 60).padStart(2, '0')}
          </Text>
          <Step label="+" onPress={() => setPrefs({ unilateralRest: Math.min(600, prefs.unilateralRest + 15) })} />
        </FieldRow>
        <ToggleRow label="Start timer when a set is checked" value={prefs.autoRest} onChange={(v) => setPrefs({ autoRest: v })} />
      </Group>
      <Group title="Logging">
        <ToggleRow label="Pre-fill from last session" sub="Weight and reps start at what you did last time." value={prefs.prefill} onChange={(v) => setPrefs({ prefill: v })} />
        <ToggleRow label="Keep screen on during workouts" value={prefs.keepAwake} onChange={(v) => setPrefs({ keepAwake: v })} />
      </Group>
    </>
  );
}

function GymsSection() {
  const gyms = useGyms();
  const { setPrefs } = usePrefs();
  const [adding, setAdding] = useState('');
  const add = () => {
    const n = adding.trim(); setAdding('');
    if (!n || gyms.list.some((g) => g.name.toLowerCase() === n.toLowerCase())) return;
    const g = gyms.add(n, gyms.list.length ? undefined : gyms.current);
    router.push({ pathname: '/pref/[section]', params: { section: `gym-${g.id}` } });
  };
  return (
    <>
      <Group footer="Each gym has its own equipment, bars, machine brands, attachments and plates. With two or more gyms you pick one when you start a workout.">
        {gyms.list.map((g) => (
          <NavRow key={g.id} label={g.name} value={g.id === gyms.current.id ? 'Default' : ''}
            onPress={() => router.push({ pathname: '/pref/[section]', params: { section: `gym-${g.id}` } })} />
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          <TextInput value={adding} onChangeText={setAdding} onSubmitEditing={add} placeholder="Add a gym, e.g. Basic-Fit Centrum" placeholderTextColor={colors.textDim}
            style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
          <Pressable onPress={add} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.accent }}>
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Add</Text>
          </Pressable>
        </View>
      </Group>
      <Button label="Run the gym setup questionnaire" variant="ghost" onPress={() => setPrefsGymSetup()} />
    </>
  );
  function setPrefsGymSetup() { setPrefs({ gymSetupDone: false }); }
}

function GymSection({ id }: { id: string }) {
  const gyms = useGyms();
  const db = useSQLiteContext();
  const gym = gyms.list.find((g) => g.id === id);
  if (!gym) return <Text style={styles.dim}>This gym was deleted.</Text>;
  return (
    <>
      <Stack.Screen options={{ title: gym.name }} />
      <Group>
        <FieldRow label="Name">
          <CommitInput initial={gym.name} onCommit={(t) => { const v = t.trim(); if (v) gyms.update(gym.id, { name: v }); }}
            style={{ color: colors.text, fontSize: 17, textAlign: 'right', minWidth: 160 }} />
        </FieldRow>
        <ToggleRow label="Default gym" sub="Used for new exercises and when a workout has no gym." value={gyms.current.id === gym.id} onChange={(on) => on && gyms.setCurrent(gym.id)} />
      </Group>
      <GymEditor gym={gym} />
      <Button label="Duplicate gym" variant="ghost" onPress={async () => {
        let name = `${gym.name} (copy)`;
        for (let n = 2; gyms.list.some((g) => g.name === name); n++) name = `${gym.name} (copy ${n})`;
        const copy = gyms.add(name, gym);
        await copyGymSetups(db, gym.id, copy.id);
        router.replace({ pathname: '/pref/[section]', params: { section: `gym-${copy.id}` } });
      }} />
      <Button label={`Delete ${gym.name}`} variant="danger" onPress={() => showAlert(`Delete ${gym.name}?`, 'Past workouts keep the gym name.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => { gyms.remove(gym.id); router.back(); } },
      ])} />
    </>
  );
}

function MuscleGroupsSection() {
  const { prefs, setPrefs } = usePrefs();
  const groups = prefs.muscleGroups ?? DEFAULT_GROUPS;
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState('');
  const save = (next: MuscleGroupDef[]) => setPrefs({ muscleGroups: next });
  const db = useSQLiteContext();
  const { bump } = useDataVersion();
  const edits = prefs.muscleEdits ?? NO_MUSCLE_EDITS;
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newMuscle, setNewMuscle] = useState('');
  const [groupMuscle, setGroupMuscle] = useState('');
  /** A new muscle of your own; optionally straight into a group. */
  const addMuscle = (label: string, groupIndex?: number) => {
    const name = label.trim();
    if (!name || MUSCLES.some((m) => MUSCLE_LABEL[m]?.toLowerCase() === name.toLowerCase())) return;
    const id = `custom-${newId()}`;
    setPrefs({
      muscleEdits: { ...edits, custom: [...edits.custom, { id, label: name }] },
      ...(groupIndex != null ? { muscleGroups: groups.map((g, j) => (j === groupIndex ? { ...g, muscles: [...g.muscles, id] } : g)) } : {}),
    });
  };
  const deleteMuscle = async (m: string) => {
    const label = MUSCLE_LABEL[m];
    const used = await countExercisesWithMuscle(db, m);
    const drop = async (to?: string) => {
      if (to) { await replaceMuscle(db, m, to); bump(); }
      setPrefs({
        muscleEdits: { ...edits, removed: [...new Set([...edits.removed, m])] },
        muscleGroups: groups.map((g) => ({ ...g, muscles: g.muscles.filter((x) => x !== m) })),
      });
    };
    if (!used) {
      showAlert(`Delete ${label}?`, 'No exercise uses it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => drop() }]);
      return;
    }
    // Exercises move to another muscle: first the others in the same group.
    const own = groups.find((g) => g.muscles.includes(m));
    const others = [...new Set([...(own?.muscles ?? []), ...MUSCLES])].filter((x) => x !== m && MUSCLES.includes(x)).slice(0, 6);
    showAlert(`Delete ${label}?`, `${used} ${used === 1 ? 'exercise uses' : 'exercises use'} it. Move ${used === 1 ? 'it' : 'them'} to:`, [
      ...others.map((x) => ({ text: MUSCLE_LABEL[x], onPress: () => { drop(x); } })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };
  const patch = (i: number, p: Partial<MuscleGroupDef>) => save(groups.map((g, j) => (j === i ? { ...g, ...p } : g)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= groups.length) return;
    const next = [...groups]; [next[i], next[j]] = [next[j], next[i]]; save(next);
  };
  const add = () => {
    const n = adding.trim(); setAdding('');
    if (!n || groups.some((g) => g.name.toLowerCase() === n.toLowerCase())) return;
    save([...groups, { name: n, region: 'upper', muscles: [] }]);
    setOpen(groups.length);
  };
  return (
    <>
      <Text style={[styles.dim, { marginHorizontal: 4 }]}>
        Groups are used for the muscle filters, the muscle picker and volume per muscle. Muscles that are in no group show under “Other”.
      </Text>
      {groups.map((g, i) => (
        <View key={`${g.name}-${i}`} style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 14, padding: 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable onPress={() => setOpen(open === i ? null : i)} hitSlop={8}><Text style={{ color: colors.textDim, width: 16 }}>{open === i ? '▾' : '▸'}</Text></Pressable>
            <CommitInput initial={g.name} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, fontWeight: '700', paddingVertical: 4 }}
              onCommit={(t) => { const v = t.trim(); if (v) patch(i, { name: v }); }} />
            <Text style={styles.dim}>{g.muscles.length}</Text>
            <Step label="▲" onPress={() => move(i, -1)} />
            <Step label="▼" onPress={() => move(i, 1)} />
          </View>
          {open === i && (
            <>
              <Segmented options={[{ label: 'Upper body', value: 'upper' }, { label: 'Lower body', value: 'lower' }]} value={g.region} onChange={(region) => patch(i, { region })} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MUSCLES.map((m) => {
                  const on = g.muscles.includes(m);
                  return (
                    <Pressable key={m} onPress={() => patch(i, { muscles: on ? g.muscles.filter((x) => x !== m) : [...g.muscles, m] })}
                      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: colors.retro ? 0 : 999, backgroundColor: on ? colors.accent : colors.surfaceAlt }}>
                      <Text style={{ color: on ? colors.onAccent : colors.text, fontWeight: on ? '800' : '600', fontSize: 13 }}>{MUSCLE_LABEL[m]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput value={groupMuscle} onChangeText={setGroupMuscle} onSubmitEditing={() => { addMuscle(groupMuscle, i); setGroupMuscle(''); }}
                  placeholder={`New muscle in ${g.name}`} placeholderTextColor={colors.textDim} style={[inputStyle, { flex: 1, minWidth: 0, paddingVertical: 8 }]} />
                <Pressable onPress={() => { addMuscle(groupMuscle, i); setGroupMuscle(''); }} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
                  <Text style={{ color: colors.bg, fontWeight: '700' }}>Add</Text>
                </Pressable>
              </View>
              <Button label={`Delete ${g.name}`} variant="danger" onPress={() => showAlert(`Delete ${g.name}?`, 'Its muscles stay; they move to “Other” unless they are in another group.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => { save(groups.filter((_, j) => j !== i)); setOpen(null); } },
              ])} />
            </>
          )}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={adding} onChangeText={setAdding} onSubmitEditing={add} placeholder="New group, e.g. Posterior chain" placeholderTextColor={colors.textDim} style={[inputStyle, { flex: 1, minWidth: 0 }]} />
        <Pressable onPress={add} style={{ paddingHorizontal: 16, borderRadius: colors.retro ? 0 : 12, backgroundColor: colors.accent, justifyContent: 'center' }}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Add</Text>
        </Pressable>
      </View>
      <Button label="Reset to the standard groups" variant="ghost" onPress={() => save(DEFAULT_GROUPS.map((g) => ({ ...g, muscles: [...g.muscles] })))} />

      <Text style={styles.section}>Muscles</Text>
      <Group footer="Pencil renames a muscle everywhere (picker, workout chips, volume). Trash deletes it; exercises that use it move to a muscle you pick.">
        {MUSCLES.map((m) => (
          <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: colors.text, fontSize: 17 }} numberOfLines={1}>{MUSCLE_LABEL[m]}</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>{groups.filter((g) => g.muscles.includes(m)).map((g) => g.name).join(', ') || 'No group (Other)'}</Text>
            </View>
            <RowIcon name="pencil" label={`Rename ${MUSCLE_LABEL[m]}`} onPress={() => setRenaming(m)} />
            <RowIcon name="trash" label={`Delete ${MUSCLE_LABEL[m]}`} danger onPress={() => deleteMuscle(m)} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          <TextInput value={newMuscle} onChangeText={setNewMuscle} onSubmitEditing={() => { addMuscle(newMuscle); setNewMuscle(''); }} placeholder="Add a muscle, e.g. Serratus"
            placeholderTextColor={colors.textDim} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
          <Pressable onPress={() => { addMuscle(newMuscle); setNewMuscle(''); }} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
            <Text style={{ color: colors.bg, fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>
      </Group>
      {renaming && (
        <NamePrompt title="Rename muscle" initial={MUSCLE_LABEL[renaming] ?? ''} placeholder="Muscle name" onClose={() => setRenaming(null)}
          onSubmit={(name) => { const m = renaming; setRenaming(null); setPrefs({ muscleEdits: { ...edits, names: { ...edits.names, [m]: name } } }); }} />
      )}
    </>
  );
}

function RowIcon({ name, label, danger, onPress }: { name: 'pencil' | 'trash'; label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityLabel={label}
      style={{ width: 38, height: 38, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt }}>
      <Icon name={name} size={19} color={danger ? colors.danger : colors.text} />
    </Pressable>
  );
}

function AlertsSection() {
  const { prefs, setPrefs } = usePrefs();
  return (
    <Group footer="Alerts play while the app is open. In a browser, sound only works after you have tapped the page once.">
      <ToggleRow label="Vibrate" value={prefs.vibrate} onChange={(v) => { setPrefs({ vibrate: v }); if (v) buzz([0, 200]); }} />
      <ToggleRow label="Sound" value={prefs.sound} onChange={(v) => { setPrefs({ sound: v }); if (v) playBeep(); }} />
      <ToggleRow label="Heads-up 10 s before rest ends" value={prefs.warn10} onChange={(v) => setPrefs({ warn10: v })} />
    </Group>
  );
}

function RemindersSection() {
  const { prefs, setPrefs } = usePrefs();
  const web = Platform.OS === 'web';
  const turnOn = async (patch: Partial<typeof prefs>) => {
    if (!(await ensureNotificationPermission())) {
      showAlert('Notifications are off', web ? 'Reminders work in the installed app, not in the browser preview.' : 'Allow notifications for this app in your phone settings.');
      return;
    }
    setPrefs(patch);
  };
  const w = prefs.remindWorkout;
  return (
    <>
      {web && <Text style={[styles.dim, { marginHorizontal: 16 }]}>Reminders need the installed app. You can set them up here; they start working in the APK.</Text>}
      <Group title="Workouts" footer="Sent on the days your active routine's workouts are scheduled.">
        <ToggleRow label="Workout reminder" value={w.on} onChange={(v) => (v ? turnOn({ remindWorkout: { ...w, on: true } }) : setPrefs({ remindWorkout: { ...w, on: false } }))} />
        {w.on && <TimeRow label="Time" hour={w.hour} minute={w.minute} onChange={(hh, mm) => setPrefs({ remindWorkout: { ...w, hour: hh, minute: mm } })} />}
      </Group>
    </>
  );
}

function ScheduleSection() {
  const { prefs, setPrefs } = usePrefs();
  return (
    <>
      <Group footer="Cycle or fixed days is now set per routine, on the routine's page.">
        <ChoiceRow label="Week starts on" value={prefs.weekStart} onChange={(v) => setPrefs({ weekStart: v })}
          options={[{ label: 'Monday', value: 1 }, { label: 'Sunday', value: 0 }]} />
      </Group>
      <Button label="Manage routines" variant="ghost" onPress={() => router.navigate('/')} />
    </>
  );
}

function UnitsSection() {
  const { prefs, setPrefs } = usePrefs();
  const { profile, update } = useProfile();
  return (
    <>
      <Group footer="Everything is stored in kg and cm; units only change what you see and type.">
        <ChoiceRow label="Weight" value={profile.unit} onChange={(v) => update('unit', v)} options={[{ label: 'kg', value: 'kg' }, { label: 'lbs', value: 'lbs' }]} />
        <ChoiceRow label="Body measurements" value={prefs.lengthUnit} onChange={(v) => setPrefs({ lengthUnit: v })} options={[{ label: 'cm', value: 'cm' }, { label: 'inches', value: 'in' }]} />
      </Group>
      <Group footer="The app is in English for now.">
        <FieldRow label="Language"><Text style={{ color: colors.textDim, fontSize: 17 }}>English</Text></FieldRow>
      </Group>
    </>
  );
}

/** A hex color field (#RRGGBB) with a swatch; saved when valid. */
function HexRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 28, height: 28, backgroundColor: value, borderWidth: 1, borderColor: colors.border }} />
      <Text style={{ color: colors.text, flex: 1 }}>{label}</Text>
      <CommitInput key={value} initial={value.toUpperCase()} autoCapitalize="characters" maxLength={7}
        onCommit={(t) => { const v = (t.trim().startsWith('#') ? t.trim() : `#${t.trim()}`).toUpperCase(); if (isHex(v)) onChange(v); }}
        style={[inputStyle, { width: 110, paddingVertical: 8, textAlign: 'center' }]} />
    </View>
  );
}

function LookSection() {
  const db = useSQLiteContext();
  const { prefs, setPrefs } = usePrefs();
  const resetLayouts = () => showAlert('Reset card layouts?', 'Cards on Today, Nutrition and Health go back to their default order and nothing stays hidden.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Reset', style: 'destructive', onPress: async () => { await db.runAsync("DELETE FROM settings WHERE key LIKE 'layout.%'"); showAlert('Layouts reset'); } },
  ]);
  return (
    <>
      <Group>
        <ChoiceRow label="Style" value={prefs.theme} onChange={(v) => setPrefs({ theme: v })}
          options={[{ label: 'Retro', value: 'retro' }, { label: 'Dark', value: 'dark' }, { label: 'True black', value: 'black' }]} />
        {prefs.theme === 'retro' ? (
          <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
            <Text style={{ color: colors.text, fontSize: 17 }}>Colors</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {RETRO_PRESETS.map((p) => {
                const on = prefs.retroBg.toLowerCase() === p.bg.toLowerCase() && prefs.retroInk.toLowerCase() === p.ink.toLowerCase();
                return (
                  <Pressable key={p.name} onPress={() => setPrefs({ retroBg: p.bg, retroInk: p.ink })}
                    style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: p.bg, borderWidth: on ? 3 : 1, borderColor: on ? colors.text : p.ink }}>
                    <Text style={{ color: p.ink, fontSize: 13 }}>{p.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <HexRow label="Background" value={prefs.retroBg} onChange={(v) => setPrefs({ retroBg: v })} />
            <HexRow label="Text & lines" value={prefs.retroInk} onChange={(v) => setPrefs({ retroInk: v })} />
            <Text style={[styles.dim, { fontSize: 12 }]}>Everything else (dimmer text, lines, buttons) is made from these two colors.</Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
            <Text style={{ color: colors.text, fontSize: 17 }}>Accent color</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {(Object.keys(ACCENTS) as Accent[]).map((a) => (
                <Pressable key={a} onPress={() => setPrefs({ accent: a })} accessibilityLabel={a}
                  style={{ width: 40, height: 40, borderRadius: colors.retro ? 0 : 20, backgroundColor: ACCENTS[a], borderWidth: prefs.accent === a ? 3 : 0, borderColor: colors.text }} />
              ))}
            </View>
          </View>
        )}
      </Group>
      <Group title="Home" footer="Use “Edit layout” at the bottom of Today, Nutrition and Health to reorder or hide cards.">
        <Pressable onPress={resetLayouts} style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
          <Text style={{ color: colors.accent, fontSize: 17 }}>Reset card layouts</Text>
        </Pressable>
      </Group>
    </>
  );
}

function DataSection() {
  const db = useSQLiteContext();
  const { setPrefs } = usePrefs();
  const { bump } = useDataVersion();
  const [paste, setPaste] = useState('');
  const web = Platform.OS === 'web';

  const exportData = async (how: 'share' | 'copy') => {
    const json = await exportAll(db, false);
    const kb = Math.round(json.length / 1024);
    try {
      if (how === 'share') await Share.share({ message: json, title: 'Kinetic backup' });
      else { await Clipboard.setStringAsync(json); showAlert('Backup copied', `${kb} KB copied. Paste it into a note or email to keep it safe.`); }
    } catch {
      showAlert('Could not export', 'Try the other export option.');
    }
  };

  const doImport = () => showAlert('Replace all data?', 'Everything in the app is replaced by the backup. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Replace', style: 'destructive', onPress: async () => {
      try { await importAll(db, paste.trim()); setPaste(''); bump(); showAlert('Backup restored'); }
      catch (e) { showAlert('Import failed', (e as Error).message); }
    } },
  ]);

  const doReset = () => showAlert('Delete all data?', 'Workouts, food, health data and photos are deleted and the starter exercises come back. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete everything', style: 'destructive', onPress: async () => { await resetAll(db); bump(); showAlert('All data deleted'); } },
  ]);

  return (
    <>
      <Group title="Export" footer="A backup is one block of text with all your data. Keep it in notes, email or cloud storage.">
        {!web && <Pressable onPress={() => exportData('share')} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.accent, fontSize: 17 }}>Share backup…</Text></Pressable>}
        <Pressable onPress={() => exportData('copy')} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.accent, fontSize: 17 }}>Copy backup to clipboard</Text></Pressable>
      </Group>
      <Group title="Import">
        <View style={{ padding: 12, gap: 10 }}>
          <TextInput value={paste} onChangeText={setPaste} multiline placeholder="Paste a backup here" placeholderTextColor={colors.textDim}
            style={[inputStyle, { minHeight: 90, textAlignVertical: 'top', fontSize: 13 }]} />
          {!web && <Button label="Paste from clipboard" variant="ghost" onPress={async () => setPaste(await Clipboard.getStringAsync())} />}
          <Button label="Restore backup" onPress={doImport} />
        </View>
      </Group>
      <Group title="Move nutrition to Fuel" footer="Food log, water, saved meals, bodyweight and nutrition goals as one code. In Fuel: Settings › Data › Import from Kinetic.">
        {!web && <Pressable onPress={async () => { await Share.share({ message: await exportForFuel(db) }); }} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.accent, fontSize: 17 }}>Share nutrition data…</Text></Pressable>}
        <Pressable onPress={async () => { await Clipboard.setStringAsync(await exportForFuel(db)); showAlert('Copied', 'Open Fuel › Settings › Data › Import from Kinetic and paste it.'); }} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.accent, fontSize: 17 }}>Copy nutrition data</Text></Pressable>
      </Group>
      <Group title="Setup" footer="Walk through the first-launch questions again (targets, gym, equipment). Your data is kept.">
        <View style={{ padding: 12 }}><Button label="Run setup again" variant="ghost" onPress={() => setPrefs({ onboarded: false })} /></View>
      </Group>
      <Group title="Danger zone">
        <Pressable onPress={doReset} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.danger, fontSize: 17 }}>Delete all data</Text></Pressable>
      </Group>
    </>
  );
}

function AboutSection() {
  const db = useSQLiteContext();
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    (async () => {
      const q = async (sql: string) => (await db.getFirstAsync<{ n: number }>(sql))?.n ?? 0;
      setCounts({
        Workouts: await q('SELECT COUNT(*) AS n FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL'),
        'Sets logged': await q('SELECT COUNT(*) AS n FROM sets WHERE completed_at IS NOT NULL AND deleted_at IS NULL'),
        Exercises: await q('SELECT COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL'),
      });
    })();
  }, [db]);
  return (
    <>
      <Group>
        <FieldRow label="Version"><Text style={{ color: colors.textDim, fontSize: 17 }}>{APP_VERSION}</Text></FieldRow>
        <FieldRow label="Storage"><Text style={{ color: colors.textDim, fontSize: 17 }}>On this phone</Text></FieldRow>
      </Group>
      <Group title="Your data">
        {Object.entries(counts).map(([k, v]) => (
          <FieldRow key={k} label={k}><Text style={{ color: colors.textDim, fontSize: 17, fontVariant: ['tabular-nums'] }}>{v}</Text></FieldRow>
        ))}
      </Group>
      <Text style={[styles.dim, { marginHorizontal: 16, lineHeight: 20 }]}>
        Kinetic keeps everything on this device. Nothing is uploaded and there is no account.
      </Text>
    </>
  );
}
