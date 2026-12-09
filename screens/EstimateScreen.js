import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Linking, TextInput, ActivityIndicator } from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import Screen, { ScreenHeader, GUTTER, useFooterInset, KeyboardSafe } from '../components/Screen';
import ItemThumb from '../components/ItemThumb';
import { Button, Card, Chip, MoneyField, Notice, LinkRow, Segmented, Sheet } from '../components/ui';
import { Comps, DealReceipt, PlatformPicker, confidenceText, profitColor } from '../components/DealParts';
import { conditionOptions } from '../constants/itemMetadata';
import { colors, fonts, VERDICTS } from '../constants/theme';
import { ebaySoldUrl } from '../constants/links';
import { GENERIC_CONDITIONS, valuationForItem } from '../utils/valuation';
import { PLATFORMS, evaluateDeal, formatMoney, formatRange, parseMoney, sellingPath, suggestPlatform } from '../utils/money';
import { getSettings, saveLoggedItem } from '../utils/logManager';
import { lookupMarket } from '../utils/smartLogService';
import { scaleFont, scaleSize } from '../utils/responsive';

const SPECIALIST_TOOLS = {
  tradingCard: [
    { name: 'TCGplayer', url: 'https://www.tcgplayer.com' },
    { name: 'PSA price guide', url: 'https://www.psacard.com/priceguide' },
  ],
  coin: [
    { name: 'PCGS price guide', url: 'https://www.pcgs.com/prices' },
    { name: 'NGC coin explorer', url: 'https://www.ngccoin.com/coin-explorer/' },
  ],
  comicBook: [
    { name: 'GoCollect', url: 'https://gocollect.com' },
    { name: 'CGC census', url: 'https://www.cgccomics.com/census/' },
  ],
  sportsMemorabilia: [
    { name: 'PSA', url: 'https://www.psacard.com' },
    { name: 'Heritage Auctions', url: 'https://www.ha.com' },
  ],
};

const conditionLabel = (c) => (c === 'None of the above' ? 'Works fine' : c);

export default function EstimateScreen({ navigation, route }) {
  const footerInset = useFooterInset();
  const draft = route.params?.draft;

  const [settings, setSettings] = useState({ platform: 'auto', minProfit: 10 });
  const [name, setName] = useState(draft?.name ?? '');
  const [editingName, setEditingName] = useState(false);
  const [condition, setCondition] = useState(draft?.condition ?? 'Good');
  const [costText, setCostText] = useState(draft?.costEntered ? String(draft.acquisitionCost) : '');
  const [platform, setPlatform] = useState(null);
  const [shippingText, setShippingText] = useState('');
  const [plan, setPlan] = useState('auto');
  const [userPriceText, setUserPriceText] = useState('');
  const [market, setMarket] = useState({
    marketPrice: draft?.marketPrice ?? null,
    marketSampleSize: draft?.marketSampleSize ?? 0,
    comps: draft?.comps ?? [],
    searchQuery: draft?.searchQuery ?? draft?.name ?? '',
  });
  const [pricedName, setPricedName] = useState(draft?.name ?? '');
  const [repricing, setRepricing] = useState(false);
  const [notice, setNotice] = useState(
    draft?.marketNote === 'offline' ? "Couldn't reach eBay, so this uses typical prices only."
      : draft?.marketNote === 'capped' ? "Today's price-check limit is used up, so this uses typical prices only."
      : null
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [tab, setTab] = useState('math');
  const [adjustOpen, setAdjustOpen] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    if (draft) return undefined;
    const t = setTimeout(() => navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Home' }] })), 1500);
    return () => clearTimeout(t);
  }, [draft, navigation]);

  const cost = parseMoney(costText);
  const costError = costText.trim() && cost == null ? 'Enter a price like 12 or 12.50' : null;
  const userPrice = parseMoney(userPriceText);
  const shipping = parseMoney(shippingText);

  const baseFields = useMemo(() => ({
    ...draft,
    name,
    condition,
    marketPrice: market.marketPrice,
    marketSampleSize: market.marketSampleSize,
    plan,
  }), [draft, name, condition, market, plan]);

  const platformFor = (value) => platform
    || (settings.platform !== 'auto' ? settings.platform : null)
    || suggestPlatform({ category: draft?.category, subcategory: draft?.subcategory, value });

  const dealFor = (v, dealPlan) => ({
    valuation: v,
    cost: cost ?? 0,
    platform: platformFor(v.asIsValue),
    shipping,
    category: draft?.category,
    minProfit: settings.minProfit,
    plan: dealPlan,
  });

  // A typed price belongs to the path on screen, and holds it there.
  const pricedPath = draft && userPrice ? sellingPath(dealFor(valuationForItem(baseFields), plan)) : null;
  const valuation = draft ? valuationForItem({ ...baseFields, userPrice: userPrice || null, userPriceFor: pricedPath }) : null;
  const effectivePlatform = platformFor(valuation?.asIsValue);
  const deal = valuation && evaluateDeal(dealFor(valuation, pricedPath ?? plan));

  if (!draft || !valuation || !deal) {
    return (
      <Screen>
        <ScreenHeader title="Estimate" onBack={() => navigation.goBack()} />
        <View style={{ padding: GUTTER }}>
          <Notice tone="error">Something went missing. Taking you home.</Notice>
        </View>
      </Screen>
    );
  }

  const conditions = draft.isGeneric ? GENERIC_CONDITIONS : conditionOptions[draft.subcategory] || [];
  const noPrice = valuation.insufficientData || valuation.needsSpecialist;
  const verdict = VERDICTS[noPrice ? 'unknown' : deal.verdict];
  const costEntered = cost != null;

  const reprice = async () => {
    const query = name.trim();
    if (!query) return;
    setRepricing(true);
    setNotice(null);
    try {
      const result = await lookupMarket(query);
      if (result.capped) setNotice(result.message);
      else if (result.failed) setNotice("Couldn't check that name. Try again in a moment.");
      else {
        setMarket(result);
        setPricedName(query);
        if (!result.marketSampleSize) setNotice('No live listings matched that name. Try the brand and model.');
      }
    } catch {
      setNotice("Couldn't reach eBay. Check your connection.");
    } finally {
      setRepricing(false);
    }
  };

  const save = async () => {
    if (costError || !name.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const item = await saveLoggedItem({
        name: name.trim(),
        isGeneric: !!draft.isGeneric,
        category: draft.category,
        subcategory: draft.subcategory,
        type: draft.type,
        condition,
        notes: draft.notes || '',
        description: draft.description || '',
        photo: draft.photo || null,
        source: draft.source || '',
        acquisitionCost: cost ?? 0,
        marketPrice: market.marketPrice,
        marketSampleSize: market.marketSampleSize,
        comps: market.comps,
        searchQuery: market.searchQuery,
        platform: effectivePlatform,
        shippingEst: shipping,
        plan: deal.path,
        userPrice: userPrice || null,
        userPriceFor: pricedPath,
        fixCostEst: valuation.fixCost || 0,
      });
      navigation.dispatch(CommonActions.reset({
        index: 1,
        routes: [{ name: 'Home' }, { name: 'Item', params: { id: item.id, justSaved: true } }],
      }));
    } catch {
      setSaveError("Couldn't save. Your phone may be out of storage. Try again.");
      setSaving(false);
    }
  };

  const verdictLine = () => {
    if (!costEntered) return `Sells for about ${formatMoney(deal.salePrice)}. Pay ${formatMoney(deal.maxBuy)} or less for a solid profit.`;
    if (deal.verdict === 'buy') return `Good buy at ${formatMoney(cost, { cents: true })}, after fees and shipping.`;
    if (deal.verdict === 'thin') return `Under your target. Offer ${formatMoney(deal.maxBuy)} or less.`;
    if (deal.maxBuy <= 0) return "After fees and shipping there isn't enough left at any price.";
    return `You'd lose money. Only worth it at ${formatMoney(deal.maxBuy)} or less.`;
  };

  const p = PLATFORMS[effectivePlatform];
  const shipsIt = !p.local && p.sellerShips;
  const adjustSummary = [
    shipsIt ? `${formatMoney(deal.shipping)} shipping` : p.local ? 'Local pickup' : 'Buyer pays shipping',
    userPrice ? `your price ${formatMoney(userPrice)}` : null,
  ].filter(Boolean).join(' · ');

  const statPay = (
    <View style={styles.stat} key="pay">
      <Text style={styles.statLabel}>Pay up to</Text>
      <Text style={[styles.statValue, { color: colors.gold }]}>{formatMoney(deal.maxBuy)}</Text>
    </View>
  );
  const statSecond = costEntered ? (
    <View style={styles.stat} key="clear">
      <Text style={styles.statLabel}>You clear</Text>
      <Text style={[styles.statValue, { color: profitColor(deal.profit) }]}>{formatMoney(deal.profit)}</Text>
      <Text style={styles.statSub}>likely {formatRange(deal.lowProfit, deal.highProfit)}</Text>
    </View>
  ) : (
    <View style={styles.stat} key="sells">
      <Text style={styles.statLabel}>Sells for</Text>
      <Text style={styles.statValue}>{formatMoney(deal.salePrice)}</Text>
    </View>
  );

  const specialist = (
    <View>
      {(SPECIALIST_TOOLS[draft.subcategory] || []).map((t) => (
        <LinkRow key={t.name} icon="book-open" label={t.name} onPress={() => Linking.openURL(t.url)} />
      ))}
      <LinkRow icon="search" label="eBay sold listings" onPress={() => Linking.openURL(ebaySoldUrl(name))} last />
    </View>
  );
  const listings = valuation.needsSpecialist ? specialist : (
    <Comps
      comps={market.comps}
      sampleSize={valuation.usedMarketData ? market.marketSampleSize : 0}
      searchQuery={market.searchQuery || name}
      usedTable={!draft.isGeneric}
    />
  );
  const sampleNote = valuation.usedMarketData && market.marketSampleSize
    ? `${market.marketSampleSize} eBay listings`
    : confidenceText(valuation.confidence);

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <KeyboardSafe style={{ flex: 1 }}>
        <ScreenHeader title="Worth it?" onBack={() => navigation.goBack()} />

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.itemHead}>
            <ItemThumb item={draft} size={56} />
            <View style={{ flex: 1 }}>
              {editingName ? (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  onBlur={() => setEditingName(false)}
                  onSubmitEditing={() => setEditingName(false)}
                  style={styles.nameInput}
                  keyboardAppearance="dark"
                  maxLength={60}
                  returnKeyType="done"
                  accessibilityLabel="Item name"
                />
              ) : (
                <Pressable onPress={() => setEditingName(true)} style={styles.nameRow} accessibilityRole="button" accessibilityLabel={`Edit name, ${name}`}>
                  <Text style={styles.name} numberOfLines={2}>{name || 'Untitled'}</Text>
                  <Feather name="edit-2" size={scaleSize(13)} color={colors.gold} />
                </Pressable>
              )}
              {name.trim() && name.trim() !== pricedName ? (
                <Pressable onPress={reprice} disabled={repricing} style={styles.reprice} accessibilityRole="button" hitSlop={8}>
                  {repricing ? <ActivityIndicator size="small" color={colors.gold} /> : <Feather name="refresh-cw" size={scaleSize(12)} color={colors.gold} />}
                  <Text style={styles.repriceText}>Re-check price for this name</Text>
                </Pressable>
              ) : draft.notes ? (
                <Text style={styles.notes} numberOfLines={1}>{draft.notes}</Text>
              ) : null}
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} accessibilityLabel="Condition">
            <Text style={styles.inlineLabel}>Condition</Text>
            {conditions.map((c) => (
              <Chip key={c} small label={conditionLabel(c)} selected={condition === c} onPress={() => setCondition(c)} />
            ))}
          </ScrollView>

          {notice ? <Notice tone="warn">{notice}</Notice> : null}

          <View style={[styles.hero, { borderColor: `${verdict.color}55` }]}>
            <View style={styles.heroTop}>
              <View style={[styles.verdictPill, { backgroundColor: verdict.soft }]}>
                <Feather name={verdict.icon} size={scaleSize(14)} color={verdict.color} />
                <Text style={[styles.verdictText, { color: verdict.color }]}>{verdict.label}</Text>
              </View>
              {!noPrice ? <Text style={styles.sampleNote} numberOfLines={1}>{sampleNote}</Text> : null}
            </View>

            {noPrice ? (
              <>
                <Text style={styles.heroBody}>
                  {valuation.needsSpecialist
                    ? 'Collectibles swing too much by grade and edition for a quick number. Check a guide under Listings, then set your own price.'
                    : 'Not enough live listings to price this. Add the brand and model to the name, or set your own price.'}
                </Text>
                <Button title="Set my own price" icon="edit-3" variant="secondary" onPress={() => setAdjustOpen(true)} style={{ marginTop: scaleSize(14) }} />
              </>
            ) : (
              <>
                <View style={styles.stats}>
                  {costEntered ? [statSecond, statPay] : [statPay, statSecond]}
                </View>
                <Text style={styles.heroBody}>{verdictLine()}</Text>
              </>
            )}

            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Price tag</Text>
              <View style={[styles.costInputWrap, costError && { borderColor: colors.red }]}>
                <Text style={styles.costPrefix}>$</Text>
                <TextInput
                  value={costText}
                  onChangeText={setCostText}
                  placeholder="0"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  keyboardAppearance="dark"
                  style={styles.costInput}
                  accessibilityLabel="Price tag or what you paid"
                />
              </View>
            </View>
            {costError ? <Text style={styles.costError}>{costError}</Text> : null}
          </View>

          {!noPrice && deal.fixed ? (
            <View style={{ gap: scaleSize(8) }}>
              <Segmented
                accessibilityLabel="Fix it or sell as-is"
                value={deal.path}
                onChange={setPlan}
                options={[
                  { key: 'asIs', label: 'Sell as-is', sub: formatMoney(deal.asIs.profit), subColor: profitColor(deal.asIs.profit), badge: deal.fixRecommended ? null : 'Best' },
                  { key: 'fix', label: 'Fix first', sub: formatMoney(deal.fixed.profit), subColor: profitColor(deal.fixed.profit), badge: deal.fixRecommended ? 'Best' : null },
                ]}
              />
              <Text style={styles.small}>
                {deal.fixRecommended
                  ? `A repair of about ${formatMoney(deal.fixed.fixCost)} adds ${formatMoney(deal.fixed.profit - deal.asIs.profit)}, if you can do it yourself.`
                  : `The repair (about ${formatMoney(deal.fixed.fixCost)}) costs about what it adds.`}
              </Text>
            </View>
          ) : null}

          {!noPrice ? (
            <Pressable
              onPress={() => setAdjustOpen(true)}
              style={({ pressed }) => [styles.adjust, pressed && { opacity: 0.8 }]}
              accessibilityRole="button"
              accessibilityLabel={`Selling on ${p.label}, ${adjustSummary}. Adjust`}
            >
              <View style={styles.adjustIcon}>
                <Feather name={p.local ? 'map-pin' : 'truck'} size={scaleSize(15)} color={colors.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.adjustTitle}>Selling on {p.label}</Text>
                <Text style={styles.adjustSub} numberOfLines={1}>{adjustSummary}</Text>
              </View>
              <Text style={styles.adjustLink}>Adjust</Text>
              <Feather name="chevron-right" size={scaleSize(16)} color={colors.textMuted} />
            </Pressable>
          ) : null}

          <Card style={styles.tabsCard}>
            {noPrice ? listings : (
              <>
                <Segmented
                  accessibilityLabel="Details"
                  value={tab}
                  onChange={setTab}
                  options={[{ key: 'math', label: 'The math' }, { key: 'listings', label: 'Listings' }]}
                />
                <View style={{ marginTop: scaleSize(8) }}>
                  {tab === 'math'
                    ? <DealReceipt deal={deal} platform={effectivePlatform} cost={cost ?? 0} costEntered={costEntered} />
                    : listings}
                </View>
              </>
            )}
          </Card>

          <Text style={styles.disclaimer}>Estimates, not promises. Check sold prices before you spend real money.</Text>

          {saveError ? <Notice tone="error">{saveError}</Notice> : null}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: footerInset + scaleSize(10) }]}>
          <Button
            title="Pass"
            variant="ghost"
            style={styles.passBtn}
            accessibilityLabel="Pass on it"
            onPress={() => navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Home' }] }))}
          />
          <Button title="Save to inventory" icon="plus" onPress={save} loading={saving} disabled={!!costError || !name.trim()} style={{ flex: 1 }} />
        </View>
      </KeyboardSafe>

      <Sheet visible={adjustOpen} onClose={() => setAdjustOpen(false)} title="Adjust the numbers">
        <View style={styles.sheetBody}>
          {!noPrice ? (
            <PlatformPicker
              platform={effectivePlatform}
              onChange={setPlatform}
              shippingText={shippingText}
              onShippingChange={setShippingText}
              category={draft.category}
            />
          ) : null}
          <MoneyField
            label="Your own sale price"
            value={userPriceText}
            onChangeText={setUserPriceText}
            placeholder={noPrice ? 'What it sells for' : String(Math.round(deal.salePrice))}
            hint="What you expect it to sell for. Replaces our estimate."
          />
          <Button title="Done" onPress={() => setAdjustOpen(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: GUTTER, paddingTop: scaleSize(2), paddingBottom: scaleSize(24), gap: scaleSize(14) },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(14) },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8) },
  name: { flexShrink: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(18), lineHeight: scaleFont(25) },
  nameInput: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: scaleFont(18),
    borderBottomWidth: 1,
    borderBottomColor: colors.gold,
    paddingVertical: scaleSize(4),
  },
  notes: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), marginTop: scaleSize(2) },
  reprice: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), marginTop: scaleSize(4), minHeight: 24 },
  repriceText: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(12.5) },
  chipRow: { gap: scaleSize(8), paddingRight: scaleSize(20), alignItems: 'center' },
  inlineLabel: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), marginRight: scaleSize(2) },
  hero: {
    backgroundColor: colors.card,
    borderRadius: scaleSize(20),
    borderWidth: 1,
    padding: scaleSize(16),
    paddingBottom: scaleSize(14),
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scaleSize(10) },
  verdictPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(6),
    paddingHorizontal: scaleSize(11),
    paddingVertical: scaleSize(5),
    borderRadius: 999,
  },
  verdictText: { fontFamily: fonts.bold, fontSize: scaleFont(14) },
  sampleNote: { flexShrink: 1, color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12) },
  stats: { flexDirection: 'row', marginTop: scaleSize(12), gap: scaleSize(16) },
  stat: { flex: 1 },
  statLabel: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: scaleFont(10.5), textTransform: 'uppercase', letterSpacing: 0.8 },
  statValue: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(34), lineHeight: scaleFont(46), fontVariant: ['tabular-nums'] },
  statSub: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12), marginTop: scaleSize(-4) },
  heroBody: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(13.5), lineHeight: scaleFont(20), marginTop: scaleSize(8) },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(12),
    marginTop: scaleSize(14),
    paddingTop: scaleSize(12),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  costLabel: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(14.5) },
  costInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: scaleSize(132),
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: scaleSize(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: scaleSize(12),
  },
  costPrefix: { color: colors.textSecondary, fontFamily: fonts.bold, fontSize: scaleFont(16), marginRight: scaleSize(4) },
  costInput: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(17), minHeight: 44, paddingVertical: scaleSize(8), textAlign: 'right' },
  costError: { color: colors.red, fontFamily: fonts.regular, fontSize: scaleFont(12), marginTop: scaleSize(6), textAlign: 'right' },
  small: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), lineHeight: scaleFont(18), paddingHorizontal: scaleSize(4) },
  adjust: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(12),
    padding: scaleSize(12),
    paddingRight: scaleSize(14),
    borderRadius: scaleSize(16),
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  adjustIcon: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: scaleSize(10),
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(14) },
  adjustSub: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12) },
  adjustLink: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13) },
  tabsCard: { padding: scaleSize(12), paddingBottom: scaleSize(6) },
  disclaimer: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(11.5), lineHeight: scaleFont(17), textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(10),
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(12),
    backgroundColor: colors.navyDeep,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  passBtn: { paddingHorizontal: scaleSize(18), minHeight: 50 },
  sheetBody: { gap: scaleSize(18), paddingBottom: scaleSize(8) },
});
