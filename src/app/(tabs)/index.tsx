import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoutinesView } from '../../components/fitness/RoutinesView';
import { styles } from '../../components/ui';

/** Routines tab (the app opens here). */
export default function Routines() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
      <RoutinesView />
    </ScrollView>
  );
}
