import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import * as Clipboard from 'expo-clipboard';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  MapPin,
  Plus,
  QrCode,
  Receipt,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import {
  useFinanceStore,
  type SplitDish,
  type SplitMember,
  type SplitMode,
} from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { useResponsive } from '@/hooks/useResponsive';
import {
  formatNumberDots,
  formatShortTime,
  formatVnd,
  getFriendlyDateLabel,
  toDateKey,
} from '@/lib/format';
import { DateTimePickerModal } from '@/components/add/DateTimePickerModal';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';

export default function SplitScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isTablet, maxContentWidth } = useResponsive();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const splitBills = useFinanceStore((s) => s.splitBills);
  const addSplitBill = useFinanceStore((s) => s.addSplitBill);
  const wallets = useSettingsStore((s) => s.wallets);
  useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const quickTitles = t('split.quickTitles', { returnObjects: true }) as string[];
  const stepLabels = t('split.steps', { returnObjects: true }) as string[];

  const seqRef = useRef(0);
  const nextId = (prefix: string) => {
    seqRef.current += 1;
    return `${prefix}-${seqRef.current}`;
  };

  const defaultHostName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw) return t('split.defaultHost');
    const parts = raw.split(/\s+/);
    return parts[parts.length - 1] || raw;
  }, [user?.fullName, t]);

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 fields
  const [totalDigits, setTotalDigits] = useState('');
  const [title, setTitle] = useState('');
  const [dateKey, setDateKey] = useState(() => toDateKey(new Date()));
  const [time, setTime] = useState(() => formatShortTime(new Date()));
  const [location, setLocation] = useState('');
  const [hostName, setHostName] = useState(defaultHostName);
  const [showDateModal, setShowDateModal] = useState(false);

  // Step 2 fields
  const [members, setMembers] = useState<SplitMember[]>([
    {
      id: 'host-1',
      name: defaultHostName,
      isHost: true,
      amount: 0,
      paid: true,
      paidAt: null,
      paidMethod: null,
    },
  ]);
  const [newMemberName, setNewMemberName] = useState('');

  // Step 3 fields
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [dishes, setDishes] = useState<SplitDish[]>([]);
  const [dishName, setDishName] = useState('');
  const [dishPriceDigits, setDishPriceDigits] = useState('');
  const [dishMemberIds, setDishMemberIds] = useState<string[]>(['host-1']);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});

  // Step 4 VietQR fields
  const defaultWallet = wallets.find((w) => w.isDefault) ?? wallets[0];
  const [bankName, setBankName] = useState(defaultWallet?.name ?? '');
  const [accountNumber, setAccountNumber] = useState(defaultWallet?.accountNumber ?? '');
  const [accountHolder, setAccountHolder] = useState(defaultHostName.toUpperCase());

  const totalAmount = Number.parseInt(totalDigits, 10) || 0;

  const startNewWizard = () => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const initialHost: SplitMember = {
      id: 'host-1',
      name: defaultHostName,
      isHost: true,
      amount: 0,
      paid: true,
      paidAt: null,
      paidMethod: null,
    };
    setStep(1);
    setTotalDigits('');
    setTitle('');
    setDateKey(toDateKey(new Date()));
    setTime(formatShortTime(new Date()));
    setLocation('');
    setHostName(defaultHostName);
    setMembers([initialHost]);
    setNewMemberName('');
    setSplitMode('equal');
    setDishes([]);
    setDishName('');
    setDishPriceDigits('');
    setDishMemberIds(['host-1']);
    setCustomAmounts({});
    setIsWizardOpen(true);
  };

  const computedMembers: SplitMember[] = useMemo(() => {
    const count = Math.max(1, members.length);
    if (splitMode === 'equal') {
      const baseShare = Math.floor(totalAmount / count);
      const remainder = totalAmount - baseShare * count;
      return members.map((m) => ({
        ...m,
        amount: m.isHost ? baseShare + remainder : baseShare,
      }));
    }

    if (splitMode === 'itemized') {
      const totals = new Map<string, number>();
      for (const dish of dishes) {
        const shareCount = Math.max(1, dish.memberIds.length);
        const perPerson = Math.round(dish.price / shareCount);
        for (const mid of dish.memberIds) {
          totals.set(mid, (totals.get(mid) ?? 0) + perPerson);
        }
      }
      return members.map((m) => ({
        ...m,
        amount: totals.get(m.id) ?? 0,
      }));
    }

    return members.map((m) => ({
      ...m,
      amount: Number.parseInt(customAmounts[m.id] ?? '0', 10) || 0,
    }));
  }, [members, splitMode, totalAmount, dishes, customAmounts]);

  const allocatedSum = useMemo(
    () => computedMembers.reduce((sum, m) => sum + m.amount, 0),
    [computedMembers],
  );

  const nonHostMembers = computedMembers.filter((m) => !m.isHost);
  const collectibleTotal = nonHostMembers.reduce((sum, m) => sum + m.amount, 0);

  const handleGoStep2 = () => {
    if (totalAmount <= 0) {
      showToast({ type: 'error', message: t('split.enterAmountError') });
      return;
    }
    if (!title.trim()) {
      showToast({ type: 'error', message: t('split.enterTitleError') });
      return;
    }
    setMembers((prev) =>
      prev.map((m) =>
        m.isHost ? { ...m, name: hostName.trim() || defaultHostName } : m,
      ),
    );
    setStep(2);
  };

  const handleAddMember = () => {
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    const created: SplitMember = {
      id: nextId('mem'),
      name: trimmed,
      isHost: false,
      amount: 0,
      paid: false,
      paidAt: null,
      paidMethod: null,
    };
    setMembers((prev) => [...prev, created]);
    setDishMemberIds((prev) => [...prev, created.id]);
    setNewMemberName('');
  };

  const handleRemoveMember = (id: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    setDishMemberIds((prev) => prev.filter((mid) => mid !== id));
  };

  const handleAddDish = () => {
    const price = Number.parseInt(dishPriceDigits, 10) || 0;
    if (!dishName.trim() || price <= 0 || dishMemberIds.length === 0) {
      showToast({
        type: 'error',
        message: t('split.enterDishError'),
      });
      return;
    }
    setDishes((prev) => [
      ...prev,
      {
        id: nextId('dish'),
        name: dishName.trim(),
        price,
        memberIds: dishMemberIds,
      },
    ]);
    setDishName('');
    setDishPriceDigits('');
  };

  const handleRemoveDish = (dishId: string) => {
    setDishes((prev) => prev.filter((d) => d.id !== dishId));
  };

  const bankWallets = useMemo(
    () => wallets.filter((w) => w.type !== 'cash'),
    [wallets],
  );

  const billStats = useMemo(() => {
    let pendingAmount = 0;
    let settledCount = 0;
    for (const bill of splitBills) {
      const debtors = bill.members.filter((m) => !m.isHost);
      const unpaid = debtors.filter((m) => !m.paid);
      if (unpaid.length === 0) {
        settledCount += 1;
      } else {
        for (const u of unpaid) {
          pendingAmount += u.amount;
        }
      }
    }
    return { pendingAmount, settledCount };
  }, [splitBills]);

  const handleFinishAndSave = async () => {
    const created = await addSplitBill({
      title: title.trim(),
      totalAmount: splitMode === 'itemized' && allocatedSum > 0 ? allocatedSum : totalAmount,
      date: dateKey,
      time,
      location: location.trim() || t('split.noLocation'),
      hostId: 'host-1',
      mode: splitMode,
      members: computedMembers,
      dishes,
      bankName: bankName.trim() || t('addTx.unassignedWallet'),
      accountNumber: accountNumber.trim() || '—',
      accountHolder: accountHolder.trim() || defaultHostName.toUpperCase(),
    });

    const summaryLines = [
      `Bill: ${created.title} (${formatVnd(created.totalAmount)})`,
      ...created.members
        .filter((m) => !m.isHost)
        .map((m) => `• ${m.name}: ${formatVnd(m.amount)}`),
      `${created.bankName} - ${created.accountNumber} (${created.accountHolder})`,
    ].join('\n');

    await Clipboard.setStringAsync(summaryLines);
    setIsWizardOpen(false);
    showToast({ type: 'success', message: t('split.savedToast') });
    router.push({ pathname: '/split-detail', params: { id: created.id } });
  };

  if (!isWizardOpen) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            isTablet && { maxWidth: maxContentWidth, alignSelf: 'center', width: '100%' },
          ]}
        >
          <View style={styles.listHeader}>
            <View style={styles.flexOne}>
              <Text style={styles.screenTitle}>{t('split.title')}</Text>
              <Text style={styles.screenSub}>{t('split.subtitle')}</Text>
            </View>
            {splitBills.length > 0 ? (
              <Pressable
                onPress={startNewWizard}
                style={styles.headerCreateBtn}
                accessibilityRole="button"
              >
                <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.headerCreateText}>{t('split.createShort')}</Text>
              </Pressable>
            ) : null}
          </View>

          {splitBills.length > 0 ? (
            <View style={styles.summaryStrip}>
              <View style={styles.summaryStat}>
                <Text style={styles.summaryLabel}>{t('split.summaryBills')}</Text>
                <Text style={styles.summaryValue}>{splitBills.length}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryStat}>
                <Text style={styles.summaryLabel}>{t('split.summaryPending')}</Text>
                <Text
                  style={[styles.summaryValue, styles.summaryPendingText]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatVnd(billStats.pendingAmount)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryStat}>
                <Text style={styles.summaryLabel}>{t('split.summarySettled')}</Text>
                <Text style={[styles.summaryValue, styles.summarySettledText]}>
                  {billStats.settledCount}/{splitBills.length}
                </Text>
              </View>
            </View>
          ) : null}

          {splitBills.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBox}>
                <Users size={30} color="#FF6B35" />
              </View>
              <Text style={styles.emptyTitle}>{t('split.emptyTitle')}</Text>
              <Text style={styles.emptyDesc}>{t('split.emptyDesc')}</Text>
              <Pressable
                onPress={startNewWizard}
                style={styles.emptyCta}
                accessibilityRole="button"
              >
                <Text style={styles.emptyCtaText}>{t('split.emptyCta')}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.billList}>
              {splitBills.map((bill) => {
                const debtors = bill.members.filter((m) => !m.isHost);
                const paidCount = debtors.filter((m) => m.paid).length;
                const remainingCount = debtors.length - paidCount;
                const pct =
                  debtors.length > 0
                    ? Math.round((paidCount / debtors.length) * 100)
                    : 100;
                const isSettled = remainingCount === 0;

                return (
                  <Pressable
                    key={bill.id}
                    onPress={() => {
                      if (!isAuthenticated) {
                        setShowLoginModal(true);
                        return;
                      }
                      router.push({
                        pathname: '/split-detail',
                        params: { id: bill.id },
                      });
                    }}
                    style={styles.billCard}
                    accessibilityRole="button"
                  >
                    <View style={styles.billTop}>
                      <View style={styles.billIconBox}>
                        <Receipt size={20} color="#FF6B35" />
                      </View>
                      <View style={styles.billTitleCol}>
                        <Text style={styles.billTitle} numberOfLines={1}>
                          {bill.title}
                        </Text>
                        <Text style={styles.billMeta} numberOfLines={1}>
                          {getFriendlyDateLabel(bill.date, bill.time, i18n.language)} •{' '}
                          {t('split.peopleCount', { count: bill.members.length })}
                        </Text>
                      </View>
                      <ChevronRight size={18} color="#9CA3AF" />
                    </View>

                    <View style={styles.billBottom}>
                      <Text style={styles.billTotal}>{formatVnd(bill.totalAmount)}</Text>
                      <View
                        style={[
                          styles.billProgressBadge,
                          isSettled
                            ? styles.billProgressBadgeSettled
                            : styles.billProgressBadgePending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.billProgressText,
                            isSettled
                              ? styles.billProgressTextSettled
                              : styles.billProgressTextPending,
                          ]}
                        >
                          {isSettled
                            ? t('split.settledBadge')
                            : t('split.remainingDebtors', { count: remainingCount })}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.billProgressTrack}>
                      <View
                        style={[
                          styles.billProgressFill,
                          { width: `${Math.min(100, Math.max(4, pct))}%` },
                        ]}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        <LoginRequiredModal
          visible={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          redirect="/(tabs)/split"
          title={t('split.loginTitle')}
          message={t('split.loginMessage')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexOne}
      >
        {/* Wizard Header */}
        <View style={styles.wizardHeader}>
          <Pressable
            onPress={() => {
              if (step === 1) setIsWizardOpen(false);
              else setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
            }}
            hitSlop={8}
            style={styles.backBtn}
            accessibilityRole="button"
          >
            <ArrowLeft size={20} color="#1F2937" />
          </Pressable>
          <View style={styles.wizardHeaderText}>
            <Text style={styles.wizardTitle}>
              {step === 4 ? t('split.wizardFinishTitle') : t('split.wizardTitle')}
            </Text>
            <Text style={styles.wizardStepSub}>
              {t('split.stepOf', { step })}
            </Text>
          </View>
          <Pressable
            onPress={() => setIsWizardOpen(false)}
            hitSlop={8}
            style={styles.cancelHeaderBtn}
          >
            <Text style={styles.cancelHeaderText}>{t('dateTime.cancel')}</Text>
          </Pressable>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressStepsRow}>
          {(Array.isArray(stepLabels) ? stepLabels : []).map((label, idx) => {
            const stepNum = idx + 1;
            const completed = step > stepNum;
            const active = step >= stepNum;
            return (
              <View key={label} style={styles.progressStepCol}>
                <View style={styles.progressBarWrap}>
                  <View
                    style={[
                      styles.progressStepCircle,
                      completed
                        ? styles.progressCircleDone
                        : active
                          ? styles.progressCircleActive
                          : styles.progressCircleIdle,
                    ]}
                  >
                    {completed ? (
                      <Check size={11} color="#FFFFFF" strokeWidth={3} />
                    ) : (
                      <Text
                        style={[
                          styles.progressStepNum,
                          active ? styles.progressStepNumActive : styles.progressStepNumIdle,
                        ]}
                      >
                        {stepNum}
                      </Text>
                    )}
                  </View>
                  <View
                    style={[
                      styles.progressBarLine,
                      active ? styles.progressBarActive : styles.progressBarIdle,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.progressLabel,
                    active ? styles.progressLabelActive : styles.progressLabelIdle,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: Thông tin */}
          {step === 1 ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>{t('split.step1Title')}</Text>

              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>{t('split.totalAmountLabel')}</Text>
                <Text style={styles.requiredBadge}>{t('split.required')}</Text>
              </View>
              <View style={styles.bigAmountWrap}>
                <TextInput
                  style={styles.bigAmountInput}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={totalDigits ? formatNumberDots(totalDigits) : ''}
                  onChangeText={(val) => setTotalDigits(val.replace(/[^0-9]/g, ''))}
                />
                <Text style={styles.bigAmountCurrency}>₫</Text>
              </View>

              <Text style={styles.fieldLabel}>{t('split.eventNameLabel')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('split.eventNamePlaceholder')}
                placeholderTextColor="#9CA3AF"
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.subFieldLabel}>{t('split.quickSuggestions')}</Text>
              <View style={styles.quickChipsRow}>
                {(Array.isArray(quickTitles) ? quickTitles : []).map((chip) => (
                  <Pressable
                    key={chip}
                    onPress={() => setTitle(chip)}
                    style={styles.quickChip}
                  >
                    <Text style={styles.quickChipText}>{chip}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>{t('split.timeLabel')}</Text>
              <Pressable
                onPress={() => setShowDateModal(true)}
                style={styles.selectorRow}
              >
                <Calendar size={16} color="#FF6B35" />
                <Text style={styles.selectorText}>
                  {getFriendlyDateLabel(dateKey, time, i18n.language)}
                </Text>
              </Pressable>

              <Text style={styles.fieldLabel}>{t('split.locationLabel')}</Text>
              <View style={styles.inputIconRow}>
                <MapPin size={16} color="#FF6B35" />
                <TextInput
                  style={styles.inputFlex}
                  placeholder={t('split.locationPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={location}
                  onChangeText={setLocation}
                />
              </View>

              <Text style={styles.fieldLabel}>{t('split.hostLabel')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('split.hostPlaceholder')}
                placeholderTextColor="#9CA3AF"
                value={hostName}
                onChangeText={setHostName}
              />

              <Pressable onPress={handleGoStep2} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{t('split.nextAddFriends')}</Text>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 2: Thành viên */}
          {step === 2 ? (
            <View style={styles.card}>
              <View style={styles.billSummaryBanner}>
                <Text style={styles.billBannerTitle}>{title}</Text>
                <Text style={styles.billBannerMeta}>
                  {getFriendlyDateLabel(dateKey, time, i18n.language)} • {formatVnd(totalAmount)} •{' '}
                  {t('split.peopleCount', { count: members.length })}
                </Text>
              </View>

              <Text style={styles.cardHeading}>
                {t('split.memberListTitle', { count: members.length })}
              </Text>

              <View style={styles.addMemberRow}>
                <TextInput
                  style={styles.addMemberInput}
                  placeholder={t('split.addFriendPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={newMemberName}
                  onChangeText={setNewMemberName}
                  onSubmitEditing={handleAddMember}
                />
                <Pressable onPress={handleAddMember} style={styles.addMemberBtn}>
                  <UserPlus size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.memberList}>
                {members.map((m) => (
                  <View key={m.id} style={styles.memberRow}>
                    <View style={styles.memberLeft}>
                      <View
                        style={[
                          styles.memberAvatar,
                          m.isHost ? styles.hostAvatar : styles.guestAvatar,
                        ]}
                      >
                        <Text style={styles.memberAvatarText}>
                          {m.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.flexOne}>
                        <View style={styles.memberNameRow}>
                          <Text style={styles.memberName} numberOfLines={1}>
                            {m.name}
                          </Text>
                          {m.isHost ? (
                            <View style={styles.hostBadge}>
                              <Text style={styles.hostBadgeText}>{t('split.hostRole')}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.memberRole}>
                          {m.isHost ? t('split.paidHost') : t('split.memberRole')}
                        </Text>
                      </View>
                    </View>

                    {!m.isHost ? (
                      <Pressable
                        onPress={() => handleRemoveMember(m.id)}
                        hitSlop={8}
                        style={styles.removeBtn}
                      >
                        <Trash2 size={16} color="#EF4444" />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>

              <Pressable
                onPress={() => {
                  if (members.length < 2) {
                    showToast({
                      type: 'error',
                      message: t('split.minMembersError'),
                    });
                    return;
                  }
                  setStep(3);
                }}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>{t('split.nextChooseMode')}</Text>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 3: Cách chia */}
          {step === 3 ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>{t('split.modeTitle')}</Text>
              <Text style={styles.cardSub}>{t('split.modeSub')}</Text>

              <View style={styles.modeTabs}>
                {(
                  [
                    { key: 'equal', label: t('split.modeEqual') },
                    { key: 'itemized', label: t('split.modeItemized') },
                    { key: 'custom', label: t('split.modeCustom') },
                  ] as const
                ).map((m) => (
                  <Pressable
                    key={m.key}
                    onPress={() => setSplitMode(m.key)}
                    style={[
                      styles.modeTab,
                      splitMode === m.key && styles.modeTabActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        splitMode === m.key && styles.modeTabTextActive,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {splitMode === 'equal' ? (
                <View style={styles.formulaBox}>
                  <Text style={styles.formulaLabel}>{t('split.equalFormulaLabel')}</Text>
                  <Text style={styles.formulaMath}>
                    {formatVnd(totalAmount)} ÷ {t('split.peopleCount', { count: members.length })}
                  </Text>
                  <Text style={styles.formulaResult}>
                    {formatVnd(Math.floor(totalAmount / Math.max(1, members.length)))}{' '}
                    {t('split.perPerson')}
                  </Text>
                </View>
              ) : null}

              {splitMode === 'itemized' ? (
                <View style={styles.itemizedBox}>
                  <TextInput
                    style={styles.input}
                    placeholder={t('split.dishNamePlaceholder')}
                    placeholderTextColor="#9CA3AF"
                    value={dishName}
                    onChangeText={setDishName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={t('split.dishPricePlaceholder')}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    value={dishPriceDigits ? formatNumberDots(dishPriceDigits) : ''}
                    onChangeText={(val) => setDishPriceDigits(val.replace(/[^0-9]/g, ''))}
                  />
                  <Text style={styles.subFieldLabel}>{t('split.whoShared')}</Text>
                  <View style={styles.quickChipsRow}>
                    {members.map((m) => {
                      const selected = dishMemberIds.includes(m.id);
                      return (
                        <Pressable
                          key={m.id}
                          onPress={() =>
                            setDishMemberIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((id) => id !== m.id)
                                : [...prev, m.id],
                            )
                          }
                          style={[
                            styles.quickChip,
                            selected && styles.quickChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.quickChipText,
                              selected && styles.quickChipTextActive,
                            ]}
                          >
                            {m.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Pressable onPress={handleAddDish} style={styles.addDishBtn}>
                    <Plus size={15} color="#FF6B35" />
                    <Text style={styles.addDishText}>{t('split.addDishBtn')}</Text>
                  </Pressable>

                  {dishes.map((d) => (
                    <View key={d.id} style={styles.dishRow}>
                      <View style={styles.flexOne}>
                        <Text style={styles.dishName}>{d.name}</Text>
                        <Text style={styles.dishMembersMeta}>
                          {t('split.dishMembersCount', { count: d.memberIds.length })}
                        </Text>
                      </View>
                      <Text style={styles.dishPrice}>{formatVnd(d.price)}</Text>
                      <Pressable
                        onPress={() => handleRemoveDish(d.id)}
                        hitSlop={8}
                        style={styles.dishRemoveBtn}
                      >
                        <Trash2 size={14} color="#EF4444" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Preview per member */}
              <View style={styles.memberPreviewList}>
                {computedMembers.map((m) => (
                  <View key={m.id} style={styles.memberPreviewRow}>
                    <View style={styles.memberPreviewLeft}>
                      <View
                        style={[
                          styles.miniAvatar,
                          m.isHost ? styles.hostAvatar : styles.guestAvatar,
                        ]}
                      >
                        <Text style={styles.miniAvatarText}>
                          {m.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.memberName} numberOfLines={1}>
                        {m.name} {m.isHost ? `(${t('split.hostRole')})` : ''}
                      </Text>
                    </View>
                    {splitMode === 'custom' ? (
                      <TextInput
                        style={styles.customAmountInput}
                        keyboardType="numeric"
                        placeholder="0"
                        value={
                          customAmounts[m.id]
                            ? formatNumberDots(customAmounts[m.id])
                            : ''
                        }
                        onChangeText={(val) =>
                          setCustomAmounts((prev) => ({
                            ...prev,
                            [m.id]: val.replace(/[^0-9]/g, ''),
                          }))
                        }
                      />
                    ) : (
                      <Text style={styles.memberShareAmount}>{formatVnd(m.amount)}</Text>
                    )}
                  </View>
                ))}
              </View>

              {splitMode === 'custom' ? (
                <View
                  style={[
                    styles.customStatusPill,
                    allocatedSum === totalAmount
                      ? styles.customStatusMatch
                      : styles.customStatusDiff,
                  ]}
                >
                  <Text
                    style={[
                      styles.customDiffText,
                      allocatedSum === totalAmount
                        ? styles.customDiffMatchText
                        : styles.customDiffWarnText,
                    ]}
                  >
                    {allocatedSum === totalAmount
                      ? t('split.customMatched', { total: formatVnd(totalAmount) })
                      : allocatedSum < totalAmount
                        ? t('split.customRemaining', {
                            amount: formatVnd(totalAmount - allocatedSum),
                          })
                        : t('split.customExceeded', {
                            amount: formatVnd(allocatedSum - totalAmount),
                          })}
                  </Text>
                </View>
              ) : null}

              <Pressable onPress={() => setStep(4)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{t('split.nextFinalize')}</Text>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 4: Chốt bill & VietQR */}
          {step === 4 ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>{t('split.finalizeTitle')}</Text>

              <View style={styles.collectSummary}>
                <View style={styles.collectCol}>
                  <Text style={styles.collectLabel}>{t('split.needToCollect')}</Text>
                  <Text style={styles.collectAmount}>{formatVnd(collectibleTotal)}</Text>
                </View>
                <View style={styles.collectCol}>
                  <Text style={styles.collectLabel}>{t('split.originalTotal')}</Text>
                  <Text style={styles.collectOrig}>{formatVnd(totalAmount)}</Text>
                </View>
              </View>

              <View style={styles.vietQrBox}>
                <View style={styles.vietQrHeader}>
                  <QrCode size={18} color="#FF6B35" />
                  <Text style={styles.vietQrTitle}>{t('split.vietQrPreview')}</Text>
                </View>

                {bankWallets.length > 0 ? (
                  <View style={styles.savedWalletsWrap}>
                    <Text style={styles.subFieldLabel}>{t('split.chooseSavedWallet')}</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.savedWalletsRow}
                    >
                      {bankWallets.map((w) => {
                        const chosenName = w.bankName || w.name;
                        const active =
                          bankName === chosenName &&
                          (accountNumber === (w.accountNumber ?? '') || !w.accountNumber);
                        return (
                          <Pressable
                            key={w.id}
                            onPress={() => {
                              setBankName(chosenName);
                              if (w.accountNumber) {
                                setAccountNumber(w.accountNumber);
                              }
                            }}
                            style={[
                              styles.quickChip,
                              active && styles.quickChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.quickChipText,
                                active && styles.quickChipTextActive,
                              ]}
                            >
                              {w.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : null}

                <Text style={styles.subFieldLabel}>{t('split.bankLabel')}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={t('split.bankPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={bankName}
                  onChangeText={setBankName}
                />

                <Text style={styles.subFieldLabel}>{t('split.accountNumberLabel')}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={t('split.accountNumberPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                />

                <Text style={styles.subFieldLabel}>{t('split.accountHolderLabel')}</Text>
                <TextInput
                  style={styles.input}
                  value={accountHolder}
                  onChangeText={setAccountHolder}
                />
              </View>

              <Pressable onPress={handleFinishAndSave} style={styles.primaryBtn}>
                <Check size={18} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.primaryBtnText}>{t('split.saveAndShare')}</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <DateTimePickerModal
        visible={showDateModal}
        dateKey={dateKey}
        time={time}
        accentColor="#FF6B35"
        onClose={() => setShowDateModal(false)}
        onConfirm={(d, t) => {
          setDateKey(d);
          setTime(t);
          setShowDateModal(false);
        }}
      />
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  headerCreateText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#F1E6D8',
  },
  summaryLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryPendingText: {
    color: '#FF6B35',
  },
  summarySettledText: {
    color: '#10B981',
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  screenSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 18,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  emptyCtaText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  billList: {
    gap: 12,
  },
  billCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  billTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  billIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billTitleCol: {
    flex: 1,
  },
  billTitle: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  billMeta: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  billBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5ECE2',
  },
  billTotal: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  billProgressBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  billProgressBadgeSettled: {
    backgroundColor: '#ECFDF5',
  },
  billProgressBadgePending: {
    backgroundColor: '#FFF0EA',
  },
  billProgressText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  billProgressTextSettled: {
    color: '#10B981',
  },
  billProgressTextPending: {
    color: '#FF6B35',
  },
  billProgressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#F3EAE0',
    marginTop: 10,
    overflow: 'hidden',
  },
  billProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
  wizardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wizardHeaderText: {
    alignItems: 'center',
  },
  wizardTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  wizardStepSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#FF6B35',
  },
  cancelHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cancelHeaderText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  progressStepsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  progressStepCol: {
    flex: 1,
    alignItems: 'center',
  },
  progressBarWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  progressStepCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCircleActive: {
    backgroundColor: '#FF6B35',
  },
  progressCircleDone: {
    backgroundColor: '#10B981',
  },
  progressCircleIdle: {
    backgroundColor: '#EDE3D6',
  },
  progressStepNum: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  progressStepNumActive: {
    color: '#FFFFFF',
  },
  progressStepNumIdle: {
    color: '#6B7280',
  },
  progressBarLine: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  progressBarActive: {
    backgroundColor: '#FF6B35',
  },
  progressBarIdle: {
    backgroundColor: '#EDE3D6',
  },
  progressLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  progressLabelActive: {
    color: '#FF6B35',
  },
  progressLabelIdle: {
    color: '#9CA3AF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    gap: 10,
  },
  cardHeading: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  cardSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: -6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
    marginTop: 4,
  },
  subFieldLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  requiredBadge: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#EF4444',
  },
  bigAmountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDF8F2',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  bigAmountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 24,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  bigAmountCurrency: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#9CA3AF',
    marginLeft: 8,
  },
  input: {
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  inputIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  inputFlex: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectorText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  quickChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#374151',
  },
  quickChipTextActive: {
    color: '#FF6B35',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  billSummaryBanner: {
    borderRadius: 16,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 12,
  },
  billBannerTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  billBannerMeta: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#FF6B35',
    marginTop: 2,
  },
  addMemberRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addMemberInput: {
    flex: 1,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  addMemberBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberList: {
    gap: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDF8F2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    padding: 10,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hostBadge: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  hostBadgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatar: {
    backgroundColor: '#FF6B35',
  },
  guestAvatar: {
    backgroundColor: '#0284C7',
  },
  memberAvatarText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  memberRole: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  removeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#EDE3D6',
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
  },
  modeTabText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  modeTabTextActive: {
    color: '#FF6B35',
  },
  formulaBox: {
    borderRadius: 16,
    backgroundColor: '#FFF5F0',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 14,
    alignItems: 'center',
  },
  formulaLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  formulaMath: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#374151',
    marginTop: 4,
  },
  formulaResult: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 4,
  },
  itemizedBox: {
    gap: 8,
  },
  addDishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingVertical: 10,
  },
  addDishText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3ECE4',
  },
  dishName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  dishMembersMeta: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  dishPrice: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  dishRemoveBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberPreviewList: {
    gap: 8,
    marginTop: 4,
  },
  memberPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDF8F2',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  memberPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberShareAmount: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  customAmountInput: {
    minWidth: 110,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    textAlign: 'right',
    color: '#1F2937',
    fontVariant: ['tabular-nums'],
  },
  customStatusPill: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  customStatusMatch: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  customStatusDiff: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  customDiffText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    textAlign: 'right',
  },
  customDiffMatchText: {
    color: '#059669',
  },
  customDiffWarnText: {
    color: '#D97706',
  },
  savedWalletsWrap: {
    gap: 6,
    marginBottom: 4,
  },
  savedWalletsRow: {
    gap: 8,
  },
  collectSummary: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F2',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1E6D8',
  },
  collectCol: {
    flex: 1,
  },
  collectLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  collectAmount: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#10B981',
    marginTop: 2,
  },
  collectOrig: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
  },
  vietQrBox: {
    borderRadius: 18,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#F1E6D8',
    padding: 14,
    gap: 8,
  },
  vietQrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  vietQrTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
});