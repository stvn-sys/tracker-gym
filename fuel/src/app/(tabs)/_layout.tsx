import { Pressable, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/Txt';
import { router } from 'expo-router';
import { Icon, type IconName } from '../../components/Icon';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { SubTabProvider, SubTabRow } from '../../components/SubTabs';
import { colors, fonts } from '../../theme/colors';
import { foodDay } from '../../components/foodDay';
import { localDate, mealForTime } from '../../domain/meals';

function icon(name: IconName) {
  const TabIcon = ({ color }: { color: ColorValue }) => <Icon name={name} size={24} color={String(color)} />;
  return TabIcon;
}

/** Sub-tabs of the selected tab, stacked on top of the normal tab bar. */
function TabBarWithSubTabs(props: BottomTabBarProps) {
  const route = props.state.routes[props.state.index].name;
  return (
    <View style={{ backgroundColor: colors.bg }}>
      <SubTabRow route={route} />
      {colors.retro ? <TextTabBar {...props} /> : colors.mf ? <IconTabBar {...props} /> : <BottomTabBar {...props} />}
    </View>
  );
}

/** Icon tab bar with labels and a big round "+" in the middle (adds food to the current meal). */
function IconTabBar({ state, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const items = state.routes.map((r, i) => {
    const on = state.index === i;
    const o = descriptors[r.key].options;
    const c = on ? colors.text : colors.textDim;
    return (
      <Pressable key={r.key} hitSlop={6} onPress={() => { if (!on) router.navigate(r.name === 'index' ? '/' : (`/${r.name}` as '/')); }}
        style={{ flex: 1, alignItems: 'center', gap: 4 }}>
        {o.tabBarIcon?.({ focused: on, color: c, size: 24 })}
        <Text style={{ color: c, fontSize: 11, fontWeight: on ? '600' : '500' }} numberOfLines={1}>{String(o.title ?? r.name)}</Text>
      </Pressable>
    );
  });
  const mid = Math.ceil(items.length / 2);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: insets.bottom + 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.mf ? colors.surface : undefined }}>
      {items.slice(0, mid)}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Pressable accessibilityLabel="Add food" onPress={() => router.push({ pathname: '/add/[meal]', params: { meal: mealForTime(), date: foodDay.date ?? localDate() } })}
          style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: -6 }}>
          <Text style={{ color: colors.onAccent, fontSize: 30, lineHeight: 34, fontWeight: '500' }}>+</Text>
        </Pressable>
      </View>
      {items.slice(mid)}
    </View>
  );
}

/** Retro tab bar: a rule on top, caps labels in the pixel font, an ink bar under the active tab. */
function TextTabBar({ state, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ borderTopWidth: 2, borderTopColor: colors.text, marginHorizontal: 16, paddingTop: 14, paddingBottom: insets.bottom + 14, flexDirection: 'row', justifyContent: 'space-between' }}>
      {state.routes.map((r, i) => {
        const on = state.index === i;
        const label = String(descriptors[r.key].options.title ?? r.name).toUpperCase();
        return (
          <Pressable key={r.key} hitSlop={10} onPress={() => { if (!on) router.navigate(r.name === 'index' ? '/' : (`/${r.name}` as '/')); }} style={{ alignItems: 'stretch', minWidth: 64 }}>
            <Text style={{ color: on ? colors.text : colors.textDim, fontSize: 12, letterSpacing: 1.5, textAlign: 'center' }}>{label}</Text>
            <View style={{ height: 8, marginTop: 8, backgroundColor: on ? colors.text : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <SubTabProvider>
      <Tabs
        tabBar={TabBarWithSubTabs}
        screenOptions={{
          headerStyle: { backgroundColor: colors.mf ? colors.surface : colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: colors.mf ? { fontFamily: fonts.bold, fontSize: 22, letterSpacing: 0 } : fonts.bold ? { fontFamily: fonts.bold, fontSize: 28 } : { fontWeight: '800', fontSize: 30, letterSpacing: -0.5 },
          headerTitleAlign: 'left',
          headerTitle: ({ children }) => <Text numberOfLines={1} style={{ textTransform: 'uppercase', color: colors.text, fontFamily: fonts.bold, fontSize: 22 }}>{children}</Text>,
          headerShadowVisible: false,
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.surface },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textDim,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Food', tabBarIcon: icon('food') }} />
        <Tabs.Screen name="recipes" options={{ title: 'Saved meals', tabBarIcon: icon('folder') }} />
        <Tabs.Screen name="weight" options={{ title: 'Weight', tabBarIcon: icon('target') }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('gear') }} />
      </Tabs>
    </SubTabProvider>
  );
}
