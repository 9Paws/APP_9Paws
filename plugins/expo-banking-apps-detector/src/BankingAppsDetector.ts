import { Linking, NativeModules, Platform } from 'react-native';

export type PaymentSourceCategory = 'bank' | 'wallet';

export interface BankingAppCatalogEntry {
  key: string;
  name: string;
  fullNameVi: string;
  fullNameEn: string;
  shortLabel: string;
  brandColor: string;
  category: PaymentSourceCategory;
  androidPackages: readonly string[];
  urlSchemes: readonly string[];
}

export interface BankingAppInfo {
  packageName: string;
  name: string;
  fullNameVi: string;
  fullNameEn: string;
  iconBase64?: string;
  key: string;
  category: PaymentSourceCategory;
  brandColor: string;
  shortLabel: string;
}

interface NativeBankingAppRecord {
  packageName?: string;
  name?: string;
  iconBase64?: string;
  key?: string;
}

interface NativeBankingAppsDetectorModule {
  getInstalledBankingApps: () => Promise<NativeBankingAppRecord[]>;
}

export const BANKING_APP_CATALOG: readonly BankingAppCatalogEntry[] = [
  // E-Wallets
  {
    key: 'momo',
    name: 'MoMo',
    fullNameVi: 'Ví điện tử MoMo (M_Service)',
    fullNameEn: 'MoMo E-Wallet (M_Service)',
    shortLabel: 'MoMo',
    brandColor: '#AE2070',
    category: 'wallet',
    androidPackages: ['com.mservice.momotransfer', 'com.mservice.momo'],
    urlSchemes: ['momo'],
  },
  {
    key: 'zalopay',
    name: 'ZaloPay',
    fullNameVi: 'Ví điện tử ZaloPay (ZION)',
    fullNameEn: 'ZaloPay E-Wallet (ZION)',
    shortLabel: 'ZP',
    brandColor: '#0068FF',
    category: 'wallet',
    androidPackages: ['vn.com.vng.zalopay', 'com.vng.zalopay'],
    urlSchemes: ['zalopay'],
  },
  {
    key: 'vnpay',
    name: 'VNPAY',
    fullNameVi: 'Ví điện tử VNPAY',
    fullNameEn: 'VNPAY E-Wallet',
    shortLabel: 'VNP',
    brandColor: '#005BAA',
    category: 'wallet',
    androidPackages: ['vn.vnpay.ewallet', 'vn.vnpay'],
    urlSchemes: ['vnpay'],
  },
  {
    key: 'viettelmoney',
    name: 'Viettel Money',
    fullNameVi: 'Hệ sinh thái tài chính số Viettel Money',
    fullNameEn: 'Viettel Money Digital Finance',
    shortLabel: 'VTM',
    brandColor: '#EE0033',
    category: 'wallet',
    androidPackages: ['com.bplus.vtpay', 'com.viettelpay'],
    urlSchemes: ['viettelmoney', 'viettelpay', 'vtpay'],
  },
  {
    key: 'shopeepay',
    name: 'ShopeePay',
    fullNameVi: 'Ví điện tử ShopeePay',
    fullNameEn: 'ShopeePay E-Wallet',
    shortLabel: 'SPP',
    brandColor: '#EE4D2D',
    category: 'wallet',
    androidPackages: ['com.beeasy.toppay'],
    urlSchemes: ['shopeepay', 'airpay'],
  },
  {
    key: 'vnptmoney',
    name: 'VNPT Money',
    fullNameVi: 'Hệ sinh thái tài chính số VNPT Money',
    fullNameEn: 'VNPT Money Digital Finance',
    shortLabel: 'VNPT',
    brandColor: '#0066B3',
    category: 'wallet',
    androidPackages: ['com.vnpt.vnptpay'],
    urlSchemes: ['vnptmoney', 'vnptpay'],
  },
  {
    key: 'samsungpay',
    name: 'Samsung Pay',
    fullNameVi: 'Ví thanh toán Samsung Pay',
    fullNameEn: 'Samsung Pay Digital Wallet',
    shortLabel: 'SPay',
    brandColor: '#1428A0',
    category: 'wallet',
    androidPackages: ['com.samsung.android.spay', 'com.sec.android.app.samsungpay'],
    urlSchemes: ['samsungpay'],
  },
  {
    key: 'googlepay',
    name: 'Google Wallet',
    fullNameVi: 'Ví điện tử Google Wallet',
    fullNameEn: 'Google Wallet',
    shortLabel: 'GPay',
    brandColor: '#4285F4',
    category: 'wallet',
    androidPackages: ['com.google.android.apps.walletnfcrel'],
    urlSchemes: ['googlepay'],
  },
  {
    key: 'applepay',
    name: 'Apple Pay',
    fullNameVi: 'Ví thanh toán Apple Pay',
    fullNameEn: 'Apple Pay',
    shortLabel: 'APay',
    brandColor: '#111827',
    category: 'wallet',
    androidPackages: [],
    urlSchemes: ['applepay'],
  },
  // Vietnamese Banks
  {
    key: 'vietcombank',
    name: 'Vietcombank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Ngoại thương Việt Nam',
    fullNameEn: 'Joint Stock Commercial Bank for Foreign Trade of Vietnam',
    shortLabel: 'VCB',
    brandColor: '#00703C',
    category: 'bank',
    androidPackages: ['com.VCB', 'com.vietcombank'],
    urlSchemes: ['vcb', 'vcbdigibank', 'vietcombank'],
  },
  {
    key: 'techcombank',
    name: 'Techcombank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Kỹ thương Việt Nam',
    fullNameEn: 'Vietnam Technological and Commercial Joint Stock Bank',
    shortLabel: 'TCB',
    brandColor: '#E11D48',
    category: 'bank',
    androidPackages: [
      'vn.com.techcombank.bb.app',
      'vn.com.techcombank.business',
      'com.techcombank.mobile',
      'com.techcombank',
    ],
    urlSchemes: ['tcb', 'techcombankmobile', 'techcombank', 'fastmobile'],
  },
  {
    key: 'bidv',
    name: 'BIDV',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Đầu tư và Phát triển Việt Nam',
    fullNameEn: 'Joint Stock Commercial Bank for Investment and Development of Vietnam',
    shortLabel: 'BIDV',
    brandColor: '#00529C',
    category: 'bank',
    androidPackages: ['com.vnpay.bidv', 'com.bidv'],
    urlSchemes: ['bidv', 'bidvsmartbanking'],
  },
  {
    key: 'vietinbank',
    name: 'VietinBank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Công Thương Việt Nam',
    fullNameEn: 'Vietnam Joint Stock Commercial Bank for Industry and Trade',
    shortLabel: 'CTG',
    brandColor: '#00599C',
    category: 'bank',
    androidPackages: ['com.vietinbank.ipay'],
    urlSchemes: ['icb', 'vietinbank', 'vietinbankipay'],
  },
  {
    key: 'mbbank',
    name: 'MB Bank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Quân đội',
    fullNameEn: 'Military Commercial Joint Stock Bank',
    shortLabel: 'MB',
    brandColor: '#1D4ED8',
    category: 'bank',
    androidPackages: ['com.mbmobile', 'com.mbbank'],
    urlSchemes: ['mb', 'mbbank', 'mbmobile'],
  },
  {
    key: 'tpbank',
    name: 'TPBank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Tiên Phong',
    fullNameEn: 'Tien Phong Commercial Joint Stock Bank',
    shortLabel: 'TPB',
    brandColor: '#6D28D9',
    category: 'bank',
    androidPackages: ['com.tpb.mb.gprsandroid', 'com.tpbank'],
    urlSchemes: ['tpb', 'tpbank', 'tpbankmobile'],
  },
  {
    key: 'acb',
    name: 'ACB',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Á Châu',
    fullNameEn: 'Asia Commercial Joint Stock Bank',
    shortLabel: 'ACB',
    brandColor: '#0284C7',
    category: 'bank',
    androidPackages: ['mobile.acb.com.vn', 'com.acb'],
    urlSchemes: ['acb', 'acbapp', 'acbone'],
  },
  {
    key: 'vpbank',
    name: 'VPBank NEO',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Việt Nam Thịnh Vượng',
    fullNameEn: 'Vietnam Prosperity Joint Stock Commercial Bank',
    shortLabel: 'VPB',
    brandColor: '#009E49',
    category: 'bank',
    androidPackages: ['com.vnpay.vpbankonline', 'com.vpbank'],
    urlSchemes: ['vpb', 'vpbank', 'vpbankneo'],
  },
  {
    key: 'sacombank',
    name: 'Sacombank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Sài Gòn Thương Tín',
    fullNameEn: 'Saigon Thuong Tin Commercial Joint Stock Bank',
    shortLabel: 'STB',
    brandColor: '#004B87',
    category: 'bank',
    androidPackages: ['com.sacombank.ewallet', 'src.com.sacombank', 'com.sacombank'],
    urlSchemes: ['stb', 'sacombank', 'sacombankpay'],
  },
  {
    key: 'agribank',
    name: 'Agribank',
    fullNameVi: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    fullNameEn: 'Vietnam Bank for Agriculture and Rural Development',
    shortLabel: 'AGRI',
    brandColor: '#991B1B',
    category: 'bank',
    androidPackages: ['com.vnpay.Agribank3g', 'com.agribank'],
    urlSchemes: ['vba', 'agribank', 'agribankplus'],
  },
  {
    key: 'hdbank',
    name: 'HDBank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Phát triển Thành phố Hồ Chí Minh',
    fullNameEn: 'Ho Chi Minh City Development Joint Stock Commercial Bank',
    shortLabel: 'HDB',
    brandColor: '#DC2626',
    category: 'bank',
    androidPackages: ['com.vnpay.hdbank', 'com.hdbank'],
    urlSchemes: ['hdb', 'hdbank'],
  },
  {
    key: 'vib',
    name: 'VIB',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Quốc tế Việt Nam',
    fullNameEn: 'Vietnam International Commercial Joint Stock Bank',
    shortLabel: 'VIB',
    brandColor: '#F59E0B',
    category: 'bank',
    androidPackages: ['com.vib.myvib2', 'com.vib.myvib', 'com.vib'],
    urlSchemes: ['vib', 'myvib', 'myvib2'],
  },
  {
    key: 'shb',
    name: 'SHB',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Sài Gòn - Hà Nội',
    fullNameEn: 'Saigon - Hanoi Commercial Joint Stock Bank',
    shortLabel: 'SHB',
    brandColor: '#F97316',
    category: 'bank',
    androidPackages: ['vn.shb.mbanking', 'com.shb'],
    urlSchemes: ['shb', 'shbmobile'],
  },
  {
    key: 'ocb',
    name: 'OCB OMNI',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Phương Đông',
    fullNameEn: 'Orient Commercial Joint Stock Bank',
    shortLabel: 'OCB',
    brandColor: '#15803D',
    category: 'bank',
    androidPackages: ['vn.com.ocb.awe'],
    urlSchemes: ['ocb', 'ocbomni'],
  },
  {
    key: 'msb',
    name: 'MSB',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Hàng Hải Việt Nam',
    fullNameEn: 'Vietnam Maritime Commercial Joint Stock Bank',
    shortLabel: 'MSB',
    brandColor: '#EA580C',
    category: 'bank',
    androidPackages: ['vn.com.msb.smartBanking'],
    urlSchemes: ['msb', 'msbm', 'msbmbank'],
  },
  {
    key: 'seabank',
    name: 'SeABank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Đông Nam Á',
    fullNameEn: 'Southeast Asia Commercial Joint Stock Bank',
    shortLabel: 'SEA',
    brandColor: '#B91C1C',
    category: 'bank',
    androidPackages: ['vn.com.seabank.mb1', 'com.seabank'],
    urlSchemes: ['seab', 'seabank', 'seamobile'],
  },
  {
    key: 'eximbank',
    name: 'Eximbank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Xuất Nhập khẩu Việt Nam',
    fullNameEn: 'Vietnam Export Import Commercial Joint Stock Bank',
    shortLabel: 'EIB',
    brandColor: '#0369A1',
    category: 'bank',
    androidPackages: ['com.vnpay.eximbank', 'com.eximbank'],
    urlSchemes: ['eib', 'eximbank', 'eximbankedigi'],
  },
  {
    key: 'namabank',
    name: 'Nam A Bank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Nam Á',
    fullNameEn: 'Nam A Commercial Joint Stock Bank',
    shortLabel: 'NAB',
    brandColor: '#CA8A04',
    category: 'bank',
    androidPackages: ['ops.namabank.com.vn', 'com.namabank'],
    urlSchemes: ['nab', 'namabank', 'openbanking'],
  },
  {
    key: 'timo',
    name: 'Timo',
    fullNameVi: 'Ngân hàng số Timo by BVBank',
    fullNameEn: 'Timo Digital Bank by BVBank',
    shortLabel: 'Timo',
    brandColor: '#4F46E5',
    category: 'bank',
    androidPackages: ['io.lifestyle.plus', 'vn.timo.app'],
    urlSchemes: ['timo', 'timoplus'],
  },
  {
    key: 'cake',
    name: 'Cake by VPBank',
    fullNameVi: 'Ngân hàng số Cake by VPBank',
    fullNameEn: 'Cake Digital Bank by VPBank',
    shortLabel: 'CAKE',
    brandColor: '#DB2777',
    category: 'bank',
    androidPackages: ['xyz.be.cake'],
    urlSchemes: ['cake', 'cakebyvpbank'],
  },
] as const;

const PACKAGE_LOOKUP = new Map<string, BankingAppCatalogEntry>();
const KEY_LOOKUP = new Map<string, BankingAppCatalogEntry>();

for (const entry of BANKING_APP_CATALOG) {
  KEY_LOOKUP.set(entry.key, entry);
  for (const pkg of entry.androidPackages) {
    PACKAGE_LOOKUP.set(pkg, entry);
  }
  for (const scheme of entry.urlSchemes) {
    if (!KEY_LOOKUP.has(scheme)) {
      KEY_LOOKUP.set(scheme, entry);
    }
  }
}

export function findBankingAppByKey(keyOrPackage?: string | null): BankingAppCatalogEntry | undefined {
  if (!keyOrPackage) return undefined;
  return KEY_LOOKUP.get(keyOrPackage) ?? PACKAGE_LOOKUP.get(keyOrPackage);
}

const nativeDetector = NativeModules.BankingAppsDetector as NativeBankingAppsDetectorModule | undefined;

const isNativeModuleAvailable = (): boolean => {
  return (
    Platform.OS !== 'web' &&
    Boolean(nativeDetector) &&
    typeof nativeDetector?.getInstalledBankingApps === 'function'
  );
};

function toBankingAppInfo(
  entry: BankingAppCatalogEntry,
  packageName: string,
  iconBase64?: string,
): BankingAppInfo {
  return {
    packageName,
    name: entry.name,
    fullNameVi: entry.fullNameVi,
    fullNameEn: entry.fullNameEn,
    iconBase64,
    key: entry.key,
    category: entry.category,
    brandColor: entry.brandColor,
    shortLabel: entry.shortLabel,
  };
}

async function probeInstalledAppsByScheme(): Promise<BankingAppInfo[]> {
  if (Platform.OS === 'web') {
    return [];
  }

  const checks = BANKING_APP_CATALOG.map(async (entry) => {
    for (const scheme of entry.urlSchemes) {
      try {
        const canOpen = await Linking.canOpenURL(`${scheme}://`);
        if (canOpen) {
          return toBankingAppInfo(entry, scheme);
        }
      } catch {
        // Ignore individual scheme query errors (e.g., restricted Expo Go queries)
      }
    }
    return null;
  });

  const settled = await Promise.allSettled(checks);
  const seenKeys = new Set<string>();
  const detected: BankingAppInfo[] = [];

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled' && outcome.value && !seenKeys.has(outcome.value.key)) {
      seenKeys.add(outcome.value.key);
      detected.push(outcome.value);
    }
  }

  return detected;
}

export const getInstalledBankingApps = async (): Promise<BankingAppInfo[]> => {
  if (Platform.OS === 'web') {
    return [];
  }

  const seenKeys = new Set<string>();
  const combined: BankingAppInfo[] = [];

  if (isNativeModuleAvailable() && nativeDetector) {
    try {
      const rawApps = await nativeDetector.getInstalledBankingApps();
      if (Array.isArray(rawApps)) {
        for (const raw of rawApps) {
          const pkg = raw.packageName ?? raw.key ?? '';
          const catalogEntry = PACKAGE_LOOKUP.get(pkg) ?? KEY_LOOKUP.get(raw.key ?? pkg);
          const resolvedKey = catalogEntry?.key ?? raw.key ?? pkg;

          if (!resolvedKey || seenKeys.has(resolvedKey)) continue;
          seenKeys.add(resolvedKey);

          if (catalogEntry) {
            combined.push(toBankingAppInfo(catalogEntry, pkg, raw.iconBase64));
          } else {
            const label = raw.name || resolvedKey;
            combined.push({
              packageName: pkg,
              name: label,
              fullNameVi: label,
              fullNameEn: label,
              iconBase64: raw.iconBase64,
              key: resolvedKey,
              category: 'bank',
              brandColor: '#F15C22',
              shortLabel: label.slice(0, 4).toUpperCase(),
            });
          }
        }
      }
    } catch {
      // Continue to URL scheme probing
    }
  }

  const schemeApps = await probeInstalledAppsByScheme();
  for (const app of schemeApps) {
    if (!seenKeys.has(app.key)) {
      seenKeys.add(app.key);
      combined.push(app);
    }
  }

  return combined;
};

export const isAvailable = (): boolean => {
  return isNativeModuleAvailable();
};