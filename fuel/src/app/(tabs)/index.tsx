import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CardList } from '../../components/CardList';
import { DateStrip } from '../../components/DateStrip';
import { foodDay } from '../../components/foodDay';
import { styles } from '../../components/ui';
import { MealsCard } from '../../components/widgets/MealsCard';
import { SummaryCard } from '../../components/widgets/SummaryCard';
import { TargetsBanner } from '../../components/widgets/TargetsBanner';
import { WaterCard } from '../../components/widgets/WaterCard';
import { WeightQuick } from '../../components/widgets/WeightQuick';
import { localDate } from '../../domain/meals';

export default function Food() {
  const [base] = useState(() => new Date());
  const [offset, setOffset] = useState(0);
  const date = localDate(base, offset);
  useFocusEffect(useCallback(() => {
    foodDay.date = date;
    return () => { foodDay.date = null; };
  }, [date]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
      <DateStrip offset={offset} onChange={setOffset} />
      <TargetsBanner />
      <CardList
        page="nutrition"
        cards={[
          { id: 'summary', title: 'Summary', render: () => <SummaryCard date={date} /> },
          { id: 'intake', title: 'Meals', render: () => <MealsCard date={date} /> },
          { id: 'water', title: 'Water', render: () => <WaterCard key={date} date={date} /> },
          { id: 'weight', title: 'Weight', render: () => <WeightQuick key={date} date={date} /> },
        ]}
      />
    </ScrollView>
  );
}
