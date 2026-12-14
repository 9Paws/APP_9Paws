import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Check,
  ChevronDown,
  Landmark,
  Trash2,
  X,
} from 'lucide-react-native';

import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { formatNumberDots, getCurrencyMeta, getFriendlyDateLabel, toDateKey } from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { MiuMiuTip } from '@/components/ui/MiuMiuTip';
import { DateTimePickerModal } from '@/components/add/DateTimePickerModal';

export default function EditTransactionScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const updateTransaction = useFinanceStore((s) => s.updateTransaction);
  const deleteTransaction = useFinanceStore((s) => s.deleteTransaction);
  const wallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);

  const tx = transactions.find((t) => t.id === id);

  const [amountText, setAmountText] = useState(tx ? String(tx.amount) : '');
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? '');
  const [dateKey, setDateKey] = useState(tx?.date ?? '');
  const [time, setTime] = useState(tx?.time ?? '12:00');
  const [walletName, setWalletName] = useState(tx?.walletName ?? '');
  const [note, setNote] = useState(tx?.note ?? '');

  const [showDateModal, setShowDateModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isExpense = (tx?.type ?? 'expense') === 'expense';
  const accentColor = isExpense ? '#FF6B35' : '#10B981';

  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === (tx?.type ?? 'expense')),
    [categories, tx?.type],
  );

  if (!tx) {
    return (
      <View style={[styles.screen, styles.centerEmpty, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTitle}>{t('editTx.notFound')}</Text>
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>{t('addTx.back')}</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = async () => {
    const numericAmount = Number.parseInt(amountText.replace(/[^0-9]/g, ''), 10) || 0;
    if (numericAmount <= 0) {
      showToast({ type: 'error', message: t('addTx.enterValidAmount') });
      return;
    }

    if (dateKey > toDateKey(new Date())) {
      showToast({ type: 'error', message: t('addTx.futureDateError') });
      return;
    }

    await updateTransaction(tx.id, {
      amount: numericAmount,
      categoryId,
      date: dateKey,
      time,
      walletName: walletName || t('addTx.unassignedWallet'),
      note: note.trim(),
    });

    showToast({ type: 'success', message: t('editTx.updatedToast') });
    router.back();
  };

  const handleConfirmDelete = async () => {
    await deleteTransaction(tx.id);
    setShowDeleteConfirm(false);
    showToast({ type: 'success', message: t('editTx.deletedToast') });
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexOne}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t('editTx.title')}</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={styles.closeBtn}
            accessibilityRole="button"
          >
            <X size={20} color="#4B5563" />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { flexGrow: 1, paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable accessible={false} style={{ flexGrow: 1 }} onPress={Keyboard.dismiss}>
          {/* Amount Input */}
          <Text style={styles.fieldLabel}>{t('editTx.amountLabel')}</Text>
          <View style={styles.amountBox}>
            <Text
              style={[
                styles.amountPrefix,
                isExpense ? styles.expenseColor : styles.incomeColor,
              ]}
            >
              {isExpense ? '-' : '+'}
            </Text>
            <TextInput
              style={[
                styles.amountInput,
                isExpense ? styles.expenseColor : styles.incomeColor,
              ]}
              keyboardType="numeric"
              value={formatNumberDots(amountText, i18n.language)}
              onChangeText={(val) => setAmountText(val.replace(/[^0-9]/g, ''))}
            />
            <Text style={styles.currencySuffix}>{getCurrencyMeta(currentCurrency).symbol}</Text>
          </View>

          {/* Categories */}
          <Text style={styles.fieldLabel}>{t('editTx.categoryLabel')}</Text>
          <View style={styles.catGrid}>
            {typeCategories.map((cat) => {
              const active = cat.id === categoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(cat.id)}
                  style={[
                    styles.catCard,
                    active && { borderColor: accentColor, backgroundColor: '#FFF5F0' },
                  ]}
                >
                  <CategoryIcon icon={cat.icon} color={cat.color} size={34} />
                  <Text
                    style={[styles.catLabel, active && { color: accentColor }]}
                    numberOfLines={1}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Date & Wallet */}
          <Text style={styles.fieldLabel}>{t('editTx.dateWalletLabel')}</Text>
          <View style={styles.twoCol}>
            <Pressable
              onPress={() => setShowDateModal(true)}
              style={styles.selectorBtn}
            >
              <View style={styles.selectorLeft}>
                <Calendar size={16} color={accentColor} />
                <Text style={styles.selectorText} numberOfLines={1}>
                  {getFriendlyDateLabel(dateKey, time, i18n.language)}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>

            <Pressable
              onPress={() => setShowWalletModal(true)}
              style={styles.selectorBtn}
            >
              <View style={styles.selectorLeft}>
                <Landmark size={16} color={accentColor} />
                <Text style={styles.selectorText} numberOfLines={1}>
                  {walletName || t('addTx.selectWallet')}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>{t('editTx.noteLabel')}</Text>
          <TextInput
            style={styles.noteInput}
            placeholder={t('editTx.notePlaceholder')}
            placeholderTextColor="#9CA3AF"
            value={note}
            onChangeText={setNote}
          />

          <Pressable
            onPress={() => setShowDeleteConfirm(true)}
            style={styles.deleteOutlineBtn}
            accessibilityRole="button"
          >
            <Trash2 size={17} color="#EF4444" />
            <Text style={styles.deleteOutlineText}>{t('editTx.deleteBtn')}</Text>
          </Pressable>

          <View style={styles.tipWrap}>
            <MiuMiuTip content={t('editTx.tip')} />
          </View>

          <View style={styles.footerRow}>
            <Pressable onPress={() => router.back()} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>{t('editTx.cancel')}</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              style={[styles.updateBtn, { backgroundColor: accentColor }]}
            >
              <Text style={styles.updateText}>{t('editTx.update')}</Text>
            </Pressable>
          </View>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <DateTimePickerModal
        visible={showDateModal}
        dateKey={dateKey}
        time={time}
        accentColor={accentColor}
        onClose={() => setShowDateModal(false)}
        onConfirm={(d, t) => {
          setDateKey(d);
          setTime(t);
          setShowDateModal(false);
        }}
      />

      {/* Wallet Picker */}
      <Modal
        visible={showWalletModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWalletModal(false)}
      >
        <Pressable
          onPress={() => setShowWalletModal(false)}
          style={styles.modalBackdrop}
        >
          <Pressable onPress={() => {}} style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('addTx.chooseWalletTitle')}</Text>
            {wallets.length === 0 ? (
              <Text style={styles.emptyWalletHint}>
                {t('addTx.noWalletsYet')}
              </Text>
            ) : (
              <View style={styles.walletList}>
                {wallets.map((w) => {
                  const active = w.name === walletName;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => {
                        setWalletName(w.name);
                        setShowWalletModal(false);
                      }}
                      style={[
                        styles.walletItem,
                        active && styles.walletItemActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.walletItemText,
                          active && styles.walletItemTextActive,
                        ]}
                      >
                        {w.name}
                      </Text>
                      {active ? <Check size={18} color="#FF6B35" /> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        visible={showDeleteConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteConfirm(false)}
      >
        <Pressable
          onPress={() => setShowDeleteConfirm(false)}
          style={styles.modalBackdrop}
        >
          <Pressable onPress={() => {}} style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('editTx.deleteConfirmTitle')}</Text>
            <Text style={styles.confirmDesc}>
              {t('editTx.deleteConfirmDesc')}
            </Text>
            <View style={styles.footerRow}>
              <Pressable
                onPress={() => setShowDeleteConfirm(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>{t('editTx.cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmDelete}
                style={[styles.updateBtn, { backgroundColor: '#EF4444' }]}
              >
                <Text style={styles.updateText}>{t('editTx.deleteConfirmBtn')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  flexOne: {
    flex: 1,
  },
  centerEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  backFallbackBtn: {
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backFallbackText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE6DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    marginBottom: 8,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  amountPrefix: {
    fontSize: 24,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    paddingVertical: 0,
  },
  currencySuffix: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  expenseColor: {
    color: '#EF4444',
  },
  incomeColor: {
    color: '#10B981',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    marginBottom: 16,
  },
  catCard: {
    width: '23.5%',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE6DA',
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  catLabel: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  selectorBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 4,
  },
  selectorText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
    marginBottom: 14,
  },
  deleteOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 13,
    marginBottom: 14,
  },
  deleteOutlineText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#EF4444',
  },
  tipWrap: {
    marginBottom: 18,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  updateBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  updateText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginBottom: 12,
  },
  emptyWalletHint: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  walletList: {
    gap: 8,
  },
  walletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  walletItemActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  walletItemText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  walletItemTextActive: {
    color: '#FF6B35',
  },
  confirmDesc: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 19,
  },
});