import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthProvider';
import { BookingDraftProvider } from './src/booking/BookingDraftProvider';
import { CartProvider } from './src/cart/CartProvider';
import { ErrorBoundary } from './src/components/feedback/ErrorBoundary';
import { configError } from './src/config/env';
import { queryClient, syncQueriesWithAppState } from './src/lib/queryClient';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ConfigErrorScreen } from './src/screens/system/ConfigErrorScreen';
import { fontAssets } from './src/theme';
import { logger } from './src/utils/logger';

// Keep the native splash screen up until the fonts are ready, so text never flashes in the wrong font
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    if (fontError) logger.warn('The app fonts could not be loaded, so the system font is used', fontError);
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontError]);

  useEffect(() => syncQueriesWithAppState(), []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ErrorBoundary>
        {configError ? (
          <ConfigErrorScreen message={configError} />
        ) : (
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <CartProvider>
                <BookingDraftProvider>
                  <RootNavigator />
                </BookingDraftProvider>
              </CartProvider>
            </AuthProvider>
          </QueryClientProvider>
        )}
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
