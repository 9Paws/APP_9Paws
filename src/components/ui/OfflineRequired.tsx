import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { RefreshCw, WifiOff } from 'lucide-react-native';

interface OfflineRequiredProps {
  title: string;
  message: string;
  retryLabel: string;
  onRetry: () => void;
  isRetrying?: boolean;
}

export function OfflineRequired({
  title,
  message,
  retryLabel,
  onRetry,
  isRetrying = false,
}: OfflineRequiredProps) {
  return (
    <View className="flex-1 items-center justify-center bg-[#FDF8F2] px-8">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-[#FFF0EA]">
        <WifiOff size={30} color="#FF6B35" />
      </View>
      <Text className="mt-5 text-center text-lg font-extrabold text-[#1F2937]">{title}</Text>
      <Text className="mt-2 text-center text-sm leading-5 text-[#6B7280]">{message}</Text>
      <Pressable
        onPress={onRetry}
        disabled={isRetrying}
        className="mt-6 flex-row items-center gap-x-2 rounded-full bg-[#FF6B35] px-5 py-3 active:opacity-80"
        accessibilityRole="button"
      >
        <RefreshCw size={16} color="#FFFFFF" />
        <Text className="text-sm font-extrabold text-white">{retryLabel}</Text>
      </Pressable>
    </View>
  );
}
