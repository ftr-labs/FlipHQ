// HomeScreen.js — Bento redesign
// Made by JN at studioFTR
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Platform,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Screen, { GUTTER } from '../components/Screen';
import { useFocusEffect } from '@react-navigation/native';
import { getLoggedItems, getSettings } from '../utils/logManager';
import { summarize, formatMoney } from '../utils/money';
import { STATUSES, STATUS_LABELS } from '../utils/items';
import { colors, STATUS_COLORS } from '../constants/theme';
import { scaleFont, scaleSize } from '../utils/responsive';

export default function HomeScreen({ navigation }) {
  const [summary, setSummary] = useState(null);
  const [itemCount, setItemCount] = useState(0);

  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const breatheAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(3600),
      ])
    );
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breatheAnim, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(breatheAnim, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    shimmerLoop.start();
    if (Platform.OS === 'ios') breatheLoop.start();
    return () => {
      shimmerLoop.stop();
      breatheLoop.stop();
    };
  }, [shimmerAnim, breatheAnim]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      (async () => {
        try {
          const [items, settings] = await Promise.all([getLoggedItems(), getSettings()]);
          if (!isActive) return;
          setSummary(summarize(items, settings));
          setItemCount(items.length);
        } catch {
          if (isActive) setSummary(null);
        }
      })();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [scaleSize(-140), scaleSize(440)],
  });

  const glowShadowOpacity = breatheAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.65],
  });

  const active = summary ? summary.counts.found + summary.counts.ready + summary.counts.listed : 0;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.wordmark}>
            <Text style={styles.wordmarkFlip}>Flip</Text>
            <Text style={styles.wordmarkHQ}>HQ</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('Settings')}
            style={styles.infoBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Settings"
          >
            <Feather name="settings" size={scaleSize(16)} color="#FFD700" />
          </Pressable>
        </View>

        <Pressable
          onPress={() => navigation.navigate('MyFinds')}
          style={({ pressed }) => [styles.ledger, pressed && { opacity: 0.9 }]}
          accessibilityRole="button"
          accessibilityLabel={`Profit made ${formatMoney(summary?.realized ?? 0)}. ${active} items in progress. Open inventory.`}
        >
          <View style={styles.ledgerTop}>
            <View>
              <Text style={styles.ledgerLabel}>Profit made</Text>
              <Text style={[styles.ledgerHeroValue, (summary?.realized ?? 0) < 0 && { color: colors.red }]}>
                {formatMoney(summary?.realized ?? 0)}
              </Text>
            </View>
            <View style={styles.ledgerSide}>
              <Text style={styles.ledgerLabel}>Expected</Text>
              <Text style={styles.ledgerSideValue}>{formatMoney(summary?.potential ?? 0)}</Text>
            </View>
          </View>
          <View style={styles.stages}>
            {STATUSES.map((s) => (
              <Pressable
                key={s}
                style={styles.stage}
                onPress={() => navigation.navigate('MyFinds', { filter: s })}
                accessibilityRole="button"
                accessibilityLabel={`${summary?.counts[s] ?? 0} ${STATUS_LABELS[s]}`}
              >
                <View style={[styles.stageDot, { backgroundColor: STATUS_COLORS[s] }]} />
                <Text style={styles.stageCount}>{summary?.counts[s] ?? 0}</Text>
                <Text style={styles.stageLabel}>{STATUS_LABELS[s]}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>

        <View style={styles.bento}>
          <Pressable
            onPress={() => navigation.navigate('Log')}
            style={({ pressed }) => [styles.heroPress, pressed && styles.tilePressed]}
            accessibilityRole="button"
            accessibilityLabel="Log a find. Snap it or describe it."
          >
            <Animated.View style={[styles.heroShadowWrap, { shadowOpacity: glowShadowOpacity }]}>
              <LinearGradient
                colors={['#ffe580', '#FFD700', '#e6c200']}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.7, y: 1 }}
                style={styles.heroTile}
              >
                <View style={styles.heroLeft}>
                  <View style={styles.heroIcon}>
                    <Feather name="camera" size={scaleSize(22)} color="#001f3f" />
                  </View>
                  <View>
                    <Text style={styles.heroLabel}>Log a find</Text>
                    <Text style={styles.heroSub}>Snap it, get the price, buy or pass</Text>
                  </View>
                </View>
                <Feather name="chevron-right" size={scaleSize(20)} color="rgba(0,31,63,0.5)" />
                <Animated.View
                  pointerEvents="none"
                  style={[styles.shimmerBar, { transform: [{ translateX: shimmerTranslate }, { rotate: '12deg' }] }]}
                >
                  <LinearGradient
                    colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </LinearGradient>
            </Animated.View>
          </Pressable>

          <View style={styles.row2}>
            <Pressable
              onPress={() => navigation.navigate('Find')}
              style={({ pressed }) => [styles.midTile, { borderColor: 'rgba(96,165,250,0.28)' }, pressed && styles.tilePressed]}
              accessibilityRole="button"
              accessibilityLabel="Find. Thrift stores and sales nearby."
            >
              <View style={[styles.tileIcon, { backgroundColor: 'rgba(96,165,250,0.16)' }]}>
                <Feather name="map-pin" size={scaleSize(17)} color={colors.blue} />
              </View>
              <View>
                <Text style={styles.tileLabel}>Find</Text>
                <Text style={styles.tileSub}>Thrift spots nearby</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('FlipBot')}
              style={({ pressed }) => [styles.midTile, { borderColor: 'rgba(244,114,182,0.28)' }, pressed && styles.tilePressed]}
              accessibilityRole="button"
              accessibilityLabel="FlipBot. Ask your sidekick."
            >
              <View style={[styles.tileIcon, { backgroundColor: 'rgba(244,114,182,0.16)' }]}>
                <Feather name="message-circle" size={scaleSize(17)} color={colors.pink} />
              </View>
              <View>
                <Text style={styles.tileLabel}>FlipBot</Text>
                <Text style={styles.tileSub}>Ask your sidekick</Text>
              </View>
            </Pressable>
          </View>

          <Pressable
            onPress={() => navigation.navigate('MyFinds')}
            style={({ pressed }) => [styles.invTile, pressed && styles.tilePressed]}
            accessibilityRole="button"
            accessibilityLabel={`Inventory, ${itemCount} items`}
          >
            <View style={[styles.tileIcon, { backgroundColor: 'rgba(167,139,250,0.16)' }]}>
              <Feather name="box" size={scaleSize(17)} color={colors.purple} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tileLabel}>Inventory</Text>
              <Text style={styles.tileSub}>
                {itemCount ? `${itemCount} item${itemCount === 1 ? '' : 's'} · fix, list and sell` : 'Your finds, from shelf to sold'}
              </Text>
            </View>
            <Feather name="chevron-right" size={scaleSize(18)} color={colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.ribbon}>
          <Pressable
            onPress={() => navigation.navigate('HowItWorks')}
            style={({ pressed }) => [styles.ribbonBtn, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
          >
            <Feather name="help-circle" size={scaleSize(14)} color={colors.textMuted} />
            <Text style={styles.ribbonText}>How it works</Text>
          </Pressable>
        </View>
      </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    minHeight: scaleSize(540),
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(12),
    paddingBottom: scaleSize(12),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scaleSize(28),
  },
  wordmark: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordmarkFlip: {
    fontSize: scaleFont(22),
    fontFamily: 'Poppins-SemiBold',
    color: '#fff',
  },
  wordmarkHQ: {
    fontSize: scaleFont(22),
    fontFamily: 'Poppins-SemiBold',
    color: '#FFD700',
  },
  infoBtn: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: scaleSize(17),
    backgroundColor: 'rgba(255, 215, 0, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.25)',
  },
  ledger: {
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: scaleSize(18),
    padding: scaleSize(16),
    paddingBottom: scaleSize(10),
    marginBottom: scaleSize(16),
  },
  ledgerTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  ledgerSide: {
    alignItems: 'flex-end',
    paddingBottom: scaleSize(8),
  },
  ledgerLabel: {
    fontSize: scaleFont(10.5),
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.textMuted,
    fontFamily: 'Poppins-SemiBold',
    marginBottom: scaleSize(2),
  },
  ledgerHeroValue: {
    fontSize: scaleFont(34),
    fontFamily: 'Poppins-SemiBold',
    color: '#FFD700',
    lineHeight: scaleFont(50),
  },
  ledgerSideValue: {
    fontSize: scaleFont(18),
    fontFamily: 'Poppins-SemiBold',
    color: colors.text,
  },
  stages: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
    marginTop: scaleSize(8),
    paddingTop: scaleSize(6),
  },
  stage: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSize(5),
    minHeight: 36,
  },
  stageDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  stageCount: {
    color: colors.text,
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(13),
  },
  stageLabel: {
    color: colors.textMuted,
    fontFamily: 'Poppins-Regular',
    fontSize: scaleFont(11.5),
  },
  bento: {
    flex: 1,
    gap: scaleSize(12),
    marginBottom: scaleSize(16),
  },
  heroPress: {
    flex: 2,
    minHeight: scaleSize(120),
  },
  heroShadowWrap: {
    flex: 1,
    borderRadius: scaleSize(20),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 30,
    elevation: 8,
  },
  heroTile: {
    flex: 1,
    borderRadius: scaleSize(20),
    padding: scaleSize(20),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroLeft: {
    flexShrink: 1,
    flex: 1,
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  heroIcon: {
    width: scaleSize(46),
    height: scaleSize(46),
    borderRadius: scaleSize(13),
    backgroundColor: 'rgba(0,31,63,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    fontSize: scaleFont(17),
    fontFamily: 'Poppins-SemiBold',
    color: '#001f3f',
  },
  heroSub: {
    fontSize: scaleFont(11),
    color: 'rgba(0,31,63,0.62)',
    fontFamily: 'Poppins-Regular',
    marginTop: scaleSize(2),
  },
  shimmerBar: {
    position: 'absolute',
    top: scaleSize(-40),
    left: 0,
    width: scaleSize(90),
    height: scaleSize(260),
  },
  row2: {
    flex: 1.05,
    minHeight: scaleSize(130),
    flexDirection: 'row',
    gap: scaleSize(12),
  },
  midTile: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderRadius: scaleSize(20),
    padding: scaleSize(16),
  },
  tileIcon: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: scaleSize(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-SemiBold',
    color: '#fff',
  },
  tileSub: {
    fontSize: scaleFont(11.5),
    color: colors.textMuted,
    fontFamily: 'Poppins-Regular',
    marginTop: scaleSize(2),
  },
  invTile: {
    flex: 0.62,
    minHeight: scaleSize(76),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(14),
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.28)',
    borderRadius: scaleSize(20),
    paddingHorizontal: scaleSize(16),
  },
  tilePressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.95,
  },
  ribbon: {
    paddingTop: scaleSize(4),
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  ribbonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSize(7),
    paddingVertical: scaleSize(12),
  },
  ribbonText: {
    color: colors.textMuted,
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(12),
    letterSpacing: 0.2,
  },
});
