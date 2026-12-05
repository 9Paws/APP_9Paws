export function formatNumberDots(raw: string | number): string {
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (!digits) return '0';
  const normalized = digits.replace(/^0+(?=\d)/, '');
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatVnd(amount: number): string {
  const isNegative = amount < 0;
  const rounded = Math.round(Math.abs(amount));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}${formatted} ₫`;
}

export function formatCompactVnd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return `${sign}${val}M ₫`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `${sign}${val}k`;
  }
  return `${sign}${Math.round(abs)} ₫`;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatDisplayDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export function formatShortTime(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getMonthRangeLabel(year: number, monthIndex: number): string {
  const monthNum = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const lastDayStr = String(lastDay).padStart(2, '0');
  return `${monthNum}/${year} (01/${monthNum} - ${lastDayStr}/${monthNum})`;
}

export function getFriendlyDateLabel(
  dateKey: string,
  timeStr?: string,
  lang: string = 'vi',
): string {
  const todayKey = toDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toDateKey(yesterday);

  const isEn = lang.startsWith('en');
  let dayPart = formatDisplayDate(dateKey);
  if (dateKey === todayKey) dayPart = isEn ? 'Today' : 'Hôm nay';
  else if (dateKey === yesterdayKey) dayPart = isEn ? 'Yesterday' : 'Hôm qua';

  return timeStr ? `${dayPart}, ${timeStr}` : dayPart;
}

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatMonthName(
  monthIndex: number,
  lang: string = 'vi',
  capitalizeVi = false,
): string {
  const safeIndex = ((monthIndex % 12) + 12) % 12;
  if (lang.startsWith('en')) {
    return EN_MONTHS[safeIndex];
  }
  return `${capitalizeVi ? 'Tháng' : 'tháng'} ${safeIndex + 1}`;
}

export function formatShortMonth(monthIndex: number, lang: string = 'vi'): string {
  const safeIndex = ((monthIndex % 12) + 12) % 12;
  if (lang.startsWith('en')) {
    return EN_MONTHS_SHORT[safeIndex];
  }
  return `T${safeIndex + 1}`;
}

export function formatShortDate(dateStr: string, lang: string = 'vi'): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  if (lang.startsWith('en')) {
    return `${EN_MONTHS_SHORT[parsed.getMonth()]} ${parsed.getDate()}, ${parsed.getFullYear()}`;
  }
  return `${parsed.getDate()} thg ${parsed.getMonth() + 1}, ${parsed.getFullYear()}`;
}

export function formatMonthYear(
  year: number,
  monthIndex: number,
  lang: string = 'vi',
): string {
  if (lang.startsWith('en')) {
    return `${EN_MONTHS[((monthIndex % 12) + 12) % 12]} ${year}`;
  }
  return `Tháng ${monthIndex + 1}, ${year}`;
}

export function isFutureMonth(year: number, monthIndex: number): boolean {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  return year > curYear || (year === curYear && monthIndex > curMonth);
}

export function isAtOrAfterCurrentMonth(year: number, monthIndex: number): boolean {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  return year > curYear || (year === curYear && monthIndex >= curMonth);
}