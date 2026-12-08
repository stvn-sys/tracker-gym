import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useKeyboardHeight } from '../components/useKeyboardHeight';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DialogHost } from '../components/Dialog';
import { DataVersionProvider } from '../components/DataVersion';
import { PrefsProvider, usePrefs } from '../components/Prefs';
import { Text } from '../components/Txt';
import { ProfileProvider } from '../components/ProfileContext';
import { ReminderSync } from '../components/Reminders';
import { Onboarding } from '../components/Onboarding';
import { GymWizard } from '../components/GymWizard';
import { ExerciseGymMigration } from '../components/ExerciseGymMigration';
import { DB_NAME, initDatabase } from '../db/client';
import { colors, fonts } from '../theme/colors';
import { useFonts } from 'expo-font';
import { IBMPlexMono_400Regular, IBMPlexMono_700Bold } from '@expo-google-fonts/ibm-plex-mono';
import { Silkscreen_400Regular } from '@expo-google-fonts/silkscreen';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

function ThemedApp() {
  const { prefs } = usePrefs();
  const keyboard = useKeyboardHeight();
  // Re-mount the navigator when the look changes so every screen picks up the new colors.
  return (
    <DataVersionProvider key={`${prefs.theme}-${prefs.accent}-${prefs.retroBg}-${prefs.retroInk}`}>
      <StatusBar style={isLight(colors.bg) ? 'dark' : 'light'} />
      {/* Lifts every screen above the keyboard so the focused field stays visible. */}
      <View style={{ flex: 1, paddingBottom: keyboard, backgroundColor: colors.bg }}>
      {!prefs.onboarded ? <Onboarding /> : !prefs.gymSetupDone ? <GymWizard /> : (
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerTitleStyle: fonts.bold ? { fontFamily: fonts.bold } : { fontWeight: '700' },
          // Titles in full caps (headerTitleStyle can't transform text).
          headerTitle: ({ children }) => <Text numberOfLines={1} style={[{ textTransform: 'uppercase', color: colors.text, fontSize: 18 }, fonts.bold ? { fontFamily: fonts.bold } : { fontWeight: '700' }]}>{children}</Text>,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      )}
      </View>
      <DialogHost />
      <ReminderSync />
      <ExerciseGymMigration />
    </DataVersionProvider>
  );
}

/** Perceived brightness: light backgrounds get a dark status bar. */
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
};

export default function RootLayout() {
  // Fonts of the retro look (bundled with the app).
  const [fontsLoaded] = useFonts({ IBMPlexMono_400Regular, IBMPlexMono_700Bold, Silkscreen_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (!fontsLoaded) return null;
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase}>
      <ProfileProvider>
        <PrefsProvider>
          <ThemedApp />
        </PrefsProvider>
      </ProfileProvider>
    </SQLiteProvider>
  );
}
