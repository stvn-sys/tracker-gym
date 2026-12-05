import { useState } from 'react';
import { ScrollView } from 'react-native';
import { DateStrip } from '../../components/DateStrip';
import { TargetsBanner } from '../../components/widgets/TargetsBanner';
import { CardList } from '../../components/CardList';
import { styles } from '../../components/ui';
import { CaloriesCard } from '../../components/widgets/CaloriesCard';
import { NutritionCard } from '../../components/widgets/NutritionCard';
import { WaterCard } from '../../components/widgets/WaterCard';
import { localDate } from '../../domain/meals';

export default function Food() {
  const [base] = useState(() => new Date());
  const [offset, setOffset] = useState(0);
  const date = localDate(base, offset);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
      <DateStrip offset={offset} onChange={setOffset} />
      <TargetsBanner />
      <CardList
        page="nutrition"
        cards={[
          { id: 'summary', title: 'Summary', render: () => <CaloriesCard date={date} title="Summary" /> },
          { id: 'intake', title: 'Meals', render: () => <NutritionCard date={date} /> },
          { id: 'water', title: 'Water tracker', render: () => <WaterCard date={date} /> },
        ]}
      />
    </ScrollView>
  );
}

