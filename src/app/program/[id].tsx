import { ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { RoutineDetail } from '../../components/fitness/RoutineDetail';
import { styles } from '../../components/ui';

export default function RoutineGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
      <RoutineDetail id={id} />
    </ScrollView>
  );
}
