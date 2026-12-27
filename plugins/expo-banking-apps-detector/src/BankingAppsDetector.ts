import { Linking, NativeModules, Platform } from 'react-native';

export type PaymentSourceCategory = 'bank' | 'wallet';
export type VietQrDeeplinkTier = 'autofill' | 'vietqr_open' | 'custom_open';

export interface BankingAppCatalogEntry {
  key: string;
  name: string;
  fullNameVi: string;
  fullNameEn: string;
  shortLabel: string;
  brandColor: string;
  category: PaymentSourceCategory;
  popularityRank: number;
  vietQrBin?: string;
  vietQrAppId?: string;
  supportsVietQrDeeplink?: boolean;
  deeplinkTier?: VietQrDeeplinkTier;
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
  isInstalled?: boolean;
  popularityRank?: number;
  vietQrBin?: string;
  vietQrAppId?: string;
  supportsVietQrDeeplink?: boolean;
  deeplinkTier?: VietQrDeeplinkTier;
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
    popularityRank: 7,
    vietQrBin: '971025',
    supportsVietQrDeeplink: false,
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
    popularityRank: 12,
    vietQrBin: '971101',
    supportsVietQrDeeplink: false,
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
    popularityRank: 15,
    supportsVietQrDeeplink: false,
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
    popularityRank: 16,
    vietQrBin: '971005',
    supportsVietQrDeeplink: false,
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
    popularityRank: 20,
    supportsVietQrDeeplink: false,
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
    popularityRank: 27,
    vietQrBin: '971011',
    supportsVietQrDeeplink: false,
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
    popularityRank: 41,
    supportsVietQrDeeplink: false,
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
    popularityRank: 40,
    supportsVietQrDeeplink: false,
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
    popularityRank: 39,
    supportsVietQrDeeplink: false,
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
    popularityRank: 1,
    vietQrBin: '970436',
    vietQrAppId: 'vcb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 3,
    vietQrBin: '970407',
    vietQrAppId: 'tcb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 4,
    vietQrBin: '970418',
    vietQrAppId: 'bidv',
    supportsVietQrDeeplink: true,
    deeplinkTier: 'autofill',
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
    popularityRank: 5,
    vietQrBin: '970415',
    vietQrAppId: 'icb',
    supportsVietQrDeeplink: true,
    deeplinkTier: 'autofill',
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
    popularityRank: 2,
    vietQrBin: '970422',
    vietQrAppId: 'mb',
    supportsVietQrDeeplink: true,
    deeplinkTier: 'autofill',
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
    popularityRank: 10,
    vietQrBin: '970423',
    vietQrAppId: 'tpb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 9,
    vietQrBin: '970416',
    vietQrAppId: 'acb',
    supportsVietQrDeeplink: true,
    deeplinkTier: 'autofill',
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
    popularityRank: 8,
    vietQrBin: '970432',
    vietQrAppId: 'vpb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 11,
    vietQrBin: '970403',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'custom_open',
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
    popularityRank: 6,
    vietQrBin: '970405',
    vietQrAppId: 'vba',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 14,
    vietQrBin: '970437',
    vietQrAppId: 'hdb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 13,
    vietQrBin: '970441',
    vietQrAppId: 'vib-2',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 17,
    vietQrBin: '970443',
    vietQrAppId: 'shb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 19,
    vietQrBin: '970448',
    vietQrAppId: 'ocb',
    supportsVietQrDeeplink: true,
    deeplinkTier: 'autofill',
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
    popularityRank: 18,
    vietQrBin: '970426',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'custom_open',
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
    popularityRank: 21,
    vietQrBin: '970440',
    vietQrAppId: 'seab',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['vn.com.seabank.mb1', 'com.seabank'],
    urlSchemes: ['seab', 'seabank', 'seamobile'],
  },
  {
    key: 'lpbank',
    name: 'LPBank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Lộc Phát Việt Nam',
    fullNameEn: 'Fortune Vietnam Joint Stock Commercial Bank',
    shortLabel: 'LPB',
    brandColor: '#D97706',
    category: 'bank',
    popularityRank: 22,
    vietQrBin: '970449',
    vietQrAppId: 'lpb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.lpb.lienviet24h', 'vn.com.lpb.lpbank'],
    urlSchemes: ['lpb', 'lpbank', 'lienviet24h'],
  },
  {
    key: 'eximbank',
    name: 'Eximbank',
    fullNameVi: 'Ngân hàng Thương mại cổ phần Xuất Nhập khẩu Việt Nam',
    fullNameEn: 'Vietnam Export Import Commercial Joint Stock Bank',
    shortLabel: 'EIB',
    brandColor: '#0369A1',
    category: 'bank',
    popularityRank: 23,
    vietQrBin: '970431',
    vietQrAppId: 'eib',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 24,
    vietQrBin: '970428',
    vietQrAppId: 'nab',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 26,
    vietQrBin: '963388',
    vietQrAppId: 'timo',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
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
    popularityRank: 25,
    vietQrBin: '546034',
    vietQrAppId: 'cake',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['xyz.be.cake'],
    urlSchemes: ['cake', 'cakebyvpbank'],
  },
  {
    key: 'shinhan',
    name: 'Shinhan Bank',
    fullNameVi: 'Ngân hàng TNHH MTV Shinhan Việt Nam',
    fullNameEn: 'Shinhan Bank Vietnam',
    shortLabel: 'SHB VN',
    brandColor: '#0046FF',
    category: 'bank',
    popularityRank: 28,
    vietQrBin: '970424',
    vietQrAppId: 'shbvn',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.shinhan.global.vn.bank'],
    urlSchemes: ['shinhan', 'solvn'],
  },
  {
    key: 'pvcombank',
    name: 'PVcomBank',
    fullNameVi: 'Ngân hàng TMCP Đại Chúng Việt Nam',
    fullNameEn: 'Vietnam Public Joint Stock Commercial Bank',
    shortLabel: 'PVCB',
    brandColor: '#EAB308',
    category: 'bank',
    popularityRank: 29,
    vietQrBin: '970412',
    vietQrAppId: 'pvcb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.pvcombank.pvconnect'],
    urlSchemes: ['pvcb', 'pvcombank'],
  },
  {
    key: 'abbank',
    name: 'ABBank',
    fullNameVi: 'Ngân hàng TMCP An Bình',
    fullNameEn: 'An Binh Commercial Joint Stock Bank',
    shortLabel: 'ABB',
    brandColor: '#008B8B',
    category: 'bank',
    popularityRank: 30,
    vietQrBin: '970425',
    vietQrAppId: 'abb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.abbank.abditizen'],
    urlSchemes: ['abb', 'abbank'],
  },
  {
    key: 'bacabank',
    name: 'Bac A Bank',
    fullNameVi: 'Ngân hàng TMCP Bắc Á',
    fullNameEn: 'Bac A Commercial Joint Stock Bank',
    shortLabel: 'BAB',
    brandColor: '#B45309',
    category: 'bank',
    popularityRank: 31,
    vietQrBin: '970409',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'custom_open',
    androidPackages: ['com.bacabank.mobile'],
    urlSchemes: ['bab', 'bacabank'],
  },
  {
    key: 'bvbank',
    name: 'BVBank',
    fullNameVi: 'Ngân hàng TMCP Bản Việt (DigiMi)',
    fullNameEn: 'Viet Capital Commercial Joint Stock Bank',
    shortLabel: 'BVB',
    brandColor: '#2563EB',
    category: 'bank',
    popularityRank: 32,
    vietQrBin: '970454',
    vietQrAppId: 'bvb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['vn.banvietbank.digimi'],
    urlSchemes: ['bvb', 'bvbank', 'digimi'],
  },
  {
    key: 'kienlongbank',
    name: 'KienlongBank',
    fullNameVi: 'Ngân hàng TMCP Kiên Long',
    fullNameEn: 'Kienlong Commercial Joint Stock Bank',
    shortLabel: 'KLB',
    brandColor: '#0D9488',
    category: 'bank',
    popularityRank: 33,
    vietQrBin: '970452',
    vietQrAppId: 'klb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.kienlongbank.klbplus'],
    urlSchemes: ['klb', 'kienlongbank'],
  },
  {
    key: 'ncb',
    name: 'NCB iziMobile',
    fullNameVi: 'Ngân hàng TMCP Quốc Dân',
    fullNameEn: 'National Citizen Commercial Joint Stock Bank',
    shortLabel: 'NCB',
    brandColor: '#1E40AF',
    category: 'bank',
    popularityRank: 34,
    vietQrBin: '970419',
    vietQrAppId: 'ncb',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.ncb.izimobile'],
    urlSchemes: ['ncb', 'izimobile'],
  },
  {
    key: 'vietbank',
    name: 'VietBank',
    fullNameVi: 'Ngân hàng TMCP Việt Nam Thương Tín',
    fullNameEn: 'Vietnam Thuong Tin Commercial Joint Stock Bank',
    shortLabel: 'VBB',
    brandColor: '#047857',
    category: 'bank',
    popularityRank: 35,
    vietQrBin: '970433',
    vietQrAppId: 'vab',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.vietbank.digital'],
    urlSchemes: ['vietbank'],
  },
  {
    key: 'hsbc',
    name: 'HSBC Vietnam',
    fullNameVi: 'Ngân hàng TNHH MTV HSBC (Việt Nam)',
    fullNameEn: 'HSBC Bank (Vietnam) Ltd.',
    shortLabel: 'HSBC',
    brandColor: '#DB0011',
    category: 'bank',
    popularityRank: 36,
    vietQrBin: '458761',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'custom_open',
    androidPackages: ['vn.com.hsbc.hsbcvietnam'],
    urlSchemes: ['hsbc', 'hsbcvn'],
  },
  {
    key: 'uob',
    name: 'UOB TMRW',
    fullNameVi: 'Ngân hàng TNHH MTV United Overseas Bank (Việt Nam)',
    fullNameEn: 'United Overseas Bank (Vietnam)',
    shortLabel: 'UOB',
    brandColor: '#003D7C',
    category: 'bank',
    popularityRank: 37,
    vietQrBin: '970458',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'custom_open',
    androidPackages: ['com.uob.mighty.vn'],
    urlSchemes: ['uob', 'uobtmrw'],
  },
  {
    key: 'wooribank',
    name: 'Woori Bank',
    fullNameVi: 'Ngân hàng TNHH MTV Woori Việt Nam',
    fullNameEn: 'Woori Bank Vietnam',
    shortLabel: 'WVN',
    brandColor: '#0067AC',
    category: 'bank',
    popularityRank: 38,
    vietQrBin: '970457',
    vietQrAppId: 'wvn',
    supportsVietQrDeeplink: false,
    deeplinkTier: 'vietqr_open',
    androidPackages: ['com.wooribank.smart.vn'],
    urlSchemes: ['wooribank', 'wooriwon'],
  },
] as const;

const PACKAGE_LOOKUP = new Map<string, BankingAppCatalogEntry>();
const KEY_LOOKUP = new Map<string, BankingAppCatalogEntry>();
const BIN_LOOKUP = new Map<string, BankingAppCatalogEntry>();

for (const entry of BANKING_APP_CATALOG) {
  KEY_LOOKUP.set(entry.key, entry);
  if (entry.vietQrBin) {
    BIN_LOOKUP.set(entry.vietQrBin, entry);
  }
  for (const pkg of entry.androidPackages) {
    PACKAGE_LOOKUP.set(pkg, entry);
  }
  for (const scheme of entry.urlSchemes) {
    if (!KEY_LOOKUP.has(scheme)) {
      KEY_LOOKUP.set(scheme, entry);
    }
  }
}

export function getVietQrDeeplinkTier(
  app?: Pick<BankingAppCatalogEntry, 'deeplinkTier' | 'supportsVietQrDeeplink' | 'vietQrAppId'> | null,
): VietQrDeeplinkTier {
  if (!app) return 'custom_open';
  if (app.deeplinkTier) return app.deeplinkTier;
  if (app.supportsVietQrDeeplink) return 'autofill';
  if (app.vietQrAppId) return 'vietqr_open';
  return 'custom_open';
}

export function supportsVietQrAutofill(
  app?: Pick<BankingAppCatalogEntry, 'deeplinkTier' | 'supportsVietQrDeeplink' | 'vietQrAppId'> | null,
): boolean {
  return getVietQrDeeplinkTier(app) === 'autofill';
}

export function supportsVietQrDeeplink(
  app?: Pick<BankingAppCatalogEntry, 'deeplinkTier' | 'supportsVietQrDeeplink' | 'vietQrAppId'> | null,
): boolean {
  return supportsVietQrAutofill(app);
}

export function hasVietQrBin(
  app?: Pick<BankingAppCatalogEntry, 'vietQrBin'> | null,
): boolean {
  return Boolean(app?.vietQrBin && /^\d{6}$/.test(app.vietQrBin.trim()));
}

export function findBankingAppByKey(keyOrPackage?: string | null): BankingAppCatalogEntry | undefined {
  if (!keyOrPackage) return undefined;
  const trimmed = keyOrPackage.trim();
  if (!trimmed) return undefined;
  const direct = KEY_LOOKUP.get(trimmed) ?? PACKAGE_LOOKUP.get(trimmed);
  if (direct) return direct;

  const lower = trimmed.toLowerCase();
  const lowerMatch = KEY_LOOKUP.get(lower) ?? PACKAGE_LOOKUP.get(lower);
  if (lowerMatch) return lowerMatch;

  return BANKING_APP_CATALOG.find(
    (entry) =>
      entry.name.toLowerCase() === lower ||
      entry.shortLabel.toLowerCase() === lower,
  );
}

export function findBankingAppByBin(bin?: string | null): BankingAppCatalogEntry | undefined {
  if (!bin) return undefined;
  return BIN_LOOKUP.get(bin.trim());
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
  isInstalled = false,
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
    isInstalled,
    popularityRank: entry.popularityRank,
    vietQrBin: entry.vietQrBin,
    vietQrAppId: entry.vietQrAppId,
    supportsVietQrDeeplink: getVietQrDeeplinkTier(entry) === 'autofill',
    deeplinkTier: getVietQrDeeplinkTier(entry),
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
          return toBankingAppInfo(entry, scheme, undefined, true);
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
            combined.push(toBankingAppInfo(catalogEntry, pkg, raw.iconBase64, true));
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
              isInstalled: true,
              popularityRank: 999,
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

  return combined.sort(
    (a, b) => (a.popularityRank ?? 999) - (b.popularityRank ?? 999),
  );
};

export function getAllBankingAppsSorted(installedApps: BankingAppInfo[]): BankingAppInfo[] {
  const installedMap = new Map<string, BankingAppInfo>();
  for (const app of installedApps) {
    installedMap.set(app.key, app);
  }

  const result: BankingAppInfo[] = [];
  const catalogKeys = new Set<string>();

  for (const entry of BANKING_APP_CATALOG) {
    catalogKeys.add(entry.key);
    const installed = installedMap.get(entry.key);
    result.push(
      toBankingAppInfo(
        entry,
        installed?.packageName ?? entry.androidPackages[0] ?? entry.urlSchemes[0] ?? entry.key,
        installed?.iconBase64,
        Boolean(installed),
      ),
    );
  }

  for (const app of installedApps) {
    if (!catalogKeys.has(app.key)) {
      result.push({ ...app, isInstalled: true });
    }
  }

  return result.sort((a, b) => {
    const installedDiff = Number(Boolean(b.isInstalled)) - Number(Boolean(a.isInstalled));
    if (installedDiff !== 0) return installedDiff;
    return (a.popularityRank ?? 999) - (b.popularityRank ?? 999);
  });
}

export const isAvailable = (): boolean => {
  return isNativeModuleAvailable();
};