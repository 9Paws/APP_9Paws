import React, { useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import QRCode from 'qrcode';
import Svg, { Rect } from 'react-native-svg';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

export interface StylizedBillQrHandle {
  exportPngBase64: () => Promise<string | null>;
}

interface StylizedBillQrProps {
  value?: string;
  seed?: string;
  size?: number;
}

export const StylizedBillQr = React.memo(
  React.forwardRef<StylizedBillQrHandle, StylizedBillQrProps>(function StylizedBillQr(
    { value, seed, size = 216 },
    ref,
  ) {
    const svgRef = useRef<Svg | null>(null);
    const payload = value || seed || 'https://app.ninepaws.dpdns.org/';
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

    const { moduleCount, cell, rects, badgeSize } = useMemo(() => {
      const qr = QRCode.create(payload, { errorCorrectionLevel: 'H' });
      const count = qr.modules.size;
      const innerSize = size - padding * 2;
      const cellSize = innerSize / count;
      const centerMargin = count * 0.16;
      const centerMin = count / 2 - centerMargin;
      const centerMax = count / 2 + centerMargin;

      const items: { key: string; x: number; y: number }[] = [];
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (r >= centerMin && r <= centerMax && c >= centerMin && c <= centerMax) {
            continue;
          }
          if (qr.modules.get(r, c)) {
            items.push({
              key: `${r}-${c}`,
              x: padding + c * cellSize,
              y: padding + r * cellSize,
            });
          }
        }
      }

      const computedBadgeSize = Math.round(innerSize * 0.22);
      return {
        moduleCount: count,
        cell: cellSize,
        rects: items,
        badgeSize: computedBadgeSize,
      };
    }, [payload, size]);

    return (
      <View style={[styles.frame, { width: size, height: size }]}>
        <Svg ref={svgRef} width={size} height={size}>
          <Rect x={0} y={0} width={size} height={size} rx={20} fill="#FFFFFF" />
          {rects.map((rect) => (
            <Rect
              key={rect.key}
              x={rect.x}
              y={rect.y}
              width={cell + 0.15}
              height={cell + 0.15}
              fill="#111827"
            />
          ))}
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
