import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, FlatList, Image, Animated, Easing, Linking, AccessibilityInfo } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Screen, { ScreenHeader, GUTTER, useFooterInset, KeyboardSafe } from '../components/Screen';
import { useDialog } from '../components/ui';
import { sendMessageToFlipBot, MAX_MESSAGE_LENGTH } from '../utils/aiService';
import { getChat, saveChat } from '../utils/logManager';
import { useAiConsent } from '../components/AiConsent';
import { colors, fonts } from '../constants/theme';
import { getItemPhoto } from '../utils/photo';
import { scaleFont, scaleSize } from '../utils/responsive';

const BODY = 'rgba(255,255,255,0.86)';
const strong = { fontFamily: fonts.bold, color: colors.text };

const renderInline = (text, baseStyle) =>
  text.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\n]+\*)/g).map((part, i) => {
    if (part.startsWith('***') && part.endsWith('***')) return <Text key={i} style={[baseStyle, strong]}>{part.slice(3, -3)}</Text>;
    if (part.startsWith('**') && part.endsWith('**')) return <Text key={i} style={[baseStyle, strong]}>{part.slice(2, -2)}</Text>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <Text key={i} style={[baseStyle, { color: colors.textSecondary }]}>{part.slice(1, -1)}</Text>;
    }
    return <Text key={i} style={baseStyle}>{part}</Text>;
  });

// FlipBot is told to lead with the verdict, so the first plain line is set as a lead, like a headline.
const Reply = ({ text }) => {
  let leadDone = false;
  return (
    <View>
      {text.split('\n').map((line, i) => {
        if (!line.trim()) return <View key={i} style={{ height: scaleSize(10) }} />;
        if (/^[-_]{3,}$/.test(line.trim())) return <View key={i} style={styles.rule} />;
        const heading = line.match(/^#{1,3}\s+(.*)/);
        if (heading) return <Text key={i} style={[styles.body, styles.heading]}>{renderInline(heading[1], [styles.body, strong])}</Text>;
        const bullet = line.match(/^\s*[-*•]\s+(.*)/);
        const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)/);
        if (bullet || numbered) {
          leadDone = true;
          return (
            <View key={i} style={styles.listRow}>
              {bullet ? <View style={styles.bulletDot} /> : <Text style={[styles.body, styles.listNum]}>{numbered[1]}.</Text>}
              <Text style={[styles.body, { flex: 1 }]}>{renderInline(bullet ? bullet[1] : numbered[2], styles.body)}</Text>
            </View>
          );
        }
        const plain = line.replace(/\*\*/g, '');
        if (!leadDone && plain.length <= 100) {
          leadDone = true;
          return <Text key={i} style={styles.lead}>{renderInline(plain, styles.lead)}</Text>;
        }
        leadDone = true;
        return <Text key={i} style={styles.body}>{renderInline(line, styles.body)}</Text>;
      })}
    </View>
  );
};

const Entrance = ({ animate, children, style }) => {
  const v = useRef(new Animated.Value(animate ? 0 : 1)).current;
  useEffect(() => {
    if (animate) Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [animate, v]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
};

const Thinking = ({ label }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  useEffect(() => { AccessibilityInfo.announceForAccessibility(label); }, [label]);
  return (
    <View style={styles.thinking} accessible accessibilityLiveRegion="polite" accessibilityLabel={label}>
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={[styles.dot, {
              opacity: v.interpolate({ inputRange: [0, 0.2 + i * 0.2, 0.4 + i * 0.2, 1], outputRange: [0.25, 1, 0.25, 0.25], extrapolate: 'clamp' }),
              transform: [{ translateY: v.interpolate({ inputRange: [0, 0.2 + i * 0.2, 0.4 + i * 0.2, 1], outputRange: [0, -3, 0, 0], extrapolate: 'clamp' }) }],
            }]}
          />
        ))}
      </View>
      <Text style={styles.thinkingText}>{label}</Text>
    </View>
  );
};

const GENERAL_PROMPTS = [
  { icon: 'camera', text: 'Is this worth flipping?', photo: true },
  { icon: 'trending-up', text: 'What sells fastest right now?' },
  { icon: 'tag', text: 'How do I price with no comps?' },
  { icon: 'package', text: 'How do I ship bulky stuff cheap?' },
];

const itemPrompts = () => [
  { icon: 'tag', text: 'What should I list it at?' },
  { icon: 'file-text', text: 'Write the listing for me' },
  { icon: 'map', text: 'Where will it sell best?' },
  { icon: 'tool', text: 'Is fixing it worth it?' },
];

const PHOTO_QUESTION = 'What is this, and is it worth flipping?';
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// A general-chat answer outlives the screen, so leaving while FlipBot is typing doesn't lose it.
let inflight = null;

export default function FlipBotScreen({ navigation, route }) {
  const { item, prompt } = route.params || {};
  const { ensureConsent, consentSheet } = useAiConsent();
  const { ask, dialog } = useDialog();
  const footerInset = useFooterInset();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState(prompt || '');
  const [photo, setPhoto] = useState(null);
  const [pending, setPending] = useState(null);
  const [restored, setRestored] = useState(!!item);
  const listRef = useRef(null);
  const listHeight = useRef(0);
  const isLoading = !!pending;
  const sending = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const receive = (request) => {
    setPending(request.label);
    return request.answer.then((message) => {
      if (!alive.current) return;
      if (inflight === request) inflight = null;
      setMessages((prev) => [...prev, message]);
      setPending(null);
    });
  };

  // Not scrollToEnd: it leaves out the list's gap and bottom padding, hiding the typing row.
  const scrollToBottom = () => listRef.current?.scrollToOffset({ offset: listHeight.current, animated: true });

  // Item chats start fresh and aren't kept; the general chat is saved on the phone, without photos or errors.
  useEffect(() => {
    if (item) return;
    getChat()
      .then((saved) => {
        if (saved.length) {
          setMessages((prev) => [
            ...new Map([...saved, ...prev].filter((m) => m.id !== 'greeting').map((m) => [m.id, m])).values(),
          ]);
        }
        // Only if the question is still there: a cleared chat must not get its answer back.
        if (inflight && saved.some((m) => m.id === inflight.userId)) receive(inflight);
        else inflight = null;
      })
      .catch(() => {})
      .finally(() => setRestored(true));
  }, [item]);

  useEffect(() => {
    if (restored && !item) {
      saveChat(messages.filter((m) => !m.isError && !m.capped).map(({ photoUri, fresh, retry, ...m }) => m));
    }
  }, [messages, restored, item]);

  useEffect(() => {
    if (!messages.length) return undefined;
    const last = messages[messages.length - 1];
    // Land on the start of a new reply so the verdict line is on screen, not the end.
    const t = setTimeout(() => {
      if (last.role === 'assistant' && messages.length > 1) {
        listRef.current?.scrollToIndex({ index: messages.length - 1, viewPosition: 0, viewOffset: scaleSize(12), animated: true });
      } else {
        scrollToBottom();
      }
    }, 140);
    return () => clearTimeout(t);
  }, [messages]);

  const pick = async (source) => {
    try {
      const p = await getItemPhoto(source);
      if (p) setPhoto(p);
    } catch (e) {
      const denied = e.message === 'permission';
      ask({
        icon: denied ? 'lock' : 'image',
        title: denied ? `Allow ${source === 'camera' ? 'camera' : 'photo'} access` : "Couldn't use that photo",
        message: denied ? 'FlipBot needs it to see what you found. You can turn it on in Settings.' : 'Try another photo.',
        actions: denied ? [{ label: 'Open Settings', onPress: () => Linking.openSettings() }] : [],
        cancelLabel: denied ? 'Not now' : 'OK',
      });
    }
  };

  const attach = () =>
    ask({
      title: 'Show FlipBot a photo',
      message: 'Get the brand, label or model number in frame.',
      actions: [
        { icon: 'camera', label: 'Take photo', sub: 'Use the camera', onPress: () => pick('camera') },
        { icon: 'image', label: 'Choose from library', sub: 'A photo you already took', onPress: () => pick('library') },
      ],
    });

  const send = async ({ text, image = null, replace = null }) => {
    const content = (text || '').trim() || (image ? PHOTO_QUESTION : '');
    if (!content || isLoading || sending.current) return;
    sending.current = true;
    try {
      if (await ensureConsent()) await deliver(content, image, replace);
    } finally {
      sending.current = false;
    }
  };

  const deliver = async (content, image, replace) => {
    const base = replace ? messages.filter((m) => !replace.includes(m.id)) : messages;
    const userMessage = {
      id: newId(),
      role: 'user',
      content,
      fresh: true,
      ...(image ? { hadPhoto: true, photoUri: image.previewUri } : {}),
    };
    const history = base
      .filter((m) => !m.isError && !m.capped)
      .map((m) => ({ role: m.role, content: m.hadPhoto ? `(Sent a photo) ${m.content}` : m.content }));

    setMessages([...base, userMessage]);
    if (!replace) {
      setInputText('');
      setPhoto(null);
    }
    const request = {
      userId: userMessage.id,
      label: image ? 'Looking at your photo' : 'Thinking it over',
      answer: sendMessageToFlipBot(content, history, item, image?.ai).then(
        (reply) => ({ id: newId(), role: 'assistant', content: reply.message, fresh: true, ...(reply.capped ? { capped: true } : {}) }),
        (error) => ({ id: newId(), role: 'assistant', content: error.message, isError: true, fresh: true, retry: { text: content, image, userId: userMessage.id } })
      ),
    };
    if (!item) inflight = request;
    await receive(request);
  };

  const retry = (m) => send({ text: m.retry.text, image: m.retry.image, replace: [m.id, m.retry.userId] });

  const runPrompt = (p) => {
    if (p.photo) {
      setInputText(p.text);
      attach();
    } else {
      send({ text: p.text });
    }
  };

  const clearChat = () =>
    ask({
      icon: 'trash-2',
      tone: 'danger',
      title: 'Start over?',
      message: 'This clears the conversation from this phone.',
      actions: [{ label: 'Clear chat', tone: 'danger', onPress: () => setMessages([]) }],
      cancelLabel: 'Keep it',
    });

  const renderMessage = ({ item: m }) => {
    if (m.role === 'user') {
      return (
        <Entrance animate={m.fresh} style={styles.userWrap}>
          {m.photoUri ? (
            <Image source={{ uri: m.photoUri }} style={styles.sentPhoto} accessibilityLabel="Photo you sent" />
          ) : m.hadPhoto ? (
            <View style={styles.photoTag}>
              <Feather name="image" size={scaleSize(12)} color={colors.textMuted} />
              <Text style={styles.photoTagText}>Photo</Text>
            </View>
          ) : null}
          <View style={styles.userBubble}>
            <Text style={styles.userText} selectable>{m.content}</Text>
          </View>
        </Entrance>
      );
    }
    if (m.isError) {
      return (
        <Entrance animate={m.fresh} style={styles.errorRow}>
          <Feather name="alert-circle" size={scaleSize(16)} color={colors.red} style={{ marginTop: scaleSize(2) }} />
          <View style={{ flex: 1, gap: scaleSize(8) }}>
            <Text style={styles.errorText}>{m.content}</Text>
            {m.retry ? (
              <Pressable onPress={() => retry(m)} disabled={isLoading} hitSlop={8} style={styles.retry} accessibilityRole="button">
                <Feather name="rotate-ccw" size={scaleSize(13)} color={colors.gold} />
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            ) : null}
          </View>
        </Entrance>
      );
    }
    return (
      <Entrance animate={m.fresh} style={styles.botWrap}>
        <Reply text={m.content} />
      </Entrance>
    );
  };

  const empty = !messages.length;
  const prompts = item ? itemPrompts() : GENERAL_PROMPTS;
  const canSend = (!!inputText.trim() || !!photo) && !isLoading;

  const intro = empty ? (
    <View style={styles.intro}>
      <View style={styles.mark}>
        <Feather name="message-circle" size={scaleSize(22)} color={colors.pink} />
      </View>
      <Text style={styles.introTitle}>{item ? `Let's flip your ${item.name}` : 'What did you find?'}</Text>
      <Text style={styles.introBody}>
        {item
          ? 'I can see what you paid, its condition and what it should sell for. Ask me anything about it.'
          : "Send a photo or tell me what it is and what they want for it. I'll tell you straight if it's worth it."}
      </Text>
      <View style={styles.prompts}>
        {prompts.map((p, i) => (
          <Pressable
            key={p.text}
            onPress={() => runPrompt(p)}
            disabled={isLoading}
            accessibilityRole="button"
            style={({ pressed }) => [styles.prompt, i > 0 && styles.promptDivider, pressed && { backgroundColor: colors.raised }]}
          >
            <Feather name={p.icon} size={scaleSize(16)} color={colors.textMuted} />
            <Text style={styles.promptText}>{p.text}</Text>
            <Feather name="arrow-up-right" size={scaleSize(15)} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  ) : null;

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScreenHeader
        title="FlipBot"
        subtitle={item?.name ? `About: ${item.name}` : 'Your flipping sidekick'}
        onBack={() => navigation.goBack()}
        right={!empty ? (
          <Pressable onPress={clearChat} hitSlop={10} disabled={isLoading} accessibilityRole="button" accessibilityLabel="New chat">
            <Feather name="edit" size={scaleSize(19)} color={colors.gold} />
          </Pressable>
        ) : null}
      />

      <KeyboardSafe style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={[styles.list, empty && styles.listEmpty]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onScrollToIndexFailed={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={intro}
          ListFooterComponent={pending ? <Thinking label={pending} /> : null}
          onContentSizeChange={(_, height) => {
            listHeight.current = height;
            if (pending) scrollToBottom();
          }}
        />

        <View style={[styles.composerBar, { paddingBottom: footerInset + scaleSize(10) }]}>
          <View style={styles.composer}>
            {photo ? (
              <View style={styles.attached}>
                <Image source={{ uri: photo.previewUri }} style={styles.attachedImg} accessibilityLabel="Photo to send" />
                <Pressable onPress={() => setPhoto(null)} hitSlop={12} style={styles.attachedRemove} accessibilityRole="button" accessibilityLabel="Remove photo">
                  <Feather name="x" size={scaleSize(12)} color={colors.text} />
                </Pressable>
              </View>
            ) : null}
            <View style={styles.inputRow}>
              <Pressable
                onPress={attach}
                disabled={isLoading}
                hitSlop={6}
                style={({ pressed }) => [styles.attachBtn, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel="Add a photo"
              >
                <Feather name="camera" size={scaleSize(19)} color={photo ? colors.gold : colors.textSecondary} />
              </Pressable>
              <TextInput
                style={styles.input}
                placeholder={photo ? 'Ask about it, or just send' : item ? `Ask about your ${item.name}` : 'Ask FlipBot'}
                placeholderTextColor={colors.placeholder}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={MAX_MESSAGE_LENGTH}
                editable={!isLoading}
                keyboardAppearance="dark"
                accessibilityLabel="Message FlipBot"
              />
              <Pressable
                style={({ pressed }) => [styles.sendBtn, !canSend && styles.sendBtnOff, pressed && canSend && { transform: [{ scale: 0.92 }] }]}
                onPress={() => send({ text: inputText, image: photo })}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send"
                accessibilityState={{ disabled: !canSend }}
              >
                <Feather name="arrow-up" size={scaleSize(18)} color={canSend ? colors.navy : colors.textMuted} />
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardSafe>
      {consentSheet}
      {dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: GUTTER, paddingTop: scaleSize(4), paddingBottom: scaleSize(20), gap: scaleSize(22) },
  listEmpty: { flexGrow: 1, justifyContent: 'flex-end' },
  intro: { paddingBottom: scaleSize(4) },
  mark: {
    width: scaleSize(44),
    height: scaleSize(44),
    borderRadius: scaleSize(14),
    backgroundColor: 'rgba(244,114,182,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244,114,182,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(24), lineHeight: scaleFont(33), marginTop: scaleSize(16) },
  introBody: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14.5), lineHeight: scaleFont(22), marginTop: scaleSize(6) },
  prompts: {
    marginTop: scaleSize(22),
    borderRadius: scaleSize(18),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12), paddingHorizontal: scaleSize(16), minHeight: scaleSize(54) },
  promptDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  promptText: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: scaleFont(14.5) },
  body: { color: BODY, fontFamily: fonts.regular, fontSize: scaleFont(15.5), lineHeight: scaleFont(24) },
  lead: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(17), lineHeight: scaleFont(25), marginBottom: scaleSize(2) },
  heading: { ...strong, marginTop: scaleSize(4) },
  botWrap: { paddingRight: scaleSize(4) },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: scaleSize(6), paddingLeft: scaleSize(2) },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textMuted, marginTop: scaleFont(10), marginRight: scaleSize(12) },
  listNum: { color: colors.textMuted, minWidth: scaleSize(20), fontVariant: ['tabular-nums'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.18)', marginVertical: scaleSize(10) },
  userWrap: { alignSelf: 'flex-end', alignItems: 'flex-end', maxWidth: '84%', gap: scaleSize(6) },
  userBubble: {
    paddingHorizontal: scaleSize(15),
    paddingVertical: scaleSize(10),
    borderRadius: scaleSize(20),
    borderBottomRightRadius: scaleSize(6),
    backgroundColor: '#17395E',
  },
  userText: { color: colors.text, fontFamily: fonts.regular, fontSize: scaleFont(15.5), lineHeight: scaleFont(23) },
  sentPhoto: { width: scaleSize(200), height: scaleSize(200), borderRadius: scaleSize(16), backgroundColor: colors.card },
  photoTag: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(5) },
  photoTagText: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: scaleFont(12) },
  errorRow: { flexDirection: 'row', gap: scaleSize(10), alignItems: 'flex-start' },
  errorText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14.5), lineHeight: scaleFont(21) },
  retry: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), alignSelf: 'flex-start', minHeight: 28 },
  retryText: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13.5) },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10), minHeight: 24 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  thinkingText: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(14) },
  composerBar: { paddingHorizontal: scaleSize(12), paddingTop: scaleSize(8) },
  composer: {
    borderRadius: scaleSize(24),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: colors.surface,
    padding: scaleSize(5),
  },
  attached: { alignSelf: 'flex-start', margin: scaleSize(6), marginBottom: scaleSize(2) },
  attachedImg: { width: scaleSize(64), height: scaleSize(64), borderRadius: scaleSize(12), backgroundColor: colors.card },
  attachedRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2A4A6E',
    borderWidth: 1.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end' },
  attachBtn: { width: scaleSize(38), height: scaleSize(38), alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: scaleSize(38),
    maxHeight: scaleSize(120),
    paddingHorizontal: scaleSize(6),
    paddingTop: scaleSize(9),
    paddingBottom: scaleSize(9),
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: scaleFont(15.5),
    textAlignVertical: 'center',
  },
  sendBtn: {
    width: scaleSize(38),
    height: scaleSize(38),
    borderRadius: scaleSize(19),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnOff: { backgroundColor: 'rgba(255,255,255,0.08)' },
});
