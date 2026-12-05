import { View, type ColorValue } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { MiniWorkoutBar } from '../../components/MiniWorkoutBar';
import { colors } from '../../theme/colors';

function icon(name: IconName) {
  const TabIcon = ({ color }: { color: ColorValue }) => <Icon name={name} size={24} color={String(color)} />;
  return TabIcon;
}

/** Tab bar with the minimized workout bar on top. */
function TabBarWithMiniBar(props: BottomTabBarProps) {
  return (
    <View style={{ backgroundColor: colors.bg }}>
      <MiniWorkoutBar />
      <BottomTabBar {...props} />
    </View>
  );
}

export default function TabsLayout() {
  return (
      <Tabs
        tabBar={TabBarWithMiniBar}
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
        <Tabs.Screen name="index" options={{ title: 'Routines', tabBarIcon: icon('dumbbell') }} />
        <Tabs.Screen name="log" options={{ title: 'Log', tabBarIcon: icon('calendar') }} />
        <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: icon('folder') }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('gear') }} />
      </Tabs>
  );
}
