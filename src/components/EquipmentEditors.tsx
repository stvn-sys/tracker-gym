import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import { CommitInput } from './CommitInput';
import { showAlert } from './Dialog';
import { Group } from './SettingsUI';
import { styles } from './ui';
import { createBrand, createSeries, deleteBrand, deleteSeries, listBrands, renameBrand, renameSeries, setSeriesLoad, type Brand } from '../repo/brands';
import { colors } from '../theme/colors';
import { Icon } from './Icon';

/** Editable list of names: rename in place, remove, add. */
export function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (next: string[]) => void; placeholder: string }) {
  const [adding, setAdding] = useState('');
  const add = () => {
    const v = adding.trim();
    if (!v || items.some((x) => x.toLowerCase() === v.toLowerCase())) { setAdding(''); return; }
    onChange([...items, v]);
    setAdding('');
  };
  return (
    <Group>
      {items.map((it, i) => (
        <View key={`${it}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, gap: 8 }}>
          <CommitInput initial={it} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }}
            onCommit={(t) => { const v = t.trim(); if (v) onChange(items.map((x, j) => (j === i ? v : x))); }} />
          <Pressable onPress={() => onChange(items.filter((_, j) => j !== i))} hitSlop={8}
            style={{ width: 34, height: 34, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="trash" size={18} color={colors.danger} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
        <TextInput value={adding} onChangeText={setAdding} onSubmitEditing={add} placeholder={placeholder} placeholderTextColor={colors.textDim}
          style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 }} />
        <Pressable onPress={add} hitSlop={8} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.accent }}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Add</Text>
        </Pressable>
      </View>
    </Group>
  );
}

/** Machine brands and their series (shared by Machine and Smith). */
export function BrandsEditor() {
  const db = useSQLiteContext();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState('');
  const [addingSeries, setAddingSeries] = useState('');
  const reload = () => listBrands(db).then(setBrands);
  useEffect(() => { listBrands(db).then(setBrands); }, [db]);
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: 12, paddingVertical: 6, gap: 8 };
  const inp = { flex: 1, minWidth: 0, color: colors.text, fontSize: 17, paddingVertical: 8 };
  const x = (onPress: () => void) => (
    <Pressable onPress={onPress} hitSlop={8} style={{ width: 34, height: 34, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="trash" size={18} color={colors.danger} />
    </Pressable>
  );
  const confirmDelete = (name: string, run: () => Promise<unknown>) => showAlert(`Delete ${name}?`, 'Exercises that use it keep working but lose this label.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await run(); reload(); } },
  ]);
  return (
    <>
      <Group footer="Brands are the same at every gym. Tap ▸ to edit a brand's series; tap Pin/Plate to set what kind of machines a series is.">
        {brands.map((b) => (
          <View key={b.id}>
            <View style={row}>
              <Pressable onPress={() => setOpen(open === b.id ? null : b.id)} hitSlop={8}><Text style={{ color: colors.textDim, fontSize: 16, width: 18 }}>{open === b.id ? '▾' : '▸'}</Text></Pressable>
              <CommitInput initial={b.name} style={inp} onCommit={async (t) => { if (t.trim()) { await renameBrand(db, b.id, t); reload(); } }} />
              <Text style={styles.dim}>{b.series.length}</Text>
              {x(() => confirmDelete(b.name, () => deleteBrand(db, b.id)))}
            </View>
            {open === b.id && (
              <View style={{ paddingLeft: 28 }}>
                {[...b.series].sort((x, y) => (x.loadType ?? 'z').localeCompare(y.loadType ?? 'z') || x.name.localeCompare(y.name)).map((s) => (
                  <View key={s.id} style={row}>
                    <CommitInput initial={s.name} style={inp} onCommit={async (t) => { if (t.trim()) { await renameSeries(db, s.id, t); reload(); } }} />
                    <Pressable hitSlop={6} onPress={async () => { await setSeriesLoad(db, s.id, s.loadType === 'pin' ? 'plate' : s.loadType === 'plate' ? 'assisted' : s.loadType === 'assisted' ? 'smith' : s.loadType === 'smith' ? null : 'pin'); reload(); }}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: colors.retro ? 0 : 8, backgroundColor: s.loadType ? colors.accentDim : colors.surfaceAlt }}>
                      <Text style={{ color: s.loadType ? colors.accent : colors.textDim, fontWeight: '800', fontSize: 12 }}>{s.loadType === 'pin' ? 'Stack' : s.loadType === 'plate' ? 'Plate' : s.loadType === 'assisted' ? 'Assisted' : s.loadType === 'smith' ? 'Smith' : 'Type?'}</Text>
                    </Pressable>
                    {x(() => confirmDelete(s.name, () => deleteSeries(db, s.id)))}
                  </View>
                ))}
                <View style={row}>
                  <TextInput value={addingSeries} onChangeText={setAddingSeries} placeholder={`Add a ${b.name} series`} placeholderTextColor={colors.textDim} style={inp}
                    onSubmitEditing={async () => { if (addingSeries.trim()) { await createSeries(db, b.id, addingSeries); setAddingSeries(''); reload(); } }} />
                </View>
              </View>
            )}
          </View>
        ))}
        <View style={row}>
          <TextInput value={adding} onChangeText={setAdding} placeholder="Add a brand" placeholderTextColor={colors.textDim} style={inp}
            onSubmitEditing={async () => { if (adding.trim()) { await createBrand(db, adding); setAdding(''); reload(); } }} />
        </View>
      </Group>
    </>
  );
}

