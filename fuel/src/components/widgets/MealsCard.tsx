import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from '../Txt';
import { showAlert } from '../Dialog';
import { MEAL_LABEL, mealGoal, MEALS, shiftDate, sumMacros, type Meal } from '../../domain/meals';
import { copyFood, foodForDate } from '../../repo/food';
import { getGoals, getMealSplit } from '../../repo/kv';
import { colors } from '../../theme/colors';
import { Gauge } from '../Gauge';
import { Icon, type IconName } from '../Icon';
import { Card } from '../ui';
import { useLoad } from './common';
import { fmt, Section } from './Section';

export const MEAL_ICON: Record<Meal, IconName> = { breakfast: 'cup', lunch: 'bowl', dinner: 'food', snacks: 'apple' };

/** Square "+" button. */
export function PlusButton({ label, onPress, done }: { label: string; onPress: () => void; done?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}
      style={{ width: 38, height: 38, borderRadius: colors.retro ? 0 : 6, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.success : colors.surfaceAlt, borderWidth: 1, borderColor: done ? colors.success : colors.border }}>
      <Icon name={done ? 'check' : 'plus'} size={20} color={done ? colors.onAccent : colors.accent} />
    </Pressable>
  );
}

/** One row per meal: ring with progress, kcal against the meal's goal, and "+". */
export function MealsCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [data, bump] = useLoad(async () => ({ food: await foodForDate(db, date), goals: await getGoals(db), split: await getMealSplit(db) }), [db, date]);

  const copyDay = async () => {
    const n = await copyFood(db, shiftDate(date, -1), date);
    if (!n) showAlert('Nothing to copy', 'Nothing was logged the day before.');
    bump();
  };

  return (
    <Section title="Meals" link={data && data.food.length === 0 ? 'Copy day before' : undefined} onLink={copyDay}>
      <Card style={{ padding: 0 }}>
        {MEALS.map((m, i) => {
          const items = (data?.food ?? []).filter((f) => f.meal === m);
          const kcal = sumMacros(items).calories;
          const goal = data ? mealGoal(data.goals, data.split, m).calories : 0;
          return (
            <View key={m} style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <Pressable onPress={() => router.push({ pathname: '/meal/[meal]', params: { meal: m, date } })}
                style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 14, paddingRight: 12 }}>
                <Gauge value={goal > 0 ? kcal / goal : 0} size={46} width={4}>
                  <Icon name={MEAL_ICON[m]} size={20} color={colors.text} />
                </Gauge>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{MEAL_LABEL[m]}</Text>
                    <Icon name="chevron" size={14} color={colors.textDim} />
                  </View>
                  <Text style={{ color: colors.textDim, fontSize: 14 }}>{fmt(kcal)} / {fmt(goal)} kcal</Text>
                  {items.length > 0 && <Text style={{ color: colors.textDim, fontSize: 12 }} numberOfLines={1}>{items.map((f) => f.name).join(', ')}</Text>}
                </View>
              </Pressable>
              <PlusButton label={`Add to ${MEAL_LABEL[m]}`} onPress={() => router.push({ pathname: '/add/[meal]', params: { meal: m, date } })} />
            </View>
          );
        })}
      </Card>
    </Section>
  );
}
