import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image } from 'expo-image';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  ListPlus,
  Mic,
  RotateCcw,
  Send,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { formatShortTime, formatVnd } from '@/lib/format';
import type { ExtractedTransaction, MiuMiuActionLink } from '@/lib/miumiu-parser';
import { chatService } from '@/services/chat.service';
import type { ChatMessageResponse } from '@/types/chat';
import { TransactionExtractCard } from '@/components/chat/TransactionExtractCard';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

interface ChatMessage {
  id: string;
  sender: 'user' | 'miumiu';
  text: string;
  timestamp: string;
  extracted?: ExtractedTransaction;
  action?: MiuMiuActionLink;
  isConfirmed?: boolean;
  successBanner?: string;
}

export default function MiuMiuChatScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const showToast = useToastStore((s) => s.showToast);

  const defaultPrompts = useMemo(() => {
    const raw = t('chat.prompts', { returnObjects: true });
    return Array.isArray(raw) ? (raw as string[]) : [];
  }, [t]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'msg-welcome',
      sender: 'miumiu',
      text: t('chat.welcome'),
      timestamp: formatShortTime(new Date()),
    },
  ]);
  const [followUpPrompts, setFollowUpPrompts] = useState<string[] | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) {
        clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const visiblePrompts = followUpPrompts ?? defaultPrompts;

  const mapServerMessage = useCallback((message: ChatMessageResponse): ChatMessage => ({
    id: message.id,
    sender: message.sender === 'USER' ? 'user' : 'miumiu',
    text: message.content,
    timestamp: formatShortTime(new Date(message.createdAt)),
  }), []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    chatService.getMessages({ mode: 'ADVISOR_RAG', page: 0, size: 50 })
      .then((response) => {
        if (!active) return;
        const serverMessages = response.data.items.map(mapServerMessage);
        if (serverMessages.length > 0) setMessages(serverMessages);
      })
      .catch(() => {
        // Chat errors are surfaced when sending; keep the welcome message available.
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, mapServerMessage]);

  const handleResetChat = useCallback(async () => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    try {
      await chatService.clearHistory('ADVISOR_RAG');
    } catch {
      showToast({ type: 'error', message: t('common.error') });
      return;
    }
    setIsTyping(false);
    setFollowUpPrompts(null);
    setMessages([
      {
        id: 'msg-welcome',
        sender: 'miumiu',
        text: t('chat.welcome'),
        timestamp: formatShortTime(new Date()),
      },
    ]);
  }, [showToast, t]);

  const handleSend = useCallback(
    async (rawText?: string) => {
      if (!isAuthenticated) return;
      const content = (rawText ?? inputText).trim();
      if (!content || isTyping) return;

      const userMsg: ChatMessage = {
        id: `pending-${Date.now()}`,
        sender: 'user',
        text: content,
        timestamp: formatShortTime(new Date()),
      };
      setMessages((prev) => [...prev, userMsg]);
      if (!rawText) setInputText('');
      setIsTyping(true);

      try {
        const response = await chatService.sendMessage({
          chatMode: 'ADVISOR_RAG',
          content,
        });
        const serverMessages = [response.data.userMessage, response.data.botMessage]
          .map(mapServerMessage);
        setMessages((prev) => [...prev.filter((message) => message.id !== userMsg.id), ...serverMessages]);
      } catch {
        setMessages((prev) => prev.filter((message) => message.id !== userMsg.id));
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setIsTyping(false);
      }
    },
    [inputText, isAuthenticated, isTyping, mapServerMessage, showToast, t],
  );

  const handleConfirmExtract = useCallback(
    async (msgId: string, extracted: ExtractedTransaction) => {
      await addTransaction({
        type: extracted.type,
        amount: extracted.amount,
        categoryId: extracted.categoryId,
        walletName: extracted.walletName,
        note: extracted.title,
        date: extracted.dateKey,
        time: extracted.time,
      });

      const matchedWallet = useSettingsStore
        .getState()
        .wallets.find(
          (w) => w.name.toLowerCase() === extracted.walletName.toLowerCase(),
        );

      const banner = matchedWallet
        ? t('chat.savedBannerWithBalance', {
            wallet: matchedWallet.name,
            balance: formatVnd(matchedWallet.balance),
          })
        : t('chat.savedBanner', { wallet: extracted.walletName });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, isConfirmed: true, successBanner: banner }
            : m,
        ),
      );
      showToast({ type: 'success', message: t('chat.savedToast') });
    },
    [addTransaction, showToast, t],
  );

  const handleEditExtract = useCallback(
    (extracted: ExtractedTransaction) => {
      router.push({
        pathname: '/add-transaction',
        params: {
          type: extracted.type,
          amount: String(extracted.amount),
          categoryId: extracted.categoryId,
          walletName: extracted.walletName,
          note: extracted.title,
          date: extracted.dateKey,
        },
      });
    },
    [router],
  );

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      if (item.sender === 'user') {
        return (
          <Animated.View
            entering={FadeInRight.duration(200).springify().damping(22)}
            className="items-end mb-4"
          >
            <View className="max-w-[82%] rounded-3xl rounded-tr-md bg-[#FF6B35] px-4 py-3 shadow-sm">
              <Text className="text-sm font-medium leading-5 text-white">
                {item.text}
              </Text>
            </View>
            <View className="flex-row items-center gap-x-1 mt-1 mr-1">
              <Text className="text-[11px] text-text-muted">{item.timestamp}</Text>
              <CheckCheck size={13} color="#10B981" />
            </View>
          </Animated.View>
        );
      }

      return (
        <Animated.View
          entering={FadeInLeft.duration(220).springify().damping(22)}
          className="flex-row items-start mb-4"
        >
          <View className="relative mr-2.5 mt-0.5">
            <View className="h-10 w-10 rounded-full bg-[#FFF7ED] border border-[#FFD6C4] items-center justify-center overflow-hidden">
              <Image
                source={MIU_MIU_AVATAR}
                style={{ width: 34, height: 34 }}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
            </View>
            <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#10B981] border-2 border-[#FDF8F2]" />
          </View>

          <View className="flex-1 max-w-[84%]">
            <View className="rounded-3xl rounded-tl-md bg-white border border-[#F3EAE0] px-4 py-3 shadow-sm self-start">
              <Text className="text-sm font-medium leading-5 text-text-main">
                {item.text}
              </Text>
            </View>

            {item.action ? (
              <Pressable
                onPress={() => router.push(item.action!.route)}
                className="mt-2 flex-row items-center gap-x-1.5 self-start rounded-full bg-[#FFF0EA] border border-[#FFD6C4] px-3.5 py-2 active:opacity-80"
                accessibilityRole="button"
              >
                <Text className="text-xs font-bold text-[#FF6B35]">
                  {item.action.label}
                </Text>
                <ArrowUpRight size={14} color="#FF6B35" strokeWidth={2.4} />
              </Pressable>
            ) : null}

            {item.extracted ? (
              <TransactionExtractCard
                extracted={item.extracted}
                isConfirmed={Boolean(item.isConfirmed)}
                onConfirm={() => handleConfirmExtract(item.id, item.extracted!)}
                onEdit={() => handleEditExtract(item.extracted!)}
              />
            ) : null}

            {item.successBanner ? (
              <View className="mt-2.5 flex-row items-center gap-x-2.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-3">
                <CheckCircle2 size={18} color="#059669" />
                <Text className="flex-1 text-xs font-semibold leading-4 text-[#065F46]">
                  {item.successBanner}
                </Text>
              </View>
            ) : null}

            <Text className="mt-1.5 ml-1 text-[11px] text-text-muted">
              {t('chat.assistantSignature', { time: item.timestamp })}
            </Text>
          </View>
        </Animated.View>
      );
    },
    [handleConfirmExtract, handleEditExtract, router, t],
  );

  if (!isAuthenticated) {
    return (
      <View className="flex-1 bg-[#FDF8F2]" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center px-4 py-3 bg-white/85 border-b border-[#F3EAE0]">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="h-11 w-11 rounded-full bg-[#FAF5EE] items-center justify-center mr-3 active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel={t('addTx.back')}
          >
            <ArrowLeft size={20} color="#1F2937" />
          </Pressable>
          <Text className="text-base font-extrabold text-text-main">
            {t('chat.title')}
          </Text>
        </View>

        <LoginRequiredModal
          visible
          onClose={() => router.back()}
          redirect="/miumiu-chat"
          title={t('chat.loginTitle')}
          message={t('chat.loginMessage')}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#FDF8F2]" style={{ paddingTop: insets.top }}>
      {/* Chat Header */}
      <View className="flex-row items-center px-4 py-3 bg-white/85 border-b border-[#F3EAE0]">
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          className="h-11 w-11 rounded-full bg-[#FAF5EE] items-center justify-center mr-3 active:opacity-75"
          accessibilityRole="button"
          accessibilityLabel={t('addTx.back')}
        >
          <ArrowLeft size={20} color="#1F2937" />
        </Pressable>

        <View className="relative mr-3">
          <View className="h-11 w-11 rounded-full bg-[#FFF7ED] border border-[#FF6B35] items-center justify-center overflow-hidden">
            <Image
              source={MIU_MIU_AVATAR}
              style={{ width: 38, height: 38 }}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          </View>
          <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#10B981] border-2 border-white" />
        </View>

        <View className="flex-1">
          <Text className="text-base font-extrabold text-text-main">
            {t('chat.title')}
          </Text>
          <Text className="text-xs font-medium text-[#10B981]">
            {t('chat.status')}
          </Text>
        </View>

        <Pressable
          onPress={handleResetChat}
          hitSlop={8}
          className="h-10 w-10 rounded-full bg-[#FAF5EE] items-center justify-center active:opacity-75"
          accessibilityRole="button"
          accessibilityLabel={t('chat.clearChat')}
        >
          <RotateCcw size={17} color="#6B7280" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          ListFooterComponent={
            isTyping ? (
              <View className="flex-row items-center mb-4">
                <View className="h-9 w-9 rounded-full bg-[#FFF7ED] border border-[#FFD6C4] items-center justify-center mr-2.5 overflow-hidden">
                  <Image
                    source={MIU_MIU_AVATAR}
                    style={{ width: 28, height: 28 }}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </View>
                <View className="flex-row items-center gap-x-2 rounded-3xl rounded-tl-md bg-white border border-[#F3EAE0] px-4 py-2.5 shadow-sm">
                  <ActivityIndicator size="small" color="#FF6B35" />
                  <Text className="text-xs font-semibold text-text-muted">
                    {t('chat.typing')}
                  </Text>
                </View>
              </View>
            ) : undefined
          }
        />

        {/* Quick-Prompt Suggestion Chips */}
        <View className="pb-2">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          >
            {visiblePrompts.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => handleSend(prompt)}
                className="rounded-full bg-white border border-[#FFE0CC] px-3.5 py-2 shadow-sm active:bg-[#FFF0EA]"
                accessibilityRole="button"
              >
                <Text className="text-xs font-bold text-[#FF6B35]">{prompt}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Bottom Input Bar */}
        <View
          className="px-4 pt-1 bg-[#FDF8F2]"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="flex-row items-center bg-white rounded-full border border-[#ECE2D5] pl-3.5 pr-1.5 py-1.5 shadow-sm">
            <ListPlus size={19} color="#FF6B35" />
            <TextInput
              className="flex-1 mx-2.5 text-sm text-text-main py-1.5"
              placeholder={t('chat.placeholder')}
              placeholderTextColor="#9CA3AF"
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={() => handleSend()}
              returnKeyType="send"
            />

            <Pressable
              onPress={() =>
                showToast({
                  type: 'info',
                  message: t('chat.voiceUnavailable'),
                })
              }
              hitSlop={6}
              className="h-11 w-11 rounded-full items-center justify-center active:opacity-70"
              accessibilityRole="button"
            >
              <Mic size={20} color="#64748B" />
            </Pressable>

            <Pressable
              onPress={() => handleSend()}
              className="h-11 w-11 rounded-full bg-[#FF6B35] items-center justify-center shadow-sm active:opacity-85"
              accessibilityRole="button"
            >
              <Send size={18} color="#FFFFFF" strokeWidth={2.3} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
