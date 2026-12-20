import React, { useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import QRCode from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

export interface StylizedBillQrHandle {
  exportPngBase64: () => Promise<string | null>;
}

interface StylizedBillQrProps {
  value: string;
  size?: number;
}

export const StylizedBillQr = React.memo(
  React.forwardRef<StylizedBillQrHandle, StylizedBillQrProps>(function StylizedBillQr(
    { value, size = 216 },
    ref,
  ) {
    const svgRef = useRef<Svg | null>(null);
    const payload = value.trim();
    const padding = 14;

    useImperativeHandle(
      ref,
      () => ({
        exportPngBase64: () =>
          new Promise<string | null>((resolve) => {
            const node = svgRef.current;
            if (!node || typeof node.toDataURL !== 'function') {
              resolve(null);
              return;
            }
            let settled = false;
            const timer = setTimeout(() => {
              if (!settled) {
                settled = true;
                resolve(null);
              }
            }, 3000);
            node.toDataURL((data) => {
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                resolve(data || null);
              }
            });
          }),
      }),
      [],
    );

    const { pathD, badgeSize } = useMemo(() => {
      if (!payload) {
        return { pathD: '', badgeSize: 0 };
      }
      const qr = QRCode.create(payload, { errorCorrectionLevel: 'H' });
      const count = qr.modules.size;
      const innerSize = size - padding * 2;
      const cellSize = innerSize / count;
      const drawSize = Number((cellSize + 0.15).toFixed(2));
      const centerMargin = count * 0.16;
      const centerMin = count / 2 - centerMargin;
      const centerMax = count / 2 + centerMargin;

      const segments: string[] = [];
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (r >= centerMin && r <= centerMax && c >= centerMin && c <= centerMax) {
            continue;
          }
          if (qr.modules.get(r, c)) {
            const x = Number((padding + c * cellSize).toFixed(2));
            const y = Number((padding + r * cellSize).toFixed(2));
            segments.push(`M${x} ${y}h${drawSize}v${drawSize}h-${drawSize}z`);
          }
        }
      }

      const computedBadgeSize = Math.round(innerSize * 0.22);
      return {
        pathD: segments.join(''),
        badgeSize: computedBadgeSize,
      };
    }, [payload, size]);

    if (!payload) {
      return null;
    }

    return (
      <View style={[styles.frame, { width: size, height: size }]}>
        <Svg ref={svgRef} width={size} height={size}>
          <Rect x={0} y={0} width={size} height={size} rx={20} fill="#FFFFFF" />
          {pathD ? <Path d={pathD} fill="#111827" /> : null}
        </Svg>

        <View
          style={[
            styles.centerBadge,
            {
              width: badgeSize,
              height: badgeSize,
              borderRadius: badgeSize / 2,
            },
          ]}
        >
          <Image
            source={MIU_MIU_AVATAR}
            style={{ width: badgeSize * 0.72, height: badgeSize * 0.72 }}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </View>
      </View>
    );
  }),
);

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerBadge: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
