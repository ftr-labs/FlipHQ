import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Keyboard, Platform, KeyboardAvoidingView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { scaleFont, scaleSize } from '../utils/responsive';

export const GUTTER = scaleSize(20);

export const useBottomInset = () => useSafeAreaInsets().bottom;

export const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
};

// React Native's KeyboardAvoidingView leaves its padding behind on Android's edge-to-edge
// windows after the keyboard closes, so Android tracks the keyboard height itself.
export function KeyboardSafe({ children, style }) {
  const bottom = useSafeAreaInsets().bottom;
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'ios') return undefined;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates?.height ?? 0));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (Platform.OS === 'ios') return <KeyboardAvoidingView behavior="padding" style={style}>{children}</KeyboardAvoidingView>;
  // Android reports the keyboard height without the navigation bar under it.
  return <View style={[style, { paddingBottom: height ? height + bottom : 0 }]}>{children}</View>;
}

// A footer pinned above the keyboard doesn't need the home-indicator gap underneath it.
export const useFooterInset = () => {
  const bottom = useSafeAreaInsets().bottom;
  return useKeyboardOpen() ? 0 : bottom;
};

export default function Screen({ children, style, scroll = false }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={['#06305c', '#001f3f', '#00152b']}
      locations={[0, 0.45, 1]}
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: scroll ? 0 : insets.bottom }, style]}
    >
      <StatusBar style="light" />
      {children}
    </LinearGradient>
  );
}

export function ScreenHeader({ title, subtitle, onBack, right }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} style={styles.sideSlot} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
        <Feather name="arrow-left" size={scaleSize(22)} color="#FFD700" />
      </Pressable>
      <View style={styles.center}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.sideSlot, styles.rightSlot]}>{right}</View>
    </View>
  );
}

const SLOT = Math.max(scaleSize(40), 44);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#001f3f',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(8),
    paddingBottom: scaleSize(16),
  },
  sideSlot: {
    width: SLOT,
    height: SLOT,
    justifyContent: 'center',
  },
  rightSlot: {
    alignItems: 'flex-end',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: scaleSize(8),
  },
  title: {
    color: '#fff',
    fontSize: scaleFont(20),
    fontFamily: 'Poppins-SemiBold',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: scaleFont(12),
    fontFamily: 'Poppins-Regular',
    marginTop: scaleSize(1),
  },
});
