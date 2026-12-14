import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Line } from 'react-native-svg';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react-native';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import {
  formatMonthYear,
  isAtOrAfterCurrentMonth,
  parseDateKey,
  toDateKey,
} from '@/lib/format';

interface DateTimePickerModalProps {
  visible: boolean;
  dateKey: string;
  time: string;
  accentColor: string;
  onClose: () => void;
  onConfirm: (nextDateKey: string, nextTime: string) => void;
}

const DIAL_SIZE = 224;
const DIAL_CENTER = DIAL_SIZE / 2;
const HAND_RADIUS = 80;
const HAND_RADIUS_OUTER = 84;
const HAND_RADIUS_INNER = 52;
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const HOURS_24_INNER = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const;
const MINUTES_TICKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

interface MiniDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

function buildMiniCalendar(year: number, monthIndex: number): MiniDayCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: MiniDayCell[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const d = new Date(year, monthIndex, i - startOffset + 1);
    cells.push({
      dateKey: toDateKey(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
    });
  }
  return cells;
}

function parseTimeParts(timeStr: string): {
  hour24: number;
  minute: number;
} {
  const [hStr, mStr] = timeStr.split(':');
  const h24Raw = Number.parseInt(hStr ?? '', 10);
  const mRaw = Number.parseInt(mStr ?? '', 10);
  const hour24 = Number.isNaN(h24Raw) ? 12 : Math.max(0, Math.min(23, h24Raw));
  const minute = Number.isNaN(mRaw) ? 0 : Math.max(0, Math.min(59, mRaw));
  return { hour24, minute };
}

function pointToAngleDeg(x: number, y: number): number {
  const dx = x - DIAL_CENTER;
  const dy = y - DIAL_CENTER;
  const rad = Math.atan2(dy, dx);
  return ((rad * 180) / Math.PI + 90 + 360) % 360;
}

export const DateTimePickerModal = React.memo(function DateTimePickerModal({
  visible,
  dateKey,
  time,
  accentColor,
  onClose,
  onConfirm,
}: DateTimePickerModalProps) {
  const { t, i18n } = useTranslation();
  const is24Hour = i18n.language.startsWith('vi');
  const initialDate = parseDateKey(dateKey);
  const initialTime = parseTimeParts(time);

  const [activeTab, setActiveTab] = useState<'date' | 'time'>('date');
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [draftDateKey, setDraftDateKey] = useState(dateKey);

  const [hour24, setHour24] = useState(initialTime.hour24);
  const [minute, setMinute] = useState(initialTime.minute);
  const [clockMode, setClockMode] = useState<'hour' | 'minute'>('hour');

  useEffect(() => {
    if (!visible) return;
    const d = parseDateKey(dateKey);
    const parsedTime = parseTimeParts(time);
    setActiveTab('date');
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setDraftDateKey(dateKey);
    setHour24(parsedTime.hour24);
    setMinute(parsedTime.minute);
    setClockMode('hour');
  }, [visible, dateKey, time]);

  const clockModeRef = useRef(clockMode);
  clockModeRef.current = clockMode;
  const is24HourRef = useRef(is24Hour);
  is24HourRef.current = is24Hour;

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const isPm = hour24 >= 12;

  const cells = useMemo(() => buildMiniCalendar(viewYear, viewMonth), [viewYear, viewMonth]);
  const weekdays = t('history.weekdays', { returnObjects: true }) as string[];
  const todayKey = toDateKey(new Date());
  const isAtCurrentMonth = isAtOrAfterCurrentMonth(viewYear, viewMonth);

  const handleShiftMonth = (delta: number) => {
    if (delta > 0 && isAtCurrentMonth) return;
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const updateClockFromTouch = (x: number, y: number) => {
    const deg = pointToAngleDeg(x, y);
    if (clockModeRef.current === 'hour') {
      const step = Math.round(deg / 30) % 12;
      if (is24HourRef.current) {
        const dist = Math.hypot(x - DIAL_CENTER, y - DIAL_CENTER);
        if (dist < 68) {
          setHour24(step === 0 ? 0 : step + 12);
        } else {
          setHour24(step === 0 ? 12 : step);
        }
      } else {
        setHour24((prev) => {
          const wasPm = prev >= 12;
          const h12 = step === 0 ? 12 : step;
          return wasPm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
        });
      }
    } else {
      const min = Math.round(deg / 6) % 60;
      setMinute(min);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          updateClockFromTouch(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
        },
        onPanResponderMove: (evt) => {
          updateClockFromTouch(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
        },
        onPanResponderRelease: () => {
          if (clockModeRef.current === 'hour') {
            setClockMode('minute');
          }
        },
      }),
    [],
  );

  const isInner24Hour =
    is24Hour && clockMode === 'hour' && (hour24 === 0 || hour24 >= 13);
  const activeHandRadius =
    clockMode === 'hour'
      ? is24Hour
        ? isInner24Hour
          ? HAND_RADIUS_INNER
          : HAND_RADIUS_OUTER
        : HAND_RADIUS
      : HAND_RADIUS;
  const activeAngleDeg =
    clockMode === 'hour' ? (hour24 % 12) * 30 : minute * 6;
  const activeAngleRad = ((activeAngleDeg - 90) * Math.PI) / 180;
  const handX = DIAL_CENTER + activeHandRadius * Math.cos(activeAngleRad);
  const handY = DIAL_CENTER + activeHandRadius * Math.sin(activeAngleRad);

  const handleApply = () => {
    const safeDateKey = draftDateKey > todayKey ? todayKey : draftDateKey;
    const formattedTime = `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    onConfirm(safeDateKey, formattedTime);
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose} contentStyle={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              {t('dateTime.title', {
                defaultValue: is24Hour ? 'Chọn ngày & thời gian' : 'Select Date & Time',
              })}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          {/* Date / Time Tab Switcher */}
          <View style={styles.tabRow}>
            <Pressable
              onPress={() => setActiveTab('date')}
              style={[
                styles.tabBtn,
                activeTab === 'date' && [styles.tabBtnActive, { borderColor: accentColor }],
              ]}
            >
              <Calendar
                size={15}
                color={activeTab === 'date' ? accentColor : '#6B7280'}
              />
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'date' && { color: accentColor },
                ]}
              >
                {t('dateTime.dateTab')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('time')}
              style={[
                styles.tabBtn,
                activeTab === 'time' && [styles.tabBtnActive, { borderColor: accentColor }],
              ]}
            >
              <Clock
                size={15}
                color={activeTab === 'time' ? accentColor : '#6B7280'}
              />
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'time' && { color: accentColor },
                ]}
              >
                {t('dateTime.timeTab', {
                  defaultValue: is24Hour ? 'Thời gian' : 'Time',
                })}
              </Text>
            </Pressable>
          </View>

          {activeTab === 'date' ? (
            <View>
              {/* Month Switcher (blocked from future months) */}
              <View style={styles.monthBar}>
                <Pressable
                  onPress={() => handleShiftMonth(-1)}
                  hitSlop={8}
                  style={styles.navBtn}
                >
                  <ChevronLeft size={18} color="#374151" />
                </Pressable>
                <Text style={styles.monthLabel}>
                  {formatMonthYear(viewYear, viewMonth, i18n.language)}
                </Text>
                <Pressable
                  onPress={() => handleShiftMonth(1)}
                  disabled={isAtCurrentMonth}
                  hitSlop={8}
                  style={[styles.navBtn, isAtCurrentMonth && styles.navBtnDisabled]}
                >
                  <ChevronRight
                    size={18}
                    color={isAtCurrentMonth ? '#D1D5DB' : '#374151'}
                  />
                </Pressable>
              </View>

              {/* Weekday Row */}
              <View style={styles.weekRow}>
                {(Array.isArray(weekdays) ? weekdays : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']).map(
                  (wd, idx) => (
                    <View key={wd} style={styles.weekCell}>
                      <Text style={[styles.weekText, idx >= 5 && styles.weekendText]}>
                        {wd.replace('Thứ ', 'T')}
                      </Text>
                    </View>
                  ),
                )}
              </View>

              {/* Mini Calendar Grid */}
              <View style={styles.grid}>
                {cells.map((cell) => {
                  const isSelected = cell.dateKey === draftDateKey;
                  const isToday = cell.dateKey === todayKey;
                  const isFutureDay = cell.dateKey > todayKey;

                  return (
                    <Pressable
                      key={cell.dateKey}
                      disabled={isFutureDay}
                      onPress={() => {
                        setDraftDateKey(cell.dateKey);
                        if (!cell.inCurrentMonth) {
                          const d = parseDateKey(cell.dateKey);
                          setViewYear(d.getFullYear());
                          setViewMonth(d.getMonth());
                        }
                        setClockMode('hour');
                        setActiveTab('time');
                      }}
                      style={[
                        styles.dayCell,
                        isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                        !isSelected && isToday && styles.dayCellToday,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          (!cell.inCurrentMonth || isFutureDay) && styles.dayTextMuted,
                          isSelected && styles.dayTextSelected,
                        ]}
                      >
                        {cell.dayNumber}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={styles.clockSection}>
              <Text style={styles.selectTimeHint}>
                {clockMode === 'hour'
                  ? t('dateTime.hourModeHint')
                  : t('dateTime.minuteModeHint')}
              </Text>

              {/* Digital HH : MM (+ AM/PM for English only) */}
              <View style={styles.digitalRow}>
                <Pressable
                  onPress={() => setClockMode('hour')}
                  style={[
                    styles.digitBox,
                    clockMode === 'hour' && {
                      backgroundColor: '#FFF0EA',
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.digitText,
                      clockMode === 'hour' && { color: accentColor },
                    ]}
                  >
                    {String(is24Hour ? hour24 : hour12).padStart(2, '0')}
                  </Text>
                </Pressable>

                <Text style={styles.colon}>:</Text>

                <Pressable
                  onPress={() => setClockMode('minute')}
                  style={[
                    styles.digitBox,
                    clockMode === 'minute' && {
                      backgroundColor: '#FFF0EA',
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.digitText,
                      clockMode === 'minute' && { color: accentColor },
                    ]}
                  >
                    {String(minute).padStart(2, '0')}
                  </Text>
                </Pressable>

                {!is24Hour && (
                  <View style={styles.ampmCol}>
                    <Pressable
                      onPress={() =>
                        setHour24((prev) => (prev >= 12 ? prev - 12 : prev))
                      }
                      style={[
                        styles.ampmBtn,
                        !isPm && { backgroundColor: '#FFF0EA', borderColor: accentColor },
                      ]}
                    >
                      <Text style={[styles.ampmText, !isPm && { color: accentColor }]}>
                        AM
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setHour24((prev) => (prev < 12 ? prev + 12 : prev))
                      }
                      style={[
                        styles.ampmBtn,
                        isPm && { backgroundColor: '#FFF0EA', borderColor: accentColor },
                      ]}
                    >
                      <Text style={[styles.ampmText, isPm && { color: accentColor }]}>
                        PM
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Interactive Analog Clock Dial */}
              <View style={styles.dialContainer}>
                <Svg width={DIAL_SIZE} height={DIAL_SIZE}>
                  <Circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={DIAL_CENTER - 4}
                    fill="#FAF5EE"
                    stroke="#EFE6DA"
                    strokeWidth={1.5}
                  />
                  <Line
                    x1={DIAL_CENTER}
                    y1={DIAL_CENTER}
                    x2={handX}
                    y2={handY}
                    stroke={accentColor}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                  <Circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={4.5} fill={accentColor} />
                  <Circle
                    cx={handX}
                    cy={handY}
                    r={isInner24Hour ? 15 : 18}
                    fill={accentColor}
                  />
                </Svg>

                {/* Outer Dial Numbers */}
                {(clockMode === 'hour' ? HOURS_12 : MINUTES_TICKS).map((val, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180;
                  const radius =
                    clockMode === 'hour' && is24Hour ? HAND_RADIUS_OUTER : HAND_RADIUS;
                  const nx = DIAL_CENTER + radius * Math.cos(rad);
                  const ny = DIAL_CENTER + radius * Math.sin(rad);
                  const isSelected =
                    clockMode === 'hour'
                      ? is24Hour
                        ? val === hour24
                        : val === hour12
                      : Math.abs(val - minute) <= 2;

                  return (
                    <View
                      key={val}
                      pointerEvents="none"
                      style={[
                        styles.dialNumWrap,
                        { left: nx - 16, top: ny - 16 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dialNumText,
                          isSelected && styles.dialNumTextSelected,
                        ]}
                      >
                        {clockMode === 'minute'
                          ? String(val).padStart(2, '0')
                          : String(val)}
                      </Text>
                    </View>
                  );
                })}

                {/* Inner 24h Ring (00, 13..23) for Vietnamese */}
                {clockMode === 'hour' &&
                  is24Hour &&
                  HOURS_24_INNER.map((val, idx) => {
                    const rad = ((idx * 30 - 90) * Math.PI) / 180;
                    const nx = DIAL_CENTER + HAND_RADIUS_INNER * Math.cos(rad);
                    const ny = DIAL_CENTER + HAND_RADIUS_INNER * Math.sin(rad);
                    const isSelected = val === hour24;

                    return (
                      <View
                        key={`inner-${val}`}
                        pointerEvents="none"
                        style={[
                          styles.dialNumWrap,
                          { left: nx - 16, top: ny - 16 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dialInnerNumText,
                            isSelected && styles.dialNumTextSelected,
                          ]}
                        >
                          {String(val).padStart(2, '0')}
                        </Text>
                      </View>
                    );
                  })}

                {/* Dedicated Touch Surface */}
                <View
                  style={styles.touchOverlay}
                  pointerEvents="box-only"
                  {...panResponder.panHandlers}
                />
              </View>
            </View>
          )}

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>{t('dateTime.cancel')}</Text>
            </Pressable>
            <Pressable
              onPress={handleApply}
              style={[styles.confirmBtn, { backgroundColor: accentColor }]}
            >
              <Text style={styles.confirmText}>{t('dateTime.confirm')}</Text>
            </Pressable>
          </View>
    </AnimatedBottomSheet>
  );
});

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: 18,
    paddingBottom: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
  },
  tabBtnActive: {
    backgroundColor: '#FFF5F0',
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.35,
  },
  monthLabel: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  weekText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  weekendText: {
    color: '#EF4444',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  dayCell: {
    width: '14.2857%',
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellToday: {
    backgroundColor: '#FFF5F0',
    borderColor: '#FFD6C4',
  },
  dayText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  dayTextMuted: {
    color: '#D1D5DB',
  },
  dayTextSelected: {
    color: '#FFFFFF',
  },
  clockSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  selectTimeHint: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    marginBottom: 10,
  },
  digitalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  digitBox: {
    width: 72,
    height: 58,
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    borderWidth: 1.5,
    borderColor: '#EDE3D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontSize: 30,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  colon: {
    fontSize: 28,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#4B5563',
  },
  ampmCol: {
    gap: 4,
    marginLeft: 4,
  },
  ampmBtn: {
    width: 48,
    height: 27,
    borderRadius: 9,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ampmText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#6B7280',
  },
  dialContainer: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    position: 'relative',
  },
  dialNumWrap: {
    position: 'absolute',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialNumText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
  dialInnerNumText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  dialNumTextSelected: {
    color: '#FFFFFF',
  },
  touchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: DIAL_SIZE,
    height: DIAL_SIZE,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
});