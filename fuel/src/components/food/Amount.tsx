import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text, TextInput } from '../Txt';
import { MEAL_LABEL, type Meal } from '../../domain/meals';
import type { FoodInput } from '../../repo/food';
import { forGrams, type FoodProduct } from '../../repo/foodApi';
import { colors } from '../../theme/colors';
import { Button, Card, Chip, ChipRow, inputStyle, styles } from '../ui';
import { fmt } from '../widgets/Section';

/** A product's amount in grams as a food to log. */
export const portionOf = (product: FoodProduct, grams: number): FoodInput => ({
  name: `${product.name}${product.brand ? ` (${product.brand})` : ''} · ${Math.round(grams)} g`, ...forGrams(product, grams),
});

/** Choose how many grams of a product to log. */
export function Amount({ product, meal, onAdd }: { product: FoodProduct; meal: Meal; onAdd: (f: FoodInput) => void }) {
  const [grams, setGrams] = useState(String(product.servingG ?? 100));
  const g = parseFloat(grams.replace(',', '.'));
  const valid = Number.isFinite(g) && g > 0;
  const m = valid ? forGrams(product, g) : null;
  const presets = [
    ...(product.servingG ? [{ label: `1 serving (${product.servingLabel ?? `${product.servingG} g`})`, g: product.servingG }] : []),
    ...(product.servingG ? [{ label: '2 servings', g: product.servingG * 2 }] : []),
    { label: '100 g', g: 100 },
  ];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14 }}>
      <View>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 18 }}>{product.name}</Text>
        {product.brand && <Text style={styles.dim}>{product.brand}</Text>}
      </View>
      <Text style={styles.dim}>Amount (grams)</Text>
      <TextInput value={grams} onChangeText={setGrams} keyboardType="decimal-pad" selectTextOnFocus style={inputStyle} />
      <ChipRow wrap>
        {presets.map((p) => <Chip key={p.label} label={p.label} active={valid && g === p.g} onPress={() => setGrams(String(p.g))} />)}
      </ChipRow>
      <Card style={{ flexDirection: 'row', paddingHorizontal: 8 }}>
        {([['kcal', m?.calories], ['carbs', m?.carbsG], ['protein', m?.proteinG], ['fat', m?.fatG]] as const).map(([label, v]) => (
          <View key={label} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{v == null ? '–' : `${fmt(v)}${label === 'kcal' ? '' : ' g'}`}</Text>
            <Text style={{ color: colors.textDim, fontSize: 13 }}>{label}</Text>
          </View>
        ))}
      </Card>
      <Button label={`Add to ${MEAL_LABEL[meal]}`} onPress={() => { if (valid) onAdd(portionOf(product, g)); }} />
    </ScrollView>
  );
}
