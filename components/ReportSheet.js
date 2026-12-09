import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Button, Field, Notice, Sheet } from './ui';
import { useKeyboardOpen } from './Screen';
import { sendReport } from '../utils/reportService';
import { getChat } from '../utils/logManager';
import { colors, fonts } from '../constants/theme';
import { scaleFont, scaleSize } from '../utils/responsive';

// Recent FlipBot answers are offered so a report can point at the exact one.
export default function ReportSheet({ visible, onClose }) {
  const [answers, setAnswers] = useState([]);
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const typing = useKeyboardOpen();

  useEffect(() => {
    if (!visible) return;
    setNote('');
    setReply('');
    setSent(false);
    setError(null);
    getChat().then((chat) => {
      const recent = chat.filter((m) => m.role === 'assistant' && m.id !== 'greeting').slice(-3).reverse().map((m) => m.content);
      setAnswers(recent);
    });
  }, [visible]);

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      await sendReport({ reply, note });
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={sent ? 'Report sent' : 'Report an AI answer'}>
      <View style={styles.body}>
        {sent ? (
          <>
            <Text style={styles.text}>Thanks. We read these and use them to fix what FlipBot gets wrong.</Text>
            <Button title="Done" onPress={onClose} />
          </>
        ) : (
          <>
            {typing ? null : (
              <Text style={styles.text}>
                {answers.length
                  ? 'Pick the FlipBot answer, or describe what any AI answer got wrong.'
                  : 'Tell us what the AI said and why it was wrong or offensive.'}
              </Text>
            )}
            {answers.length ? (
              <View accessibilityRole="radiogroup">
                {/* Only the picked one stays while typing, so Send isn't pushed under the keyboard. */}
                {(typing ? [reply] : [...answers, '']).map((a) => {
                  const on = a === reply;
                  return (
                    <Pressable
                      key={a || 'other'}
                      onPress={() => setReply(a)}
                      style={({ pressed }) => [styles.choice, pressed && { opacity: 0.6 }]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                    >
                      <Feather name={on ? 'check-circle' : 'circle'} size={scaleSize(18)} color={on ? colors.gold : colors.textMuted} />
                      <Text style={[styles.choiceText, on && { color: colors.text }]} numberOfLines={a ? 2 : 1}>
                        {a ? a.replace(/\*\*/g, '').replace(/\s+/g, ' ') : 'Something else'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <Field
              label={reply ? 'What was wrong? (optional)' : 'What happened?'}
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={1000}
              inputStyle={styles.input}
            />
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button title="Send report" icon="flag" onPress={send} loading={sending} disabled={!reply && !note.trim()} />
          </>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: scaleSize(14) },
  text: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14), lineHeight: scaleFont(21) },
  choice: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10), minHeight: 44, paddingVertical: scaleSize(6) },
  choiceText: { flex: 1, color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(13), lineHeight: scaleFont(19) },
  input: { minHeight: scaleSize(80), textAlignVertical: 'top' },
});
