import { ScrollView } from 'react-native';
import { styles } from '../../components/ui';
import { WeightHistory } from '../../components/WeightHistory';
import { WeightCard } from '../../components/widgets/WeightCard';

/** Simple bodyweight log: quick add, graph, history (feeds the adaptive targets). */
export default function Weight() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]}>
      <WeightCard />
      <WeightHistory />
    </ScrollView>
  );
}
