import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { hasToken } from '../src/services/api';

/** Gate: logged in → tabs, otherwise → login. */
export default function Index() {
  const [state, setState] = useState<'loading' | 'authed' | 'guest'>('loading');
  useEffect(() => {
    hasToken().then((ok) => setState(ok ? 'authed' : 'guest'));
  }, []);
  if (state === 'loading') {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color="#4F46E5" /></View>;
  }
  return <Redirect href={state === 'authed' ? '/(tabs)' : '/(auth)/login'} />;
}
