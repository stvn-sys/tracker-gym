import { ScrollView } from 'react-native';
import { LogView } from '../../components/fitness/LogView';
import { styles } from '../../components/ui';

/** Workout history. */
export default function Log() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
      <LogView />
    </ScrollView>
  );
}
