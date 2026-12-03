import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider, type Theme as NavigationTheme } from 'expo-router';
import Stack from 'expo-router/stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { HeaderClose } from '@/components/ui';
import { GroupsProvider, useGroups } from '@/features/groups';
import { fontFamilies, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  // If fonts fail to load we continue with system fonts rather than block the app.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <GroupsProvider>
          <AppNavigator />
        </GroupsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppNavigator() {
  const { colors, scheme } = useTheme();
  const { hydrated } = useGroups();

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => undefined);
  }, [hydrated]);

  const navigationTheme = useMemo<NavigationTheme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [colors, scheme]);

  if (!hydrated) return null;

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fontFamilies.displayBold, fontSize: 17 },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
        <Stack.Screen name="groups/new" options={{ title: 'New group', presentation: 'modal', headerLeft: () => <HeaderClose /> }} />
        <Stack.Screen name="groups/[groupId]/index" options={{ title: 'Group' }} />
        <Stack.Screen name="groups/[groupId]/split" options={{ title: 'Split a bill', presentation: 'modal', headerLeft: () => <HeaderClose /> }} />
        <Stack.Screen name="groups/[groupId]/receipt" options={{ title: 'Split by items', presentation: 'modal', headerLeft: () => <HeaderClose /> }} />
        <Stack.Screen name="groups/[groupId]/settle" options={{ title: 'Settle up' }} />
        <Stack.Screen name="groups/[groupId]/expenses/[expenseId]" options={{ title: 'Expense' }} />
        <Stack.Screen name="groups/[groupId]/invite" options={{ title: 'Invite friends' }} />
        <Stack.Screen name="join/[code]" options={{ title: 'Join group' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}
