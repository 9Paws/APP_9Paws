import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';

import { useFinanceStore, type BudgetItem } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import {
  formatMonthYear,
  formatVnd,
  isAtOrAfterCurrentMonth,
  parseDateKey,
} from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { MiuMiuTip } from '@/components/ui/MiuMiuTip';

export default function BudgetScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const budgets = useFinanceStore((s) => s.budgets);
  const upsertBudget = useFinanceStore((s) => s.upsertBudget);
  const deleteBudget = useFinanceStore((s) => s.deleteBudget);
  useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [sortMode, setSortMode] = useState<'name' | 'usage'>('name');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const isAtCurrentMonth = isAtOrAfterCurrentMonth(viewYear, viewMonth);

  const [limitText, setLimitText] = useState('');

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );

  const daysRemaining = useMemo(() => {
    const currentNow = new Date();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    if (viewYear === currentNow.getFullYear() && viewMonth === currentNow.getMonth()) {
      return Math.max(0, daysInMonth - currentNow.getDate());
    }
    return daysInMonth;
  }, [viewYear, viewMonth]);

  const monthExpenses = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.type !== 'expense') return false;
      const d = parseDateKey(tx.date);
      return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
    });
  }, [transactions, viewYear, viewMonth]);

  const totalSpent = useMemo(
    () => monthExpenses.reduce((sum, tx) => sum + tx.amount, 0),
    [monthExpenses],
  );

  const totalBudget = budgets.find((b) => b.categoryId === null);
  const categoryBudgets = useMemo(() => {
    const items = budgets
      .filter((b) => b.categoryId !== null)
      .map((b) => {
        const cat = b.categoryId ? categoryMap.get(b.categoryId) : undefined;
        const spent = monthExpenses
          .filter((tx) => tx.categoryId === b.categoryId)
          .reduce((sum, tx) => sum + tx.amount, 0);
        const ratio = b.limit > 0 ? spent / b.limit : 0;
        return { budget: b, cat, spent, ratio };
      });

    if (sortMode === 'usage') {
      return items.sort((a, b) => b.ratio - a.ratio);
    }
    return items.sort((a, b) => a.budget.title.localeCompare(b.budget.title));
  }, [budgets, categoryMap, monthExpenses, sortMode]);

  const handleShiftMonth = (delta: number) => {
    if (delta > 0 && isAtCurrentMonth) return;
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const openCreateModal = (catId: string | null = null) => {
    setEditingId(undefined);
    setSelectedCatId(catId);
    setLimitText('');
    setModalVisible(true);
  };

  const openEditModal = (b: BudgetItem) => {
    setEditingId(b.id);
    setSelectedCatId(b.categoryId);
    setLimitText(String(b.limit));
    setModalVisible(true);
  };

  const handleSaveBudget = async () => {
    const numericLimit = Number.parseInt(limitText.replace(/[^0-9]/g, ''), 10) || 0;
    if (numericLimit <= 0) {
      showToast({ type: 'error', message: t('budget.invalidLimit') });
      return;
    }

    const cat = selectedCatId ? categoryMap.get(selectedCatId) : null;
    await upsertBudget({
      id: editingId,
      title: cat ? cat.name : t('budget.totalBudget'),
      categoryId: selectedCatId,
      limit: numericLimit,
      color: cat ? cat.color : '#FF6B35',
    });

    setModalVisible(false);
    showToast({ type: 'success', message: t('budget.savedToast') });
  };

  const handleDeleteBudget = async () => {
    if (!editingId) return;
    await deleteBudget(editingId);
    setModalVisible(false);
    showToast({ type: 'success', message: t('budget.deletedToast') });
  };

  const totalLimit = totalBudget?.limit ?? 0;
  const totalRemaining = totalLimit - totalSpent;
  const totalRatio = totalLimit > 0 ? Math.min(1, totalSpent / totalLimit) : 0;
  const ringSize = 84;
  const ringStroke = 8;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgress = totalRatio * ringCircumference;
  const ringColor = totalRemaining < 0 ? '#EF4444' : '#FF6B35';

  const miuTipText = (() => {
    if (!totalBudget) {
      return t('budget.tipEmpty');
    }
    if (totalRemaining < 0) {
      return t('budget.tipOver', { amount: formatVnd(Math.abs(totalRemaining)) });
    }
    if (totalRatio >= 0.8) {
      return t('budget.tipWarning', {
        pct: Math.round(totalRatio * 100),
        days: daysRemaining,
      });
    }
    return t('budget.tipOk', { pct: Math.round(totalRatio * 100) });
  })();

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={styles.backBtn}
            accessibilityRole="button"
          >
            <ArrowLeft size={20} color="#1F2937" />
          </Pressable>
          <Text style={styles.headerTitle}>{t('budget.title')}</Text>
        </View>

        <Pressable
          onPress={() => openCreateModal(null)}
          style={styles.addBtn}
          accessibilityRole="button"
        >
          <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.addBtnText}>{t('budget.addNew')}</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        {/* Month Switcher + Remaining Days */}
        <View style={styles.monthRow}>
          <Pressable
            onPress={() => handleShiftMonth(-1)}
            hitSlop={8}
            style={styles.monthNavBtn}
          >
            <ChevronLeft size={18} color="#4B5563" />
          </Pressable>
          <View style={styles.monthCenter}>
            <Text style={styles.monthTitle}>
              {formatMonthYear(viewYear, viewMonth, i18n.language)}
            </Text>
            <Text style={styles.daysLeftText}>
              {t('budget.daysLeft', { days: daysRemaining })}
            </Text>
          </View>
          <Pressable
            onPress={() => handleShiftMonth(1)}
            disabled={isAtCurrentMonth}
            hitSlop={8}
            style={[styles.monthNavBtn, isAtCurrentMonth && styles.monthNavDisabled]}
          >
            <ChevronRight
              size={18}
              color={isAtCurrentMonth ? '#D1D5DB' : '#4B5563'}
            />
          </Pressable>
        </View>

        {/* Total Budget Hero Card */}
        <Pressable
          onPress={() =>
            totalBudget ? openEditModal(totalBudget) : openCreateModal(null)
          }
          style={styles.heroCard}
          accessibilityRole="button"
        >
          <View style={styles.heroTopRow}>
            <Text style={styles.heroCardTitle}>{t('budget.totalBudget')}</Text>
            <Text style={styles.heroEditHint}>
              {totalBudget ? t('budget.tapToEdit') : t('budget.tapToSetup')}
            </Text>
          </View>

          {totalBudget ? (
            <View style={styles.heroBody}>
              <View style={[styles.ringBox, { width: ringSize, height: ringSize }]}>
                <Svg width={ringSize} height={ringSize}>
                  <Circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    stroke="#F3ECE4"
                    strokeWidth={ringStroke}
                    fill="none"
                  />
                  <Circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    stroke={ringColor}
                    strokeWidth={ringStroke}
                    strokeDasharray={`${ringProgress} ${ringCircumference}`}
                    strokeLinecap="round"
                    fill="none"
                    rotation={-90}
                    origin={`${ringSize / 2}, ${ringSize / 2}`}
                  />
                </Svg>
                <View style={styles.ringCenterIcon}>
                  <PiggyBank size={22} color={ringColor} />
                </View>
              </View>

              <View style={styles.heroStatsCol}>
                <Text style={styles.heroStatLabel}>
                  {totalRemaining >= 0 ? t('budget.remaining') : t('budget.exceeded')}
                </Text>
                <Text
                  style={[
                    styles.heroRemainingVal,
                    totalRemaining < 0 ? styles.overColor : styles.okColor,
                  ]}
                >
                  {formatVnd(Math.abs(totalRemaining))}
                </Text>

                <View style={styles.heroSubStats}>
                  <View style={styles.heroSubItem}>
                    <Text style={styles.heroSubLabel}>{t('budget.spent')}</Text>
                    <Text style={styles.heroSubVal}>{formatVnd(totalSpent)}</Text>
                  </View>
                  <View style={styles.heroSubItem}>
                    <Text style={styles.heroSubLabel}>{t('budget.limit')}</Text>
                    <Text style={styles.heroSubVal}>{formatVnd(totalLimit)}</Text>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyHero}>
              <PiggyBank size={28} color="#FF6B35" />
              <Text style={styles.emptyHeroText}>{t('budget.emptyHero')}</Text>
            </View>
          )}
        </Pressable>

        {/* MiuMiu Tip */}
        <View style={styles.tipWrap}>
          <MiuMiuTip content={miuTipText} />
        </View>

        {/* Category Budgets List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('budget.categorySection')}</Text>
          <Pressable
            onPress={() =>
              setSortMode((prev) => (prev === 'name' ? 'usage' : 'name'))
            }
            style={styles.sortPill}
            accessibilityRole="button"
          >
            <ArrowUpDown size={13} color="#FF6B35" />
            <Text style={styles.sortPillText}>
              {sortMode === 'name' ? t('budget.sortByName') : t('budget.sortByUsage')}
            </Text>
          </Pressable>
        </View>

        {categoryBudgets.length === 0 ? (
          <Pressable
            onPress={() => openCreateModal(expenseCategories[0]?.id ?? 'exp-food')}
            style={styles.emptyCatBudget}
            accessibilityRole="button"
          >
            <Text style={styles.emptyCatText}>{t('budget.emptyCategory')}</Text>
            <Text style={styles.emptyCatCta}>{t('budget.addCategoryBudget')}</Text>
          </Pressable>
        ) : (
          <View style={styles.catBudgetList}>
            {categoryBudgets.map(({ budget, cat, spent, ratio }) => {
              const remaining = budget.limit - spent;
              const isOver = remaining < 0;
              const barPct = Math.min(100, Math.round(ratio * 100));

              return (
                <Pressable
                  key={budget.id}
                  onPress={() => openEditModal(budget)}
                  style={styles.catBudgetCard}
                  accessibilityRole="button"
                >
                  <View style={styles.catBudgetTop}>
                    <View style={styles.catBudgetLeft}>
                      <CategoryIcon
                        icon={cat?.icon ?? 'Package'}
                        color={budget.color}
                        size={38}
                      />
                      <View style={styles.catBudgetInfo}>
                        <Text style={styles.catBudgetTitle}>{budget.title}</Text>
                        <Text style={styles.catBudgetLimit}>
                          {t('budget.limitLabel', { amount: formatVnd(budget.limit) })}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.catBudgetRemain,
                        isOver ? styles.overColor : styles.okColor,
                      ]}
                    >
                      {isOver ? 'Vượt ' : 'Còn '}
                      {formatVnd(Math.abs(remaining))}
                    </Text>
                  </View>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${barPct}%`,
                          backgroundColor: isOver ? '#EF4444' : budget.color,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Budget Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            setModalVisible(false);
          }}
          style={styles.modalBackdrop}
        >
          <Pressable onPress={Keyboard.dismiss} style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? t('budget.editTitle') : t('budget.createTitle')}
              </Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                hitSlop={8}
                style={styles.modalClose}
              >
                <X size={18} color="#4B5563" />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>{t('budget.applyTo')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catChipScroll}
            >
              <Pressable
                onPress={() => setSelectedCatId(null)}
                style={[
                  styles.catChip,
                  selectedCatId === null && styles.catChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.catChipText,
                    selectedCatId === null && styles.catChipTextActive,
                  ]}
                >
                  {t('budget.totalBudget')}
                </Text>
              </Pressable>

              {expenseCategories.map((c) => {
                const active = selectedCatId === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedCatId(c.id)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        active && styles.catChipTextActive,
                      ]}
                    >
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.fieldLabel}>{t('budget.monthlyLimit')}</Text>
            <TextInput
              style={styles.limitInput}
              placeholder="VD: 3000000"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              value={limitText}
              onChangeText={setLimitText}
            />

            <View style={styles.modalActions}>
              {editingId ? (
                <Pressable
                  onPress={handleDeleteBudget}
                  style={styles.deleteBtn}
                  accessibilityRole="button"
                >
                  <Trash2 size={18} color="#EF4444" />
                </Pressable>
              ) : null}

              <Pressable
                onPress={handleSaveBudget}
                style={styles.saveBtn}
                accessibilityRole="button"
              >
                <Text style={styles.saveBtnText}>{t('budget.save')}</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addBtnText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    padding: 10,
    marginBottom: 14,
  },
  monthNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavDisabled: {
    opacity: 0.35,
  },
  monthCenter: {
    alignItems: 'center',
  },
  monthTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  daysLeftText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroCardTitle: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  heroEditHint: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#FF6B35',
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ringBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenterIcon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatsCol: {
    flex: 1,
  },
  heroStatLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  heroRemainingVal: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    marginTop: 2,
  },
  okColor: {
    color: '#10B981',
  },
  overColor: {
    color: '#EF4444',
  },
  heroSubStats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5ECE2',
  },
  heroSubItem: {
    flex: 1,
  },
  heroSubLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  heroSubVal: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginTop: 2,
  },
  emptyHero: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  emptyHeroText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    textAlign: 'center',
  },
  tipWrap: {
    marginBottom: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sortPillText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  emptyCatBudget: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E5D7C6',
    padding: 20,
    alignItems: 'center',
  },
  emptyCatText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  emptyCatCta: {
    marginTop: 6,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  catBudgetList: {
    gap: 10,
  },
  catBudgetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  catBudgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  catBudgetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  catBudgetInfo: {
    flex: 1,
  },
  catBudgetTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  catBudgetLimit: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  catBudgetRemain: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F3ECE4',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
    marginBottom: 8,
  },
  catChipScroll: {
    gap: 8,
    paddingBottom: 14,
  },
  catChip: {
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  catChipActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  catChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  catChipTextActive: {
    color: '#FF6B35',
  },
  limitInput: {
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
});