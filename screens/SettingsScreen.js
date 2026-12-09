import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Platform, StyleSheet, ScrollView, Linking, Share, Pressable, TextInput } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, CommonActions } from '@react-navigation/native';
import Constants from 'expo-constants';
import Screen, { ScreenHeader, GUTTER, useBottomInset } from '../components/Screen';
import { Card, Chip, Label, LinkRow, Notice, useDialog } from '../components/ui';
import { colors, fonts } from '../constants/theme';
import ReportSheet from '../components/ReportSheet';
import { PRIVACY_URL, SUPPORT_URL } from '../constants/links';
import { PLATFORMS, PLATFORM_IDS, FEES_CHECKED, itemProfit, parseMoney } from '../utils/money';
import { toCsv } from '../utils/items';
import { clearAllData, getLoggedItems, getSettings, saveSettings } from '../utils/logManager';
import { scaleFont, scaleSize } from '../utils/responsive';

export default function SettingsScreen({ navigation }) {
  const bottomInset = useBottomInset();
  const [settings, setSettings] = useState(null);
  const [minText, setMinText] = useState('');
  const [error, setError] = useState(null);
  const [reporting, setReporting] = useState(false);
  const { ask, dialog } = useDialog();

  useFocusEffect(useCallback(() => {
    getSettings().then((s) => {
      setSettings(s);
      setMinText(String(s.minProfit));
    });
  }, []));

  const update = async (changes) => {
    setError(null);
    try {
      setSettings(await saveSettings(changes));
    } catch {
      setError("Couldn't save that setting.");
    }
  };

  const exportCsv = async () => {
    try {
      const items = await getLoggedItems();
      if (!items.length) {
        ask({ icon: 'inbox', title: 'Nothing to export yet', message: 'Log a find first, then you can export your inventory as a spreadsheet.', cancelLabel: 'OK' });
        return;
      }
      await Share.share({ message: toCsv(items, (i) => itemProfit(i, settings)), title: 'FlipHQ inventory' });
    } catch {
      setError("Couldn't export your inventory.");
    }
  };

  const commitMin = async () => {
    const v = parseMoney(minText);
    if (v == null) setMinText(String(settings.minProfit));
    else if (v !== settings.minProfit) await update({ minProfit: v });
  };

  // Covers Android's back button and the swipe, which don't blur the field.
  const commitRef = useRef(commitMin);
  commitRef.current = commitMin;
  useEffect(() => navigation.addListener('beforeRemove', () => commitRef.current()), [navigation]);

  const wipe = () =>
    ask({
      icon: 'trash-2',
      tone: 'danger',
      title: 'Delete everything?',
      message: 'Your inventory, saved spots, FlipBot chat and settings will be erased from this phone. This cannot be undone.',
      actions: [{
        label: 'Delete everything',
        tone: 'danger',
        onPress: async () => {
          if (await clearAllData()) {
            navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Home' }] }));
          } else {
            setError("Couldn't delete your data. Try again.");
          }
        },
      }],
      cancelLabel: 'Keep my data',
    });

  if (!settings) return <Screen><ScreenHeader title="Settings" onBack={() => navigation.goBack()} /></Screen>;

  const version = Constants.expoConfig?.version ?? '';
  const build = Platform.OS === 'ios' ? Constants.expoConfig?.ios?.buildNumber : Constants.expoConfig?.android?.versionCode;

  return (
    <Screen scroll>
      <ScreenHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset + scaleSize(32) }]} keyboardShouldPersistTaps="handled">
        {error ? <Notice tone="error">{error}</Notice> : null}

        <View style={styles.section}>
          <Label>Selling</Label>
          <Card style={styles.group}>
            <View style={styles.item}>
              <Text style={styles.itemTitle}>Where you usually sell</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
                <Chip small label="Best for each item" selected={settings.platform === 'auto'} onPress={() => update({ platform: 'auto' })} />
                {PLATFORM_IDS.map((id) => (
                  <Chip key={id} small label={PLATFORMS[id].label} selected={settings.platform === id} onPress={() => update({ platform: id })} />
                ))}
              </ScrollView>
              <Text style={styles.small}>Estimates use this platform's fees and shipping. Fees checked {FEES_CHECKED}.</Text>
            </View>
            <View style={[styles.item, styles.divider]}>
              <View style={styles.inline}>
                <Text style={[styles.itemTitle, { flex: 1 }]}>Minimum profit</Text>
                <View style={styles.moneyWrap}>
                  <Text style={styles.moneyPrefix}>$</Text>
                  <TextInput
                    value={minText}
                    onChangeText={setMinText}
                    onBlur={commitMin}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    keyboardAppearance="dark"
                    style={styles.moneyInput}
                    accessibilityLabel="Minimum profit per flip"
                  />
                </View>
              </View>
              <Text style={styles.small}>The least a flip should clear to be worth your time. It sets Buy or Pass and the most to pay.</Text>
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <Label>Your data</Label>
          <Card style={styles.group}>
            <LinkRow icon="share" label="Export inventory (CSV)" right="chevron-right" onPress={exportCsv} />
            <View style={[styles.linkLike, styles.divider]}>
              <Feather name="cpu" size={scaleSize(16)} color={colors.gold} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowText}>AI features</Text>
                <Text style={styles.small}>{settings.aiConsent ? 'On. Items you log and chats go to Claude AI.' : "Off. We'll ask before sending anything."}</Text>
              </View>
              {settings.aiConsent ? (
                <Pressable onPress={() => update({ aiConsent: false })} hitSlop={10} accessibilityRole="button" style={styles.textBtn}>
                  <Text style={styles.textBtnLabel}>Turn off</Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable onPress={wipe} accessibilityRole="button" style={({ pressed }) => [styles.linkLike, styles.divider, pressed && { opacity: 0.7 }]}>
              <Feather name="trash-2" size={scaleSize(16)} color={colors.red} />
              <Text style={[styles.rowText, { color: colors.red, flex: 1 }]}>Delete all my data</Text>
            </Pressable>
          </Card>
          <Text style={styles.small}>
            No accounts and no ads. Your inventory, photos and chats stay on this phone. When you use Log, FlipBot or Find,
            what you type, your photo or your location goes through FlipHQ's server to Claude AI, eBay or Google to answer you.
            A random device ID and daily usage counts are kept to prevent abuse.
          </Text>
        </View>

        <View style={styles.section}>
          <Label>About</Label>
          <Card style={styles.group}>
            <LinkRow icon="shield" label="Privacy policy" onPress={() => Linking.openURL(PRIVACY_URL)} />
            <LinkRow icon="life-buoy" label="Help and support" onPress={() => Linking.openURL(SUPPORT_URL)} />
            <LinkRow icon="flag" label="Report an AI answer" right="chevron-right" onPress={() => setReporting(true)} last />
          </Card>
        </View>

        <Text style={styles.footer}>
          FlipHQ {version}{build ? ` (${build})` : ''} · made by studioFTR
        </Text>
      </ScrollView>
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} />
      {dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: GUTTER, paddingTop: scaleSize(4), gap: scaleSize(22) },
  section: { gap: scaleSize(10) },
  group: { paddingVertical: scaleSize(2) },
  item: { paddingVertical: scaleSize(12), gap: scaleSize(10) },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.14)' },
  itemTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(14.5) },
  chipScroll: { marginHorizontal: -scaleSize(16) },
  chips: { gap: scaleSize(8), paddingHorizontal: scaleSize(16) },
  inline: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12) },
  moneyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: scaleSize(96),
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: scaleSize(10),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: scaleSize(10),
  },
  moneyPrefix: { color: colors.textSecondary, fontFamily: fonts.bold, fontSize: scaleFont(15) },
  moneyInput: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(16), minHeight: 40, textAlign: 'right' },
  linkLike: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12), paddingVertical: scaleSize(12), minHeight: 48 },
  rowText: { color: colors.text, fontFamily: fonts.regular, fontSize: scaleFont(14.5) },
  textBtn: { minHeight: 32, justifyContent: 'center' },
  textBtnLabel: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13.5) },
  small: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), lineHeight: scaleFont(18) },
  footer: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12), textAlign: 'center' },
});
