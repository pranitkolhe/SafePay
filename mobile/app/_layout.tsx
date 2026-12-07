import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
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
        <Stack.Screen name="my-qr" />
        <Stack.Screen name="contacts" />
        <Stack.Screen name="bills" />
        <Stack.Screen name="notifications" />
      </Stack>
    </GestureHandlerRootView>
  );
}
