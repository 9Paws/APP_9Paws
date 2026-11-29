import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Path,
  Circle,
  Rect,
  G,
  Ellipse,
} from 'react-native-svg';

export interface GlowIconProps {
  focused?: boolean;
  size?: number;
}

// =============================================================================
// BẢNG MÀU SIGNATURE — Duotone Vibrant (không phổ biến, rực rỡ)
// Home    → Neon Coral #FF6B6B → Deep Rose #C2185B
// History → Electric Cyan #00E5FF → Ocean Teal #0097A7
// Split   → Vivid Violet #9C27B0 → Electric Indigo #3F51B5
// Profile → Lime Zest #76FF03 → Forest #2E7D32
// Center  → Molten Gold #FFD600 → Hot Orange #FF6D00  (nút đặc biệt)
// =============================================================================

// =============================================================================
// 1. TỔNG QUAN — Crystal Compass Rose
//    Màu Neon Coral #FF6B6B → Deep Rose #C2185B  (rực rỡ, không phổ biến)
// =============================================================================
export function GlowOverviewIcon({ focused, size = 28 }: GlowIconProps) {
  const s = size;
  return (
    <View style={[styles.iconWrapper, focused && styles.activePillCoral]}>
      <Svg width={s} height={s} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="ovActA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FF8A80" />
            <Stop offset="50%" stopColor="#FF4081" />
            <Stop offset="100%" stopColor="#C2185B" />
          </LinearGradient>
          <LinearGradient id="ovActB" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FF1744" />
            <Stop offset="100%" stopColor="#FF6E40" />
          </LinearGradient>
          <LinearGradient id="ovShine" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="ovGlow" cx="50%" cy="40%" r="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.3" />
            <Stop offset="100%" stopColor="#FF4081" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="ovIn" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#D1D5DB" />
            <Stop offset="100%" stopColor="#6B7280" />
          </LinearGradient>
        </Defs>

        {focused ? (
          <G>
            {/* Hexagonal home base */}
            <Path
              d="M16 2L28.7 9.5V24.5L16 32L3.3 24.5V9.5Z"
              fill="url(#ovActA)"
            />
            {/* Glossy top shine */}
            <Path
              d="M16 2L28.7 9.5V16C22 12 10 12 3.3 16V9.5Z"
              fill="url(#ovShine)"
            />
            {/* Inner white card */}
            <Rect x="10" y="13" width="12" height="11" rx="2.5" fill="#FFFFFF" opacity="0.9" />
            {/* Chart bars inside */}
            <Rect x="12" y="19" width="2.2" height="4" rx="1" fill="url(#ovActB)" />
            <Rect x="14.9" y="16.5" width="2.2" height="6.5" rx="1" fill="url(#ovActA)" />
            <Rect x="17.8" y="18" width="2.2" height="5" rx="1" fill="url(#ovActB)" />
            {/* Sparkle top */}
            <Circle cx="16" cy="8" r="1.8" fill="#FFFFFF" opacity="0.9" />
            <Path d="M16 5.5L16.4 7L17.9 7.4L16.4 7.8L16 9.3L15.6 7.8L14.1 7.4L15.6 7Z" fill="#FFD600" />
          </G>
        ) : (
          <G>
            <Path
              d="M16 3L27.9 10V26L16 33L4.1 26V10Z"
              fill="url(#ovIn)"
              opacity="0.9"
            />
            <Rect x="11" y="14" width="10" height="9" rx="2" fill="#FFFFFF" opacity="0.5" />
            <Rect x="13" y="19.5" width="1.8" height="3" rx="0.9" fill="#FFFFFF" opacity="0.8" />
            <Rect x="15.5" y="17.5" width="1.8" height="5" rx="0.9" fill="#FFFFFF" opacity="0.8" />
            <Rect x="18" y="18.5" width="1.8" height="4" rx="0.9" fill="#FFFFFF" opacity="0.8" />
          </G>
        )}
      </Svg>
    </View>
  );
}

// =============================================================================
// 2. LỊCH SỬ — Lightning Scroll
//    Màu Electric Cyan #00E5FF → Ocean Teal #0097A7  (ít phổ biến, siêu rực)
// =============================================================================
export function GlowExpenseIcon({ focused, size = 28 }: GlowIconProps) {
  const s = size;
  return (
    <View style={[styles.iconWrapper, focused && styles.activePillCyan]}>
      <Svg width={s} height={s} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="hiActA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#18FFFF" />
            <Stop offset="50%" stopColor="#00BCD4" />
            <Stop offset="100%" stopColor="#006064" />
          </LinearGradient>
          <LinearGradient id="hiActB" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#E0F7FA" />
            <Stop offset="100%" stopColor="#B2EBF2" />
          </LinearGradient>
          <LinearGradient id="hiLightning" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFD600" />
            <Stop offset="100%" stopColor="#FF6D00" />
          </LinearGradient>
          <LinearGradient id="hiShine" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="hiIn" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#D1D5DB" />
            <Stop offset="100%" stopColor="#6B7280" />
          </LinearGradient>
        </Defs>

        {focused ? (
          <G>
            {/* Scroll/document base */}
            <Rect x="4" y="5" width="20" height="24" rx="4" fill="url(#hiActA)" />
            {/* Curled top-right corner */}
            <Path d="M24 5L28 9L24 9Z" fill="url(#hiActB)" opacity="0.9" />
            <Path d="M24 5L28 9L24 9Z" fill="#00BCD4" opacity="0.3" />
            {/* Shine on scroll */}
            <Rect x="4" y="5" width="20" height="12" rx="4" fill="url(#hiShine)" />
            {/* Text lines */}
            <Rect x="8" y="12" width="11" height="1.8" rx="0.9" fill="#FFFFFF" opacity="0.9" />
            <Rect x="8" y="15.5" width="8" height="1.8" rx="0.9" fill="#FFFFFF" opacity="0.7" />
            <Rect x="8" y="19" width="10" height="1.8" rx="0.9" fill="#FFFFFF" opacity="0.5" />
            {/* Lightning bolt badge */}
            <Circle cx="23" cy="23" r="6.5" fill="url(#hiLightning)" />
            <Path
              d="M23 17.5L19.5 23.5H23L21.5 28.5L27 22H23Z"
              fill="#FFFFFF"
            />
          </G>
        ) : (
          <G>
            <Rect x="5" y="6" width="19" height="22" rx="3.5" fill="url(#hiIn)" opacity="0.85" />
            <Path d="M24 6L27.5 9.5L24 9.5Z" fill="#FFFFFF" opacity="0.4" />
            <Rect x="8.5" y="12" width="10" height="1.5" rx="0.75" fill="#FFFFFF" opacity="0.6" />
            <Rect x="8.5" y="15" width="7.5" height="1.5" rx="0.75" fill="#FFFFFF" opacity="0.5" />
            <Rect x="8.5" y="18" width="9" height="1.5" rx="0.75" fill="#FFFFFF" opacity="0.4" />
          </G>
        )}
      </Svg>
    </View>
  );
}

// =============================================================================
// 3. CHIA BILL — Prismatic Link
//    Màu Vivid Violet #9C27B0 → Electric Indigo #3F51B5  (đẹp, hiếm gặp)
// =============================================================================
export function GlowSplitIcon({ focused, size = 28 }: GlowIconProps) {
  const s = size;
  return (
    <View style={[styles.iconWrapper, focused && styles.activePillViolet]}>
      <Svg width={s} height={s} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="spActLeft" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#CE93D8" />
            <Stop offset="50%" stopColor="#9C27B0" />
            <Stop offset="100%" stopColor="#6A1B9A" />
          </LinearGradient>
          <LinearGradient id="spActRight" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#9FA8DA" />
            <Stop offset="50%" stopColor="#3F51B5" />
            <Stop offset="100%" stopColor="#1A237E" />
          </LinearGradient>
          <LinearGradient id="spBadge" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#E040FB" />
            <Stop offset="100%" stopColor="#7C4DFF" />
          </LinearGradient>
          <LinearGradient id="spIn" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#D1D5DB" />
            <Stop offset="100%" stopColor="#6B7280" />
          </LinearGradient>
        </Defs>

        {focused ? (
          <G>
            {/* Left avatar — violet */}
            <Circle cx="9.5" cy="9" r="5.2" fill="url(#spActLeft)" />
            <Circle cx="8" cy="7.5" r="1.6" fill="#FFFFFF" opacity="0.5" />
            {/* Left body */}
            <Path
              d="M2 27C2 21.5 5.5 18.5 10 18.5C12 18.5 13.8 19.2 15.2 20.4C13.6 22 12.5 24.2 12.5 27H2Z"
              fill="url(#spActLeft)"
            />

            {/* Right avatar — indigo */}
            <Circle cx="22.5" cy="9" r="5.2" fill="url(#spActRight)" />
            <Circle cx="21" cy="7.5" r="1.6" fill="#FFFFFF" opacity="0.5" />
            {/* Right body */}
            <Path
              d="M30 27C30 21.5 26.5 18.5 22 18.5C20 18.5 18.2 19.2 16.8 20.4C18.4 22 19.5 24.2 19.5 27H30Z"
              fill="url(#spActRight)"
            />

            {/* Central prism badge */}
            <Circle cx="16" cy="23.5" r="5.5" fill="url(#spBadge)" />
            <Circle cx="16" cy="23.5" r="4.5" stroke="#FFFFFF" strokeWidth="0.6" fill="none" opacity="0.3" />
            {/* ÷ symbol */}
            <Circle cx="16" cy="21.4" r="0.8" fill="#FFFFFF" />
            <Rect x="13.5" y="23" width="5" height="1" rx="0.5" fill="#FFFFFF" />
            <Circle cx="16" cy="25.6" r="0.8" fill="#FFFFFF" />
          </G>
        ) : (
          <G fill="url(#spIn)">
            <Circle cx="9.5" cy="9.5" r="4.8" opacity="0.85" />
            <Path d="M2.5 27C2.5 22 5.8 18.8 10 18.8C12 18.8 13.8 19.6 15 20.8C13.5 22.3 12.5 24.4 12.5 27H2.5Z" opacity="0.85" />
            <Circle cx="22.5" cy="9.5" r="4.8" opacity="0.7" />
            <Path d="M29.5 27C29.5 22 26.2 18.8 22 18.8C20 18.8 18.2 19.6 17 20.8C18.5 22.3 19.5 24.4 19.5 27H29.5Z" opacity="0.7" />
            <Circle cx="16" cy="23.5" r="4" opacity="0.6" />
          </G>
        )}
      </Svg>
    </View>
  );
}

// =============================================================================
// 4. TÔI — Neon Cat Silhouette
//    Màu Lime Zest #76FF03 → Forest Green #2E7D32  (siêu độc, không ai dùng)
// =============================================================================
export function GlowProfileIcon({ focused, size = 28 }: GlowIconProps) {
  const s = size;
  return (
    <View style={[styles.iconWrapper, focused && styles.activePillLime]}>
      <Svg width={s} height={s} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="prActA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#B9F6CA" />
            <Stop offset="50%" stopColor="#00E676" />
            <Stop offset="100%" stopColor="#00897B" />
          </LinearGradient>
          <LinearGradient id="prActB" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#CCFF90" />
            <Stop offset="100%" stopColor="#76FF03" />
          </LinearGradient>
          <LinearGradient id="prShine" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="prIn" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#D1D5DB" />
            <Stop offset="100%" stopColor="#6B7280" />
          </LinearGradient>
        </Defs>

        {focused ? (
          <G>
            {/* Cat ears */}
            <Path d="M8 12L7 3.5L14.5 8Z" fill="url(#prActA)" />
            <Path d="M24 12L25 3.5L17.5 8Z" fill="url(#prActA)" />
            {/* Inner ear */}
            <Path d="M9 10.5L8.5 5.5L13 7.5Z" fill="#FFFFFF" opacity="0.5" />
            <Path d="M23 10.5L23.5 5.5L19 7.5Z" fill="#FFFFFF" opacity="0.5" />

            {/* Face */}
            <Circle cx="16" cy="15" r="9.5" fill="url(#prActA)" />
            {/* Shine */}
            <Ellipse cx="13" cy="11.5" rx="4" ry="2.5" fill="url(#prShine)" />

            {/* Eyes — bright with shine */}
            <Circle cx="12.5" cy="14.5" r="1.8" fill="#003300" />
            <Circle cx="19.5" cy="14.5" r="1.8" fill="#003300" />
            <Circle cx="12" cy="13.9" r="0.7" fill="#FFFFFF" />
            <Circle cx="19" cy="13.9" r="0.7" fill="#FFFFFF" />

            {/* Nose */}
            <Path d="M15.3 16.3H16.7L16 17.2Z" fill="#005005" />

            {/* Whiskers */}
            <Path d="M6 16H11" stroke="#CCFF90" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
            <Path d="M6 17.5H11" stroke="#CCFF90" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
            <Path d="M21 16H26" stroke="#CCFF90" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
            <Path d="M21 17.5H26" stroke="#CCFF90" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />

            {/* Body */}
            <Path
              d="M6.5 29.5C6.5 23.5 10.5 21 16 21C21.5 21 25.5 23.5 25.5 29.5H6.5Z"
              fill="url(#prActA)"
            />
            {/* Collar with bell */}
            <Rect x="10" y="22" width="12" height="3" rx="1.5" fill="url(#prActB)" />
            <Circle cx="16" cy="23.5" r="1.8" fill="#FFD600" />
            <Circle cx="15.4" cy="22.9" r="0.6" fill="#FFFFFF" />
          </G>
        ) : (
          <G fill="url(#prIn)">
            <Path d="M8.5 11.5L7.5 4L14.5 8Z" opacity="0.8" />
            <Path d="M23.5 11.5L24.5 4L17.5 8Z" opacity="0.8" />
            <Circle cx="16" cy="15" r="9" opacity="0.9" />
            <Path d="M7 29.5C7 24 10.5 21.5 16 21.5C21.5 21.5 25 24 25 29.5H7Z" opacity="0.85" />
            <Circle cx="16" cy="23.5" r="2" fill="#FFFFFF" opacity="0.7" />
          </G>
        )}
      </Svg>
    </View>
  );
}

// =============================================================================
// 5. NÚT THÊM TRUNG TÂM — Molten Sun Orb
//    Gradient Neon Gold #FFD600 → Blazing Orange #FF6D00  
//    Nổi hẳn lên trên navbar với hiệu ứng lửa
// =============================================================================
export function GlowAddCenterButton(_props: any) {
  const ORB = 68;
  return (
    <View style={styles.addOrbOuter} pointerEvents="box-none">
      {/* Pulsing outer ring */}
      <View style={styles.addPulseRing} />
      {/* Inner glow halo */}
      <View style={styles.addGlowHalo} />

      <Svg width={ORB} height={ORB} viewBox="0 0 68 68">
        <Defs>
          <LinearGradient id="addOrbA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFD600" />
            <Stop offset="40%" stopColor="#FF6D00" />
            <Stop offset="100%" stopColor="#E91E63" />
          </LinearGradient>
          <LinearGradient id="addOrbB" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <Stop offset="60%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="addOrbCenter" cx="50%" cy="38%" r="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.25" />
            <Stop offset="100%" stopColor="#FFD600" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Main sphere */}
        <Circle cx="34" cy="34" r="32" fill="url(#addOrbA)" />
        {/* Inner radial glow */}
        <Circle cx="34" cy="34" r="32" fill="url(#addOrbCenter)" />
        {/* Glossy top cap */}
        <Path
          d="M9 30C9 18 20 9 34 9C48 9 59 18 59 30C50 23 43 21 34 21C25 21 18 23 9 30Z"
          fill="url(#addOrbB)"
        />
        {/* Rim light bottom */}
        <Path
          d="M14 48C18 55 25.5 60 34 60C42.5 60 50 55 54 48C47 51 41 52 34 52C27 52 21 51 14 48Z"
          fill="#FFFFFF"
          opacity="0.12"
        />

        {/* Plus symbol — thick, rounded */}
        <Path
          d="M34 20V48M20 34H48"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Plus inner accent */}
        <Path
          d="M34 23V45M23 34H45"
          stroke="#FFD600"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.5"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    width: 46,
    borderRadius: 22,
  },
  // Active pills per color
  activePillCoral: {
    backgroundColor: 'rgba(255, 64, 129, 0.1)',
  },
  activePillCyan: {
    backgroundColor: 'rgba(0, 188, 212, 0.1)',
  },
  activePillViolet: {
    backgroundColor: 'rgba(156, 39, 176, 0.1)',
  },
  activePillLime: {
    backgroundColor: 'rgba(0, 230, 118, 0.1)',
  },

  // Center add button
  addOrbOuter: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    // Nổi lên trên navbar
    marginBottom: 36,
    position: 'relative',
  },
  addPulseRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: '#FF6D00',
    opacity: 0.25,
  },
  addGlowHalo: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FF6D00',
    opacity: 0.35,
    shadowColor: '#FF6D00',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.7,
    shadowRadius: 18,
    elevation: 20,
  },
});
