import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Path,
  Circle,
  G,
  Ellipse,
  Line,
} from 'react-native-svg';

export interface GlowIconProps {
  focused?: boolean;
  size?: number;
}

// =============================================================================
// BẢNG MÀU SIGNATURE — Vibrant Semantic Colors
// Overview → Coral/Pink gradient  | History → Cyan/Teal gradient
// Split    → Violet/Indigo gradient | Profile → Emerald/Green gradient
// Center Add → Gold/Orange gradient
// Bolder strokes (3.5), semantic glyphs, vibrant gradients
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
  ov: ['#FF3366', '#E91E63'],
  hi: ['#00D4FF', '#009688'],
  sp: ['#AA00FF', '#6200EA'],
  pr: ['#00FF88', '#00C853'],
};

// 1. TỔNG QUAN — Pie chart (overview/dashboard) semantic icon
export function GlowOverviewIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="ov" pillStyle={styles.activePillCoral}>
      <G stroke={`url(#ov)`} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Pie chart */}
        <Path d="M16 4A12 12 0 0 1 28 16L16 16Z" fill="url(#ov)" stroke="none" />
        <Path d="M16 4A12 12 0 0 0 4 16L16 16Z" fill="#FFF" opacity={focused ? 0.3 : 0} stroke="none" />
        <Path d="M16 16L28 16" strokeWidth={2} />
        <Path d="M16 16L16 4" strokeWidth={2} />
        {/* Center dot */}
        <Circle cx="16" cy="16" r="3" fill="url(#ov)" />
      </G>
    </TabGlyph>
  );
}

// 2. LỊCH SỬ — Clock with ticks (history/transactions) semantic icon
export function GlowExpenseIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="hi" pillStyle={styles.activePillCyan}>
      <G stroke={`url(#hi)`} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Clock face */}
        <Circle cx="16" cy="16" r="13" />
        {/* Tick marks - 12, 3, 6, 9 */}
        <Line x1="16" y1="3.5" x2="16" y2="6" />
        <Line x1="29.5" y1="16" x2="27" y2="16" />
        <Line x1="16" y1="29.5" x2="16" y2="27" />
        <Line x1="3.5" y1="16" x2="6" y2="16" />
        {/* Hands - pointing to 10:10 (smiling clock) */}
        <Path d="M16 16L11 10" />
        <Path d="M16 16L22 13" />
        {/* Center pin */}
        <Circle cx="16" cy="16" r="2.5" fill="url(#hi)" />
      </G>
    </TabGlyph>
  );
}

// 3. CHIA BILL — Split/Share semantic icon (two people sharing)
export function GlowSplitIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="sp" pillStyle={styles.activePillViolet}>
      <G stroke={`url(#sp)`} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Two user silhouettes */}
        {/* Left user */}
        <Circle cx="9" cy="9" r="4" />
        <Path d="M5 20Q5 16 9 16Q13 16 13 20" />
        {/* Right user */}
        <Circle cx="23" cy="9" r="4" />
        <Path d="M19 20Q19 16 23 16Q27 16 27 20" />
        {/* Split divider line */}
        <Path d="M16 6V13" strokeWidth={2.5} strokeDasharray="4,3" />
        <Circle cx="16" cy="13" r="3" fill="url(#sp)" />
        {/* Arrow indicators for split */}
        <Path d="M16 13L13 16" />
        <Path d="M16 13L19 16" />
      </G>
    </TabGlyph>
  );
}

// 4. TÔI — Paw print (9Paws mascot) semantic icon
export function GlowProfileIcon({ focused }: GlowIconProps) {
  return (
    <TabGlyph focused={focused} activeId="pr" pillStyle={styles.activePillLime}>
      <G stroke={`url(#pr)`} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Main paw pad */}
        <Ellipse cx="16" cy="21" rx="7.5" ry="5.5" />
        {/* Toe beans - 4 circles */}
        <Circle cx="8" cy="14.5" r="2.8" />
        <Circle cx="12.5" cy="11" r="2.8" />
        <Circle cx="19.5" cy="11" r="2.8" />
        <Circle cx="24" cy="14.5" r="2.8" />
        {focused && (
          <>
            {/* Inner glow on pad */}
            <Ellipse cx="16" cy="19.5" rx="3" ry="2" fill="url(#pr)" opacity="0.3" />
            {/* Shine on toes */}
            <Circle cx="7.5" cy="14" r="0.8" fill="#FFFFFF" opacity="0.6" />
            <Circle cx="12" cy="10.5" r="0.8" fill="#FFFFFF" opacity="0.6" />
          </>
        )}
      </G>
    </TabGlyph>
  );
}

// =============================================================================
// 5. NÚT THÊM TRUNG TÂM — Molten Sun Orb
//    Gradient Gold → Orange → Pink
//    Bolder, more vibrant, clear plus symbol
// =============================================================================
export function GlowAddCenterButton(_props: any) {
  const ORB = 72;
  return (
    <View style={styles.addOrbOuter} pointerEvents="box-none">
      {/* Pulsing outer ring */}
      <View style={styles.addPulseRing} />
      {/* Inner glow halo */}
      <View style={styles.addGlowHalo} />

      <Svg width={ORB} height={ORB} viewBox="0 0 72 72">
        <Defs>
          <LinearGradient id="addOrbA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFEA00" />
            <Stop offset="35%" stopColor="#FF6D00" />
            <Stop offset="70%" stopColor="#FF3366" />
            <Stop offset="100%" stopColor="#E91E63" />
          </LinearGradient>
          <LinearGradient id="addOrbB" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
            <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="addOrbCenter" cx="50%" cy="35%" r="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.3" />
            <Stop offset="100%" stopColor="#FFEA00" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Main sphere */}
        <Circle cx="36" cy="36" r="34" fill="url(#addOrbA)" />
        {/* Inner radial glow */}
        <Circle cx="36" cy="36" r="34" fill="url(#addOrbCenter)" />
        {/* Glossy top cap */}
        <Path
          d="M9 32C9 18.5 21.5 7 36 7C50.5 7 63 18.5 63 32C52 24 43 21.5 36 21.5C29 21.5 20 24 9 32Z"
          fill="url(#addOrbB)"
        />
        {/* Rim light bottom */}
        <Path
          d="M16 50C21 58 29 63 36 63C43 63 51 58 56 50C48 54 40 56 36 56C32 56 24 54 16 50Z"
          fill="#FFFFFF"
          opacity="0.15"
        />

        {/* Plus symbol — thick, bold, rounded */}
        <Path
          d="M36 18V54M18 36H54"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeLinecap="round"
        />
        {/* Plus inner accent - thinner */}
        <Path
          d="M36 22V50M22 36H50"
          stroke="#FFEA00"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.6"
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
  // Active pills per color - vibrant semantic colors
  activePillCoral: {
    backgroundColor: 'rgba(255, 51, 102, 0.12)',
  },
  activePillCyan: {
    backgroundColor: 'rgba(0, 212, 255, 0.12)',
  },
  activePillViolet: {
    backgroundColor: 'rgba(170, 0, 255, 0.12)',
  },
  activePillLime: {
    backgroundColor: 'rgba(0, 255, 136, 0.12)',
  },

  // Center add button
  addOrbOuter: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    position: 'relative',
  },
  addPulseRing: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2.5,
    borderColor: '#FF6D00',
    opacity: 0.25,
  },
  addGlowHalo: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FF6D00',
    opacity: 0.4,
    shadowColor: '#FF6D00',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.8,
    shadowRadius: 22,
    elevation: 24,
  },
});
