import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { Text, TextInput } from '../../components/Txt';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CommitInput } from '../../components/CommitInput';
import { useDataVersion } from '../../components/DataVersion';
import { showAlert } from '../../components/Dialog';
import { usePrefs } from '../../components/Prefs';
import { useProfile } from '../../components/ProfileContext';
import { ensureNotificationPermission } from '../../components/Reminders';
import { ChoiceRow, Group, TimeRow, ToggleRow } from '../../components/SettingsUI';
import { Button, inputStyle, styles } from '../../components/ui';
import { APP_VERSION } from '../../data/appInfo';
import { runAutoMacros } from '../../repo/autoMacros';
import { exportAll, importAll, importFromKinetic, resetAll } from '../../repo/backup';
import { DEFAULT_GOALS, getGoals, getMealSplit, setGoals, setMealSplit, type Goals } from '../../repo/kv';
import { DEFAULT_SPLIT, mealGoal, MEAL_LABEL, MEALS, type MealSplit } from '../../domain/meals';
import { latestBodyweightKg, logBodyweight } from '../../repo/bodyweight';
import { formatBodyweight, fromDisplay } from '../../domain/units';
import { ACCENTS, colors, isHex, RETRO_PRESETS, type Accent } from '../../theme/colors';
import type { Avoid, Diet } from '../../repo/prefs';

const TITLES: Record<string, string> = {
  profile: 'Profile', reminders: 'Reminders', units: 'Units', goals: 'Nutrition & goals', diet: 'Diet',
  look: 'Look', data: 'Data & backup', about: 'About',
};

export default function PrefSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { gap: 22, paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: TITLES[section] ?? 'Settings' }} />
      {section === 'profile' && <ProfileSection />}
      {section === 'reminders' && <RemindersSection />}
      {section === 'units' && <UnitsSection />}
      {section === 'goals' && <GoalsSection />}
      {section === 'diet' && <DietSection />}
      {section === 'look' && <LookSection />}
      {section === 'data' && <DataSection />}
      {section === 'about' && <AboutSection />}
    </ScrollView>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 12, minHeight: 52 }}>
      <Text style={{ color: colors.text, fontSize: 17, flex: 1 }}>{label}</Text>
      {children}
    </View>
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
  const b = prefs.remindWeigh, h = prefs.remindWater;
  return (
    <>
      {web && <Text style={[styles.dim, { marginHorizontal: 16 }]}>Reminders need the installed app. You can set them up here; they start working in the APK.</Text>}
      <Group title="Bodyweight">
        <ToggleRow label="Morning weigh-in" value={b.on} onChange={(v) => (v ? turnOn({ remindWeigh: { ...b, on: true } }) : setPrefs({ remindWeigh: { ...b, on: false } }))} />
        {b.on && <TimeRow label="Time" hour={b.hour} minute={b.minute} onChange={(hh, mm) => setPrefs({ remindWeigh: { ...b, hour: hh, minute: mm } })} />}
      </Group>
      <Group title="Meals" footer="Skipped for today once you have logged that meal.">
        {(['breakfast', 'lunch', 'dinner'] as const).map((k) => {
          const r = prefs.remindMeals[k];
          const put = (v: typeof r) => setPrefs({ remindMeals: { ...prefs.remindMeals, [k]: v } });
          return (
            <View key={k}>
              <ToggleRow label={k[0].toUpperCase() + k.slice(1)} value={r.on} onChange={(v) => (v ? turnOn({ remindMeals: { ...prefs.remindMeals, [k]: { ...r, on: true } } }) : put({ ...r, on: false }))} />
              {r.on && <TimeRow label="Time" hour={r.hour} minute={r.minute} onChange={(hh, mm) => put({ ...r, hour: hh, minute: mm })} />}
            </View>
          );
        })}
      </Group>
      <Group title="Water">
        <ToggleRow label="Drink reminders" value={h.on} onChange={(v) => (v ? turnOn({ remindWater: { ...h, on: true } }) : setPrefs({ remindWater: { ...h, on: false } }))} />
        {h.on && (
          <ChoiceRow label="Every" value={h.everyHours} onChange={(n) => setPrefs({ remindWater: { ...h, everyHours: n } })}
            options={[1, 2, 3, 4].map((n) => ({ label: `${n} h`, value: n }))} />
        )}
        {h.on && <TimeRow label="From" hour={h.from} minute={0} onChange={(hh) => setPrefs({ remindWater: { ...h, from: Math.min(hh, h.to) } })} />}
        {h.on && <TimeRow label="Until" hour={h.to} minute={0} onChange={(hh) => setPrefs({ remindWater: { ...h, to: Math.max(hh, h.from) } })} />}
      </Group>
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

const GOAL_FIELDS: { key: keyof Goals; label: string }[] = [
  { key: 'calories', label: 'Calories (kcal)' }, { key: 'proteinG', label: 'Protein (g)' }, { key: 'fatG', label: 'Fat (g)' },
  { key: 'carbsG', label: 'Carbs (g)' }, { key: 'waterMl', label: 'Water (ml)' }, { key: 'steps', label: 'Steps' }, { key: 'sleepMin', label: 'Sleep (minutes)' }, { key: 'cardioMinWeek', label: 'Cardio (min/week)' },
];

function GoalsSection() {
  const db = useSQLiteContext();
  const { bump } = useDataVersion();
  const [goals, setLocal] = useState<Goals>(DEFAULT_GOALS);
  useEffect(() => { getGoals(db).then(setLocal); }, [db]);
  const change = (key: keyof Goals, text: string) => {
    const v = parseFloat(text.replace(',', '.'));
    const next = { ...goals, [key]: Number.isFinite(v) && v > 0 ? v : goals[key] };
    setLocal(next);
    setGoals(db, next).then(bump);
  };
  const macroKcal = goals.proteinG * 4 + goals.fatG * 9 + goals.carbsG * 4;
  const { prefs, setPrefs } = usePrefs();
  const a = prefs.autoMacros;
  const [busy, setBusy] = useState(false);
  const runNow = async () => {
    setBusy(true);
    const r = await runAutoMacros(db, a.rateKgWeek);
    setBusy(false);
    if (!r) { showAlert('Not enough data yet', 'Needs at least 5 weigh-ins over 10+ days and 7 days of logged food in the last 3 weeks.'); return; }
    setPrefs({ autoMacros: { ...a, lastRun: Date.now(), tdee: r.tdee, slopeKgWeek: r.slopeKgPerWeek } });
    setLocal(await getGoals(db));
    bump();
    showAlert('Targets updated', `Estimated maintenance ${r.tdee} kcal · trend ${r.slopeKgPerWeek > 0 ? '+' : ''}${r.slopeKgPerWeek} kg/week → ${r.targets.calories} kcal.`);
  };
  const RATES = [-0.75, -0.5, -0.25, 0, 0.25, 0.5];
  return (
    <>
    <Group title="Adaptive targets" footer={a.on
      ? `Every week the app compares what you ate with your weight trend (not single weigh-ins) and moves calories toward your goal, at most 250 kcal at a time. Protein stays as you set it.${a.tdee ? ` Last estimate: maintenance ${a.tdee} kcal, trend ${a.slopeKgWeek} kg/week.` : ''}`
      : 'Turn on to let calories and macros follow your weight trend each week.'}>
      <ToggleRow label="Adjust targets weekly" value={a.on} onChange={(on) => setPrefs({ autoMacros: { ...a, on, lastRun: on ? a.lastRun : null } })} />
      {a.on && (
        <ChoiceRow label="Goal (kg per week)" value={a.rateKgWeek} onChange={(rateKgWeek) => setPrefs({ autoMacros: { ...a, rateKgWeek } })}
          options={RATES.map((r) => ({ value: r, label: r === 0 ? '0' : `${r > 0 ? '+' : '−'}${Math.abs(r)}` }))} />
      )}
      {a.on && <View style={{ padding: 12 }}><Button label={busy ? 'Calculating…' : 'Recalculate now'} variant="ghost" onPress={runNow} /></View>}
    </Group>
    <Group title="Daily goals" footer={`Your macros add up to ${Math.round(macroKcal)} kcal (protein and carbs 4 kcal/g, fat 9 kcal/g).`}>
      {GOAL_FIELDS.map((f) => (
        <FieldRow key={f.key} label={f.label}>
          <CommitInput key={`${f.key}-${goals[f.key]}`} initial={String(goals[f.key])} keyboardType="number-pad"
            onCommit={(t) => change(f.key, t)} style={smallInput} />
        </FieldRow>
      ))}
    </Group>
    <MealSplitGroup goals={goals} />
    </>
  );
}

/** Share of the day goal per meal; used for the meal rings and bars. */
function MealSplitGroup({ goals }: { goals: Goals }) {
  const db = useSQLiteContext();
  const { bump } = useDataVersion();
  const [split, setSplit] = useState<MealSplit>(DEFAULT_SPLIT);
  useEffect(() => { getMealSplit(db).then(setSplit); }, [db]);
  const sum = MEALS.reduce((a, m) => a + split[m], 0);
  return (
    <Group title="Goal per meal (%)" footer={`${MEALS.map((m) => `${MEAL_LABEL[m]} ${Math.round(mealGoal(goals, split, m).calories)}`).join(' · ')} kcal.${sum === 100 ? '' : ` This adds up to ${sum}%, so the shares are scaled to fit your day goal.`}`}>
      {MEALS.map((m) => (
        <FieldRow key={m} label={MEAL_LABEL[m]}>
          <CommitInput key={`${m}-${split[m]}`} initial={String(split[m])} keyboardType="number-pad" style={smallInput}
            onCommit={(t) => {
              const v = parseFloat(t.replace(',', '.'));
              const next = { ...split, [m]: Number.isFinite(v) && v >= 0 ? v : split[m] };
              setSplit(next);
              setMealSplit(db, next).then(bump);
            }} />
        </FieldRow>
      ))}
    </Group>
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
                  style={{ width: 40, height: 40, borderRadius: colors.retro ? 0 : 6, backgroundColor: ACCENTS[a], borderWidth: prefs.accent === a ? 3 : 0, borderColor: colors.text }} />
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
  const [kinetic, setKinetic] = useState('');
  const { bump: bumpData } = useDataVersion();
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

  const doReset = () => showAlert('Delete all data?', 'Food log, water, saved meals, weight and settings are deleted. This cannot be undone.', [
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
      <Group title="Import from Kinetic" footer="In Kinetic: Settings › Data & backup › Move nutrition to Fuel. Then paste it here.">
        <View style={{ padding: 12, gap: 10 }}>
          <TextInput value={kinetic} onChangeText={setKinetic} multiline placeholder="Paste the data from Kinetic" placeholderTextColor={colors.textDim}
            style={[inputStyle, { minHeight: 70, textAlignVertical: 'top', fontSize: 13 }]} />
          {!web && <Button label="Paste from clipboard" variant="ghost" onPress={async () => setKinetic(await Clipboard.getStringAsync())} />}
          <Button label="Import" onPress={async () => {
            try {
              const c = await importFromKinetic(db, kinetic);
              setKinetic('');
              bumpData();
              showAlert('Imported from Kinetic', `${c.food_entries ?? 0} foods, ${c.recipes ?? 0} saved meals, ${c.bodyweight_logs ?? 0} weigh-ins, ${c.water_logs ?? 0} water entries.`);
            } catch (e) { showAlert('Could not import', (e as Error).message); }
          }} />
        </View>
      </Group>
      <Group title="Setup" footer="Walk through the first-launch questions again (targets, diet, reminders). Your data is kept.">
        <View style={{ padding: 12 }}><Button label="Run setup again" variant="ghost" onPress={() => setPrefs({ onboarded: false })} /></View>
      </Group>
      <Group title="Danger zone">
        <Pressable onPress={doReset} style={{ paddingHorizontal: 16, paddingVertical: 14 }}><Text style={{ color: colors.danger, fontSize: 17 }}>Delete all data</Text></Pressable>
      </Group>
    </>
  );
}

const DIETS: { value: Diet; label: string; sub: string }[] = [
  { value: 'none', label: 'No preference', sub: 'Everything is fine' },
  { value: 'vegetarian', label: 'Vegetarian', sub: 'No meat or fish' },
  { value: 'pescatarian', label: 'Pescatarian', sub: 'Fish, but no meat' },
  { value: 'vegan', label: 'Vegan', sub: 'No animal products' },
];
const AVOIDS: { value: Avoid; label: string }[] = [
  { value: 'gluten', label: 'Gluten' }, { value: 'lactose', label: 'Lactose / milk' }, { value: 'nuts', label: 'Nuts' },
  { value: 'pork', label: 'Pork' }, { value: 'halal', label: 'Only halal' },
];

function DietSection() {
  const { prefs, setPrefs } = usePrefs();
  return (
    <>
      <Group title="Diet" footer="When a food doesn't fit, Fuel asks before adding it. Foods you add yourself are asked about once.">
        {DIETS.map((d) => (
          <Pressable key={d.value} onPress={() => setPrefs({ diet: d.value })} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 17 }}>{d.label}</Text>
              <Text style={styles.dim}>{d.sub}</Text>
            </View>
            {prefs.diet === d.value && <Text style={{ color: colors.accent, fontSize: 18, fontWeight: '800' }}>✓</Text>}
          </Pressable>
        ))}
      </Group>
      <Group title="Avoid" footer="Checked against the allergens and labels in the food database.">
        {AVOIDS.map((a) => (
          <ToggleRow key={a.value} label={a.label} value={prefs.avoid.includes(a.value)}
            onChange={(on) => setPrefs({ avoid: on ? [...prefs.avoid, a.value] : prefs.avoid.filter((x) => x !== a.value) })} />
        ))}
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
        'Food entries': await q('SELECT COUNT(*) AS n FROM food_entries WHERE deleted_at IS NULL'),
        'Weigh-ins': await q('SELECT COUNT(*) AS n FROM bodyweight_logs WHERE deleted_at IS NULL'),
        'Saved meals': await q('SELECT COUNT(*) AS n FROM recipes WHERE deleted_at IS NULL'),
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
