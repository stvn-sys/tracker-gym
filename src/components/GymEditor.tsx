import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import {
  BAR_WEIGHTS_KG, CABLE_ATTACHMENTS, PULLEY_OPTIONS, WEIGHT_LIST_SHOWN, EQUIPMENT_LABEL, EQUIPMENT_SHOWN, WEIGHT_CATALOG,
  type CustomEquipment, type Equipment, type WeightListEq,
} from '../data/equipment';
import { DEFAULT_BUMPERS, DEFAULT_INVENTORY, type PlateStock } from '../domain/plates';
import { createBrand, createSeries, listBrands, renameBrand, renameSeries, setSeriesLoad, type Brand, type Series, type SeriesLoad } from '../repo/brands';
import { gymHasBrand, gymHasSeries, newMachine, type GymSetup, type Machine } from '../repo/prefs';
import { usePrefs } from './Prefs';
import { newId } from '../domain/ids';
import { CommitInput } from './CommitInput';
import { showAlert } from './Dialog';
import { fromDisplay, toDisplay } from '../domain/units';
import { colors } from '../theme/colors';
import { useDataVersion } from './DataVersion';
import { BrandsEditor, ListEditor } from './EquipmentEditors';
import { NamePrompt } from './fitness/RoutineHeader';
import { Icon, type IconName } from './Icon';
import { useProfile } from './ProfileContext';
import { FieldRow, Group, Segmented, Step, ToggleRow } from './SettingsUI';
import { OpenRow, Sheet } from './Sheet';
import { Button, Chip, ChipRow, inputStyle, styles } from './ui';
import { useGyms } from './useGyms';

const r2 = (n: number) => Math.round(n * 100) / 100;
const lower = (s: string) => s.trim().toLowerCase();

/** Round icon button (pencil / trash) at the end of a row. */
function IconBtn({ name, onPress, label, danger }: { name: IconName; onPress: () => void; label: string; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityLabel={label}
      style={({ pressed }) => ({ width: 38, height: 38, borderRadius: colors.retro ? 0 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.border : colors.surfaceAlt })}>
      <Icon name={name} size={19} color={danger ? colors.danger : colors.text} />
    </Pressable>
  );
}

/**
 * Row of a gym list: name, a dim line under it, a pencil (edit) and a trash can (remove).
 * Tapping the name does the same as the pencil unless `onPress` says otherwise.
 */
function ItemRow({ title, sub, onPress, onEdit, onDelete, children }: {
  title: string; sub?: string; onPress?: () => void; onEdit?: () => void; onDelete?: () => void; children?: ReactNode;
}) {
  const tap = onPress ?? onEdit;
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable style={{ flex: 1, minWidth: 0, gap: 2 }} onPress={tap} disabled={!tap}>
          <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
          {!!sub && <Text style={{ color: colors.textDim, fontSize: 14 }} numberOfLines={2}>{sub}</Text>}
        </Pressable>
        {onEdit && <IconBtn name="pencil" label={`Edit ${title}`} onPress={onEdit} />}
        {onDelete && <IconBtn name="trash" label={`Remove ${title}`} danger onPress={onDelete} />}
      </View>
      {children}
    </View>
  );
}

/** Standard choices that are not in the list yet, as "+ name" chips. */
function AddChips({ title, items, onAdd }: { title: string; items: { key: string; label: string }[]; onAdd: (key: string) => void }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.textDim, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, marginLeft: 4 }}>{title.toUpperCase()}</Text>
      <ChipRow wrap>{items.map((i) => <Chip key={i.key} label={`+ ${i.label}`} onPress={() => onAdd(i.key)} />)}</ChipRow>
    </View>
  );
}

/** Text field + white "Add" button, as a row of a list. */
function AddRow({ placeholder, onAdd, numeric, unit }: { placeholder: string; onAdd: (text: string) => void; numeric?: boolean; unit?: string }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); setV(''); if (t) onAdd(t); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
      <TextInput value={v} onChangeText={setV} onSubmitEditing={add} placeholder={placeholder} placeholderTextColor={colors.textDim}
        keyboardType={numeric ? 'decimal-pad' : 'default'} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
      {!!unit && <Text style={styles.dim}>{unit}</Text>}
      <Pressable onPress={add} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
        <Text style={{ textTransform: 'uppercase', color: colors.bg, fontWeight: '700' }}>Add</Text>
      </Pressable>
    </View>
  );
}

/** A name/number prompt that a list opens for "edit". */
type Prompt = { title: string; initial: string; placeholder: string; numeric?: boolean; onSubmit: (v: string) => void };
function usePrompt() {
  const [p, setP] = useState<Prompt | null>(null);
  const node = p && (
    <NamePrompt title={p.title} initial={p.initial} placeholder={p.placeholder} numeric={p.numeric} onClose={() => setP(null)}
      onSubmit={(v) => { setP(null); p.onSubmit(v); }} />
  );
  return { ask: setP, node };
}

// ───────────────────────── what each popup shows ─────────────────────────

type Kind = 'machine' | 'smith' | 'cable';
type GymLoad = 'pin' | 'plate';
type Route =
  | { k: 'equipment' }
  | { k: 'bars' }
  | { k: 'weights'; eq: WeightListEq }
  | { k: 'attachments'; eq: Equipment }
  | { k: 'machines' }
  | { k: 'load'; load: GymLoad }
  | { k: 'cables' }
  | { k: 'smith' }
  | { k: 'line'; kind: Kind; load: GymLoad | null; brandId: string | null; seriesId: string | null }
  | { k: 'machine'; id: string }
  | { k: 'stack'; id: string }
  | { k: 'machineAtt'; id: string }
  | { k: 'brands' }
  | { k: 'plates' };

const WEIGHT_LABEL: Record<WeightListEq, string> = { dumbbell: 'Dumbbells', kettlebell: 'Kettlebells', medicine_ball: 'Medicine balls' };
const LOAD_LABEL: Record<GymLoad, string> = { pin: 'Weight stack', plate: 'Plate loaded' };
const ATT_TITLE: Partial<Record<Equipment, string>> = { cable: 'Cables', other: 'Other equipment', machine: 'Attachments (all machines)', smith: 'Attachments (every Smith)' };

/** The popup that sets up one kind of equipment (none for bodyweight). */
function routeFor(e: Equipment): Route | null {
  switch (e) {
    case 'barbell': return { k: 'bars' };
    case 'dumbbell': case 'kettlebell': case 'medicine_ball': return { k: 'weights', eq: e };
    case 'cable': return { k: 'cables' };
    case 'other': return { k: 'attachments', eq: e };
    case 'machine': return { k: 'machines' };
    case 'smith': return { k: 'smith' };
    case 'plate': return { k: 'plates' };
    default: return null;
  }
}

const kindOf = (m: Machine): Kind => m.kind ?? 'machine';
const stackSummary = (m: Machine) => {
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const s = [...m.stackKg].sort((a, b) => a - b);
  return s.length ? `${s.length} steps · ${r2(toDisplay(s[0], m.unit))}–${r2(toDisplay(s[s.length - 1], m.unit))} ${u}` : 'No stack yet';
};
export function machineSummary(m: Machine) {
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const parts = kindOf(m) === 'smith'
    ? [m.baseKg != null ? `Bar ${r2(toDisplay(m.baseKg, m.unit))} ${u} + plates` : 'Bar weight not set']
    : kindOf(m) === 'cable' ? [plural(m.pulleys ?? 1, 'pulley'), stackSummary(m)]
      : [...(m.assisted ? ['Assisted'] : []), m.load === 'plate' ? 'Plate loaded' : stackSummary(m)];
  const n = m.attachments?.length ?? 0;
  if (n) parts.push(`${n} ${n === 1 ? 'attachment' : 'attachments'}`);
  return parts.join(' · ');
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ───────────────────────── the gym page ─────────────────────────

/**
 * Everything about one gym, for Settings › Gyms › [gym]: one row per kind of
 * equipment; each opens a popup (sheet) listing what the gym has, with a pencil
 * and a trash can per row, and drill-down for machines
 * (Weight stack › Matrix Aura › Leg Extension › Attachments / Pin stack).
 */
export function GymEditor({ gym }: { gym: GymSetup }) {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [path, setPath] = useState<Route[]>([]);
  const [open, setOpen] = useState(false);
  const reloadBrands = useCallback(() => { listBrands(db).then(setBrands); }, [db]);
  useEffect(() => { reloadBrands(); }, [reloadBrands, version, path.length]);

  const has = (e: Equipment) => gym.equipment.includes(e);
  const push = (r: Route) => { setPath((p) => (open ? [...p, r] : [r])); setOpen(true); };
  const back = () => setPath((p) => p.slice(0, -1));
  // The sheet slides down first; its pages are cleared once it is gone.
  const close = () => setOpen(false);
  const onClosed = useCallback(() => setPath([]), []);

  const machines = gym.machines.filter((m) => kindOf(m) === 'machine');
  const smiths = gym.machines.filter((m) => kindOf(m) === 'smith');
  const cables = gym.machines.filter((m) => kindOf(m) === 'cable');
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
      case 'cables': return 'Cables';
      case 'smith': return 'Smith';
      case 'line': {
        const b = brands.find((x) => x.id === r.brandId);
        return b?.series.find((x) => x.id === r.seriesId)?.name ?? b?.name ?? 'No brand';
      }
      case 'machine': return gym.machines.find((m) => m.id === r.id)?.name ?? 'Machine';
      case 'stack': return 'Weight stack';
      case 'machineAtt': return 'Attachments';
      case 'brands': return 'Brands & series';
      case 'plates': return 'Plates';
    }
  };
  const top = path[path.length - 1];

  return (
    <>
      <Text style={styles.section}>Equipment</Text>
      <Group footer="Tap a row to see and change what this gym has.">
        <OpenRow title="Equipment" sub={EQUIPMENT_SHOWN.filter(has).map((e) => EQUIPMENT_LABEL[e]).join(', ') || 'Nothing yet'} onPress={() => push({ k: 'equipment' })} />
        {has('barbell') && <OpenRow title="Barbells" sub={barNames.length ? `${plural(barNames.length, 'bar')} · ${barNames.slice(0, 3).join(', ')}${barNames.length > 3 ? '…' : ''}` : 'No bars yet'} onPress={() => push({ k: 'bars' })} />}
        {WEIGHT_LIST_SHOWN.filter(has).map((e) => {
          const l = [...(gym.weightLists[e] ?? [])].sort((a, b) => a - b);
          return <OpenRow key={e} title={WEIGHT_LABEL[e]} sub={l.length ? `${plural(l.length, 'weight')} · ${l[0]}–${l[l.length - 1]} kg` : 'No weights yet'} onPress={() => push({ k: 'weights', eq: e })} />;
        })}
        {has('cable') && <OpenRow title="Cables" sub={`${cables.length ? plural(cables.length, 'station') : 'No stations yet'} · ${plural(att('cable'), 'attachment')}`} onPress={() => push({ k: 'cables' })} />}
        {has('machine') && <OpenRow title="Machines" sub={machines.length ? `${plural(machines.length, 'machine')} · ${machines.filter((m) => m.load === 'pin').length} stack, ${machines.filter((m) => m.load === 'plate').length} plate` : 'No machines yet'} onPress={() => push({ k: 'machines' })} />}
        {has('smith') && <OpenRow title="Smith" sub={smiths.length ? smiths.map((m) => m.name).join(', ') : 'None yet'} onPress={() => push({ k: 'smith' })} />}
        {(has('barbell') || has('smith') || has('machine') || has('plate')) && <OpenRow title="Plates" sub={platesSub} onPress={() => push({ k: 'plates' })} />}
        {has('other') && <OpenRow title="Other equipment" sub={plural(att('other'), 'attachment')} onPress={() => push({ k: 'attachments', eq: 'other' })} />}
      </Group>

      <Sheet visible={open && !!top} onClosed={onClosed} title={top ? title(top) : ''} crumb={path.slice(0, -1).map(title).join(' › ')} onBack={path.length > 1 ? back : undefined} onClose={close}>
        {top && <SheetBody route={top} gym={gym} brands={brands} reloadBrands={reloadBrands} push={push} back={back} />}
      </Sheet>
    </>
  );
}

function SheetBody({ route: r, gym, brands, reloadBrands, push, back }: {
  route: Route; gym: GymSetup; brands: Brand[]; reloadBrands: () => void; push: (r: Route) => void; back: () => void;
}) {
  switch (r.k) {
    case 'equipment': return <EquipmentList gym={gym} onOpen={push} />;
    case 'bars': return <BarsList gym={gym} push={push} />;
    case 'weights': return <WeightsList gym={gym} eq={r.eq} push={push} />;
    case 'attachments': return <AttachmentsList gym={gym} eq={r.eq} />;
    case 'machines': return <MachinesRoot gym={gym} push={push} />;
    case 'cables': return <Cables gym={gym} brands={brands} reloadBrands={reloadBrands} push={push} />;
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

/** The equipment types this gym has; pencil opens its setup, trash removes it, "+" chips add one back. */
export function EquipmentList({ gym, onOpen }: { gym: GymSetup; onOpen?: (r: Route) => void }) {
  const { update } = useGyms();
  const add = (e: Equipment) => {
    const att = { ...gym.attachmentsByEq };
    if (e === 'cable' && !att.cable?.length) att.cable = CABLE_ATTACHMENTS.filter((a) => a !== 'No attachment');
    update(gym.id, { equipment: [...gym.equipment, e], attachmentsByEq: att });
  };
  const shown = EQUIPMENT_SHOWN.filter((e) => gym.equipment.includes(e));
  return (
    <>
      <Group footer={shown.length ? 'Each type has its own row on the gym page.' : undefined}>
        {shown.map((e) => {
          const r = onOpen ? routeFor(e) : null;
          return <ItemRow key={e} title={EQUIPMENT_LABEL[e]} onEdit={r ? () => onOpen!(r) : undefined}
            onDelete={() => update(gym.id, { equipment: gym.equipment.filter((x) => x !== e) })} />;
        })}
        {!shown.length && <Text style={[styles.dim, { padding: 16 }]}>No equipment yet. Add it below.</Text>}
      </Group>
      <AddChips title="Add equipment" items={EQUIPMENT_SHOWN.filter((e) => !gym.equipment.includes(e)).map((e) => ({ key: e, label: EQUIPMENT_LABEL[e] }))} onAdd={(k) => add(k as Equipment)} />
      <CustomEquipmentList />
    </>
  );
}

/** Your own equipment types (Sled, Landmine…): rename, delete and with which gyms their exercises are shared. */
function CustomEquipmentList() {
  const { prefs, setPrefs } = usePrefs();
  const gyms = useGyms();
  const { ask, node } = usePrompt();
  const [editing, setEditing] = useState<string | null>(null);
  const list = prefs.customEquipment;
  const put = (id: string, p: Partial<CustomEquipment>) => setPrefs({ customEquipment: list.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const syncLabel = (c: CustomEquipment) => (c.sync === 'none' ? 'Not synced (each gym its own)' : c.sync === 'all' ? 'Synced with all gyms'
    : `Synced with ${gyms.list.filter((g) => (c.sync as string[]).includes(g.id)).map((g) => g.name).join(', ') || 'no gyms yet'}`);
  return (
    <>
      <Text style={styles.section}>Your equipment</Text>
      <Group footer="Synced: an exercise with this equipment is the same (setup and history) at those gyms.">
        {list.map((c) => (
          <ItemRow key={c.id} title={c.name} sub={syncLabel(c)} onEdit={() => setEditing(editing === c.id ? null : c.id)}
            onDelete={() => showAlert(`Remove ${c.name}?`, 'Exercises with it become "Other" and keep their history.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => setPrefs({ customEquipment: list.filter((x) => x.id !== c.id) }) },
            ])}>
            {editing === c.id && (
              <View style={{ gap: 10 }}>
                <Button label="Rename" variant="ghost" onPress={() => ask({ title: 'Rename equipment', initial: c.name, placeholder: 'Name', onSubmit: (v) => { if (v.trim()) put(c.id, { name: v.trim() }); } })} />
                <Segmented options={[{ label: 'Not synced', value: 'none' }, { label: 'All gyms', value: 'all' }, { label: 'Selected', value: 'some' }]}
                  value={c.sync === 'none' || c.sync === 'all' ? c.sync : 'some'}
                  onChange={(v) => put(c.id, { sync: v === 'some' ? (Array.isArray(c.sync) ? c.sync : []) : v })} />
                {Array.isArray(c.sync) && (
                  <ChipRow wrap>
                    {gyms.list.map((g) => {
                      const on = (c.sync as string[]).includes(g.id);
                      return <Chip key={g.id} label={g.name} active={on} onPress={() => put(c.id, { sync: on ? (c.sync as string[]).filter((x) => x !== g.id) : [...(c.sync as string[]), g.id] })} />;
                    })}
                  </ChipRow>
                )}
              </View>
            )}
          </ItemRow>
        ))}
        {!list.length && <Text style={[styles.dim, { padding: 16 }]}>Nothing yet. Add your own, e.g. Sled or Landmine.</Text>}
        <AddRow placeholder="Add equipment, e.g. Sled" onAdd={(t) => {
          if (list.some((c) => c.name.toLowerCase() === t.toLowerCase())) return;
          setPrefs({ customEquipment: [...list, { id: `ceq-${newId()}`, name: t, sync: 'none' }] });
        }} />
      </Group>
      {node}
    </>
  );
}

// ───────────────────────── Barbells ─────────────────────────

/** Bars at this gym, each with its empty (base) weight; attachments below. */
function BarsList({ gym, push }: { gym: GymSetup; push: (r: Route) => void }) {
  const { update } = useGyms();
  const { profile } = useProfile();
  const unit = profile.unit;
  const u = unit === 'lbs' ? 'lb' : 'kg';
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState({ name: '', kg: '' });
  const shown = (v: number | undefined) => (v == null ? '' : String(r2(toDisplay(v, unit))));
  const parse = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) && v >= 0 ? Math.round(fromDisplay(v, unit) * 1000) / 1000 : null; };
  const weightOf = (b: string) => gym.barWeights[b] ?? BAR_WEIGHTS_KG[b];
  const addBar = (n: string, w: number | null | undefined) => {
    if (!n || gym.barTypes.some((x) => lower(x) === lower(n))) return;
    update(gym.id, { barTypes: [...gym.barTypes, n], barWeights: { ...gym.barWeights, ...(w != null ? { [n]: w } : {}) } });
  };
  const add = () => { const n = adding.name.trim(); const w = parse(adding.kg); setAdding({ name: '', kg: '' }); addBar(n, w ?? BAR_WEIGHTS_KG[n]); };
  const inp = { color: colors.text, fontSize: 17, paddingVertical: 8 };
  return (
    <>
      <Group footer={`Base weight is the empty bar (${u}). The plate loader counts the bar plus the plates.`}>
        {gym.barTypes.map((b) => {
          const w = weightOf(b);
          return (
            <ItemRow key={b} title={b} sub={w != null ? `${r2(toDisplay(w, unit))} ${u}` : 'Weight not set'}
              onEdit={() => setEditing(editing === b ? null : b)} onDelete={() => { update(gym.id, { barTypes: gym.barTypes.filter((x) => x !== b) }); if (editing === b) setEditing(null); }}>
              {editing === b && (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.dim, { flex: 1 }]}>Name</Text>
                    <CommitInput initial={b} style={[inputStyle, { width: 180, paddingVertical: 8 }]} onCommit={(t) => {
                      const v = t.trim(); if (!v || v === b || gym.barTypes.includes(v)) return;
                      const { [b]: bw, ...rest } = gym.barWeights;
                      update(gym.id, { barTypes: gym.barTypes.map((x) => (x === b ? v : x)), barWeights: bw != null ? { ...rest, [v]: bw } : rest });
                      setEditing(v);
                    }} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.dim, { flex: 1 }]}>Base weight</Text>
                    <CommitInput initial={shown(w)} keyboardType="decimal-pad" placeholder={u}
                      style={[inputStyle, { width: 96, textAlign: 'right', paddingVertical: 8 }]}
                      onCommit={(t) => { const v = parse(t); if (v != null) update(gym.id, { barWeights: { ...gym.barWeights, [b]: v } }); }} />
                    <Text style={styles.dim}>{u}</Text>
                  </View>
                </View>
              )}
            </ItemRow>
          );
        })}
        {!gym.barTypes.length && <Text style={[styles.dim, { padding: 16 }]}>No bars yet. Add one below.</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          <TextInput value={adding.name} onChangeText={(name) => setAdding((a) => ({ ...a, name }))} placeholder="Add a bar" placeholderTextColor={colors.textDim} style={[inp, { flex: 1, minWidth: 0 }]} />
          <TextInput value={adding.kg} onChangeText={(kg) => setAdding((a) => ({ ...a, kg }))} onSubmitEditing={add} keyboardType="decimal-pad" placeholder={u}
            placeholderTextColor={colors.textDim} style={[inp, { width: 56, textAlign: 'right' }]} />
          <Pressable onPress={add} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.text }}>
            <Text style={{ textTransform: 'uppercase', color: colors.bg, fontWeight: '700' }}>Add</Text>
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

/** Sizes this gym has; pencil changes a size, trash removes it, "+" chips add common sizes. */
function WeightsList({ gym, eq, push }: { gym: GymSetup; eq: WeightListEq; push: (r: Route) => void }) {
  const { update } = useGyms();
  const { ask, node } = usePrompt();
  const have = [...(gym.weightLists[eq] ?? [])].sort((a, b) => a - b);
  const put = (list: number[]) => update(gym.id, { weightLists: { ...gym.weightLists, [eq]: [...new Set(list)].sort((a, b) => a - b) } });
  const num = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) && v > 0 ? r2(v) : null; };
  return (
    <>
      <Group footer="Exercises step through these with − / + and show the nearest one you have.">
        {have.map((w) => (
          <ItemRow key={w} title={`${w} kg`}
            onEdit={() => ask({ title: `Change ${w} kg`, initial: String(w), placeholder: 'kg', numeric: true, onSubmit: (t) => { const v = num(t); if (v != null) put([...have.filter((x) => x !== w), v]); } })}
            onDelete={() => put(have.filter((x) => x !== w))} />
        ))}
        {!have.length && <Text style={[styles.dim, { padding: 16 }]}>No weights yet. Add them below.</Text>}
        <AddRow placeholder="Add a weight" unit="kg" numeric onAdd={(t) => { const v = num(t); if (v != null) put([...have, v]); }} />
      </Group>
      <AddChips title="Common sizes" items={WEIGHT_CATALOG[eq].filter((w) => !have.includes(w)).map((w) => ({ key: String(w), label: `${w} kg` }))} onAdd={(k) => put([...have, Number(k)])} />
      <Group>
        <OpenRow title="Attachments" sub={(gym.attachmentsByEq[eq] ?? []).join(', ') || 'None yet'} onPress={() => push({ k: 'attachments', eq })} />
      </Group>
      {node}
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
          : eq === 'smith' ? 'These show for every Smith. Attachments of one Smith are under that Smith.'
            : 'You pick one of these on an exercise. Tap a name to rename it.'}
      </Text>
    </>
  );
}

// ───────────────────────── Cables ─────────────────────────

/**
 * Cable stations by brand (Matrix › Lat Pulldown, Functional Trainer…). You type brands and
 * stations yourself; each station is its own tower with its own pulleys and weight stack.
 */
function Cables({ gym, brands, reloadBrands, push }: { gym: GymSetup; brands: Brand[]; reloadBrands: () => void; push: (r: Route) => void }) {
  const db = useSQLiteContext();
  const { update } = useGyms();
  const { ask, node } = usePrompt();
  const stations = gym.machines.filter((m) => kindOf(m) === 'cable');
  const ids = gym.cableBrandIds ?? [];
  const shown = brands.filter((b) => ids.includes(b.id) || stations.some((m) => m.brandId === b.id));
  const noBrand = stations.filter((m) => !m.brandId || !brands.some((b) => b.id === m.brandId));
  const addStation = (brandId: string | null, name: string) => {
    const hit = stations.find((m) => m.brandId === brandId && lower(m.name) === lower(name));
    if (hit) { push({ k: 'machine', id: hit.id }); return; }
    update(gym.id, { machines: [...gym.machines, newMachine(name, { kind: 'cable', load: 'pin', brandId, pulleys: 1 })] });
  };
  const removeStation = (m: Machine) => showAlert(`Remove ${m.name}?`, `It is taken off ${gym.name} with its settings. Exercises on it keep their history.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, { machines: gym.machines.filter((x) => x.id !== m.id) }) },
  ]);
  const removeBrand = (b: Brand) => {
    const ms = stations.filter((m) => m.brandId === b.id);
    showAlert(`Remove ${b.name}?`, ms.length ? `${b.name} and its ${plural(ms.length, 'station')} are removed from the cables at ${gym.name}.` : `${b.name} is removed from the cables at ${gym.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, { cableBrandIds: ids.filter((x) => x !== b.id), machines: gym.machines.filter((m) => !ms.includes(m)) }) },
    ]);
  };
  const rows = (ms: Machine[]) => ms.map((m) => <ItemRow key={m.id} title={m.name} sub={machineSummary(m)} onEdit={() => push({ k: 'machine', id: m.id })} onDelete={() => removeStation(m)} />);
  return (
    <>
      <Text style={styles.dim}>Type the cable brands at {gym.name} (e.g. Matrix), then their stations (e.g. Lat Pulldown, Functional Trainer). Each station has its own pulleys and weight stack.</Text>
      {shown.map((b) => (
        <View key={b.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16 }}>
            <Text style={{ textTransform: 'uppercase', flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' }}>{b.name}</Text>
            <IconBtn name="pencil" label={`Rename ${b.name}`} onPress={() => ask({ title: 'Rename brand', initial: b.name, placeholder: 'Brand name',
              onSubmit: async (v) => { await renameBrand(db, b.id, v); reloadBrands(); } })} />
            <IconBtn name="trash" label={`Remove ${b.name}`} danger onPress={() => removeBrand(b)} />
          </View>
          <Group>
            {rows(stations.filter((m) => m.brandId === b.id))}
            <AddRow placeholder={`Add a ${b.name} station`} onAdd={(t) => addStation(b.id, t)} />
          </Group>
        </View>
      ))}
      {noBrand.length > 0 && (
        <>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', paddingLeft: 16 }}>Without a brand</Text>
          <Group>{rows(noBrand)}</Group>
        </>
      )}
      <Group>
        <AddRow placeholder="Add a brand, e.g. Matrix" onAdd={async (t) => {
          const hit = brands.find((b) => lower(b.name) === lower(t));
          const id = hit?.id ?? await createBrand(db, t);
          if (!ids.includes(id)) update(gym.id, { cableBrandIds: [...ids, id] });
          reloadBrands();
        }} />
      </Group>
      <Group>
        <OpenRow title="Attachments" sub={(gym.attachmentsByEq.cable ?? []).join(', ') || 'None yet'} onPress={() => push({ k: 'attachments', eq: 'cable' })} />
      </Group>
      {node}
    </>
  );
}

// ───────────────────────── Machines ─────────────────────────

function MachinesRoot({ gym, push }: { gym: GymSetup; push: (r: Route) => void }) {
  const ms = gym.machines.filter((m) => kindOf(m) === 'machine');
  return (
    <>
      <Group>
        {(['pin', 'plate'] as const).map((l) => {
          const these = ms.filter((m) => m.load === l);
          return <OpenRow key={l} title={LOAD_LABEL[l]} sub={these.length ? `${plural(these.length, 'machine')} · ${these.slice(0, 3).map((m) => m.name).join(', ')}${these.length > 3 ? '…' : ''}` : 'No machines yet'}
            onPress={() => push({ k: 'load', load: l })} />;
        })}
      </Group>
      <Group>
        <OpenRow title="Attachments (all machines)" sub={(gym.attachmentsByEq.machine ?? []).join(', ') || 'None'} onPress={() => push({ k: 'attachments', eq: 'machine' })} />
        <OpenRow title="Brands & series" sub="Every brand and series, at all gyms" onPress={() => push({ k: 'brands' })} />
      </Group>
    </>
  );
}

/**
 * Brands and their series (Aura, Ultra, Versa…) for one kind of loading, or for Smith.
 * You type them yourself; each row has a pencil (rename) and a trash can (remove from this gym).
 * Smith has its own series: pin / plate series don't show there and smith series don't show under machines.
 */
function Lines({ gym, kind, load, brands, reloadBrands, push }: {
  gym: GymSetup; kind: Kind; load: GymLoad | null; brands: Brand[]; reloadBrands: () => void; push: (r: Route) => void;
}) {
  const db = useSQLiteContext();
  const { update } = useGyms();
  const { ask, node } = usePrompt();
  const seriesLoad: SeriesLoad = kind === 'smith' ? 'smith' : load!;
  const inLine = (brandId: string | null, seriesId: string | null) => gym.machines.filter((m) =>
    kindOf(m) === kind && (kind === 'smith' || m.load === load) && m.brandId === brandId && m.seriesId === seriesId);
  const fits = (s: Series) => s.loadType === seriesLoad || (!s.loadType && kind === 'machine');
  const hasBrand = (b: Brand) => gymHasBrand(gym, b);
  const hasSeries = (s: Series) => gymHasSeries(gym, s.id);
  const seriesOf = (b: Brand) => b.series.filter((s) => (fits(s) && hasSeries(s)) || inLine(b.id, s.id).length > 0);
  const allSeries = brands.flatMap((b) => b.series.map((s) => s.id));
  const word = kind === 'smith' ? 'Smith' : 'machine';
  const count = (brandId: string | null, seriesId: string | null) => {
    const n = inLine(brandId, seriesId).length;
    return kind === 'smith' ? (n ? `${n} Smith` : 'No Smith yet') : plural(n, 'machine');
  };
  const open = (brandId: string | null, seriesId: string | null) => push({ k: 'line', kind, load, brandId, seriesId });
  /** Make sure the gym has this brand (and series), without turning on the brand's other series. */
  const include = (brandId: string, seriesId?: string) => {
    // Explicit lists ("all" no longer counts): what the gym has machines of, plus this one.
    let bids = gym.brandIds ?? brands.filter((b) => gymHasBrand(gym, b)).map((b) => b.id);
    let sids = gym.seriesIds ?? allSeries.filter((id) => gymHasSeries(gym, id));
    if (!bids.includes(brandId)) bids = [...bids, brandId];
    if (seriesId && !sids.includes(seriesId)) sids = [...sids, seriesId];
    update(gym.id, { brandIds: bids, seriesIds: sids });
  };
  const addSeries = async (b: Brand, name: string) => {
    const hit = b.series.find((s) => lower(s.name) === lower(name) && (s.loadType === seriesLoad || !s.loadType));
    let id = hit?.id;
    if (hit && !hit.loadType) await setSeriesLoad(db, hit.id, seriesLoad);
    if (!id) id = await createSeries(db, b.id, name, seriesLoad);
    include(b.id, id);
    reloadBrands();
  };
  const removeSeries = (b: Brand, s: Series) => {
    const ms = inLine(b.id, s.id);
    showAlert(`Remove ${b.name} ${s.name}?`, ms.length ? `Its ${count(b.id, s.id)} at ${gym.name} are removed too.` : `It is removed from ${gym.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, {
        seriesIds: (gym.seriesIds ?? allSeries.filter((id) => gymHasSeries(gym, id))).filter((x) => x !== s.id),
        machines: gym.machines.filter((m) => !ms.includes(m)),
      }) },
    ]);
  };
  const removeBrand = (b: Brand) => {
    const ms = gym.machines.filter((m) => m.brandId === b.id);
    showAlert(`Remove ${b.name}?`, ms.length ? `${b.name} and its ${plural(ms.length, 'machine')} are removed from ${gym.name}.` : `${b.name} is removed from ${gym.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, {
        brandIds: (gym.brandIds ?? brands.filter((x) => gymHasBrand(gym, x)).map((x) => x.id)).filter((x) => x !== b.id),
        machines: gym.machines.filter((m) => m.brandId !== b.id),
      }) },
    ]);
  };
  const shownBrands = brands.filter((b) => hasBrand(b) || gym.machines.some((m) => m.brandId === b.id && kindOf(m) === kind));
  const noBrand = inLine(null, null);
  return (
    <>
      <Text style={styles.dim}>
        {kind === 'smith' ? `Type the brands and series of the Smith at ${gym.name} (e.g. Matrix › XULT), then open a series to add its Smith.`
          : `Type the ${LOAD_LABEL[load!].toLowerCase()} brands and series at ${gym.name} (e.g. Matrix › Aura), then open a series to add its machines.`}
      </Text>
      {shownBrands.map((b) => {
        const ss = seriesOf(b);
        const loose = inLine(b.id, null);
        return (
          <View key={b.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16 }}>
              <Text style={{ textTransform: 'uppercase', flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' }}>{b.name}</Text>
              <IconBtn name="pencil" label={`Rename ${b.name}`} onPress={() => ask({ title: 'Rename brand', initial: b.name, placeholder: 'Brand name',
                onSubmit: async (v) => { await renameBrand(db, b.id, v); reloadBrands(); } })} />
              <IconBtn name="trash" label={`Remove ${b.name}`} danger onPress={() => removeBrand(b)} />
            </View>
            <Group>
              {ss.map((s) => (
                <ItemRow key={s.id} title={s.name} sub={count(b.id, s.id)} onPress={() => open(b.id, s.id)}
                  onEdit={() => ask({ title: `Rename ${b.name} ${s.name}`, initial: s.name, placeholder: 'Series name', onSubmit: async (v) => { await renameSeries(db, s.id, v); reloadBrands(); } })}
                  onDelete={() => removeSeries(b, s)} />
              ))}
              {(loose.length > 0 || !ss.length) && <OpenRow title={ss.length ? `${b.name} without a series` : `${b.name} ${kind === 'smith' ? 'Smith' : 'machines'}`} sub={count(b.id, null)} onPress={() => open(b.id, null)} />}
              <AddRow placeholder={`Add a ${b.name} series`} onAdd={(t) => addSeries(b, t)} />
            </Group>
          </View>
        );
      })}
      <Group>
        {noBrand.length > 0 && <OpenRow title="Without a brand" sub={noBrand.map((m) => m.name).join(', ')} onPress={() => open(null, null)} />}
        <AddRow placeholder="Add a brand, e.g. Matrix" onAdd={async (t) => { const id = await createBrand(db, t); include(id); reloadBrands(); }} />
      </Group>
      <Text style={[styles.dim, { fontSize: 12 }]}>Brand and series names are the same at every gym; removing one only takes it off {gym.name}. A {word} is added inside its series.</Text>
      {node}
    </>
  );
}

/** Machines of one line (e.g. Matrix Aura, pin loaded): the ones you typed, pencil to set up, trash to remove. */
function LineMachines({ gym, line, brands, push }: { gym: GymSetup; line: Extract<Route, { k: 'line' }>; brands: Brand[]; push: (r: Route) => void }) {
  const { update } = useGyms();
  const { kind, load, brandId, seriesId } = line;
  const here = gym.machines.filter((m) => kindOf(m) === kind && (kind === 'smith' || m.load === load) && m.brandId === brandId && m.seriesId === seriesId);
  const b = brands.find((x) => x.id === brandId);
  const lineName = [b?.name, b?.series.find((x) => x.id === seriesId)?.name].filter(Boolean).join(' ') || 'No brand';
  const add = (name: string) => {
    const hit = here.find((m) => lower(m.name) === lower(name));
    if (hit) { push({ k: 'machine', id: hit.id }); return; }
    const m = newMachine(name, kind === 'smith'
      ? { kind: 'smith', load: 'plate', stackKg: [], brandId, seriesId, baseKg: null }
      : { kind: 'machine', load: load ?? 'pin', brandId, seriesId, ...(load === 'plate' ? { stackKg: [] } : {}) });
    update(gym.id, { machines: [...gym.machines, m] });
  };
  const remove = (m: Machine) => showAlert(`Remove ${m.name}?`, `It is taken off ${gym.name} with its settings. Exercises on it keep their history.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => update(gym.id, { machines: gym.machines.filter((x) => x.id !== m.id) }) },
  ]);
  return (
    <>
      <Group>
        <AddRow placeholder={kind === 'smith' ? 'Add a Smith' : 'Add a machine, e.g. Leg Extension'} onAdd={add} />
      </Group>
      <Group>
        {here.map((m) => <ItemRow key={m.id} title={m.name} sub={machineSummary(m)} onEdit={() => push({ k: 'machine', id: m.id })} onDelete={() => remove(m)} />)}
        {!here.length && <Text style={[styles.dim, { padding: 16 }]}>No {kind === 'smith' ? 'Smith' : 'machines'} in {lineName} yet. Type one above.</Text>}
      </Group>
    </>
  );
}

function MachinePage({ gym, id, brands, push, back }: { gym: GymSetup; id: string; brands: Brand[]; push: (r: Route) => void; back: () => void }) {
  const { update } = useGyms();
  const m = gym.machines.find((x) => x.id === id);
  if (!m) return <Text style={styles.dim}>This machine was removed.</Text>;
  const put = (p: Partial<Machine>) => update(gym.id, { machines: gym.machines.map((x) => (x.id === m.id ? { ...x, ...p } : x)) });
  const smith = kindOf(m) === 'smith';
  const cable = kindOf(m) === 'cable';
  const attEq: Equipment = smith ? 'smith' : cable ? 'cable' : 'machine';
  const u = m.unit === 'lbs' ? 'lb' : 'kg';
  const brand = brands.find((b) => b.id === m.brandId);
  const gymBrands = brands.filter((b) => gymHasBrand(gym, b) || b.id === m.brandId);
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
        <OpenRow title="Attachments" sub={[...(gym.attachmentsByEq[attEq] ?? []), ...(m.attachments ?? [])].join(', ') || 'None yet'} onPress={() => push({ k: 'machineAtt', id: m.id })} />
        {!smith && m.load !== 'plate' && <OpenRow title="Set up weight stack" sub={`${stackSummary(m)}${m.miniPlatesKg.length ? ` · ${plural(m.miniPlatesKg.length, 'mini plate')}` : ''}`} onPress={() => push({ k: 'stack', id: m.id })} />}
      </Group>
      {cable && (
        <>
          <Text style={styles.section}>Pulleys</Text>
          <ChipRow>{PULLEY_OPTIONS.map((n) => <Chip key={n} label={String(n)} active={(m.pulleys ?? 1) === n} onPress={() => put({ pulleys: n })} />)}</ChipRow>
        </>
      )}
      {!smith && !cable && (
        <>
          <Text style={styles.section}>Type</Text>
          <Segmented options={[{ label: 'Weight stack', value: 'pin' }, { label: 'Plate', value: 'plate' }]} value={m.load} onChange={(load) => put({ load })} />
          {m.load === 'plate' && (
            <>
              <Text style={styles.section}>Plate horns</Text>
              <Segmented options={[{ label: '1 horn', value: '1' }, { label: '2 horns (both sides)', value: '2' }]} value={String(m.horns ?? 2)} onChange={(h) => put({ horns: h === '1' ? 1 : 2 })} />
            </>
          )}
          <Group>
            <ToggleRow label="Assisted" sub="The weight helps you (e.g. assisted dip, Nordic): logged as −kg, less help = progress." value={!!m.assisted} onChange={(assisted) => put({ assisted })} />
          </Group>
        </>
      )}
      <Text style={styles.section}>Unit</Text>
      <Segmented options={[{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lbs' }]} value={m.unit} onChange={(unit) => put({ unit })} />
      <Text style={styles.section}>Brand</Text>
      <ChipRow wrap>
        <Chip label="None" active={!m.brandId} onPress={() => put({ brandId: null, seriesId: null })} />
        {gymBrands.map((b) => <Chip key={b.id} label={b.name} active={b.id === m.brandId} onPress={() => put({ brandId: b.id, seriesId: null })} />)}
      </ChipRow>
      {!cable && brand && brand.series.length > 0 && (
        <ChipRow wrap>
          {brand.series.filter((x) => x.id === m.seriesId || (gymHasSeries(gym, x.id) && (smith ? x.loadType === 'smith' || !x.loadType : x.loadType !== 'smith'))).map((x) => (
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
  const eq: Equipment = kindOf(m) === 'smith' ? 'smith' : kindOf(m) === 'cable' ? 'cable' : 'machine';
  const general = gym.attachmentsByEq[eq] ?? [];
  return (
    <>
      <ListEditor items={m.attachments ?? []} placeholder={`Add a ${m.name} attachment`}
        onChange={(attachments) => update(gym.id, { machines: gym.machines.map((x) => (x.id === m.id ? { ...x, attachments } : x)) })} />
      <Text style={styles.dim}>
        {general.length ? `Every ${eq === 'smith' ? 'Smith' : eq === 'cable' ? 'cable station' : 'machine'} also has: ${general.join(', ')}.` : 'Only this machine has these; you pick one on an exercise that uses it.'}
      </Text>
    </>
  );
}

/** Pin stack of a machine: every step, a generator and mini plates. */
export function MachineStack({ gym, id }: { gym: GymSetup; id: string }) {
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
          <Text style={{ textTransform: 'uppercase', color: colors.bg, fontWeight: '700' }}>Go</Text>
        </Pressable>
      </View>
      <Text style={[styles.dim, { fontSize: 12, marginTop: -8 }]}>First weight, step and last weight ({ul}); replaces the list below.</Text>
      <Group footer={`Every weight on the stack (${ul}), light to heavy. Weights you log snap to these steps.`}>
        {sorted.map((kg, i) => (
          <FieldRow key={`${kg}-${i}`} label={`${show(kg)} ${ul}`}>
            <Pressable onPress={() => put({ stackKg: sorted.filter((_, j) => j !== i) })} hitSlop={8}>
              <Icon name="trash" size={18} color={colors.danger} />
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
            <Icon name="trash" size={18} color={colors.danger} />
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
