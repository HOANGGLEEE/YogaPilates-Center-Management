import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Palette } from '@/constants/theme';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/context/AuthContext';

SplashScreen.preventAutoHideAsync();

function AuthStack() {
  const { ready, user } = useAuth();
  if (!ready) return null;
  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="verify-otp" />
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="index" />
          <Stack.Screen name="packages" />
          <Stack.Screen name="product" />
          <Stack.Screen name="pt" />
          <Stack.Screen name="classes" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="product-detail" />
          <Stack.Screen name="package-detail" />
          <Stack.Screen name="package-enrollment" />
          <Stack.Screen name="package-payment" />
          <Stack.Screen name="check-in-pass" />
          <Stack.Screen name="check-in-history" />
          <Stack.Screen name="membership-detail" />
          <Stack.Screen name="cart" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="order-payment" />
          <Stack.Screen name="orders" />
          <Stack.Screen name="transaction-history" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="password-change" />
          <Stack.Screen name="pt-detail" />
          <Stack.Screen name="pt-booking" />
          <Stack.Screen name="pt-schedule" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="ai-chat" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
export default function RootLayout() {
  return (
    <ThemeProvider value={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: Palette.accentInk, background: Palette.background, card: Palette.surface, text: Palette.text, border: Palette.border, notification: Palette.error } }}>
      <AuthProvider>
        <AuthStack />
      </AuthProvider>
    </ThemeProvider>
  );
}
