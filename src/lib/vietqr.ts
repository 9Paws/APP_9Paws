import { Linking, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import {
  findBankingAppByBin,
  findBankingAppByKey,
  supportsVietQrDeeplink,
  type BankingAppCatalogEntry,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';

export interface ParsedQrPayment {
  raw: string;
  isVietQr: boolean;
  bankBin?: string;
  bankKey?: string;
  bankName?: string;
  accountNumber?: string;
  amount?: number;
  recipientName?: string;
  description?: string;
  providerHint?: 'vietqr' | 'vnpay' | 'momo' | 'zalopay' | 'unknown';
}

function parseTlvMap(payload: string): Map<string, string> {
  const map = new Map<string, string>();
  let idx = 0;

  while (idx + 4 <= payload.length) {
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    const len = Number.parseInt(lenStr, 10);

    if (!/^\d{2}$/.test(lenStr) || Number.isNaN(len) || len < 0) {
      break;
    }

    const valueStart = idx + 4;
    const valueEnd = valueStart + len;
    if (valueEnd > payload.length) {
      break;
    }

    map.set(tag, payload.slice(valueStart, valueEnd));
    idx = valueEnd;
  }

  return map;
}

export function parseVietQr(raw: string): ParsedQrPayment {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed) {
    return { raw: trimmed, isVietQr: false, providerHint: 'unknown' };
  }

  // MoMo personal QR format: 2|99|<phone>|<name>||0|0|<amount>|<note>|transfer_myqr
  if (trimmed.startsWith('2|99|')) {
    const parts = trimmed.split('|');
    if (parts.length >= 4) {
      const momoAccount = parts[2]?.trim() || undefined;
      const momoName = parts[3]?.trim() || undefined;
      const momoAmountRaw = parts[7]?.trim();
      const momoAmountParsed = momoAmountRaw
        ? Math.round(Number.parseFloat(momoAmountRaw.replace(/[^0-9.]/g, '')))
        : undefined;
      const momoAmount =
        momoAmountParsed && Number.isFinite(momoAmountParsed) && momoAmountParsed > 0
          ? momoAmountParsed
          : undefined;
      const momoNote = parts[8]?.trim() || undefined;
      return {
        raw: trimmed,
        isVietQr: false,
        bankKey: 'momo',
        bankName: 'MoMo',
        accountNumber: momoAccount,
        amount: momoAmount,
        recipientName: momoName,
        description: momoNote,
        providerHint: 'momo',
      };
    }
  }

  const root = parseTlvMap(trimmed);
  const tag38 = root.get('38') ?? root.get('26');

  let bankBin: string | undefined;
  let accountNumber: string | undefined;
  let bankKey: string | undefined;
  let bankName: string | undefined;

  if (tag38) {
    const merchantInfo = parseTlvMap(tag38);
    const beneficiaryRaw = merchantInfo.get('01');
    if (beneficiaryRaw) {
      const beneficiary = parseTlvMap(beneficiaryRaw);
      bankBin = beneficiary.get('00')?.trim() || undefined;
      accountNumber = beneficiary.get('01')?.trim() || undefined;
    }
  }

  if (bankBin) {
    const matchedBank = findBankingAppByBin(bankBin);
    if (matchedBank) {
      bankKey = matchedBank.key;
      bankName = matchedBank.name;
    }
  }

  const rawAmount = root.get('54');
  const parsedAmount = rawAmount
    ? Math.round(Number.parseFloat(rawAmount.replace(/[^0-9.]/g, '')))
    : undefined;
  const amount =
    parsedAmount && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? parsedAmount
      : undefined;

  let recipientName = root.get('59')?.trim() || undefined;
  if (!recipientName) {
    const tag64 = root.get('64');
    if (tag64) {
      recipientName = parseTlvMap(tag64).get('01')?.trim() || undefined;
    }
  }

  let description: string | undefined;
  const tag62 = root.get('62');
  if (tag62) {
    const additionalData = parseTlvMap(tag62);
    description = additionalData.get('08')?.trim() || additionalData.get('05')?.trim() || undefined;
  }

  const isVietQr = Boolean(bankBin || accountNumber);

  let providerHint: ParsedQrPayment['providerHint'] = 'unknown';
  if (isVietQr) {
    providerHint = 'vietqr';
  } else if (lower.includes('vnpay')) {
    providerHint = 'vnpay';
  } else if (lower.includes('momo')) {
    providerHint = 'momo';
  } else if (lower.includes('zalopay')) {
    providerHint = 'zalopay';
  }

  return {
    raw: trimmed,
    isVietQr,
    bankBin,
    bankKey,
    bankName,
    accountNumber,
    amount,
    recipientName,
    description,
    providerHint,
  };
}

export interface VietQrDeepLinkParams {
  appId: string;
  bankBin: string;
  accountNumber: string;
  amount?: number;
  description?: string;
  recipientName?: string;
}

export function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function tlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function sanitizeVietQrMemo(input: string, maxLength = 95): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}

export function buildVietQrPayload(params: {
  bankBin: string;
  accountNumber: string;
  amount?: number;
  description?: string;
}): string {
  const cleanBin = params.bankBin.trim().replace(/\s+/g, '');
  const cleanAccount = params.accountNumber.trim().replace(/\s+/g, '');
  const roundedAmount = params.amount && params.amount > 0 ? Math.round(params.amount) : 0;

  const merchantAccount =
    tlv('00', 'A000000727') +
    tlv('01', tlv('00', cleanBin) + tlv('01', cleanAccount)) +
    tlv('02', 'QRIBFTTA');

  const parts = [
    tlv('00', '01'),
    tlv('01', roundedAmount > 0 ? '12' : '11'),
    tlv('38', merchantAccount),
    tlv('53', '704'),
  ];

  if (roundedAmount > 0) {
    parts.push(tlv('54', String(roundedAmount)));
  }

  parts.push(tlv('58', 'VN'));

  const cleanMemo = params.description ? sanitizeVietQrMemo(params.description, 95) : '';
  if (cleanMemo) {
    parts.push(tlv('62', tlv('08', cleanMemo)));
  }

  const bodyWithCrcTag = `${parts.join('')}6304`;
  return `${bodyWithCrcTag}${crc16CcittFalse(bodyWithCrcTag)}`;
}

export function buildVietQrDeepLink(params: VietQrDeepLinkParams): string {
  const queryParts: string[] = [
    `app=${encodeURIComponent(params.appId)}`,
    `ba=${encodeURIComponent(`${params.accountNumber}@${params.bankBin}`)}`,
  ];

  if (params.amount && params.amount > 0) {
    queryParts.push(`am=${Math.round(params.amount)}`);
  }
  const cleanDescription = params.description ? sanitizeVietQrMemo(params.description, 95) : '';
  if (cleanDescription) {
    queryParts.push(`tn=${encodeURIComponent(cleanDescription)}`);
  }
  if (params.recipientName?.trim()) {
    queryParts.push(`bn=${encodeURIComponent(params.recipientName.trim())}`);
  }

  return `https://dl.vietqr.io/pay?${queryParts.join('&')}`;
}

export interface OpenTransferParams {
  senderAppKey?: string | null;
  recipientBankBin?: string;
  recipientAccountNumber?: string;
  recipientName?: string;
  amount: number;
  description: string;
}

export type OpenTransferResult = {
  opened: boolean;
  mode: 'vietqr_deeplink' | 'app_scheme' | 'clipboard_only';
  appName?: string;
};

async function tryOpenAppSchemes(entry: BankingAppCatalogEntry): Promise<boolean> {
  for (const scheme of entry.urlSchemes) {
    const url = `${scheme}://`;
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        return true;
      }
    } catch {
      // Try next URL scheme
    }
  }

  if (Platform.OS === 'android') {
    for (const pkg of entry.androidPackages) {
      try {
        await Linking.openURL(`intent://#Intent;package=${pkg};end`);
        return true;
      } catch {
        // Try next Android package
      }
    }
  }

  return false;
}

export async function openBankingAppWithTransfer(
  params: OpenTransferParams,
): Promise<OpenTransferResult> {
  const senderEntry = findBankingAppByKey(params.senderAppKey);
  const canUseVietQrDeeplink = Boolean(
    supportsVietQrDeeplink(senderEntry) &&
      senderEntry?.vietQrAppId &&
      params.recipientBankBin &&
      params.recipientAccountNumber,
  );

  if (
    canUseVietQrDeeplink &&
    senderEntry?.vietQrAppId &&
    params.recipientBankBin &&
    params.recipientAccountNumber
  ) {
    const deepLink = buildVietQrDeepLink({
      appId: senderEntry.vietQrAppId,
      bankBin: params.recipientBankBin,
      accountNumber: params.recipientAccountNumber,
      amount: params.amount,
      description: params.description,
      recipientName: params.recipientName,
    });

    try {
      await Linking.openURL(deepLink);
      return {
        opened: true,
        mode: 'vietqr_deeplink',
        appName: senderEntry.name,
      };
    } catch {
      // Fall through to URL scheme + clipboard
    }
  }

  const clipboardLines = [
    params.recipientAccountNumber ? `STK: ${params.recipientAccountNumber}` : null,
    params.amount > 0 ? `Số tiền: ${params.amount}` : null,
    params.description ? `Nội dung: ${params.description}` : null,
  ].filter(Boolean);

  if (clipboardLines.length > 0) {
    await Clipboard.setStringAsync(
      params.recipientAccountNumber && !params.description
        ? params.recipientAccountNumber
        : clipboardLines.join(' | '),
    ).catch(() => {});
  }

  if (senderEntry) {
    const openedScheme = await tryOpenAppSchemes(senderEntry);
    if (openedScheme) {
      return {
        opened: true,
        mode: 'app_scheme',
        appName: senderEntry.name,
      };
    }
  }

  return {
    opened: false,
    mode: 'clipboard_only',
    appName: senderEntry?.name,
  };
}

export interface DynamicVietQrImageParams {
  bankBin: string;
  accountNumber: string;
  amount?: number;
  description?: string;
  recipientName?: string;
  template?: 'compact2' | 'compact' | 'qr_only';
}

export function buildDynamicVietQrImageUrl(params: DynamicVietQrImageParams): string {
  const template = params.template ?? 'compact2';
  const base = `https://img.vietqr.io/image/${encodeURIComponent(params.bankBin)}-${encodeURIComponent(params.accountNumber)}-${template}.png`;
  const queryParts: string[] = [];

  if (params.amount && params.amount > 0) {
    queryParts.push(`amount=${Math.round(params.amount)}`);
  }
  const cleanDescription = params.description ? sanitizeVietQrMemo(params.description, 95) : '';
  if (cleanDescription) {
    queryParts.push(`addInfo=${encodeURIComponent(cleanDescription)}`);
  }
  if (params.recipientName?.trim()) {
    queryParts.push(`accountName=${encodeURIComponent(params.recipientName.trim())}`);
  }

  return queryParts.length > 0 ? `${base}?${queryParts.join('&')}` : base;
}

export async function shareDynamicVietQrImage(
  imageUrl: string,
  dialogTitle?: string,
): Promise<{ ok: boolean }> {
  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(imageUrl);
      return { ok: true };
    }

    const permission = await requestPermissionsAsync();
    if (!permission.granted) {
      return { ok: false };
    }

    const destination = new File(Paths.cache, '9paws-vietqr-pay.png');
    const downloaded = await File.downloadFileAsync(imageUrl, destination, {
      idempotent: true,
    });

    await Asset.create(downloaded.uri);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function normalizeTransferText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s/{}_-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function getDefaultTransferNoteTemplate(language: string): string {
  return language.startsWith('vi')
    ? '{tên} trả tiền {hóa đơn} {ngày}'
    : '{name} pays for {bill} {date}';
}

export function resolveBillTransferNote(params: {
  template?: string;
  billTitle: string;
  dateKey: string;
  memberName?: string;
  language?: string;
}): string {
  const cleanBill = normalizeTransferText(params.billTitle) || 'CHIA BILL';
  const cleanMember = normalizeTransferText(params.memberName || '');
  const [, m, d] = params.dateKey.split('-');
  const shortDate = d && m ? `${d} ${m}` : '';

  const raw =
    params.template?.trim() ||
    getDefaultTransferNoteTemplate(params.language || 'vi');
  const replaced = raw
    .replace(/\{tên\}|\{ten\}|\{name\}/gi, cleanMember)
    .replace(/\{hoá đơn\}|\{hóa đơn\}|\{hoa don\}|\{hoa_don\}|\{bill\}/gi, cleanBill)
    .replace(/\{ngày\}|\{ngay\}|\{date\}/gi, shortDate);

  return sanitizeVietQrMemo(replaced, 95) || 'CHIA BILL';
}