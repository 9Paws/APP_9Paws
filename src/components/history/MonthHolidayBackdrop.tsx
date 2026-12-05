import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

interface MonthHolidayThemeEntry {
  name: string;
  nameEn: string;
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  holidayDays: readonly number[];
  motif: 'star' | 'blossom' | 'lotus' | 'sun' | 'pine';
}

export interface MonthHolidayTheme {
  name: string;
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  holidayDays: readonly number[];
  motif: 'star' | 'blossom' | 'lotus' | 'sun' | 'pine';
}

const MONTH_THEMES: readonly MonthHolidayThemeEntry[] = [
  // Tháng 1
  {
    name: 'Tết Dương Lịch • 01/01',
    nameEn: "New Year's Day • Jan 1",
    accentColor: '#EA580C',
    badgeBg: '#FFF3E6',
    badgeBorder: '#FED7AA',
    holidayDays: [1],
    motif: 'blossom',
  },
  // Tháng 2
  {
    name: 'Tết Nguyên Đán',
    nameEn: 'Lunar New Year (Tết)',
    accentColor: '#DC2626',
    badgeBg: '#FEF2F2',
    badgeBorder: '#FECACA',
    holidayDays: [1, 2, 3],
    motif: 'blossom',
  },
  // Tháng 3
  {
    name: 'Quốc tế Phụ nữ • 08/03',
    nameEn: "International Women's Day • Mar 8",
    accentColor: '#DB2777',
    badgeBg: '#FDF2F8',
    badgeBorder: '#FBCFE8',
    holidayDays: [8],
    motif: 'lotus',
  },
  // Tháng 4
  {
    name: 'Giải phóng miền Nam • 30/04',
    nameEn: 'Reunification Day • Apr 30',
    accentColor: '#DC2626',
    badgeBg: '#FEF2F2',
    badgeBorder: '#FECACA',
    holidayDays: [30],
    motif: 'star',
  },
  // Tháng 5
  {
    name: 'Quốc tế Lao động • 01/05',
    nameEn: "International Workers' Day • May 1",
    accentColor: '#D97706',
    badgeBg: '#FFFBEB',
    badgeBorder: '#FDE68A',
    holidayDays: [1, 19],
    motif: 'lotus',
  },
  // Tháng 6
  {
    name: 'Quốc tế Thiếu nhi • 01/06',
    nameEn: "Children's Day • Jun 1",
    accentColor: '#0284C7',
    badgeBg: '#F0F9FF',
    badgeBorder: '#BAE6FD',
    holidayDays: [1],
    motif: 'sun',
  },
  // Tháng 7
  {
    name: 'Mùa hè rực rỡ',
    nameEn: 'Sunny Summer',
    accentColor: '#0EA5E9',
    badgeBg: '#F0F9FF',
    badgeBorder: '#BAE6FD',
    holidayDays: [27],
    motif: 'sun',
  },
  // Tháng 8
  {
    name: 'Cách mạng Tháng Tám • 19/08',
    nameEn: 'August Revolution • Aug 19',
    accentColor: '#E11D48',
    badgeBg: '#FFF1F2',
    badgeBorder: '#FECDD3',
    holidayDays: [19],
    motif: 'star',
  },
  // Tháng 9
  {
    name: 'Quốc khánh Việt Nam • 02/09',
    nameEn: 'Vietnam National Day • Sep 2',
    accentColor: '#DC2626',
    badgeBg: '#FEF2F2',
    badgeBorder: '#FECACA',
    holidayDays: [2],
    motif: 'star',
  },
  // Tháng 10
  {
    name: 'Phụ nữ Việt Nam • 20/10',
    nameEn: "Vietnamese Women's Day • Oct 20",
    accentColor: '#EC4899',
    badgeBg: '#FDF2F8',
    badgeBorder: '#FBCFE8',
    holidayDays: [20],
    motif: 'lotus',
  },
  // Tháng 11
  {
    name: 'Nhà giáo Việt Nam • 20/11',
    nameEn: "Teachers' Day • Nov 20",
    accentColor: '#7C3AED',
    badgeBg: '#F5F3FF',
    badgeBorder: '#DDD6FE',
    holidayDays: [20],
    motif: 'blossom',
  },
  // Tháng 12
  {
    name: 'Giáng sinh & Cuối năm • 25/12',
    nameEn: 'Christmas & Year-End • Dec 25',
    accentColor: '#059669',
    badgeBg: '#ECFDF5',
    badgeBorder: '#A7F3D0',
    holidayDays: [24, 25, 31],
    motif: 'pine',
  },
] as const;

export function getMonthHolidayTheme(
  monthIndex: number,
  lang: string = 'vi',
): MonthHolidayTheme {
  const safeIndex = ((monthIndex % 12) + 12) % 12;
  const entry = MONTH_THEMES[safeIndex];
  return {
    name: lang.startsWith('en') ? entry.nameEn : entry.name,
    accentColor: entry.accentColor,
    badgeBg: entry.badgeBg,
    badgeBorder: entry.badgeBorder,
    holidayDays: entry.holidayDays,
    motif: entry.motif,
  };
}

export const MonthHolidayBackdrop = React.memo(function MonthHolidayBackdrop({
  monthIndex,
}: {
  monthIndex: number;
}) {
  const theme = getMonthHolidayTheme(monthIndex);

  return (
    <View style={[StyleSheet.absoluteFill, styles.backdrop]} pointerEvents="none">
      {theme.motif === 'star' ? (
        <Svg width={210} height={210} viewBox="0 0 200 200" style={{ opacity: 0.1 }}>
          <Circle cx={100} cy={100} r={86} fill={theme.accentColor} fillOpacity={0.25} />
          <Polygon
            points="100,26 121,78 177,80 133,115 148,168 100,137 52,168 67,115 23,80 79,78"
            fill="#F59E0B"
          />
        </Svg>
      ) : null}

      {theme.motif === 'blossom' ? (
        <Svg width={220} height={220} viewBox="0 0 200 200" style={{ opacity: 0.1 }}>
          <Circle cx={100} cy={62} r={24} fill={theme.accentColor} />
          <Circle cx={136} cy={88} r={24} fill={theme.accentColor} />
          <Circle cx={122} cy={130} r={24} fill={theme.accentColor} />
          <Circle cx={78} cy={130} r={24} fill={theme.accentColor} />
          <Circle cx={64} cy={88} r={24} fill={theme.accentColor} />
          <Circle cx={100} cy={100} r={16} fill="#FBBF24" />
        </Svg>
      ) : null}

      {theme.motif === 'lotus' ? (
        <Svg width={220} height={220} viewBox="0 0 200 200" style={{ opacity: 0.1 }}>
          <Path
            d="M100 32 C122 68 122 118 100 152 C78 118 78 68 100 32 Z"
            fill={theme.accentColor}
          />
          <Path
            d="M100 152 C68 142 42 110 46 72 C72 88 92 114 100 152 Z"
            fill={theme.accentColor}
            fillOpacity={0.8}
          />
          <Path
            d="M100 152 C132 142 158 110 154 72 C128 88 108 114 100 152 Z"
            fill={theme.accentColor}
            fillOpacity={0.8}
          />
        </Svg>
      ) : null}

      {theme.motif === 'sun' ? (
        <Svg width={220} height={220} viewBox="0 0 200 200" style={{ opacity: 0.1 }}>
          <Circle cx={100} cy={94} r={38} fill="#F59E0B" />
          <Path
            d="M28 142 Q64 126 100 142 T172 142"
            stroke={theme.accentColor}
            strokeWidth={10}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M36 164 Q68 148 100 164 T164 164"
            stroke={theme.accentColor}
            strokeWidth={8}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      ) : null}

      {theme.motif === 'pine' ? (
        <Svg width={220} height={220} viewBox="0 0 200 200" style={{ opacity: 0.1 }}>
          <Polygon points="100,26 144,86 56,86" fill={theme.accentColor} />
          <Polygon points="100,62 156,126 44,126" fill={theme.accentColor} />
          <Polygon points="100,98 166,162 34,162" fill={theme.accentColor} />
          <Circle cx={48} cy={52} r={6} fill="#F59E0B" />
          <Circle cx={154} cy={46} r={5} fill="#F59E0B" />
          <Circle cx={100} cy={22} r={8} fill="#F59E0B" />
        </Svg>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});