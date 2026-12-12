import React from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Check, Delete } from 'lucide-react-native';

interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onTripleZero: () => void;
  onClear: () => void;
  onBackspace: () => void;
  onSave: () => void;
  accentColor?: string;
  saveLabel?: string;
}

function KeyButton({
  label,
  height,
  onPress,
  textClassName = 'text-xl font-bold text-text-main',
  bgClassName = 'bg-white border-[#EFE6DA]',
  accessibilityLabel,
}: {
  label: string;
  height: number;
  onPress: () => void;
  textClassName?: string;
  bgClassName?: string;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ height }}
      className={`flex-1 rounded-2xl border items-center justify-center shadow-sm active:opacity-75 ${bgClassName}`}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Text className={textClassName}>{label}</Text>
    </Pressable>
  );
}

export const NumericKeypad = React.memo(function NumericKeypad({
  onDigit,
  onTripleZero,
  onClear,
  onBackspace,
  onSave,
  accentColor = '#FF6B35',
  saveLabel,
}: NumericKeypadProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const isCompact = height < 720 || width < 365;
  const keyHeight = isCompact ? 46 : 54;
  const gapSize = isCompact ? 8 : 10;

  return (
    <View
      className="bg-[#F6EFE6] border-t border-[#ECE1D3] rounded-t-[28px] px-4 pt-3.5 shadow-sm"
      style={{ paddingBottom: Math.max(insets.bottom, isCompact ? 10 : 14) }}
    >
      {/* Row 1: 1 2 3 C */}
      <View className="flex-row" style={{ gap: gapSize, marginBottom: gapSize }}>
        <KeyButton label="1" height={keyHeight} onPress={() => onDigit('1')} />
        <KeyButton label="2" height={keyHeight} onPress={() => onDigit('2')} />
        <KeyButton label="3" height={keyHeight} onPress={() => onDigit('3')} />
        <KeyButton
          label="C"
          height={keyHeight}
          onPress={onClear}
          bgClassName="bg-[#FAF5EE] border-[#E8DDD0]"
          textClassName="text-lg font-extrabold text-text-muted"
          accessibilityLabel="Xóa toàn bộ số tiền"
        />
      </View>

      {/* Rows 2-4: Left 3x3 grid + Tall LƯU button on right */}
      <View className="flex-row" style={{ gap: gapSize }}>
        <View className="flex-[3]" style={{ gap: gapSize }}>
          <View className="flex-row" style={{ gap: gapSize }}>
            <KeyButton label="4" height={keyHeight} onPress={() => onDigit('4')} />
            <KeyButton label="5" height={keyHeight} onPress={() => onDigit('5')} />
            <KeyButton label="6" height={keyHeight} onPress={() => onDigit('6')} />
          </View>

          <View className="flex-row" style={{ gap: gapSize }}>
            <KeyButton label="7" height={keyHeight} onPress={() => onDigit('7')} />
            <KeyButton label="8" height={keyHeight} onPress={() => onDigit('8')} />
            <KeyButton label="9" height={keyHeight} onPress={() => onDigit('9')} />
          </View>

          <View className="flex-row" style={{ gap: gapSize }}>
            <KeyButton
              label="000"
              height={keyHeight}
              onPress={onTripleZero}
              bgClassName="bg-[#FAF5EE] border-[#E8DDD0]"
              textClassName="text-base font-extrabold text-text-main"
              accessibilityLabel="Thêm ba số không"
            />
            <KeyButton label="0" height={keyHeight} onPress={() => onDigit('0')} />
            <Pressable
              onPress={onBackspace}
              style={{ height: keyHeight }}
              className="flex-1 rounded-2xl bg-[#FAF5EE] border border-[#E8DDD0] items-center justify-center shadow-sm active:opacity-75"
              accessibilityRole="button"
              accessibilityLabel="Xóa một chữ số"
            >
              <Delete size={20} color="#4B5563" strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={onSave}
          className="flex-1 rounded-2xl items-center justify-center shadow-sm active:opacity-85"
          style={{ backgroundColor: accentColor }}
          accessibilityRole="button"
          accessibilityLabel={saveLabel ?? t('addTx.saveKey')}
        >
          <Check size={24} color="#FFFFFF" strokeWidth={3} />
          <Text className="mt-1 text-sm font-extrabold tracking-wide text-white">
            {saveLabel ?? t('addTx.saveKey')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});