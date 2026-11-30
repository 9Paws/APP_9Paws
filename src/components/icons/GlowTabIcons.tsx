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

// size prop giữ trong interface để tương thích với FloatingTabBar, glyph dùng viewBox cố định 32

export interface GlowIconProps {
  focused?: boolean;
  size?: number;
}

// =============================================================================
// BẢNG MÀU SIGNATURE — Duotone Vibrant (giữ nguyên nhận diện thương hiệu)
// Overview → Coral #FF4081/#C2185B | History → Cyan #00BCD4/#006064
// Split    → Violet #9C27B0/#3F51B5 | Profile → Lime #00E676/#00897B
// Phong cách mới: glyph stroke bo tròn đồng nhất + pill gradient khi active
// =============================================================================

const INACTIVE = '#9CA3AF';

function TabGlyph({
  focused,
  activeId,
  children,
  pillStyle,
}: {
  focused?: boolean;
  activeId: string;
  children: React.ReactNode;
  pillStyle: object;
}) {
  return (
    <View style={[styles.iconWrapper, focused && pillStyle]}>
      <Svg width={28} height={28} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id={activeId} x1="0" y1="0" x2="1" y2="1">
            {focused
              ? [
                  <Stop key="a" offset="0%" stopColor={GRADIENTS[activeId]?.[0] ?? '#FF4081'} />,
                  <Stop key="b" offset="100%" stopColor={GRADIENTS[activeId]?.[1] ?? '#C2185B'} />,
                ]
              : [
                  <Stop key="c" offset="0%" stopColor={INACTIVE} />,
                  <Stop key="d" offset="100%" stopColor="#6B7280" />,
                ]}
          </LinearGradient>
        </Defs>
        {children}
      </Svg>
    </View>
  );
}

const GRADIENTS: Record<string, [string, string]> = {
  ov: ['#FF6B6B', '#C2185B'],
  hi: ['#00E5FF', '#0097A7'],
  sp: ['#CE93D8', '#3F51B5'],
  pr: ['#76FF03', '#2E7D32'],
};

// 1. TỔNG QUAN — Wallet glyph bo tròn + sparkline
export function GlowOverviewIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="ov" pillStyle={styles.activePillCoral}>
      <G stroke={`url(#ov)`} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <Rect x="4" y="8" width="24" height="18" rx="5" fill={focused ? 'url(#ov)' : 'none'} stroke="url(#ov)" />
        {focused && <Rect x="4" y="8" width="24" height="18" rx="5" fill="#FFFFFF" opacity="0.18" />}
        <Path d="M4 13.5H28" strokeWidth={focused ? 0 : 2.4} />
        <Path d="M9 20.5L13 17L16.5 20L23 14.5" />
        <Circle cx="23" cy="14.5" r="1.6" fill={`url(#ov)`} stroke="none" />
      </G>
    </TabGlyph>
  );
}

// 2. LỊCH SỬ — Clock glyph bo tròn
export function GlowExpenseIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="hi" pillStyle={styles.activePillCyan}>
      <G stroke={`url(#hi)`} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <Circle cx="16" cy="16" r="12" fill={focused ? 'url(#hi)' : 'none'} />
        {focused && <Circle cx="16" cy="16" r="12" fill="#FFFFFF" opacity="0.18" />}
        <Path d="M16 9.5V16L21 19" />
      </G>
    </TabGlyph>
  );
}

// 3. CHIA BILL — Hai node liên kết bằng dấu chia
export function GlowSplitIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="sp" pillStyle={styles.activePillViolet}>
      <G stroke={`url(#sp)`} strokeWidth={2.4} strokeLinecap="round" fill="none">
        <Circle cx="9" cy="10" r="4.2" fill={focused ? 'url(#sp)' : 'none'} />
        <Circle cx="23" cy="10" r="4.2" fill={focused ? 'url(#sp)' : 'none'} />
        {focused && (
          <>
            <Circle cx="9" cy="10" r="4.2" fill="#FFFFFF" opacity="0.2" />
            <Circle cx="23" cy="10" r="4.2" fill="#FFFFFF" opacity="0.2" />
          </>
        )}
        <Path d="M9 14.5V20C9 23 12 24.5 16 24.5C20 24.5 23 23 23 20V14.5" />
        <Path d="M13.5 20.5H18.5" />
        <Circle cx="16" cy="17.8" r="0.9" fill={`url(#sp)`} stroke="none" />
        <Circle cx="16" cy="23.2" r="0.9" fill={`url(#sp)`} stroke="none" />
      </G>
    </TabGlyph>
  );
}

// 4. TÔI — Paw print (móng 9Paws) bo tròn
export function GlowProfileIcon({ focused }: GlowIconProps) {
  const fill = 'url(#pr)';
  return (
    <TabGlyph focused={focused} activeId="pr" pillStyle={styles.activePillLime}>
      <G fill={fill}>
        <Ellipse cx="16" cy="20.5" rx="6.2" ry="5" opacity={focused ? 1 : 0.9} />
        <Circle cx="8.8" cy="14" r="2.6" />
        <Circle cx="13" cy="10.5" r="2.6" />
        <Circle cx="19" cy="10.5" r="2.6" />
        <Circle cx="23.2" cy="14" r="2.6" />
        {focused && (
          <>
            <Ellipse cx="14" cy="18.5" rx="2.2" ry="1.4" fill="#FFFFFF" opacity="0.35" />
            <Circle cx="12.2" cy="9.6" r="0.8" fill="#FFFFFF" opacity="0.5" />
          </>
        )}
      </G>
    </TabGlyph>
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

  // Center add button — hạ thấp hơn một chút so với trước
  addOrbOuter: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    // Nổi lên trên navbar nhưng thấp hơn (trước: 36)
    marginBottom: 22,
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
