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
import { MiuMiuTip } from '@/components/ui/MiuMiuTip';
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
            <View>
              <Text style={styles.screenTitle}>{t('split.title')}</Text>
              <Text style={styles.screenSub}>{t('split.subtitle')}</Text>
            </View>
          </View>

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
                const pct =
                  debtors.length > 0
                    ? Math.round((paidCount / debtors.length) * 100)
                    : 100;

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
                        <Text style={styles.billMeta}>
                          {getFriendlyDateLabel(bill.date, bill.time, i18n.language)} •{' '}
                          {t('split.peopleCount', { count: bill.members.length })}
                        </Text>
                      </View>
                      <ChevronRight size={18} color="#9CA3AF" />
                    </View>

                    <View style={styles.billBottom}>
                      <Text style={styles.billTotal}>{formatVnd(bill.totalAmount)}</Text>
                      <View style={styles.billProgressBadge}>
                        <Text style={styles.billProgressText}>
                          {t('split.collectedPct', { pct })}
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

              <Pressable
                onPress={startNewWizard}
                style={styles.emptyCta}
                accessibilityRole="button"
              >
                <Text style={styles.emptyCtaText}>{t('split.emptyCta')}</Text>
              </Pressable>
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
            const active = step >= stepNum;
            return (
              <View key={label} style={styles.progressStepCol}>
                <View
                  style={[
                    styles.progressBarLine,
                    active ? styles.progressBarActive : styles.progressBarIdle,
                  ]}
                />
                <Text
                  style={[
                    styles.progressLabel,
                    active ? styles.progressLabelActive : styles.progressLabelIdle,
                  ]}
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
              <TextInput
                style={styles.bigAmountInput}
                placeholder="0"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                value={totalDigits ? formatNumberDots(totalDigits) : ''}
                onChangeText={(val) => setTotalDigits(val.replace(/[^0-9]/g, ''))}
              />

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

              <MiuMiuTip content={t('auth.register.miumiuTip')} />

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
                  {getFriendlyDateLabel(dateKey, time)} • {formatVnd(totalAmount)} •{' '}
                  {members.length} thành viên
                </Text>
              </View>

              <Text style={styles.cardHeading}>
                Danh sách thành viên ({members.length})
              </Text>

              <View style={styles.addMemberRow}>
                <TextInput
                  style={styles.addMemberInput}
                  placeholder="Nhập tên bạn bè (VD: Minh, Lan...)"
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
                      <View>
                        <Text style={styles.memberName}>{m.name}</Text>
                        <Text style={styles.memberRole}>
                          {m.isHost ? 'Host • Chủ xị' : 'Thành viên'}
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

              <MiuMiuTip content="Thêm đầy đủ các thành viên tham gia buổi gặp mặt, sau đó chọn cách chia đều hoặc chia theo từng món ở bước tiếp theo!" />

              <Pressable
                onPress={() => {
                  if (members.length < 2) {
                    showToast({
                      type: 'error',
                      message: 'Hãy thêm ít nhất 1 người bạn để chia bill',
                    });
                    return;
                  }
                  setStep(3);
                }}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Chọn cách chia tiền →</Text>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 3: Cách chia */}
          {step === 3 ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Phương thức chia tiền</Text>
              <Text style={styles.cardSub}>
                Chọn cách tính thuận tiện nhất cho hội bạn
              </Text>

              <View style={styles.modeTabs}>
                {(
                  [
                    { key: 'equal', label: 'Chia đều' },
                    { key: 'itemized', label: 'Theo món' },
                    { key: 'custom', label: 'Tùy chỉnh' },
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
                  <Text style={styles.formulaLabel}>CÔNG THỨC CHIA ĐỀU</Text>
                  <Text style={styles.formulaMath}>
                    {formatVnd(totalAmount)} ÷ {members.length} bạn
                  </Text>
                  <Text style={styles.formulaResult}>
                    {formatVnd(Math.floor(totalAmount / Math.max(1, members.length)))} / người
                  </Text>
                </View>
              ) : null}

              {splitMode === 'itemized' ? (
                <View style={styles.itemizedBox}>
                  <TextInput
                    style={styles.input}
                    placeholder="Tên món (VD: Nồi lẩu Thái)"
                    placeholderTextColor="#9CA3AF"
                    value={dishName}
                    onChangeText={setDishName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Giá món (VNĐ)"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    value={dishPriceDigits ? formatNumberDots(dishPriceDigits) : ''}
                    onChangeText={(val) => setDishPriceDigits(val.replace(/[^0-9]/g, ''))}
                  />
                  <Text style={styles.subFieldLabel}>Ai dùng món này?</Text>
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
                    <Text style={styles.addDishText}>Thêm món vào bill</Text>
                  </Pressable>

                  {dishes.map((d) => (
                    <View key={d.id} style={styles.dishRow}>
                      <Text style={styles.dishName}>{d.name}</Text>
                      <Text style={styles.dishPrice}>{formatVnd(d.price)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Preview per member */}
              <View style={styles.memberPreviewList}>
                {computedMembers.map((m) => (
                  <View key={m.id} style={styles.memberPreviewRow}>
                    <Text style={styles.memberName}>
                      {m.name} {m.isHost ? '(Chủ xị)' : ''}
                    </Text>
                    {splitMode === 'custom' ? (
                      <TextInput
                        style={styles.customAmountInput}
                        keyboardType="numeric"
                        placeholder="0"
                        value={customAmounts[m.id] ?? ''}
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
                <Text style={styles.customDiffText}>
                  Đã phân bổ: {formatVnd(allocatedSum)} / {formatVnd(totalAmount)}
                </Text>
              ) : null}

              <Pressable onPress={() => setStep(4)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Tiếp tục chốt bill →</Text>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 4: Chốt bill & VietQR */}
          {step === 4 ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Chốt bill & Tạo VietQR</Text>

              <View style={styles.collectSummary}>
                <View style={styles.collectCol}>
                  <Text style={styles.collectLabel}>Số tiền cần thu về</Text>
                  <Text style={styles.collectAmount}>{formatVnd(collectibleTotal)}</Text>
                </View>
                <View style={styles.collectCol}>
                  <Text style={styles.collectLabel}>Tổng bill gốc</Text>
                  <Text style={styles.collectOrig}>{formatVnd(totalAmount)}</Text>
                </View>
              </View>

              <View style={styles.vietQrBox}>
                <View style={styles.vietQrHeader}>
                  <QrCode size={18} color="#FF6B35" />
                  <Text style={styles.vietQrTitle}>{t('split.vietQrPreview')}</Text>
                </View>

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
    marginBottom: 16,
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
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  billProgressText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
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
  progressBarLine: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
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
  bigAmountInput: {
    backgroundColor: '#FDF8F2',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 22,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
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
    padding: 8,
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
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3ECE4',
  },
  dishName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  dishPrice: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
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
  memberShareAmount: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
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
  },
  customDiffText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0284C7',
    textAlign: 'right',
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