import React, { useRef, useState } from 'react';
import { Text, View, StyleSheet, Linking } from 'react-native';
import { Sheet, Button } from './ui';
import { getSettings, saveSettings } from '../utils/logManager';
import { colors, fonts } from '../constants/theme';
import { scaleFont, scaleSize } from '../utils/responsive';
import { PRIVACY_URL } from '../constants/links';

/**
 * Asks once before anything is sent to a third-party AI (Apple guideline 5.1.2(i)).
 * Usage: const { ensureConsent, consentSheet } = useAiConsent();
 *        if (!(await ensureConsent())) return;
 */
export function useAiConsent() {
  const [visible, setVisible] = useState(false);
  const resolver = useRef(null);

  const ensureConsent = async () => {
    const settings = await getSettings();
    if (settings.aiConsent) return true;
    setVisible(true);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  };

  const answer = useRef(false);

  const finish = async (agreed) => {
    answer.current = agreed;
    setVisible(false);
    if (agreed) {
      try {
        await saveSettings({ aiConsent: true });
      } catch {
        // Consent still applies to this session; we'll ask again next time.
      }
    }
  };

  // Resolve only once the sheet is gone, so a loading overlay or picker can present cleanly.
  const settle = () => {
    resolver.current?.(answer.current);
    resolver.current = null;
    answer.current = false;
  };

  const consentSheet = (
    <Sheet visible={visible} onClose={() => finish(false)} onHidden={settle} title="Before we use AI">
      <View style={styles.body}>
        <Text style={styles.text}>
          To identify your item and answer questions, FlipHQ sends what you type, and any photo you take,
          to Anthropic's Claude AI through FlipHQ's server. Item names are also looked up on eBay for prices.
        </Text>
        <Text style={styles.text}>
          Nothing is tied to your name or an account. Photos aren't stored on our server, and Anthropic doesn't
          train on them. Your inventory stays on this phone.
        </Text>
        <Text style={styles.link} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">
          Read the privacy policy
        </Text>
      </View>
      <Button title="Agree and continue" onPress={() => finish(true)} />
      <Button title="Not now" variant="ghost" onPress={() => finish(false)} style={{ marginTop: scaleSize(4) }} />
    </Sheet>
  );

  return { ensureConsent, consentSheet };
}

const styles = StyleSheet.create({
  body: { gap: scaleSize(12), marginBottom: scaleSize(20) },
  text: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14), lineHeight: scaleFont(21) },
  link: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(14) },
});
