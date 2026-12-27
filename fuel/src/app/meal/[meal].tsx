import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { showAlert } from '../../components/Dialog';
import { EntryModal, num } from '../../components/EntryModal';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Txt';
import { BottomBar, Button, Card, styles } from '../../components/ui';
import { useLoad } from '../../components/widgets/common';
import { fmt, GoalRows, Section } from '../../components/widgets/Section';
import { localDate, mealGoal, MEAL_LABEL, MEALS, shiftDate, splitPortion, sumMacros, type Meal } from '../../domain/meals';
import { clearMeal, copyFood, deleteFood, foodForDate, listFavorites, toggleFavorite, updateFood, type FoodEntry } from '../../repo/food';
import { getGoals, getMealSplit } from '../../repo/kv';
import { saveRecipe } from '../../repo/recipes';
import { colors } from '../../theme/colors';

/** One meal of a day: totals, progress against the meal's goal and the logged foods. */
export default function MealPage() {
  const params = useLocalSearchParams<{ meal: string; date?: string }>();
  const meal: Meal = MEALS.find((m) => m === params.meal) ?? 'breakfast';
  const today = localDate();
  const date = params.date ?? today;
  const label = MEAL_LABEL[meal];
  const db = useSQLiteContext();
  const [data, bump] = useLoad(async () => ({
    items: (await foodForDate(db, date)).filter((f) => f.meal === meal), goals: await getGoals(db), split: await getMealSplit(db), favs: await listFavorites(db),
  }), [db, date, meal]);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<FoodEntry | null>(null);

  const items = data?.items ?? [];
  const total = sumMacros(items);
  const isFav = (f: FoodEntry) => (data?.favs ?? []).some((x) => x.name === f.name);

  const itemMenu = (f: FoodEntry) => showAlert(f.name, `${fmt(f.calories)} kcal · carbs ${fmt(f.carbsG)} · protein ${fmt(f.proteinG)} · fat ${fmt(f.fatG)} g`, [
    { text: 'Edit amount', onPress: () => setEditing(f) },
    { text: isFav(f) ? 'Remove from favorites' : 'Add to favorites', onPress: async () => { await toggleFavorite(db, f); bump(); } },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteFood(db, f.id); bump(); } },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const copy = async (from: string, to: string) => {
    const n = await copyFood(db, from, to, meal);
    if (!n) showAlert('Nothing to copy', `${label} is empty on that day.`);
    bump();
  };
  const menu = () => showAlert(label, undefined, [
    { text: 'Copy from the day before', onPress: () => copy(shiftDate(date, -1), date) },
    ...(items.length ? [
      date === today ? { text: 'Copy to tomorrow', onPress: () => copy(date, shiftDate(date, 1)) } : { text: 'Copy to today', onPress: () => copy(date, today) },
      { text: 'Save as meal', onPress: () => setSaving(true) },
      { text: 'Clear meal', style: 'destructive' as const, onPress: async () => { await clearMeal(db, date, meal); bump(); } },
    ] : []),
    { text: 'Cancel', style: 'cancel' as const },
  ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{
        title: label,
        headerRight: () => (
          <Pressable onPress={menu} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${label} options`} style={{ padding: 6 }}>
            <Icon name="more" size={22} color={colors.text} />
          </Pressable>
        ),
      }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32, gap: 18 }]}>
        <Card style={{ padding: 0 }}>
          <View style={{ flexDirection: 'row' }}>
            <Cell value={`${fmt(total.calories)} kcal`} label="Calories" />
            <Cell value={`${total.carbsG.toFixed(1)} g`} label="Carbs" left />
          </View>
          <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border }}>
            <Cell value={`${total.proteinG.toFixed(1)} g`} label="Protein" />
            <Cell value={`${total.fatG.toFixed(1)} g`} label="Fat" left />
          </View>
        </Card>
        {data && <Section title="Goal"><Card><GoalRows total={total} goal={mealGoal(data.goals, data.split, meal)} /></Card></Section>}
        <Section title="Foods">
          <Card style={{ paddingVertical: 0 }}>
            {items.map((f, i) => {
              const { title, portion } = splitPortion(f.name);
              return (
                <Pressable key={f.id} onPress={() => itemMenu(f)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: colors.text, fontSize: 16 }} numberOfLines={1}>{title}</Text>
                    <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                      {portion ? `${portion} · ` : ''}C {fmt(f.carbsG)} · P {fmt(f.proteinG)} · F {fmt(f.fatG)}{isFav(f) ? ' · favorite' : ''}
                    </Text>
                  </View>
                  <Text style={{ color: colors.text, fontSize: 15 }}>{fmt(f.calories)} kcal</Text>
                  <Icon name="more" size={18} color={colors.textDim} />
                </Pressable>
              );
            })}
            {data && !items.length && <Text style={[styles.dim, { paddingVertical: 18, textAlign: 'center' }]}>Nothing logged yet</Text>}
          </Card>
        </Section>
      </ScrollView>
      <BottomBar>
        <View style={{ flex: 1 }}><Button label="Track now" onPress={() => router.push({ pathname: '/add/[meal]', params: { meal, date } })} /></View>
      </BottomBar>
      <EntryModal
        visible={saving}
        title="Save as meal"
        fields={[{ key: 'name', label: 'Name', initial: `My ${label.toLowerCase()}` }]}
        onClose={() => setSaving(false)}
        onSave={async (v) => {
          await saveRecipe(db, null, { name: v.name?.trim() || 'Meal', servings: 1, ingredients: items.map(({ name, calories, proteinG, fatG, carbsG }) => ({ name, calories, proteinG, fatG, carbsG })) });
          setSaving(false);
          bump();
          showAlert('Saved', 'Find it under Saved meals to log it in one tap.');
        }}
      />
      <EntryModal
        visible={editing != null}
        title={editing ? `Edit ${editing.name}` : ''}
        fields={editing ? [
          { key: 'x', label: 'Amount (× what you logged, e.g. 1.5 or 0.5)', numeric: true, initial: '1' },
          { key: 'kcal', label: 'Calories (kcal)', numeric: true, initial: String(Math.round(editing.calories)) },
          { key: 'c', label: 'Carbs (g)', numeric: true, initial: String(Math.round(editing.carbsG * 10) / 10) },
          { key: 'p', label: 'Protein (g)', numeric: true, initial: String(Math.round(editing.proteinG * 10) / 10) },
          { key: 'f', label: 'Fat (g)', numeric: true, initial: String(Math.round(editing.fatG * 10) / 10) },
        ] : []}
        onClose={() => setEditing(null)}
        onSave={async (v) => {
          if (!editing) return;
          const n = (k: string) => { const x = num(v[k]); return x != null && x >= 0 ? x : null; };
          const x = n('x') ?? 1;
          await updateFood(db, editing.id, {
            name: editing.name, calories: (n('kcal') ?? editing.calories) * x,
            proteinG: (n('p') ?? editing.proteinG) * x, fatG: (n('f') ?? editing.fatG) * x, carbsG: (n('c') ?? editing.carbsG) * x,
          });
          setEditing(null);
          bump();
        }}
      />
    </View>
  );
}

function Cell({ value, label, left }: { value: string; label: string; left?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 14, borderLeftWidth: left ? 1 : 0, borderLeftColor: colors.border }}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: colors.textDim, fontSize: 13 }}>{label}</Text>
    </View>
  );
}
