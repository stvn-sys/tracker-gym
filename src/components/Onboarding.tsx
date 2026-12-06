import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { fromDisplay } from '../domain/units';
import { logBodyweight } from '../repo/bodyweight';
import { colors } from '../theme/colors';
import { useDataVersion } from './DataVersion';
import { usePrefs } from './Prefs';
import { useProfile } from './ProfileContext';
import { Segmented, ToggleRow, Group } from './SettingsUI';
import { Chip, ChipRow, inputStyle, styles } from './ui';

const STEPS = ['Welcome', 'You', 'Training', 'Reminders'] as const;
const REST = [60, 90, 120, 150, 180];
const num = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) ? v : null; };

/** First-launch questionnaire: profile, nutrition targets, training setup, equipment, health. */
export function Onboarding() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { bump } = useDataVersion();
  const { prefs, setPrefs } = usePrefs();
  const { profile, update } = useProfile();
  const [step, setStep] = useState(0);

  // You
  const [name, setName] = useState(prefs.name);
  const [unit, setUnit] = useState(profile.unit);
  const [weight, setWeight] = useState('');
  // Training
  const [rest, setRest] = useState(profile.restSeconds);
  const schedule = prefs.schedule;
  const [weekStart, setWeekStart] = useState(prefs.weekStart);
  const kg = (() => { const v = num(weight); return v == null ? null : fromDisplay(v, unit); })();

  const next = async () => {
    if (STEPS[step] === 'You') {
      setPrefs({ name: name.trim() });
      await update('unit', unit);
      if (kg && kg > 0) await logBodyweight(db, Math.round(kg * 100) / 100);
    }
    if (STEPS[step] === 'Training') {
      await update('restSeconds', rest);
      setPrefs({ schedule, weekStart });
    }
    if (step === STEPS.length - 1) { setPrefs({ onboarded: true }); bump(); return; }
    setStep(step + 1);
  };

  const field = (label: string, value: string, onChange: (v: string) => void, props: Partial<React.ComponentProps<typeof TextInput>> = {}) => (
    <View style={{ gap: 4 }}>
      <Text style={styles.dim}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholderTextColor={colors.textDim} style={inputStyle} {...props} />
    </View>
  );

  const s = STEPS[step];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 16, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {STEPS.map((x, i) => <View key={x} style={{ flex: 1, height: 4, borderRadius: colors.retro ? 0 : 2, backgroundColor: i <= step ? colors.accent : colors.surfaceAlt }} />)}
        </View>
        <Text style={{ color: colors.textDim, fontSize: 13 }}>Step {step + 1} of {STEPS.length}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {s === 'Welcome' && (
          <>
            <Text style={{ color: colors.text, fontSize: 34, fontWeight: '900' }}>Welcome to Kinetic</Text>
            <Text style={[styles.text, { fontSize: 17, lineHeight: 24 }]}>
              A few quick questions to set up your training. Next you set up your gym: equipment, bars, brands, attachments and plates. Everything stays on this phone, and you can change it all later in Settings.
            </Text>
          </>
        )}

        {s === 'You' && (
          <>
            <Text style={[styles.section, { fontSize: 28, marginTop: 0 }]}>About you</Text>
            {field('Name (optional)', name, setName, { placeholder: 'Your name' })}
            <Text style={styles.dim}>Units</Text>
            <Segmented options={[{ label: 'kg', value: 'kg' }, { label: 'lbs', value: 'lbs' }]} value={unit} onChange={setUnit} />
            {field(`Bodyweight (${unit}) — for bodyweight exercises`, weight, setWeight, { keyboardType: 'decimal-pad', placeholder: unit === 'kg' ? 'e.g. 80' : 'e.g. 176' })}
          </>
        )}

        {s === 'Training' && (
          <>
            <Text style={[styles.section, { fontSize: 28, marginTop: 0 }]}>Training</Text>
            <Text style={styles.dim}>Default rest between sets</Text>
            <ChipRow wrap>{REST.map((r) => <Chip key={r} label={`${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`} active={rest === r} onPress={() => setRest(r)} />)}</ChipRow>
            <Text style={styles.dim}>Week starts on</Text>
            <Segmented options={[{ label: 'Monday', value: 1 }, { label: 'Sunday', value: 0 }]} value={weekStart} onChange={setWeekStart} />
          </>
        )}

        {s === 'Reminders' && (
          <>
            <Text style={[styles.section, { fontSize: 28, marginTop: 0 }]}>Reminders</Text>
            <Group>
              <ToggleRow label="Workout reminder (17:30 on workout days)" value={prefs.remindWorkout.on} onChange={(on) => setPrefs({ remindWorkout: { ...prefs.remindWorkout, on } })} />
            </Group>
            <Text style={styles.dim}>Times can be changed in Settings › Reminders.</Text>
          </>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingBottom: insets.bottom + 16, borderTopWidth: 1, borderTopColor: colors.border }}>
        {step > 0 && (
          <Pressable onPress={() => setStep(step - 1)} style={{ paddingVertical: 14, paddingHorizontal: 20, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.surface }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>Back</Text>
          </Pressable>
        )}
        <Pressable onPress={next} style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: colors.accent }}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{step === 0 ? 'Get started' : step === STEPS.length - 1 ? 'Finish' : 'Next'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
