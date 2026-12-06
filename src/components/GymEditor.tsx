import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import { CABLE_ATTACHMENTS, EQUIPMENT, EQUIPMENT_LABEL, supportsBrand, type Equipment } from '../data/equipment';
import { DEFAULT_INVENTORY } from '../domain/plates';
import { listBrands, type Brand } from '../repo/brands';
import type { GymSetup } from '../repo/prefs';
import { colors } from '../theme/colors';
import { useDataVersion } from './DataVersion';
import { BarTypesEditor, BrandsEditor, ListEditor } from './EquipmentEditors';
import { FieldRow, Group, Step } from './SettingsUI';
import { Button, Chip, ChipRow, styles } from './ui';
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
    <ChipRow wrap>
      {EQUIPMENT.map((e) => <Chip key={e} label={EQUIPMENT_LABEL[e]} active={gym.equipment.includes(e)} onPress={() => toggle(e)} />)}
    </ChipRow>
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
      <ChipRow wrap>{brands.map((b) => <Chip key={b.id} label={b.name} active={has(b.id)} onPress={() => toggle(b.id)} />)}</ChipRow>
      {!brands.length && <Text style={styles.dim}>No brands yet — add them below.</Text>}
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

/** Plates at this gym (pairs). */
export function GymPlates({ gym }: { gym: GymSetup }) {
  const { update } = useGyms();
  const [adding, setAdding] = useState('');
  const list = [...gym.plateInventory].sort((a, b) => b.kg - a.kg);
  const put = (kg: number, pairs: number) =>
    update(gym.id, { plateInventory: gym.plateInventory.map((p) => (p.kg === kg ? { ...p, pairs: Math.max(0, pairs) } : p)) });
  const add = () => {
    const v = parseFloat(adding.replace(',', '.'));
    setAdding('');
    if (!Number.isFinite(v) || v <= 0 || gym.plateInventory.some((p) => p.kg === v)) return;
    update(gym.id, { plateInventory: [...gym.plateInventory, { kg: Math.round(v * 100) / 100, pairs: 1 }] });
  };
  return (
    <>
      <Group footer="Pairs of plates (one for each side). The plate loader only uses these.">
        {list.map((p) => (
          <FieldRow key={p.kg} label={`${p.kg} kg`}>
            <Step label="−" onPress={() => put(p.kg, p.pairs - 1)} />
            <Text style={{ color: p.pairs ? colors.text : colors.textDim, fontSize: 17, fontWeight: '700', width: 64, textAlign: 'center' }}>{p.pairs} {p.pairs === 1 ? 'pair' : 'pairs'}</Text>
            <Step label="+" onPress={() => put(p.kg, p.pairs + 1)} />
            <Pressable onPress={() => update(gym.id, { plateInventory: gym.plateInventory.filter((x) => x.kg !== p.kg) })} hitSlop={8} style={{ paddingLeft: 6 }}>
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
      <Button label="Reset plates to a standard set" variant="ghost" onPress={() => update(gym.id, { plateInventory: DEFAULT_INVENTORY.map((p) => ({ ...p })) })} />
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
      <Text style={styles.section}>Attachments</Text>
      <GymAttachments gym={gym} />
      {hasPlates && (<><Text style={styles.section}>Plates</Text><GymPlates gym={gym} /></>)}
    </>
  );
}
