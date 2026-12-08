import { Redirect } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuestMode = useAuthStore((s) => s.isGuestMode);
  const isLoading = useAuthStore((s) => s.isLoading);

  if (isLoading) {
    return null;
  }

  return <Redirect href={isAuthenticated || isGuestMode ? ('/(tabs)' as any) : ('/(auth)/login' as any)} />;
}
