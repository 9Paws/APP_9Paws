import { formatShortTime, formatVnd, toDateKey } from '@/lib/format';
import type {
  BudgetItem,
  CategoryItem,
  TransactionItem,
  TransactionKind,
} from '@/stores/finance.store';
import type { WalletItem } from '@/stores/settings.store';

export interface ExtractedTransaction {
  type: TransactionKind;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  title: string;
  amount: number;
  walletName: string;
  dateKey: string;
  time: string;
}

export interface MiuMiuActionLink {
  label: string;
  route: '/(tabs)/split' | '/budget' | '/(tabs)/profile' | '/(tabs)/history';
}

export interface MiuMiuReply {
  text: string;
  extracted?: ExtractedTransaction;
  action?: MiuMiuActionLink;
  followUpSuggestions?: string[];
}

export interface MiuMiuContext {
  transactions: TransactionItem[];
  categories: CategoryItem[];
  budgets: BudgetItem[];
  wallets: WalletItem[];
  lang: string;
  userName?: string;
  unassignedWalletLabel: string;
  actionLabels: {
    split: string;
    budget: string;
    wallet: string;
    history: string;
  };
}

function parseAmount(text: string): number | null {
  const normalized = text.toLowerCase().replace(/,/g, '.');
  const mMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:tr|triệu|million|mil|m)\b/);
  if (mMatch) {
    return Math.round(Number.parseFloat(mMatch[1]) * 1_000_000);
  }
  const kMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:k|nghìn|ngàn|thousand)\b/);
  if (kMatch) {
    return Math.round(Number.parseFloat(kMatch[1]) * 1_000);
  }
  const groupedMatch = normalized.match(/(\d{1,3}(?:\.\d{3})+)\s*(?:đ|vnd|d|dong)?\b/);
  if (groupedMatch) {
    return Number.parseInt(groupedMatch[1].replace(/\./g, ''), 10);
  }
  const explicitCurrencyMatch = normalized.match(/(\d{3,9})\s*(?:đ|vnd|dong)\b/);
  if (explicitCurrencyMatch) {
    return Number.parseInt(explicitCurrencyMatch[1], 10);
  }
  const plainLargeMatch = normalized.match(/\b(\d{4,9})\b/);
  if (plainLargeMatch) {
    return Number.parseInt(plainLargeMatch[1], 10);
  }
  return null;
}

function extractDateAndTime(text: string): { dateKey: string; time: string } {
  const lower = text.toLowerCase();
  const now = new Date();
  const targetDate = new Date(now);
  if (lower.includes('hôm qua') || lower.includes('yesterday')) {
    targetDate.setDate(targetDate.getDate() - 1);
  }

  let time = formatShortTime(now);
  if (lower.includes('sáng') || lower.includes('breakfast') || lower.includes('morning')) {
    time = '08:30';
  } else if (lower.includes('trưa') || lower.includes('lunch')) {
    time = '12:15';
  } else if (lower.includes('tối') || lower.includes('dinner') || lower.includes('tonight')) {
    time = '19:00';
  }

  return { dateKey: toDateKey(targetDate), time };
}

const WALLET_ALIASES: readonly [string[], string][] = [
  [['vcb', 'vietcombank'], 'vietcombank'],
  [['tcb', 'techcombank'], 'techcombank'],
  [['mb', 'mbbank', 'mb bank'], 'mb'],
  [['acb'], 'acb'],
  [['tpb', 'tpbank'], 'tpbank'],
  [['bidv'], 'bidv'],
  [['vib'], 'vib'],
  [['vpbank', 'vp'], 'vpbank'],
  [['momo'], 'momo'],
  [['zalopay', 'zalo pay'], 'zalopay'],
];

function detectWallet(
  text: string,
  wallets: WalletItem[],
  unassignedWalletLabel: string,
): { walletName: string; matchedToken?: string } {
  const lower = text.toLowerCase();

  for (const w of wallets) {
    const wLower = w.name.toLowerCase();
    if (lower.includes(wLower)) {
      return { walletName: w.name, matchedToken: w.name };
    }
  }

  if (lower.includes('tiền mặt') || lower.includes('tien mat') || lower.includes('cash')) {
    const cashWallet = wallets.find((w) => w.type === 'cash');
    if (cashWallet) {
      return { walletName: cashWallet.name, matchedToken: 'cash' };
    }
  }

  for (const [aliases, targetKey] of WALLET_ALIASES) {
    const hit = aliases.find((a) => lower.includes(a));
    if (hit) {
      const matched = wallets.find((w) => w.name.toLowerCase().includes(targetKey));
      if (matched) {
        return { walletName: matched.name, matchedToken: hit };
      }
    }
  }

  const defaultWallet = wallets.find((w) => w.isDefault) ?? wallets[0];
  return { walletName: defaultWallet?.name ?? unassignedWalletLabel };
}

const KEYWORD_CATEGORY_MAP: readonly [readonly string[], string][] = [
  [['cà phê', 'cafe', 'coffee', 'trà sữa', 'milk tea', 'boba', 'latte', 'espresso', 'matcha'], 'exp-coffee'],
  [['bún', 'phở', 'pho', 'cơm', 'ăn', 'bánh', 'lẩu', 'nhậu', 'uống', 'lunch', 'dinner', 'breakfast', 'food', 'meal', 'restaurant', 'pizza', 'burger', 'noodle', 'snack'], 'exp-food'],
  [['grab', 'xăng', 'xe', 'taxi', 'vé', 'đi lại', 'uber', 'bus', 'train', 'flight', 'gas', 'fuel', 'parking', 'transport'], 'exp-transport'],
  [['quần', 'áo', 'giày', 'váy', 'clothes', 'shirt', 'shoes', 'jacket', 'fashion'], 'exp-clothes'],
  [['mua', 'shopee', 'lazada', 'tiki', 'shopping', 'buy', 'bought', 'mall', 'store', 'grocery', 'supermarket'], 'exp-shopping'],
  [['sách', 'học', 'khóa học', 'trường', 'book', 'course', 'tuition', 'study', 'school', 'class'], 'exp-education'],
  [['thuốc', 'khám', 'bệnh', 'y tế', 'doctor', 'medicine', 'pharmacy', 'hospital', 'clinic', 'health'], 'exp-health'],
  [['phim', 'game', 'karaoke', 'giải trí', 'movie', 'cinema', 'concert', 'netflix', 'spotify'], 'exp-entertainment'],
  [['điện', 'nước', 'internet', 'wifi', 'hóa đơn', 'tiền nhà', 'thuê nhà', 'electric', 'water', 'bill', 'rent', 'utility'], 'exp-bills'],
  [['điện thoại', 'nạp thẻ', '4g', '5g', 'phone', 'sim', 'mobile plan'], 'exp-phone'],
  [['làm đẹp', 'tóc', 'spa', 'skincare', 'salon', 'haircut', 'beauty'], 'exp-beauty'],
  [['thể thao', 'gym', 'bóng', 'yoga', 'sport', 'fitness'], 'exp-sport'],
  [['giao lưu', 'tiệc', 'sinh nhật', 'party', 'gift', 'wedding'], 'exp-social'],
  [['gia đình', 'bố mẹ', 'home', 'family'], 'exp-home'],
  [['tiết kiệm', 'quỹ', 'saving', 'savings'], 'exp-savings'],
  [['lương', 'salary', 'paycheck', 'wage'], 'inc-salary'],
  [['thưởng', 'kpi', 'bonus'], 'inc-bonus'],
  [['freelance', 'làm thêm', 'side hustle', 'part-time'], 'inc-freelance'],
  [['đầu tư', 'cổ phiếu', 'chứng khoán', 'invest', 'dividend', 'profit'], 'inc-invest'],
  [['thu nợ', 'trả nợ', 'hoàn tiền', 'repay', 'reimburse', 'refund', 'owe'], 'inc-debt-collect'],
  [['tiền lãi', 'lãi suất', 'interest'], 'inc-interest'],
  [['quà tặng', 'lì xì', 'present'], 'inc-gift'],
];

function detectCategory(
  text: string,
  type: TransactionKind,
  categories: CategoryItem[],
): CategoryItem {
  const lower = text.toLowerCase();
  const candidates = categories.filter((c) => c.type === type);

  for (const [keywords, targetId] of KEYWORD_CATEGORY_MAP) {
    if (keywords.some((kw) => lower.includes(kw))) {
      const matched = candidates.find((c) => c.id === targetId);
      if (matched) return matched;
    }
  }

  return candidates[0] ?? categories[0];
}

function extractTitle(text: string, isEn: boolean, matchedWalletToken?: string): string {
  let cleaned = text
    .replace(/\b(nha miu miu|miu miu|mình vừa|vừa mới|hôm nay|hôm qua|thanh toán bằng thẻ|thanh toán bằng ví|thanh toán|bằng ví|bằng thẻ|ví tiền mặt|tiền mặt)\b/gi, '')
    .replace(/\b(i spent|spent|paid for|paid|bought|received|got|today|yesterday|using|with|from|via|wallet|cash)\b/gi, '')
    .replace(/\d+(?:[.,]\d+)?\s*(?:k|tr|triệu|nghìn|ngàn|million|mil|thousand|m|đ|vnd|dong)\b/gi, '')
    .replace(/\b\d{4,9}\b/g, '');

  if (matchedWalletToken) {
    const escaped = matchedWalletToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '');
  }

  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (!cleaned) return isEn ? 'New transaction' : 'Giao dịch mới';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function includesAny(text: string, terms: readonly string[]): boolean {
  return terms.some((term) => text.includes(term));
}

export function generateMiuMiuReply(
  input: string,
  ctx: MiuMiuContext,
): MiuMiuReply {
  const {
    transactions,
    categories,
    budgets,
    wallets,
    lang,
    userName,
    unassignedWalletLabel,
    actionLabels,
  } = ctx;

  const isEn = lang.startsWith('en');
  const lower = input.toLowerCase().trim();
  const parsedAmount = parseAmount(input);
  const greetingName = userName ? (isEn ? `, ${userName}` : ` ${userName}`) : '';

  // 1. Greeting / Identity / Thanks
  if (
    !parsedAmount &&
    includesAny(lower, [
      'xin chào',
      'chào miu',
      'hello',
      'hey',
      'good morning',
      'good afternoon',
      'good evening',
      'bạn là ai',
      'who are you',
      'what can you do',
      'làm được gì',
      'help',
      'giúp',
      'cảm ơn',
      'thank',
    ]) ||
    lower === 'hi' ||
    lower === 'chào' ||
    lower === 'alo'
  ) {
    if (includesAny(lower, ['cảm ơn', 'thank'])) {
      return {
        text: isEn
          ? `You're very welcome${greetingName}! Miu Miu is always happy to help keep your finances cozy and clear. 🐾`
          : `Không có gì đâu${greetingName}! Miu Miu luôn sẵn sàng đồng hành giúp sổ tay của bạn gọn gàng mỗi ngày nha. 🐾`,
        followUpSuggestions: isEn
          ? ['Weekly spending summary', 'Check my budgets']
          : ['Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
      };
    }

    return {
      text: isEn
        ? `Hi${greetingName}! I'm Miu Miu, your personal finance buddy. You can tell me things like "Lunch pho 55k" to log expenses, ask for your weekly summary, check budgets, or split a group bill! ✨`
        : `Chào${greetingName}! Miu Miu đây ✨ Bạn có thể nhắn tự nhiên như "Ăn trưa bún bò 55k" để Miu ghi sổ, hỏi tổng kết tuần/tháng, kiểm tra ngân sách hoặc nhờ chia tiền nhóm nhé!`,
      followUpSuggestions: isEn
        ? ['Lunch pho 55k', 'Weekly spending summary', 'Check my budgets']
        : ['Ăn trưa bún bò 55k', 'Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
    };
  }

  // 2. Wallet / Balance inquiry
  if (
    !parsedAmount &&
    includesAny(lower, [
      'số dư',
      'còn bao nhiêu',
      'ví của tôi',
      'nguồn tiền',
      'balance',
      'my wallet',
      'wallets',
      'payment source',
      'how much money',
    ])
  ) {
    if (wallets.length === 0) {
      return {
        text: isEn
          ? `You haven't added any payment sources yet${greetingName}. Add your cash, bank account, or e-wallet so Miu Miu can track your live balance!`
          : `Bạn chưa thêm nguồn tiền nào${greetingName} ơi. Hãy thêm tiền mặt, ngân hàng hoặc ví điện tử để Miu Miu theo dõi số dư chính xác cho bạn nhé!`,
        action: { label: actionLabels.wallet, route: '/(tabs)/profile' },
        followUpSuggestions: isEn
          ? ['Lunch pho 55k', 'Saving tips']
          : ['Ăn trưa bún bò 55k', 'Mẹo tiết kiệm'],
      };
    }

    const total = wallets.reduce((sum, w) => sum + w.balance, 0);
    const lines = wallets
      .slice(0, 5)
      .map((w) => `• ${w.name}: ${formatVnd(w.balance)}`)
      .join('\n');

    return {
      text: isEn
        ? `Here are your current payment sources (Total: ${formatVnd(total)}):\n${lines}`
        : `Các nguồn tiền hiện tại của bạn (Tổng: ${formatVnd(total)}):\n${lines}`,
      followUpSuggestions: isEn
        ? ['Weekly spending summary', 'Check my budgets']
        : ['Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
    };
  }

  // 3. Group Bill Split
  if (
    includesAny(lower, [
      'chia tiền',
      'chia bill',
      'chia hóa đơn',
      'đi ăn nhóm',
      'split',
      'group bill',
      'per person',
    ])
  ) {
    const peopleMatch = lower.match(/(\d+)\s*(?:người|bạn|people|persons|friends|pax)/);
    const forMatch = lower.match(/\bfor\s+(\d+)\b/);
    const rawPeople = peopleMatch?.[1] ?? forMatch?.[1];
    const peopleCount = rawPeople ? Math.max(2, Number.parseInt(rawPeople, 10)) : null;

    if (parsedAmount && parsedAmount > 0) {
      const count = peopleCount ?? 4;
      const perPerson = Math.round(parsedAmount / count);
      return {
        text: isEn
          ? `For a ${formatVnd(parsedAmount)} bill split equally among ${count} people, each person pays ${formatVnd(perPerson)}. You can open Group Split Bill to create a VietQR settlement link!`
          : `Với hóa đơn ${formatVnd(parsedAmount)} chia đều cho ${count} người, mỗi người góp ${formatVnd(perPerson)} nhé! Bạn có thể mở mục Chia tiền nhóm để tạo mã VietQR thu hộ nhanh.`,
        action: { label: actionLabels.split, route: '/(tabs)/split' },
        followUpSuggestions: isEn
          ? ['Weekly spending summary', 'Check my budgets']
          : ['Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
      };
    }

    return {
      text: isEn
        ? `I'd love to help split the bill! Tell me the total amount and group size (e.g., "Split 600k dinner for 4 people"), or jump straight into Group Split Bill below.`
        : `Miu Miu sẵn sàng chia giúp bạn! Hãy nhắn tổng tiền và số người (ví dụ: "Chia bill 600k cho 4 người"), hoặc mở ngay mục Chia tiền nhóm bên dưới nhé.`,
      action: { label: actionLabels.split, route: '/(tabs)/split' },
    };
  }

  // 4. Budget & Alerts
  if (
    !parsedAmount &&
    includesAny(lower, [
      'ngân sách',
      'cảnh báo',
      'hạn mức',
      'budget',
      'budgets',
      'limit',
      'alert',
      'overspend',
    ])
  ) {
    if (budgets.length === 0) {
      return {
        text: isEn
          ? `You haven't set up any monthly budgets yet. Setting a Total Budget or category limits helps Miu Miu alert you before overspending!`
          : `Bạn chưa thiết lập hạn mức ngân sách nào cho tháng này. Đặt Tổng ngân sách hoặc ngân sách theo danh mục sẽ giúp Miu Miu cảnh báo kịp thời khi chi tiêu gần chạm ngưỡng nhé!`,
        action: { label: actionLabels.budget, route: '/budget' },
        followUpSuggestions: isEn
          ? ['Weekly spending summary', 'Saving tips']
          : ['Tổng kết chi tiêu tuần này', 'Mẹo tiết kiệm'],
      };
    }

    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && tx.date.startsWith(prefix),
    );
    const totalSpent = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);

    const totalBudget = budgets.find((b) => b.categoryId === null);
    const categoryBudgets = budgets.filter((b) => b.categoryId !== null);
    const lines: string[] = [];

    if (totalBudget) {
      const pct = Math.round((totalSpent / totalBudget.limit) * 100);
      const rem = totalBudget.limit - totalSpent;
      lines.push(
        isEn
          ? `• Total Budget: ${formatVnd(totalSpent)} / ${formatVnd(totalBudget.limit)} (${pct}% — ${rem >= 0 ? `${formatVnd(rem)} left` : `over by ${formatVnd(Math.abs(rem))}`})`
          : `• Tổng ngân sách: ${formatVnd(totalSpent)} / ${formatVnd(totalBudget.limit)} (${pct}% — ${rem >= 0 ? `còn ${formatVnd(rem)}` : `vượt ${formatVnd(Math.abs(rem))}`})`,
      );
    }

    for (const cb of categoryBudgets.slice(0, 3)) {
      const catSpent = monthExpenses
        .filter((tx) => tx.categoryId === cb.categoryId)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const pct = Math.round((catSpent / cb.limit) * 100);
      const rem = cb.limit - catSpent;
      lines.push(
        isEn
          ? `• ${cb.title}: ${formatVnd(catSpent)} / ${formatVnd(cb.limit)} (${pct}% — ${rem >= 0 ? `${formatVnd(rem)} left` : `over by ${formatVnd(Math.abs(rem))}`})`
          : `• ${cb.title}: ${formatVnd(catSpent)} / ${formatVnd(cb.limit)} (${pct}% — ${rem >= 0 ? `còn ${formatVnd(rem)}` : `vượt ${formatVnd(Math.abs(rem))}`})`,
      );
    }

    return {
      text: isEn
        ? `Here is your budget status for this month:\n${lines.join('\n')}`
        : `Tình hình ngân sách tháng này của bạn:\n${lines.join('\n')}`,
      action: { label: actionLabels.budget, route: '/budget' },
      followUpSuggestions: isEn
        ? ['Weekly spending summary', 'Saving tips']
        : ['Tổng kết chi tiêu tuần này', 'Mẹo tiết kiệm'],
    };
  }

  // 5. Spending / Income Summary
  if (
    !parsedAmount &&
    includesAny(lower, [
      'tổng kết',
      'thống kê',
      'báo cáo',
      'tuần này',
      'tháng này',
      'hôm nay',
      'chi tiêu',
      'summary',
      'report',
      'spending',
      'this week',
      'this month',
      'today',
      'overview',
    ])
  ) {
    const now = new Date();
    const isMonthScope = lower.includes('tháng') || lower.includes('month');
    const isTodayScope = lower.includes('hôm nay') || lower.includes('today');

    const todayKey = toDateKey(now);
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoKey = toDateKey(weekAgo);

    const scoped = transactions.filter((tx) => {
      if (isTodayScope) return tx.date === todayKey;
      if (isMonthScope) return tx.date.startsWith(monthPrefix);
      return tx.date >= weekAgoKey;
    });

    if (scoped.length === 0) {
      const periodEn = isTodayScope ? 'today' : isMonthScope ? 'this month' : 'the last 7 days';
      const periodVi = isTodayScope ? 'hôm nay' : isMonthScope ? 'tháng này' : '7 ngày qua';
      return {
        text: isEn
          ? `No transactions recorded for ${periodEn} yet. Tell me what you spent (e.g., "Coffee 45k") and I'll log it right away!`
          : `Chưa có giao dịch nào được ghi trong ${periodVi}. Nhắn thử cho Miu ví dụ "Cà phê sáng 35k" để bắt đầu ghi sổ nhé!`,
        followUpSuggestions: isEn
          ? ['Coffee 45k', 'Lunch pho 55k']
          : ['Cà phê sáng 35k', 'Ăn trưa bún bò 55k'],
      };
    }

    let totalExpense = 0;
    let totalIncome = 0;
    const catTotals = new Map<string, number>();

    for (const tx of scoped) {
      if (tx.type === 'expense') {
        totalExpense += tx.amount;
        catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + tx.amount);
      } else {
        totalIncome += tx.amount;
      }
    }

    let topCatLine = '';
    if (catTotals.size > 0) {
      const [topCatId, topCatAmount] = Array.from(catTotals.entries()).sort(
        (a, b) => b[1] - a[1],
      )[0];
      const catName = categories.find((c) => c.id === topCatId)?.name ?? topCatId;
      topCatLine = isEn
        ? `\n• Top category: ${catName} (${formatVnd(topCatAmount)})`
        : `\n• Chi nhiều nhất: ${catName} (${formatVnd(topCatAmount)})`;
    }

    const periodLabelEn = isTodayScope
      ? "today's"
      : isMonthScope
        ? "this month's"
        : 'your last 7 days';
    const periodLabelVi = isTodayScope
      ? 'hôm nay'
      : isMonthScope
        ? 'tháng này'
        : '7 ngày gần nhất';

    return {
      text: isEn
        ? `Summary for ${periodLabelEn} (${scoped.length} transactions):\n• Expenses: ${formatVnd(totalExpense)}\n• Income: ${formatVnd(totalIncome)}${topCatLine}`
        : `Tổng kết ${periodLabelVi} (${scoped.length} giao dịch):\n• Chi tiêu: ${formatVnd(totalExpense)}\n• Thu nhập: ${formatVnd(totalIncome)}${topCatLine}`,
      action: { label: actionLabels.history, route: '/(tabs)/history' },
      followUpSuggestions: isEn
        ? ['Check my budgets', 'Split 600k dinner for 4 people']
        : ['Kiểm tra ngân sách tháng này', 'Chia bill 600k cho 4 người'],
    };
  }

  // 6. Saving Tips / Advice
  if (
    !parsedAmount &&
    includesAny(lower, ['tiết kiệm', 'lời khuyên', 'tư vấn', 'mẹo', 'saving', 'save money', 'advice', 'tips'])
  ) {
    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthTxs = transactions.filter((tx) => tx.date.startsWith(prefix));
    const income = monthTxs
      .filter((tx) => tx.type === 'income')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expense = monthTxs
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);

    if (income > 0) {
      const saveRate = Math.round(((income - expense) / income) * 100);
      return {
        text: isEn
          ? `This month you've saved ${saveRate}% of your income (${formatVnd(Math.max(0, income - expense))}). Aiming for 20% savings (50/30/20 rule) keeps your financial cushion healthy!`
          : `Tháng này bạn đang giữ lại khoảng ${saveRate}% thu nhập (${formatVnd(Math.max(0, income - expense))}). Mục tiêu 20% tiết kiệm theo quy tắc 50/30/20 sẽ giúp quỹ dự phòng của bạn luôn vững vàng nhé!`,
        followUpSuggestions: isEn
          ? ['Check my budgets', 'Weekly spending summary']
          : ['Kiểm tra ngân sách tháng này', 'Tổng kết chi tiêu tuần này'],
      };
    }

    return {
      text: isEn
        ? `Quick saving tip from Miu Miu: try the 50/30/20 rule (50% needs, 30% wants, 20% savings) and log small daily purchases right when they happen — awareness alone cuts impulse spending by 15–20%! ✨`
        : `Mẹo nhỏ từ Miu Miu: hãy thử quy tắc 50/30/20 (50% thiết yếu, 30% cá nhân, 20% tiết kiệm) và ghi chép ngay các khoản nhỏ hằng ngày — thói quen này giúp giảm đáng kể chi tiêu ngẫu hứng đấy! ✨`,
      followUpSuggestions: isEn
        ? ['Set up budgets', 'Lunch pho 55k']
        : ['Kiểm tra ngân sách tháng này', 'Ăn trưa bún bò 55k'],
    };
  }

  // 7. Natural Transaction Extraction
  if (parsedAmount && parsedAmount > 0) {
    const isIncome = includesAny(lower, [
      'lương',
      'thưởng',
      'thu nhập',
      'nhận tiền',
      'thu nợ',
      'hoàn tiền',
      'salary',
      'bonus',
      'income',
      'received',
      'freelance',
      'refund',
      'earned',
    ]);
    const type: TransactionKind = isIncome ? 'income' : 'expense';
    const cat = detectCategory(input, type, categories);
    const { walletName, matchedToken } = detectWallet(
      input,
      wallets,
      unassignedWalletLabel,
    );
    const { dateKey, time } = extractDateAndTime(input);
    const title = extractTitle(input, isEn, matchedToken);

    return {
      text: isEn
        ? `Got it! I've prepared this ${type === 'income' ? 'income' : 'expense'} entry (${formatVnd(parsedAmount)} for "${title}"). Please review and confirm below ✨`
        : `Miu Miu đã bóc tách xong khoản ${type === 'income' ? 'thu' : 'chi'} (${formatVnd(parsedAmount)} • "${title}"). Bạn kiểm tra lại rồi bấm lưu nhé ✨`,
      extracted: {
        type,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryIcon: cat.icon,
        categoryColor: cat.color,
        title,
        amount: parsedAmount,
        walletName,
        dateKey,
        time,
      },
      followUpSuggestions: isEn
        ? ['Weekly spending summary', 'Check my budgets']
        : ['Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
    };
  }

  // 8. Natural Conversational Fallback
  return {
    text: isEn
      ? `Miu Miu is listening! Try telling me an expense or income naturally (e.g., "Lunch pho 55k" or "Salary 15m"), or ask for your weekly summary, wallet balance, budgets, or group bill split. 🐾`
      : `Miu Miu nghe đây! Bạn cứ nhắn tự nhiên như "Ăn trưa bún bò 55k" hoặc "Nhận lương 15tr" để Miu ghi sổ, hoặc hỏi về tổng kết tuần, số dư ví, ngân sách và chia bill nhóm nhé 🐾`,
    followUpSuggestions: isEn
      ? ['Lunch pho 55k', 'Weekly spending summary', 'Check my budgets']
      : ['Ăn trưa bún bò 55k', 'Tổng kết chi tiêu tuần này', 'Kiểm tra ngân sách tháng này'],
  };
}
