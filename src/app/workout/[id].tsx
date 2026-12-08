import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { useMinimize } from '../../components/fitness/minimize';
import { Text, TextInput } from '../../components/Txt';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { restAlert } from '../../components/alerts';
import { showAlert } from '../../components/Dialog';
import { ExercisePicker } from '../../components/ExercisePicker';
import { estimateFromItems } from '../../components/fitness/WorkoutChips';
import { barBaseKg, defaultRestFor } from '../../repo/prefs';
import { setLiveRest } from '../../components/liveRest';
import { clearRest, onRestAction, showRest } from '../../components/restNotify';
import { useGyms } from '../../components/useGyms';
import { applySetup, setupsForGym } from '../../repo/exerciseGym';
import { PlateLoader, usesPlates } from '../../components/PlateLoader';
import { StackLoader, stackHint, stackMachine } from '../../components/StackLoader';
import { platesFromStock } from '../../domain/plates';
import { NumPad, rirColor } from '../../components/NumPad';
import { usePrefs } from '../../components/Prefs';
import { useProfile } from '../../components/ProfileContext';
import { SwipeRow } from '../../components/SwipeRow';
import { useKeyboardHeight } from '../../components/useKeyboardHeight';
import { Button, inputStyle, styles } from '../../components/ui';
import { detailLines, loadMode, snapToList, stepInList, WEIGHT_LIST_EQ, type LoadMode, type WeightListEq } from '../../data/equipment';
import { formatWeight, fromDisplay, toDisplay } from '../../domain/units';
import { autoSuggest, formatDuration, formatTarget } from '../../domain/workout';
import { MUSCLE_LABEL } from '../../data/muscles';
import { mixHex } from '../../domain/volume';
import { listBrands, type Brand } from '../../repo/brands';
import { setExerciseNotes } from '../../repo/exercises';
import {
  addExerciseToWorkout, addSet, reorderWorkoutExercises, setWarmupCount, deleteSet, discardWorkout, finishWorkout, getWorkout,
  duplicateWorkoutExercise, linkSuperset, removeWorkoutExercise, setExerciseNote, swapExercise, unlinkSuperset, updateRoutineFromWorkout, updateSet,
  type WorkoutDetail, type WorkoutExercise, type WorkoutSet,
} from '../../repo/workouts';
import { colors } from '../../theme/colors';

type Field = 'weight' | 'reps';

const nowTs = () => Date.now();

/** Light tick like a keyboard key press (ignored where not supported). */
const tick = () => { Haptics.selectionAsync().catch(() => {}); };

/** Exercises grouped into pages: a superset is one page, everything else one exercise per page. */
function toPages(exercises: WorkoutExercise[]): WorkoutExercise[][] {
  const pages: WorkoutExercise[][] = [];
  for (const e of exercises) {
    const last = pages[pages.length - 1];
    if (last && e.supersetId && last[0].supersetId === e.supersetId) last.push(e);
    else pages.push([e]);
  }
  return pages;
}

/** No stack header and no stack animation: the screen animates itself (see useMinimize). */
const SCREEN_OPTIONS = { headerShown: false, presentation: 'transparentModal', animation: 'none' } as const;

export default function ActiveWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const { prefs, setPrefs } = usePrefs();
  const gyms = useGyms();
  const unit = profile.unit;

  const [w, setW] = useState<WorkoutDetail | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [page, setPage] = useState(0);
  // Exercise ids being reordered (modal open), null = closed.
  const [reorder, setReorder] = useState<string[] | null>(null);
  const [sel, setSel] = useState<{ setId: string; field: Field } | null>(null);
  const [draft, setDraft] = useState({ text: '', fresh: true });
  const [picker, setPicker] = useState<{ kind: 'swap' | 'add'; we?: WorkoutExercise } | null>(null);
  const [noteFor, setNoteFor] = useState<WorkoutExercise | null>(null);
  const [noteText, setNoteText] = useState('');
  const [keepText, setKeepText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const keyboard = useKeyboardHeight();
  const buzzed = useRef(false);
  const warned = useRef(false);

  // Exercises as set up at the workout's gym (machine, brand, type, attachment…).
  const gymListRef = useRef(gyms.list);
  const currentGymRef = useRef(gyms.current);
  useEffect(() => { gymListRef.current = gyms.list; currentGymRef.current = gyms.current; });
  const load = useCallback(async () => {
    const d = await getWorkout(db, id);
    if (!d) return d;
    const g = gymListRef.current.find((x) => x.name === d.gym) ?? currentGymRef.current;
    const setups = await setupsForGym(db, g.id);
    return { ...d, exercises: d.exercises.map((we) => ({ ...we, exercise: applySetup(we.exercise, setups.get(we.exercise.id), g.id) })) };
  }, [db, id]);
  const reload = useCallback(async () => { setW(await load()); }, [load]);

  // Reload when coming back (e.g. after editing an exercise from here).
  useFocusEffect(useCallback(() => {
    load().then(setW);
    listBrands(db).then(setBrands);
  }, [db, load]));

  // One ticking clock drives both the workout duration and the rest timer.
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const restLeft = rest ? Math.max(0, rest.endsAt - nowMs) : 0;
  useEffect(() => { setLiveRest(rest?.endsAt ?? null); }, [rest]);
  // Buttons on the lock-screen rest notification.
  const restRef = useRef(rest);
  const prefsRef = useRef(prefs);
  useEffect(() => { prefsRef.current = prefs; }, [prefs]);
  useEffect(() => { restRef.current = rest; }, [rest]);
  useEffect(() => onRestAction((a) => {
    const r = restRef.current;
    if (!r) return;
    if (a === 'skip') { setRest(null); clearRest(); return; }
    const next = { endsAt: Math.max(r.endsAt, Date.now()) + 30_000, total: r.total + 30 };
    setRest(next);
    showRest(next.endsAt, 'next set', { sound: prefsRef.current.sound, vibrate: prefsRef.current.vibrate });
  }), []);
  useEffect(() => {
    if (!rest) return;
    const opts = { vibrate: prefs.vibrate, sound: prefs.sound };
    if (prefs.warn10 && restLeft > 0 && restLeft <= 10_000 && !warned.current && rest.total > 15) {
      warned.current = true;
      restAlert('warn', opts);
    }
    if (restLeft === 0 && !buzzed.current) {
      buzzed.current = true;
      restAlert('done', opts);
      clearRest(); // in the app: the in-app alert is enough

    }
  }, [rest, restLeft, prefs.vibrate, prefs.sound, prefs.warn10]);

  const minimize = useMinimize();
  const insets = useSafeAreaInsets();

  if (!w) return <View style={styles.screen}><Stack.Screen options={SCREEN_OPTIONS} /></View>;

  const pages = toPages(w.exercises);
  const pageIdx = Math.min(page, Math.max(0, pages.length - 1));
  const members = pages[pageIdx] ?? [];
  const pageOf = (e: WorkoutExercise) => pages.findIndex((p) => p.includes(e));
  const goTo = (i: number) => { setSel(null); setPage(Math.max(0, Math.min(i, pages.length - 1))); };

  const supersetIds = [...new Set(w.exercises.map((e) => e.supersetId).filter((x): x is string => !!x))];
  const letterOf = (sid: string) => String.fromCharCode(65 + Math.max(0, supersetIds.indexOf(sid)));

  const ownerOf = (setId: string) => w.exercises.find((e) => e.sets.some((s) => s.id === setId));
  const selWe = sel ? ownerOf(sel.setId) : undefined;
  const selectedSet = sel ? selWe?.sets.find((s) => s.id === sel.setId) : undefined;

  const patchLocal = (setId: string, patch: Partial<WorkoutSet>) =>
    setW((cur) => cur && ({
      ...cur,
      exercises: cur.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) })),
    }));

  const writeSet = (setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rir' | 'completedAt'>>) => {
    patchLocal(setId, patch);
    updateSet(db, setId, patch);
  };

  const select = (s: WorkoutSet, field: Field) => {
    tick();
    const v = field === 'weight' ? (s.weightKg != null ? round(toDisplay(s.weightKg, unit)) : '') : (s.reps ?? '');
    setSel({ setId: s.id, field });
    setDraft({ text: String(v), fresh: true });
  };

  const onKey = (k: string) => {
    if (!sel) return;
    tick();
    let text = draft.fresh ? '' : draft.text;
    if (k === '⌫') text = draft.fresh ? '' : text.slice(0, -1);
    else if (k === '.') { if (!text.includes('.')) text = (text || '0') + '.'; }
    else text = (text + k).replace(/^0+(?=\d)/, '');
    setDraft({ text, fresh: false });
    const num = text === '' ? null : Number(text);
    if (sel.field === 'weight') writeSet(sel.setId, { weightKg: num == null ? null : fromDisplay(num, unit) });
    else writeSet(sel.setId, { reps: num == null ? null : Math.round(num) });
  };

  const onStep = (deltaKg: number) => {
    if (!sel || !selectedSet) return;
    tick();
    const next = Math.max(0, Math.round(((selectedSet.weightKg ?? 0) + deltaKg) * 100) / 100);
    writeSet(sel.setId, { weightKg: next });
    setDraft({ text: round(toDisplay(next, unit)), fresh: true });
  };

  /** ± key on the pad: one increment for weight, one rep for reps. */
  const onAdjust = (dir: -1 | 1) => {
    if (!sel || !selectedSet || !selWe) return;
    if (sel.field === 'weight') {
      // Dumbbells, kettlebells and medicine balls step through the gym's own weights.
      const eq = selWe.exercise.equipment;
      const list = (WEIGHT_LIST_EQ as readonly string[]).includes(eq) ? gyms.forName(w?.gym ?? null).weightLists[eq as WeightListEq] ?? [] : [];
      if (list.length) {
        const next = stepInList(list, selectedSet.weightKg, dir);
        if (next != null) { tick(); writeSet(sel.setId, { weightKg: next }); setDraft({ text: round(toDisplay(next, unit)), fresh: true }); }
        return;
      }
      onStep(dir * (selWe.exercise.incrementKg || 2.5));
      return;
    }
    tick();
    const next = Math.max(0, (selectedSet.reps ?? 0) + dir);
    writeSet(sel.setId, { reps: next });
    setDraft({ text: String(next), fresh: true });
  };

  const restFor = (e: WorkoutExercise) => defaultRestFor(e.exercise, prefs, profile.restSeconds);
  const startRest = (seconds: number) => {
    buzzed.current = false;
    warned.current = false;
    const endsAt = nowTs() + seconds * 1000;
    setRest({ endsAt, total: seconds });
    showRest(endsAt, w?.exercises.find((e) => e.sets.some((s) => !s.completedAt && !s.isWarmup))?.exercise.name ?? 'next set', { sound: prefs.sound, vibrate: prefs.vibrate });
  };
  const changeRest = (r: { endsAt: number; total: number } | null) => {
    setRest(r);
    if (r && r.endsAt > nowTs()) showRest(r.endsAt, 'next set', { sound: prefs.sound, vibrate: prefs.vibrate });
    else clearRest();
  };

  /** Checks off a set. In a superset, rest only starts after the last exercise of the round. */
  const complete = (s: WorkoutSet, owner: WorkoutExercise) => {
    writeSet(s.id, { completedAt: nowTs() });
    setSel(null);
    const group = pages[pageOf(owner)] ?? [owner];
    const isLast = group.indexOf(owner) === group.length - 1;
    if (prefs.autoRest && isLast) startRest(restFor(owner));
  };

  const toggleComplete = (s: WorkoutSet, owner: WorkoutExercise) => {
    tick();
    if (s.completedAt) writeSet(s.id, { completedAt: null });
    else complete(s, owner);
  };

  const onDone = () => {
    if (!sel || !selectedSet) return;
    if (sel.field === 'weight') select(selectedSet, 'reps');
    else setSel(null);
  };

  /** Picking RIR finishes the set when weight (if needed) and reps are filled in. */
  const onRir = (rir: number | null) => {
    if (!selectedSet || !selWe) return;
    tick();
    writeSet(selectedSet.id, { rir });
    const needsWeight = loadMode(selWe.exercise) !== 'none';
    if (rir != null && !selectedSet.completedAt && selectedSet.reps != null && (!needsWeight || selectedSet.weightKg != null)) {
      complete({ ...selectedSet, rir }, selWe);
    }
  };

  const removeSet = async (s: WorkoutSet) => {
    setSel(null);
    patchLocal(s.id, {});
    setW((cur) => cur && ({ ...cur, exercises: cur.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => x.id !== s.id) })) }));
    await deleteSet(db, s.id);
  };

  const finish = () => {
    const done = w.exercises.some((e) => e.sets.some((s) => s.completedAt));
    const discard = { text: 'Discard', style: 'destructive' as const, onPress: async () => { clearRest(); setLiveRest(null); await discardWorkout(db, w.id); minimize.skipNext(); router.back(); } };
    const save = async (updateRoutine: boolean) => {
      if (updateRoutine) await updateRoutineFromWorkout(db, w.id);
      clearRest(); setLiveRest(null);
      await finishWorkout(db, w.id);
      router.replace({ pathname: '/history/[id]', params: { id: w.id } });
    };
    if (!done) {
      showAlert('No sets checked off', 'Discard this workout?', [{ text: 'Keep going', style: 'cancel' }, discard]);
      return;
    }
    showAlert('End workout?', w.routineId
      ? 'Save it to your history. "Save & update routine" also makes the routine match today: exercise order, supersets, and sets and reps for what you trained. Exercises you skipped keep their plan. Unchecked sets are dropped from the log.'
      : 'Save it to your history. Unchecked sets are dropped.', [
      { text: 'Cancel', style: 'cancel' },
      discard,
      { text: 'Save', onPress: () => save(false) },
      ...(w.routineId ? [{ text: 'Save & update routine', onPress: () => save(true) }] : []),
    ]);
  };

  // Plates for the typed weight, shown above the number pad (the loader card is hidden behind it).
  const plateHint = (() => {
    if (!selWe || sel?.field !== 'weight' || selectedSet?.weightKg == null) return null;
    const eq = selWe.exercise.equipment;
    if ((WEIGHT_LIST_EQ as readonly string[]).includes(eq)) {
      const list = gyms.forName(w.gym).weightLists[eq as WeightListEq] ?? [];
      if (!list.length || list.some((x) => Math.abs(x - selectedSet.weightKg!) < 1e-6)) return null;
      return `Not at ${w.gym ?? 'this gym'} · nearest ${round(toDisplay(snapToList(list, selectedSet.weightKg), unit))} ${unit === 'lbs' ? 'lb' : 'kg'} (use − / +)`;
    }
    const sm = stackMachine(selWe.exercise, gyms.forName(w.gym).machines);
    if (sm && !usesPlates(selWe.exercise)) return stackHint(selectedSet.weightKg, sm);
    if (!usesPlates(selWe.exercise)) return null;
    const ex = selWe.exercise;
    const uni = ex.laterality === 'unilateral';
    const isBar = ex.equipment === 'barbell' || ex.equipment === 'smith';
    const g = gyms.forName(w.gym);
    const base = isBar && !uni ? barBaseKg(ex, g) : 0;
    const sides = uni ? 1 : 2;
    const fit = platesFromStock(Math.max(0, (selectedSet.weightKg - base) / sides), g.plateInventory.map((p) => ({ kg: p.kg, max: p.pairs * (uni ? 2 : 1) })));
    const list = fit.plates.length ? fit.plates.join(' + ') : 'no plates';
    return `${uni ? 'This side' : 'Per side'}: ${list}${isBar && !uni ? ` · bar ${base} kg` : ''}${fit.exact ? '' : ' · not exact with your plates'}`;
  })();
  // Only the mini plates you have for this stack ("weight added per +" was removed).
  const steps = selWe && sel?.field === 'weight'
    ? selWe.exercise.addonPlatesKg.map((p) => ({ label: `+${round(toDisplay(p, unit))}`, deltaKg: p }))
    : [];


  // Estimate for the whole workout (all working sets), shown next to the elapsed time.
  const estimate = estimateFromItems(w.exercises.map((e) => ({
    sets: e.sets.filter((x) => !x.isWarmup).length, rest: restFor(e),
  })).filter((x) => x.sets > 0));
  const title = [w.name, w.gym, `${formatDuration(nowMs - w.startedAt)} / ~${estimate} min`].filter(Boolean).join(' · ');
  const isLastPage = pageIdx >= pages.length - 1;

  return (
    <Animated.View style={[styles.screen, minimize.style]}>
      {prefs.keepAwake && <KeepAwake />}
      <Stack.Screen options={SCREEN_OPTIONS} />
      {/* Own header (instead of the stack's) so it shrinks into the workout bar with the rest. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: 12 }}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Minimize workout" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={24} color={colors.text} />
        </Pressable>
        <Text numberOfLines={1} style={{ textTransform: 'uppercase', flex: 1, color: colors.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
        <Pressable onPress={finish} hitSlop={10} style={colors.mf ? { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 } : undefined}>
          <Text style={{ textTransform: 'uppercase', color: colors.mf ? colors.onAccent : colors.success, fontWeight: colors.mf ? '600' : '800', fontSize: colors.mf ? 14 : 16 }}>Finish</Text>
        </Pressable>
      </View>

      {rest && (
        <Pressable onPress={() => changeRest(null)} style={{ backgroundColor: colors.surfaceAlt }}>
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(restLeft / 1000 / rest.total) * 100}%`, backgroundColor: restLeft ? colors.accentDim : colors.success + '55' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 10, gap: 12 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18, flex: 1 }}>
              {restLeft ? `Rest ${formatDuration(restLeft)}` : 'Rest done — go!'}
            </Text>
            <Pressable onPress={() => changeRest({ ...rest, endsAt: rest.endsAt - 15000 })} hitSlop={8}><Text style={styles.dim}>−15s</Text></Pressable>
            <Pressable onPress={() => changeRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })} hitSlop={8}><Text style={styles.dim}>+15s</Text></Pressable>
            <Text style={{ color: colors.accent }}>Skip</Text>
          </View>
        </Pressable>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {w.exercises.map((e) => {
          const all = e.sets.filter((s) => !s.isWarmup);
          const done = all.length > 0 && all.every((s) => s.completedAt);
          const on = members.includes(e);
          return (
            <Pressable key={e.id} onPress={() => goTo(pageOf(e))}
              style={{ width: 92, height: 64, borderRadius: colors.retro ? 0 : 12, padding: 8, justifyContent: 'space-between',
                backgroundColor: on ? colors.accentDim : colors.surface,
                borderWidth: 1, borderColor: on ? colors.accent : done ? colors.success : colors.border }}>
              <Text numberOfLines={2} style={{ textTransform: 'uppercase', color: colors.text, fontSize: 12, fontWeight: '600' }}>{e.exercise.name}</Text>
              {e.supersetId && (
                <View style={{ position: 'absolute', top: -6, right: -4, paddingHorizontal: 5, borderRadius: colors.retro ? 0 : 6, backgroundColor: colors.accent }}>
                  <Text style={{ color: colors.onAccent, fontSize: 10, fontWeight: '900' }}>{letterOf(e.supersetId)}{(pages[pageOf(e)] ?? []).indexOf(e) + 1}</Text>
                </View>
              )}
              <Text style={{ color: done ? colors.success : colors.textDim, fontSize: 11 }}>{all.filter((s) => s.completedAt).length}/{all.length}</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => setPicker({ kind: 'add' })}
          style={{ width: 64, height: 64, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' }}>
          <Text style={{ color: colors.textDim, fontSize: 26 }}>+</Text>
        </Pressable>
      </ScrollView>

      {members.length === 0 ? (
        <View style={styles.content}><Text style={styles.dim}>No exercises yet. Tap + to add one.</Text></View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
          {members.map((we) => {
            const i = w.exercises.indexOf(we);
            const prevEx = w.exercises[i - 1];
            const nextEx = w.exercises[i + 1];
            return (
              <ExerciseBlock
                key={we.id}
                we={we}
                unit={unit}
                meta={(() => {
                  return detailLines(we.exercise, brands, gyms.forName(w.gym).machines).map((l) => `${l.label}: ${l.value}`);
                })()}
                sel={sel}
                onSelect={select}
                onToggle={(s) => toggleComplete(s, we)}
                onDelete={removeSet}
                prevMode={prefs.prevColumn}
                onPrevMode={() => setPrefs({ prevColumn: prefs.prevColumn === 'auto' ? 'previous' : 'auto' })}
                onFill={(setId, kg, reps) => writeSet(setId, { ...(kg !== undefined ? { weightKg: kg } : {}), reps })}
                onWarmups={async (n) => {
                  if (!(await setWarmupCount(db, we, n, we.exercise.incrementKg))) showAlert('Enter a working weight first');
                  reload();
                }}
                actions={[
                  { label: 'Superset', onPress: () => {
                    const canPrev = prevEx && !(we.supersetId && prevEx.supersetId === we.supersetId);
                    const canNext = nextEx && !(we.supersetId && nextEx.supersetId === we.supersetId);
                    showAlert('Superset', canPrev || canNext || we.supersetId ? `Do ${we.exercise.name} back to back with another exercise.` : 'Add another exercise first.', [
                      ...(canPrev ? [{ text: `With previous · ${prevEx!.exercise.name}`, onPress: async () => { await linkSuperset(db, prevEx!, we); setPage(pageOf(prevEx!)); reload(); } }] : []),
                      ...(canNext ? [{ text: `With next · ${nextEx!.exercise.name}`, onPress: async () => { await linkSuperset(db, we, nextEx!); reload(); } }] : []),
                      ...(we.supersetId ? [{ text: 'Unlink superset', style: 'destructive' as const, onPress: async () => { await unlinkSuperset(db, we); reload(); } }] : []),
                      { text: 'Cancel', style: 'cancel' as const },
                    ]);
                  } },
                  { label: 'Notes', onPress: () => { setNoteText(we.note ?? ''); setKeepText(we.exercise.notes ?? ''); setNoteFor(we); } },
                  { label: '⋯', onPress: () => showAlert(we.exercise.name, undefined, [
                    ...(!prefs.autoRest ? [{ text: 'Start rest timer', onPress: () => startRest(restFor(we)) }] : []),
                    { text: 'Edit', onPress: () => router.push({ pathname: '/exercise/[id]', params: { id: we.exercise.id } }) },
                    { text: 'Swap', onPress: () => setPicker({ kind: 'swap', we }) },
                    { text: 'Duplicate exercise', onPress: async () => { await duplicateWorkoutExercise(db, w.id, we); reload(); } },
                    ...(w.exercises.length > 1 ? [{ text: 'Reorder', onPress: () => setReorder(w.exercises.map((e) => e.id)) }] : []),
                    { text: 'Remove from workout', style: 'destructive' as const, onPress: () => showAlert(`Remove ${we.exercise.name}?`, undefined, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: async () => { setSel(null); await removeWorkoutExercise(db, we.id); reload(); } },
                    ]) },
                    { text: 'Cancel', style: 'cancel' as const },
                  ]) },
                ]}
                onAddSet={async () => { await addSet(db, we.id); reload(); }}
                onSetWeight={(setId, kg) => writeSet(setId, { weightKg: kg })}
                gymName={w.gym}
                onSetUp={'atGym' in we.exercise && we.exercise.atGym === false ? () => {
                  const g = gyms.forName(w.gym);
                  router.push({ pathname: '/exercise/[id]', params: { id: we.exercise.id, gym: g.id } });
                } : undefined}
              />
            );
          })}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable disabled={pageIdx === 0} onPress={() => goTo(pageIdx - 1)}
              style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: colors.surfaceAlt, opacity: pageIdx === 0 ? 0.35 : 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>‹ Previous exercise</Text>
            </Pressable>
            <Pressable onPress={() => (isLastPage ? finish() : goTo(pageIdx + 1))}
              style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: isLastPage ? colors.success : colors.accent }}>
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{isLastPage ? 'Finish workout' : 'Next exercise ›'}</Text>
            </Pressable>
          </View>
          <Text style={[styles.dim, { textAlign: 'center', fontSize: 12 }]}>Swipe a set left to delete it</Text>
        </ScrollView>
      )}

      {sel && selectedSet && (
        <NumPad field={sel.field} rir={selectedSet.rir} onKey={onKey} onRir={onRir} onDone={onDone} steps={steps} onStep={onStep} hint={plateHint} onAdjust={onAdjust} onClose={() => setSel(null)} />
      )}

      <Modal visible={reorder != null} transparent animationType="slide" onRequestClose={() => setReorder(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => setReorder(null)} />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 20, borderTopRightRadius: colors.retro ? 0 : 20, padding: 16, gap: 8, maxHeight: '75%' }}>
          <Text style={[styles.section, { marginTop: 0 }]}>Reorder exercises</Text>
          <Text style={styles.dim}>Supersets move together.</Text>
          <ScrollView contentContainerStyle={{ gap: 6 }}>
            {reorder && (() => {
              const byId = new Map(w.exercises.map((e) => [e.id, e]));
              // Blocks: a superset is one block.
              const blocks: string[][] = [];
              for (const rid of reorder) {
                const e = byId.get(rid)!;
                const last = blocks[blocks.length - 1];
                const prev = last && byId.get(last[last.length - 1]);
                if (last && e.supersetId && prev?.supersetId === e.supersetId) last.push(rid); else blocks.push([rid]);
              }
              const move = (i: number, d: -1 | 1) => {
                const j = i + d; if (j < 0 || j >= blocks.length) return;
                const nb = [...blocks]; [nb[i], nb[j]] = [nb[j], nb[i]]; setReorder(nb.flat());
              };
              return blocks.map((bl, i) => (
                <View key={bl.join()} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: colors.retro ? 0 : 12, backgroundColor: colors.surfaceAlt }}>
                  <View style={{ flex: 1 }}>
                    {bl.map((rid) => <Text key={rid} style={[styles.text, { fontWeight: '700' }]} numberOfLines={1}>{byId.get(rid)!.exercise.name}</Text>)}
                    {bl.length > 1 && <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>SUPERSET</Text>}
                  </View>
                  <Pressable onPress={() => move(i, -1)} disabled={i === 0} hitSlop={6} style={{ padding: 8, opacity: i === 0 ? 0.3 : 1 }}><Text style={styles.text}>▲</Text></Pressable>
                  <Pressable onPress={() => move(i, 1)} disabled={i === blocks.length - 1} hitSlop={6} style={{ padding: 8, opacity: i === blocks.length - 1 ? 0.3 : 1 }}><Text style={styles.text}>▼</Text></Pressable>
                </View>
              ));
            })()}
          </ScrollView>
          <Button label="Save order" onPress={async () => {
            const order = reorder!;
            const current = pages[pageIdx]?.[0]?.id;
            await reorderWorkoutExercises(db, order);
            setReorder(null);
            const next = await load();
            setW(next);
            // Stay on the exercise you were doing.
            if (next && current) setPage(Math.max(0, toPages(next.exercises).findIndex((p) => p.some((e) => e.id === current))));
          }} />
        </View>
      </Modal>

      <ExercisePicker
        visible={picker !== null}
        title={picker?.kind === 'swap' ? `Swap ${picker.we?.exercise.name ?? ''}` : 'Add exercise'}
        preferMuscle={picker?.kind === 'swap' ? picker.we?.exercise.primaryMuscle : undefined}
        excludeId={picker?.kind === 'swap' ? picker.we?.exercise.id : undefined}
        onClose={() => setPicker(null)}
        onPick={async (ex) => {
          if (picker?.kind === 'swap' && picker.we) await swapExercise(db, picker.we, ex.id);
          else {
            await addExerciseToWorkout(db, w.id, ex.id, 3, null, prefs.prefill);
            setPage(pages.length);
          }
          setPicker(null);
          setSel(null);
          reload();
        }}
      />

      <Modal visible={!!noteFor} transparent animationType="fade" onRequestClose={() => setNoteFor(null)}>
        <View style={{ flex: 1, backgroundColor: '#000a', justifyContent: 'center', padding: 24, paddingBottom: 24 + keyboard }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 16, padding: 16, gap: 12 }}>
            <Text style={styles.section}>Notes</Text>
            <Text style={styles.dim}>Exercise notes · shown every time</Text>
            <TextInput value={keepText} onChangeText={setKeepText} multiline placeholder="Seat height 4, grip just outside shoulders…"
              placeholderTextColor={colors.textDim} style={[inputStyle, { minHeight: 70, textAlignVertical: 'top' }]} />
            <Text style={styles.dim}>Today only</Text>
            <TextInput value={noteText} onChangeText={setNoteText} multiline placeholder="Felt strong, left shoulder a bit tight…"
              placeholderTextColor={colors.textDim} style={[inputStyle, { minHeight: 70, textAlignVertical: 'top' }]} />
            <Button label="Save notes" onPress={async () => {
              if (noteFor) {
                await setExerciseNote(db, noteFor.id, noteText);
                await setExerciseNotes(db, noteFor.exercise.id, keepText);
              }
              setNoteFor(null);
              reload();
            }} />
            <Button label="Cancel" variant="ghost" onPress={() => setNoteFor(null)} />
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
}

/** "−20 kg", "+10 kg", "80 kg" or "" (reps only) for a set's weight. */
function weightText(kg: number | null, mode: LoadMode, unit: 'kg' | 'lbs', withUnit = false): string {
  if (mode === 'none' || kg == null) return '';
  const v = formatWeight(kg, unit, withUnit);
  return mode === 'assisted' ? `−${v}` : mode === 'added' ? `+${v}` : v;
}

function ExerciseBlock({ we, unit, meta, sel, onSelect, onToggle, onDelete, actions, onAddSet, onSetWeight, gymName, onSetUp, prevMode, onPrevMode, onFill, onWarmups }: {
  we: WorkoutExercise; unit: 'kg' | 'lbs'; meta: string[];
  /** What the second column shows: last session's set, or the suggested next step. */
  prevMode: 'previous' | 'auto';
  onPrevMode: () => void;
  /** Copy the Previous/Auto value into a set. */
  onFill: (setId: string, kg: number | null | undefined, reps: number) => void;
  onWarmups: (n: number) => void;
  sel: { setId: string; field: Field } | null;
  onSelect: (s: WorkoutSet, f: Field) => void;
  onToggle: (s: WorkoutSet) => void;
  onDelete: (s: WorkoutSet) => void;
  actions: { label: string; onPress: () => void }[];
  onAddSet: () => void;
  onSetWeight: (setId: string, kg: number) => void;
  gymName: string | null;
  /** Set when the exercise isn't set up at this workout's gym yet. */
  onSetUp?: () => void;
}) {
  const mode = loadMode(we.exercise);
  const working = we.sets.filter((s) => !s.isWarmup);
  const doneCount = working.filter((s) => s.completedAt).length;
  const weightHead = mode === 'assisted' ? `−${unit}` : mode === 'added' ? `+${unit}` : unit;
  return (
    <View>
      <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 22, fontWeight: colors.mf ? '700' : '800' }}>{we.exercise.name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginBottom: 4 }}>
        {[we.exercise.primaryMuscle, ...we.exercise.secondaryMuscles].map((m, i) => (
          <View key={m} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: colors.retro ? 0 : 999, backgroundColor: i === 0 ? colors.surfaceAlt : 'transparent', borderWidth: 1, borderColor: i === 0 ? colors.surfaceAlt : colors.border }}>
            <Text style={{ color: i === 0 ? colors.text : colors.textDim, fontSize: 12, fontWeight: '500' }}>{MUSCLE_LABEL[m]}</Text>
          </View>
        ))}
      </View>
      {meta.map((m, i) => <Text key={i} style={styles.dim}>{m}</Text>)}
      {onSetUp && (
        <Pressable onPress={onSetUp} hitSlop={6} style={{ marginTop: 4 }}>
          <Text style={{ color: colors.textDim, fontSize: 12 }}>⚠ Not set up at {gymName ?? 'this gym'} · <Text style={{ color: colors.text, fontSize: 12, textDecorationLine: 'underline' }}>Set up ›</Text></Text>
        </Pressable>
      )}
      <Text style={[styles.dim, { marginTop: 2 }]}>Set {Math.min(doneCount + 1, working.length)} of {working.length}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        <WarmupCounter count={we.sets.filter((s) => s.isWarmup).length} onChange={onWarmups} />
        {actions.map((a) => <Action key={a.label} label={a.label} onPress={a.onPress} />)}
      </ScrollView>

      {we.exercise.notes && (
        <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 12, padding: 10, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: colors.accent }}>
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>EXERCISE NOTES</Text>
          <Text style={{ color: colors.text, marginTop: 2 }}>{we.exercise.notes}</Text>
        </View>
      )}
      {we.note && <Text style={{ color: colors.textDim, fontStyle: 'italic', marginBottom: 8 }}>Today: {we.note}</Text>}

      <View style={rowStyle}>
        <Text style={[head, { width: 36 }]}>Set</Text>
        <Pressable onPress={onPrevMode} hitSlop={6} style={{ flex: 1.3 }}>
          <Text style={head}>{prevMode === 'auto' ? 'Auto ⇄' : 'Previous ⇄'}</Text>
        </Pressable>
        {mode !== 'none' && <Text style={[head, { flex: 1 }]}>{weightHead}{we.exercise.laterality === 'unilateral' ? '/side' : ''}</Text>}
        <Text style={[head, { flex: 1 }]}>Reps</Text>
        <Text style={[head, { width: 44 }]}>✓</Text>
      </View>

      {we.sets.map((s) => {
        const workingIdx = working.indexOf(s);
        const prev = s.isWarmup ? undefined : we.previous[workingIdx];
        const isSel = (f: Field) => sel?.setId === s.id && sel.field === f;
        const target = s.isWarmup ? null : { min: s.targetMin, max: s.targetMax, rir: s.targetRir };
        const targetText = formatTarget(target);
        const auto = prevMode === 'auto' && !s.isWarmup ? autoSuggest(prev, target, we.exercise.incrementKg) : null;
        const shown = auto ?? prev;
        const prevW = shown ? weightText(shown.weightKg, mode, unit) : '';
        return (
          <SwipeRow key={s.id} onDelete={() => onDelete(s)}>
            <View style={[rowStyle, { backgroundColor: s.completedAt ? mixHex(colors.success, colors.bg, 0.86) : colors.bg, borderRadius: colors.retro ? 0 : 10 }]}>
              <View style={{ width: 36, alignItems: 'center' }}>
                <View style={{ width: 28, height: 28, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: s.isWarmup ? '#F5B400' : colors.text, fontWeight: '700' }}>{s.isWarmup ? 'W' : workingIdx + 1}</Text>
                </View>
              </View>
              <Pressable style={{ flex: 1.3, alignItems: 'center' }} disabled={!shown || shown.reps == null || !!s.completedAt}
                onPress={() => shown && shown.reps != null && onFill(s.id, mode === 'none' ? undefined : shown.weightKg, shown.reps)}>
                <Text style={{ color: auto ? colors.text : colors.textDim, fontSize: 13, textAlign: 'center' }}>
                  {shown ? `${prevW ? `${prevW} × ` : ''}${shown.reps}${prevW ? '' : ' reps'}` : '–'}
                </Text>
                {targetText ? <Text style={{ color: colors.textDim, fontSize: 10, textAlign: 'center' }} numberOfLines={1}>{targetText}</Text> : null}
              </Pressable>
              {mode !== 'none' && (
                <View style={{ flex: 1 }}>
                  <Cell value={s.weightKg != null ? weightText(s.weightKg, mode, unit) : ''} active={isSel('weight')} onPress={() => onSelect(s, 'weight')}
                    sub={s.weightKg != null && we.exercise.inputUnit && we.exercise.inputUnit !== unit ? `${round(toDisplay(s.weightKg, we.exercise.inputUnit))} ${we.exercise.inputUnit === 'lbs' ? 'lb' : 'kg'}` : undefined} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Cell value={s.reps != null ? String(s.reps) : ''} active={isSel('reps')} onPress={() => onSelect(s, 'reps')} />
                {s.rir != null && (
                  <View style={{ position: 'absolute', right: 0, bottom: -4, width: 18, height: 18, borderRadius: colors.retro ? 0 : 9, backgroundColor: rirColor(s.rir), alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: colors.onAccent }}>{s.rir === 5 ? '5+' : s.rir}</Text>
                  </View>
                )}
              </View>
              <Pressable onPress={() => onToggle(s)} hitSlop={6} style={{ width: 44, alignItems: 'center' }}>
                <View style={{ width: 30, height: 30, borderRadius: colors.retro ? 0 : 8, borderWidth: 2, borderColor: s.completedAt ? colors.success : colors.border, backgroundColor: s.completedAt ? colors.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {s.completedAt ? <Text style={{ color: colors.onAccent, fontWeight: '900' }}>✓</Text> : null}
                </View>
              </Pressable>
            </View>
          </SwipeRow>
        );
      })}

      <Pressable onPress={onAddSet} style={{ paddingVertical: 12, alignItems: 'center' }}>
        <Text style={{ color: colors.accent, fontWeight: '700' }}>+ Add set</Text>
      </Pressable>
      {usesPlates(we.exercise) && (() => {
        // The selected set of this exercise, else the first unfinished working set.
        const target = we.sets.find((s) => s.id === sel?.setId) ?? we.sets.find((s) => !s.isWarmup && !s.completedAt) ?? we.sets[we.sets.length - 1];
        if (!target) return null;
        const n = target.isWarmup ? 'Warm-up' : `Set ${working.indexOf(target) + 1}`;
        return <PlateLoader exercise={we.exercise} weightKg={target.weightKg} setLabel={n} gymName={gymName} onChange={(kg) => onSetWeight(target.id, kg)} />;
      })()}
      {!usesPlates(we.exercise) && (() => {
        const target = we.sets.find((s) => s.id === sel?.setId) ?? we.sets.find((s) => !s.isWarmup && !s.completedAt) ?? we.sets[we.sets.length - 1];
        if (!target) return null;
        const n = target.isWarmup ? 'Warm-up' : `Set ${working.indexOf(target) + 1}`;
        return <StackLoader exercise={we.exercise} weightKg={target.weightKg} setLabel={n} gymName={gymName} onChange={(kg) => onSetWeight(target.id, kg)} />;
      })()}
    </View>
  );
}

/** Keeps the screen on while mounted. */
function KeepAwake() {
  useEffect(() => {
    const tag = 'workout';
    // Errors are ignored: some browsers refuse a wake lock, and leaving quickly can cancel it.
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => { deactivateKeepAwake(tag).catch(() => {}); };
  }, []);
  return null;
}

/** "Warm-up" pill: tap to choose how many warm-up sets (they ramp up to the first working weight). */
function WarmupCounter({ count, onChange }: { count: number; onChange: (n: number) => void }) {
  return (
    <Action label={`Warm-up${count ? ` · ${count}` : ''}`} onPress={() => showAlert('Warm-up sets', 'They ramp up to your first working weight.', [
      ...[0, 1, 2, 3, 4].map((n) => ({ text: n === 0 ? 'No warm-up' : `${n} warm-up ${n === 1 ? 'set' : 'sets'}${n === count ? '  ✓' : ''}`, onPress: () => { if (n !== count) onChange(n); } })),
      { text: 'Cancel', style: 'cancel' as const },
    ])} />
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

function Cell({ value, active, onPress, sub }: { value: string; active: boolean; onPress: () => void; sub?: string }) {
  return (
    <Pressable onPress={onPress} style={{ marginHorizontal: 4, height: 40, borderRadius: colors.retro ? 0 : 10, alignItems: 'center', justifyContent: 'center',
      backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: active ? colors.text : 'transparent' }}>
      <Text style={{ color: value ? colors.text : colors.textDim, fontSize: sub ? 15 : 17, fontWeight: '600' }}>{value || '–'}</Text>
      {sub && <Text style={{ color: colors.textDim, fontSize: 10, marginTop: -2 }}>{sub}</Text>}
    </Pressable>
  );
}

const round = (n: number) => String(Math.round(n * 100) / 100);
const rowStyle = { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 } as const;
const head = { color: colors.textDim, fontSize: 12, textAlign: 'center', fontWeight: '600' } as const;
