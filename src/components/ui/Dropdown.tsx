import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  withTiming,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { ChevronDown, Check } from 'lucide-react-native';

const GOLDEN = 1.27;

export interface DropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
}

interface DropdownProps {
  label: string;
  placeholder: string;
  value: string | null;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
}

export const Dropdown: React.FC<DropdownProps> = ({
  label,
  placeholder,
  value,
  options,
  onChange,
  className = '',
  disabled = false,
  required = false,
  error,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);

  const height = useSharedValue(0);
  const opacity = useSharedValue(0);
  const chevronRotation = useSharedValue(0);

  const containerRef = useRef<any>(null);
  const dropdownRef = useRef<any>(null);

  const MAX_DROPDOWN_HEIGHT = Math.round(Dimensions.get('window').height * 0.35);
  const ITEM_HEIGHT = Math.round(48 * GOLDEN);

  const toggleDropdown = () => {
    if (disabled) return;
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);

    if (nextOpen) {
      const contentHeight = Math.min(options.length * ITEM_HEIGHT, MAX_DROPDOWN_HEIGHT);
      height.value = withTiming(contentHeight, { duration: 200 });
      opacity.value = withTiming(1, { duration: 150 });
      chevronRotation.value = withSpring(180, { damping: 15, stiffness: 200 });
    } else {
      height.value = withTiming(0, { duration: 150 });
      opacity.value = withTiming(0, { duration: 100 });
      chevronRotation.value = withSpring(0, { damping: 15, stiffness: 200 });
    }
  };

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    toggleDropdown();
  };

  const selectedOption = options.find((opt) => opt.value === value);

  const animatedDropdownStyle = useAnimatedStyle(() => ({
    height: height.value,
    opacity: opacity.value,
  }));

  const animatedChevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronRotation.value}deg` }],
  }));

  const borderClassName = error
    ? 'border-red-400'
    : isOpen
      ? 'border-brand'
      : 'border-gray-200';

  const handleBlur = () => {
    if (!isOpen) return;
    setTimeout(() => {
      if (isOpen) toggleDropdown();
    }, 100);
  };

  return (
    <View className={`w-full ${className}`} ref={containerRef} onFocus={handleBlur} onBlur={handleBlur}>
      {label && (
        <View className="flex-row items-center mb-2">
          <Text className="text-sm font-semibold text-text-main">
            {label}
            {required && <Text className="text-red-500 ml-1">*</Text>}
          </Text>
        </View>
      )}

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={toggleDropdown}
        disabled={disabled}
        className={`h-14 w-full flex-row items-center justify-between rounded-2xl border bg-white px-4 shadow-sm ${borderClassName}`}
        accessibilityRole="combobox"
        accessibilityState={{ expanded: isOpen }}
      >
        <View className="flex-row items-center gap-x-3 flex-1">
          {selectedOption?.icon && (
            <View className="h-10 w-10 rounded-xl bg-gray-50 items-center justify-center">
              {selectedOption.icon}
            </View>
          )}
          <Text className={value ? 'text-sm font-bold text-text-main' : 'text-sm text-text-muted'}>
            {value ? selectedOption?.label || value : placeholder}
          </Text>
        </View>

        <Animated.View style={animatedChevronStyle}>
          <ChevronDown size={20} color="#9CA3AF" />
        </Animated.View>
      </TouchableOpacity>

      <Animated.View
        ref={dropdownRef}
        style={[
          styles.dropdownContainer,
          animatedDropdownStyle,
        ]}
        pointerEvents={isOpen ? 'auto' : 'none'}
      >
        <View style={styles.dropdownContent}>
          {options.map((option, index) => (
            <View
              key={option.value}
              accessibilityRole="option"
              accessibilityState={{ selected: value === option.value }}
            >
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleSelect(option.value)}
                style={[
                  styles.dropdownItem,
                  value === option.value && styles.dropdownItemSelected,
                ]}
              >
              <View style={styles.dropdownItemContent}>
                {option.icon && (
                  <View style={styles.dropdownItemIcon}>
                    {React.isValidElement(option.icon) ? React.cloneElement(option.icon as React.ReactElement<any>, { width: '100%', height: '100%' }) : option.icon}
                  </View>
                )}
                <Text style={[
                  styles.dropdownItemLabel,
                  value === option.value && styles.dropdownItemLabelSelected,
                ]}>
                  {option.label}
                </Text>
              </View>
              {value === option.value && (
                <Check size={20} color="#F15C22" strokeWidth={2.5} />
              )}
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </Animated.View>

      {error && (
        <Text className="mt-1.5 text-xs font-medium text-red-500">
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  dropdownContainer: {
    position: 'absolute',
    top: Math.round(56 * GOLDEN),
    left: 0,
    right: 0,
    zIndex: 100,
    overflow: 'hidden',
    borderRadius: Math.round(16 * GOLDEN),
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: Math.round(8 * GOLDEN) },
    shadowOpacity: 0.1,
    shadowRadius: Math.round(16 * GOLDEN),
    elevation: 8,
  },
  dropdownContent: {
    maxHeight: Math.round(Dimensions.get('window').height * 0.35),
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Math.round(16 * GOLDEN),
    paddingVertical: Math.round(12 * GOLDEN),
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownItemSelected: {
    backgroundColor: '#FFF7ED',
  },
  dropdownItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Math.round(12 * GOLDEN),
    flex: 1,
  },
  dropdownItemIcon: {
    width: Math.round(40 * GOLDEN),
    height: Math.round(40 * GOLDEN),
    borderRadius: Math.round(12 * GOLDEN),
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dropdownItemLabel: {
    fontSize: Math.round(14 * GOLDEN),
    fontWeight: '600',
    color: '#111827',
  },
  dropdownItemLabelSelected: {
    color: '#F15C22',
  },
});