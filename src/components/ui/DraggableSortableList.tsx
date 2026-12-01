import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const SHIFT_SPRING = {
  damping: 26,
  stiffness: 340,
  mass: 0.65,
} as const;

const SCALE_SPRING = {
  damping: 22,
  stiffness: 320,
} as const;

function buildPositions<T extends { id: string }>(items: readonly T[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (let i = 0; i < items.length; i += 1) {
    map[items[i].id] = i;
  }
  return map;
}

interface DraggableRowProps<T extends { id: string }> {
  item: T;
  index: number;
  totalCount: number;
  rowHeight: number;
  positions: SharedValue<Record<string, number>>;
  activeId: SharedValue<string | null>;
  renderContent: (item: T, index: number) => React.ReactNode;
  onPressItem?: (item: T) => void;
  onDragStart: () => void;
  onDragEnd: (fromIndex: number, toIndex: number) => void;
}

function DraggableRowInner<T extends { id: string }>({
  item,
  index,
  totalCount,
  rowHeight,
  positions,
  activeId,
  renderContent,
  onPressItem,
  onDragStart,
  onDragEnd,
}: DraggableRowProps<T>) {
  const canDrag = totalCount > 1;
  const itemId = item.id;
  const didStart = useSharedValue(false);
  const dragStartSlot = useSharedValue(index);
  const dragStartY = useSharedValue(index * rowHeight);
  const translateY = useSharedValue((positions.value[itemId] ?? index) * rowHeight);
  const scale = useSharedValue(1);

  const handleTap = useCallback(() => {
    onPressItem?.(item);
  }, [onPressItem, item]);

  useAnimatedReaction(
    () => positions.value[itemId] ?? index,
    (nextSlot, prevSlot) => {
      if (prevSlot === null || nextSlot === prevSlot) return;
      if (activeId.value === itemId) return;
      translateY.set(withSpring(nextSlot * rowHeight, SHIFT_SPRING));
    },
  );

  const gesture = useMemo(() => {
    const panGesture = Gesture.Pan()
      .enabled(canDrag)
      .activateAfterLongPress(180)
      .onStart(() => {
        const startSlot = positions.value[itemId] ?? index;
        didStart.set(true);
        dragStartSlot.set(startSlot);
        dragStartY.set(startSlot * rowHeight);
        activeId.set(itemId);
        scale.set(withSpring(1.015, SCALE_SPRING));
        scheduleOnRN(onDragStart);
      })
      .onUpdate((event) => {
        if (!didStart.value) return;
        const maxY = Math.max(0, (totalCount - 1) * rowHeight);
        const nextY = Math.max(0, Math.min(maxY, dragStartY.value + event.translationY));
        translateY.set(nextY);

        const newSlot = Math.max(0, Math.min(totalCount - 1, Math.round(nextY / rowHeight)));
        const currentMap = positions.value;
        const currentSlot = currentMap[itemId] ?? dragStartSlot.value;

        if (newSlot !== currentSlot) {
          const nextMap: Record<string, number> = {};
          const keys = Object.keys(currentMap);
          for (let i = 0; i < keys.length; i += 1) {
            const key = keys[i];
            const slot = currentMap[key];
            if (key === itemId) {
              nextMap[key] = newSlot;
            } else if (currentSlot < newSlot && slot > currentSlot && slot <= newSlot) {
              nextMap[key] = slot - 1;
            } else if (currentSlot > newSlot && slot >= newSlot && slot < currentSlot) {
              nextMap[key] = slot + 1;
            } else {
              nextMap[key] = slot;
            }
          }
          positions.set(nextMap);
        }
      })
      .onFinalize(() => {
        if (!didStart.value) return;
        didStart.set(false);
        const fromSlot = dragStartSlot.value;
        const finalSlot = positions.value[itemId] ?? fromSlot;
        activeId.set(null);
        scale.set(withTiming(1, { duration: 120 }));
        translateY.set(withSpring(finalSlot * rowHeight, SHIFT_SPRING));
        scheduleOnRN(onDragEnd, fromSlot, finalSlot);
      });

    if (!onPressItem) {
      return panGesture;
    }

    const tapGesture = Gesture.Tap().onEnd((_event, success) => {
      if (success) {
        scheduleOnRN(handleTap);
      }
    });

    return Gesture.Exclusive(panGesture, tapGesture);
  }, [
    canDrag,
    itemId,
    index,
    totalCount,
    rowHeight,
    positions,
    activeId,
    didStart,
    dragStartSlot,
    dragStartY,
    translateY,
    scale,
    onDragStart,
    onDragEnd,
    onPressItem,
    handleTap,
  ]);

  const animatedStyle = useAnimatedStyle(() => {
    const isDragging = activeId.value === itemId;
    return {
      transform: [{ translateY: translateY.value }, { scale: scale.value }],
      zIndex: isDragging ? 50 : 1,
      backgroundColor: isDragging ? '#FFF9F5' : '#FFFFFF',
      borderRadius: isDragging ? 16 : 0,
      shadowColor: '#F15C22',
      shadowOffset: { width: 0, height: isDragging ? 6 : 0 },
      shadowOpacity: isDragging ? 0.16 : 0,
      shadowRadius: isDragging ? 12 : 0,
      elevation: isDragging ? 6 : 0,
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.rowWrapper, { height: rowHeight }, animatedStyle]}>
        <View style={styles.rowInner}>{renderContent(item, index)}</View>
        {index < totalCount - 1 ? <View style={styles.divider} /> : null}
      </Animated.View>
    </GestureDetector>
  );
}

const DraggableRow = React.memo(DraggableRowInner) as typeof DraggableRowInner;

interface DraggableSortableListProps<T extends { id: string }> {
  items: readonly T[];
  rowHeight?: number;
  renderContent: (item: T, index: number) => React.ReactNode;
  onPressItem?: (item: T) => void;
  onDragStateChange: (isDragging: boolean) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function DraggableSortableList<T extends { id: string }>({
  items,
  rowHeight = 68,
  renderContent,
  onPressItem,
  onDragStateChange,
  onReorder,
}: DraggableSortableListProps<T>) {
  const positions = useSharedValue<Record<string, number>>(buildPositions(items));
  const activeId = useSharedValue<string | null>(null);

  const orderKey = items.map((item) => item.id).join('|');

  useEffect(() => {
    if (activeId.value !== null) return;
    const current = positions.value;
    const next = buildPositions(items);
    const currentKeys = Object.keys(current);
    const nextKeys = Object.keys(next);

    const needsSync =
      currentKeys.length !== nextKeys.length ||
      nextKeys.some((key) => current[key] !== next[key]);

    if (needsSync) {
      positions.set(next);
    }
  }, [orderKey, items, positions, activeId]);

  const handleDragStart = useCallback(() => {
    onDragStateChange(true);
  }, [onDragStateChange]);

  const handleDragEnd = useCallback(
    (from: number, to: number) => {
      onDragStateChange(false);
      if (from >= 0 && to >= 0 && from !== to) {
        onReorder(from, to);
      }
    },
    [onDragStateChange, onReorder],
  );

  return (
    <View style={[styles.listContainer, { height: items.length * rowHeight }]}>
      {items.map((item, index) => (
        <DraggableRow
          key={item.id}
          item={item}
          index={index}
          totalCount={items.length}
          rowHeight={rowHeight}
          positions={positions}
          activeId={activeId}
          renderContent={renderContent}
          onPressItem={onPressItem}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  listContainer: {
    position: 'relative',
  },
  rowWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  rowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  divider: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: '#F3F4F6',
  },
});