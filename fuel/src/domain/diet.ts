/**
 * Checks a food against the diet preference using Open Food Facts tags
 * (ingredients_analysis_tags, allergens_tags, labels_tags, ingredients_tags).
 * Returns problems ("contains milk") and unknowns ("vegan status unknown").
 */
export type Diet = 'none' | 'vegetarian' | 'vegan' | 'pescatarian';
export type Avoid = 'gluten' | 'lactose' | 'nuts' | 'pork' | 'halal';
export interface FoodTags { analysis: string[]; allergens: string[]; labels: string[]; ingredients: string[] }

export interface DietCheck { fits: boolean; problems: string[]; unknown: string[] }

const has = (list: string[], ...tags: string[]) => tags.some((t) => list.includes(t));
const ALLERGEN_NAME: Record<string, string> = {
  'en:milk': 'milk', 'en:eggs': 'eggs', 'en:fish': 'fish', 'en:crustaceans': 'crustaceans', 'en:molluscs': 'molluscs',
  'en:gluten': 'gluten', 'en:nuts': 'nuts', 'en:peanuts': 'peanuts',
};
const MEATY = ['en:meat', 'en:pork', 'en:beef', 'en:chicken', 'en:poultry', 'en:ham', 'en:bacon', 'en:gelatin', 'en:gelatine', 'en:lard'];
const PORKY = ['en:pork', 'en:ham', 'en:bacon', 'en:lard', 'en:pork-gelatin', 'en:pork-fat'];

export function checkDiet(t: FoodTags, diet: Diet, avoid: Avoid[]): DietCheck {
  const problems: string[] = [];
  const unknown: string[] = [];
  const animal = Object.keys(ALLERGEN_NAME).filter((a) => ['en:milk', 'en:eggs', 'en:fish', 'en:crustaceans', 'en:molluscs'].includes(a) && t.allergens.includes(a));

  if (diet === 'vegan') {
    if (has(t.analysis, 'en:non-vegan') || animal.length || has(t.ingredients, ...MEATY)) {
      problems.push(`not vegan${animal.length ? ` (contains ${animal.map((a) => ALLERGEN_NAME[a]).join(', ')})` : ''}`);
    } else if (!has(t.analysis, 'en:vegan') && !has(t.labels, 'en:vegan')) unknown.push('vegan status unknown');
  }
  if (diet === 'vegetarian' || diet === 'pescatarian') {
    const fish = has(t.allergens, 'en:fish', 'en:crustaceans', 'en:molluscs');
    const meat = has(t.ingredients, ...MEATY);
    if (meat || (has(t.analysis, 'en:non-vegetarian') && !(diet === 'pescatarian' && fish))) {
      problems.push(diet === 'vegetarian' ? `not vegetarian${fish ? ' (contains fish)' : ''}` : 'contains meat');
    } else if (diet === 'vegetarian' && fish) problems.push('not vegetarian (contains fish)');
    else if (!has(t.analysis, 'en:vegetarian', 'en:vegan') && !has(t.labels, 'en:vegetarian', 'en:vegan')) unknown.push(`${diet} status unknown`);
  }
  if (avoid.includes('gluten') && t.allergens.includes('en:gluten') && !has(t.labels, 'en:gluten-free', 'en:no-gluten')) problems.push('contains gluten');
  if (avoid.includes('lactose') && t.allergens.includes('en:milk') && !has(t.labels, 'en:lactose-free', 'en:no-lactose')) problems.push('contains milk (lactose)');
  if (avoid.includes('nuts') && has(t.allergens, 'en:nuts', 'en:peanuts')) problems.push('contains nuts');
  if (avoid.includes('pork') && has(t.ingredients, ...PORKY)) problems.push('contains pork');
  if (avoid.includes('halal') && !has(t.labels, 'en:halal')) unknown.push('not labelled halal');
  return { fits: problems.length === 0 && unknown.length === 0, problems, unknown };
}

/** "This product is not vegan (contains milk), contains gluten." */
export function dietMessage(c: DietCheck) {
  const parts = [...c.problems, ...c.unknown];
  return parts.length ? `This product is ${parts.join(', ')}.`.replace('is contains', 'contains') : '';
}
