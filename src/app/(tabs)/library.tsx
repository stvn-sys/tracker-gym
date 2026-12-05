import { View } from 'react-native';
import { LibraryView } from '../../components/fitness/LibraryView';
import { styles } from '../../components/ui';

/** Exercise library. */
export default function Library() {
  return <View style={styles.screen}><LibraryView /></View>;
}
