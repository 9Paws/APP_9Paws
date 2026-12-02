import { Redirect, type Href } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';

export default function NotFoundScreen() {
  const { isAuthenticated, isGuestMode, isLoading } = useAuthStore();

  if (isLoading) {
    return null;
  }

  const target: Href =
    isAuthenticated || isGuestMode ? '/(tabs)' : '/(auth)/login';

  return <Redirect href={target} />;
}
