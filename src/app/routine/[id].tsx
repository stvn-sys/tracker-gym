import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../../components/Txt';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { showAlert } from '../../components/Dialog';
import { ExercisePicker } from '../../components/ExercisePicker';
import { Icon } from '../../components/Icon';
import { estimateFromItems } from '../../components/fitness/WorkoutChips';
import { CommitInput } from '../../components/CommitInput';
import { EquipmentText } from '../../components/EquipmentText';
import { usePrefs } from '../../components/Prefs';
import { defaultRestFor } from '../../repo/prefs';
import { useProfile } from '../../components/ProfileContext';
import { Button, Card, inputStyle, SectionTitle, styles } from '../../components/ui';
import { listBrands, type Brand } from '../../repo/brands';
import { createExercise, listExercises, type Exercise } from '../../repo/exercises';
import { forGym } from '../../repo/exerciseGym';
import { useGyms } from '../../components/useGyms';
import { createRoutine, deleteRoutine, getRoutine, updateRoutine } from '../../repo/routines';
import { colors } from '../../theme/colors';
import { formatTarget, RIR_FAIL } from '../../domain/workout';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Item {
  key: string; exerciseId: string; targetSets: number; targetReps: number; targetRepsMax: number; supersetId: string | null;
  /** RIR target per set (null = none, -1 = to failure). */
  setRir: (number | null)[];
}

export default function WorkoutEditor() {
  const { id, group } = useLocalSearchParams<{ id: string; group?: string }>();
  const isNew = id === 'new';
  const db = useSQLiteContext();
  const { prefs } = usePrefs();
  const gyms = useGyms();
  const gymIdRef = useRef(gyms.current.id);
  useEffect(() => { gymIdRef.current = gyms.current.id; });
  const { profile } = useProfile();
  const [name, setName] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [picking, setPicking] = useState(false);
  // Key of the item being swapped (picker replaces it), null = adding.
  const [swapKey, setSwapKey] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  // Exercise details are looked up live so names stay right after "Edit exercise".
  const [exercises, setExercises] = useState<Map<string, Exercise>>(new Map());
  const [brands, setBrands] = useState<Brand[]>([]);
  const WEEK_ORDER = prefs.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  useEffect(() => {
    if (isNew) return;
    getRoutine(db, id).then((r) => {
      if (!r) return;
      setName(r.name);
      setWeekdays(r.weekdays);
      setItems(r.exercises.map((e) => ({
        key: e.id, exerciseId: e.exerciseId, targetSets: e.targetSets, targetReps: e.targetReps,
        targetRepsMax: e.targetRepsMax ?? e.targetReps, supersetId: e.supersetId, setRir: e.setRir ?? [],
      })));
    });
  }, [db, id, isNew]);

  useFocusEffect(useCallback(() => {
    listExercises(db).then((list) => forGym(db, list, gymIdRef.current)).then((list) => setExercises(new Map(list.map((e) => [e.id, e]))));
    listBrands(db).then(setBrands);
  }, [db]));

  const toggleDay = (d: number) => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()));
  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const move = (index: number, dir: -1 | 1) => setItems((list) => {
    const j = index + dir;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[index], next[j]] = [next[j], next[index]];
    return next;
  });

  /** Removes supersets that have only one member left. */
  const tidy = (list: Item[]) => {
    const counts = new Map<string, number>();
    for (const x of list) if (x.supersetId) counts.set(x.supersetId, (counts.get(x.supersetId) ?? 0) + 1);
    return list.map((x) => (x.supersetId && counts.get(x.supersetId) === 1 ? { ...x, supersetId: null } : x));
  };
  const linkWithNext = (i: number) => setItems((list) => {
    const next = list.map((x) => ({ ...x }));
    const sid = next[i].supersetId ?? next[i + 1].supersetId ?? newKey();
    next[i].supersetId = sid;
    next[i + 1].supersetId = sid;
    return tidy(next);
  });
  const unlink = (i: number) => setItems((list) => tidy(list.map((x, j) => (j === i ? { ...x, supersetId: null } : x))));

  const supersetIds = [...new Set(items.map((x) => x.supersetId).filter((x): x is string => !!x))];
  const letterOf = (sid: string) => String.fromCharCode(65 + Math.max(0, supersetIds.indexOf(sid)));

  const save = async () => {
    if (!name.trim()) { showAlert('Give the workout a name'); return; }
    const input = {
      groupId: group ?? null, name, weekdays,
      exercises: items.map(({ exerciseId, targetSets, targetReps, targetRepsMax, supersetId, setRir }) => ({
        exerciseId, targetSets, targetReps, targetRepsMax: Math.max(targetReps, targetRepsMax), supersetId,
        setRir: Array.from({ length: targetSets }, (_, i) => setRir[i] ?? null),
      })),
    };
    if (isNew) await createRoutine(db, input);
    else await updateRoutine(db, id, input);
    router.back();
  };

  const remove = () => showAlert(`Delete ${name}?`, 'Past workouts stay in your history.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteRoutine(db, id); router.back(); } },
  ]);

  const menuItem = menuFor != null ? items[menuFor] : null;
  const menuEx = menuItem ? exercises.get(menuItem.exerciseId) : undefined;
  const nextItem = menuFor != null ? items[menuFor + 1] : undefined;
  const canLinkNext = !!menuItem && !!nextItem && !(menuItem.supersetId && menuItem.supersetId === nextItem.supersetId);
  const prevItem = menuFor != null && menuFor > 0 ? items[menuFor - 1] : undefined;
  const canLinkPrev = !!menuItem && !!prevItem && !(menuItem.supersetId && menuItem.supersetId === prevItem.supersetId);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: isNew ? 'New workout' : 'Edit workout' }} />
      <TextInput value={name} onChangeText={setName} placeholder="Workout name, e.g. Push" placeholderTextColor={colors.textDim}
        style={[inputStyle, { fontSize: 18, fontWeight: '700' }]} />

      <SectionTitle>Days</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {WEEK_ORDER.map((d) => {
          const on = weekdays.includes(d);
          return (
            <Pressable key={d} onPress={() => toggleDay(d)}
              style={{ flex: 1, paddingVertical: 10, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', backgroundColor: on ? colors.accent : colors.surfaceAlt }}>
              <Text style={{ color: on ? colors.onAccent : colors.text, fontWeight: '700', fontSize: 13 }}>{DAYS[d]}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>Exercises</SectionTitle>
      {items.length > 0 && (
        <Text style={styles.dim}>
          {items.length} exercises · {items.reduce((a, it) => a + it.targetSets, 0)} sets · estimated ~{estimateFromItems(items.map((it) => ({
            sets: it.targetSets, rest: (() => { const ex = exercises.get(it.exerciseId); return ex ? defaultRestFor(ex, prefs, profile.restSeconds) : profile.restSeconds; })(),
          })))} min
        </Text>
      )}
      {items.map((it, i) => {
        const ex = exercises.get(it.exerciseId);
        return (
          <Card key={it.key} style={{ gap: 10, padding: 12, borderLeftWidth: it.supersetId ? 4 : 0, borderLeftColor: colors.accent }}>
            {it.supersetId && (
              <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 }}>SUPERSET {letterOf(it.supersetId)}</Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '700' }]}>{ex?.name ?? '…'}</Text>
                {ex && <EquipmentText exercise={ex} brands={brands} />}
              </View>
              <IconBtn label="↑" onPress={() => move(i, -1)} disabled={i === 0} />
              <IconBtn label="↓" onPress={() => move(i, 1)} disabled={i === items.length - 1} />
              <IconBtn label="⋯" onPress={() => setMenuFor(i)} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.dim, { width: 40 }]}>Sets</Text>
              <Stepper value={it.targetSets} min={1} onChange={(v) => patch(it.key, { targetSets: v })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.dim, { width: 40 }]}>Reps</Text>
              <Stepper value={it.targetReps} min={1}
                onChange={(v) => patch(it.key, { targetReps: v, targetRepsMax: Math.max(v, it.targetRepsMax) })} />
              <Text style={styles.dim}>to</Text>
              <Stepper value={it.targetRepsMax} min={it.targetReps} onChange={(v) => patch(it.key, { targetRepsMax: v })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[styles.dim, { width: 40 }]}>RIR</Text>
              {Array.from({ length: it.targetSets }, (_, si) => {
                const r = it.setRir[si] ?? null;
                return (
                  <Pressable key={si} hitSlop={4} onPress={() => {
                    const next = [...it.setRir]; next[si] = cycleRir(r);
                    patch(it.key, { setRir: next });
                  }} style={{ minWidth: 40, paddingHorizontal: 8, height: 32, borderRadius: colors.retro ? 0 : 16, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: r == null ? colors.surfaceAlt : colors.accent }}>
                    <Text style={{ color: r == null ? colors.textDim : colors.onAccent, fontWeight: '600', fontSize: 13 }}>{r == null ? '–' : r === RIR_FAIL ? 'F' : r}</Text>
                  </Pressable>
                );
              })}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingLeft: 46 }}>
              {RIR_PRESETS.map((pr) => (
                <Pressable key={pr.label} onPress={() => patch(it.key, { setRir: pr.make(it.targetSets) })}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: colors.retro ? 0 : 999, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '500' }}>{pr.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={[styles.dim, { fontSize: 12 }]}>
              {Array.from({ length: it.targetSets }, (_, si) => formatTarget({ min: it.targetReps, max: it.targetRepsMax, rir: it.setRir[si] ?? null })).map((t, si) => `${si + 1}: ${t}`).join('   ')}
            </Text>
          </Card>
        );
      })}
      <Button label="+ Add exercise" variant="ghost" onPress={() => setPicking(true)} />

      <View style={{ gap: 10, marginTop: 16 }}>
        <Button label={isNew ? 'Create workout' : 'Save'} onPress={save} />
        {!isNew && <Button label="Delete workout" variant="danger" onPress={remove} />}
      </View>

      <Modal visible={menuItem != null} transparent animationType="fade" onRequestClose={() => setMenuFor(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a', justifyContent: 'flex-end' }} onPress={() => setMenuFor(null)}>
          <Pressable style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 20, borderTopRightRadius: colors.retro ? 0 : 20, padding: 8, paddingBottom: 24 }}>
            <Text style={[styles.dim, { textAlign: 'center', padding: 10 }]}>{menuEx?.name}</Text>
            {canLinkPrev && <MenuRow label="Superset with previous" onPress={() => { linkWithNext(menuFor! - 1); setMenuFor(null); }} />}
            {canLinkNext && <MenuRow label="Superset with next" onPress={() => { linkWithNext(menuFor!); setMenuFor(null); }} />}
            {menuItem?.supersetId && <MenuRow label="Remove from superset" onPress={() => { unlink(menuFor!); setMenuFor(null); }} />}
            <MenuRow label="Duplicate as new variant" onPress={() => {
              const item = menuItem!;
              const src = exercises.get(item.exerciseId);
              setMenuFor(null);
              if (!src) return;
              const make = async (replace: boolean) => {
                const { id: _id, builtinKey: _b, ...input } = src;
                const copyId = await createExercise(db, { ...input, name: `${src.name} (variant)` });
                setItems((l) => {
                  if (replace) return l.map((x) => (x.key === item.key ? { ...x, exerciseId: copyId } : x));
                  const i = l.findIndex((x) => x.key === item.key);
                  const copy = { ...item, key: `${copyId}-${Date.now()}`, exerciseId: copyId, supersetId: null };
                  return [...l.slice(0, i + 1), copy, ...l.slice(i + 1)];
                });
                // Edit the new variant right away (name, equipment, attachment, …).
                router.push({ pathname: '/exercise/[id]', params: { id: copyId } });
              };
              showAlert('New variant', `Make a copy of ${src.name} that you can change. Where should it go?`, [
                { text: 'Add next to it', onPress: () => make(false) },
                { text: 'Replace it', onPress: () => make(true) },
                { text: 'Cancel', style: 'cancel' },
              ]);
            }} />
            <MenuRow label="Swap exercise" onPress={() => { setSwapKey(menuItem!.key); setMenuFor(null); setPicking(true); }} />
            <MenuRow label="Edit exercise" onPress={() => { const exId = menuItem!.exerciseId; setMenuFor(null); router.push({ pathname: '/exercise/[id]', params: { id: exId } }); }} />
            <MenuRow label="Remove from workout" danger onPress={() => { const k = menuItem!.key; setItems((l) => tidy(l.filter((x) => x.key !== k))); setMenuFor(null); }} />
            <MenuRow label="Cancel" muted onPress={() => setMenuFor(null)} />
          </Pressable>
        </Pressable>
      </Modal>

      <ExercisePicker
        visible={picking}
        title={swapKey ? 'Swap exercise' : 'Add exercise'}
        onClose={() => { setPicking(false); setSwapKey(null); }}
        onPick={(ex) => {
          setExercises((m) => new Map(m).set(ex.id, ex));
          if (swapKey) {
            // Same place, sets, rep range and superset; only the exercise changes.
            setItems((l) => l.map((x) => (x.key === swapKey ? { ...x, exerciseId: ex.id } : x)));
            setSwapKey(null);
          } else {
            setItems((l) => [...l, { key: `${ex.id}-${Date.now()}`, exerciseId: ex.id, targetSets: 3, targetReps: ex.repMin ?? 8, targetRepsMax: ex.repMax ?? 12, supersetId: null, setRir: [] }]);
          }
          setPicking(false);
        }}
      />
    </ScrollView>
  );
}

const newKey = () => `ss-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function MenuRow({ label, onPress, danger, muted }: { label: string; onPress: () => void; danger?: boolean; muted?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ paddingVertical: 15, alignItems: 'center', borderRadius: colors.retro ? 0 : 12, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
      <Text style={{ fontSize: 17, fontWeight: muted ? '500' : '600', color: danger ? colors.danger : muted ? colors.textDim : colors.text }}>{label}</Text>
    </Pressable>
  );
}

function IconBtn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}
      style={{ width: 34, height: 34, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      {label === '⋯'
        ? <Icon name="more" size={20} color={colors.text} />
        : <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{label}</Text>}
    </Pressable>
  );
}

/** Tap cycles a set's RIR target: none → 3 → 2 → 1 → 0 → F → none. */
const cycleRir = (r: number | null): number | null => (r == null ? 3 : r === RIR_FAIL ? null : r === 0 ? RIR_FAIL : r - 1);

/** Quick RIR patterns for all sets of an exercise. */
const RIR_PRESETS: { label: string; make: (n: number) => (number | null)[] }[] = [
  { label: 'All 2 RIR', make: (n) => Array(n).fill(2) },
  { label: 'All 1 RIR', make: (n) => Array(n).fill(1) },
  { label: '3 → 1', make: (n) => Array.from({ length: n }, (_, i) => (n === 1 ? 1 : Math.round(3 - (2 * i) / (n - 1)))) },
  { label: '1 → 3', make: (n) => Array.from({ length: n }, (_, i) => (n === 1 ? 1 : Math.round(1 + (2 * i) / (n - 1)))) },
  { label: 'Last to failure', make: (n) => Array.from({ length: n }, (_, i) => (i === n - 1 ? RIR_FAIL : 2)) },
  { label: 'Clear', make: () => [] },
];

function Stepper({ value, min, onChange }: { value: number; min: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <IconBtn label="−" onPress={() => onChange(Math.max(min, value - 1))} />
      {/* Tap the number to type it. */}
      <CommitInput key={value} initial={String(value)} keyboardType="number-pad" selectTextOnFocus
        onCommit={(t) => { const v = parseInt(t, 10); onChange(Number.isFinite(v) ? Math.max(min, Math.min(999, v)) : value); }}
        style={[styles.text, { width: 48, minWidth: 0, textAlign: 'center', fontWeight: '700', paddingVertical: 6, borderRadius: colors.retro ? 0 : 8, backgroundColor: colors.surfaceAlt }]} />
      <IconBtn label="+" onPress={() => onChange(value + 1)} />
    </View>
  );
}
