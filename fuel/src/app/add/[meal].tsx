import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { showAlert } from '../../components/Dialog';
import { EntryModal, num } from '../../components/EntryModal';
import { Amount, portionOf } from '../../components/food/Amount';
import { askYesNo, confirmAdd } from '../../components/food/dietConfirm';
import { Scanner, WEB_NOTE } from '../../components/food/Scanner';
import { Icon, type IconName } from '../../components/Icon';
import { usePrefs } from '../../components/Prefs';
import { Text, TextInput } from '../../components/Txt';
import { BottomBar, Button, Chip, styles } from '../../components/ui';
import { useLoad } from '../../components/widgets/common';
import { PlusButton } from '../../components/widgets/MealsCard';
import { fmt } from '../../components/widgets/Section';
import { checkDiet, dietMessage } from '../../domain/diet';
import { localDate, MEAL_LABEL, MEALS, splitPortion, type Meal } from '../../domain/meals';
import { addFood, frequentFoods, listFavorites, recentFoods, rememberDiet, type FoodInput } from '../../repo/food';
import { lookupBarcode, searchFoods, type FoodProduct } from '../../repo/foodApi';
import { listRecipes, logServing, perServing } from '../../repo/recipes';
import { colors } from '../../theme/colors';

type Mode = 'search' | 'scan' | 'saved';
type ListKind = 'frequent' | 'recent' | 'favorites';
const LISTS: { kind: ListKind; label: string }[] = [{ kind: 'frequent', label: 'Frequent' }, { kind: 'recent', label: 'Recent' }, { kind: 'favorites', label: 'Favorites' }];

/** Add food to a meal. Stays open so several foods can be added; "Done" closes it. */
export default function AddFood() {
  const params = useLocalSearchParams<{ meal: string; date?: string }>();
  const [meal, setMeal] = useState<Meal>(() => MEALS.find((m) => m === params.meal) ?? 'breakfast');
  const [date] = useState(() => params.date ?? localDate());
  const db = useSQLiteContext();
  const { prefs } = usePrefs();

  const [mode, setMode] = useState<Mode>('search');
  const [product, setProduct] = useState<FoodProduct | null>(null);
  const [manual, setManual] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodProduct[] | null>(null);
  const [list, setList] = useState<ListKind>('frequent');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // What was added on this visit: the counter, and which rows show a check mark.
  const [count, setCount] = useState(0);
  const [added, setAdded] = useState<string[]>([]);

  const [data, bump] = useLoad(async () => ({
    frequent: await frequentFoods(db), recent: await recentFoods(db, 30), favorites: await listFavorites(db), recipes: await listRecipes(db),
  }), [db]);

  // Android back: from the amount or the scanner to the list first.
  const inner = product != null || mode === 'scan';
  useEffect(() => {
    if (!inner) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setProduct(null); setMode('search'); return true; });
    return () => sub.remove();
  }, [inner]);

  const mark = (key: string) => { setCount((c) => c + 1); setAdded((a) => [...a, key]); bump(); };
  const add = async (f: FoodInput, key: string) => { await addFood(db, date, meal, f); mark(key); };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch {
      setError(Platform.OS === 'web' ? WEB_NOTE : 'Could not reach the food database. Check your internet connection and try again.');
    } finally { setBusy(false); }
  };
  const search = () => { if (query.trim()) run(async () => setResults(await searchFoods(query))); };
  const type = (q: string) => { setQuery(q); setResults(null); setError(''); };
  const onCode = (code: string) => run(async () => {
    const p = await lookupBarcode(code).catch((e) => { setMode('search'); throw e; });
    setMode('search');
    if (p) setProduct(p);
    else setError(`Barcode ${code} is not in Open Food Facts (or has no nutrition data). Search by name or add it manually.`);
  });

  /** Diet check (vegan, allergens…) before a database food is added. */
  const addProduct = async (p: FoodProduct, f: FoodInput) => {
    const c = checkDiet(p.tags, prefs.diet, prefs.avoid);
    if (!c.fits && !(await confirmAdd(c.problems.length ? 'Doesn’t fit your diet' : 'Not sure it fits your diet', `${dietMessage(c)} Add it anyway?`))) return;
    await add(f, p.code);
    setProduct(null);
  };
  const dietOn = prefs.diet !== 'none' || prefs.avoid.length > 0;

  const chooseMeal = () => showAlert('Add to', undefined, [
    ...MEALS.map((m) => ({ text: MEAL_LABEL[m], onPress: () => { setMeal(m); setAdded([]); } })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);

  const q = query.trim().toLowerCase();
  const own = (data?.[list] ?? []).filter((f) => !q || f.name.toLowerCase().includes(q));
  const tile = (m: Mode) => mode === m && !product;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{
        headerTitle: () => (
          <Pressable onPress={chooseMeal} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Meal: ${MEAL_LABEL[meal]}, change`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{MEAL_LABEL[meal]}</Text>
            <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={16} color={colors.textDim} /></View>
          </Pressable>
        ),
      }} />
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 14 }}>
        <Tile icon="search" label="Search" on={tile('search')} onPress={() => { setProduct(null); setMode('search'); }} />
        <Tile icon="barcode" label="Barcode" on={tile('scan')} onPress={() => { setProduct(null); setError(''); setMode('scan'); }} />
        <Tile icon="folder" label="Saved" on={tile('saved')} onPress={() => { setProduct(null); setMode('saved'); }} />
        <Tile icon="pencil" label="Manual" on={false} onPress={() => setManual(true)} />
      </View>

      {product ? <Amount key={product.code} product={product} meal={meal} onAdd={(f) => addProduct(product, f)} />
        : mode === 'scan' ? <Scanner busy={busy} onCode={onCode} />
        : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
            {mode === 'search' && (
              <View style={{ gap: 12, marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, borderRadius: colors.retro ? 0 : 6, borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.surfaceAlt }}>
                  <Icon name="search" size={20} color={colors.textDim} />
                  <TextInput value={query} onChangeText={type} onSubmitEditing={search} returnKeyType="search"
                    placeholder={`What did you have${meal === 'snacks' ? '' : ` for ${meal}`}?`} placeholderTextColor={colors.textDim}
                    style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
                  {q.length > 0 && (
                    <Pressable onPress={search} style={{ alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 14, backgroundColor: colors.accent }}>
                      <Text style={{ color: colors.onAccent, fontWeight: '600' }}>Search</Text>
                    </Pressable>
                  )}
                </View>
                {!results && <View style={{ flexDirection: 'row', gap: 8 }}>{LISTS.map((l) => <Chip key={l.kind} label={l.label} active={list === l.kind} onPress={() => setList(l.kind)} />)}</View>}
                {busy && <ActivityIndicator color={colors.accent} style={{ marginVertical: 8 }} />}
                {error ? <Text style={[styles.dim, { lineHeight: 20 }]}>{error}</Text> : null}
              </View>
            )}

            {mode === 'search' && !results && own.map((f) => {
              const { title, portion } = splitPortion(f.name);
              return <Row key={f.name} title={title} sub={portion ?? macros(f)} kcal={f.calories} done={added.includes(f.name)} onAdd={() => add(f, f.name)} />;
            })}
            {mode === 'search' && !results && data && !own.length && !busy && !error && (
              <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 24 }]}>
                {q ? 'Not in your foods. Tap Search to look in the food database.' : list === 'favorites' ? 'No favorites yet. Tap a logged food to add it.' : 'Foods you log appear here.'}
              </Text>
            )}

            {mode === 'search' && results?.map((p) => {
              const grams = p.servingG ?? 100;
              const c = dietOn ? checkDiet(p.tags, prefs.diet, prefs.avoid) : null;
              return (
                <Row key={p.code} title={p.name} sub={`${p.brand ? `${p.brand} · ` : ''}${Math.round(grams)} g`} warn={c?.problems.length ? 'Doesn’t fit your diet' : undefined}
                  kcal={(p.per100.calories * grams) / 100} done={added.includes(p.code)}
                  onOpen={() => setProduct(p)} onAdd={() => addProduct(p, portionOf(p, grams))} />
              );
            })}
            {mode === 'search' && results?.length === 0 && !busy && <Text style={[styles.dim, { paddingVertical: 16 }]}>No foods with nutrition data found. Try other words, or add it manually.</Text>}
            {mode === 'search' && results && results.length > 0 && <Text style={[styles.dim, { fontSize: 11, textAlign: 'center', paddingTop: 14 }]}>Tap a food to choose the amount. Data from Open Food Facts (openfoodfacts.org), shared under ODbL.</Text>}

            {mode === 'saved' && data?.recipes.map((r) => (
              <Row key={r.id} title={r.name} sub={`1 serving · ${r.ingredients.length} ${r.ingredients.length === 1 ? 'food' : 'foods'}`} kcal={perServing(r).calories} done={added.includes(r.id)}
                onAdd={async () => { await logServing(db, r, date, meal); mark(r.id); }} />
            ))}
            {mode === 'saved' && data?.recipes.length === 0 && <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 24 }]}>Nothing saved yet. Open a meal and choose ⋯ › Save as meal.</Text>}
          </ScrollView>
        )}

      <BottomBar>
        <View accessibilityLabel={`${count} added`} style={{ width: 46, height: 46, borderRadius: colors.retro ? 0 : 6, borderWidth: 1.5, borderColor: count ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: count ? colors.accent : colors.textDim, fontSize: 17, fontWeight: '700' }}>{count}</Text>
        </View>
        <View style={{ flex: 1 }}><Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
      </BottomBar>

      <EntryModal
        visible={manual}
        title={`Add to ${MEAL_LABEL[meal]}`}
        fields={[
          { key: 'name', label: 'Name (optional)', placeholder: 'e.g. Greek yoghurt' },
          { key: 'kcal', label: 'Calories (kcal), empty = from macros', numeric: true },
          { key: 'c', label: 'Carbs (g)', numeric: true },
          { key: 'p', label: 'Protein (g)', numeric: true },
          { key: 'f', label: 'Fat (g)', numeric: true },
        ]}
        onClose={() => setManual(false)}
        onSave={async (v) => {
          const p = num(v.p) ?? 0, f = num(v.f) ?? 0, c = num(v.c) ?? 0;
          const kcal = num(v.kcal) ?? Math.round(p * 4 + f * 9 + c * 4);
          if (kcal <= 0) return;
          const food = { name: v.name?.trim() ?? '', calories: kcal, proteinG: p, fatG: f, carbsG: c };
          setManual(false);
          // Self-added food: ask whether it fits the diet.
          if (prefs.diet !== 'none') {
            const label = prefs.diet === 'vegan' ? 'vegan' : prefs.diet === 'vegetarian' ? 'vegetarian' : 'pescatarian (no meat)';
            const ok = await askYesNo(`Is ${food.name || 'this'} ${label}?`);
            await rememberDiet(db, food.name, prefs.diet, ok);
            if (!ok && !(await confirmAdd('Doesn’t fit your diet', `You said it isn’t ${label}. Add it anyway?`))) return;
          }
          await add(food, food.name);
        }}
      />
    </View>
  );
}

const macros = (f: FoodInput) => `C ${fmt(f.carbsG)} · P ${fmt(f.proteinG)} · F ${fmt(f.fatG)}`;

function Tile({ icon, label, on, onPress }: { icon: IconName; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flex: 1, gap: 6, alignItems: 'center' }}>
      <View style={{ alignSelf: 'stretch', height: 60, borderRadius: colors.retro ? 0 : 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
        borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accentDim : colors.surface }}>
        <Icon name={icon} size={26} color={on ? colors.accent : colors.text} />
      </View>
      <Text style={{ color: on ? colors.text : colors.textDim, fontSize: 13, fontWeight: on ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

/** Food row: name with portion, kcal and "+". Without onOpen, tapping the row adds it too. */
function Row({ title, sub, warn, kcal, done, onOpen, onAdd }: {
  title: string; sub: string; warn?: string; kcal: number; done: boolean; onOpen?: () => void; onAdd: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Pressable onPress={onOpen ?? onAdd} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingVertical: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.text, fontSize: 16 }} numberOfLines={1}>{title}</Text>
          <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>{sub}</Text>
          {warn && <Text style={{ color: colors.danger, fontSize: 12 }}>{warn}</Text>}
        </View>
        <Text style={{ color: colors.textDim, fontSize: 15 }}>{fmt(kcal)} kcal</Text>
      </Pressable>
      <PlusButton label={`Add ${title}`} onPress={onAdd} done={done} />
    </View>
  );
}
