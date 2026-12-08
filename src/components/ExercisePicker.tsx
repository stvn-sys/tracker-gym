import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from './Txt';
import { useSQLiteContext } from 'expo-sqlite';
import { EQUIPMENT_SHOWN, EQUIPMENT_LABEL, type Equipment } from '../data/equipment';
import { EquipmentText } from './EquipmentText';
import { MUSCLE_LABEL, type Muscle } from '../data/muscles';
import { useMuscleGroups } from './useMuscleGroups';
import { listBrands, type Brand } from '../repo/brands';
import { getExercise, listExercises, type Exercise } from '../repo/exercises';
import { ExerciseForm } from './ExerciseForm';
import { forGym, type GymExercise } from '../repo/exerciseGym';
import { useGyms } from './useGyms';
import { useKeyboardHeight } from './useKeyboardHeight';
import { colors } from '../theme/colors';
import { Chip, ChipRow, inputStyle, styles } from './ui';

interface Props {
  visible: boolean;
  title: string;
  /** Exercises training this muscle are listed first (used for swaps). */
  preferMuscle?: Muscle;
  excludeId?: string;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

/** Search, filter by equipment, or create a new exercise on the spot. */
export function ExercisePicker({ visible, title, preferMuscle, excludeId, onPick, onClose }: Props) {
  const { GROUPS, groupOf } = useMuscleGroups();
  const gyms = useGyms();
  const gymId = gyms.current.id;
  const db = useSQLiteContext();
  const [all, setAll] = useState<GymExercise[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [query, setQuery] = useState('');
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [sort, setSort] = useState<'name' | 'muscle' | 'equipment'>('name');
  const [creating, setCreating] = useState(false);
  const keyboard = useKeyboardHeight();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    listExercises(db).then((l) => forGym(db, l, gymId)).then(setAll);
    listBrands(db).then(setBrands);
  }, [db, visible, gymId]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = (e: Exercise) =>
      !preferMuscle ? 0 : e.primaryMuscle === preferMuscle ? 0 : e.secondaryMuscles.includes(preferMuscle) ? 1 : 2;
    const hits = (e: Exercise) => muscle
      ? e.primaryMuscle === muscle || e.secondaryMuscles.includes(muscle)
      : !group || groupOf(e.primaryMuscle) === group || e.secondaryMuscles.some((m) => groupOf(m) === group);
    const key = (e: Exercise) => (sort === 'muscle' ? `${groupOf(e.primaryMuscle)} ${MUSCLE_LABEL[e.primaryMuscle]}` : sort === 'equipment' ? EQUIPMENT_LABEL[e.equipment] : '');
    return all
      .filter((e) => e.id !== excludeId && (!equipment || e.equipment === equipment) && hits(e)
        && (!q || e.name.toLowerCase().includes(q) || MUSCLE_LABEL[e.primaryMuscle].toLowerCase().includes(q)))
      .sort((a, b) => rank(a) - rank(b) || key(a).localeCompare(key(b)) || a.name.localeCompare(b.name));
  }, [all, query, preferMuscle, excludeId, equipment, group, muscle, sort, groupOf]);

  const close = () => { setCreating(false); onClose(); };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: keyboard, overflow: 'hidden' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 12, backgroundColor: colors.bg, zIndex: 1 }}>
          <Text style={[styles.section, { flex: 1, marginTop: 0 }]}>{creating ? 'New exercise' : title}</Text>
          <Pressable onPress={creating ? () => setCreating(false) : close} hitSlop={12}>
            <Text style={{ color: colors.accent, fontSize: 16 }}>{creating ? 'Back' : 'Close'}</Text>
          </Pressable>
        </View>

        {creating ? (
          <ExerciseForm
            id={null}
            initialName={query}
            initialEquipment={equipment}
            onSaved={async (id) => {
              const ex = await getExercise(db, id);
              setCreating(false);
              setQuery('');
              if (ex) onPick(ex);
            }}
          />
        ) : (
          <>
            <TextInput value={query} onChangeText={setQuery} placeholder="Search name or muscle" placeholderTextColor={colors.textDim}
              style={[inputStyle, { marginHorizontal: 16, marginTop: 16 }]} />
            <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
              <ChipRow>
                <Chip label="All muscles" active={!group} onPress={() => { setGroup(null); setMuscle(null); }} />
                {Object.keys(GROUPS).map((g) => (
                  <Chip key={g} label={g} active={group === g} onPress={() => { setGroup(group === g ? null : g); setMuscle(null); }} />
                ))}
              </ChipRow>
              {group && (
                <ChipRow>
                  {GROUPS[group].map((m) => (
                    <Chip key={m} label={MUSCLE_LABEL[m]} active={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} />
                  ))}
                </ChipRow>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.dim}>Sort</Text>
                {(['name', 'muscle', 'equipment'] as const).map((k) => (
                  <Chip key={k} label={k[0].toUpperCase() + k.slice(1)} active={sort === k} onPress={() => setSort(k)} />
                ))}
              </View>
            </View>
            <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
              <ChipRow>
                <Chip label="All equipment" active={!equipment} onPress={() => setEquipment(null)} />
                {EQUIPMENT_SHOWN.map((e) => (
                  <Chip key={e} label={EQUIPMENT_LABEL[e]} active={equipment === e} onPress={() => setEquipment(equipment === e ? null : e)} />
                ))}
              </ChipRow>
            </View>
            <FlatList
              data={list}
              keyExtractor={(e) => e.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
              ListHeaderComponent={
                <Pressable onPress={() => setCreating(true)}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 16 }}>
                    + Create {query.trim() ? `“${query.trim()}”` : 'new exercise'}
                  </Text>
                </Pressable>
              }
              ListEmptyComponent={<Text style={[styles.dim, { paddingVertical: 12 }]}>No exercises match. Create it above.</Text>}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => { setQuery(''); onPick(item); }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}
                >
                  <Text style={[styles.text, { textTransform: 'uppercase' }]}>{item.name}</Text>
                  <EquipmentText exercise={item} brands={brands} prefix={MUSCLE_LABEL[item.primaryMuscle]} size={14} />
                  {!item.atGym && <Text style={{ color: colors.textDim, fontSize: 12 }}>Not set up at {gyms.current.name}</Text>}
                </Pressable>
              )}
            />
          </>
        )}
      </View>
    </Modal>
  );
}
