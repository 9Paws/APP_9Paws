import { useCallback, useState } from 'react';
import { getNetworkStateAsync, useNetworkState } from 'expo-network';

export interface NetworkStatus {
  isOffline: boolean;
  isConnected: boolean;
  isInternetReachable: boolean;
  refresh: () => Promise<{ isOffline: boolean }>;
}

export function useNetworkStatus(): NetworkStatus {
  const networkState = useNetworkState();
  const currentSignature = `${String(networkState.isConnected)}-${String(
    networkState.isInternetReachable,
  )}-${String(networkState.type)}`;

  const [manualOverride, setManualOverride] = useState<{
    signature: string;
    isConnected: boolean;
    isInternetReachable: boolean;
  } | null>(null);

  const activeOverride =
    manualOverride && manualOverride.signature === currentSignature
      ? manualOverride
      : null;

  const effectiveConnected =
    activeOverride?.isConnected ?? networkState.isConnected !== false;
  const effectiveReachable =
    activeOverride?.isInternetReachable ??
    networkState.isInternetReachable !== false;

  const isOffline = !effectiveConnected || !effectiveReachable;

  const refresh = useCallback(async (): Promise<{ isOffline: boolean }> => {
    try {
      const state = await getNetworkStateAsync();
      const connected = state.isConnected !== false;
      const reachable = state.isInternetReachable !== false;
      setManualOverride({
        signature: currentSignature,
        isConnected: connected,
        isInternetReachable: reachable,
      });
      return { isOffline: !connected || !reachable };
    } catch {
      return { isOffline: false };
    }
  }, [currentSignature]);

  return {
    isOffline,
    isConnected: effectiveConnected,
    isInternetReachable: effectiveReachable,
    refresh,
  };
}