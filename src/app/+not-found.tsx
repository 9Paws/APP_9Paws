import { Redirect, type Href } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';

export default function NotFoundScreen() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuestMode = useAuthStore((s) => s.isGuestMode);
  const isLoading = useAuthStore((s) => s.isLoading);

  if (isLoading) {
    return null;
  }

  const target: Href =
    isAuthenticated || isGuestMode ? '/(tabs)' : '/(auth)/login';

  return <Redirect href={target} />;
}
