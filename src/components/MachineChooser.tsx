import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import type { Brand } from '../repo/brands';
import type { Machine } from '../repo/prefs';
import { colors } from '../theme/colors';
import { Group } from './SettingsUI';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { inputStyle, styles } from './ui';

const LOAD = { pin: 'Weight stack', plate: 'Plate loaded' } as const;

/**
 * Popup to pick a machine / Smith / cable station of a gym: a search field and the
 * machines grouped like the gym page (Weight stack › Matrix Aura › Leg Extension).
 */
export function MachineChooser({ visible, onClose, title, machines: matching, allMachines, brands, selected, onPick }: {
  visible: boolean; onClose: () => void; title: string; machines: Machine[]; allMachines?: Machine[]; brands: Brand[];
  selected: string | null; onPick: (m: Machine | null) => void;
}) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  // Only machines of the chosen brand / loading / series, unless you ask for all of them.
  const machines = all && allMachines ? allMachines : matching;
  const more = !!allMachines && allMachines.length > matching.length;
  const query = q.trim().toLowerCase();
  const lineName = (m: Machine) => {
    const b = brands.find((x) => x.id === m.brandId);
    const s = b?.series.find((x) => x.id === m.seriesId);
    return [b?.name, s?.name].filter(Boolean).join(' ') || 'No brand';
  };
  const groupName = (m: Machine) => (m.kind === 'machine' || !m.kind ? `${LOAD[m.load]} › ${lineName(m)}` : lineName(m));
  const hits = machines.filter((m) => !query || `${m.name} ${groupName(m)}`.toLowerCase().includes(query));
  const groups = [...new Set(hits.map(groupName))].sort((a, b) => a.localeCompare(b));
  const row = (key: string, label: string, sub: string | null, on: boolean, press: () => void) => (
    <Pressable key={key} onPress={press} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ textTransform: 'uppercase', color: colors.text, fontSize: 17, fontWeight: on ? '700' : '500' }} numberOfLines={1}>{label}</Text>
        {!!sub && <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>{sub}</Text>}
      </View>
      {on && <Icon name="check" size={18} color={colors.text} />}
    </Pressable>
  );
  return (
    <Sheet visible={visible} title={title} onClose={onClose} onClosed={() => { setQ(''); setAll(false); }}>
      <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={colors.textDim} style={inputStyle} />
      {!query && <Group>{row('none', 'None', 'Not on a specific machine', !selected, () => onPick(null))}</Group>}
      {groups.map((g) => (
        <View key={g} style={{ gap: 6 }}>
          <Text style={{ color: colors.textDim, fontSize: 13, fontWeight: '600', marginLeft: 4 }}>{g}</Text>
          <Group>{hits.filter((m) => groupName(m) === g).map((m) => row(m.id, m.name, m.assisted ? 'Assisted' : null, m.id === selected, () => onPick(m)))}</Group>
        </View>
      ))}
      {more && (
        <Pressable onPress={() => setAll((a) => !a)} style={{ alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.surfaceAlt }}>
          <Text style={{ color: colors.text, fontWeight: '600' }}>{all ? 'Only the chosen brand / series' : `Show all ${allMachines!.length}`}</Text>
        </Pressable>
      )}
      {!hits.length && <Text style={styles.dim}>{machines.length ? 'Nothing found.' : more ? 'No machine of this brand / series yet.' : 'No machines here yet. Add them in Settings › Gyms, or with the button under Weights.'}</Text>}
    </Sheet>
  );
}
