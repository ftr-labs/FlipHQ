import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, ActivityIndicator, Modal, Platform, ScrollView,
  Animated, Easing, PanResponder, useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';
import { KeyboardSafe } from './Screen';
import { scaleFont, scaleSize } from '../utils/responsive';

export const Eyebrow = ({ children, style }) => <Text style={[styles.eyebrow, style]}>{children}</Text>;

export const Label = ({ children, style }) => <Text style={[styles.label, style]}>{children}</Text>;

export const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

export const Row = ({ label, value, valueColor, hint, last, strong, muted }) => (
  <View style={[styles.row, !last && styles.rowDivider]}>
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowLabel, strong && styles.rowLabelStrong]}>{label}</Text>
      {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
    </View>
    <Text style={[styles.rowValue, muted && styles.rowValueMuted, strong && styles.rowValueStrong, valueColor && { color: valueColor }]}>{value}</Text>
  </View>
);

export const Segmented = ({ options, value, onChange, accessibilityLabel }) => (
  <View style={styles.seg} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
    {options.map((o) => {
      const selected = o.key === value;
      return (
        <Pressable
          key={o.key}
          onPress={() => onChange(o.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          accessibilityLabel={[o.label, o.sub, o.badge].filter(Boolean).join(', ')}
          style={({ pressed }) => [styles.segItem, selected && styles.segItemOn, pressed && !selected && { opacity: 0.7 }]}
        >
          <View style={styles.segTop}>
            <Text style={[styles.segText, selected && styles.segTextOn]} numberOfLines={1}>{o.label}</Text>
            {o.badge ? <Text style={styles.segBadge}>{o.badge}</Text> : null}
          </View>
          {o.sub != null ? <Text style={[styles.segSub, o.subColor && { color: o.subColor }]} numberOfLines={1}>{o.sub}</Text> : null}
        </Pressable>
      );
    })}
  </View>
);

export const Button = ({ title, onPress, icon, variant = 'primary', disabled, loading, style, accessibilityLabel }) => {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const off = disabled && !loading;
  const fg = off && isPrimary ? colors.textMuted
    : isPrimary ? colors.navy : isDanger || variant === 'quietDanger' ? colors.red : variant === 'ghost' ? colors.textSecondary : colors.gold;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={({ pressed }) => [
        styles.btn,
        isPrimary && styles.btnPrimary,
        variant === 'secondary' && styles.btnSecondary,
        isDanger && styles.btnDanger,
        (variant === 'ghost' || variant === 'quietDanger') && styles.btnGhost,
        off && (isPrimary ? styles.btnPrimaryOff : styles.btnDisabled),
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Feather name={icon} size={scaleSize(17)} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
};

export const Chip = ({ label, selected, onPress, icon, small, count }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={count != null ? `${label}, ${count}` : undefined}
    accessibilityState={{ selected: !!selected }}
    style={({ pressed }) => [styles.chip, small && styles.chipSmall, selected && styles.chipSelected, pressed && { opacity: 0.8 }]}
  >
    {icon ? <Feather name={icon} size={scaleSize(13)} color={selected ? colors.gold : colors.textSecondary} /> : null}
    <Text style={[styles.chipText, small && styles.chipTextSmall, selected && styles.chipTextSelected]}>{label}</Text>
    {count != null ? <Text style={[styles.chipCount, small && styles.chipTextSmall, selected && styles.chipCountSelected]}>{count}</Text> : null}
  </Pressable>
);

export const Field = ({ label, hint, error, style, inputStyle, prefix, ...props }) => (
  <View style={style}>
    {label ? <Label style={{ marginBottom: scaleSize(8) }}>{label}</Label> : null}
    <View style={[styles.inputWrap, error && { borderColor: colors.red }]}>
      {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
      <TextInput
        placeholderTextColor={colors.placeholder}
        keyboardAppearance="dark"
        style={[styles.input, inputStyle]}
        accessibilityLabel={label}
        {...props}
      />
    </View>
    {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
  </View>
);

export const MoneyField = (props) => (
  <Field prefix="$" keyboardType="decimal-pad" placeholder="0" returnKeyType="done" {...props} />
);

export const LinkRow = ({ icon, label, onPress, last, right = 'external-link' }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="link"
    style={({ pressed }) => [styles.linkRow, !last && styles.rowDivider, pressed && { opacity: 0.7 }]}
  >
    {icon ? <Feather name={icon} size={scaleSize(16)} color={colors.gold} /> : null}
    <Text style={styles.linkText} numberOfLines={1}>{label}</Text>
    {right ? <Feather name={right} size={scaleSize(15)} color={colors.textMuted} /> : null}
  </Pressable>
);

export const Notice = ({ children, tone = 'info', icon }) => {
  const c = tone === 'error' ? colors.red : tone === 'warn' ? colors.amber : colors.textSecondary;
  return (
    <View style={[styles.notice, tone === 'error' && { borderColor: 'rgba(255,107,107,0.35)' }]}>
      <Feather name={icon || (tone === 'error' ? 'alert-circle' : 'info')} size={scaleSize(15)} color={c} style={{ marginTop: scaleSize(2) }} />
      <Text style={[styles.noticeText, { color: c }]}>{children}</Text>
    </View>
  );
};

// One motion for every overlay: the scrim fades, the panel rises on a spring and can be dragged down.
// onHidden runs once the overlay is fully gone, so the next native view (a picker, another modal) can present.
function ModalShell({ visible, onClose, onHidden, dismissable = true, floating, children }) {
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const hiddenRef = useRef(onHidden);
  hiddenRef.current = onHidden;
  const closeRef = useRef(onClose);
  closeRef.current = dismissable ? onClose : null;
  const shown = useRef(false);

  const fireHidden = useCallback(() => {
    if (!shown.current) return;
    shown.current = false;
    hiddenRef.current?.();
  }, []);

  useEffect(() => {
    if (visible) {
      shown.current = true;
      setMounted(true);
      drag.setValue(0);
      Animated.spring(progress, { toValue: 1, damping: 28, stiffness: 320, mass: 1, overshootClamping: true, useNativeDriver: true }).start();
      return undefined;
    }
    if (!shown.current) return undefined;
    let fallback;
    Animated.timing(progress, { toValue: 0, duration: 190, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (!finished) return;
      setMounted(false);
      // iOS reports the end of the native dismissal through onDismiss; this is only a safety net.
      fallback = setTimeout(fireHidden, Platform.OS === 'ios' ? 700 : 0);
    });
    return () => clearTimeout(fallback);
  }, [visible, progress, drag, fireHidden]);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !!closeRef.current,
    onMoveShouldSetPanResponder: (_, g) => !!closeRef.current && g.dy > 14 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 110 || g.vy > 1.1) closeRef.current?.();
      else Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 300, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 300, useNativeDriver: true }).start(),
  })).current;

  const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] }), drag);

  return (
    <Modal
      visible={mounted || visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => closeRef.current?.()}
      onDismiss={fireHidden}
    >
      <KeyboardSafe style={styles.overlay}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => closeRef.current?.()} accessibilityLabel="Close" importantForAccessibility="no" />
        </Animated.View>
        <Animated.View
          style={[floating ? styles.floatWrap : styles.sheetWrap, { transform: [{ translateY }] }]}
          accessibilityViewIsModal
          {...(floating ? pan.panHandlers : null)}
        >
          {typeof children === 'function' ? children(pan.panHandlers) : children}
        </Animated.View>
      </KeyboardSafe>
    </Modal>
  );
}

export const Sheet = ({ visible, onClose, onHidden, title, children, dismissable = true }) => {
  const insets = useSafeAreaInsets();
  return (
    <ModalShell visible={visible} onClose={onClose} onHidden={onHidden} dismissable={dismissable}>
      {(dragHandlers) => (
        <View style={[styles.sheet, { paddingBottom: insets.bottom + scaleSize(16) }]}>
          <View {...dragHandlers}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text>
              {dismissable ? (
                <Pressable onPress={onClose} hitSlop={10} style={styles.sheetClose} accessibilityRole="button" accessibilityLabel="Close">
                  <Feather name="x" size={scaleSize(16)} color={colors.text} />
                </Pressable>
              ) : null}
            </View>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
          >
            {children}
          </ScrollView>
        </View>
      )}
    </ModalShell>
  );
};

// Replaces the system alert. Actions with an icon render as a choice list; without, as stacked buttons.
// Usage: const { ask, dialog } = useDialog(); ask({ title, message, icon, tone, actions: [{ label, sub, icon, tone, onPress }] })
export function useDialog() {
  const [config, setConfig] = useState(null);
  const [open, setOpen] = useState(false);
  const pending = useRef(null);

  const closing = useRef(false);

  const ask = useCallback((c) => {
    pending.current = null;
    closing.current = false;
    setConfig(c);
    setOpen(true);
  }, []);

  // The first choice wins; taps during the hide animation are ignored.
  const close = (action) => {
    if (closing.current) return;
    closing.current = true;
    pending.current = action || null;
    setOpen(false);
  };

  const runPending = () => {
    const a = pending.current;
    pending.current = null;
    a?.();
  };

  const dialog = config ? <Dialog visible={open} {...config} onSelect={close} onHidden={runPending} /> : null;
  return { ask, dialog };
}

function Dialog({ visible, title, message, icon, tone, actions = [], cancelLabel = 'Cancel', onSelect, onHidden }) {
  const insets = useSafeAreaInsets();
  const list = actions.some((a) => a.icon);
  const accent = tone === 'danger' ? colors.red : colors.gold;
  return (
    <ModalShell visible={visible} onClose={() => onSelect(null)} onHidden={onHidden} floating>
      <View style={[styles.dialog, { marginBottom: Math.max(insets.bottom, scaleSize(12)) }]}>
        <View style={styles.dialogHandle} />
        {icon ? (
          <View style={[styles.dialogIcon, { backgroundColor: tone === 'danger' ? colors.redSoft : colors.raised }]}>
            <Feather name={icon} size={scaleSize(20)} color={accent} />
          </View>
        ) : null}
        {title ? <Text style={[styles.dialogTitle, !icon && list && styles.dialogTitleLeft]} accessibilityRole="header">{title}</Text> : null}
        {message ? <Text style={[styles.dialogMessage, !icon && list && styles.dialogTitleLeft]}>{message}</Text> : null}

        {list ? (
          <View style={styles.choiceList}>
            {actions.map((a, i) => (
              <Pressable
                key={a.label}
                onPress={() => onSelect(a.onPress)}
                accessibilityRole="button"
                accessibilityLabel={[a.label, a.sub].filter(Boolean).join(', ')}
                style={({ pressed }) => [styles.choice, i > 0 && styles.choiceDivider, pressed && styles.choicePressed]}
              >
                <View style={[styles.choiceIcon, a.tone === 'danger' && { backgroundColor: colors.redSoft }]}>
                  <Feather name={a.icon} size={scaleSize(18)} color={a.tone === 'danger' ? colors.red : colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.choiceLabel, a.tone === 'danger' && { color: colors.red }]}>{a.label}</Text>
                  {a.sub ? <Text style={styles.choiceSub}>{a.sub}</Text> : null}
                </View>
                <Feather name="chevron-right" size={scaleSize(16)} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.dialogButtons}>
            {actions.map((a) => (
              <Button key={a.label} title={a.label} variant={a.tone === 'danger' ? 'danger' : 'primary'} onPress={() => onSelect(a.onPress)} />
            ))}
          </View>
        )}
        <Button title={cancelLabel} variant="ghost" onPress={() => onSelect(null)} style={styles.dialogCancel} />
      </View>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    color: colors.textMuted,
    fontSize: scaleFont(11),
    fontFamily: fonts.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  label: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    fontFamily: fonts.bold,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: scaleSize(18),
    borderWidth: 1,
    borderColor: colors.line,
    padding: scaleSize(16),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scaleSize(9),
    minHeight: 40,
    gap: scaleSize(12),
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  rowLabel: { color: colors.textSecondary, fontSize: scaleFont(14), fontFamily: fonts.regular },
  rowLabelStrong: { color: colors.text, fontFamily: fonts.bold },
  rowHint: { color: colors.textMuted, fontSize: scaleFont(11.5), fontFamily: fonts.regular, marginTop: scaleSize(1) },
  rowValue: { color: colors.text, fontSize: scaleFont(14.5), fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  rowValueMuted: { color: colors.textSecondary, fontFamily: fonts.regular },
  rowValueStrong: { fontSize: scaleFont(17) },
  seg: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: scaleSize(14),
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderWidth: 1,
    borderColor: colors.line,
  },
  segItem: {
    flex: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(7),
    borderRadius: scaleSize(10),
  },
  segItemOn: { backgroundColor: colors.cardStrong, borderWidth: 1, borderColor: colors.goldLine },
  segTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleSize(6) },
  segText: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: scaleFont(13.5), textAlign: 'center' },
  segTextOn: { color: colors.text },
  segSub: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: scaleFont(15), textAlign: 'center', marginTop: scaleSize(1), fontVariant: ['tabular-nums'] },
  segBadge: {
    color: colors.navy,
    backgroundColor: colors.gold,
    fontFamily: fonts.bold,
    fontSize: scaleFont(10),
    paddingHorizontal: scaleSize(6),
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSize(8),
    minHeight: 50,
    paddingVertical: scaleSize(14),
    paddingHorizontal: scaleSize(18),
    borderRadius: scaleSize(14),
  },
  btnPrimary: {
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  btnSecondary: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: colors.goldLine },
  btnDanger: { backgroundColor: colors.redSoft, borderWidth: 1, borderColor: 'rgba(255,107,107,0.35)' },
  btnGhost: { minHeight: 44, paddingVertical: scaleSize(10) },
  btnDisabled: { opacity: 0.4, shadowOpacity: 0 },
  btnPrimaryOff: { backgroundColor: colors.cardStrong, shadowOpacity: 0, elevation: 0 },
  btnText: { fontFamily: fonts.bold, fontSize: scaleFont(15.5) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(6),
    minHeight: 40,
    paddingHorizontal: scaleSize(14),
    paddingVertical: scaleSize(9),
    borderRadius: scaleSize(12),
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipSmall: { minHeight: 34, paddingHorizontal: scaleSize(11), paddingVertical: scaleSize(6) },
  chipSelected: { backgroundColor: colors.raised, borderColor: colors.gold },
  chipText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14) },
  chipTextSmall: { fontSize: scaleFont(12.5) },
  chipTextSelected: { color: colors.gold, fontFamily: fonts.bold },
  chipCount: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(14), fontVariant: ['tabular-nums'] },
  chipCountSelected: { color: 'rgba(255,215,0,0.7)' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: scaleSize(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: scaleSize(14),
  },
  prefix: { color: colors.textSecondary, fontFamily: fonts.bold, fontSize: scaleFont(16), marginRight: scaleSize(4) },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: scaleFont(16),
    fontFamily: fonts.regular,
    paddingVertical: scaleSize(13),
    minHeight: 48,
  },
  hint: { color: colors.textMuted, fontSize: scaleFont(12), fontFamily: fonts.regular, marginTop: scaleSize(6) },
  errorText: { color: colors.red, fontSize: scaleFont(12), fontFamily: fonts.regular, marginTop: scaleSize(6) },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12), paddingVertical: scaleSize(13), minHeight: 48 },
  linkText: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: scaleFont(14.5) },
  notice: {
    flexDirection: 'row',
    gap: scaleSize(10),
    padding: scaleSize(12),
    borderRadius: scaleSize(12),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.035)',
  },
  noticeText: { flex: 1, fontFamily: fonts.regular, fontSize: scaleFont(13), lineHeight: scaleFont(19) },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: 'rgba(0,8,20,0.62)' },
  sheetWrap: { maxHeight: '88%' },
  floatWrap: { paddingHorizontal: scaleSize(10) },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: scaleSize(24),
    borderTopRightRadius: scaleSize(24),
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: scaleSize(20),
    paddingTop: scaleSize(8),
    flexShrink: 1,
  },
  sheetScroll: { marginHorizontal: -scaleSize(20) },
  sheetScrollContent: { paddingHorizontal: scaleSize(20), paddingBottom: scaleSize(12) },
  sheetHandle: {
    alignSelf: 'center',
    width: scaleSize(38),
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginBottom: scaleSize(12),
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: scaleSize(14) },
  sheetTitle: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(19) },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.cardStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: scaleSize(28),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: scaleSize(18),
    paddingTop: scaleSize(8),
    paddingBottom: scaleSize(6),
  },
  dialogHandle: {
    alignSelf: 'center',
    width: scaleSize(36),
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: scaleSize(18),
  },
  dialogIcon: {
    alignSelf: 'center',
    width: scaleSize(48),
    height: scaleSize(48),
    borderRadius: scaleSize(24),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scaleSize(14),
  },
  dialogTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(18), lineHeight: scaleFont(26), textAlign: 'center' },
  dialogTitleLeft: { textAlign: 'left', paddingHorizontal: scaleSize(4) },
  dialogMessage: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: scaleFont(14),
    lineHeight: scaleFont(21),
    textAlign: 'center',
    marginTop: scaleSize(6),
  },
  dialogButtons: { gap: scaleSize(10), marginTop: scaleSize(22) },
  dialogCancel: { marginTop: scaleSize(4) },
  choiceList: {
    marginTop: scaleSize(16),
    borderRadius: scaleSize(18),
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  choice: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(14), paddingHorizontal: scaleSize(14), minHeight: scaleSize(64) },
  choiceDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  choicePressed: { backgroundColor: colors.raised },
  choiceIcon: {
    width: scaleSize(38),
    height: scaleSize(38),
    borderRadius: scaleSize(12),
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(15.5) },
  choiceSub: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), marginTop: scaleSize(1) },
  pill: {
    paddingHorizontal: scaleSize(9),
    paddingVertical: scaleSize(3),
    borderRadius: scaleSize(999),
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillText: { fontFamily: fonts.bold, fontSize: scaleFont(11) },
});
