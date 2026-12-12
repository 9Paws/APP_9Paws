import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Check, ChevronDown, Search } from 'lucide-react-native';

export interface DropdownOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ReactNode;
}

interface DropdownProps {
  label: string;
  placeholder: string;
  value: string | null;
  options: DropdownOption[];
  onChange: (value: string) => void;
  onOpenChange?: (isOpen: boolean) => void;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptySearchText?: string;
}

const ITEM_HEIGHT = 72;
const SEARCH_HEADER_HEIGHT = 54;
const MAX_MENU_HEIGHT = 300;

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const Dropdown: React.FC<DropdownProps> = ({
  label,
  placeholder,
  value,
  options,
  onChange,
  onOpenChange,
  className = '',
  disabled = false,
  required = false,
  error,
  searchable = false,
  searchPlaceholder = 'Tìm kiếm...',
  emptySearchText = 'Không tìm thấy kết quả',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const menuHeight = useSharedValue(0);
  const menuOpacity = useSharedValue(0);
  const chevronRotation = useSharedValue(0);

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = normalizeSearch(searchQuery);
    return options.filter(
      (opt) =>
        normalizeSearch(opt.label).includes(q) ||
        (opt.subtitle ? normalizeSearch(opt.subtitle).includes(q) : false),
    );
  }, [options, searchable, searchQuery]);

  const setOpenState = (nextOpen: boolean) => {
    if (!nextOpen || !searchable) {
      Keyboard.dismiss();
    }
    setIsOpen(nextOpen);
    onOpenChange?.(nextOpen);

    if (nextOpen) {
      const contentHeight =
        options.length * ITEM_HEIGHT + (searchable ? SEARCH_HEADER_HEIGHT : 0);
      const targetHeight = searchable
        ? Math.min(Math.max(contentHeight, ITEM_HEIGHT + SEARCH_HEADER_HEIGHT), MAX_MENU_HEIGHT)
        : Math.min(contentHeight, MAX_MENU_HEIGHT);
      menuHeight.set(withTiming(targetHeight, { duration: 200 }));
      menuOpacity.set(withTiming(1, { duration: 160 }));
      chevronRotation.set(withSpring(180, { damping: 16, stiffness: 220 }));
    } else {
      setSearchQuery('');
      menuHeight.set(withTiming(0, { duration: 150 }));
      menuOpacity.set(withTiming(0, { duration: 110 }));
      chevronRotation.set(withSpring(0, { damping: 16, stiffness: 220 }));
    }
  };

  const toggleDropdown = () => {
    if (disabled) return;
    setOpenState(!isOpen);
  };

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setOpenState(false);
  };

  const selectedOption = options.find((opt) => opt.value === value);

  const animatedMenuStyle = useAnimatedStyle(() => ({
    height: menuHeight.value,
    opacity: menuOpacity.value,
  }));

  const animatedChevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronRotation.value}deg` }],
  }));

  const borderColor = error ? '#F87171' : isOpen ? '#F15C22' : '#E5E7EB';

  return (
    <View className={className} style={styles.wrapper}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={styles.labelText}>
            {label}
            {required ? <Text style={styles.requiredAsterisk}> *</Text> : null}
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.75}
        onPress={toggleDropdown}
        disabled={disabled}
        style={[
          styles.trigger,
          { borderColor, opacity: disabled ? 0.6 : 1 },
        ]}
        accessibilityRole="combobox"
        accessibilityState={{ expanded: isOpen, disabled }}
      >
        <View style={styles.triggerLeft}>
          {selectedOption?.icon ? (
            <View style={styles.iconBox}>{selectedOption.icon}</View>
          ) : null}
          <View style={styles.triggerTextGroup}>
            <Text
              numberOfLines={1}
              style={[
                styles.triggerLabel,
                selectedOption ? styles.triggerLabelSelected : styles.triggerPlaceholder,
              ]}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </Text>
            {selectedOption?.subtitle ? (
              <Text numberOfLines={2} style={styles.triggerSubtitle}>
                {selectedOption.subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <Animated.View style={animatedChevronStyle}>
          <ChevronDown size={20} color={isOpen ? '#F15C22' : '#9CA3AF'} />
        </Animated.View>
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.menuContainer,
          isOpen ? styles.menuContainerOpen : styles.menuContainerClosed,
          animatedMenuStyle,
        ]}
        pointerEvents={isOpen ? 'auto' : 'none'}
      >
        {searchable ? (
          <View style={styles.searchHeader}>
            <Search size={16} color="#9CA3AF" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor="#9CA3AF"
              style={styles.searchInput}
              returnKeyType="search"
            />
          </View>
        ) : null}

        <ScrollView
          nestedScrollEnabled
          bounces={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.menuScroll}
        >
          {filteredOptions.length === 0 ? (
            <View style={styles.emptySearchWrap}>
              <Text style={styles.emptySearchText}>{emptySearchText}</Text>
            </View>
          ) : (
            filteredOptions.map((option, index) => {
              const isSelected = value === option.value;
              const isLast = index === filteredOptions.length - 1;

              return (
                <TouchableOpacity
                  key={option.value}
                  activeOpacity={0.7}
                  onPress={() => handleSelect(option.value)}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.menuItem,
                    isLast && styles.menuItemLast,
                    isSelected && styles.menuItemSelected,
                  ]}
                >
                  <View style={styles.menuItemLeft}>
                    {option.icon ? (
                      <View style={styles.iconBox}>{option.icon}</View>
                    ) : null}
                    <View style={styles.menuTextGroup}>
                      <View style={styles.menuLabelRow}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.menuItemLabel,
                            isSelected && styles.menuItemLabelSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                        {option.badge ? (
                          <View style={styles.badgePill}>
                            <Text style={styles.badgeText}>{option.badge}</Text>
                          </View>
                        ) : null}
                      </View>
                      {option.subtitle ? (
                        <Text numberOfLines={2} style={styles.menuItemSubtitle}>
                          {option.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {isSelected ? (
                    <Check size={18} color="#F15C22" strokeWidth={2.5} />
                  ) : null}
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </Animated.View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  labelText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  requiredAsterisk: {
    color: '#EF4444',
  },
  trigger: {
    minHeight: 62,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  triggerTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  triggerLabel: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
  },
  triggerLabelSelected: {
    color: '#1F2937',
  },
  triggerPlaceholder: {
    color: '#6B7280',
    fontFamily: 'BeVietnamPro_400Regular',
  },
  triggerSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    color: '#6B7280',
    fontFamily: 'BeVietnamPro_400Regular',
    marginTop: 2,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  menuContainer: {
    overflow: 'hidden',
    borderRadius: 16,
    borderColor: '#F1EAE2',
    backgroundColor: '#FFFFFF',
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  menuContainerOpen: {
    marginTop: 8,
    borderWidth: 1,
  },
  menuContainerClosed: {
    marginTop: 0,
    borderWidth: 0,
  },
  menuScroll: {
    flex: 1,
  },
  searchHeader: {
    height: SEARCH_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FAF5EE',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
    paddingVertical: 8,
  },
  emptySearchWrap: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#9CA3AF',
  },
  menuLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgePill: {
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#059669',
  },
  menuItem: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemSelected: {
    backgroundColor: '#FFF7F2',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  menuTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  menuItemLabel: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  menuItemLabelSelected: {
    color: '#F15C22',
  },
  menuItemSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    marginTop: 2,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#EF4444',
  },
});