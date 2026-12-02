import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  Briefcase,
  Bus,
  Coffee,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Package,
  Plane,
  Scissors,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Zap,
  type LucideProps,
} from 'lucide-react-native';

export const CATEGORY_ICON_MAP = {
  ShoppingBag,
  Utensils,
  Smartphone,
  Gamepad2,
  GraduationCap,
  Scissors,
  Dumbbell,
  Users,
  Bus,
  Shirt,
  Coffee,
  HeartPulse,
  Home,
  Plane,
  Zap,
  Gift,
  Briefcase,
  Laptop,
  TrendingUp,
  Wallet,
  Sparkles,
  Package,
} as const;

export type CategoryIconName = keyof typeof CATEGORY_ICON_MAP;

export const CATEGORY_ICON_LIST: readonly CategoryIconName[] = [
  'ShoppingBag',
  'Utensils',
  'Smartphone',
  'Gamepad2',
  'GraduationCap',
  'Scissors',
  'Dumbbell',
  'Users',
  'Bus',
  'Shirt',
  'Coffee',
  'HeartPulse',
  'Home',
  'Plane',
  'Zap',
  'Gift',
  'Briefcase',
  'Laptop',
  'TrendingUp',
  'Wallet',
  'Sparkles',
  'Package',
] as const;

export const CATEGORY_COLOR_PALETTE: readonly string[] = [
  '#F15C22',
  '#F59E0B',
  '#10B981',
  '#EC4899',
  '#22C55E',
  '#FB7185',
  '#A855F7',
  '#38BDF8',
  '#D97706',
  '#FB923C',
  '#14B8A6',
  '#6366F1',
] as const;

export const CATEGORY_GRADIENT_MAP: Record<string, readonly [string, string]> = {
  '#F15C22': ['#FF8547', '#E14710'],
  '#F59E0B': ['#FBBF24', '#EA580C'],
  '#10B981': ['#34D399', '#059669'],
  '#EC4899': ['#F472B6', '#DB2777'],
  '#22C55E': ['#4ADE80', '#16A34A'],
  '#FB7185': ['#FDA4AF', '#E11D48'],
  '#A855F7': ['#C084FC', '#7C3AED'],
  '#38BDF8': ['#38BDF8', '#0284C7'],
  '#D97706': ['#F59E0B', '#B45309'],
  '#FB923C': ['#FDBA74', '#EA580C'],
  '#14B8A6': ['#2DD4BF', '#0D9488'],
  '#6366F1': ['#818CF8', '#4F46E5'],
  '#B45309': ['#D97706', '#92400E'],
  '#EF4444': ['#F87171', '#DC2626'],
  '#059669': ['#10B981', '#047857'],
  '#6B7280': ['#9CA3AF', '#4B5563'],
};

interface GradientIconBadgeProps {
  colors: readonly [string, string];
  size?: number;
  children: React.ReactNode;
}

export const GradientIconBadge = React.memo(function GradientIconBadge({
  colors,
  size = 42,
  children,
}: GradientIconBadgeProps) {
  const radius = Math.round(size * 0.34);
  const gradId = `badge-${colors[0].replace('#', '')}-${colors[1].replace('#', '')}`;

  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: radius }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors[0]} />
            <Stop offset="100%" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} rx={radius} fill={`url(#${gradId})`} />
        <Rect
          x={1}
          y={1}
          width={size - 2}
          height={Math.round(size * 0.45)}
          rx={radius - 1}
          fill="#FFFFFF"
          opacity={0.16}
        />
      </Svg>
      {children}
    </View>
  );
});

interface CategoryIconProps {
  icon: string;
  color: string;
  size?: number;
}

export const CategoryIcon = React.memo(function CategoryIcon({
  icon,
  color,
  size = 42,
}: CategoryIconProps) {
  const IconComponent: React.ComponentType<LucideProps> =
    (CATEGORY_ICON_MAP as Record<string, React.ComponentType<LucideProps>>)[icon] ?? Package;
  const iconSize = Math.round(size * 0.48);
  const gradientColors = CATEGORY_GRADIENT_MAP[color] ?? [color, color];

  return (
    <GradientIconBadge colors={gradientColors} size={size}>
      <IconComponent size={iconSize} color="#FFFFFF" strokeWidth={2.2} />
    </GradientIconBadge>
  );
});

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
});