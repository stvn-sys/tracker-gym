import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Txt';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { mealForTime, MEAL_LABEL, MEALS, type Meal } from '../../domain/meals';
import { addFood } from '../../repo/food';
import { listRecipes, perServing, type Recipe } from '../../repo/recipes';
import { colors } from '../../theme/colors';
import { showAlert } from '../Dialog';
import { Button, Card, Chip, ChipRow, inputStyle, styles } from '../ui';
import { useLoad } from '../widgets/common';
import { useKeyboardHeight } from '../useKeyboardHeight';

const macroLine = (m: { calories: number; proteinG: number; fatG: number; carbsG: number }) =>
  `${Math.round(m.calories)} kcal · P${Math.round(m.proteinG)} F${Math.round(m.fatG)} C${Math.round(m.carbsG)}`;

/** Saved recipes; log a number of servings to a meal in one tap. */
export function RecipesView({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [recipes, bump] = useLoad(() => listRecipes(db), [db]);
  const [logging, setLogging] = useState<Recipe | null>(null);

  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={() => router.push('/recipe/new')}
        style={{ borderRadius: colors.retro ? 0 : 14, borderWidth: 1, borderColor: colors.accent, borderStyle: 'dashed', paddingVertical: 14, alignItems: 'center' }}>
        <Text style={{ color: colors.accent, fontWeight: '800' }}>+ New recipe or meal</Text>
      </Pressable>
      {recipes?.length === 0 && (
        <Text style={styles.dim}>Nothing saved yet. Save a meal from its ⋯ menu, or add a recipe’s ingredients once and log it whenever you eat it.</Text>
      )}
      {recipes?.map((r) => (
        <Card key={r.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: '800', fontSize: 17 }]}>{r.name}</Text>
              <Text style={styles.dim}>{r.ingredients.length} ingredients · {r.servings} {r.servings === 1 ? 'serving' : 'servings'}</Text>
            </View>
            <Pressable onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} hitSlop={8}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: colors.retro ? 0 : 10, backgroundColor: colors.surfaceAlt }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Edit</Text>
            </Pressable>
          </View>
          <Text style={{ color: colors.accent }}>Per serving: {macroLine(perServing(r))}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Pressable onPress={async () => {
              const m = mealForTime();
              const k = 1 / (r.servings > 0 ? r.servings : 1);
              for (const i of r.ingredients) await addFood(db, date, m, { name: i.name, calories: i.calories * k, proteinG: i.proteinG * k, fatG: i.fatG * k, carbsG: i.carbsG * k });
              showAlert('Logged', `${r.name} added to ${MEAL_LABEL[m]}.`);
              bump();
            }} style={{ flex: 1, borderRadius: colors.retro ? 0 : 12, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.accent }}>
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>+ {MEAL_LABEL[mealForTime()]}</Text>
            </Pressable>
            <Pressable onPress={() => setLogging(r)}
              style={{ flex: 1, borderRadius: colors.retro ? 0 : 12, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.accentDim }}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>Choose amount…</Text>
            </Pressable>
          </View>
        </Card>
      ))}
      {logging && <LogRecipe recipe={logging} date={date} onClose={() => setLogging(null)} onDone={() => { setLogging(null); bump(); }} />}
    </View>
  );
}

function LogRecipe({ recipe, date, onClose, onDone }: { recipe: Recipe; date: string; onClose: () => void; onDone: () => void }) {
  const db = useSQLiteContext();
  const [meal, setMeal] = useState<Meal>(mealForTime());
  const [servings, setServings] = useState('1');
  const keyboard = useKeyboardHeight();
  const n = parseFloat(servings.replace(',', '.'));
  const ps = perServing(recipe);
  const valid = Number.isFinite(n) && n > 0;

  const save = async () => {
    if (!valid) return;
    await addFood(db, date, meal, {
      name: n === 1 ? recipe.name : `${recipe.name} (${n}×)`,
      calories: ps.calories * n, proteinG: ps.proteinG * n, fatG: ps.fatG * n, carbsG: ps.carbsG * n,
    });
    showAlert('Logged', `${recipe.name} added to ${MEAL_LABEL[meal]}.`);
    onDone();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={onClose} />
      <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 20, borderTopRightRadius: colors.retro ? 0 : 20, padding: 16, gap: 12, marginBottom: keyboard }}>
        <Text style={[styles.section, { marginTop: 0 }]}>Log {recipe.name}</Text>
        <Text style={styles.dim}>Meal</Text>
        <ChipRow wrap>
          {MEALS.map((m) => <Chip key={m} label={MEAL_LABEL[m]} active={meal === m} onPress={() => setMeal(m)} />)}
        </ChipRow>
        <Text style={styles.dim}>Servings</Text>
        <TextInput value={servings} onChangeText={setServings} keyboardType="decimal-pad" style={inputStyle} />
        {valid && <Text style={{ color: colors.accent }}>{macroLine({ calories: ps.calories * n, proteinG: ps.proteinG * n, fatG: ps.fatG * n, carbsG: ps.carbsG * n })}</Text>}
        <Button label="Add to log" onPress={save} />
      </View>
    </Modal>
  );
}
