import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Image } from 'expo-image';
import {
  ArrowLeft,
  Banknote,
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Link2,
  PlusCircle,
  QrCode,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore, type SplitMember } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { splitService } from '@/services/split.service';
import {
  formatDisplayTime,
  formatShortTime,
  formatVnd,
  getFriendlyDateLabel,
  toDateKey,
} from '@/lib/format';
import { buildVietQrPayload, resolveBillTransferNote } from '@/lib/vietqr';
import {
  findBankingAppByBin,
  findBankingAppByKey,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { buildPublicBillUrl, isUuid } from '@/lib/split-url';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { SocialShareSheet } from '@/components/ui/SocialShareSheet';
import { StylizedBillQr, type StylizedBillQrHandle } from '@/components/split/StylizedBillQr';
import { AddWalletModal } from '@/components/wallet/AddWalletModal';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

const MEMBER_AVATAR_COLORS = [
  '#FF6B35',
  '#0284C7',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#14B8A6',
  '#6366F1',
  '#EF4444',
  '#06B6D4',
] as const;

const BIN_TO_BANK_NAME: Record<string, string> = {
  '970436': 'Vietcombank',
  '970407': 'Techcombank',
  '970422': 'MB Bank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970416': 'ACB',
  '970432': 'VPBank',
  '970423': 'TPBank',
  '970403': 'Sacombank',
  '970441': 'VIB',
  '970437': 'HDBank',
  '970443': 'SHB',
  '970448': 'OCB',
  '970426': 'MSB',
  '970405': 'Agribank',
  '971025': 'MoMo',
  '971101': 'ZaloPay',
  '971005': 'Viettel Money',
  '971011': 'VNPT Money',
};

function resolveFriendlyBankName(bankBin?: string, bankName?: string): string {
  const cleanBin = bankBin?.trim() || (bankName && /^\d{6}$/.test(bankName.trim()) ? bankName.trim() : '');
  if (cleanBin) {
    const matched = findBankingAppByBin(cleanBin)?.name || BIN_TO_BANK_NAME[cleanBin];
    if (matched) return matched;
  }
  return bankName?.trim() || cleanBin || '';
}

function getMemberAvatarColor(isHost: boolean, index: number): string {
  if (isHost) return MEMBER_AVATAR_COLORS[0];
  return MEMBER_AVATAR_COLORS[(index % (MEMBER_AVATAR_COLORS.length - 1)) + 1];
}

export default function SplitDetailScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { id, showQr } = useLocalSearchParams<{ id?: string | string[]; showQr?: string | string[] }>();
  const billId = Array.isArray(id) ? id[0]?.trim() : id?.trim();
  const showQrParam = Array.isArray(showQr) ? showQr[0] : showQr;

  const user = useAuthStore((s) => s.user);
  const splitBills = useFinanceStore((s) => s.splitBills);
  const toggleSplitMemberPaid = useFinanceStore((s) => s.toggleSplitMemberPaid);
  const deleteSplitBill = useFinanceStore((s) => s.deleteSplitBill);
  const wallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);

  const bill = splitBills.find((b) => b.id === billId);
  const setSplitMemberPendingConfirmation = useFinanceStore(
    (s) => s.setSplitMemberPendingConfirmation,
  );
  const [isLoadingRemote, setIsLoadingRemote] = useState(() =>
    Boolean(billId && !bill && isUuid(billId) && useAuthStore.getState().isAuthenticated),
  );
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [filter, setFilter] = useState<'all' | 'pending' | 'unpaid' | 'paid'>('all');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showQrSheet, setShowQrSheet] = useState(false);
  const [selectedQrMember, setSelectedQrMember] = useState<SplitMember | null>(null);
  const [isDownloadingMemberQr, setIsDownloadingMemberQr] = useState(false);
  const [showSocialShareSheet, setShowSocialShareSheet] = useState(false);
  const [isDownloadingQr, setIsDownloadingQr] = useState(false);
  const [memberPendingUndo, setMemberPendingUndo] = useState<SplitMember | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{
    member: SplitMember;
    method: 'cash' | 'transfer';
    txType: 'expense' | 'income';
  } | null>(null);
  const [selectedPaymentWallet, setSelectedPaymentWallet] = useState<string>('');
  const [showAddWalletModal, setShowAddWalletModal] = useState(false);
  const autoOpenedQrRef = useRef(false);
  const billQrRef = useRef<StylizedBillQrHandle | null>(null);
  const memberQrRef = useRef<StylizedBillQrHandle | null>(null);
  const knownPendingIdsRef = useRef<Set<string>>(new Set());

  const ownerMemberId = useMemo(() => {
    if (!bill || bill.isOwnerHost !== false) return null;
    const explicit = bill.members.find((m) => m.id === 'owner-1');
    if (explicit) return explicit.id;
    const rawName = user?.fullName?.trim().toLowerCase();
    if (!rawName) return null;
    const shortName = rawName.split(/\s+/).pop() || rawName;
    const byName = bill.members.find(
      (m) =>
        !m.isHost &&
        (m.name.trim().toLowerCase() === shortName ||
          m.name.trim().toLowerCase() === rawName),
    );
    return byName?.id ?? null;
  }, [bill, user?.fullName]);

  useEffect(() => {
    if (showQrParam === '1' && bill && !autoOpenedQrRef.current) {
      autoOpenedQrRef.current = true;
      setShowQrSheet(true);
    }
  }, [showQrParam, bill]);

  const syncFromRemote = React.useCallback(
    async (isBackgroundPoll = false) => {
      if (!billId || !isUuid(billId) || !useAuthStore.getState().isAuthenticated) {
        return;
      }
      try {
        const res = await splitService.getById(billId);
        if (!res.data) return;
        setRemoteError(null);
        const remote = res.data;
        const rawEvent = remote.eventDate || remote.createdAt || new Date().toISOString();
        const mappedMembers: SplitMember[] = (remote.participants ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          isHost: Boolean(p.isHost),
          amount: Math.round(p.amountOwed ?? 0),
          paid:
            Boolean(p.isHost) ||
            p.paymentStatus === 'PAID_TRANSFER' ||
            p.paymentStatus === 'PAID_CASH' ||
            p.paymentStatus === 'PAID_BY_HOST',
          paidAt: p.paidAt ?? null,
          paidMethod:
            p.paymentStatus === 'PAID_CASH'
              ? 'cash'
              : p.isHost ||
                  p.paymentStatus === 'PAID_TRANSFER' ||
                  p.paymentStatus === 'PAID_BY_HOST'
                ? 'transfer'
                : null,
          linkedTxId: p.transactionId ?? null,
          avatarUrl: p.avatarUrl ?? null,
          vietqrPayload: p.vietqrPayload ?? null,
          pendingConfirmation: p.paymentStatus === 'PENDING_CONFIRMATION',
          isAutoBalanced: p.isAutoBalanced,
          customNote: p.customNote ?? null,
        }));

        if (isBackgroundPoll) {
          for (const m of mappedMembers) {
            if (!m.isHost && !m.paid && m.pendingConfirmation) {
              if (!knownPendingIdsRef.current.has(m.id)) {
                knownPendingIdsRef.current.add(m.id);
                showToast({
                  type: 'info',
                  message: i18n.language.startsWith('vi')
                    ? `${m.name} vừa báo đã chuyển khoản!`
                    : `${m.name} just reported a bank transfer!`,
                });
              }
            } else {
              knownPendingIdsRef.current.delete(m.id);
            }
          }
        } else {
          knownPendingIdsRef.current = new Set(
            mappedMembers
              .filter((m) => !m.isHost && !m.paid && m.pendingConfirmation)
              .map((m) => m.id),
          );
        }

        const hostMember = mappedMembers.find((m) => m.isHost);
        const hydrated = {
          id: remote.id,
          title: remote.title,
          totalAmount: Math.round(remote.totalAmount ?? 0),
          date: rawEvent.slice(0, 10),
          time: rawEvent.length >= 16 ? rawEvent.slice(11, 16) : '00:00',
          location: remote.locationName || '',
          locationAddress: remote.locationAddress ?? null,
          latitude: remote.latitude ?? null,
          longitude: remote.longitude ?? null,
          tag: remote.tag ?? null,
          hostId: hostMember?.id ?? mappedMembers[0]?.id ?? 'host-1',
          mode:
            remote.splitMethod === 'EQUAL'
              ? ('equal' as const)
              : remote.splitMethod === 'BY_ITEM'
                ? ('itemized' as const)
                : ('custom' as const),
          members: mappedMembers,
          dishes: (remote.items ?? []).map((it) => ({
            id: it.id,
            name: it.name,
            price: Math.round(it.totalPrice ?? 0),
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            memberIds: (it.shares ?? [])
              .map((s) => s.participantId)
              .filter((pid): pid is string => Boolean(pid)),
          })),
          bankName: resolveFriendlyBankName(remote.vietqrBankBin, remote.vietqrBankName),
          bankBin: remote.vietqrBankBin,
          accountNumber: remote.vietqrAccountNo,
          accountHolder: remote.vietqrAccountName,
          transferNote: remote.vietqrTransferMessage,
          receivingWalletId: remote.receivingWallet?.id,
          walletName: remote.receivingWallet?.name,
          shareToken: remote.shareToken,
          status: remote.status,
          createdAt: remote.createdAt || rawEvent,
          updatedAt: remote.updatedAt,
        };
        await useFinanceStore.getState().upsertSplitBill(hydrated);
      } catch (err: unknown) {
        if (isBackgroundPoll) return;
        const hasLocal = useFinanceStore
          .getState()
          .splitBills.some((b) => b.id === billId);
        if (!hasLocal) {
          const status = (err as { response?: { status?: number } })?.response?.status;
          setRemoteError(
            status === 404
              ? t('split.detailNotFound')
              : 'Không thể tải hoá đơn từ máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
          );
        }
      } finally {
        if (!isBackgroundPoll) {
          setIsLoadingRemote(false);
        }
      }
    },
    [billId, i18n.language, showToast, t],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void syncFromRemote(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [syncFromRemote, reloadTrigger]);

  const hasUnpaidDebtors = Boolean(bill?.members.some((m) => !m.isHost && !m.paid));
  useEffect(() => {
    if (!billId || !isUuid(billId) || !hasUnpaidDebtors) return;
    const timer = setInterval(() => {
      void syncFromRemote(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [billId, hasUnpaidDebtors, syncFromRemote]);

  const stats = useMemo(() => {
    if (!bill) {
      return {
        debtorsCount: 0,
        paidCount: 0,
        collected: 0,
        totalDebtors: 0,
        pct: 100,
      };
    }
    const debtors = bill.members.filter((m) => !m.isHost);
    const paidDebtors = debtors.filter((m) => m.paid);
    const totalDebtors = debtors.reduce((sum, m) => sum + m.amount, 0);
    const collected = paidDebtors.reduce((sum, m) => sum + m.amount, 0);
    const pct =
      debtors.length > 0
        ? Math.round((paidDebtors.length / debtors.length) * 100)
        : 100;
    return {
      debtorsCount: debtors.length,
      paidCount: paidDebtors.length,
      collected,
      totalDebtors,
      pct,
    };
  }, [bill]);

  const pendingConfirmMembers = useMemo(
    () =>
      bill
        ? bill.members.filter((m) => !m.isHost && !m.paid && Boolean(m.pendingConfirmation))
        : [],
    [bill],
  );

  const effectiveFilter =
    filter === 'pending' && pendingConfirmMembers.length === 0 ? 'all' : filter;

  const displayedMembers = useMemo(() => {
    if (!bill) return [];
    let list = bill.members;
    if (effectiveFilter === 'pending') {
      list = bill.members.filter((m) => !m.isHost && !m.paid && Boolean(m.pendingConfirmation));
    } else if (effectiveFilter === 'unpaid') {
      list = bill.members.filter((m) => !m.isHost && !m.paid);
    } else if (effectiveFilter === 'paid') {
      list = bill.members.filter((m) => m.isHost || m.paid);
    }

    const priority = (m: SplitMember) => {
      if (!m.isHost && !m.paid && m.pendingConfirmation) return 0;
      if (!m.isHost && !m.paid) return 1;
      if (!m.isHost && m.paid) return 2;
      return 3;
    };
    return [...list].sort((a, b) => priority(a) - priority(b));
  }, [bill, effectiveFilter]);

  if (!bill) {
    if (isLoadingRemote) {
      return (
        <View style={[styles.screen, styles.emptyWrap, { paddingTop: insets.top }]}>
          <ActivityIndicator size="large" color="#FF6B35" />
        </View>
      );
    }
    if (remoteError) {
      return (
        <View style={[styles.screen, styles.emptyWrap, { paddingTop: insets.top }]}>
          <Text style={[styles.emptyTitle, { textAlign: 'center' }]}>{remoteError}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              onPress={() => {
                setRemoteError(null);
                setIsLoadingRemote(true);
                setReloadTrigger((n) => n + 1);
              }}
              style={styles.backFallback}
            >
              <Text style={styles.backFallbackText}>{t('offline.retry')}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.back()}
              style={[styles.backFallback, { backgroundColor: '#E5E7EB' }]}
            >
              <Text style={[styles.backFallbackText, { color: '#1F2937' }]}>
                {t('addTx.back')}
              </Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.screen, styles.emptyWrap, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTitle}>{t('split.detailNotFound')}</Text>
        <Pressable onPress={() => router.back()} style={styles.backFallback}>
          <Text style={styles.backFallbackText}>{t('addTx.back')}</Text>
        </Pressable>
      </View>
    );
  }

  const shortBillId = (bill.shareToken || bill.id)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 10);
  const billPreviewUrl = buildPublicBillUrl(bill.shareToken, bill.id);

  const handleCopyPreviewLink = async () => {
    if (!billPreviewUrl) {
      showToast({
        type: 'error',
        message: 'Hoá đơn chưa có link chia sẻ từ máy chủ.',
      });
      return;
    }
    await Clipboard.setStringAsync(billPreviewUrl);
    showToast({ type: 'success', message: t('split.copiedLinkToast') });
  };

  const handleShareBillLink = () => {
    if (!billPreviewUrl) {
      showToast({
        type: 'error',
        message: 'Hoá đơn chưa có link chia sẻ từ máy chủ.',
      });
      return;
    }
    setShowSocialShareSheet(true);
  };

  const isVietnamese = i18n.language.startsWith('vi');
  const downloadQrLabel = t('split.downloadQrBtn', {
    defaultValue: isVietnamese ? 'Tải mã QR về máy' : 'Download QR Code',
  });
  const downloadQrSuccessText = t('split.downloadQrSuccess', {
    defaultValue: isVietnamese
      ? 'Đã lưu ảnh mã QR vào bộ sưu tập!'
      : 'QR code saved to your photo gallery!',
  });
  const downloadQrErrorText = t('split.downloadQrError', {
    defaultValue: isVietnamese
      ? 'Không thể tải ảnh mã QR lúc này. Vui lòng thử lại!'
      : 'Could not download the QR image right now. Please try again!',
  });

  const handleDownloadQr = async () => {
    if (isDownloadingQr) return;
    setIsDownloadingQr(true);
    try {
      const base64 = await billQrRef.current?.exportPngBase64();
      if (!base64) {
        showToast({ type: 'error', message: downloadQrErrorText });
        return;
      }

      const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
      const fileName = `9paws-qr-${shortBillId}.png`;

      if (Platform.OS === 'web') {
        const anchor = document.createElement('a');
        anchor.href = `data:image/png;base64,${cleanBase64}`;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        showToast({ type: 'success', message: downloadQrSuccessText });
        return;
      }

      const perm = await requestPermissionsAsync(true);
      if (!perm.granted) {
        showToast({
          type: 'error',
          message: t('split.gallerySavePermError', {
            defaultValue: isVietnamese
              ? 'Vui lòng cấp quyền lưu ảnh vào bộ sưu tập!'
              : 'Please grant permission to save photos to your gallery!',
          }),
        });
        return;
      }

      const file = new File(Paths.cache, fileName);
      file.create({ intermediates: true, overwrite: true });
      await file.write(cleanBase64, { encoding: 'base64' });
      await Asset.create(file.uri);
      showToast({ type: 'success', message: downloadQrSuccessText });
    } catch {
      showToast({ type: 'error', message: downloadQrErrorText });
    } finally {
      setIsDownloadingQr(false);
    }
  };

  const pickDefaultWalletName = (
    method: 'cash' | 'transfer',
    txType: 'expense' | 'income',
  ): string => {
    if (wallets.length === 0) return '';
    if (method === 'cash') {
      const cashWallets = wallets.filter((w) => w.type === 'cash');
      const chosen = cashWallets.find((w) => w.isDefault) ?? cashWallets[0];
      return chosen?.name ?? '';
    }
    const transferWallets = wallets.filter((w) => w.type === 'bank' || w.type === 'wallet');
    if (txType === 'income' && bill.walletName) {
      const matched = transferWallets.find((w) => w.name === bill.walletName);
      if (matched) return matched.name;
    }
    const chosen = transferWallets.find((w) => w.isDefault) ?? transferWallets[0];
    return chosen?.name ?? '';
  };

  const resolveBillReceivingWalletName = (): string | null => {
    if (bill.receivingWalletId) {
      const byId = wallets.find((w) => w.id === bill.receivingWalletId);
      if (byId) return byId.name;
    }
    if (bill.walletName) {
      const byName = wallets.find((w) => w.name === bill.walletName);
      if (byName) return byName.name;
    }
    if (bill.accountNumber) {
      const byAcc = wallets.find(
        (w) => w.accountNumber && w.accountNumber.trim() === bill.accountNumber.trim(),
      );
      if (byAcc) return byAcc.name;
    }
    if (bill.walletName) return bill.walletName;
    const friendlyBank = resolveFriendlyBankName(bill.bankBin, bill.bankName);
    return friendlyBank || null;
  };

  const commitMarkPaid = async (
    member: SplitMember,
    method: 'cash' | 'transfer',
    txType: 'expense' | 'income',
    walletName: string,
  ) => {
    const now = new Date();
    const formattedAmount = formatVnd(member.amount, currentCurrency, i18n.language);

    await toggleSplitMemberPaid(bill.id, member.id, method, {
      recordTx: true,
      txType,
      walletName,
      categoryId:
        txType === 'expense' ? bill.categoryId || 'exp-food' : 'inc-debt-collect',
      note: txType === 'expense' ? bill.title : `${bill.title} — ${member.name}`,
      date: toDateKey(now),
      time: formatShortTime(now),
    });

    if (isUuid(bill.id) && isUuid(member.id)) {
      splitService
        .updateParticipantPaymentStatus(bill.id, member.id, {
          paymentStatus: method === 'transfer' ? 'PAID_TRANSFER' : 'PAID_CASH',
        })
        .catch(() => {});
    }

    showToast({
      type: 'success',
      message:
        txType === 'expense'
          ? t('split.recordedExpenseToast', {
              amount: formattedAmount,
              wallet: walletName,
              defaultValue: isVietnamese
                ? `Đã ghi nhận chi tiêu ${formattedAmount} từ ${walletName}!`
                : `Logged ${formattedAmount} expense from ${walletName}!`,
            })
          : t('split.recordedIncomeToast', {
              amount: formattedAmount,
              wallet: walletName,
              defaultValue: isVietnamese
                ? `Đã ghi nhận thu ${formattedAmount} vào ${walletName}!`
                : `Logged ${formattedAmount} repayment into ${walletName}!`,
            }),
    });
  };

  const handleRequestMarkPaid = async (
    member: SplitMember,
    method: 'cash' | 'transfer',
  ) => {
    if (bill.isOwnerHost === false) {
      if (member.id === ownerMemberId) {
        setPendingPayment({ member, method, txType: 'expense' });
        setSelectedPaymentWallet(pickDefaultWalletName(method, 'expense'));
        return;
      }
      await toggleSplitMemberPaid(bill.id, member.id, method);
      return;
    }

    if (!member.isHost) {
      if (method === 'transfer') {
        const autoWalletName = resolveBillReceivingWalletName();
        if (autoWalletName) {
          await commitMarkPaid(member, 'transfer', 'income', autoWalletName);
          return;
        }
      }
      setPendingPayment({ member, method, txType: 'income' });
      setSelectedPaymentWallet(pickDefaultWalletName(method, 'income'));
    }
  };

  const handleRejectPendingConfirmation = async (member: SplitMember) => {
    await setSplitMemberPendingConfirmation(bill.id, member.id, false);
    knownPendingIdsRef.current.delete(member.id);
    if (isUuid(bill.id) && isUuid(member.id)) {
      splitService
        .updateParticipantPaymentStatus(bill.id, member.id, { paymentStatus: 'UNPAID' })
        .catch(() => {});
    }
    showToast({
      type: 'info',
      message: isVietnamese
        ? `Đã chuyển ${member.name} về trạng thái chưa thanh toán.`
        : `Marked ${member.name} as unpaid.`,
    });
  };

  const handleConfirmPaymentWithWallet = async (walletOverride?: string) => {
    if (!pendingPayment) return;
    const chosenWallet =
      walletOverride ?? (selectedPaymentWallet || t('addTx.unassignedWallet'));
    await commitMarkPaid(
      pendingPayment.member,
      pendingPayment.method,
      pendingPayment.txType,
      chosenWallet,
    );
    setPendingPayment(null);
  };

  const handleDownloadMemberQr = async () => {
    if (!selectedQrMember || isDownloadingMemberQr) return;
    setIsDownloadingMemberQr(true);
    try {
      const base64 = await memberQrRef.current?.exportPngBase64();
      if (!base64) {
        showToast({ type: 'error', message: downloadQrErrorText });
        return;
      }

      const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
      const fileName = `9paws-vietqr-${shortBillId}-${selectedQrMember.id.slice(0, 6)}.png`;

      if (Platform.OS === 'web') {
        const anchor = document.createElement('a');
        anchor.href = `data:image/png;base64,${cleanBase64}`;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        showToast({ type: 'success', message: downloadQrSuccessText });
        return;
      }

      const perm = await requestPermissionsAsync(true);
      if (!perm.granted) {
        showToast({
          type: 'error',
          message: t('split.gallerySavePermError', {
            defaultValue: isVietnamese
              ? 'Vui lòng cấp quyền lưu ảnh vào bộ sưu tập!'
              : 'Please grant permission to save photos to your gallery!',
          }),
        });
        return;
      }

      const file = new File(Paths.cache, fileName);
      file.create({ intermediates: true, overwrite: true });
      await file.write(cleanBase64, { encoding: 'base64' });
      await Asset.create(file.uri);
      showToast({ type: 'success', message: downloadQrSuccessText });
    } catch {
      showToast({ type: 'error', message: downloadQrErrorText });
    } finally {
      setIsDownloadingMemberQr(false);
    }
  };

  const handleConfirmUndoPaid = async () => {
    if (!memberPendingUndo) return;
    const hadLinkedTx = Boolean(memberPendingUndo.linkedTxId);
    const targetMemberId = memberPendingUndo.id;
    await toggleSplitMemberPaid(bill.id, targetMemberId, null);
    if (isUuid(bill.id) && isUuid(targetMemberId)) {
      splitService
        .updateParticipantPaymentStatus(bill.id, targetMemberId, { paymentStatus: 'UNPAID' })
        .catch(() => {});
    }
    setMemberPendingUndo(null);
    if (hadLinkedTx) {
      showToast({
        type: 'info',
        message: t('split.undoTxRevertedToast', {
          defaultValue: isVietnamese
            ? 'Đã hoàn tác thanh toán và cập nhật lại số dư!'
            : 'Payment undone and wallet balance restored!',
        }),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (isUuid(bill.id)) {
      try {
        await splitService.delete(bill.id);
      } catch (err: any) {
        if (err?.response?.status !== 404) {
          const msg =
            err?.response?.data?.message ||
            err?.message ||
            (isVietnamese
              ? 'Không thể xoá hoá đơn trên máy chủ. Vui lòng thử lại!'
              : 'Could not delete bill on server. Please try again!');
          showToast({ type: 'error', message: msg });
          return;
        }
      }
    }
    await deleteSplitBill(bill.id);
    setShowDeleteModal(false);
    showToast({ type: 'success', message: t('split.deleteBillSuccess') });
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
            <ArrowLeft size={20} color="#1F2937" />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {bill.title}
          </Text>
          <Pressable
            onPress={() => setShowQrSheet(true)}
            hitSlop={8}
            style={styles.shareHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel={t('split.getQrBtn')}
          >
            <Share2 size={17} color="#374151" />
          </Pressable>
          <Pressable
            onPress={() => setShowDeleteModal(true)}
            hitSlop={8}
            style={styles.deleteHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel={t('split.deleteBillConfirm')}
          >
            <Trash2 size={17} color="#EF4444" />
          </Pressable>
        </View>
        <View style={styles.headerMetaRow}>
          <Text style={styles.headerSub} numberOfLines={1}>
            {getFriendlyDateLabel(bill.date, bill.time, i18n.language)} •{' '}
            {t('split.peopleCount', { count: bill.members.length })}
          </Text>
          <View style={styles.pctBadge}>
            <View style={styles.pctDot} />
            <Text style={styles.pctBadgeText}>
              {t('split.collectedPct', { pct: stats.pct })}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        {/* Recovery Card */}
        <View style={styles.recoveryCard}>
          <View style={styles.recoveryTop}>
            <View style={styles.recoveryCol}>
              <Text style={styles.recoveryLabel}>{t('split.needToCollect')}</Text>
              <View style={styles.recoveryInlineRow}>
                <Text style={styles.recoveryCollected}>
                  {formatVnd(stats.collected, currentCurrency, i18n.language)}
                </Text>
                <Text style={styles.recoveryTarget}>
                  / {formatVnd(stats.totalDebtors, currentCurrency, i18n.language)}
                </Text>
              </View>
            </View>
            <View style={styles.recoveryRightCol}>
              <Text style={styles.recoveryLabel}>{t('split.originalTotal')}</Text>
              <Text style={styles.recoveryOrig}>
                {formatVnd(bill.totalAmount, currentCurrency, i18n.language)}
              </Text>
            </View>
          </View>

          <View style={styles.progressHeaderRow}>
            <Text style={styles.progressText}>{t('split.collectedProgress')}</Text>
            <Text style={styles.progressMintText}>
              {stats.paidCount}/{stats.debtorsCount} ({stats.pct}%)
            </Text>
          </View>
          <View style={styles.progressTrack}>
            {stats.pct > 0 ? (
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(100, stats.pct)}%` },
                ]}
              />
            ) : null}
          </View>
        </View>

        {/* VietQR Action Card - Tap anywhere to open QR & Share link popup */}
        <Pressable
          onPress={() => setShowQrSheet(true)}
          style={styles.copyBanner}
          accessibilityRole="button"
        >
          <View style={styles.copyBannerLeft}>
            <View style={styles.qrMiniIconBox}>
              <QrCode size={18} color="#FF6B35" />
            </View>
            <View style={styles.copyBannerCol}>
              <Text style={styles.copyBannerTitle} numberOfLines={1}>
                {[resolveFriendlyBankName(bill.bankBin, bill.bankName), bill.accountNumber]
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
              <Text style={styles.copyBannerSub} numberOfLines={1}>
                {bill.accountHolder}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#FF6B35" />
        </Pressable>

        {/* Pending Confirmation Alert Banner */}
        {pendingConfirmMembers.length > 0 ? (
          <Pressable
            onPress={() => setFilter('pending')}
            style={styles.pendingAlertBanner}
            accessibilityRole="button"
          >
            <View style={styles.pendingAlertIconBox}>
              <BellRing size={18} color="#B45309" />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.pendingAlertTitle} numberOfLines={1}>
                {isVietnamese
                  ? `${pendingConfirmMembers.length} người đã báo chuyển khoản`
                  : `${pendingConfirmMembers.length} pending transfer confirmation`}
              </Text>
              <Text style={styles.pendingAlertSub} numberOfLines={2}>
                {isVietnamese
                  ? 'Kiểm tra tài khoản ngân hàng và xác nhận để hoàn tất'
                  : 'Check your bank account and confirm receipt'}
              </Text>
            </View>
            <ChevronRight size={16} color="#B45309" />
          </Pressable>
        ) : null}

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'all', label: t('split.filterAll', { count: bill.members.length }), dot: null },
              ...(pendingConfirmMembers.length > 0
                ? [
                    {
                      key: 'pending' as const,
                      label: isVietnamese
                        ? `Chờ xác nhận (${pendingConfirmMembers.length})`
                        : `Pending (${pendingConfirmMembers.length})`,
                      dot: '#F59E0B',
                    },
                  ]
                : []),
              {
                key: 'unpaid',
                label: t('split.filterUnpaid', {
                  count: stats.debtorsCount - stats.paidCount,
                }),
                dot: '#EF4444',
              },
              {
                key: 'paid',
                label: t('split.filterPaid', { count: stats.paidCount + 1 }),
                dot: '#10B981',
              },
            ] as const
          ).map((f) => {
            const active = effectiveFilter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                {f.dot ? (
                  <View
                    style={[
                      styles.filterDot,
                      { backgroundColor: active ? '#FFFFFF' : f.dot },
                    ]}
                  />
                ) : null}
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                  numberOfLines={1}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Member List */}
        <View style={styles.memberList}>
          {displayedMembers.map((m) => {
            const memberIdx = bill.members.findIndex((item) => item.id === m.id);
            const avatarColor = getMemberAvatarColor(m.isHost, Math.max(0, memberIdx));
            const isSettledDebtor = !m.isHost && m.paid;
            const isPendingConfirm = !m.isHost && !m.paid && Boolean(m.pendingConfirmation);
            const isSettledMember = m.isHost || m.paid;
            const memberMemo = !m.isHost
              ? resolveBillTransferNote({
                  template: bill.transferNote,
                  billTitle: bill.title,
                  dateKey: bill.date,
                  memberName: m.name,
                  language: i18n.language,
                })
              : '';
            const paidTimeLabel = m.paidAt
              ? formatDisplayTime(
                  `${String(new Date(m.paidAt).getHours()).padStart(2, '0')}:${String(
                    new Date(m.paidAt).getMinutes(),
                  ).padStart(2, '0')}`,
                  i18n.language,
                )
              : null;

            return (
              <Pressable
                key={m.id}
                onPress={!m.isHost ? () => setSelectedQrMember(m) : undefined}
                onLongPress={isSettledDebtor ? () => setMemberPendingUndo(m) : undefined}
                delayLongPress={450}
                style={[
                  styles.memberCard,
                  isSettledDebtor && styles.memberCardPaidGreen,
                  isPendingConfirm && styles.memberCardPendingAmber,
                ]}
              >
                <View style={styles.memberTop}>
                  <View style={styles.memberLeft}>
                    {m.isHost ? (
                      <View style={styles.hostAvatarWrap}>
                        <Image
                          source={MIU_MIU_AVATAR}
                          style={{ width: 32, height: 32 }}
                          contentFit="contain"
                          cachePolicy="memory-disk"
                        />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor: isSettledDebtor
                              ? '#10B981'
                              : isPendingConfirm
                                ? '#F59E0B'
                                : avatarColor,
                          },
                        ]}
                      >
                        <Text style={styles.avatarText}>
                          {m.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.flexOne}>
                      <View style={styles.memberNameRow}>
                        <Text
                          style={[
                            styles.memberName,
                            isSettledDebtor && styles.memberNamePaidGreen,
                          ]}
                          numberOfLines={1}
                        >
                          {m.name}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.memberStatus,
                          !isSettledMember && !isPendingConfirm && styles.memberStatusUnpaid,
                          isPendingConfirm && styles.memberStatusPendingAmber,
                          isSettledDebtor && styles.memberStatusPaidGreen,
                        ]}
                        numberOfLines={2}
                      >
                        {m.isHost
                          ? t('split.paidHost')
                          : m.paid
                            ? `${paidTimeLabel || t('split.paidTransfer')}${
                                m.paidWalletName ? ` • ${m.paidWalletName}` : ''
                              }`
                            : isPendingConfirm
                              ? (isVietnamese
                                  ? 'Đã báo chuyển khoản • Chạm để xem QR hoặc đối chiếu'
                                  : 'Reported transfer • Tap to view QR or verify')
                              : (isVietnamese
                                  ? 'Chưa thanh toán • Chạm để mở mã QR'
                                  : 'Unpaid • Tap to open payment QR')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.memberRightCol}>
                    <Text
                      style={[
                        styles.memberAmount,
                        isSettledMember
                          ? styles.paidColor
                          : isPendingConfirm
                            ? styles.pendingColor
                            : styles.unpaidColor,
                        isSettledDebtor && styles.memberAmountPaidGreen,
                      ]}
                      numberOfLines={1}
                    >
                      {formatVnd(m.amount, currentCurrency, i18n.language)}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        isSettledDebtor
                          ? styles.statusBadgePaidGreen
                          : isSettledMember
                            ? styles.statusBadgeSettled
                            : isPendingConfirm
                              ? styles.statusBadgePendingAmber
                              : styles.statusBadgeUnpaid,
                      ]}
                    >
                      {isSettledDebtor ? (
                        <CheckCircle2 size={11} color="#047857" strokeWidth={2.6} />
                      ) : isPendingConfirm ? (
                        <Clock size={11} color="#B45309" strokeWidth={2.6} />
                      ) : null}
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isSettledDebtor
                            ? styles.statusBadgeTextPaidGreen
                            : isSettledMember
                              ? styles.statusBadgeTextSettled
                              : isPendingConfirm
                                ? styles.statusBadgeTextPendingAmber
                                : styles.statusBadgeTextUnpaid,
                        ]}
                        numberOfLines={1}
                      >
                        {m.isHost
                          ? t('split.paidHost')
                          : m.paid
                            ? m.paidMethod === 'cash'
                              ? t('split.paidCash')
                              : t('split.paidTransfer')
                            : isPendingConfirm
                              ? (isVietnamese ? 'Chờ xác nhận' : 'Pending')
                              : t('split.unpaid')}
                      </Text>
                    </View>
                  </View>
                </View>

                {isPendingConfirm && memberMemo ? (
                  <View style={styles.pendingMemoPill}>
                    <Text style={styles.pendingMemoLabel} numberOfLines={1}>
                      {isVietnamese ? 'ND đối chiếu:' : 'Memo:'}
                    </Text>
                    <Text style={styles.pendingMemoValue} numberOfLines={1}>
                      {memberMemo}
                    </Text>
                  </View>
                ) : null}

                {!m.isHost && !m.paid ? (
                  <View style={styles.memberActions}>
                    {isPendingConfirm ? (
                      <>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handleRejectPendingConfirmation(m);
                          }}
                          style={styles.actionChipReject}
                        >
                          <X size={14} color="#B45309" />
                          <Text
                            style={styles.actionChipRejectText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            {isVietnamese ? 'Chưa nhận' : 'Not received'}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handleRequestMarkPaid(m, 'transfer');
                          }}
                          style={[styles.actionChip, styles.actionChipConfirmEmerald]}
                        >
                          <CheckCircle2 size={14} color="#FFFFFF" />
                          <Text
                            style={styles.actionChipConfirmAmberText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            {isVietnamese ? 'Xác nhận đã nhận' : 'Confirm received'}
                          </Text>
                        </Pressable>
                      </>
                    ) : (
                      <>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handleRequestMarkPaid(m, 'cash');
                          }}
                          style={styles.actionChip}
                        >
                          <Banknote size={14} color="#4B5563" />
                          <Text
                            style={styles.actionChipText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            {bill.isOwnerHost === false && m.id === ownerMemberId
                              ? t('split.btnPayCash', {
                                  defaultValue: isVietnamese ? 'Trả tiền mặt' : 'Paid Cash',
                                })
                              : t('split.btnCash')}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handleRequestMarkPaid(m, 'transfer');
                          }}
                          style={styles.actionChip}
                        >
                          <CheckCircle2 size={14} color="#4B5563" />
                          <Text
                            style={styles.actionChipText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            {t('split.btnTransfer')}
                          </Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Member Personal Bank VietQR Bottom Sheet */}
      <AnimatedBottomSheet
        visible={Boolean(selectedQrMember)}
        onClose={() => setSelectedQrMember(null)}
        contentStyle={{
          paddingBottom: Math.max(insets.bottom, 20),
          maxHeight: Math.round(windowHeight * 0.88),
        }}
      >
        {selectedQrMember ? (() => {
          const memberMemo = resolveBillTransferNote({
            template: bill.transferNote,
            billTitle: bill.title,
            dateKey: bill.date,
            memberName: selectedQrMember.name,
            language: i18n.language,
          });
          const resolvedBankDisplayName = resolveFriendlyBankName(
            bill.bankBin,
            bill.bankName,
          );
          const resolvedBin =
            bill.bankBin?.trim() ||
            (bill.bankName && /^\d{6}$/.test(bill.bankName.trim())
              ? bill.bankName.trim()
              : '') ||
            findBankingAppByKey(bill.bankName)?.vietQrBin ||
            Object.entries(BIN_TO_BANK_NAME).find(
              ([, name]) => name.toLowerCase() === bill.bankName.trim().toLowerCase(),
            )?.[0] ||
            '';
          const canBuildQr = Boolean(resolvedBin && bill.accountNumber?.trim());
          const memberVietQrPayload = canBuildQr
            ? buildVietQrPayload({
                bankBin: resolvedBin,
                accountNumber: bill.accountNumber,
                amount: selectedQrMember.amount,
                description: memberMemo,
              })
            : '';

          const handleCopyField = async (value: string, label: string) => {
            if (!value) return;
            await Clipboard.setStringAsync(value);
            showToast({
              type: 'success',
              message: isVietnamese ? `Đã sao chép ${label}` : `Copied ${label}`,
            });
          };

          const handleCopyAllTransferInfo = async () => {
            const lines = [
              `${resolvedBankDisplayName} • ${bill.accountNumber}`,
              bill.accountHolder ? `${isVietnamese ? 'Chủ TK' : 'Account'}: ${bill.accountHolder}` : null,
              `${isVietnamese ? 'Số tiền' : 'Amount'}: ${formatVnd(selectedQrMember.amount, currentCurrency, i18n.language)}`,
              `${isVietnamese ? 'Nội dung' : 'Memo'}: ${memberMemo}`,
            ].filter(Boolean);
            await Clipboard.setStringAsync(lines.join('\n'));
            showToast({ type: 'success', message: t('qr.copiedTransferInfo') });
          };

          return (
            <>
              <View style={styles.qrSheetHeader}>
                <View style={styles.flexOne}>
                  <Text style={styles.qrSheetTitle} numberOfLines={1}>
                    {selectedQrMember.name}
                  </Text>
                  <Text style={styles.qrSheetSub} numberOfLines={1}>
                    {isVietnamese
                      ? 'Quét mã VietQR bằng app ngân hàng để thanh toán'
                      : 'Scan VietQR with any banking app to pay'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedQrMember(null)}
                  hitSlop={8}
                  style={styles.qrSheetCloseBtn}
                >
                  <X size={18} color="#4B5563" />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.qrSheetScrollBody}
              >
                {canBuildQr ? (
                  <View style={styles.qrSheetImageBox}>
                    <StylizedBillQr
                      ref={memberQrRef}
                      value={memberVietQrPayload}
                      size={212}
                    />
                    <Text style={styles.memberQrAmountHighlight}>
                      {formatVnd(selectedQrMember.amount, currentCurrency, i18n.language)}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.qrMissingBox}>
                    <Text style={styles.qrMissingText}>
                      {isVietnamese
                        ? 'Hoá đơn chưa có đủ thông tin BIN ngân hàng hoặc số tài khoản để tạo mã VietQR.'
                        : 'Bill is missing bank BIN or account number to generate VietQR.'}
                    </Text>
                  </View>
                )}

                <View style={styles.memberQrInfoCard}>
                  <View style={styles.memberQrInfoRow}>
                    <Text style={styles.memberQrInfoLabel}>
                      {isVietnamese ? 'Ngân hàng / Ví' : 'Bank / Wallet'}
                    </Text>
                    <Text style={styles.memberQrInfoValue} numberOfLines={1}>
                      {resolvedBankDisplayName || '—'}
                    </Text>
                  </View>

                  <View style={styles.memberQrInfoDivider} />

                  <Pressable
                    onPress={() =>
                      void handleCopyField(
                        bill.accountNumber,
                        isVietnamese ? 'số tài khoản' : 'account number',
                      )
                    }
                    style={styles.memberQrInfoRow}
                  >
                    <Text style={styles.memberQrInfoLabel}>
                      {isVietnamese ? 'Số tài khoản' : 'Account No'}
                    </Text>
                    <View style={styles.memberQrCopyRow}>
                      <Text style={styles.memberQrInfoValueMono} numberOfLines={1}>
                        {bill.accountNumber || '—'}
                      </Text>
                      <Copy size={13} color="#FF6B35" />
                    </View>
                  </Pressable>

                  <View style={styles.memberQrInfoDivider} />

                  <View style={styles.memberQrInfoRow}>
                    <Text style={styles.memberQrInfoLabel}>
                      {isVietnamese ? 'Chủ tài khoản' : 'Account Holder'}
                    </Text>
                    <Text style={styles.memberQrInfoValue} numberOfLines={1}>
                      {bill.accountHolder || '—'}
                    </Text>
                  </View>

                  <View style={styles.memberQrInfoDivider} />

                  <Pressable
                    onPress={() =>
                      void handleCopyField(
                        memberMemo,
                        isVietnamese ? 'nội dung CK' : 'transfer memo',
                      )
                    }
                    style={styles.memberQrInfoRow}
                  >
                    <Text style={styles.memberQrInfoLabel}>
                      {isVietnamese ? 'Nội dung CK' : 'Memo'}
                    </Text>
                    <View style={styles.memberQrCopyRow}>
                      <Text style={styles.memberQrInfoValueMono} numberOfLines={2}>
                        {memberMemo}
                      </Text>
                      <Copy size={13} color="#FF6B35" />
                    </View>
                  </Pressable>
                </View>

                <View style={styles.qrSheetActions}>
                  {canBuildQr ? (
                    <Pressable
                      onPress={handleDownloadMemberQr}
                      disabled={isDownloadingMemberQr}
                      style={styles.qrSharePrimaryBtn}
                    >
                      {isDownloadingMemberQr ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Download size={16} color="#FFFFFF" />
                      )}
                      <Text style={styles.qrSharePrimaryText}>{downloadQrLabel}</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => void handleCopyAllTransferInfo()}
                    style={styles.qrCopySecondaryBtn}
                  >
                    <Copy size={16} color="#FF6B35" />
                    <Text style={styles.qrCopySecondaryText}>
                      {isVietnamese ? 'Sao chép thông tin CK' : 'Copy Transfer Info'}
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            </>
          );
        })() : null}
      </AnimatedBottomSheet>

      {/* Share Bill QR & Preview Link Bottom Sheet */}
      <AnimatedBottomSheet
        visible={showQrSheet}
        onClose={() => setShowQrSheet(false)}
        contentStyle={{
          paddingBottom: Math.max(insets.bottom, 20),
          maxHeight: Math.round(windowHeight * 0.86),
        }}
      >
        <View style={styles.qrSheetHeader}>
          <View style={styles.flexOne}>
            <Text style={styles.qrSheetTitle}>{t('split.shareBillSheetTitle')}</Text>
            <Text style={styles.qrSheetSub}>{t('split.shareBillSheetSub')}</Text>
          </View>
          <Pressable
            onPress={() => setShowQrSheet(false)}
            hitSlop={8}
            style={styles.qrSheetCloseBtn}
          >
            <X size={18} color="#4B5563" />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.qrSheetScrollBody}
        >
          {billPreviewUrl ? (
            <>
              <View style={styles.qrSheetImageBox}>
                <StylizedBillQr ref={billQrRef} value={billPreviewUrl} size={216} />
                <Text style={styles.qrScanCaption}>{t('split.qrScanCaption')}</Text>
              </View>

              <Pressable
                onPress={handleCopyPreviewLink}
                style={styles.previewLinkCard}
                accessibilityRole="button"
              >
                <View style={styles.previewLinkIconBox}>
                  <Link2 size={16} color="#FF6B35" />
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.previewLinkLabel}>
                    {t('split.webPreviewLinkLabel')}
                  </Text>
                  <Text style={styles.previewLinkUrl} numberOfLines={1}>
                    {billPreviewUrl}
                  </Text>
                </View>
                <View style={styles.previewLinkCopyPill}>
                  <Copy size={13} color="#FF6B35" />
                  <Text style={styles.previewLinkCopyText}>
                    {t('split.copyLinkBtn')}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.qrSheetActions}>
                <Pressable
                  onPress={handleDownloadQr}
                  disabled={isDownloadingQr}
                  style={styles.qrSharePrimaryBtn}
                >
                  {isDownloadingQr ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Download size={16} color="#FFFFFF" />
                  )}
                  <Text style={styles.qrSharePrimaryText}>
                    {downloadQrLabel}
                  </Text>
                </Pressable>

                <Pressable onPress={handleShareBillLink} style={styles.qrCopySecondaryBtn}>
                  <Share2 size={16} color="#FF6B35" />
                  <Text style={styles.qrCopySecondaryText}>
                    {t('split.shareBillLinkBtn')}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.previewLinkCard}>
              <Text style={styles.previewLinkUrl}>
                Hoá đơn này được tạo khi chưa đồng bộ máy chủ nên chưa có link thanh toán. Vui lòng tạo lại hoá đơn khi đã đăng nhập.
              </Text>
            </View>
          )}
        </ScrollView>
      </AnimatedBottomSheet>

      {billPreviewUrl ? (
        <SocialShareSheet
          visible={showSocialShareSheet}
          onClose={() => setShowSocialShareSheet(false)}
          title={bill.title}
          url={billPreviewUrl}
          message={`${bill.title} — ${formatVnd(bill.totalAmount)}`}
        />
      ) : null}

      {/* Payment Source Picker Sheet */}
      <AnimatedBottomSheet
        visible={Boolean(pendingPayment)}
        onClose={() => setPendingPayment(null)}
        contentStyle={{
          paddingBottom: Math.max(insets.bottom, 20),
          maxHeight: Math.round(windowHeight * 0.82),
        }}
      >
        {pendingPayment ? (() => {
          const filteredPaymentWallets = wallets.filter((w) =>
            pendingPayment.method === 'cash'
              ? w.type === 'cash'
              : w.type === 'bank' || w.type === 'wallet',
          );
          return (
          <>
            <View style={styles.qrSheetHeader}>
              <View style={styles.flexOne}>
                <Text style={styles.qrSheetTitle}>
                  {pendingPayment.txType === 'expense'
                    ? t('split.payWalletSheetTitle', {
                        defaultValue: isVietnamese
                          ? 'Chọn nguồn tiền thanh toán'
                          : 'Choose Payment Source',
                      })
                    : t('split.receiveWalletSheetTitle', {
                        defaultValue: isVietnamese
                          ? 'Chọn nguồn tiền nhận'
                          : 'Choose Receiving Source',
                      })}
                </Text>
                <Text style={styles.qrSheetSub}>
                  {pendingPayment.txType === 'expense'
                    ? t('split.payWalletSheetSub', {
                        amount: formatVnd(
                          pendingPayment.member.amount,
                          currentCurrency,
                          i18n.language,
                        ),
                        defaultValue: isVietnamese
                          ? `Khoản chi ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)} sẽ được tự động ghi vào Lịch sử & trừ số dư nguồn tiền đã chọn`
                          : `Expense of ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)} will be logged to History & deducted from the selected source`,
                      })
                    : t('split.receiveWalletSheetSub', {
                        amount: formatVnd(
                          pendingPayment.member.amount,
                          currentCurrency,
                          i18n.language,
                        ),
                        name: pendingPayment.member.name,
                        defaultValue: isVietnamese
                          ? `Khoản thu ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)} từ ${pendingPayment.member.name} sẽ được tự động ghi vào Lịch sử & cộng vào nguồn tiền đã chọn`
                          : `Repayment of ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)} from ${pendingPayment.member.name} will be logged to History & added to the selected source`,
                      })}
                </Text>
              </View>
              <Pressable
                onPress={() => setPendingPayment(null)}
                hitSlop={8}
                style={styles.qrSheetCloseBtn}
              >
                <X size={18} color="#4B5563" />
              </Pressable>
            </View>

            {filteredPaymentWallets.length === 0 ? (
              <View style={styles.walletEmptyCard}>
                <Text style={styles.walletEmptyText}>
                  {pendingPayment.method === 'cash'
                    ? (isVietnamese
                        ? 'Bạn chưa có nguồn tiền mặt nào. Hãy thêm nguồn tiền mặt mới!'
                        : 'No cash wallet found. Please add one!')
                    : (isVietnamese
                        ? 'Bạn chưa có ngân hàng hoặc ví điện tử nào. Hãy thêm nguồn tiền mới!'
                        : 'No bank or e-wallet found. Please add one!')}
                </Text>
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                style={{ maxHeight: 260 }}
                contentContainerStyle={styles.walletPickerList}
              >
                {filteredPaymentWallets.map((wallet) => {
                  const active = wallet.name === selectedPaymentWallet;
                  return (
                    <Pressable
                      key={wallet.id}
                      onPress={() => setSelectedPaymentWallet(wallet.name)}
                      style={[
                        styles.walletOptionRow,
                        active && styles.walletOptionRowActive,
                      ]}
                    >
                      <View style={styles.walletOptionLeft}>
                        <PaymentSourceIcon
                          type={wallet.type}
                          iconKey={wallet.icon || wallet.linkedAppPackage}
                          iconBase64={wallet.iconBase64}
                          brandColor={wallet.color}
                          size={38}
                        />
                        <View style={styles.flexOne}>
                          <Text
                            style={[
                              styles.walletOptionName,
                              active && styles.walletOptionNameActive,
                            ]}
                            numberOfLines={1}
                          >
                            {wallet.name}
                          </Text>
                          <Text style={styles.walletOptionBalance} numberOfLines={1}>
                            {t('addTx.walletBalance', {
                              balance: formatVnd(
                                wallet.balance,
                                currentCurrency,
                                i18n.language,
                              ),
                            })}
                          </Text>
                        </View>
                      </View>
                      {active ? (
                        <Check size={18} color="#FF6B35" strokeWidth={2.5} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <Pressable
              onPress={() => setShowAddWalletModal(true)}
              style={styles.addWalletDashedBtn}
              accessibilityRole="button"
            >
              <PlusCircle size={17} color="#FF6B35" />
              <Text style={styles.addWalletDashedText}>{t('addTx.otherWallet')}</Text>
            </Pressable>

            <View style={styles.qrSheetActions}>
              <Pressable
                onPress={() => handleConfirmPaymentWithWallet()}
                style={styles.qrSharePrimaryBtn}
              >
                <CheckCircle2 size={16} color="#FFFFFF" />
                <Text style={styles.qrSharePrimaryText}>
                  {t('split.confirmPaymentBtn', {
                    amount: formatVnd(
                      pendingPayment.member.amount,
                      currentCurrency,
                      i18n.language,
                    ),
                    defaultValue: isVietnamese
                      ? `Xác nhận • ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)}`
                      : `Confirm • ${formatVnd(pendingPayment.member.amount, currentCurrency, i18n.language)}`,
                  })}
                </Text>
              </Pressable>
              {filteredPaymentWallets.length === 0 ? (
                <Pressable
                  onPress={() =>
                    handleConfirmPaymentWithWallet(t('addTx.unassignedWallet'))
                  }
                  style={styles.qrCopySecondaryBtn}
                >
                  <Text style={styles.qrCopySecondaryText}>
                    {t('split.skipWalletOption', {
                      defaultValue: isVietnamese
                        ? 'Ghi nhận không chọn nguồn tiền'
                        : 'Record without selecting a source',
                    })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </>
          );
        })() : null}
      </AnimatedBottomSheet>

      <AddWalletModal
        visible={showAddWalletModal}
        onClose={() => setShowAddWalletModal(false)}
        onCreated={(wallet) => setSelectedPaymentWallet(wallet.name)}
      />

      <Modal
        visible={Boolean(memberPendingUndo)}
        transparent
        animationType="fade"
        onRequestClose={() => setMemberPendingUndo(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.undoModalIconBox}>
              <RotateCcw size={22} color="#F59E0B" />
            </View>
            <Text style={styles.modalTitle}>{t('split.undoPaidTitle')}</Text>
            <Text style={styles.modalMessage}>
              {t('split.undoPaidMessage', { name: memberPendingUndo?.name ?? '' })}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setMemberPendingUndo(null)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmUndoPaid}
                style={styles.undoConfirmBtn}
              >
                <Text style={styles.modalDeleteText}>{t('split.undoPaidConfirm')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconBox}>
              <Trash2 size={24} color="#EF4444" />
            </View>
            <Text style={styles.modalTitle}>{t('split.deleteBillTitle')}</Text>
            <Text style={styles.modalMessage}>{t('split.deleteBillMessage')}</Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setShowDeleteModal(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmDelete}
                style={styles.modalDeleteBtn}
              >
                <Text style={styles.modalDeleteText}>{t('split.deleteBillConfirm')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  emptyWrap: {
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
  backFallback: {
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
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingLeft: 54,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  headerSub: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  pctBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  pctDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  pctBadgeText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#B45309',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  recoveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 12,
  },
  recoveryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  recoveryCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  recoveryRightCol: {
    alignItems: 'flex-end',
  },
  recoveryInlineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 2,
  },
  recoveryLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  recoveryCollected: {
    fontSize: 22,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  recoveryTarget: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    fontVariant: ['tabular-nums'],
  },
  recoveryOrig: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#4B5563',
  },
  progressMintText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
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
    backgroundColor: '#FF6B35',
  },
  copyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFF8F4',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 12,
    marginBottom: 14,
  },
  copyBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  qrMiniIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBannerCol: {
    flex: 1,
    minWidth: 0,
  },
  copyBannerTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  copyBannerSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  pendingAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    padding: 12,
    marginBottom: 12,
  },
  pendingAlertIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingAlertTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#92400E',
  },
  pendingAlertSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#B45309',
    marginTop: 1,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    paddingRight: 4,
  },
  filterPill: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#FF6B35',
    borderColor: '#FF6B35',
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  filterText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  memberList: {
    gap: 10,
  },
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    gap: 10,
  },
  memberCardPaidGreen: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1.5,
  },
  memberCardPendingAmber: {
    backgroundColor: '#FFFDF5',
    borderColor: '#FCD34D',
    borderWidth: 1.5,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatar: {
    backgroundColor: '#FF6B35',
  },
  guestAvatar: {
    backgroundColor: '#0284C7',
  },
  avatarText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  hostAvatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hostMicroTag: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#FF6B35',
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  hostMicroTagText: {
    fontSize: 8,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hostRolePill: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  hostRolePillText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  memberName: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  memberNamePaidGreen: {
    color: '#065F46',
  },
  memberStatus: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  memberStatusUnpaid: {
    color: '#EF4444',
  },
  memberStatusPendingAmber: {
    color: '#B45309',
  },
  memberStatusPaidGreen: {
    color: '#047857',
  },
  memberRightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  memberAmount: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    fontVariant: ['tabular-nums'],
  },
  memberAmountPaidGreen: {
    color: '#065F46',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeSettled: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgePaidGreen: {
    backgroundColor: '#D1FAE5',
  },
  statusBadgeUnpaid: {
    backgroundColor: '#FEF2F2',
  },
  statusBadgePendingAmber: {
    backgroundColor: '#FEF3C7',
  },
  statusBadgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  statusBadgeTextPendingAmber: {
    color: '#B45309',
  },
  statusBadgeTextSettled: {
    color: '#10B981',
  },
  statusBadgeTextPaidGreen: {
    color: '#047857',
  },
  statusBadgeTextUnpaid: {
    color: '#EF4444',
  },
  paidColor: {
    color: '#10B981',
  },
  pendingColor: {
    color: '#D97706',
  },
  unpaidColor: {
    color: '#EF4444',
  },
  pendingMemoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pendingMemoLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#92400E',
  },
  pendingMemoValue: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#78350F',
  },
  memberActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  actionChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  actionChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  actionChipTextActive: {
    color: '#10B981',
  },
  actionChipReject: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  actionChipRejectText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#B45309',
  },
  actionChipConfirmEmerald: {
    backgroundColor: '#059669',
    borderColor: '#047857',
  },
  actionChipConfirmAmber: {
    backgroundColor: '#D97706',
    borderColor: '#B45309',
  },
  actionChipConfirmAmberText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  modalIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 6,
  },
  modalMessage: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
  modalDeleteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  qrSheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  qrSheetTitle: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  qrSheetSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  qrSheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrMemberChipsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  qrMemberChip: {
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  qrMemberChipActive: {
    backgroundColor: '#FF6B35',
    borderColor: '#FF6B35',
  },
  qrMemberChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
  qrMemberChipTextActive: {
    color: '#FFFFFF',
  },
  qrSheetImageBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDF8F2',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    padding: 16,
    marginBottom: 12,
    gap: 10,
  },
  qrSheetScrollBody: {
    paddingBottom: 6,
  },
  qrScanCaption: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  memberQrAmountHighlight: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  memberQrInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 12,
  },
  memberQrInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  memberQrInfoDivider: {
    height: 1,
    backgroundColor: '#F5ECE2',
  },
  memberQrInfoLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  memberQrInfoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  memberQrCopyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  memberQrInfoValueMono: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  previewLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 12,
    marginBottom: 12,
  },
  previewLinkIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewLinkLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  previewLinkUrl: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginTop: 1,
  },
  previewLinkCopyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  previewLinkCopyText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  undoModalIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  undoConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrMissingBox: {
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 12,
  },
  qrMissingText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#92400E',
    textAlign: 'center',
  },
  qrSheetActions: {
    gap: 8,
  },
  qrSharePrimaryBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  qrSharePrimaryText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  qrCopySecondaryBtn: {
    height: 46,
    borderRadius: 16,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  qrCopySecondaryText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  walletEmptyCard: {
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 14,
    marginBottom: 12,
  },
  walletEmptyText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    textAlign: 'center',
  },
  walletPickerList: {
    gap: 8,
    paddingBottom: 10,
  },
  walletOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5EE',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  walletOptionRowActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  walletOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  walletOptionName: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  walletOptionNameActive: {
    color: '#FF6B35',
  },
  walletOptionBalance: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  addWalletDashedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FF6B35',
    backgroundColor: '#FFF8F4',
    paddingVertical: 11,
    marginBottom: 12,
  },
  addWalletDashedText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
});