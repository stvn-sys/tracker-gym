import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, BackHandler, Modal, Pressable, ScrollView, View } from 'react-native';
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
import { oneSided, PlateLoader, usesPlates } from '../../components/PlateLoader';
import { StackLoader, stackHint, stackMachine } from '../../components/StackLoader';
import { platesFromStock } from '../../domain/plates';
import { NumPad } from '../../components/NumPad';
import { usePrefs } from '../../components/Prefs';
import { useProfile } from '../../components/ProfileContext';
import { SwipeRow } from '../../components/SwipeRow';
import { useKeyboardHeight } from '../../components/useKeyboardHeight';
import { Button, inputStyle, styles } from '../../components/ui';
import { detailLines, loadMode, snapToList, stepInList, WEIGHT_LIST_EQ, type LoadMode, type WeightListEq } from '../../data/equipment';
import { formatWeight, fromDisplay, toDisplay } from '../../domain/units';
import { autoSuggest, formatDuration, formatTarget } from '../../domain/workout';
import { useMuscleGroups } from '../../components/useMuscleGroups';
import { latestBodyweightKg } from '../../repo/bodyweight';
import { mixHex } from '../../domain/volume';
import { listBrands, type Brand } from '../../repo/brands';
import { setExerciseNotes } from '../../repo/exercises';
import {
  addExerciseToWorkout, addSet, reorderWorkoutExercises, setWarmupCount, deleteSet, discardWorkout, finishWorkout, getWorkout,
  duplicateWorkoutExercise, linkSuperset, removeWorkoutExercise, setExerciseNote, swapExercise, unlinkSuperset, updateRoutineFromWorkout, updateSet,
  type WorkoutDetail, type WorkoutExercise, type WorkoutSet,
} from '../../repo/workouts';
import { colors, TILE } from '../../theme/colors';
import { shiftExercise, toBlocks } from '../../domain/order';

/** Input cell of a set: weight/reps, or the right side's weightR/repsR (unilateral). */
type Field = 'weight' | 'reps' | 'weightR' | 'repsR';
const isWeightField = (f: Field) => f === 'weight' || f === 'weightR';
const COL = { weight: 'weightKg', reps: 'reps', weightR: 'weightKgR', repsR: 'repsR' } as const;
const isUni = (e: WorkoutExercise) => e.exercise.laterality === 'unilateral';

/** Last exercise you were on, per workout (so "Resume" opens there). */
const lastExercise = new Map<string, string>();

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
  const { prefs } = usePrefs();
  const [bodyKg, setBodyKg] = useState<number | null>(null);
  useEffect(() => { latestBodyweightKg(db).then(setBodyKg).catch(() => {}); }, [db]);
  const groups = useMuscleGroups();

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

  // Android back closes the number pad first.
  useEffect(() => {
    if (!sel) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setSel(null); return true; });
    return () => sub.remove();
  }, [sel]);

  // Tapping a superset member in the strip scrolls to it.
  const [focus, setFocus] = useState<string | null>(null);
  const mainScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const memberY = useRef(new Map<string, number>());
  const scrollToFocus = useCallback((id: string | null) => {
    if (!id) return;
    const y = memberY.current.get(id);
    if (y != null) mainScroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  }, []);
  useEffect(() => { scrollToFocus(focus); }, [focus, page, scrollToFocus]);

  // Resume where you were: the last exercise you had open, else the first one with unfinished sets.
  const placed = useRef(false);
  useEffect(() => {
    if (!w || placed.current) return;
    placed.current = true;
    const pg = toPages(w.exercises);
    const last = lastExercise.get(w.id);
    let i = last ? pg.findIndex((p) => p.some((e) => e.id === last)) : -1;
    if (i < 0) i = pg.findIndex((p) => p.some((e) => e.sets.some((x) => !x.isWarmup && !x.completedAt)));
    if (i > 0) setPage(i);
    if (last && i >= 0 && pg[i].length > 1) setFocus(last);
  }, [w]);

  // Long-press drag in the strip.
  const [drag, setDrag] = useState<{ id: string; dx: number } | null>(null);

  if (!w) return <View style={styles.screen}><Stack.Screen options={SCREEN_OPTIONS} /></View>;

  const pages = toPages(w.exercises);
  const pageIdx = Math.min(page, Math.max(0, pages.length - 1));
  const members = pages[pageIdx] ?? [];
  const pageOf = (e: WorkoutExercise) => pages.findIndex((p) => p.includes(e));
  const goTo = (i: number, focusId: string | null = null) => {
    setSel(null);
    const p = Math.max(0, Math.min(i, pages.length - 1));
    setPage(p);
    const target = focusId ?? pages[p]?.[0]?.id ?? null;
    if (target) lastExercise.set(w.id, target);
    setFocus(focusId);
    if (focusId) scrollToFocus(focusId); else mainScroll.current?.scrollTo({ y: 0, animated: false });
  };
  const moveInStrip = async (id: string, shift: number) => {
    const order = shiftExercise(w.exercises.map((e) => e.id), id, shift, (x) => w.exercises.find((e) => e.id === x)?.supersetId ?? null);
    if (order.join() === w.exercises.map((e) => e.id).join()) return;
    const current = pages[pageIdx]?.[0]?.id;
    await reorderWorkoutExercises(db, order);
    const next = await load();
    setW(next);
    if (next && current) setPage(Math.max(0, toPages(next.exercises).findIndex((p) => p.some((e) => e.id === current))));
  };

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

  const writeSet = (setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'weightKgR' | 'repsR' | 'completedAt'>>) => {
    patchLocal(setId, patch);
    updateSet(db, setId, patch);
  };

  /** Writes one input cell. The left weight of a unilateral set also fills the right one while that still matches. */
  const writeField = (setId: string, field: Field, value: number | null) => {
    const owner = ownerOf(setId);
    const cur = owner?.sets.find((x) => x.id === setId);
    const patch: Partial<WorkoutSet> = { [COL[field]]: value };
    if (field === 'weight' && owner && isUni(owner) && cur && (cur.weightKgR == null || cur.weightKgR === cur.weightKg)) patch.weightKgR = value;
    writeSet(setId, patch);
  };
  const fieldValue = (s: WorkoutSet, f: Field) => s[COL[f]];

  const select = (s: WorkoutSet, field: Field) => {
    tick();
    const raw = fieldValue(s, field);
    const v = isWeightField(field) ? (raw != null ? round(toDisplay(raw, unit)) : '') : (raw ?? '');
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
    writeField(sel.setId, sel.field, num == null ? null : isWeightField(sel.field) ? fromDisplay(num, unit) : Math.round(num));
  };

  const onStep = (deltaKg: number) => {
    if (!sel || !selectedSet) return;
    tick();
    const next = Math.max(0, Math.round(((fieldValue(selectedSet, sel.field) ?? 0) + deltaKg) * 100) / 100);
    writeField(sel.setId, sel.field, next);
    setDraft({ text: round(toDisplay(next, unit)), fresh: true });
  };

  /** ± key on the pad: one increment for weight, one rep for reps. */
  const onAdjust = (dir: -1 | 1) => {
    if (!sel || !selectedSet || !selWe) return;
    if (isWeightField(sel.field)) {
      // Dumbbells, kettlebells and medicine balls step through the gym's own weights.
      const eq = selWe.exercise.equipment;
      const list = (WEIGHT_LIST_EQ as readonly string[]).includes(eq) ? gyms.forName(w?.gym ?? null).weightLists[eq as WeightListEq] ?? [] : [];
      if (list.length) {
        const next = stepInList(list, fieldValue(selectedSet, sel.field), dir);
        if (next != null) { tick(); writeField(sel.setId, sel.field, next); setDraft({ text: round(toDisplay(next, unit)), fresh: true }); }
        return;
      }
      onStep(dir * (selWe.exercise.incrementKg || 2.5));
      return;
    }
    tick();
    const next = Math.max(0, (fieldValue(selectedSet, sel.field) ?? 0) + dir);
    writeField(sel.setId, sel.field, next);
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

  /** → on the pad: next cell of the set (weight → reps → right weight → right reps), then close. */
  const onDone = () => {
    if (!sel || !selectedSet || !selWe) return;
    const withWeight = loadMode(selWe.exercise) !== 'none';
    const flow: Field[] = [...(withWeight ? ['weight' as const] : []), 'reps', ...(isUni(selWe) ? [...(withWeight ? ['weightR' as const] : []), 'repsR' as const] : [])];
    const next = flow[flow.indexOf(sel.field) + 1];
    if (next) select(selectedSet, next); else setSel(null);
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
    if (!selWe || !sel || !isWeightField(sel.field) || !selectedSet) return null;
    const kg = fieldValue(selectedSet, sel.field);
    if (kg == null) return null;
    const eq = selWe.exercise.equipment;
    if ((WEIGHT_LIST_EQ as readonly string[]).includes(eq)) {
      const list = gyms.forName(w.gym).weightLists[eq as WeightListEq] ?? [];
      if (!list.length || list.some((x) => Math.abs(x - kg) < 1e-6)) return null;
      return `Not at ${w.gym ?? 'this gym'} · nearest ${round(toDisplay(snapToList(list, kg), unit))} ${unit === 'lbs' ? 'lb' : 'kg'} (use − / +)`;
    }
    const sm = stackMachine(selWe.exercise, gyms.forName(w.gym).machines);
    if (sm && !usesPlates(selWe.exercise)) return stackHint(kg, sm);
    if (!usesPlates(selWe.exercise)) return null;
    const ex = selWe.exercise;
    const uni = ex.laterality === 'unilateral';
    const isBar = ex.equipment === 'barbell' || ex.equipment === 'smith';
    const g = gyms.forName(w.gym);
    const single = oneSided(ex, g.machines);
    const base = isBar && !uni ? barBaseKg(ex, g) : 0;
    const sides = single ? 1 : 2;
    const fit = platesFromStock(Math.max(0, (kg - base) / sides), g.plateInventory.map((p) => ({ kg: p.kg, max: p.pairs * (single ? 2 : 1) })));
    const list = fit.plates.length ? fit.plates.join(' + ') : 'no plates';
    return `${uni ? 'This side' : single ? 'On the horn' : 'Per side'}: ${list}${isBar && !uni ? ` · bar ${base} kg` : ''}${fit.exact ? '' : ' · not exact with your plates'}`;
  })();
  // Only the mini plates you have for this stack ("weight added per +" was removed).
  const steps = selWe && sel && isWeightField(sel.field)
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: insets.top + 8, paddingBottom: 10, paddingHorizontal: 12, backgroundColor: colors.mf ? colors.surface : undefined }}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Minimize workout" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={24} color={colors.text} />
        </Pressable>
        <Text numberOfLines={1} style={{ textTransform: 'uppercase', flex: 1, color: colors.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
        <Pressable onPress={finish} hitSlop={10} style={colors.mf ? { backgroundColor: colors.accent, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 7 } : undefined}>
          <Text style={{ color: colors.mf ? colors.onAccent : colors.success, fontWeight: colors.mf ? '600' : '800', fontSize: colors.mf ? 14 : 16 }}>Finish</Text>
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

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 12, gap: 8 }} scrollEnabled={!drag}>
        {w.exercises.map((e) => {
          const all = e.sets.filter((s) => !s.isWarmup);
          const done = all.length > 0 && all.every((s) => s.completedAt);
          const on = members.includes(e);
          const dragging = drag?.id === e.id;
          return (
            <StripCard key={e.id}
              onTap={() => { const p = pageOf(e); goTo(p, (pages[p]?.length ?? 0) > 1 ? e.id : null); }}
              onDragStart={() => { tick(); setSel(null); setDrag({ id: e.id, dx: 0 }); }}
              onDragMove={(dx) => setDrag({ id: e.id, dx })}
              onDragEnd={(dx) => { setDrag(null); moveInStrip(e.id, Math.round(dx / STRIP_STEP)); }}
              style={{ width: 92, height: 64, borderRadius: colors.retro ? 0 : 6, padding: 8, justifyContent: 'space-between',
                backgroundColor: on ? colors.accentDim : colors.surface,
                borderWidth: dragging ? 2 : 1, borderColor: dragging ? colors.text : on ? colors.accent : done ? colors.success : colors.border,
                ...(dragging ? { zIndex: 10, elevation: 6, opacity: 0.92, transform: [{ translateX: drag.dx }, { scale: 1.05 }] } : {}) }}>
              <Text numberOfLines={2} style={{ textTransform: 'uppercase', color: colors.text, fontSize: 12, fontWeight: '600' }}>{e.exercise.name}</Text>
              {e.supersetId && (
                <View style={{ position: 'absolute', top: -6, right: -4, paddingHorizontal: 5, borderRadius: colors.retro ? 0 : 6, backgroundColor: colors.accent }}>
                  <Text style={{ color: colors.onAccent, fontSize: 10, fontWeight: '900' }}>{letterOf(e.supersetId)}{(pages[pageOf(e)] ?? []).indexOf(e) + 1}</Text>
                </View>
              )}
              <Text style={{ color: done ? colors.success : colors.textDim, fontSize: 11 }}>{all.filter((s) => s.completedAt).length}/{all.length}</Text>
            </StripCard>
          );
        })}
        <Pressable onPress={() => setPicker({ kind: 'add' })}
          style={{ width: 64, height: 64, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' }}>
          <Text style={{ color: colors.textDim, fontSize: 26 }}>+</Text>
        </Pressable>
      </ScrollView>

      {members.length === 0 ? (
        <View style={styles.content}><Text style={styles.dim}>No exercises yet. Tap + to add one.</Text></View>
      ) : (
        <ScrollView ref={mainScroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
          {members.map((we) => {
            const i = w.exercises.indexOf(we);
            const prevEx = w.exercises[i - 1];
            const nextEx = w.exercises[i + 1];
            return (
              <View key={we.id} onLayout={(ev) => {
                memberY.current.set(we.id, ev.nativeEvent.layout.y);
                if (focus === we.id) scrollToFocus(we.id);
              }}>
              <ExerciseBlock
                we={we}
                unit={unit}
                meta={(() => {
                  return [detailLines(we.exercise, brands, gyms.forName(w.gym).machines).map((l) => l.value).join(' · ')].filter(Boolean);
                })()}
                sel={sel}
                onSelect={select}
                onToggle={(s) => toggleComplete(s, we)}
                onDelete={removeSet}
                onSkip={(s) => { tick(); writeSet(s.id, { completedAt: nowTs() }); setSel(null); }}
                prevMode={prefs.prevColumn}
                group={groups.groupOf(we.exercise.primaryMuscle)}
                bodyKg={bodyKg}
                onHistory={() => router.push({ pathname: '/progress/[id]', params: { id: we.exercise.id } })}
                onFill={(setId, wf, rf, kg, reps) => writeSet(setId, { ...(kg !== undefined ? { [COL[wf]]: kg } : {}), [COL[rf]]: reps })}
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
                onSetWeight={(setId, f, kg) => writeField(setId, f, kg)}
                gymName={w.gym}
                onSetUp={'atGym' in we.exercise && we.exercise.atGym === false ? () => {
                  const g = gyms.forName(w.gym);
                  router.push({ pathname: '/exercise/[id]', params: { id: we.exercise.id, gym: g.id } });
                } : undefined}
              />
              </View>
            );
          })}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable disabled={pageIdx === 0} onPress={() => goTo(pageIdx - 1)}
              style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', backgroundColor: colors.surfaceAlt, opacity: pageIdx === 0 ? 0.35 : 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>‹ Previous exercise</Text>
            </Pressable>
            <Pressable onPress={() => (isLastPage ? finish() : goTo(pageIdx + 1))}
              style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', backgroundColor: isLastPage ? colors.success : colors.accent }}>
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{isLastPage ? 'Finish workout' : 'Next exercise ›'}</Text>
            </Pressable>
          </View>
          <Text style={[styles.dim, { textAlign: 'center', fontSize: 12 }]}>Swipe a set left to delete it</Text>
        </ScrollView>
      )}

      {sel && selectedSet && (
        <NumPad field={isWeightField(sel.field) ? 'weight' : 'reps'} onKey={onKey} onDone={onDone} steps={steps} onStep={onStep} hint={plateHint} onAdjust={onAdjust} onClose={() => setSel(null)} />
      )}

      <Modal visible={reorder != null} transparent animationType="slide" onRequestClose={() => setReorder(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => setReorder(null)} />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 6, borderTopRightRadius: colors.retro ? 0 : 6, padding: 16, gap: 8, maxHeight: '75%' }}>
          <Text style={[styles.section, { marginTop: 0 }]}>Reorder exercises</Text>
          <Text style={styles.dim}>Supersets move together · the small arrows change the order inside a superset.</Text>
          <ScrollView contentContainerStyle={{ gap: 6 }}>
            {reorder && (() => {
              const byId = new Map(w.exercises.map((e) => [e.id, e]));
              // Blocks: a superset is one block.
              const blocks = toBlocks(reorder, (x) => byId.get(x)?.supersetId ?? null);
              const move = (i: number, d: -1 | 1) => {
                const j = i + d; if (j < 0 || j >= blocks.length) return;
                const nb = [...blocks]; [nb[i], nb[j]] = [nb[j], nb[i]]; setReorder(nb.flat());
              };
              const moveIn = (i: number, k: number, d: -1 | 1) => {
                const bl = [...blocks[i]]; const j = k + d; if (j < 0 || j >= bl.length) return;
                [bl[k], bl[j]] = [bl[j], bl[k]];
                setReorder(blocks.map((b, x) => (x === i ? bl : b)).flat());
              };
              return blocks.map((bl, i) => (
                <View key={bl.join()} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: colors.retro ? 0 : 12, backgroundColor: colors.surfaceAlt }}>
                  <View style={{ flex: 1 }}>
                    {bl.map((rid, k) => (
                      <View key={rid} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={[styles.text, { fontWeight: '700', flex: 1 }]} numberOfLines={1}>{byId.get(rid)!.exercise.name}</Text>
                        {bl.length > 1 && (
                          <>
                            <Pressable onPress={() => moveIn(i, k, -1)} disabled={k === 0} hitSlop={4} style={{ paddingHorizontal: 8, paddingVertical: 2, opacity: k === 0 ? 0.25 : 0.8 }}><Text style={[styles.text, { fontSize: 12 }]}>▲</Text></Pressable>
                            <Pressable onPress={() => moveIn(i, k, 1)} disabled={k === bl.length - 1} hitSlop={4} style={{ paddingHorizontal: 8, paddingVertical: 2, opacity: k === bl.length - 1 ? 0.25 : 0.8 }}><Text style={[styles.text, { fontSize: 12 }]}>▼</Text></Pressable>
                          </>
                        )}
                      </View>
                    ))}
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
          <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 6, padding: 16, gap: 12 }}>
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

function ExerciseBlock({ we, unit, meta, sel, onSelect, onToggle, onDelete, onSkip, actions, onAddSet, onSetWeight, gymName, onSetUp, prevMode, group, bodyKg, onHistory, onFill, onWarmups }: {
  we: WorkoutExercise; unit: 'kg' | 'lbs'; meta: string[];
  /** What the second column shows: last session's set, or the suggested next step. */
  prevMode: 'previous' | 'auto';
  /** Muscle group of the primary muscle (colored tag above the name). */
  group: string;
  bodyKg: number | null;
  onHistory: () => void;
  /** Copy the Previous/Auto value into a set. */
  onFill: (setId: string, weightField: Field, repsField: Field, kg: number | null | undefined, reps: number) => void;
  onWarmups: (n: number) => void;
  sel: { setId: string; field: Field } | null;
  onSelect: (s: WorkoutSet, f: Field) => void;
  onToggle: (s: WorkoutSet) => void;
  onDelete: (s: WorkoutSet) => void;
  onSkip: (s: WorkoutSet) => void;
  actions: { label: string; onPress: () => void }[];
  onAddSet: () => void;
  onSetWeight: (setId: string, field: Field, kg: number) => void;
  gymName: string | null;
  /** Set when the exercise isn't set up at this workout's gym yet. */
  onSetUp?: () => void;
}) {
  const mode = loadMode(we.exercise);
  const working = we.sets.filter((s) => !s.isWarmup);
  const uni = we.exercise.laterality === 'unilateral';
  const weightHead = mode === 'assisted' ? `−${unit}` : mode === 'added' ? `+${unit}` : unit;
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 6, padding: 12, borderWidth: colors.retro ? 1 : 0, borderColor: colors.border }}>
      <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 7, paddingVertical: 3, borderRadius: colors.retro ? 0 : 3, backgroundColor: colors.retro ? 'transparent' : mixHex(groupColor(group), colors.surface, 0.55), marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {[0, 1, 2].map((k) => <View key={k} style={{ width: 3, height: 11, borderRadius: 1, backgroundColor: colors.retro ? colors.text : groupColor(group) }} />)}
        </View>
        <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }}>{group}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={{ flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' }}>{we.exercise.name}</Text>
        <Pressable onPress={onHistory} hitSlop={8} accessibilityLabel="History" style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text, fontSize: 19 }}>↺</Text>
        </Pressable>
        {actions.filter((x) => x.label === '⋯').map((x) => (
          <Pressable key="more" onPress={x.onPress} hitSlop={8} accessibilityLabel="More" style={{ width: 30, height: 34, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>⋮</Text>
          </Pressable>
        ))}
      </View>
      {we.exercise.equipment === 'bodyweight' && bodyKg != null && (
        <Text style={{ color: colors.textDim, fontSize: 13, marginTop: 2 }}>Bodyweight @ {formatWeight(bodyKg, unit, true)}</Text>
      )}
      {meta.map((m, i) => <Text key={i} style={styles.dim}>{m}</Text>)}
      {onSetUp && (
        <Pressable onPress={onSetUp} hitSlop={6} style={{ marginTop: 4 }}>
          <Text style={{ color: colors.textDim, fontSize: 12 }}>⚠ Not set up at {gymName ?? 'this gym'} · <Text style={{ color: colors.text, fontSize: 12, textDecorationLine: 'underline' }}>Set up ›</Text></Text>
        </Pressable>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        <WarmupCounter count={we.sets.filter((s) => s.isWarmup).length} onChange={onWarmups} />
        {actions.filter((a) => a.label !== '⋯').map((a) => <Action key={a.label} label={a.label} onPress={a.onPress} />)}
      </ScrollView>

      {we.exercise.notes && (
        <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 12, padding: 10, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: colors.accent }}>
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>EXERCISE NOTES</Text>
          <Text style={{ color: colors.text, marginTop: 2 }}>{we.exercise.notes}</Text>
        </View>
      )}
      {we.note && <Text style={{ color: colors.textDim, fontStyle: 'italic', marginBottom: 8 }}>Today: {we.note}</Text>}

      {(() => {
        const t = formatTarget(working[0] ? { min: working[0].targetMin, max: working[0].targetMax } : null);
        return t ? (
          <View style={{ backgroundColor: colors.retro ? 'transparent' : '#5E5326', borderRadius: colors.retro ? 0 : 3, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 6, borderWidth: colors.retro ? 1 : 0, borderColor: colors.border }}>
            <Text style={{ color: colors.retro ? colors.text : '#F1E4B3', fontSize: 13 }}>✎ {t} reps</Text>
          </View>
        ) : null;
      })()}
      <View style={rowStyle}>
        <Text style={[head, { width: 32 }]}> </Text>
        <View style={{ flex: mode === 'none' ? 1 : 2, flexDirection: 'row' }}>
          {uni && <Text style={[head, { width: 18 }]}> </Text>}
          {mode !== 'none' && <Text style={[head, { flex: 1 }]}>{weightHead}</Text>}
          <Text style={[head, { flex: 1 }]}>Reps</Text>
        </View>
        <Text style={[head, { width: 44 }]}>Log</Text>
      </View>

      {we.sets.map((s, _i, list) => {
        const nextId = list.find((x) => !x.completedAt)?.id;
        const workingIdx = working.indexOf(s);
        const prev = s.isWarmup ? undefined : we.previous[workingIdx];
        const isSel = (f: Field) => sel?.setId === s.id && sel.field === f;
        const target = s.isWarmup ? null : { min: s.targetMin, max: s.targetMax };
        const targetText = formatTarget(target);
        // Old unilateral sessions logged one value for both sides.
        const prevR = prev ? { weightKg: prev.weightKgR ?? prev.weightKg, reps: prev.repsR ?? prev.reps } : undefined;
        const sides = uni && !s.isWarmup
          ? [{ prev, w: 'weight' as Field, r: 'reps' as Field, tag: 'L' }, { prev: prevR, w: 'weightR' as Field, r: 'repsR' as Field, tag: 'R' }]
          : [{ prev, w: 'weight' as Field, r: 'reps' as Field, tag: '' }];
        const shownOf = (p: { weightKg: number | null; reps: number | null } | undefined) => {
          const auto = prevMode === 'auto' && !s.isWarmup ? autoSuggest(p, target, we.exercise.incrementKg) : null;
          return { auto, shown: auto ?? p };
        };
        const all = sides.map((x) => shownOf(x.prev));
        return (
          <SwipeRow key={s.id} onDelete={() => onDelete(s)}>
            <View style={[rowStyle, { backgroundColor: s.completedAt ? mixHex(colors.success, colors.surface, 0.82) : 'transparent', borderRadius: colors.retro ? 0 : 10 }]}>
              <Pressable hitSlop={6} accessibilityLabel="Set options" style={{ width: 32, alignItems: 'center' }}
                onPress={() => showAlert(s.isWarmup ? 'Warm-up set' : `Set ${workingIdx + 1}`, undefined, [
                  { text: 'Add set below', onPress: onAddSet },
                  ...(!s.completedAt ? [{ text: 'Skip set', onPress: () => onSkip(s) }] : []),
                  { text: 'Delete set', style: 'destructive' as const, onPress: () => onDelete(s) },
                  { text: 'Cancel', style: 'cancel' as const },
                ])}>
                <Text style={{ color: s.isWarmup ? '#F5B400' : colors.textDim, fontWeight: '700', fontSize: 12 }}>{s.isWarmup ? 'W' : workingIdx + 1}</Text>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', lineHeight: 16 }}>⋮</Text>
              </Pressable>
              <View style={{ flex: mode === 'none' ? 1 : 2, gap: 6 }}>
                {sides.map((x, k) => (
                  <View key={x.tag || 'one'} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {uni && <Text style={{ width: 18, color: colors.textDim, fontSize: 11, fontWeight: '800', textAlign: 'center' }}>{x.tag}</Text>}
                    {mode !== 'none' && (() => {
                      const kg = s[COL[x.w]];
                      return (
                        <View style={{ flex: 1 }}>
                          <Cell value={kg != null ? weightText(kg, mode, unit) : ''} hint={all[k].shown ? weightText(all[k].shown!.weightKg, mode, unit) : ''} active={isSel(x.w)} onPress={() => onSelect(s, x.w)}
                            sub={kg != null && we.exercise.inputUnit && we.exercise.inputUnit !== unit ? `${round(toDisplay(kg, we.exercise.inputUnit))} ${we.exercise.inputUnit === 'lbs' ? 'lb' : 'kg'}` : undefined} />
                        </View>
                      );
                    })()}
                    <View style={{ flex: 1 }}>
                      <Cell value={s[COL[x.r]] != null ? String(s[COL[x.r]]) : ''} hint={all[k].shown?.reps != null ? String(all[k].shown!.reps) : (targetText ?? '')} active={isSel(x.r)} onPress={() => onSelect(s, x.r)} />
                    </View>
                  </View>
                ))}
              </View>
              <Pressable onPress={() => {
                // Checking a set with empty cells takes over the grey suggestion.
                if (!s.completedAt) sides.forEach((x, k) => {
                  const sh = all[k].shown;
                  if (!sh) return;
                  const needW = mode !== 'none' && s[COL[x.w]] == null && sh.weightKg != null;
                  const needR = s[COL[x.r]] == null && sh.reps != null;
                  if (needW || needR) onFill(s.id, x.w, x.r, needW ? sh.weightKg : undefined, needR ? sh.reps! : (s[COL[x.r]] as number | null) ?? sh.reps!);
                });
                onToggle(s);
              }} hitSlop={6} style={{ width: 44, alignItems: 'center' }}>
                <View style={{ width: 30, height: 30, borderRadius: colors.retro ? 0 : 3, borderWidth: 2, borderColor: s.completedAt || s.id === nextId ? colors.success : colors.textDim, backgroundColor: s.completedAt ? colors.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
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
      {(() => {
        // The selected set of this exercise (and side), else the first unfinished working set.
        const target = we.sets.find((s) => s.id === sel?.setId) ?? we.sets.find((s) => !s.isWarmup && !s.completedAt) ?? we.sets[we.sets.length - 1];
        if (!target) return null;
        const right = uni && sel?.setId === target.id && (sel.field === 'weightR' || sel.field === 'repsR');
        const f: Field = right ? 'weightR' : 'weight';
        const n = `${target.isWarmup ? 'Warm-up' : `Set ${working.indexOf(target) + 1}`}${uni && !target.isWarmup ? (right ? ' · right' : ' · left') : ''}`;
        const kg = target[COL[f]];
        return usesPlates(we.exercise)
          ? <PlateLoader exercise={we.exercise} weightKg={kg} setLabel={n} gymName={gymName} onChange={(v) => onSetWeight(target.id, f, v)} />
          : <StackLoader exercise={we.exercise} weightKg={kg} setLabel={n} gymName={gymName} onChange={(v) => onSetWeight(target.id, f, v)} />;
      })()}
    </View>
  );
}

/** Distance between strip cards (card width + gap). */
const STRIP_STEP = 100;

/**
 * Exercise card in the top strip: tap to open, hold to pick it up and drag it
 * left/right to change the order.
 */
function StripCard({ children, style, onTap, onDragStart, onDragMove, onDragEnd }: {
  children: ReactNode; style: object;
  onTap: () => void; onDragStart: () => void; onDragMove: (dx: number) => void; onDragEnd: (dx: number) => void;
}) {
  const st = useRef({ x: 0, timer: null as ReturnType<typeof setTimeout> | null, dragging: false, moved: false });
  const clear = () => { if (st.current.timer) clearTimeout(st.current.timer); st.current.timer = null; };
  return (
    <View style={style}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => !st.current.dragging}
      onResponderGrant={(e) => {
        st.current = { x: e.nativeEvent.pageX, timer: null, dragging: false, moved: false };
        st.current.timer = setTimeout(() => { st.current.dragging = true; onDragStart(); }, 350);
      }}
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - st.current.x;
        if (st.current.dragging) onDragMove(dx);
        else if (Math.abs(dx) > 8) { st.current.moved = true; clear(); }
      }}
      onResponderRelease={(e) => {
        clear();
        const dx = e.nativeEvent.pageX - st.current.x;
        if (st.current.dragging) { st.current.dragging = false; onDragEnd(dx); } else if (!st.current.moved) onTap();
      }}
      onResponderTerminate={() => { clear(); if (st.current.dragging) { st.current.dragging = false; onDragEnd(0); } }}>
      {children}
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
    <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 6, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

function Cell({ value, hint, active, onPress, sub }: { value: string; hint?: string; active: boolean; onPress: () => void; sub?: string }) {
  return (
    <Pressable onPress={onPress} style={{ marginHorizontal: 4, height: 40, borderRadius: colors.retro ? 0 : colors.mf ? 3 : 10, alignItems: 'center', justifyContent: 'center',
      backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: active ? colors.text : 'transparent' }}>
      <Text style={{ color: value ? colors.text : mixHex(colors.textDim, colors.surfaceAlt, 0.35), fontSize: sub ? 15 : 17, fontWeight: value ? '600' : '500' }}>{value || hint || '–'}</Text>
      {sub && <Text style={{ color: colors.textDim, fontSize: 10, marginTop: -2 }}>{sub}</Text>}
    </Pressable>
  );
}

/** Stable color per muscle group for its tag. */
function groupColor(name: string): string {
  const fixed: Record<string, string> = { Back: TILE.blue, Chest: TILE.orange, Shoulders: TILE.purple, Arms: TILE.pink, Biceps: TILE.pink, Triceps: TILE.indigo, Legs: TILE.green, Quads: TILE.green, Hamstrings: TILE.teal, Glutes: TILE.red, Calves: TILE.cyan, Core: '#F5B400', Abs: '#F5B400' };
  if (fixed[name]) return fixed[name];
  const pal = Object.values(TILE);
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pal[h % pal.length];
}

const round = (n: number) => String(Math.round(n * 100) / 100);
const rowStyle = { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 } as const;
const head = { color: colors.textDim, fontSize: 12, textAlign: 'center', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 } as const;
