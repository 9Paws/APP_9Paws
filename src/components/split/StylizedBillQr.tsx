import React, { useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Rect } from 'react-native-svg';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

const GRID_SIZE = 21;
const FINDER_SIZE = 7;

export interface StylizedBillQrHandle {
  exportPngBase64: () => Promise<string | null>;
}

interface StylizedBillQrProps {
  seed: string;
  size?: number;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isInsideFinder(r: number, c: number): boolean {
  const inTopLeft = r < FINDER_SIZE && c < FINDER_SIZE;
  const inTopRight = r < FINDER_SIZE && c >= GRID_SIZE - FINDER_SIZE;
  const inBottomLeft = r >= GRID_SIZE - FINDER_SIZE && c < FINDER_SIZE;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isInsideCenterBadge(r: number, c: number): boolean {
  return r >= 8 && r <= 12 && c >= 8 && c <= 12;
}

function isTimingPattern(r: number, c: number): boolean {
  if (r === 6 && c >= 8 && c <= GRID_SIZE - 9) return c % 2 === 0;
  if (c === 6 && r >= 8 && r <= GRID_SIZE - 9) return r % 2 === 0;
  return false;
}

function renderFinder(
  originX: number,
  originY: number,
  cell: number,
  keyPrefix: string,
) {
  const outerSize = cell * FINDER_SIZE;
  const innerCutSize = cell * (FINDER_SIZE - 2);
  const coreSize = cell * 3;
  return (
    <React.Fragment key={keyPrefix}>
      <Rect
        x={originX}
        y={originY}
        width={outerSize}
        height={outerSize}
        rx={cell * 1.4}
        fill="#1F2937"
      />
      <Rect
        x={originX + cell}
        y={originY + cell}
        width={innerCutSize}
        height={innerCutSize}
        rx={cell * 0.9}
        fill="#FFFFFF"
      />
      <Rect
        x={originX + cell * 2}
        y={originY + cell * 2}
        width={coreSize}
        height={coreSize}
        rx={cell * 0.7}
        fill="#FF6B35"
      />
    </React.Fragment>
  );
}

export const StylizedBillQr = React.memo(
  React.forwardRef<StylizedBillQrHandle, StylizedBillQrProps>(function StylizedBillQr(
    { seed, size = 196 },
    ref,
  ) {
    const svgRef = useRef<Svg | null>(null);
    const padding = 10;
    const innerSize = size - padding * 2;
    const cell = innerSize / GRID_SIZE;
    const dotSize = cell * 0.78;
    const dotOffset = (cell - dotSize) / 2;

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

  const dataDots = useMemo(() => {
    let state = hashSeed(seed || '9paws-bill') || 1337;
    const nextBit = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return ((state >>> 0) % 100) < 54;
    };

    const dots: { key: string; x: number; y: number; accent: boolean }[] = [];
    for (let r = 0; r < GRID_SIZE; r += 1) {
      for (let c = 0; c < GRID_SIZE; c += 1) {
        if (isInsideFinder(r, c) || isInsideCenterBadge(r, c)) continue;
        // Quiet separator around finders
        if (
          (r === 7 && (c <= 7 || c >= GRID_SIZE - 8)) ||
          (c === 7 && (r <= 7 || r >= GRID_SIZE - 8)) ||
          (r === GRID_SIZE - 8 && c <= 7) ||
          (c === GRID_SIZE - 8 && r <= 7)
        ) {
          continue;
        }
        const active = isTimingPattern(r, c) || nextBit();
        if (!active) continue;
        dots.push({
          key: `${r}-${c}`,
          x: padding + c * cell + dotOffset,
          y: padding + r * cell + dotOffset,
          accent: (r + c) % 11 === 0,
        });
      }
    }
    return dots;
  }, [seed, cell, dotOffset]);

  const badgeSize = Math.round(cell * 4.8);

    return (
      <View style={[styles.frame, { width: size, height: size }]}>
        <Svg ref={svgRef} width={size} height={size}>
          <Rect x={0} y={0} width={size} height={size} rx={20} fill="#FFFFFF" />
          {renderFinder(padding, padding, cell, 'tl')}
        {renderFinder(
          padding + (GRID_SIZE - FINDER_SIZE) * cell,
          padding,
          cell,
          'tr',
        )}
        {renderFinder(
          padding,
          padding + (GRID_SIZE - FINDER_SIZE) * cell,
          cell,
          'bl',
        )}
        {dataDots.map((dot) => (
          <Rect
            key={dot.key}
            x={dot.x}
            y={dot.y}
            width={dotSize}
            height={dotSize}
            rx={dotSize * 0.35}
            fill={dot.accent ? '#FF6B35' : '#1F2937'}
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
    backgroundColor: '#FFF7ED',
    borderWidth: 2.5,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
});