import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { clearToken, getStoredToken, isTokenExpired } from '../src/services/api';
import { colors } from '../src/theme';

/** Gate: a live token → tabs, otherwise → login. An expired (or malformed)
 * stored token is cleared here, so the app never makes a call that is
 * guaranteed to 401 and never lands the user on a "Could not load" screen. */
export default function Index() {
  const [state, setState] = useState<'loading' | 'authed' | 'guest'>('loading');
  useEffect(() => {
    (async () => {
      const token = await getStoredToken();
      if (isTokenExpired(token)) {
        await clearToken();
        setState('guest');
      } else {
        setState('authed');
      }
    })();
  }, []);
  if (state === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.parchment }}>
        <ActivityIndicator size="large" color={colors.action} />
      </View>
    );
  }
  return <Redirect href={state === 'authed' ? '/(tabs)' : '/(auth)/login'} />;
}
