import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { showAlert } from './Dialog';
import { useSQLiteContext } from 'expo-sqlite';
import { useProfile } from './ProfileContext';
import { Button, Card, Chip, ChipRow, inputStyle, SectionTitle, styles } from './ui';
import {
  DEFAULT_ADDON_PLATES_KG, VARIANTS, supportsVariant, PULLEY_OPTIONS, supportsBarType, DEFAULT_INCREMENT_KG, EQUIPMENT_SHOWN, EQUIPMENT_LABEL,
  supportsAddonPlates, supportsPulleys, customOf, supportsBrand, supportsStartWeight, supportsLaterality, type Equipment,
} from '../data/equipment';
import { MusclePicker } from './MusclePicker';
import { Segmented, ToggleRow } from './SettingsUI';
import { MachineStack, machineSummary } from './GymEditor';
import { MachineChooser } from './MachineChooser';
import { Icon } from './Icon';
import { gymHasBrand, gymHasSeries, newMachine, type Machine } from '../repo/prefs';
import { newId } from '../domain/ids';
import { usePrefs } from './Prefs';
import { useGyms } from './useGyms';
import { isSharedExercise, pickSetup, saveSetup, setupsForGym } from '../repo/exerciseGym';
import { fromDisplay, toDisplay } from '../domain/units';
import { createBrand, createSeries, listBrands, type Brand } from '../repo/brands';
import {
  createExercise, deleteExercise, getExercise, updateExercise, type ExerciseInput,
} from '../repo/exercises';
import { colors } from '../theme/colors';


const blank: ExerciseInput = {
  name: '', primaryMuscle: 'chest', secondaryMuscles: [], equipment: 'dumbbell',
  incrementKg: DEFAULT_INCREMENT_KG.dumbbell, addonPlatesKg: [], laterality: 'bilateral',
  attachment: null, pulleys: null, restSeconds: null, barType: null, notes: null, variant: null, brandId: null, seriesId: null,
  machineLoad: null, startWeightKg: null, repMin: null, repMax: null, inputUnit: null, machineId: null,
};

/** Applies an equipment choice and its defaults, keeping options that still apply. */
function withEquipment(f: ExerciseInput, eq: Equipment): ExerciseInput {
  return {
    ...f,
    equipment: eq,
    incrementKg: DEFAULT_INCREMENT_KG[eq],
    addonPlatesKg: DEFAULT_ADDON_PLATES_KG[eq] ?? [],
    laterality: supportsLaterality(eq) ? (f.laterality ?? 'bilateral') : null,
    attachment: f.equipment === eq ? f.attachment : null,
    pulleys: supportsPulleys(eq) ? (f.pulleys ?? 1) : null,
    barType: supportsBarType(eq) ? (f.barType ?? 'Olympic barbell') : null,
    variant: supportsVariant(eq) ? (f.variant && VARIANTS[eq]!.includes(f.variant) ? f.variant : VARIANTS[eq]![0]) : null,
    brandId: supportsBrand(eq, 'Machine') ? f.brandId : null,
    seriesId: supportsBrand(eq, 'Machine') ? f.seriesId : null,
    machineLoad: eq === 'machine' ? (f.machineLoad ?? 'pin') : null,
    startWeightKg: supportsStartWeight(eq) && f.equipment === eq ? f.startWeightKg : null,
  };
}

const REST_OPTIONS = [30, 60, 90, 120, 150, 180];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

interface Props {
  /** Exercise to edit, or null to create a new one. */
  id: string | null;
  initialName?: string;
  initialEquipment?: Equipment | null;
  onSaved: (id: string) => void;
  onDeleted?: () => void;
  /** Shows a "View progress" button when given. */
  onViewProgress?: () => void;
  /** Called with the new id after "Duplicate". */
  onDuplicated?: (id: string) => void;
  /** Gym whose setup is edited (default: the default gym). */
  initialGymId?: string | null;
}

/** The full create/edit exercise form, used by the library and the exercise picker. */
export function ExerciseForm({ id, initialName = '', initialEquipment = null, onSaved, onDeleted, onViewProgress, onDuplicated, initialGymId = null }: Props) {
  const isNew = id == null;
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const { prefs, setPrefs } = usePrefs();
  const gyms = useGyms();
  const [gymId, setGymId] = useState<string | null>(initialGymId);
  // Lists (equipment, bars, brands, attachments) come from this gym.
  const gym = gyms.list.find((g) => g.id === gymId) ?? gyms.current;
  const unit = profile.unit;

  const start = initialEquipment ? withEquipment({ ...blank, name: initialName }, initialEquipment) : { ...blank, name: initialName };
  const [form, setForm] = useState<ExerciseInput>(start);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [newBrand, setNewBrand] = useState('');
  const [newSeries, setNewSeries] = useState('');
  const [otherBrand, setOtherBrand] = useState(false);
  const [otherAtt, setOtherAtt] = useState<string | null>(null);
  const [otherSeries, setOtherSeries] = useState(false);
  const [customPlate, setCustomPlate] = useState<string | null>(null);
  const [atGym, setAtGym] = useState(true);
  const [picking, setPicking] = useState(false);
  const [newEq, setNewEq] = useState<string | null>(null);

  useEffect(() => {
    listBrands(db).then(setBrands);
    if (isNew) return;
    (async () => {
      const e = await getExercise(db, id!);
      if (!e) return;
      // This gym's setup if it has one; otherwise start from the shared/last-used one.
      // Free weights / bodyweight are the same at every gym: no per-gym setup.
      const setup = isSharedExercise(e, gym.id) ? undefined : (await setupsForGym(db, gym.id)).get(e.id);
      const { id: _id, builtinKey: _b, ...rest } = e;
      setForm(setup ? { ...rest, ...setup, addonPlatesKg: setup.addonPlatesKg ?? [] } : rest);
      setAtGym(!!setup || isSharedExercise(e, gym.id));
    })();
  }, [db, id, isNew, unit, gym.id]);

  const set = <K extends keyof ExerciseInput>(k: K, v: ExerciseInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const changeEquipment = (eq: Equipment) => {
    setForm((f) => withEquipment(f, eq));
  };

  const toggleAddon = (kg: number) =>
    set('addonPlatesKg', form.addonPlatesKg.includes(kg)
      ? form.addonPlatesKg.filter((x) => x !== kg)
      : [...form.addonPlatesKg, kg].sort((a, b) => a - b));

  const addBrand = async () => {
    if (!newBrand.trim()) return;
    const bid = await createBrand(db, newBrand);
    setNewBrand('');
    setBrands(await listBrands(db));
    setForm((f) => ({ ...f, brandId: bid, seriesId: null }));
    setOtherBrand(false);
  };

  const addSeries = async () => {
    if (!newSeries.trim() || !form.brandId) return;
    const sid = await createSeries(db, form.brandId, newSeries, form.equipment === 'machine' ? form.machineLoad : form.equipment === 'smith' ? 'smith' : null);
    setNewSeries('');
    setBrands(await listBrands(db));
    set('seriesId', sid);
    setOtherSeries(false);
  };

  const save = async () => {
    if (!form.name.trim()) { showAlert('Name required'); return; }
    const data: ExerciseInput = {
      ...form,
      secondaryMuscles: form.secondaryMuscles.filter((m) => m !== form.primaryMuscle),
      startWeightKg: null, // starting weight was removed; plates are counted from the bar weight
    };
    // The movement is shared by all gyms; equipment details are saved for this gym.
    const exId = isNew ? await createExercise(db, data) : (await updateExercise(db, id!, data), id!);
    await saveSetup(db, exId, gym.id, pickSetup(data));
    onSaved(exId);
  };

  const remove = () =>
    showAlert('Delete exercise?', 'Your past workouts keep their history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteExercise(db, id!); onDeleted?.(); } },
    ]);

  const mu = form.inputUnit ?? unit;
  const switchUnit = (next: 'kg' | 'lbs') => {
    set('inputUnit', next === unit ? null : next);
  };
  const brand = brands.find((b) => b.id === form.brandId);
  // Machines: only series of the chosen loading (pin / plate); untyped series show in both.
  const loadFilter = form.equipment === 'machine' ? form.machineLoad : null;
  // Only what this gym has (plus the exercise's current choice).
  const seriesFor = (b: Brand) => b.series.filter((x) => (x.id === form.seriesId || gymHasSeries(gym, x.id)) && (form.equipment === 'smith'
    ? !x.loadType || x.loadType === 'smith'
    : x.loadType !== 'smith' && (!loadFilter || !x.loadType || x.loadType === loadFilter)));
  const shownBrands = brands.filter((b) => (b.id === form.brandId)
    || (gymHasBrand(gym, b) && (!loadFilter || b.series.length === 0 || seriesFor(b).length > 0)));
  const eq = form.equipment;
  const eqAttachments = gym.attachmentsByEq[eq] ?? [];
  // Machines and smith machines: the gym's general list plus that machine's own attachments.
  const station = form.machineId ? gym.machines.find((m) => m.id === form.machineId) ?? null : null;
  const attachments = [...new Set([...eqAttachments, ...(station?.attachments ?? []), ...(form.attachment ? [form.attachment] : [])])];
  const stationKind = eq === 'smith' ? 'smith' : eq === 'cable' ? 'cable' : 'machine';
  const stations = gym.machines.filter((m) => (m.kind ?? 'machine') === stationKind);
  // A cable station only has its own number of pulleys.
  const pulleyOptions = station?.kind === 'cable' ? PULLEY_OPTIONS.filter((n) => n <= (station.pulleys ?? 1)) : PULLEY_OPTIONS;
  const loading = form.machineLoad === 'plate' ? 'plate' : 'pin';
  const custom = customOf(form);
  const stationWord = eq === 'smith' ? 'Smith' : eq === 'cable' ? 'Station' : 'Machine';
  // Machines you can pick: this kind, of the chosen brand and loading.
  const pickable = stations.filter((m) => (!form.brandId || m.brandId === form.brandId) && (eq !== 'machine' || m.load === loading)
    && (!form.seriesId || eq === 'cable' || m.seriesId === form.seriesId));
  // Weight-stack machines and cable stations: the pins are set up on the machine.
  const usesStack = eq === 'cable' || (eq === 'machine' && loading === 'pin');
  const pickMachine = (m: Machine | null) => setForm((f) => (!m ? { ...f, machineId: null } : {
    // The machine's own settings: brand, series, loading, unit and mini plates.
    ...f, machineId: m.id, brandId: m.brandId, seriesId: m.seriesId,
    machineLoad: eq === 'machine' ? (m.assisted ? 'assisted' : m.load) : f.machineLoad,
    pulleys: m.kind === 'cable' && f.pulleys != null && f.pulleys > (m.pulleys ?? 1) ? (m.pulleys ?? 1) : f.pulleys,
    inputUnit: m.unit === unit ? null : m.unit, addonPlatesKg: [...m.miniPlatesKg],
  }));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">

      <TextInput value={form.name} onChangeText={(v) => set('name', v)} placeholder="Exercise name"
        placeholderTextColor={colors.textDim} style={[inputStyle, { fontSize: 18, fontWeight: '700' }]} />

      {!isNew && !atGym && (
        <Text style={[styles.dim, { borderWidth: 1, borderColor: colors.border, padding: 10 }]}>
          Not set up at {gym.name} yet — filled in from another gym. Change what’s different here and save.
        </Text>
      )}
      {gyms.list.length > 1 && isSharedExercise(form, gym.id) && <Text style={styles.dim}>Shared between gyms: same setup and history.</Text>}
      {gyms.list.length > 1 && !isSharedExercise(form, gym.id) && (
        <>
          <SectionTitle>Gym</SectionTitle>
          <ChipRow wrap>
            {gyms.list.map((g) => <Chip key={g.id} label={g.name} active={g.id === gym.id} onPress={() => {
              setGymId(g.id);
              // That gym's own brand / series / machine only.
              setForm((f) => {
                const b = brands.find((x) => x.id === f.brandId);
                const keepB = !b || gymHasBrand(g, b);
                return { ...f, brandId: keepB ? f.brandId : null, seriesId: keepB && f.seriesId && gymHasSeries(g, f.seriesId) ? f.seriesId : null,
                  machineId: f.machineId && g.machines.some((m) => m.id === f.machineId) ? f.machineId : null };
              });
            }} />)}
          </ChipRow>
        </>
      )}
      <SectionTitle>Equipment</SectionTitle>
      <ChipRow wrap>
        {EQUIPMENT_SHOWN.filter((e) => gym.equipment.includes(e) || e === eq).map((e) => <Chip key={e} label={EQUIPMENT_LABEL[e]} active={eq === e && !custom} onPress={() => changeEquipment(e)} />)}
        {prefs.customEquipment.map((c) => <Chip key={c.id} label={c.name} active={custom?.id === c.id} onPress={() => setForm((f) => ({ ...withEquipment(f, 'other'), variant: c.id }))} />)}
        <Chip label="+ Add equipment" active={newEq != null} onPress={() => setNewEq((v) => (v == null ? '' : null))} />
      </ChipRow>
      {newEq != null && <AddRow value={newEq} onChange={setNewEq} placeholder="Equipment name, e.g. Sled" onAdd={() => {
        const name = newEq.trim(); setNewEq(null);
        if (!name) return;
        const hit = prefs.customEquipment.find((c) => c.name.toLowerCase() === name.toLowerCase());
        const c = hit ?? { id: `ceq-${newId()}`, name, sync: 'none' as const };
        if (!hit) setPrefs({ customEquipment: [...prefs.customEquipment, c] });
        setForm((f) => ({ ...withEquipment(f, 'other'), variant: c.id }));
      }} />}
      {custom && <Text style={[styles.dim, { fontSize: 12 }]}>Shared between gyms: {custom.sync === 'none' ? 'no (each gym its own)' : custom.sync === 'all' ? 'all gyms' : `${custom.sync.length} selected`}. Change it in Settings › Gyms › Equipment.</Text>}

      {supportsVariant(eq) && (
        <>
          <SectionTitle>{eq === 'band' ? 'Assisted by' : 'Type'}</SectionTitle>
          <ChipRow wrap>
            {VARIANTS[eq]!.map((v) => <Chip key={v} label={v} active={form.variant === v} onPress={() => set('variant', v)} />)}
          </ChipRow>
          <Text style={styles.dim}>
            {eq === 'band' ? 'You log the assistance as −kg; less assistance means more progress.'
              : form.variant === 'Weighted' ? 'You log the extra weight as +kg.' : 'Reps only, no weight.'}
          </Text>
        </>
      )}

      {supportsBarType(eq) && (
        <>
          <SectionTitle>Bar</SectionTitle>
          <ChipRow wrap>
            {[...new Set([...gym.barTypes, ...(form.barType ? [form.barType] : [])])].map((b) => <Chip key={b} label={b} active={form.barType === b} onPress={() => set('barType', b)} />)}
          </ChipRow>
        </>
      )}

      {supportsBrand(eq, form.variant) && (
        <>
          <SectionTitle>Brand</SectionTitle>
          <ChipRow wrap>
            {shownBrands.map((b) => (
              <Chip key={b.id} label={b.name} active={form.brandId === b.id}
                onPress={() => { setOtherBrand(false); setForm((f) => {
                  const bid = f.brandId === b.id ? null : b.id;
                  const keepMachine = station && (!bid || station.brandId === bid);
                  return { ...f, brandId: bid, seriesId: null, machineId: keepMachine ? f.machineId : null };
                }); }} />
            ))}
            <Chip label="Other" active={otherBrand} onPress={() => setOtherBrand((o) => !o)} />
          </ChipRow>
          {otherBrand && <AddRow value={newBrand} onChange={setNewBrand} onAdd={addBrand} placeholder="Brand name" />}
        </>
      )}

      {eq === 'machine' && (
        <>
          <SectionTitle>Loading</SectionTitle>
          <ChipRow wrap>
            {(['pin', 'plate'] as const).map((l) => <Chip key={l} label={l === 'pin' ? 'Weight stack' : 'Plate'} active={loading === l} onPress={() => setForm((f) => {
              const ser = brands.flatMap((b) => b.series).find((x) => x.id === f.seriesId);
              const keep = !ser || !ser.loadType || ser.loadType === l;
              const keepMachine = station && station.load === l;
              return { ...f, machineLoad: l, addonPlatesKg: l !== 'pin' ? [] : f.addonPlatesKg, seriesId: keep ? f.seriesId : null, machineId: keepMachine ? f.machineId : null };
            })} />)}
          </ChipRow>
          <ToggleRow label="Assisted" sub="The weight helps you: logged as −kg, less help = progress." value={form.machineLoad === 'assisted'}
            onChange={(on) => set('machineLoad', on ? 'assisted' : 'pin')} />
        </>
      )}

      {supportsBrand(eq, form.variant) && brand && eq !== 'cable' && (
        <>
          <SectionTitle>Series</SectionTitle>
          <ChipRow wrap>
            {seriesFor(brand).map((x) => (
              <Chip key={x.id} label={x.name} active={form.seriesId === x.id}
                onPress={() => { setOtherSeries(false); setForm((f) => { const sid = f.seriesId === x.id ? null : x.id; return { ...f, seriesId: sid, machineId: station && sid && station.seriesId !== sid ? null : f.machineId }; }); }} />
            ))}
            <Chip label="Other" active={otherSeries} onPress={() => setOtherSeries((o) => !o)} />
          </ChipRow>
          {otherSeries && <AddRow value={newSeries} onChange={setNewSeries} onAdd={addSeries} placeholder={`${brand.name} series name`} />}
        </>
      )}

      {(eq === 'machine' || eq === 'cable' || eq === 'smith') && (
        <>
          <SectionTitle>{stationWord}</SectionTitle>
          <Pressable onPress={() => setPicking(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 14, paddingHorizontal: 16, paddingVertical: 14 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{station ? station.name : 'None'}</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                {station ? machineSummary(station) : `${plural(pickable.length, stationWord.toLowerCase())} at ${gym.name}`}
              </Text>
            </View>
            <Icon name="chevron" size={18} color={colors.textDim} />
          </Pressable>
          <MachineChooser visible={picking} onClose={() => setPicking(false)} title={`Choose a ${stationWord.toLowerCase()}`}
            machines={pickable} allMachines={stations} brands={brands} selected={form.machineId} onPick={(m) => { pickMachine(m); setPicking(false); }} />
        </>
      )}

      {supportsLaterality(eq) && (
        <>
          <SectionTitle>Laterality</SectionTitle>
          <ChipRow wrap>
            <Chip label="Bilateral" active={form.laterality === 'bilateral'} onPress={() => set('laterality', 'bilateral')} />
            <Chip label="Unilateral" active={form.laterality === 'unilateral'} onPress={() => set('laterality', 'unilateral')} />
          </ChipRow>
        </>
      )}

      <SectionTitle>Attachment</SectionTitle>
      <ChipRow wrap>
        {attachments.map((a) => (
          <Chip key={a} label={a} active={form.attachment === a} onPress={() => { setOtherAtt(null); set('attachment', form.attachment === a ? null : a); }} />
        ))}
        <Chip label={attachments.length ? 'Other' : '+ Add attachment'} active={otherAtt != null} onPress={() => setOtherAtt((o) => (o == null ? '' : null))} />
      </ChipRow>
      {otherAtt != null && (
        <AddRow value={otherAtt} onChange={setOtherAtt} placeholder="Attachment name, e.g. Rope" onAdd={() => {
          const v = otherAtt.trim();
          if (!v) return;
          // A new one is saved to that machine (or to the equipment's list) so it can be picked next time.
          if (!attachments.some((x) => x.toLowerCase() === v.toLowerCase())) {
            if (station) gyms.update(gym.id, { machines: gym.machines.map((m) => (m.id === station.id ? { ...m, attachments: [...(m.attachments ?? []), v] } : m)) });
            else gyms.update(gym.id, { attachmentsByEq: { ...gym.attachmentsByEq, [eq]: [...eqAttachments, v] } });
          }
          set('attachment', v);
          setOtherAtt(null);
        }} />
      )}

      {supportsPulleys(eq) && (
        <>
          <SectionTitle>Pulleys</SectionTitle>
          <ChipRow wrap>
            {pulleyOptions.map((n) => (
              <Chip key={n} label={String(n)} active={form.pulleys === n} onPress={() => set('pulleys', n)} />
            ))}
          </ChipRow>
        </>
      )}

      <SectionTitle>Rep range</SectionTitle>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <RepBox placeholder="4" value={form.repMin} onChange={(v) => setForm((f) => ({ ...f, repMin: v, repMax: v != null && f.repMax != null && f.repMax < v ? v : f.repMax }))} />
        <Text style={styles.dim}>to</Text>
        <RepBox placeholder="8" value={form.repMax} onChange={(v) => set('repMax', v)} />
        <Text style={[styles.dim, { flex: 1 }]}>reps · used when you add this exercise to a workout</Text>
      </View>

      <SectionTitle>Rest timer</SectionTitle>
      <ChipRow wrap>
        <Chip label={`Default (${mmss(form.laterality === 'unilateral' ? prefs.unilateralRest : profile.restSeconds)})`} active={form.restSeconds == null} onPress={() => set('restSeconds', null)} />
        {REST_OPTIONS.map((r) => <Chip key={r} label={mmss(r)} active={form.restSeconds === r} onPress={() => set('restSeconds', r)} />)}
      </ChipRow>

      <SectionTitle>Weights</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Text style={styles.dim}>Unit on the {station ? station.name : eq === 'machine' || eq === 'cable' ? 'machine' : 'equipment'} (converted to {unit} for you)</Text>
        <Segmented options={[{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lbs' }]} value={station ? station.unit : mu}
          onChange={(u) => { if (station) gyms.update(gym.id, { machines: gym.machines.map((m) => (m.id === station.id ? { ...m, unit: u } : m)) }); switchUnit(u); }} />
        {usesStack && !station && (
          <>
            <Text style={styles.dim}>The weight stack (every pin) belongs to a {stationWord.toLowerCase()} at {gym.name}. Pick one above, or add this one:</Text>
            <Button label={`Add “${form.name.trim() || stationWord}” to ${gym.name}`} variant="ghost" onPress={() => {
              const m = newMachine(form.name.trim() || stationWord, {
                kind: eq === 'cable' ? 'cable' : 'machine', load: 'pin', brandId: form.brandId, seriesId: eq === 'cable' ? null : form.seriesId,
                assisted: form.machineLoad === 'assisted', pulleys: eq === 'cable' ? Math.max(1, form.pulleys ?? 1) : undefined,
                unit: mu, miniPlatesKg: [...form.addonPlatesKg],
              });
              gyms.update(gym.id, { machines: [...gym.machines, m] });
              setForm((f) => ({ ...f, machineId: m.id }));
            }} />
          </>
        )}
        {!usesStack && !station && supportsAddonPlates(eq, form.machineLoad) && (
          <>
            <Text style={styles.dim}>Mini plates you can add (shown as extra buttons)</Text>
            <ChipRow wrap>
              {[...new Set([...(mu === 'lbs' ? [2.5, 5].map((lb) => Math.round(fromDisplay(lb, 'lbs') * 1000) / 1000) : [1.25, 2.5]), ...form.addonPlatesKg])].sort((x, y) => x - y).map((kg) => (
                <Chip key={kg} label={`+${fmt(toDisplay(kg, mu))} ${mu === 'lbs' ? 'lb' : 'kg'}`} active={form.addonPlatesKg.includes(kg)} onPress={() => toggleAddon(kg)} />
              ))}
              <Chip label="Custom" active={customPlate != null} onPress={() => setCustomPlate((c) => (c == null ? '' : null))} />
            </ChipRow>
            {customPlate != null && (
              <AddRow value={customPlate} onChange={setCustomPlate} placeholder={`Plate weight (${mu === 'lbs' ? 'lb' : 'kg'})`} onAdd={() => {
                const v = parseFloat(customPlate.replace(',', '.'));
                if (Number.isFinite(v) && v > 0) {
                  const kg = Math.round(fromDisplay(v, mu) * 1000) / 1000;
                  if (!form.addonPlatesKg.includes(kg)) toggleAddon(kg);
                }
                setCustomPlate(null);
              }} />
            )}
          </>
        )}
      </Card>
      {usesStack && station && <MachineStack gym={gym} id={station.id} />}

      <SectionTitle>Muscles</SectionTitle>
      <MusclePicker primary={form.primaryMuscle} secondary={form.secondaryMuscles}
        onChange={(p, sec) => setForm((f) => ({ ...f, primaryMuscle: p, secondaryMuscles: sec }))} />

      <SectionTitle>Notes</SectionTitle>
      <TextInput value={form.notes ?? ''} onChangeText={(v) => set('notes', v)} multiline
        placeholder="Seat height, grip, cues… shown every time you do this exercise" placeholderTextColor={colors.textDim}
        style={[inputStyle, { minHeight: 80, textAlignVertical: 'top' }]} />

      <View style={{ gap: 10, marginTop: 16 }}>
        <Button label={isNew ? 'Create exercise' : 'Save'} onPress={save} />
        {!isNew && onViewProgress && <Button label="View progress" variant="ghost" onPress={onViewProgress} />}
        {!isNew && onDuplicated && (
          <Button label="Duplicate" variant="ghost" onPress={async () => {
            const copy = await createExercise(db, { ...form, name: `${form.name.trim()} (copy)` });
            onDuplicated(copy);
          }} />
        )}
        {!isNew && <Button label="Delete exercise" variant="danger" onPress={remove} />}
      </View>
    </ScrollView>
  );
}

function RepBox({ value, onChange, placeholder }: { value: number | null; onChange: (v: number | null) => void; placeholder: string }) {
  return (
    <TextInput value={value == null ? '' : String(value)} keyboardType="number-pad" selectTextOnFocus placeholder={placeholder} placeholderTextColor={colors.textDim}
      onChangeText={(t) => { const v = parseInt(t, 10); onChange(Number.isFinite(v) && v > 0 ? Math.min(100, v) : null); }}
      style={[inputStyle, { width: 64, textAlign: 'center', fontWeight: '700' }]} />
  );
}

function AddRow({ value, onChange, onAdd, placeholder }: { value: string; onChange: (v: string) => void; onAdd: () => void; placeholder: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.textDim}
        style={[inputStyle, { flex: 1, paddingVertical: 8 }]} onSubmitEditing={onAdd} />
      <Chip label="Add" onPress={onAdd} />
    </View>
  );
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmt = (n: number) => String(Math.round(n * 100) / 100);
