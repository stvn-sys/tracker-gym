import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import { CABLE_ATTACHMENTS, EQUIPMENT_SHOWN, EQUIPMENT_LABEL, supportsBrand, WEIGHT_CATALOG, WEIGHT_LIST_EQ, type Equipment, type WeightListEq } from '../data/equipment';
import { DEFAULT_BUMPERS, DEFAULT_INVENTORY, type PlateStock } from '../domain/plates';
import { listBrands, type Brand } from '../repo/brands';
import { newMachine, SHARE_KEYS, type GymSetup, type Machine, type ShareKey } from '../repo/prefs';
import { router } from 'expo-router';
import { CommitInput } from './CommitInput';
import { showAlert } from './Dialog';
import { fromDisplay, toDisplay } from '../domain/units';
import { colors } from '../theme/colors';
import { useDataVersion } from './DataVersion';
import { BarTypesEditor, BrandsEditor, ListEditor } from './EquipmentEditors';
import { FieldRow, Group, NavRow, Segmented, Step, ToggleRow } from './SettingsUI';
import { Button, Chip, ChipRow, inputStyle, styles } from './ui';
import { useGyms } from './useGyms';

/** Which equipment types this gym has. */
export function GymEquipment({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  const toggle = (e: Equipment) => {
    const on = gym.equipment.includes(e);
    const att = { ...gym.attachmentsByEq };
    if (!on && e === 'cable' && !att.cable?.length) att.cable = CABLE_ATTACHMENTS.filter((a) => a !== 'No attachment');
    update(gym.id, { equipment: on ? gym.equipment.filter((x) => x !== e) : [...gym.equipment, e], attachmentsByEq: att });
  };
  return (
    <View style={{ gap: 8 }}>
      <SelectAll all={EQUIPMENT_SHOWN.every((e) => gym.equipment.includes(e))} none={!gym.equipment.some((e) => e !== 'band')}
        onAll={() => update(gym.id, { equipment: [...new Set([...gym.equipment, ...EQUIPMENT_SHOWN])] })}
        onNone={() => update(gym.id, { equipment: [] })} />
      <ChipRow wrap>
        {EQUIPMENT_SHOWN.map((e) => <Chip key={e} label={EQUIPMENT_LABEL[e]} active={gym.equipment.includes(e)} onPress={() => toggle(e)} />)}
      </ChipRow>
    </View>
  );
}

/** "Select all · Deselect all" links above a list of toggles. */
export function SelectAll({ all, none, onAll, onNone }: { all: boolean; none: boolean; onAll: () => void; onNone: () => void }) {
  const link = (label: string, off: boolean, onPress: () => void) => (
    <Pressable hitSlop={6} disabled={off} onPress={onPress}>
      <Text style={{ color: off ? colors.textDim : colors.text, fontWeight: '600', fontSize: 13, textDecorationLine: off ? 'none' : 'underline' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      {link('Select all', all, onAll)}
      {link('Deselect all', none, onNone)}
    </View>
  );
}

const WEIGHT_LABEL: Record<WeightListEq, string> = { dumbbell: 'Dumbbells', kettlebell: 'Kettlebells', medicine_ball: 'Medicine balls' };

/**
 * Dumbbell / kettlebell / medicine ball weights at this gym. "Selected" shows what the gym has,
 * "All" every common size to turn on; custom sizes can be added. Exercises snap to these.
 */
export function GymWeights({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  const [show, setShow] = useState<'selected' | 'all'>('selected');
  const [adding, setAdding] = useState<Partial<Record<WeightListEq, string>>>({});
  const types = WEIGHT_LIST_EQ.filter((e) => gym.equipment.includes(e));
  if (!types.length) return <Text style={styles.dim}>Turn on dumbbells, kettlebells or medicine balls under Equipment first.</Text>;
  const put = (e: WeightListEq, list: number[]) =>
    update(gym.id, { weightLists: { ...gym.weightLists, [e]: [...new Set(list)].sort((a, b) => a - b) } });
  return (
    <View style={{ gap: 16 }}>
      <Segmented options={[{ label: 'Selected', value: 'selected' }, { label: 'All', value: 'all' }]} value={show} onChange={setShow} />
      {types.map((e) => {
        const have = gym.weightLists[e] ?? [];
        const all = [...new Set([...WEIGHT_CATALOG[e], ...have])].sort((a, b) => a - b);
        const shown = show === 'all' ? all : have;
        const add = () => {
          const v = parseFloat((adding[e] ?? '').replace(',', '.'));
          setAdding((a) => ({ ...a, [e]: '' }));
          if (Number.isFinite(v) && v > 0) put(e, [...have, Math.round(v * 100) / 100]);
        };
        return (
          <View key={e} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text style={[styles.text, { fontWeight: '700', flex: 1 }]}>{WEIGHT_LABEL[e]}</Text>
              <Text style={styles.dim}>{have.length} selected</Text>
            </View>
            <SelectAll all={all.every((w) => have.includes(w))} none={!have.length} onAll={() => put(e, all)} onNone={() => put(e, [])} />
            <ChipRow wrap>
              {shown.map((w) => <Chip key={w} label={`${w} kg`} active={have.includes(w)} onPress={() => put(e, have.includes(w) ? have.filter((x) => x !== w) : [...have, w])} />)}
            </ChipRow>
            {!shown.length && <Text style={styles.dim}>None selected — switch to All to pick weights.</Text>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput value={adding[e] ?? ''} onChangeText={(t) => setAdding((a) => ({ ...a, [e]: t }))} onSubmitEditing={add} keyboardType="decimal-pad"
                placeholder="Add a weight (kg)" placeholderTextColor={colors.textDim} style={[inputStyle, { flex: 1, minWidth: 0, paddingVertical: 8 }]} />
              <Pressable onPress={add} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, backgroundColor: colors.accent }}>
                <Text style={{ color: colors.onAccent, fontWeight: '700' }}>Add</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Which machine brands this gym has (all brands = no filter), plus editing brands/series. */
export function GymBrands({ gym }: { gym: GymSetup }) {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const { update } = useGyms();
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => { listBrands(db).then(setBrands); }, [db, version]);
  const has = (id: string) => !gym.brandIds || gym.brandIds.includes(id);
  const toggle = (id: string) => {
    const cur = gym.brandIds ?? brands.map((b) => b.id);
    update(gym.id, { brandIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.dim}>Brands at {gym.name} (tap to turn off). Only these show when you pick a machine brand.</Text>
      {brands.length > 1 && <SelectAll all={!gym.brandIds || brands.every((b) => gym.brandIds!.includes(b.id))} none={!!gym.brandIds && !gym.brandIds.length}
        onAll={() => update(gym.id, { brandIds: null })} onNone={() => update(gym.id, { brandIds: [] })} />}
      <ChipRow wrap>{brands.map((b) => <Chip key={b.id} label={b.name} active={has(b.id)} onPress={() => toggle(b.id)} />)}</ChipRow>
      {!brands.length && <Text style={styles.dim}>No brands yet — add them below.</Text>}
      {brands.filter((b) => has(b.id) && b.series.length > 0).map((b) => (
        <View key={b.id} style={{ gap: 6 }}>
          <Text style={styles.dim}>{b.name} series at {gym.name}</Text>
          <ChipRow wrap>
            {b.series.map((x) => {
              const on = !gym.seriesIds || gym.seriesIds.includes(x.id);
              return <Chip key={x.id} label={x.name} active={on} onPress={() => {
                const cur = gym.seriesIds ?? brands.flatMap((y) => y.series.map((z) => z.id));
                update(gym.id, { seriesIds: on ? cur.filter((id) => id !== x.id) : [...cur, x.id] });
              }} />;
            })}
          </ChipRow>
        </View>
      ))}
      <BrandsEditor />
    </View>
  );
}

/** Attachments per equipment type at this gym. */
export function GymAttachments({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  const types = gym.equipment.filter((e) => e !== 'bodyweight' && e !== 'plate');
  return (
    <View style={{ gap: 14 }}>
      {types.map((e) => (
        <View key={e} style={{ gap: 6 }}>
          <Text style={[styles.text, { fontWeight: '800' }]}>{EQUIPMENT_LABEL[e]}</Text>
          <ListEditor items={gym.attachmentsByEq[e] ?? []} placeholder={`Add a ${EQUIPMENT_LABEL[e].toLowerCase()} attachment`}
            onChange={(list) => update(gym.id, { attachmentsByEq: { ...gym.attachmentsByEq, [e]: list } })} />
        </View>
      ))}
      <Text style={styles.dim}>Leave a list empty when that equipment has no attachments.</Text>
    </View>
  );
}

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
  const [adding, setAdding] = useState('');
  const sorted = [...list].sort((a, b) => b.kg - a.kg);
  const put = (kg: number, pairs: number) => onChange(list.map((p) => (p.kg === kg ? { ...p, pairs: Math.max(0, pairs) } : p)));
  const add = () => {
    const v = parseFloat(adding.replace(',', '.'));
    setAdding('');
    if (!Number.isFinite(v) || v <= 0 || list.some((p) => p.kg === v)) return;
    onChange([...list, { kg: Math.round(v * 100) / 100, pairs: 1 }]);
  };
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
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
        <TextInput value={adding} onChangeText={setAdding} onSubmitEditing={add} keyboardType="decimal-pad" placeholder="Add a plate size (kg), e.g. 0.5"
          placeholderTextColor={colors.textDim} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
        <Pressable onPress={add} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.accent }}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Add</Text>
        </Pressable>
      </View>
    </Group>
  );
}

/** Machines (stations) at this gym; tap one for its settings (type, unit, weight stack). */
export function GymMachines({ gym, onOpen }: { gym: GymSetup; onOpen?: (machineId: string) => void }) {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const { update } = useGyms();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [adding, setAdding] = useState('');
  useEffect(() => { listBrands(db).then(setBrands); }, [db, version]);
  // In Settings a machine opens as its own page; the gym questionnaire shows it inline.
  const open = (id: string) => (onOpen ? onOpen(id) : router.push({ pathname: '/pref/[section]', params: { section: `machine-${gym.id}-${id}` } }));
  const label = (m: Machine) => {
    const b = brands.find((x) => x.id === m.brandId);
    const ser = b?.series.find((x) => x.id === m.seriesId);
    return [b?.name, ser?.name].filter(Boolean).join(' • ') || 'No brand';
  };
  const add = () => {
    const n = adding.trim(); setAdding('');
    if (!n) return;
    const m = newMachine(n);
    update(gym.id, { machines: [...gym.machines, m] });
    open(m.id);
  };
  return (
    <>
      <Group footer="Machines have their own settings: pin or plate, kg or lb, and every step of the weight stack. Exercises on that machine use them.">
        {gym.machines.map((m) => (
          <NavRow key={m.id} label={m.name} value={`${label(m)} · ${m.load === 'pin' ? 'Pin' : m.load === 'assisted' ? 'Assisted' : 'Plate'}`}
            onPress={() => open(m.id)} />
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          <TextInput value={adding} onChangeText={setAdding} onSubmitEditing={add} placeholder="Add a machine, e.g. Leg Extension"
            placeholderTextColor={colors.textDim} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
          <Pressable onPress={add} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.accent }}>
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Add</Text>
          </Pressable>
        </View>
      </Group>
    </>
  );
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Settings of one machine: name, brand/series, pin/plate, unit, weight stack, mini plates. */
export function MachineEditor({ gym, machine, onClose }: { gym: GymSetup; machine: Machine; onClose?: () => void }) {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const { update } = useGyms();
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => { listBrands(db).then(setBrands); }, [db, version]);
  const put = (p: Partial<Machine>) => update(gym.id, { machines: gym.machines.map((m) => (m.id === machine.id ? { ...m, ...p } : m)) });
  const u = machine.unit;
  const show = (kg: number) => r2(toDisplay(kg, u));
  const toKg = (t: string) => { const v = parseFloat(t.replace(',', '.')); return Number.isFinite(v) && v > 0 ? r2(fromDisplay(v, u) * 1000) / 1000 : null; };
  const [gen, setGen] = useState({ start: '5', step: '5', end: '105' });
  const [step, setStep] = useState('');
  const brand = brands.find((b) => b.id === machine.brandId);
  const gymBrands = brands.filter((b) => !gym.brandIds || gym.brandIds.includes(b.id) || b.id === machine.brandId);
  const sorted = [...machine.stackKg].sort((a, b) => a - b);
  return (
    <>
      <Group>
        <FieldRow label="Name">
          <CommitInput initial={machine.name} onCommit={(t) => { const v = t.trim(); if (v) put({ name: v }); }}
            style={{ color: colors.text, fontSize: 17, textAlign: 'right', minWidth: 160 }} />
        </FieldRow>
      </Group>
      <Text style={styles.section}>Brand</Text>
      <ChipRow wrap>{gymBrands.map((b) => <Chip key={b.id} label={b.name} active={b.id === machine.brandId} onPress={() => put({ brandId: b.id === machine.brandId ? null : b.id, seriesId: null })} />)}</ChipRow>
      {brand && brand.series.length > 0 && (
        <ChipRow wrap>
          {brand.series.filter((x) => !gym.seriesIds || gym.seriesIds.includes(x.id) || x.id === machine.seriesId).map((x) => (
            <Chip key={x.id} label={x.name} active={x.id === machine.seriesId} onPress={() => put({ seriesId: x.id === machine.seriesId ? null : x.id })} />
          ))}
        </ChipRow>
      )}
      <Text style={styles.section}>Type</Text>
      <Segmented options={[{ label: 'Pin', value: 'pin' }, { label: 'Plate', value: 'plate' }, { label: 'Assisted', value: 'assisted' }]} value={machine.load} onChange={(load) => put({ load })} />
      <Text style={styles.section}>Unit</Text>
      <Segmented options={[{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lbs' }]} value={machine.unit} onChange={(unit) => put({ unit })} />
      {machine.load !== 'plate' && (
        <>
          <Text style={styles.section}>Weight stack</Text>
          <Group footer={`Every weight on the stack (${u === 'lbs' ? 'lb' : 'kg'}), top to bottom. Weights you log snap to these steps.`}>
            {sorted.map((kg, i) => (
              <FieldRow key={`${kg}-${i}`} label={`${show(kg)} ${u === 'lbs' ? 'lb' : 'kg'}`}>
                <Pressable onPress={() => put({ stackKg: sorted.filter((_, j) => j !== i) })} hitSlop={8}>
                  <Text style={{ color: colors.danger, fontWeight: '800' }}>✕</Text>
                </Pressable>
              </FieldRow>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
              <TextInput value={step} onChangeText={setStep} keyboardType="decimal-pad" placeholder="Add a step"
                placeholderTextColor={colors.textDim} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }}
                onSubmitEditing={() => { const kg = toKg(step); setStep(''); if (kg != null && !sorted.includes(kg)) put({ stackKg: [...sorted, kg].sort((a, b) => a - b) }); }} />
            </View>
          </Group>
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
            }} style={{ paddingHorizontal: 12, paddingVertical: 10, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.accent }}>
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Go</Text>
            </Pressable>
          </View>
          <Text style={[styles.dim, { fontSize: 12 }]}>Start, step and last weight; replaces the list above.</Text>
          <Text style={styles.section}>Mini plates</Text>
          <ChipRow wrap>
            {[...new Set([...(u === 'lbs' ? [2.5, 5].map((lb) => r2(fromDisplay(lb, 'lbs') * 1000) / 1000) : [1.25, 2.5]), ...machine.miniPlatesKg])].sort((a, b) => a - b).map((kg) => (
              <Chip key={kg} label={`+${show(kg)} ${u === 'lbs' ? 'lb' : 'kg'}`} active={machine.miniPlatesKg.includes(kg)}
                onPress={() => put({ miniPlatesKg: machine.miniPlatesKg.includes(kg) ? machine.miniPlatesKg.filter((x) => x !== kg) : [...machine.miniPlatesKg, kg] })} />
            ))}
          </ChipRow>
        </>
      )}
      <Button label={`Delete ${machine.name}`} variant="danger" onPress={() => { put({}); update(gym.id, { machines: gym.machines.filter((m) => m.id !== machine.id) }); if (onClose) onClose(); else router.back(); }} />
    </>
  );
}

/** Sharing categories with other gyms + one-off copy. */
export function GymSharing({ gym }: { gym: GymSetup }) {
  const gyms = useGyms();
  const others = gyms.list.filter((g) => g.id !== gym.id);
  const LABEL: Record<ShareKey, string> = {
    brands: 'Brands (Matrix…)', series: 'Series (Aura, Ultra, Versa…)', machines: 'Machines (Leg Extension…)',
    bars: 'Bars', plates: 'Plates & bumpers', weights: 'Dumbbells, kettlebells & balls', attachments: 'Attachments',
  };
  if (!others.length) return <Text style={styles.dim}>Add another gym to share brands, series, machines and more between gyms.</Text>;
  return (
    <>
      <Group footer="Shared categories are one list for every gym that shares them: add a machine at one gym and it is at the others too.">
        {SHARE_KEYS.map((k) => (
          <ToggleRow key={k} label={LABEL[k]} sub={(() => { const w = others.filter((g) => g.shared?.[k]).map((g) => g.name); return w.length ? `Shared with ${w.join(', ')}` : undefined; })()}
            value={!!gym.shared?.[k]} onChange={(on) => gyms.setShared(gym.id, k, on)} />
        ))}
      </Group>
      <Group title="Copy from another gym" footer="Copies everything once (equipment, bars, brands, machines, attachments, plates). Not linked afterwards.">
        {others.map((g) => (
          <NavRow key={g.id} label={`Copy from ${g.name}`} onPress={() => showAlert(`Copy everything from ${g.name}?`, `${gym.name}'s current setup is replaced.`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Copy', onPress: () => gyms.copyFrom(gym.id, g.id) },
          ])} />
        ))}
      </Group>
    </>
  );
}

/** Everything about one gym, for Settings › Gyms › [gym]. */
export function GymEditor({ gym }: { gym: GymSetup }) {
  const hasBars = gym.equipment.includes('barbell') || gym.equipment.includes('smith');
  const hasPlates = hasBars || gym.equipment.includes('machine');
  return (
    <>
      <Text style={styles.section}>Equipment</Text>
      <GymEquipment gym={gym} />
      {hasBars && (<><Text style={styles.section}>Bars and their weight</Text><BarTypesEditor gymId={gym.id} /></>)}
      {gym.equipment.some((e) => supportsBrand(e, 'Machine')) && (<><Text style={styles.section}>Machine brands</Text><GymBrands gym={gym} /></>)}
      {gym.equipment.some((e) => supportsBrand(e, 'Machine')) && (<><Text style={styles.section}>Machines</Text><GymMachines gym={gym} /></>)}
      {gym.equipment.some((e) => (WEIGHT_LIST_EQ as readonly string[]).includes(e)) && (<><Text style={styles.section}>Weights</Text><GymWeights gym={gym} /></>)}
      <Text style={styles.section}>Attachments</Text>
      <GymAttachments gym={gym} />
      {hasPlates && (<><Text style={styles.section}>Plates</Text><GymPlates gym={gym} /></>)}
      <Text style={styles.section}>Shared with other gyms</Text>
      <GymSharing gym={gym} />
    </>
  );
}
