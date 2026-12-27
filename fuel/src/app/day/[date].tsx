import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { BottomBar, Button, Card, Chip, ChipRow, styles } from '../../components/ui';
import { prettyDate, useLoad } from '../../components/widgets/common';
import { GoalRows, NutritionFacts, Section } from '../../components/widgets/Section';
import { localDate, mealForTime, mealGoal, MEAL_LABEL, MEALS, sumMacros, type Meal } from '../../domain/meals';
import { foodForDate } from '../../repo/food';
import { getGoals, getMealSplit } from '../../repo/kv';

/** Details of one day: goals, each meal against its share, and nutrition facts. */
export default function DayDetails() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const db = useSQLiteContext();
  const [meal, setMeal] = useState<Meal>(() => mealForTime());
  const [data] = useLoad(async () => ({ food: await foodForDate(db, date), goals: await getGoals(db), split: await getMealSplit(db) }), [db, date]);
  const total = sumMacros(data?.food ?? []);
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: date === localDate() ? 'Today' : prettyDate(date) }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32, gap: 18 }]}>
        {data && (
          <>
            <Section title="Goal"><Card><GoalRows total={total} goal={data.goals} /></Card></Section>
            <Section title="Meals" link="Open" onLink={() => router.push({ pathname: '/meal/[meal]', params: { meal, date } })}>
              <Card style={{ gap: 16 }}>
                <ChipRow wrap>{MEALS.map((m) => <Chip key={m} label={MEAL_LABEL[m]} active={m === meal} onPress={() => setMeal(m)} />)}</ChipRow>
                <GoalRows total={sumMacros(data.food.filter((f) => f.meal === meal))} goal={mealGoal(data.goals, data.split, meal)} />
              </Card>
            </Section>
            <Section title="Nutrition facts"><Card style={{ paddingVertical: 4 }}><NutritionFacts total={total} /></Card></Section>
          </>
        )}
      </ScrollView>
      <BottomBar>
        <View style={{ flex: 1 }}><Button label="Track food" onPress={() => router.push({ pathname: '/add/[meal]', params: { meal, date } })} /></View>
      </BottomBar>
    </View>
  );
}
