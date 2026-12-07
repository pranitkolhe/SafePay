import { Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

/** Root layout. Inter is loaded via expo-font; the app renders regardless
 * of whether font loading succeeds — if it fails, React Native falls back
 * to the system font (SF Pro on iOS) and nothing breaks. */
export default function RootLayout() {
  useFonts({ Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="send-money" options={{ presentation: 'modal' }} />
        <Stack.Screen name="request-money" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-money" options={{ presentation: 'modal' }} />
        <Stack.Screen name="transaction-detail" />
        <Stack.Screen name="verify-payment" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="my-qr" />
        <Stack.Screen name="bills" />
        <Stack.Screen name="notifications" />
      </Stack>
    </GestureHandlerRootView>
  );
}
