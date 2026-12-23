import '@/global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProviders } from '@/providers/app-providers';
import { useMobileTheme } from '@/providers/theme-provider';

function Navigation() {
  const { colors, resolvedTheme } = useMobileTheme();
  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="product/[categorySlug]/[productSlug]"
          options={{ title: 'Equipment details' }}
        />
        <Stack.Screen name="about" options={{ title: 'About us' }} />
        <Stack.Screen name="contact" options={{ title: 'Contact us' }} />
        <Stack.Screen
          name="enquiry"
          options={{ title: 'Send equipment enquiry' }}
        />
        <Stack.Screen
          name="confirmation"
          options={{ headerBackVisible: false, title: 'Enquiry received' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <Navigation />
    </AppProviders>
  );
}
