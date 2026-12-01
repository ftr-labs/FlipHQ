import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { scaleFont, scaleSize } from '../utils/responsive';

export const GUTTER = scaleSize(20);

export const useBottomInset = () => useSafeAreaInsets().bottom;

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
      <Pressable onPress={onBack} style={styles.sideSlot} hitSlop={8}>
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
