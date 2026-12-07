import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import {
  BAR_TYPES, BAR_WEIGHTS_KG, CABLE_ATTACHMENTS, EQUIPMENT_LABEL, EQUIPMENT_SHOWN, WEIGHT_CATALOG, WEIGHT_LIST_EQ,
  type Equipment, type MachineLoad, type WeightListEq,
} from '../data/equipment';
import { DEFAULT_BUMPERS, DEFAULT_INVENTORY, type PlateStock } from '../domain/plates';
import { createBrand, createSeries, listBrands, type Brand, type Series } from '../repo/brands';
import { newMachine, type GymSetup, type Machine } from '../repo/prefs';
import { CommitInput } from './CommitInput';
import { showAlert } from './Dialog';
import { fromDisplay, toDisplay } from '../domain/units';
import { colors } from '../theme/colors';
import { useDataVersion } from './DataVersion';
import { BrandsEditor, ListEditor } from './EquipmentEditors';
import { NamePrompt } from './fitness/RoutineHeader';
import { useProfile } from './ProfileContext';
import { FieldRow, Group, Segmented, Step } from './SettingsUI';
import { CheckRow, OpenRow, Sheet } from './Sheet';
import { Button, Chip, ChipRow, inputStyle, styles } from './ui';
import { useGyms } from './useGyms';

const r2 = (n: number) => Math.round(n * 100) / 100;
const lower = (s: string) => s.trim().toLowerCase();

/** "Select all · Deselect all" links above a list of toggles. */
export function SelectAll({ all, none, onAll, onNone }: { all: boolean; none: boolean; onAll: () => void; onNone: () => void }) {
  const link = (label: string, off: boolean, onPress: () => void) => (
    <Pressable hitSlop={6} disabled={off} onPress={onPress}>
      <Text style={{ color: off ? colors.textDim : colors.text, fontWeight: '600', fontSize: 14, textDecorationLine: off ? 'none' : 'underline' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 18 }}>
      {link('Select all', all, onAll)}
      {link('Deselect all', none, onNone)}
    </View>
  );
}

/** Text field + white "Add" button, as the last row of a list. */
function AddRow({ placeholder, onAdd, numeric, unit }: { placeholder: string; onAdd: (text: string) => void; numeric?: boolean; unit?: string }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); setV(''); if (t) onAdd(t); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
      <TextInput value={v} onChangeText={setV} onSubmitEditing={add} placeholder={placeholder} placeholderTextColor={colors.textDim}
        keyboardType={numeric ? 'decimal-pad' : 'default'} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
      {!!unit && <Text style={styles.dim}>{unit}</Text>}
      <Pressable onPress={add} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
        <Text style={{ color: colors.bg, fontWeight: '700' }}>Add</Text>
      </Pressable>
    </View>
  );
}

// ───────────────────────── what each popup shows ─────────────────────────

type Kind = 'machine' | 'smith';
type Route =
  | { k: 'equipment' }
  | { k: 'bars' }
  | { k: 'weights'; eq: WeightListEq }
  | { k: 'attachments'; eq: Equipment }
  | { k: 'machines' }
  | { k: 'load'; load: MachineLoad }
  | { k: 'smith' }
  | { k: 'line'; kind: Kind; load: MachineLoad | null; brandId: string | null; seriesId: string | null }
  | { k: 'machine'; id: string }
  | { k: 'stack'; id: string }
  | { k: 'machineAtt'; id: string }
  | { k: 'brands' }
  | { k: 'plates' };

const WEIGHT_LABEL: Record<WeightListEq, string> = { dumbbell: 'Dumbbells', kettlebell: 'Kettlebells', medicine_ball: 'Medicine balls' };
const LOAD_LABEL: Record<MachineLoad, string> = { pin: 'Pin loaded', plate: 'Plate loaded', assisted: 'Assisted' };
const ATT_TITLE: Partial<Record<Equipment, string>> = { cable: 'Cables', other: 'Other equipment', machine: 'Attachments (all machines)', smith: 'Attachments (all smith machines)' };

/** Common machines to tick off per kind of loading (names only; add your own too). */
const MACHINE_CATALOG: Record<MachineLoad, string[]> = {
  pin: [
    'Leg Extension', 'Seated Leg Curl', 'Lying Leg Curl', 'Leg Press', 'Hip Abduction', 'Hip Adduction', 'Glute Kickback', 'Calf Raise',
    'Chest Press', 'Incline Chest Press', 'Pec Fly / Rear Delt', 'Shoulder Press', 'Lateral Raise', 'Lat Pulldown', 'Seated Row',
    'Pullover', 'Biceps Curl', 'Triceps Extension', 'Triceps Dip', 'Abdominal Crunch', 'Back Extension', 'Rotary Torso', 'Cable Crossover',
  ],
  plate: [
    'Leg Press', 'Hack Squat', 'Pendulum Squat', 'Belt Squat', 'V-Squat', 'Hip Thrust', 'Seated Calf Raise', 'Standing Calf Raise',
    'Leg Extension', 'Leg Curl', 'Chest Press', 'Incline Press', 'Decline Press', 'Shoulder Press', 'Lat Pulldown', 'Low Row',
    'High Row', 'Iso-Lateral Row', 'T-Bar Row', 'Shrug', 'Preacher Curl',
  ],
  assisted: ['Assisted Pull-up / Dip', 'Assisted Pull-up', 'Assisted Dip'],
};
const SMITH_CATALOG = ['Smith machine', 'Angled Smith machine', 'Counterbalanced Smith machine', 'Smith machine with rack'];

const kindOf = (m: Machine): Kind => m.kind ?? 'machine';
const stackSummary = (m: Machine) => {
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const s = [...m.stackKg].sort((a, b) => a - b);
  return s.length ? `${s.length} steps · ${r2(toDisplay(s[0], m.unit))}–${r2(toDisplay(s[s.length - 1], m.unit))} ${u}` : 'No stack yet';
};
function machineSummary(m: Machine) {
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const parts = kindOf(m) === 'smith'
    ? [m.baseKg != null ? `Bar ${r2(toDisplay(m.baseKg, m.unit))} ${u}` : 'Bar weight not set']
    : [m.load === 'plate' ? 'Plate loaded' : stackSummary(m)];
  const n = m.attachments?.length ?? 0;
  if (n) parts.push(`${n} ${n === 1 ? 'attachment' : 'attachments'}`);
  return parts.join(' · ');
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ───────────────────────── the gym page ─────────────────────────

/**
 * Everything about one gym, for Settings › Gyms › [gym]: one row per kind of
 * equipment; each opens a popup (sheet) to tick off what the gym has, with
 * drill-down for machines (Pin loaded › Aura › Leg Extension › Attachments / Pin stack).
 */
export function GymEditor({ gym }: { gym: GymSetup }) {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [path, setPath] = useState<Route[]>([]);
  const reloadBrands = useCallback(() => { listBrands(db).then(setBrands); }, [db]);
  useEffect(() => { reloadBrands(); }, [reloadBrands, version, path.length]);

  const has = (e: Equipment) => gym.equipment.includes(e);
  const push = (r: Route) => setPath((p) => [...p, r]);
  const back = () => setPath((p) => p.slice(0, -1));
  const close = () => setPath([]);

  const machines = gym.machines.filter((m) => kindOf(m) === 'machine');
  const smiths = gym.machines.filter((m) => kindOf(m) === 'smith');
  const att = (e: Equipment) => gym.attachmentsByEq[e]?.length ?? 0;
  const barNames = gym.barTypes;
  const platesSub = [plural(gym.plateInventory.filter((p) => p.pairs > 0).length, 'plate size'), plural(gym.bumperInventory.filter((p) => p.pairs > 0).length, 'bumper size')].join(' · ');

  const title = (r: Route): string => {
    switch (r.k) {
      case 'equipment': return 'Equipment';
      case 'bars': return 'Barbells';
      case 'weights': return WEIGHT_LABEL[r.eq];
      case 'attachments': return ATT_TITLE[r.eq] ?? 'Attachments';
      case 'machines': return 'Machines';
      case 'load': return LOAD_LABEL[r.load];
      case 'smith': return 'Smith machines';
      case 'line': {
        const b = brands.find((x) => x.id === r.brandId);
        return b?.series.find((x) => x.id === r.seriesId)?.name ?? b?.name ?? 'No brand';
      }
      case 'machine': return gym.machines.find((m) => m.id === r.id)?.name ?? 'Machine';
      case 'stack': return 'Pin stack';
      case 'machineAtt': return 'Attachments';
      case 'brands': return 'Brands & series';
      case 'plates': return 'Plates';
    }
  };
  const top = path[path.length - 1];

  return (
    <>
      <Text style={styles.section}>Equipment</Text>
      <Group footer="Tap a row to open it and tick off what this gym has.">
        <OpenRow title="Equipment" sub={EQUIPMENT_SHOWN.filter(has).map((e) => EQUIPMENT_LABEL[e]).join(', ') || 'Nothing selected'} onPress={() => push({ k: 'equipment' })} />
        {has('barbell') && <OpenRow title="Barbells" sub={barNames.length ? `${plural(barNames.length, 'bar')} · ${barNames.slice(0, 3).join(', ')}${barNames.length > 3 ? '…' : ''}` : 'No bars selected'} onPress={() => push({ k: 'bars' })} />}
        {WEIGHT_LIST_EQ.filter(has).map((e) => {
          const l = [...(gym.weightLists[e] ?? [])].sort((a, b) => a - b);
          return <OpenRow key={e} title={WEIGHT_LABEL[e]} sub={l.length ? `${plural(l.length, 'weight')} · ${l[0]}–${l[l.length - 1]} kg` : 'No weights selected'} onPress={() => push({ k: 'weights', eq: e })} />;
        })}
        {has('cable') && <OpenRow title="Cables" sub={plural(att('cable'), 'attachment')} onPress={() => push({ k: 'attachments', eq: 'cable' })} />}
        {has('machine') && <OpenRow title="Machines" sub={machines.length ? `${plural(machines.length, 'machine')} · ${machines.filter((m) => m.load === 'pin').length} pin, ${machines.filter((m) => m.load === 'plate').length} plate` : 'No machines yet'} onPress={() => push({ k: 'machines' })} />}
        {has('smith') && <OpenRow title="Smith machines" sub={smiths.length ? smiths.map((m) => m.name).join(', ') : 'None yet'} onPress={() => push({ k: 'smith' })} />}
        {(has('barbell') || has('smith') || has('machine') || has('plate')) && <OpenRow title="Plates" sub={platesSub} onPress={() => push({ k: 'plates' })} />}
        {has('other') && <OpenRow title="Other equipment" sub={plural(att('other'), 'attachment')} onPress={() => push({ k: 'attachments', eq: 'other' })} />}
      </Group>

      <Sheet visible={!!top} title={top ? title(top) : ''} crumb={path.slice(0, -1).map(title).join(' › ')} onBack={path.length > 1 ? back : undefined} onClose={close}>
        {top && <SheetBody route={top} gym={gym} brands={brands} reloadBrands={reloadBrands} push={push} back={back} />}
      </Sheet>
    </>
  );
}

function SheetBody({ route: r, gym, brands, reloadBrands, push, back }: {
  route: Route; gym: GymSetup; brands: Brand[]; reloadBrands: () => void; push: (r: Route) => void; back: () => void;
}) {
  switch (r.k) {
    case 'equipment': return <EquipmentList gym={gym} />;
    case 'bars': return <BarsList gym={gym} push={push} />;
    case 'weights': return <WeightsList gym={gym} eq={r.eq} push={push} />;
    case 'attachments': return <AttachmentsList gym={gym} eq={r.eq} />;
    case 'machines': return <MachinesRoot gym={gym} push={push} />;
    case 'load': return <Lines gym={gym} kind="machine" load={r.load} brands={brands} reloadBrands={reloadBrands} push={push} />;
    case 'smith': return <Lines gym={gym} kind="smith" load={null} brands={brands} reloadBrands={reloadBrands} push={push} />;
    case 'line': return <LineMachines gym={gym} line={r} brands={brands} push={push} />;
    case 'machine': return <MachinePage gym={gym} id={r.id} brands={brands} push={push} back={back} />;
    case 'stack': return <MachineStack gym={gym} id={r.id} />;
    case 'machineAtt': return <MachineAttachments gym={gym} id={r.id} />;
    case 'brands': return <BrandsEditor />;
    case 'plates': return <GymPlates gym={gym} />;
  }
}

// ───────────────────────── Equipment ─────────────────────────

/** Which equipment types this gym has, as a checklist. */
export function EquipmentList({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  const toggle = (e: Equipment) => {
    const on = gym.equipment.includes(e);
    const att = { ...gym.attachmentsByEq };
    if (!on && e === 'cable' && !att.cable?.length) att.cable = CABLE_ATTACHMENTS.filter((a) => a !== 'No attachment');
    update(gym.id, { equipment: on ? gym.equipment.filter((x) => x !== e) : [...gym.equipment, e], attachmentsByEq: att });
  };
  return (
    <>
      <SelectAll all={EQUIPMENT_SHOWN.every((e) => gym.equipment.includes(e))} none={!gym.equipment.some((e) => e !== 'band')}
        onAll={() => update(gym.id, { equipment: [...new Set([...gym.equipment, ...EQUIPMENT_SHOWN])] })}
        onNone={() => update(gym.id, { equipment: [] })} />
      <Group footer="Equipment that is ticked gets its own row on the gym page.">
        {EQUIPMENT_SHOWN.map((e) => <CheckRow key={e} title={EQUIPMENT_LABEL[e]} checked={gym.equipment.includes(e)} onToggle={() => toggle(e)} />)}
      </Group>
    </>
  );
}

// ───────────────────────── Barbells ─────────────────────────

/** Bars at this gym: tick the ones it has, each with its empty weight; attachments below. */
function BarsList({ gym, push }: { gym: GymSetup; push: (r: Route) => void }) {
  const { update } = useGyms();
  const { profile } = useProfile();
  const unit = profile.unit;
  const u = unit === 'lbs' ? 'lb' : 'kg';
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState({ name: '', kg: '' });
  const shown = (v: number | undefined) => (v == null ? '' : String(r2(toDisplay(v, unit))));
  const parse = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) && v >= 0 ? Math.round(fromDisplay(v, unit) * 1000) / 1000 : null; };
  const custom = [...new Set([...gym.barTypes, ...Object.keys(gym.barWeights)])].filter((b) => !(BAR_TYPES as readonly string[]).includes(b));
  const all = [...custom, ...BAR_TYPES];
  const weightOf = (b: string) => gym.barWeights[b] ?? BAR_WEIGHTS_KG[b];
  const toggle = (b: string) => update(gym.id, {
    barTypes: gym.barTypes.includes(b) ? gym.barTypes.filter((x) => x !== b) : [...gym.barTypes, b],
    barWeights: gym.barWeights[b] == null && BAR_WEIGHTS_KG[b] != null ? { ...gym.barWeights, [b]: BAR_WEIGHTS_KG[b] } : gym.barWeights,
  });
  const add = () => {
    const n = adding.name.trim(); const w = parse(adding.kg);
    setAdding({ name: '', kg: '' });
    if (!n || all.some((x) => lower(x) === lower(n))) return;
    update(gym.id, { barTypes: [...gym.barTypes, n], barWeights: { ...gym.barWeights, ...(w != null ? { [n]: w } : {}) } });
  };
  const inp = { color: colors.text, fontSize: 17, paddingVertical: 8 };
  return (
    <>
      <SelectAll all={all.every((b) => gym.barTypes.includes(b))} none={!gym.barTypes.length}
        onAll={() => update(gym.id, { barTypes: all, barWeights: { ...Object.fromEntries(all.map((b) => [b, weightOf(b) ?? 20])), ...gym.barWeights } })}
        onNone={() => update(gym.id, { barTypes: [] })} />
      <Group footer={`Base weight is the empty bar (${u}). The plate loader counts the bar plus the plates.`}>
        {all.map((b) => {
          const w = weightOf(b);
          const isCustom = !(BAR_TYPES as readonly string[]).includes(b);
          return (
            <CheckRow key={b} title={b} sub={w != null ? `${r2(toDisplay(w, unit))} ${u}` : 'Weight not set'} link={editing === b ? 'Close' : 'Edit weight'}
              onLink={() => setEditing(editing === b ? null : b)} checked={gym.barTypes.includes(b)} onToggle={() => toggle(b)}>
              {editing === b && (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.dim, { flex: 1 }]}>Base weight</Text>
                    <CommitInput initial={shown(w)} keyboardType="decimal-pad" placeholder={u} autoFocus
                      style={[inputStyle, { width: 96, textAlign: 'right', paddingVertical: 8 }]}
                      onCommit={(t) => { const v = parse(t); if (v != null) update(gym.id, { barWeights: { ...gym.barWeights, [b]: v } }); }} />
                    <Text style={styles.dim}>{u}</Text>
                  </View>
                  {isCustom && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={[styles.dim, { flex: 1 }]}>Name</Text>
                      <CommitInput initial={b} style={[inputStyle, { width: 180, paddingVertical: 8 }]} onCommit={(t) => {
                        const v = t.trim(); if (!v || v === b || all.includes(v)) return;
                        const { [b]: bw, ...rest } = gym.barWeights;
                        update(gym.id, { barTypes: gym.barTypes.map((x) => (x === b ? v : x)), barWeights: bw != null ? { ...rest, [v]: bw } : rest });
                        setEditing(v);
                      }} />
                    </View>
                  )}
                  {isCustom && (
                    <Pressable onPress={() => { const { [b]: _w, ...rest } = gym.barWeights; update(gym.id, { barTypes: gym.barTypes.filter((x) => x !== b), barWeights: rest }); setEditing(null); }}>
                      <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove {b}</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </CheckRow>
          );
        })}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          <TextInput value={adding.name} onChangeText={(name) => setAdding((a) => ({ ...a, name }))} placeholder="Add a bar type" placeholderTextColor={colors.textDim} style={[inp, { flex: 1, minWidth: 0 }]} />
          <TextInput value={adding.kg} onChangeText={(kg) => setAdding((a) => ({ ...a, kg }))} onSubmitEditing={add} keyboardType="decimal-pad" placeholder={u}
            placeholderTextColor={colors.textDim} style={[inp, { width: 56, textAlign: 'right' }]} />
          <Pressable onPress={add} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
            <Text style={{ color: colors.bg, fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>
      </Group>
      <Group>
        <OpenRow title="Attachments" sub={(gym.attachmentsByEq.barbell ?? []).join(', ') || 'Wrist wraps, straps, landmine…'} onPress={() => push({ k: 'attachments', eq: 'barbell' })} />
      </Group>
    </>
  );
}

// ───────────────────────── Dumbbells / kettlebells / medicine balls ─────────────────────────

/** Sizes this gym has, as a checklist of every common size plus your own. */
function WeightsList({ gym, eq, push }: { gym: GymSetup; eq: WeightListEq; push: (r: Route) => void }) {
  const { update } = useGyms();
  const have = gym.weightLists[eq] ?? [];
  const all = [...new Set([...WEIGHT_CATALOG[eq], ...have])].sort((a, b) => a - b);
  const put = (list: number[]) => update(gym.id, { weightLists: { ...gym.weightLists, [eq]: [...new Set(list)].sort((a, b) => a - b) } });
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <SelectAll all={all.every((w) => have.includes(w))} none={!have.length} onAll={() => put(all)} onNone={() => put([])} />
        </View>
        <Text style={styles.dim}>{have.length} selected</Text>
      </View>
      <Group footer="Exercises step through these with − / + and show the nearest one you have.">
        {all.map((w) => <CheckRow key={w} title={`${w} kg`} checked={have.includes(w)} onToggle={() => put(have.includes(w) ? have.filter((x) => x !== w) : [...have, w])} />)}
        <AddRow placeholder="Add a weight" unit="kg" numeric onAdd={(t) => {
          const v = parseFloat(t.replace(',', '.'));
          if (Number.isFinite(v) && v > 0) put([...have, r2(v)]);
        }} />
      </Group>
      <Group>
        <OpenRow title="Attachments" sub={(gym.attachmentsByEq[eq] ?? []).join(', ') || 'None yet'} onPress={() => push({ k: 'attachments', eq })} />
      </Group>
    </>
  );
}

// ───────────────────────── Attachments ─────────────────────────

function AttachmentsList({ gym, eq }: { gym: GymSetup; eq: Equipment }) {
  const { update } = useGyms();
  const what = eq === 'barbell' ? 'bar' : EQUIPMENT_LABEL[eq].toLowerCase();
  return (
    <>
      <ListEditor items={gym.attachmentsByEq[eq] ?? []} placeholder={`Add a ${what} attachment`}
        onChange={(list) => update(gym.id, { attachmentsByEq: { ...gym.attachmentsByEq, [eq]: list } })} />
      <Text style={styles.dim}>
        {eq === 'machine' ? 'These show for every machine. Attachments of one machine are under that machine.'
          : eq === 'smith' ? 'These show for every smith machine. Attachments of one smith machine are under that machine.'
            : 'You pick one of these on an exercise. Leave it empty when there are none.'}
      </Text>
    </>
  );
}

// ───────────────────────── Machines ─────────────────────────

function MachinesRoot({ gym, push }: { gym: GymSetup; push: (r: Route) => void }) {
  const ms = gym.machines.filter((m) => kindOf(m) === 'machine');
  return (
    <>
      <Group>
        {(['pin', 'plate', 'assisted'] as const).map((l) => {
          const these = ms.filter((m) => m.load === l);
          return <OpenRow key={l} title={LOAD_LABEL[l]} sub={these.length ? `${plural(these.length, 'machine')} · ${these.slice(0, 3).map((m) => m.name).join(', ')}${these.length > 3 ? '…' : ''}` : 'No machines yet'}
            onPress={() => push({ k: 'load', load: l })} />;
        })}
      </Group>
      <Group>
        <OpenRow title="Attachments (all machines)" sub={(gym.attachmentsByEq.machine ?? []).join(', ') || 'None'} onPress={() => push({ k: 'attachments', eq: 'machine' })} />
        <OpenRow title="Brands & series" sub="Rename or delete brands, set pin / plate per series" onPress={() => push({ k: 'brands' })} />
      </Group>
    </>
  );
}

/**
 * Brands and their series (Aura, Ultra, Versa…) for one kind of loading, or for
 * smith machines. Tick what the gym has; "Machines" opens the machines in that line.
 */
function Lines({ gym, kind, load, brands, reloadBrands, push }: {
  gym: GymSetup; kind: Kind; load: MachineLoad | null; brands: Brand[]; reloadBrands: () => void; push: (r: Route) => void;
}) {
  const db = useSQLiteContext();
  const { update } = useGyms();
  const [seriesFor, setSeriesFor] = useState<Brand | null>(null);
  const inLine = (brandId: string | null, seriesId: string | null) => gym.machines.filter((m) =>
    kindOf(m) === kind && (kind === 'smith' || m.load === load) && m.brandId === brandId && m.seriesId === seriesId);
  // Smith machines: series without a loading type (pin/plate series are for machines), or that already have smith machines.
  const seriesOf = (b: Brand) => b.series.filter((s) => !s.loadType || (kind === 'machine' && s.loadType === load) || inLine(b.id, s.id).length > 0);
  const hasBrand = (b: Brand) => !gym.brandIds || gym.brandIds.includes(b.id);
  const hasSeries = (b: Brand, s: Series) => hasBrand(b) && (!gym.seriesIds || gym.seriesIds.includes(s.id));
  const allSeries = brands.flatMap((b) => b.series.map((s) => s.id));
  const toggleSeries = (b: Brand, s: Series) => {
    if (hasSeries(b, s)) { update(gym.id, { seriesIds: (gym.seriesIds ?? allSeries).filter((x) => x !== s.id) }); return; }
    // Turning on one series of a brand that was off: only that series, not the brand's others.
    let ids = gym.seriesIds ?? allSeries;
    if (!hasBrand(b)) ids = ids.filter((x) => !b.series.some((y) => y.id === x));
    update(gym.id, { brandIds: gym.brandIds && !gym.brandIds.includes(b.id) ? [...gym.brandIds, b.id] : gym.brandIds, seriesIds: [...new Set([...ids, s.id])] });
  };
  const toggleBrand = (b: Brand) => {
    const cur = gym.brandIds ?? brands.map((x) => x.id);
    update(gym.id, { brandIds: cur.includes(b.id) ? cur.filter((x) => x !== b.id) : [...cur, b.id] });
  };
  const open = (brandId: string | null, seriesId: string | null) => push({ k: 'line', kind, load, brandId, seriesId });
  const count = (brandId: string | null, seriesId: string | null) => plural(inLine(brandId, seriesId).length, kind === 'smith' ? 'smith machine' : 'machine');
  const noBrand = inLine(null, null);
  return (
    <>
      <Text style={styles.dim}>
        {kind === 'smith' ? 'Tick the brands and series of smith machines at this gym, then open one to add its smith machines.'
          : `Tick the ${LOAD_LABEL[load!].toLowerCase()} lines this gym has (e.g. Matrix Aura), then open one to tick its machines.`}
      </Text>
      {brands.map((b) => {
        const ss = seriesOf(b);
        return (
          <View key={b.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, color: colors.textDim, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, marginLeft: 16 }}>{b.name.toUpperCase()}</Text>
              <Pressable hitSlop={8} onPress={() => setSeriesFor(b)}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' }}>+ Add series</Text>
              </Pressable>
            </View>
            {ss.length > 0 && (
              <Group>
                {ss.map((s) => <CheckRow key={s.id} title={s.name} sub={`${b.name} · ${count(b.id, s.id)}`} link={kind === 'smith' ? 'Smith machines' : 'Machines'}
                  onLink={() => open(b.id, s.id)} checked={hasSeries(b, s)} onToggle={() => toggleSeries(b, s)} />)}
              </Group>
            )}
            {(b.series.length === 0 || kind === 'smith') && (
              <Group>
                <CheckRow title={b.name} sub={`${b.series.length ? 'Brand only' : 'No series'} · ${count(b.id, null)}`} link={kind === 'smith' ? 'Smith machines' : 'Machines'}
                  onLink={() => open(b.id, null)} checked={hasBrand(b)} onToggle={() => toggleBrand(b)} />
              </Group>
            )}
          </View>
        );
      })}
      <Group footer={noBrand.length ? undefined : 'Brands are shared by all gyms; ticking says which ones this gym has.'}>
        {noBrand.length > 0 && <OpenRow title="Without a brand" sub={noBrand.map((m) => m.name).join(', ')} onPress={() => open(null, null)} />}
        <AddRow placeholder="Add a brand, e.g. Matrix" onAdd={async (t) => { await createBrand(db, t); reloadBrands(); }} />
      </Group>
      {seriesFor && (
        <NamePrompt title={`New ${seriesFor.name} series`} initial="" placeholder={kind === 'smith' ? 'e.g. Magnum' : load === 'plate' ? 'e.g. Magnum' : 'e.g. Aura'} onClose={() => setSeriesFor(null)}
          onSubmit={async (name) => {
            const b = seriesFor;
            setSeriesFor(null);
            const id = await createSeries(db, b.id, name, kind === 'smith' ? null : load);
            // A new series is at this gym straight away.
            update(gym.id, {
              brandIds: gym.brandIds && !gym.brandIds.includes(b.id) ? [...gym.brandIds, b.id] : gym.brandIds,
              seriesIds: gym.seriesIds ? [...gym.seriesIds, id] : (gym.brandIds && !gym.brandIds.includes(b.id) ? [...allSeries.filter((x) => !b.series.some((y) => y.id === x)), id] : null),
            });
            reloadBrands();
          }} />
      )}
    </>
  );
}

/** Machines of one line (e.g. Matrix Aura, pin loaded): tick the ones the gym has. */
function LineMachines({ gym, line, brands, push }: { gym: GymSetup; line: Extract<Route, { k: 'line' }>; brands: Brand[]; push: (r: Route) => void }) {
  const { update } = useGyms();
  const { kind, load, brandId, seriesId } = line;
  const here = gym.machines.filter((m) => kindOf(m) === kind && (kind === 'smith' || m.load === load) && m.brandId === brandId && m.seriesId === seriesId);
  const catalog = (kind === 'smith' ? SMITH_CATALOG : MACHINE_CATALOG[load ?? 'pin']).filter((n) => !here.some((m) => lower(m.name) === lower(n)));
  const b = brands.find((x) => x.id === brandId);
  const lineName = [b?.name, b?.series.find((x) => x.id === seriesId)?.name].filter(Boolean).join(' ') || 'this gym';
  const add = (name: string, open?: boolean) => {
    const m = newMachine(name, kind === 'smith'
      ? { kind: 'smith', load: 'plate', stackKg: [], brandId, seriesId, baseKg: null }
      : { kind: 'machine', load: load ?? 'pin', brandId, seriesId, ...(load === 'plate' ? { stackKg: [] } : {}) });
    update(gym.id, { machines: [...gym.machines, m] });
    if (open) push({ k: 'machine', id: m.id });
  };
  const remove = (m: Machine) => showAlert(`Remove ${m.name}?`, `It is taken off ${gym.name} with its settings. Exercises on it keep their history.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, { machines: gym.machines.filter((x) => x.id !== m.id) }) },
  ]);
  return (
    <>
      <Text style={styles.dim}>Tick the {kind === 'smith' ? 'smith machines' : 'machines'} {lineName} has here. Tap Set up for {kind === 'smith' ? 'the bar weight and attachments' : load === 'plate' ? 'attachments' : 'attachments and the pin stack'}.</Text>
      <Group>
        {here.map((m) => <CheckRow key={m.id} title={m.name} sub={machineSummary(m)} link="Set up" onLink={() => push({ k: 'machine', id: m.id })} checked onToggle={() => remove(m)} />)}
        {catalog.map((n) => <CheckRow key={n} title={n} checked={false} onToggle={() => add(n)} />)}
        <AddRow placeholder={kind === 'smith' ? 'Add a smith machine' : 'Add a machine, e.g. Leg Extension'} onAdd={(t) => {
          const hit = here.find((m) => lower(m.name) === lower(t));
          if (hit) push({ k: 'machine', id: hit.id }); else add(t, true);
        }} />
      </Group>
    </>
  );
}

/** One machine: name, brand, type, unit (smith: bar weight) and rows to its attachments and pin stack. */
function MachinePage({ gym, id, brands, push, back }: { gym: GymSetup; id: string; brands: Brand[]; push: (r: Route) => void; back: () => void }) {
  const { update } = useGyms();
  const m = gym.machines.find((x) => x.id === id);
  if (!m) return <Text style={styles.dim}>This machine was removed.</Text>;
  const put = (p: Partial<Machine>) => update(gym.id, { machines: gym.machines.map((x) => (x.id === m.id ? { ...x, ...p } : x)) });
  const smith = kindOf(m) === 'smith';
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const brand = brands.find((b) => b.id === m.brandId);
  const gymBrands = brands.filter((b) => !gym.brandIds || gym.brandIds.includes(b.id) || b.id === m.brandId);
  return (
    <>
      <Group>
        <FieldRow label="Name">
          <CommitInput initial={m.name} onCommit={(t) => { const v = t.trim(); if (v) put({ name: v }); }}
            style={{ color: colors.text, fontSize: 17, textAlign: 'right', minWidth: 160 }} />
        </FieldRow>
        {smith && (
          <FieldRow label="Bar weight">
            <CommitInput initial={m.baseKg == null ? '' : String(r2(toDisplay(m.baseKg, m.unit)))} keyboardType="decimal-pad" placeholder="e.g. 15" placeholderTextColor={colors.textDim}
              style={{ color: colors.text, fontSize: 17, textAlign: 'right', width: 72 }}
              onCommit={(t) => { const v = parseFloat(t.replace(',', '.')); put({ baseKg: Number.isFinite(v) && v >= 0 ? r2(fromDisplay(v, m.unit) * 1000) / 1000 : null }); }} />
            <Text style={styles.dim}>{u}</Text>
          </FieldRow>
        )}
      </Group>
      {smith && <Text style={[styles.dim, { marginTop: -8 }]}>Base weight of the empty bar; the plate loader counts it plus the plates.</Text>}
      <Group>
        <OpenRow title="Attachments" sub={[...(gym.attachmentsByEq[smith ? 'smith' : 'machine'] ?? []), ...(m.attachments ?? [])].join(', ') || 'None yet'} onPress={() => push({ k: 'machineAtt', id: m.id })} />
        {!smith && m.load !== 'plate' && <OpenRow title="Set up pin stack" sub={`${stackSummary(m)}${m.miniPlatesKg.length ? ` · ${plural(m.miniPlatesKg.length, 'mini plate')}` : ''}`} onPress={() => push({ k: 'stack', id: m.id })} />}
      </Group>
      {!smith && (
        <>
          <Text style={styles.section}>Type</Text>
          <Segmented options={[{ label: 'Pin', value: 'pin' }, { label: 'Plate', value: 'plate' }, { label: 'Assisted', value: 'assisted' }]} value={m.load} onChange={(load) => put({ load })} />
        </>
      )}
      <Text style={styles.section}>Unit</Text>
      <Segmented options={[{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lbs' }]} value={m.unit} onChange={(unit) => put({ unit })} />
      <Text style={styles.section}>Brand</Text>
      <ChipRow wrap>
        <Chip label="None" active={!m.brandId} onPress={() => put({ brandId: null, seriesId: null })} />
        {gymBrands.map((b) => <Chip key={b.id} label={b.name} active={b.id === m.brandId} onPress={() => put({ brandId: b.id, seriesId: null })} />)}
      </ChipRow>
      {brand && brand.series.length > 0 && (
        <ChipRow wrap>
          {brand.series.filter((x) => !gym.seriesIds || gym.seriesIds.includes(x.id) || x.id === m.seriesId).map((x) => (
            <Chip key={x.id} label={x.name} active={x.id === m.seriesId} onPress={() => put({ seriesId: x.id === m.seriesId ? null : x.id })} />
          ))}
        </ChipRow>
      )}
      <Button label={`Remove ${m.name}`} variant="danger" onPress={() => showAlert(`Remove ${m.name}?`, `It is taken off ${gym.name} with its settings.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => { back(); update(gym.id, { machines: gym.machines.filter((x) => x.id !== m.id) }); } },
      ])} />
    </>
  );
}

function MachineAttachments({ gym, id }: { gym: GymSetup; id: string }) {
  const { update } = useGyms();
  const m = gym.machines.find((x) => x.id === id);
  if (!m) return <Text style={styles.dim}>This machine was removed.</Text>;
  const eq: Equipment = kindOf(m) === 'smith' ? 'smith' : 'machine';
  const general = gym.attachmentsByEq[eq] ?? [];
  return (
    <>
      <ListEditor items={m.attachments ?? []} placeholder={`Add a ${m.name} attachment`}
        onChange={(attachments) => update(gym.id, { machines: gym.machines.map((x) => (x.id === m.id ? { ...x, attachments } : x)) })} />
      <Text style={styles.dim}>
        {general.length ? `Every ${eq === 'smith' ? 'smith machine' : 'machine'} also has: ${general.join(', ')}.` : 'Only this machine has these; you pick one on an exercise that uses it.'}
      </Text>
    </>
  );
}

/** Pin stack of a machine: every step, a generator and mini plates. */
function MachineStack({ gym, id }: { gym: GymSetup; id: string }) {
  const { update } = useGyms();
  const [gen, setGen] = useState({ start: '5', step: '5', end: '105' });
  const machine = gym.machines.find((x) => x.id === id);
  if (!machine) return <Text style={styles.dim}>This machine was removed.</Text>;
  const put = (p: Partial<Machine>) => update(gym.id, { machines: gym.machines.map((x) => (x.id === machine.id ? { ...x, ...p } : x)) });
  const u = machine.unit;
  const ul = u === 'lbs' ? 'lb' : 'kg';
  const show = (kg: number) => r2(toDisplay(kg, u));
  const toKg = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) && v > 0 ? r2(fromDisplay(v, u) * 1000) / 1000 : null; };
  const sorted = [...machine.stackKg].sort((a, b) => a - b);
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={styles.dim}>Generate</Text>
        {(['start', 'step', 'end'] as const).map((k) => (
          <TextInput key={k} value={gen[k]} onChangeText={(v) => setGen((g) => ({ ...g, [k]: v }))} keyboardType="decimal-pad"
            placeholder={k} placeholderTextColor={colors.textDim} style={[inputStyle, { flex: 1, minWidth: 0, paddingVertical: 8, textAlign: 'center' }]} />
        ))}
        <Pressable onPress={() => {
          const a = toKg(gen.start), st = toKg(gen.step), e = toKg(gen.end);
          if (a == null || st == null || e == null || e < a) return;
          const out: number[] = [];
          for (let w = a; w <= e + 1e-6 && out.length < 200; w = r2(w + st)) out.push(r2(w));
          put({ stackKg: out });
        }} style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
          <Text style={{ color: colors.bg, fontWeight: '700' }}>Go</Text>
        </Pressable>
      </View>
      <Text style={[styles.dim, { fontSize: 12, marginTop: -8 }]}>First weight, step and last weight ({ul}); replaces the list below.</Text>
      <Group footer={`Every weight on the stack (${ul}), light to heavy. Weights you log snap to these steps.`}>
        {sorted.map((kg, i) => (
          <FieldRow key={`${kg}-${i}`} label={`${show(kg)} ${ul}`}>
            <Pressable onPress={() => put({ stackKg: sorted.filter((_, j) => j !== i) })} hitSlop={8}>
              <Text style={{ color: colors.danger, fontWeight: '800' }}>✕</Text>
            </Pressable>
          </FieldRow>
        ))}
        <AddRow placeholder="Add a step" unit={ul} numeric onAdd={(t) => { const kg = toKg(t); if (kg != null && !sorted.includes(kg)) put({ stackKg: [...sorted, kg].sort((a, b) => a - b) }); }} />
      </Group>
      <Text style={styles.section}>Mini plates</Text>
      <ChipRow wrap>
        {[...new Set([...(u === 'lbs' ? [2.5, 5].map((lb) => r2(fromDisplay(lb, 'lbs') * 1000) / 1000) : [1.25, 2.5]), ...machine.miniPlatesKg])].sort((a, b) => a - b).map((kg) => (
          <Chip key={kg} label={`+${show(kg)} ${ul}`} active={machine.miniPlatesKg.includes(kg)}
            onPress={() => put({ miniPlatesKg: machine.miniPlatesKg.includes(kg) ? machine.miniPlatesKg.filter((x) => x !== kg) : [...machine.miniPlatesKg, kg] })} />
        ))}
      </ChipRow>
    </>
  );
}

// ───────────────────────── Plates ─────────────────────────

/** Plates at this gym (pairs): normal plates and bumper plates, as separate lists. */
export function GymPlates({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  return (
    <>
      <PlateStockEditor list={gym.plateInventory} onChange={(plateInventory) => update(gym.id, { plateInventory })}
        footer="Pairs of plates (one for each side). The plate loader only uses these." />
      <Button label="Reset plates to a standard set" variant="ghost" onPress={() => update(gym.id, { plateInventory: DEFAULT_INVENTORY.map((p) => ({ ...p })) })} />
      <Text style={[styles.text, { fontWeight: '700', marginTop: 8 }]}>Bumper plates</Text>
      <PlateStockEditor list={gym.bumperInventory} onChange={(bumperInventory) => update(gym.id, { bumperInventory })}
        footer="Rubber bumpers (pairs). Turn on Bumpers in the plate loader to load these first." />
      <Button label="Reset bumpers to a standard set" variant="ghost" onPress={() => update(gym.id, { bumperInventory: DEFAULT_BUMPERS.map((p) => ({ ...p })) })} />
    </>
  );
}

function PlateStockEditor({ list, onChange, footer }: { list: PlateStock[]; onChange: (l: PlateStock[]) => void; footer: string }) {
  const sorted = [...list].sort((a, b) => b.kg - a.kg);
  const put = (kg: number, pairs: number) => onChange(list.map((p) => (p.kg === kg ? { ...p, pairs: Math.max(0, pairs) } : p)));
  return (
    <Group footer={footer}>
      {sorted.map((p) => (
        <FieldRow key={p.kg} label={`${p.kg} kg`}>
          <Step label="−" onPress={() => put(p.kg, p.pairs - 1)} />
          <Text style={{ color: p.pairs ? colors.text : colors.textDim, fontSize: 17, fontWeight: '700', width: 64, textAlign: 'center' }}>{p.pairs} {p.pairs === 1 ? 'pair' : 'pairs'}</Text>
          <Step label="+" onPress={() => put(p.kg, p.pairs + 1)} />
          <Pressable onPress={() => onChange(list.filter((x) => x.kg !== p.kg))} hitSlop={8} style={{ paddingLeft: 6 }}>
            <Text style={{ color: colors.danger, fontWeight: '800' }}>✕</Text>
          </Pressable>
        </FieldRow>
      ))}
      <AddRow placeholder="Add a plate size, e.g. 0.5" unit="kg" numeric onAdd={(t) => {
        const v = parseFloat(t.replace(',', '.'));
        if (!Number.isFinite(v) || v <= 0 || list.some((p) => p.kg === v)) return;
        onChange([...list, { kg: r2(v), pairs: 1 }]);
      }} />
    </Group>
  );
}
