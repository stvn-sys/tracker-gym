import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Text } from '../../components/Txt';
import { RecipesView } from '../../components/food/RecipesView';
import { styles } from '../../components/ui';
import { localDate } from '../../domain/meals';

/** Saved meals and recipes, logged to today. */
export default function Recipes() {
  const [today] = useState(() => localDate());
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 40 }]}>
      <Text style={styles.dim}>Save a meal from its ⋯ menu on the Food tab, or build a recipe once and log it whenever you eat it.</Text>
      <RecipesView date={today} />
    </ScrollView>
  );
}
