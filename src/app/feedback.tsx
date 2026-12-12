import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bug, Lightbulb, MessageSquare } from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type FeedbackCategory = 'idea' | 'bug' | 'other';

const FEEDBACK_CATEGORIES: readonly {
  id: FeedbackCategory;
  labelKey: string;
  Icon: typeof Lightbulb;
}[] = [
  { id: 'idea', labelKey: 'profile.feedbackTypeIdea', Icon: Lightbulb },
  { id: 'bug', labelKey: 'profile.feedbackTypeBug', Icon: Bug },
  { id: 'other', labelKey: 'profile.feedbackTypeOther', Icon: MessageSquare },
];

export default function FeedbackScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const showToast = useToastStore((state) => state.showToast);

  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [isContentFocused, setIsContentFocused] = useState(false);

  const handleSubmit = () => {
    if (!content.trim()) {
      showToast({
        type: 'error',
        message: t('profile.feedbackEmptyNotice'),
      });
      return;
    }

    showToast({
      type: 'success',
      message: t('profile.feedbackSubmittedSuccess'),
    });
    router.back();
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF7F2]">
      <View className="bg-white px-5 py-3.5 flex-row items-center border-b border-gray-100 shadow-xs">
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
          className="mr-3 p-1.5 -ml-1 rounded-full active:bg-gray-100"
        >
          <ArrowLeft size={22} color="#1F2937" />
        </TouchableOpacity>
        <Text className="text-base font-extrabold text-gray-900">
          {t('profile.feedbackModalTitle')}
        </Text>
      </View>

      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, padding: 20, paddingBottom: 40 }}
        >
          <Pressable accessible={false} style={{ flexGrow: 1 }} onPress={Keyboard.dismiss}>
          <View className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm">
            <Text className="mb-2.5 text-sm font-semibold text-text-main">
              {t('profile.feedbackTypeLabel')}
            </Text>

            <View className="flex-row flex-wrap gap-2.5 mb-5">
              {FEEDBACK_CATEGORIES.map(({ id, labelKey, Icon }) => {
                const isSelected = category === id;
                return (
                  <TouchableOpacity
                    key={id}
                    activeOpacity={0.75}
                    onPress={() => setCategory(id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    className={`min-h-[44px] flex-row items-center gap-x-2 rounded-2xl border px-3.5 py-2.5 ${
                      isSelected
                        ? 'bg-[#FFF0EA] border-brand'
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <Icon
                      size={16}
                      color={isSelected ? '#F15C22' : '#6B7280'}
                      strokeWidth={2.1}
                    />
                    <Text
                      className={`text-xs font-bold ${
                        isSelected ? 'text-brand' : 'text-text-main'
                      }`}
                    >
                      {t(labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View className="mb-4">
              <Input
                label={t('profile.feedbackTitleLabel')}
                placeholder={t('profile.feedbackTitlePlaceholder')}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            <View className="mb-4">
              <Text className="mb-2 text-sm font-semibold text-text-main">
                {t('profile.feedbackContentLabel')}
              </Text>
              <View
                className={`min-h-[132px] w-full rounded-2xl border bg-white px-4 py-3 shadow-sm ${
                  isContentFocused ? 'border-brand' : 'border-gray-200'
                }`}
              >
                <TextInput
                  multiline
                  textAlignVertical="top"
                  placeholder={t('profile.feedbackContentPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={content}
                  onChangeText={setContent}
                  onFocus={() => setIsContentFocused(true)}
                  onBlur={() => setIsContentFocused(false)}
                  className="min-h-[108px] text-base text-text-main"
                />
              </View>
            </View>

            <View className="mb-6">
              <Input
                label={t('profile.feedbackEmailLabel')}
                placeholder="email@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <Button
              title={t('profile.feedbackSubmitButton')}
              onPress={handleSubmit}
              variant="primary"
            />
          </View>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
