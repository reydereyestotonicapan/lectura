import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Radii, Spacing } from '../../theme';
import Icon, { IconName } from './Icon';

/**
 * Light feedback that does not block the screen, in place of system alerts:
 * a toast (a short notice at the bottom that goes away by itself) for errors
 * and confirmations of something already done, and a bottom sheet for longer
 * information. System alerts stay for questions that need an answer.
 *
 * Both can be called from anywhere (hooks, services); <FeedbackHost /> at the
 * app root draws them.
 */

export interface ToastOptions {
  icon?: IconName;
}

export interface SheetOptions {
  title: string;
  message: string;
  icon?: IconName;
}

type Toast = { id: number; message: string; icon?: IconName };

let toastListener: ((toast: Toast) => void) | null = null;
let sheetListener: ((sheet: SheetOptions) => void) | null = null;
let nextId = 1;

export function showToast(message: string, options: ToastOptions = {}): void {
  toastListener?.({ id: nextId++, message, icon: options.icon });
}

export function showSheet(sheet: SheetOptions): void {
  sheetListener?.(sheet);
}

/** Long enough to read: about 60 ms a character, between 3 and 7 seconds. */
export function toastDuration(message: string): number {
  return Math.min(7000, Math.max(3000, message.length * 60));
}

/** How far above the bottom edge the toast sits: clear of the tab bar. */
const TOAST_BOTTOM_OFFSET = 96;

export function FeedbackHost() {
  return (
    <>
      <ToastHost />
      <SheetHost />
    </>
  );
}

function ToastHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [opacity]);

  useEffect(() => {
    toastListener = (next) => {
      if (timer.current) clearTimeout(timer.current);
      setToast(next);
      opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      AccessibilityInfo.announceForAccessibility(next.message);
      timer.current = setTimeout(hide, toastDuration(next.message));
    };
    return () => {
      toastListener = null;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [opacity, hide]);

  if (!toast) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.toastWrap, { bottom: insets.bottom + TOAST_BOTTOM_OFFSET, opacity }]}
    >
      <Pressable
        onPress={hide}
        style={[styles.toast, { backgroundColor: colors.textPrimary }]}
        accessibilityRole="alert"
        accessibilityHint="Toca para cerrar"
      >
        {toast.icon ? <Icon name={toast.icon} size={16} color={colors.background} /> : null}
        <Text style={[styles.toastText, { color: colors.background }]}>{toast.message}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** Drag distance (points) past which letting go closes the sheet. */
const SHEET_CLOSE_DRAG = 80;

function SheetHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<SheetOptions | null>(null);
  const progress = useRef(new Animated.Value(0)).current; // 0 hidden, 1 shown
  const drag = useRef(new Animated.Value(0)).current;

  const close = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setSheet(null);
      drag.setValue(0);
    });
  }, [progress, drag]);

  useEffect(() => {
    sheetListener = (next) => {
      drag.setValue(0);
      setSheet(next);
      progress.setValue(0);
      Animated.timing(progress, { toValue: 1, duration: 240, useNativeDriver: true }).start();
    };
    return () => {
      sheetListener = null;
    };
  }, [progress, drag]);

  const pan = useRef(
    PanResponder.create({
      // Take the touch from the start (the button, a child, still gets its own taps).
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > SHEET_CLOSE_DRAG || g.vy > 1.2) closeRef.current();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      },
    })
  ).current;
  const closeRef = useRef(close);
  closeRef.current = close;

  if (!sheet) return null;

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }),
    drag
  );

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Cerrar" />
      </Animated.View>
      <Animated.View
        {...pan.panHandlers}
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            paddingBottom: insets.bottom + Spacing.lg,
            transform: [{ translateY }],
          },
        ]}
        accessibilityViewIsModal
      >
        <View style={[styles.handle, { backgroundColor: colors.borderMed }]} />
        <View style={styles.sheetTitleRow}>
          {sheet.icon ? <Icon name={sheet.icon} size={20} color={colors.primary} /> : null}
          <Text style={[styles.sheetTitle, { color: colors.textPrimary }]} accessibilityRole="header">
            {sheet.title}
          </Text>
        </View>
        <Text style={[styles.sheetMessage, { color: colors.textSecondary }]}>{sheet.message}</Text>
        <TouchableOpacity
          onPress={close}
          style={[styles.sheetButton, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.sheetButtonText, { color: colors.textInverse }]}>Entendido</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    maxWidth: 520,
  },
  toastText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.base,
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  sheetMessage: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  sheetButton: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: Radii.md,
  },
  sheetButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
