import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Modal,
  ActivityIndicator,
  } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { usePreventRemove } from '@react-navigation/native';
import Screen, { ScreenHeader, GUTTER, useFooterInset, KeyboardSafe } from '../components/Screen';
import { Button, Chip, Field, Label, MoneyField, Notice } from '../components/ui';
import { useAiConsent } from '../components/AiConsent';
import { categories, subcategoryOptions, conditionOptions } from '../constants/itemMetadata';
import { colors, fonts } from '../constants/theme';
import { identifyItem, lookupMarket } from '../utils/smartLogService';
import { getItemPhoto } from '../utils/photo';
import { parseMoney } from '../utils/money';
import { scaleFont, scaleSize } from '../utils/responsive';

const VINTAGE_CATEGORIES = ['furniture', 'clothing', 'decor', 'collectibles', 'household'];
const VINTAGE_ELECTRONICS = ['camera', 'watch', 'vinylRecord'];

const canBeVintage = (category, subcategory) =>
  VINTAGE_CATEGORIES.includes(category) || (category === 'electronics' && VINTAGE_ELECTRONICS.includes(subcategory));

const LOADING_STEPS = {
  photo: ['Looking at your photo...', 'Checking eBay listings...', 'Running the numbers...'],
  text: ['Sizing it up...', 'Checking eBay listings...', 'Running the numbers...'],
  manual: ['Checking eBay listings...', 'Running the numbers...'],
};

const errorFor = (e) =>
  e?.message === 'timeout'
    ? 'That took too long. Check your connection and try again.'
    : 'No connection. Check your internet and try again.';

export default function LogScreen({ navigation, route }) {
  const { fromSpot } = route.params || {};
  const footerInset = useFooterInset();
  const { ensureConsent, consentSheet } = useAiConsent();

  const [mode, setMode] = useState('smart');
  const [photo, setPhoto] = useState(null);
  const [text, setText] = useState('');
  const [costText, setCostText] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(null);
  const [loadingStep, setLoadingStep] = useState(0);

  const [step, setStep] = useState(1);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [type, setType] = useState('modern');
  const [condition, setCondition] = useState('');

  const cost = parseMoney(costText);
  const costError = costText.trim() && cost == null ? 'Enter a price like 12 or 12.50' : null;

  const withLoading = async (kind, task) => {
    setError(null);
    setLoading(kind);
    setLoadingStep(0);
    const timer = setInterval(() => setLoadingStep((i) => Math.min(i + 1, LOADING_STEPS[kind].length - 1)), 1800);
    try {
      return await task();
    } finally {
      clearInterval(timer);
      setLoading(null);
    }
  };

  const pickPhoto = async (source) => {
    setError(null);
    try {
      const result = await getItemPhoto(source);
      if (result) setPhoto(result);
    } catch (e) {
      if (e?.message === 'permission') {
        setError(source === 'camera'
          ? 'FlipHQ needs camera access to snap your find. You can allow it in Settings.'
          : 'FlipHQ needs photo access to use a picture. You can allow it in Settings.');
      } else {
        setError("Couldn't load that photo. Try another one.");
      }
    }
  };

  const goToEstimate = (draft) => {
    navigation.navigate('Estimate', {
      draft: {
        acquisitionCost: cost ?? 0,
        costEntered: cost != null,
        source: fromSpot || '',
        photo: photo?.thumb || null,
        ...draft,
      },
    });
  };

  const busy = useRef(false);
  const once = (fn) => async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } finally {
      busy.current = false;
    }
  };

  const submitSmart = once(async () => {
    if (costError || (!photo && !text.trim()) || loading) return;
    if (!(await ensureConsent())) return;

    try {
      const result = await withLoading(photo ? 'photo' : 'text', () =>
        identifyItem({ text: text.trim(), image: photo?.ai || null })
      );
      if (result.capped) {
        setError(result.message || "You've hit today's limit. Pick a category instead for now.");
        return;
      }
      if (result.failed) {
        setError(photo
          ? "Couldn't tell what that is. Try a clearer photo, add a few words, or pick a category."
          : "Couldn't tell what that is. Add the brand or type of item, or pick a category.");
        return;
      }
      goToEstimate({
        isGeneric: true,
        name: result.itemName,
        condition: result.condition,
        notes: result.notes,
        description: text.trim(),
        marketPrice: result.marketPrice,
        marketSampleSize: result.marketSampleSize,
        comps: result.comps,
        searchQuery: result.searchQuery,
      });
    } catch (e) {
      setError(errorFor(e));
    }
  });

  const submitManual = once(async () => {
    const subLabel = subcategoryOptions[category]?.find((s) => s.value === subcategory)?.label ?? '';
    const name = itemName.trim();
    const query = name.toLowerCase().includes(subLabel.toLowerCase()) ? name : `${name} ${subLabel}`.trim();

    let market = { marketPrice: null, marketSampleSize: 0, comps: [], searchQuery: query };
    let marketNote = null;
    try {
      const result = await withLoading('manual', () => lookupMarket(query));
      if (result.capped) marketNote = 'capped';
      else if (!result.failed) market = result;
    } catch {
      marketNote = 'offline';
    }

    goToEstimate({
      isGeneric: false,
      name,
      category,
      subcategory,
      type: canBeVintage(category, subcategory) ? type : 'modern',
      condition,
      ...market,
      searchQuery: market.searchQuery || query,
      marketNote,
    });
  });

  const canGoNext = () => {
    if (step === 1) return itemName.trim().length > 0 && !!category;
    if (step === 2) return !!subcategory;
    return !!condition && !costError;
  };

  const handleNext = () => {
    if (step < 3) setStep(step + 1);
    else submitManual();
  };

  const handleBack = () => {
    if (mode === 'manual' && step > 1) setStep(step - 1);
    else if (mode === 'manual') setMode('smart');
    else navigation.goBack();
  };

  // Android's back button and the swipe step back through the form too, instead of discarding it.
  usePreventRemove(mode === 'manual', ({ data }) => {
    if (data.action.type === 'GO_BACK' || data.action.type === 'POP') handleBack();
    else navigation.dispatch(data.action);
  });

  const renderSmart = () => (
    <View style={styles.section}>
      {fromSpot ? <Text style={styles.spot}>At {fromSpot}</Text> : null}
      <Text style={styles.title}>What did you find?</Text>
      <Text style={styles.lead}>Snap it or describe it. We'll name it, check what it sells for, and tell you if it's worth it.</Text>

      {photo ? (
        <View style={styles.photoWrap}>
          <Image source={{ uri: photo.previewUri }} style={styles.photo} resizeMode="cover" accessibilityLabel="Your photo" />
          <Pressable style={styles.photoRemove} onPress={() => { setPhoto(null); setError(null); }} hitSlop={8} accessibilityLabel="Remove photo">
            <Feather name="x" size={scaleSize(16)} color={colors.text} />
          </Pressable>
          <Pressable style={styles.photoRetake} onPress={() => pickPhoto('camera')} accessibilityLabel="Retake photo">
            <Feather name="camera" size={scaleSize(14)} color={colors.text} />
            <Text style={styles.photoRetakeText}>Retake</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.photoRow}>
          <Pressable style={({ pressed }) => [styles.photoTile, styles.photoTileMain, pressed && styles.pressed]} onPress={() => pickPhoto('camera')} accessibilityRole="button" accessibilityLabel="Take a photo">
            <View style={styles.photoIcon}>
              <Feather name="camera" size={scaleSize(22)} color={colors.navy} />
            </View>
            <Text style={styles.photoTileTitle}>Snap it</Text>
            <Text style={styles.photoTileSub}>Best results</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.photoTile, pressed && styles.pressed]} onPress={() => pickPhoto('library')} accessibilityRole="button" accessibilityLabel="Choose a photo">
            <View style={[styles.photoIcon, styles.photoIconAlt]}>
              <Feather name="image" size={scaleSize(22)} color={colors.gold} />
            </View>
            <Text style={styles.photoTileTitle}>Choose photo</Text>
            <Text style={styles.photoTileSub}>From your library</Text>
          </Pressable>
        </View>
      )}

      <Field
        label={photo ? 'Anything the photo misses?' : 'Or describe it'}
        placeholder={photo ? 'e.g. works, battery weak, missing charger' : 'e.g. KitchenAid stand mixer, works, scuffed bowl'}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={500}
        inputStyle={styles.textArea}
        style={styles.gap}
      />

      <MoneyField
        label="Price tag or what you paid"
        value={costText}
        onChangeText={setCostText}
        error={costError}
        hint="Leave it blank to see the most you should pay."
        style={styles.gap}
      />
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.section}>
      <Text style={styles.title}>Name it and pick a category</Text>
      <Field label="Item name" placeholder="e.g. iPhone 12, Eames-style chair" value={itemName} onChangeText={setItemName} maxLength={60} style={styles.gap} />
      <Label style={styles.label}>Category</Label>
      <View style={styles.grid}>
        {categories.map((cat) => {
          const selected = category === cat.value;
          return (
            <Pressable
              key={cat.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.catCard, selected && styles.catCardSelected, pressed && styles.pressed]}
              onPress={() => {
                setCategory(cat.value);
                setSubcategory('');
                setCondition('');
              }}
            >
              <Feather name={cat.icon} size={scaleSize(18)} color={colors.gold} />
              <Text style={styles.catLabel} numberOfLines={1}>{cat.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.section}>
      <Text style={styles.title}>What kind?</Text>
      <View style={styles.chips}>
        {subcategoryOptions[category]?.map((sub) => (
          <Chip
            key={sub.value}
            label={sub.label}
            selected={subcategory === sub.value}
            onPress={() => {
              setSubcategory(sub.value);
              setCondition('');
            }}
          />
        ))}
      </View>
      {subcategory && canBeVintage(category, subcategory) ? (
        <>
          <Label style={styles.label}>Era</Label>
          <View style={[styles.chips, { marginTop: 0 }]}>
            <Chip label="Modern" selected={type === 'modern'} onPress={() => setType('modern')} />
            <Chip label="Vintage" selected={type === 'vintage'} onPress={() => setType('vintage')} />
          </View>
        </>
      ) : null}
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.section}>
      <Text style={styles.title}>What's wrong with it?</Text>
      <View style={styles.chips}>
        {conditionOptions[subcategory]?.map((cond) => (
          <Chip
            key={cond}
            label={cond === 'None of the above' ? 'Nothing, it works' : cond}
            selected={condition === cond}
            onPress={() => setCondition(cond)}
          />
        ))}
      </View>
      <MoneyField
        label="Price tag or what you paid"
        value={costText}
        onChangeText={setCostText}
        error={costError}
        hint="Leave it blank to see the most you should pay."
        style={{ marginTop: scaleSize(28) }}
      />
    </View>
  );

  const steps = LOADING_STEPS[loading] || [];

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <KeyboardSafe style={{ flex: 1 }}>
        <ScreenHeader
          title={mode === 'manual' ? `Step ${step} of 3` : ''}
          onBack={handleBack}
        />

        {mode === 'manual' && (
          <View style={styles.progress}>
            {[1, 2, 3].map((s) => (
              <View key={s} style={[styles.progressBar, s <= step && styles.progressBarActive]} />
            ))}
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {mode === 'smart' && renderSmart()}
          {mode === 'manual' && step === 1 && renderStep1()}
          {mode === 'manual' && step === 2 && renderStep2()}
          {mode === 'manual' && step === 3 && renderStep3()}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: footerInset + scaleSize(10) }]}>
          {error ? <View style={styles.footerError}><Notice tone="error">{error}</Notice></View> : null}
          {mode === 'smart' ? (
            <>
              <Button
                title="Price it"
                icon="zap"
                onPress={submitSmart}
                disabled={(!photo && !text.trim()) || !!costError}
              />
              <Button
                title="Pick a category instead"
                variant="ghost"
                onPress={() => {
                  setError(null);
                  setMode('manual');
                  setStep(1);
                }}
              />
            </>
          ) : (
            <Button
              title={step === 3 ? 'Price it' : 'Next'}
              icon={step === 3 ? 'zap' : 'arrow-right'}
              onPress={handleNext}
              disabled={!canGoNext()}
            />
          )}
        </View>
      </KeyboardSafe>

      <Modal visible={!!loading} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <View style={styles.overlay}>
          <View style={styles.loadingCard} accessible accessibilityViewIsModal accessibilityLiveRegion="polite" accessibilityLabel={`Pricing your find. ${steps[loadingStep]}`}>
            {photo && loading === 'photo' ? (
              <Image source={{ uri: photo.previewUri }} style={styles.loadingPhoto} accessibilityIgnoresInvertColors />
            ) : null}
            <Text style={styles.loadingTitle}>Pricing your find</Text>
            <View style={styles.steps}>
              {steps.map((label, i) => {
                const done = i < loadingStep;
                const current = i === loadingStep;
                return (
                  <View key={label} style={styles.stepRow}>
                    <View style={[styles.stepMark, done && styles.stepMarkDone, current && styles.stepMarkCurrent]}>
                      {done ? <Feather name="check" size={scaleSize(12)} color={colors.navy} />
                        : current ? <ActivityIndicator size="small" color={colors.gold} style={{ transform: [{ scale: 0.7 }] }} />
                          : null}
                    </View>
                    <Text style={[styles.stepText, (done || current) && styles.stepTextOn]}>{label.replace('...', '')}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {consentSheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: GUTTER, paddingTop: scaleSize(4), paddingBottom: scaleSize(32) },
  section: { flex: 1 },
  gap: { marginTop: scaleSize(20) },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(24), lineHeight: scaleFont(34) },
  lead: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14), lineHeight: scaleFont(21), marginTop: scaleSize(4), marginBottom: scaleSize(20) },
  photoRow: { flexDirection: 'row', gap: scaleSize(12) },
  photoTile: {
    flex: 1,
    borderRadius: scaleSize(18),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    padding: scaleSize(16),
    minHeight: scaleSize(132),
    justifyContent: 'space-between',
  },
  photoTileMain: { borderColor: colors.goldLine },
  photoIcon: {
    width: scaleSize(44),
    height: scaleSize(44),
    borderRadius: scaleSize(13),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoIconAlt: { backgroundColor: colors.raised },
  photoTileTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(15), marginTop: scaleSize(14) },
  photoTileSub: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12) },
  photoWrap: { borderRadius: scaleSize(18), overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  photo: { width: '100%', height: scaleSize(220), backgroundColor: colors.card },
  photoRemove: {
    position: 'absolute',
    top: scaleSize(10),
    right: scaleSize(10),
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,21,43,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRetake: {
    position: 'absolute',
    bottom: scaleSize(10),
    right: scaleSize(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(6),
    paddingHorizontal: scaleSize(12),
    paddingVertical: scaleSize(7),
    borderRadius: 999,
    backgroundColor: 'rgba(0,21,43,0.75)',
  },
  photoRetakeText: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(12.5) },
  textArea: { minHeight: scaleSize(84), textAlignVertical: 'top', paddingTop: scaleSize(13) },
  progress: { flexDirection: 'row', gap: scaleSize(8), paddingHorizontal: GUTTER, marginBottom: scaleSize(16) },
  progressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)' },
  progressBarActive: { backgroundColor: colors.gold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(10) },
  catCard: {
    flexBasis: '45%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(10),
    paddingHorizontal: scaleSize(14),
    minHeight: scaleSize(52),
    borderRadius: scaleSize(14),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  catCardSelected: { backgroundColor: colors.raised, borderColor: colors.gold },
  catLabel: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(14) },
  label: { marginTop: scaleSize(24), marginBottom: scaleSize(10) },
  spot: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13), marginBottom: scaleSize(2) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(10), marginTop: scaleSize(16) },
  footer: {
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(12),
    backgroundColor: colors.navyDeep,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  footerError: { marginBottom: scaleSize(10) },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  overlay: { flex: 1, backgroundColor: 'rgba(0,8,20,0.82)', alignItems: 'center', justifyContent: 'center', padding: scaleSize(32) },
  loadingCard: {
    alignSelf: 'stretch',
    backgroundColor: colors.navyDeep,
    borderRadius: scaleSize(24),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: scaleSize(22),
  },
  loadingPhoto: { width: scaleSize(64), height: scaleSize(64), borderRadius: scaleSize(14), marginBottom: scaleSize(16), backgroundColor: colors.card },
  loadingTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(18), lineHeight: scaleFont(26) },
  steps: { marginTop: scaleSize(16), gap: scaleSize(14) },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12) },
  stepMark: {
    width: scaleSize(22),
    height: scaleSize(22),
    borderRadius: scaleSize(11),
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMarkCurrent: { borderColor: 'transparent' },
  stepMarkDone: { backgroundColor: colors.gold, borderColor: colors.gold },
  stepText: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(14.5) },
  stepTextOn: { color: colors.text },
});
