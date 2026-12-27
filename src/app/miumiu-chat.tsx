import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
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
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  PlusCircle,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { formatShortTime, formatVnd, toDateKey } from '@/lib/format';
import { pullServerDataToLocal } from '@/lib/cloud-sync';
import type { ExtractedTransaction, MiuMiuActionLink } from '@/lib/miumiu-parser';
import { chatService } from '@/services/chat.service';
import type { ChatMessageResponse, ChatMode, ConfirmChatDraftRequest } from '@/types/chat';
import { TransactionExtractCard } from '@/components/chat/TransactionExtractCard';
import { EditDraftModal, type DraftEditTarget } from '@/components/chat/EditDraftModal';
import { MarkdownText } from '@/components/chat/MarkdownText';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';
import { OfflineRequired } from '@/components/ui/OfflineRequired';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

interface DraftServerMeta {
  walletId: string;
  transactionDate: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'miumiu';
  text: string;
  timestamp: string;
  extracted?: ExtractedTransaction;
  draftMeta?: DraftServerMeta;
  action?: MiuMiuActionLink;
  isConfirmed?: boolean;
  successBanner?: string;
}

function sortServerMessages(items: ChatMessageResponse[]): ChatMessageResponse[] {
  return [...items].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (diff !== 0) return diff;
    if (a.sender === b.sender) return 0;
    return a.sender === 'USER' ? -1 : 1;
  });
}

export default function MiuMiuChatScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const transactions = useFinanceStore((s) => s.transactions);
  const budgets = useFinanceStore((s) => s.budgets);
  const categories = useFinanceStore((s) => s.categories);
  const splitBills = useFinanceStore((s) => s.splitBills);
  const wallets = useSettingsStore((s) => s.wallets);
  const showToast = useToastStore((s) => s.showToast);

  const { isOffline, refresh: refreshNetwork } = useNetworkStatus();
  const wasOfflineRef = useRef(isOffline);

  const makeWelcomeMessage = useCallback(
    (mode: ChatMode): ChatMessage => ({
      id: `msg-welcome-${mode}`,
      sender: 'miumiu',
      text: mode === 'ADVISOR_RAG' ? t('chat.welcome') : t('chat.addTxWelcome'),
      timestamp: formatShortTime(new Date()),
    }),
    [t],
  );

  const [activeMode, setActiveMode] = useState<ChatMode>('ADVISOR_RAG');
  const [messagesByMode, setMessagesByMode] = useState<Record<ChatMode, ChatMessage[]>>(() => ({
    ADVISOR_RAG: [makeWelcomeMessage('ADVISOR_RAG')],
    ADD_TRANSACTION: [makeWelcomeMessage('ADD_TRANSACTION')],
  }));
  const [serverPrompts, setServerPrompts] = useState<string[]>([]);
  const [serverAddTxPrompts, setServerAddTxPrompts] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [confirmingMsgId, setConfirmingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<DraftEditTarget | null>(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isInitialLoading, setIsInitialLoading] = useState(isAuthenticated);
  const [serverError, setServerError] = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const messages = useMemo(
    () =>
      messagesByMode[activeMode].map((m) =>
        m.id === 'msg-welcome-ADVISOR_RAG'
          ? { ...m, text: t('chat.welcome') }
          : m.id === 'msg-welcome-ADD_TRANSACTION'
            ? { ...m, text: t('chat.addTxWelcome') }
            : m,
      ),
    [activeMode, messagesByMode, t],
  );

  const personalizedPrompts = useMemo(() => {
    const isEn = i18n.language.startsWith('en');
    const now = new Date();
    const monthPrefix = toDateKey(now).slice(0, 7);
    const hour = now.getHours();

    const monthTxs = transactions.filter((tx) => tx.date.startsWith(monthPrefix));
    const monthExpenses = monthTxs.filter((tx) => tx.type === 'expense');
    const suggestions: string[] = [];

    if (budgets.length > 0 && monthExpenses.length > 0) {
      let topCategoryName = '';
      let topRatio = 0;

      for (const budget of budgets) {
        if (!budget.categoryId) continue;
        const spent = monthExpenses
          .filter((tx) => tx.categoryId === budget.categoryId)
          .reduce((sum, tx) => sum + tx.amount, 0);
        const ratio = budget.limit > 0 ? spent / budget.limit : 0;
        if (ratio > topRatio) {
          topRatio = ratio;
          const cat = categories.find((c) => c.id === budget.categoryId);
          if (cat) topCategoryName = cat.name;
        }
      }

      if (topCategoryName) {
        suggestions.push(
          isEn
            ? `How much is left in my ${topCategoryName} budget?`
            : `Ngân sách ${topCategoryName} tháng này còn bao nhiêu?`,
        );
      } else {
        suggestions.push(
          isEn ? "Check this month's budgets" : 'Kiểm tra ngân sách tháng này',
        );
      }
    } else if (budgets.length > 0) {
      suggestions.push(
        isEn ? "Check this month's budgets" : 'Kiểm tra ngân sách tháng này',
      );
    }

    if (monthExpenses.length > 0) {
      suggestions.push(
        isEn ? 'Weekly spending summary' : 'Tổng kết chi tiêu tuần này',
      );
      suggestions.push(
        isEn
          ? 'What did I spend the most on this month?'
          : 'Tháng này tôi tiêu nhiều nhất vào mục nào?',
      );
    }

    const hasUnpaidSplit = splitBills.some((bill) =>
      bill.members.some((m) => !m.isHost && !m.paid),
    );
    if (hasUnpaidSplit) {
      suggestions.push(
        isEn
          ? 'Which split bills are still unpaid?'
          : 'Tôi còn hóa đơn chia tiền nào chưa thu?',
      );
    }

    if (wallets.length > 0) {
      suggestions.push(
        isEn
          ? 'What is my total wallet balance?'
          : 'Tổng số dư các nguồn tiền hiện tại?',
      );
    }

    if (transactions.length === 0) {
      if (hour < 11) {
        suggestions.push(isEn ? 'Morning coffee 35k' : 'Cà phê sáng 35k');
      } else if (hour < 15) {
        suggestions.push(isEn ? 'Lunch 55k' : 'Ăn trưa bún bò 55k');
      } else {
        suggestions.push(isEn ? 'Dinner 80k' : 'Ăn tối 80k');
      }
      suggestions.push(
        isEn
          ? 'How should I set up a monthly budget?'
          : 'Hướng dẫn lập ngân sách tháng này',
      );
    }

    const fallbackRaw = t('chat.prompts', { returnObjects: true });
    const fallback = Array.isArray(fallbackRaw) ? (fallbackRaw as string[]) : [];

    const isVi = i18n.language.startsWith('vi');
    const merged: string[] = [];
    const seen = new Set<string>();
    const sourceList = isVi
      ? [...serverPrompts, ...suggestions, ...fallback]
      : [...suggestions, ...fallback];
    for (const item of sourceList) {
      const clean = item.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      merged.push(clean);
      if (merged.length >= 5) break;
    }

    return merged;
  }, [
    budgets,
    categories,
    i18n.language,
    serverPrompts,
    splitBills,
    t,
    transactions,
    wallets.length,
  ]);

  const addTransactionPrompts = useMemo(() => {
    const isVi = i18n.language.startsWith('vi');
    const raw = t('chat.addTxFallbackPrompts', { returnObjects: true });
    const fallback = Array.isArray(raw) ? (raw as string[]) : [];
    const merged: string[] = [];
    const seen = new Set<string>();
    const sourceList = isVi ? [...serverAddTxPrompts, ...fallback] : fallback;
    for (const item of sourceList) {
      const clean = item.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      merged.push(clean);
      if (merged.length >= 5) break;
    }
    return merged;
  }, [i18n.language, serverAddTxPrompts, t]);

  const activePrompts =
    activeMode === 'ADVISOR_RAG' ? personalizedPrompts : addTransactionPrompts;

  const mapServerMessage = useCallback(
    (message: ChatMessageResponse): ChatMessage => {
      const base: ChatMessage = {
        id: message.id,
        sender: message.sender === 'USER' ? 'user' : 'miumiu',
        text: message.content,
        timestamp: formatShortTime(new Date(message.createdAt)),
      };

      const meta = message.metadata;
      if (
        message.sender === 'BOT' &&
        meta &&
        typeof meta === 'object' &&
        typeof meta.draftStatus === 'string'
      ) {
        const rawAmount = Number(meta.amount);
        const categoryId = typeof meta.categoryId === 'string' ? meta.categoryId : '';
        const walletId = typeof meta.walletId === 'string' ? meta.walletId : '';
        if (Number.isFinite(rawAmount) && rawAmount > 0 && categoryId && walletId) {
          const txType =
            String(meta.type).toUpperCase() === 'INCOME' ? 'income' : 'expense';
          const matchedCat = categories.find((c) => c.id === categoryId);
          const txIso =
            typeof meta.transactionDate === 'string' && meta.transactionDate
              ? meta.transactionDate
              : message.createdAt;
          const txDateObj = new Date(txIso);
          const validDate = Number.isNaN(txDateObj.getTime()) ? new Date() : txDateObj;
          const walletName =
            typeof meta.walletName === 'string' && meta.walletName
              ? meta.walletName
              : t('addTx.unassignedWallet');
          const note =
            typeof meta.note === 'string' && meta.note.trim()
              ? meta.note.trim()
              : typeof meta.categoryName === 'string'
                ? meta.categoryName
                : '';

          const isConfirmed =
            meta.draftStatus === 'CONFIRMED' || Boolean(message.confirmedTransactionId);
          const rawBalanceAfter =
            meta.walletBalanceAfter !== null && meta.walletBalanceAfter !== undefined
              ? Number(meta.walletBalanceAfter)
              : NaN;

          base.extracted = {
            type: txType,
            amount: rawAmount,
            title: note,
            categoryId,
            categoryName:
              typeof meta.categoryName === 'string' && meta.categoryName
                ? meta.categoryName
                : matchedCat?.name ?? '',
            categoryIcon:
              matchedCat?.icon ??
              (typeof meta.categoryIconUrl === 'string' ? meta.categoryIconUrl : 'tag'),
            categoryColor:
              matchedCat?.color ??
              (typeof meta.categoryColorCode === 'string' ? meta.categoryColorCode : '#FF6B35'),
            walletName,
            dateKey: toDateKey(validDate),
            time: formatShortTime(validDate),
          };
          base.draftMeta = {
            walletId,
            transactionDate: txIso,
          };
          base.isConfirmed = isConfirmed;
          if (isConfirmed) {
            base.successBanner = Number.isFinite(rawBalanceAfter)
              ? t('chat.savedBannerWithBalance', {
                  wallet: walletName,
                  balance: formatVnd(rawBalanceAfter),
                })
              : t('chat.savedBanner', { wallet: walletName });
          }
        }
      }

      return base;
    },
    [categories, t],
  );

  const loadChatData = useCallback(async () => {
    if (!isAuthenticated || isOffline) {
      setIsInitialLoading(false);
      return;
    }
    setServerError(false);
    try {
      const [advisorRes, addTxRes, suggestionsRes] = await Promise.all([
        chatService.getMessages({ mode: 'ADVISOR_RAG', page: 0, size: 50 }),
        chatService.getMessages({ mode: 'ADD_TRANSACTION', page: 0, size: 50 }),
        chatService.getSuggestions().catch(() => null),
      ]);
      const advisorMessages = sortServerMessages(advisorRes.data.items).map(mapServerMessage);
      const addTxMessages = sortServerMessages(addTxRes.data.items).map(mapServerMessage);
      setMessagesByMode({
        ADVISOR_RAG:
          advisorMessages.length > 0 ? advisorMessages : [makeWelcomeMessage('ADVISOR_RAG')],
        ADD_TRANSACTION:
          addTxMessages.length > 0 ? addTxMessages : [makeWelcomeMessage('ADD_TRANSACTION')],
      });
      const advisorList = suggestionsRes?.data?.advisorSuggestions;
      if (Array.isArray(advisorList) && advisorList.length > 0) {
        setServerPrompts(advisorList.filter((s) => typeof s === 'string' && s.trim()));
      }
      const addTxList = suggestionsRes?.data?.addTransactionSuggestions;
      if (Array.isArray(addTxList) && addTxList.length > 0) {
        setServerAddTxPrompts(addTxList.filter((s) => typeof s === 'string' && s.trim()));
      }
    } catch {
      setServerError(true);
    } finally {
      setIsInitialLoading(false);
    }
  }, [isAuthenticated, isOffline, makeWelcomeMessage, mapServerMessage]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (isOffline) {
      wasOfflineRef.current = true;
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      void loadChatData();
      return;
    }
    void loadChatData();
  }, [isAuthenticated, isOffline, loadChatData]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;

    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardVisible(true);
      scrollTimer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimer) clearTimeout(scrollTimer);
    };
  }, []);

  useEffect(() => {
    if (messages.length <= 1 && !isTyping) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, isTyping]);

  const handleRetryConnection = useCallback(async () => {
    setIsInitialLoading(true);
    const status = await refreshNetwork();
    if (!status.isOffline) {
      await loadChatData();
    } else {
      setIsInitialLoading(false);
    }
  }, [loadChatData, refreshNetwork]);

  const handleClearChat = useCallback(async () => {
    if (isClearing || isTyping) return;
    const targetMode = activeMode;
    setIsClearing(true);
    try {
      await chatService.clearHistory(targetMode).catch(() => {});
      setMessagesByMode((prev) => ({
        ...prev,
        [targetMode]: [makeWelcomeMessage(targetMode)],
      }));
      setShowQuickPrompts(false);
      showToast({ type: 'success', message: t('chat.clearedToast') });
    } finally {
      setIsClearing(false);
    }
  }, [activeMode, isClearing, isTyping, makeWelcomeMessage, showToast, t]);

  const handleSend = useCallback(
    async (rawText?: string) => {
      if (!isAuthenticated || isOffline) return;
      const content = (rawText ?? inputText).trim();
      if (!content || isTyping) return;

      const targetMode = activeMode;
      const userMsg: ChatMessage = {
        id: `pending-${Date.now()}`,
        sender: 'user',
        text: content,
        timestamp: formatShortTime(new Date()),
      };
      setMessagesByMode((prev) => ({
        ...prev,
        [targetMode]: [...prev[targetMode], userMsg],
      }));
      if (!rawText) setInputText('');
      setShowQuickPrompts(false);
      setIsTyping(true);

      try {
        const response = await chatService.sendMessage({
          chatMode: targetMode,
          content,
        });
        const serverMessages = [
          response.data.userMessage,
          response.data.botMessage,
        ].map(mapServerMessage);
        setMessagesByMode((prev) => ({
          ...prev,
          [targetMode]: [
            ...prev[targetMode].filter((message) => message.id !== userMsg.id),
            ...serverMessages,
          ],
        }));
      } catch {
        setMessagesByMode((prev) => ({
          ...prev,
          [targetMode]: prev[targetMode].filter((message) => message.id !== userMsg.id),
        }));
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setIsTyping(false);
      }
    },
    [activeMode, inputText, isAuthenticated, isOffline, isTyping, mapServerMessage, showToast, t],
  );

  const handleConfirmDraft = useCallback(
    async (msgId: string, payload?: ConfirmChatDraftRequest) => {
      if (confirmingMsgId) return;
      setConfirmingMsgId(msgId);
      try {
        const currentMsg = messagesByMode.ADD_TRANSACTION.find((m) => m.id === msgId);
        const extracted = currentMsg?.extracted;
        const draftMeta = currentMsg?.draftMeta;

        const requestPayload: ConfirmChatDraftRequest = payload ?? {
          ...(extracted
            ? {
                type: extracted.type === 'income' ? 'INCOME' : 'EXPENSE',
                amount: extracted.amount,
                categoryId: extracted.categoryId,
                note: extracted.title,
              }
            : {}),
          ...(draftMeta?.walletId ? { walletId: draftMeta.walletId } : {}),
          ...(draftMeta?.transactionDate ? { transactionDate: draftMeta.transactionDate } : {}),
        };

        const response = await chatService.confirmTransactionDraft(msgId, requestPayload);
        const updatedMsg = mapServerMessage(response.data.chatMessage);
        setMessagesByMode((prev) => ({
          ...prev,
          ADD_TRANSACTION: prev.ADD_TRANSACTION.map((m) => (m.id === msgId ? updatedMsg : m)),
        }));
        showToast({ type: 'success', message: t('chat.savedToast') });
        void pullServerDataToLocal().catch(() => {});
      } catch {
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setConfirmingMsgId(null);
      }
    },
    [confirmingMsgId, mapServerMessage, messagesByMode.ADD_TRANSACTION, showToast, t],
  );

  const handleOpenEditDraft = useCallback((item: ChatMessage) => {
    if (!item.extracted) return;
    setEditingDraft({
      messageId: item.id,
      type: item.extracted.type,
      amount: item.extracted.amount,
      note: item.extracted.title,
      categoryId: item.extracted.categoryId,
      walletId: item.draftMeta?.walletId ?? '',
      transactionDate: item.draftMeta?.transactionDate ?? new Date().toISOString(),
    });
  }, []);

  const handleSaveDraft = useCallback(
    async (msgId: string, payload: ConfirmChatDraftRequest) => {
      setIsSubmittingEdit(true);
      try {
        const response = await chatService.updateDraft(msgId, payload);
        const updatedMsg = mapServerMessage(response.data);
        setMessagesByMode((prev) => ({
          ...prev,
          ADD_TRANSACTION: prev.ADD_TRANSACTION.map((m) => (m.id === msgId ? updatedMsg : m)),
        }));
        setEditingDraft(null);
        showToast({ type: 'success', message: t('chat.draftUpdatedToast') });
      } catch {
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setIsSubmittingEdit(false);
      }
    },
    [mapServerMessage, showToast, t],
  );

  const handleSaveAndConfirmDraft = useCallback(
    async (msgId: string, payload: ConfirmChatDraftRequest) => {
      setIsSubmittingEdit(true);
      try {
        await handleConfirmDraft(msgId, payload);
        setEditingDraft(null);
      } finally {
        setIsSubmittingEdit(false);
      }
    },
    [handleConfirmDraft],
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
              <MarkdownText content={item.text} />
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
                isConfirming={confirmingMsgId === item.id}
                onConfirm={() => void handleConfirmDraft(item.id)}
                onEdit={() => handleOpenEditDraft(item)}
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
    [confirmingMsgId, handleConfirmDraft, handleOpenEditDraft, router, t],
  );

  if (isAuthenticated && isOffline) {
    return (
      <View className="flex-1 bg-[#FDF8F2]" style={{ paddingTop: insets.top }}>
        <OfflineRequired
          title={t('offline.title')}
          message={t('offline.chatMessage')}
          retryLabel={t('offline.retry')}
          onRetry={() => void handleRetryConnection()}
          isRetrying={isInitialLoading}
        />
      </View>
    );
  }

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

  const hasConversation = messages.length > 1;
  const canSend = inputText.trim().length > 0 && !isTyping;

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

        {hasConversation ? (
          <Pressable
            onPress={() => void handleClearChat()}
            disabled={isClearing || isTyping}
            hitSlop={8}
            className="h-11 w-11 rounded-full bg-[#FAF5EE] items-center justify-center active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel={t('chat.clearChat')}
          >
            {isClearing ? (
              <ActivityIndicator size="small" color="#FF6B35" />
            ) : (
              <RotateCcw size={18} color="#4B5563" strokeWidth={2.2} />
            )}
          </Pressable>
        ) : null}
      </View>

      {/* 2-Tab Mode Switcher: AI Assistant (default) | Add Transaction */}
      <View className="px-4 py-2.5 bg-white/85 border-b border-[#F3EAE0]">
        <View className="flex-row bg-[#F7F1E9] rounded-2xl p-1">
          <Pressable
            onPress={() => {
              setActiveMode('ADVISOR_RAG');
              setShowQuickPrompts(false);
            }}
            className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-2.5 rounded-xl ${
              activeMode === 'ADVISOR_RAG' ? 'bg-white shadow-xs' : ''
            }`}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeMode === 'ADVISOR_RAG' }}
          >
            <Sparkles
              size={15}
              color={activeMode === 'ADVISOR_RAG' ? '#FF6B35' : '#78716C'}
              strokeWidth={2.3}
            />
            <Text
              className={`text-xs font-extrabold ${
                activeMode === 'ADVISOR_RAG' ? 'text-[#FF6B35]' : 'text-text-muted'
              }`}
            >
              {t('chat.tabAdvisor')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setActiveMode('ADD_TRANSACTION');
              setShowQuickPrompts(false);
            }}
            className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-2.5 rounded-xl ${
              activeMode === 'ADD_TRANSACTION' ? 'bg-white shadow-xs' : ''
            }`}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeMode === 'ADD_TRANSACTION' }}
          >
            <PlusCircle
              size={15}
              color={activeMode === 'ADD_TRANSACTION' ? '#FF6B35' : '#78716C'}
              strokeWidth={2.3}
            />
            <Text
              className={`text-xs font-extrabold ${
                activeMode === 'ADD_TRANSACTION' ? 'text-[#FF6B35]' : 'text-text-muted'
              }`}
            >
              {t('chat.tabAddTx')}
            </Text>
          </Pressable>
        </View>
      </View>

      {isInitialLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#FF6B35" />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 64 : 0}
          className="flex-1"
        >
          {serverError ? (
            <Pressable
              onPress={() => void loadChatData()}
              className="mx-4 mt-3 flex-row items-center gap-x-2 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5"
              accessibilityRole="button"
            >
              <AlertCircle size={16} color="#DC2626" />
              <Text className="flex-1 text-xs font-semibold text-[#B91C1C]">
                {t('chat.serverErrorBanner')}
              </Text>
            </Pressable>
          ) : null}

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 20,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            windowSize={7}
            onLayout={() => {
              if (isKeyboardVisible) {
                listRef.current?.scrollToEnd({ animated: false });
              }
            }}
            ListFooterComponent={
              <>
                {!hasConversation && !isTyping ? (
                  <View className="mt-2 mb-4">
                    <View className="flex-row items-center gap-x-1.5 mb-2.5 px-1">
                      <Sparkles size={14} color="#FF6B35" strokeWidth={2.3} />
                      <Text className="text-xs font-bold text-text-muted">
                        {t('chat.suggestionsTitle')}
                      </Text>
                    </View>
                    <View className="gap-y-2">
                      {activePrompts.map((prompt) => (
                        <Pressable
                          key={prompt}
                          onPress={() => void handleSend(prompt)}
                          className="flex-row items-center justify-between rounded-2xl bg-white border border-[#FFE0CC] px-4 py-3 shadow-xs active:bg-[#FFF0EA]"
                          accessibilityRole="button"
                        >
                          <Text className="flex-1 text-xs font-bold text-text-main pr-2">
                            {prompt}
                          </Text>
                          <ArrowUpRight size={15} color="#FF6B35" strokeWidth={2.3} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}

                {isTyping ? (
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
                ) : null}
              </>
            }
          />

          {/* Quick-Prompt Suggestion Chips (when in active conversation & toggled) */}
          {hasConversation && showQuickPrompts ? (
            <View className="pb-2">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
              >
                {activePrompts.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => void handleSend(prompt)}
                    className="rounded-full bg-white border border-[#FFE0CC] px-3.5 py-2 shadow-sm active:bg-[#FFF0EA]"
                    accessibilityRole="button"
                  >
                    <Text className="text-xs font-bold text-[#FF6B35]">{prompt}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Bottom Input Bar */}
          <View
            className="px-4 pt-1 bg-[#FDF8F2]"
            style={{ paddingBottom: isKeyboardVisible ? 8 : Math.max(insets.bottom, 12) }}
          >
            <View className="flex-row items-end bg-white rounded-3xl border border-[#ECE2D5] pl-2 pr-1.5 py-1.5 shadow-sm">
              <Pressable
                onPress={() => {
                  if (hasConversation) {
                    setShowQuickPrompts((prev) => !prev);
                  }
                }}
                hitSlop={6}
                className={`h-10 w-10 rounded-full items-center justify-center ${
                  showQuickPrompts ? 'bg-[#FFF0EA]' : ''
                }`}
                accessibilityRole="button"
                accessibilityLabel={t('chat.suggestionsTitle')}
              >
                <Sparkles size={19} color="#FF6B35" strokeWidth={2.2} />
              </Pressable>

              <TextInput
                className="flex-1 mx-2 text-sm text-text-main py-2"
                placeholder={
                  activeMode === 'ADVISOR_RAG'
                    ? t('chat.placeholder')
                    : t('chat.addTxPlaceholder')
                }
                placeholderTextColor="#9CA3AF"
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
                style={{ maxHeight: 96 }}
                returnKeyType="default"
              />

              <Pressable
                onPress={() => void handleSend()}
                disabled={!canSend}
                className={`h-10 w-10 rounded-full items-center justify-center shadow-sm ${
                  canSend ? 'bg-[#FF6B35] active:opacity-85' : 'bg-[#F3ECE3]'
                }`}
                accessibilityRole="button"
              >
                <Send
                  size={17}
                  color={canSend ? '#FFFFFF' : '#9CA3AF'}
                  strokeWidth={2.3}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}

      <EditDraftModal
        visible={Boolean(editingDraft)}
        draft={editingDraft}
        categories={categories}
        wallets={wallets}
        isSubmitting={isSubmittingEdit}
        onClose={() => {
          if (!isSubmittingEdit) setEditingDraft(null);
        }}
        onSaveDraft={handleSaveDraft}
        onSaveAndConfirm={handleSaveAndConfirmDraft}
      />
    </View>
  );
}