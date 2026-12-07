import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supportsBrand, WEIGHT_LIST_EQ } from '../data/equipment';
import { colors } from '../theme/colors';
import { BarTypesEditor } from './EquipmentEditors';
import { GymAttachments, GymBrands, GymEquipment, GymMachines, GymPlates, GymWeights, MachineEditor } from './GymEditor';
import { usePrefs } from './Prefs';
import { inputStyle, styles } from './ui';
import { useGyms } from './useGyms';

type Step = 'name' | 'equipment' | 'weights' | 'bars' | 'brands' | 'machines' | 'attachments' | 'plates' | 'more';

/**
 * Gym questionnaire: for each gym, its name, equipment, bars, machine brands,
 * attachments and plates; then add another gym or finish. Shown once (after setup
 * for new installs, and after the update that gave gyms their own setup).
 */
export function GymWizard() {
  const insets = useSafeAreaInsets();
  const { setPrefs } = usePrefs();
  const gyms = useGyms();
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState(gyms.list[0]?.name ?? '');
  const [machineId, setMachineId] = useState<string | null>(null);
  const gym = gyms.list[index] ?? null;

  const hasBars = !!gym && (gym.equipment.includes('barbell') || gym.equipment.includes('smith'));
  const hasBrands = !!gym && gym.equipment.some((e) => supportsBrand(e, 'Machine'));
  const hasPlates = !!gym && (hasBars || gym.equipment.includes('machine'));
  const hasWeights = !!gym && gym.equipment.some((e) => (WEIGHT_LIST_EQ as readonly string[]).includes(e));
  const order: Step[] = ['name', 'equipment', ...(hasWeights ? ['weights' as const] : []), ...(hasBars ? ['bars' as const] : []), ...(hasBrands ? ['brands' as const, 'machines' as const] : []), 'attachments', ...(hasPlates ? ['plates' as const] : []), 'more'];

  const next = () => {
    if (step === 'name') {
      const n = name.trim() || 'My gym';
      if (gym) gyms.update(gym.id, { name: n });
      else gyms.add(n, gyms.list[index - 1]);
    }
    setStep(order[Math.min(order.indexOf(step) + 1, order.length - 1)]);
  };
  const back = () => setStep(order[Math.max(0, order.indexOf(step) - 1)]);
  const anotherGym = () => { setIndex(index + 1); setName(gyms.list[index + 1]?.name ?? ''); setStep('name'); };
  const finish = () => setPrefs({ gymSetupDone: true });

  const title: Record<Step, string> = {
    name: index === 0 ? 'Your gym' : 'Another gym', equipment: 'Equipment', weights: 'Weights', bars: 'Bars', brands: 'Machine brands', machines: 'Machines',
    attachments: 'Attachments', plates: 'Plates', more: 'All set',
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 16, gap: 4 }}>
        <Text style={{ color: colors.textDim, fontSize: 13 }}>Gym setup{gym ? ` · ${gym.name}` : ''}</Text>
        <Text style={[styles.section, { fontSize: 28, marginTop: 0 }]}>{title[step]}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {step === 'name' && (
          <>
            <Text style={styles.text}>Each gym has its own equipment, bars, machine brands, attachments and plates. The plate loader and the exercise editor use the gym you train at.</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Gym name, e.g. Basic-Fit Centrum" placeholderTextColor={colors.textDim} style={inputStyle} autoFocus />
          </>
        )}
        {gym && step === 'equipment' && (<><Text style={styles.dim}>What does {gym.name} have?</Text><GymEquipment gym={gym} /></>)}
        {gym && step === 'weights' && <GymWeights gym={gym} />}
        {gym && step === 'bars' && <BarTypesEditor gymId={gym.id} />}
        {gym && step === 'brands' && <GymBrands gym={gym} />}
        {gym && step === 'machines' && !machineId && (<><Text style={styles.dim}>Add the machines you use (e.g. Leg Extension). Tap one to set pin/plate, unit and every step of its weight stack — you can also do this later.</Text><GymMachines gym={gym} onOpen={setMachineId} /></>)}
        {gym && step === 'machines' && machineId && gym.machines.some((m) => m.id === machineId) && (
          <>
            <MachineEditor gym={gym} machine={gym.machines.find((m) => m.id === machineId)!} onClose={() => setMachineId(null)} />
            <Pressable onPress={() => setMachineId(null)} style={{ paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ color: colors.text }}>‹ Back to machines</Text>
            </Pressable>
          </>
        )}
        {gym && step === 'attachments' && <GymAttachments gym={gym} />}
        {gym && step === 'plates' && <GymPlates gym={gym} />}
        {step === 'more' && (
          <Text style={styles.text}>
            {gym?.name ?? 'Your gym'} is set up. {gyms.list.length > index + 1 ? `Next: ${gyms.list[index + 1].name}.` : 'Do you train at another gym too?'} You can change everything later in Settings › Gyms.
          </Text>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingBottom: insets.bottom + 16, borderTopWidth: 1, borderTopColor: colors.border }}>
        {step !== 'name' && step !== 'more' && (
          <Pressable onPress={back} style={{ paddingVertical: 14, paddingHorizontal: 20, borderRadius: colors.retro ? 0 : 14, backgroundColor: colors.surface }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>Back</Text>
          </Pressable>
        )}
        {step === 'more' ? (
          <>
            <Pressable onPress={anotherGym} style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: colors.surface }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{gyms.list.length > index + 1 ? `Set up ${gyms.list[index + 1].name}` : 'Add another gym'}</Text>
            </Pressable>
            <Pressable onPress={finish} style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: colors.accent }}>
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Done</Text>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={next} style={{ flex: 1, paddingVertical: 14, borderRadius: colors.retro ? 0 : 14, alignItems: 'center', backgroundColor: colors.accent }}>
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Next</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
