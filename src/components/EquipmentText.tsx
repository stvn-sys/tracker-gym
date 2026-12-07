import { View } from 'react-native';
import { Text } from './Txt';
import { detailLines } from '../data/equipment';
import type { Brand } from '../repo/brands';
import type { Exercise } from '../repo/exercises';
import { colors } from '../theme/colors';
import { useGyms } from './useGyms';

/** Exercise details as labeled lines (Machine / Brand / Type / Attachment / Side). */
export function EquipmentText({ exercise, brands, prefix, size = 13, gymName }: { exercise: Exercise; brands: Brand[]; prefix?: string; size?: number; gymName?: string | null }) {
  const gyms = useGyms();
  const machines = (gymName !== undefined ? gyms.forName(gymName) : gyms.current).machines;
  const lines = detailLines(exercise, brands, machines);
  return (
    <View>
      {prefix ? <Text style={{ color: colors.textDim, fontSize: size }} numberOfLines={1}>{prefix}</Text> : null}
      {lines.map((l) => (
        <Text key={l.label} style={{ color: colors.textDim, fontSize: size }} numberOfLines={1}>
          {l.label}: <Text style={{ color: colors.text, fontSize: size }}>{l.value}</Text>
        </Text>
      ))}
    </View>
  );
}
