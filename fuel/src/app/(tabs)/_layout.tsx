import { View, type ColorValue } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { SubTabProvider, SubTabRow } from '../../components/SubTabs';
import { colors } from '../../theme/colors';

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
      <BottomTabBar {...props} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <SubTabProvider>
      <Tabs
        tabBar={TabBarWithSubTabs}
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '800', fontSize: 30, letterSpacing: -0.5 },
          headerTitleAlign: 'left',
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
