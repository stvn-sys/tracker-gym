import { ScrollView } from 'react-native';
import { RoutinesView } from '../../components/fitness/RoutinesView';
import { styles } from '../../components/ui';

/** Routines tab (the app opens here). */
export default function Routines() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
      <RoutinesView />
    </ScrollView>
  );
}
