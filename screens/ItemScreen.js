import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import Screen, { ScreenHeader, GUTTER, useBottomInset, KeyboardSafe } from '../components/Screen';
import ItemThumb from '../components/ItemThumb';
import { Button, Card, Eyebrow, Field, MoneyField, Notice, LinkRow, Segmented, Sheet, useDialog } from '../components/ui';
import { Comps, DealReceipt, PlatformPicker, SoldReceipt, profitColor } from '../components/DealParts';
import { colors, fonts, STATUS_COLORS } from '../constants/theme';
import { youtubeSearchUrl, ifixitSearchUrl } from '../constants/links';
import { STATUSES, STATUS_LABELS } from '../utils/items';
import { valuationForItem } from '../utils/valuation';
import {
  evaluateDeal, dealForItem, itemProfit, formatMoney, parseMoney, platformFee, defaultShipping, suggestPlatform, typedSaleCosts, PLATFORMS,
} from '../utils/money';
import { getItem, getSettings, updateItem, deleteItem } from '../utils/logManager';
import { scaleFont, scaleSize } from '../utils/responsive';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS));
const listedAgo = (d) => (d === 0 ? 'Listed today.' : d === 1 ? 'Listed yesterday.' : `Listed ${d} days ago.`);
const daysText = (d) => (d === 0 ? 'Same day' : d === 1 ? '1 day' : `${d} days`);
const moneyText = (n) => (n == null || n === '' ? '' : String(n));
const conditionLabel = (c) => (c === 'None of the above' ? 'Works fine' : c);

export const flipbotItem = (item, profit) => ({
  name: item.name,
  condition: conditionLabel(item.condition),
  notes: item.notes || item.description || '',
  status: STATUS_LABELS[item.status],
  paid: item.acquisitionCost || 0,
  estimate: profit && !profit.unknown ? Math.round(profit.sale) : undefined,
  fix: item.fixSpent ?? (item.plan === 'fix' ? item.fixCostEst : undefined),
  platform: PLATFORMS[item.platform]?.label,
  listPrice: item.listPrice || undefined,
});

export default function ItemScreen({ navigation, route }) {
  const { id, justSaved } = route.params || {};
  const bottomInset = useBottomInset();
  const { ask, dialog } = useDialog();

  const [item, setItem] = useState(null);
  const [missing, setMissing] = useState(false);
  const [settings, setSettings] = useState({ minProfit: 10 });
  const [error, setError] = useState(null);
  const [showSaved, setShowSaved] = useState(!!justSaved);

  const [fixText, setFixText] = useState('');
  const [listText, setListText] = useState('');
  const [shippingText, setShippingText] = useState('');
  const [notesText, setNotesText] = useState('');
  const [tab, setTab] = useState('math');

  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ name: '', cost: '' });
  const [soldOpen, setSoldOpen] = useState(false);
  const [sold, setSold] = useState({ price: '', platform: 'ebay', fees: '', shipping: '' });

  const load = useCallback(async () => {
    try {
      const [found, s] = await Promise.all([getItem(id), getSettings()]);
      setSettings(s);
      if (!found) {
        setMissing(true);
        return;
      }
      setItem(found);
      setFixText(moneyText(found.fixSpent));
      setListText(moneyText(found.listPrice));
      setShippingText(moneyText(found.shippingEst));
      setNotesText(found.notes || '');
    } catch {
      setError("Couldn't load this item.");
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  const save = async (changes) => {
    setError(null);
    try {
      setItem(await updateItem(id, changes));
      return true;
    } catch {
      setError("Couldn't save that change. Try again.");
      return false;
    }
  };

  // Typed fields save on blur, but a button tap or leaving the screen doesn't always blur them.
  const unsaved = () => {
    if (!item) return {};
    const changes = {};
    const fix = parseMoney(fixText);
    const list = parseMoney(listText);
    const ship = parseMoney(shippingText);
    if (fix !== (item.fixSpent ?? null)) changes.fixSpent = fix;
    if (list !== (item.listPrice ?? null)) changes.listPrice = list;
    if (ship !== (item.shippingEst ?? null)) changes.shippingEst = ship;
    if (notesText !== (item.notes || '')) changes.notes = notesText;
    return changes;
  };
  const flush = () => {
    const changes = unsaved();
    if (Object.keys(changes).length) save(changes);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const leaving = () => flushRef.current();
    const offBlur = navigation.addListener('blur', leaving);
    const offRemove = navigation.addListener('beforeRemove', leaving);
    return () => {
      offBlur();
      offRemove();
    };
  }, [navigation]);

  const valuation = useMemo(() => (item ? valuationForItem(item) : null), [item]);
  const profit = useMemo(() => (item ? itemProfit(item, settings) : null), [item, settings]);
  const platform = item?.platform || suggestPlatform({ ...item, value: valuation?.asIsValue });
  const deal = useMemo(() => item && valuation && evaluateDeal({
    valuation: item.fixSpent != null && valuation.fixedValue != null
      ? { ...valuation, fixCost: Number(item.fixSpent) || 0, repairPaid: Number(item.fixSpent) || 0 }
      : valuation,
    cost: item.acquisitionCost || 0,
    platform,
    shipping: item.shippingEst,
    category: item.category,
    minProfit: settings.minProfit,
    plan: item.plan || 'auto',
  }), [item, valuation, platform, settings.minProfit]);
  const shownDeal = useMemo(() => (item ? dealForItem(item, settings) : null), [item, settings]);

  if (missing) {
    return (
      <Screen>
        <ScreenHeader title="Item" onBack={() => navigation.goBack()} />
        <View style={{ padding: GUTTER }}><Notice>This item was deleted.</Notice></View>
      </Screen>
    );
  }
  if (!item || !deal) {
    return (
      <Screen>
        <ScreenHeader title="Item" onBack={() => navigation.goBack()} />
        {error ? <View style={{ padding: GUTTER }}><Notice tone="error">{error}</Notice></View> : null}
      </Screen>
    );
  }

  const isSold = item.status === 'sold';
  const suggestedList = deal.salePrice > 0 ? Math.round(deal.salePrice * 1.1) : 0;
  const repairQuery = `how to fix ${item.condition && !['Good', 'Excellent', 'None of the above'].includes(item.condition) ? `${item.condition.toLowerCase()} ` : ''}${item.name}`;
  const showRepair = !isSold && (deal.path === 'fix' || ['Fair', 'Poor'].includes(item.condition));

  const setStatus = async (status) => {
    if (status === item.status) return;
    if (status === 'sold') {
      openSold();
      return;
    }
    const changes = { ...unsaved(), status };
    if (item.status === 'sold') changes.soldAt = null;
    if (status === 'listed' && !item.listedAt) changes.listedAt = new Date().toISOString();
    if (status === 'listed' && !(changes.listPrice ?? item.listPrice)) {
      const price = parseMoney(listText) || suggestedList;
      if (price > 0) {
        changes.listPrice = price;
        setListText(String(price));
      }
    }
    if (status === 'ready' && item.plan !== 'fix' && deal.path === 'fix' && item.fixSpent == null) changes.plan = 'fix';
    await save(changes);
  };

  const openSold = () => {
    flush();
    const price = item.soldPrice ?? parseMoney(listText) ?? item.listPrice ?? Math.round(deal.salePrice);
    const typed = item.status === 'sold' ? typedSaleCosts(item) : {};
    setSold({
      price: moneyText(price),
      platform: item.platform || platform,
      fees: moneyText(typed.fees),
      shipping: moneyText(typed.shipping),
    });
    setSoldOpen(true);
  };

  const soldPrice = parseMoney(sold.price);
  const soldFeesAuto = platformFee(sold.platform, soldPrice || 0);
  const soldShipAuto = defaultShipping(sold.platform, item.category);

  const confirmSold = async () => {
    if (!soldPrice) return;
    const fees = parseMoney(sold.fees);
    const ship = parseMoney(sold.shipping);
    const ok = await save({
      status: 'sold',
      soldPrice,
      platform: sold.platform,
      feesPaid: fees ?? soldFeesAuto,
      shippingPaid: ship ?? soldShipAuto,
      soldAt: item.soldAt || new Date().toISOString(),
    });
    if (ok) setSoldOpen(false);
  };

  const openEdit = () => {
    setEdit({ name: item.name, cost: moneyText(item.acquisitionCost || '') });
    setEditOpen(true);
  };

  const confirmEdit = async () => {
    const cost = parseMoney(edit.cost);
    if (!edit.name.trim() || (edit.cost.trim() && cost == null)) return;
    if (await save({ name: edit.name.trim(), acquisitionCost: cost ?? 0 })) setEditOpen(false);
  };

  const confirmDelete = () =>
    ask({
      icon: 'trash-2',
      tone: 'danger',
      title: 'Delete this item?',
      message: `“${item.name}” and its numbers will be removed. This can't be undone.`,
      actions: [{
        label: 'Delete item',
        tone: 'danger',
        onPress: async () => {
          try {
            await deleteItem(id);
            navigation.goBack();
          } catch {
            setError("Couldn't delete. Try again.");
          }
        },
      }],
      cancelLabel: 'Keep it',
    });

  const askFlipBot = (prompt) =>
    navigation.navigate('FlipBot', { item: flipbotItem(item, profit), prompt });

  const stepIndex = STATUSES.indexOf(item.status);
  const hasListings = !!(item.comps?.length || item.searchQuery);
  const shownTab = tab === 'listings' && !hasListings ? 'math' : tab;
  const next = isSold
    ? { icon: 'check-circle', title: `Sold${item.soldAt ? ` ${new Date(item.soldAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''}` }
    : item.status === 'found' ? { icon: 'tool', title: 'Next: get it ready' }
      : item.status === 'ready' ? { icon: 'tag', title: 'Next: list it' }
        : { icon: 'clock', title: item.listedAt ? listedAgo(daysBetween(item.listedAt, new Date().toISOString())) : 'Listed' };

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <KeyboardSafe style={{ flex: 1 }}>
        <ScreenHeader
          title=""
          onBack={() => navigation.goBack()}
          right={
            <Pressable onPress={openEdit} hitSlop={10} accessibilityLabel="Edit name and price paid">
              <Feather name="edit-2" size={scaleSize(19)} color={colors.gold} />
            </Pressable>
          }
        />

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset + scaleSize(32) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {showSaved ? (
            <Pressable onPress={() => setShowSaved(false)}>
              <Notice icon="check-circle">Saved to your inventory. Move it along the steps as you go.</Notice>
            </Pressable>
          ) : null}

          <View style={styles.head}>
            <ItemThumb item={item} size={64} />
            <View style={{ flex: 1, gap: scaleSize(4) }}>
              <Text style={styles.name} numberOfLines={3}>{item.name}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {conditionLabel(item.condition)}{item.source ? ` · ${item.source}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.stepper} accessibilityRole="tablist">
            {STATUSES.map((s, i) => {
              const active = i <= stepIndex;
              return (
                <Pressable
                  key={s}
                  onPress={() => setStatus(s)}
                  style={styles.step}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: s === item.status }}
                  accessibilityLabel={`Mark as ${STATUS_LABELS[s]}`}
                >
                  <View style={[styles.stepBar, active && { backgroundColor: STATUS_COLORS[item.status] }]} />
                  <Text style={[styles.stepLabel, s === item.status && { color: STATUS_COLORS[item.status] }]}>{STATUS_LABELS[s]}</Text>
                </Pressable>
              );
            })}
          </View>

          {error ? <Notice tone="error">{error}</Notice> : null}

          <View style={styles.ledger}>
            <View style={styles.ledgerTop}>
              <View style={{ flexShrink: 1 }}>
                <Eyebrow>{isSold ? 'Profit' : 'Expected profit'}</Eyebrow>
                <Text style={[styles.profit, { color: profit.unknown ? colors.textMuted : profitColor(profit.profit) }]} numberOfLines={1} adjustsFontSizeToFit>
                  {profit.unknown ? (isSold ? 'Unknown' : 'No price') : formatMoney(profit.profit)}
                </Text>
              </View>
              <View style={styles.ledgerSide}>
                {isSold ? (
                  <>
                    <SideStat label="Sold for" value={item.soldPrice != null ? formatMoney(item.soldPrice) : '—'} />
                    <SideStat label="Sold in" value={item.soldAt ? daysText(daysBetween(item.loggedAt, item.soldAt)) : '—'} />
                  </>
                ) : (
                  <>
                    <SideStat label={item.status === 'listed' ? 'Listed at' : 'Sells for'} value={profit.unknown ? '—' : formatMoney(shownDeal.salePrice)} />
                    <SideStat label="Paid" value={formatMoney(item.acquisitionCost || 0, { cents: true })} />
                  </>
                )}
              </View>
            </View>
            <Text style={styles.ledgerNote}>
              {profit.unknown
                ? isSold ? 'No sale price was recorded for this one.' : 'Set a list price to track this one.'
                : `On ${PLATFORMS[isSold ? item.platform : platform]?.label ?? 'your platform'}, after fees${profit.fix || shownDeal.fixCost ? ', shipping and repair' : ' and shipping'}`}
            </Text>
          </View>

          <Card style={styles.nextCard}>
            <View style={styles.nextHead}>
              <Feather name={next.icon} size={scaleSize(16)} color={STATUS_COLORS[item.status]} />
              <Text style={styles.nextTitle}>{next.title}</Text>
              {isSold ? (
                <Pressable onPress={openSold} hitSlop={10} accessibilityRole="button" style={styles.editSale}>
                  <Text style={styles.editSaleText}>Edit sale</Text>
                </Pressable>
              ) : null}
            </View>

            {item.status === 'found' ? (
              <>
                {deal.fixed ? (
                  <Segmented
                    accessibilityLabel="Fix it or sell as-is"
                    value={deal.path}
                    onChange={(k) => save({ plan: k })}
                    options={[
                      { key: 'asIs', label: 'Sell as-is', sub: formatMoney(deal.asIs.profit), subColor: profitColor(deal.asIs.profit), badge: deal.fixRecommended ? null : 'Best' },
                      { key: 'fix', label: 'Fix first', sub: formatMoney(deal.fixed.profit), subColor: profitColor(deal.fixed.profit), badge: deal.fixRecommended ? 'Best' : null },
                    ]}
                  />
                ) : null}
                {showRepair ? (
                  <View>
                    <LinkRow icon="youtube" label="Repair videos on YouTube" onPress={() => Linking.openURL(youtubeSearchUrl(repairQuery))} />
                    <LinkRow icon="tool" label="Step-by-step guides on iFixit" onPress={() => Linking.openURL(ifixitSearchUrl(item.name))} />
                    <LinkRow icon="message-circle" label="Is the repair worth it? Ask FlipBot" right="chevron-right" onPress={() => askFlipBot(`Is it worth repairing this ${item.name}? What would the fix take?`)} last />
                  </View>
                ) : null}
                {deal.path === 'fix' || item.fixSpent != null ? (
                  <MoneyField
                    label="Spent on repair"
                    value={fixText}
                    onChangeText={setFixText}
                    placeholder={String(item.fixCostEst || 0)}
                    hint="Replaces the estimate once you enter it."
                    onBlur={() => {
                      const v = parseMoney(fixText);
                      if (v !== (item.fixSpent ?? null)) save({ fixSpent: v });
                    }}
                  />
                ) : null}
                <Button title="It's ready to sell" icon="check" onPress={() => setStatus('ready')} />
              </>
            ) : null}

            {item.status === 'ready' || item.status === 'listed' ? (
              <>
                <PlatformPicker
                  label="Selling on"
                  platform={platform}
                  onChange={(p) => save({ platform: p })}
                  shippingText={shippingText}
                  onShippingChange={setShippingText}
                  category={item.category}
                />
                {shippingText !== moneyText(item.shippingEst) ? (
                  <Button title="Save shipping" variant="secondary" onPress={() => save({ shippingEst: parseMoney(shippingText) })} />
                ) : null}
                <MoneyField
                  label="List price"
                  value={listText}
                  onChangeText={setListText}
                  placeholder={suggestedList ? String(suggestedList) : '0'}
                  hint={suggestedList ? `We'd list at about ${formatMoney(suggestedList)}, a little above the estimate to leave room for offers.` : 'No estimate yet, so set the price you want.'}
                  onBlur={() => {
                    const v = parseMoney(listText);
                    if (v !== (item.listPrice ?? null)) save({ listPrice: v });
                  }}
                />
                <Button
                  title="Write my listing"
                  icon="edit-3"
                  variant="secondary"
                  onPress={() => askFlipBot(`Write my ${PLATFORMS[platform]?.label ?? 'eBay'} listing for this item: a title, a short honest description, and a price.`)}
                />
                {item.status === 'ready' ? (
                  <Button title="Mark as listed" icon="tag" onPress={() => setStatus('listed')} />
                ) : (
                  <>
                    <Button title="Mark as sold" icon="dollar-sign" onPress={openSold} />
                    <Button title="Not selling? Get tips" variant="ghost" onPress={() => askFlipBot('This has been listed a while without selling. How do I move it faster?')} />
                  </>
                )}
              </>
            ) : null}

          </Card>

          <Card style={styles.tabsCard}>
            <Segmented
              accessibilityLabel="Details"
              value={shownTab}
              onChange={(key) => {
                flush();
                setTab(key);
              }}
              options={[
                { key: 'math', label: 'The math' },
                hasListings ? { key: 'listings', label: 'Listings' } : null,
                { key: 'notes', label: 'Notes' },
              ].filter(Boolean)}
            />
            <View style={{ marginTop: scaleSize(8) }}>
              {shownTab === 'math' ? (
                isSold ? <SoldReceipt item={item} profit={profit} /> : <DealReceipt deal={shownDeal} platform={platform} cost={item.acquisitionCost || 0} />
              ) : shownTab === 'listings' ? (
                <Comps
                  comps={item.comps || []}
                  sampleSize={valuation.usedMarketData ? item.marketSampleSize : 0}
                  searchQuery={item.searchQuery || item.name}
                  usedTable={!item.isGeneric}
                />
              ) : (
                <View style={{ paddingVertical: scaleSize(6) }}>
                  <Field
                    value={notesText}
                    onChangeText={setNotesText}
                    onBlur={() => notesText !== (item.notes || '') && save({ notes: notesText })}
                    placeholder="Serial number, where it's stored, buyer details..."
                    multiline
                    maxLength={1000}
                    accessibilityLabel="Notes"
                    inputStyle={{ minHeight: scaleSize(90), textAlignVertical: 'top', paddingTop: scaleSize(13) }}
                  />
                </View>
              )}
            </View>
          </Card>

          <Card style={styles.tight}>
            <LinkRow icon="message-circle" label="Ask FlipBot about this item" right="chevron-right" onPress={() => askFlipBot()} last />
          </Card>

          <View style={styles.foot}>
            <Text style={styles.small}>Logged {new Date(item.loggedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
            <Button title="Delete item" icon="trash-2" variant="quietDanger" onPress={confirmDelete} />
          </View>
        </ScrollView>
      </KeyboardSafe>

      <Sheet visible={soldOpen} onClose={() => setSoldOpen(false)} title="Sold it">
        <View style={styles.sheetBody}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <MoneyField label="Sold for" value={sold.price} onChangeText={(v) => setSold((s) => ({ ...s, price: v }))} autoFocus />
          <PlatformPicker label="Sold on" platform={sold.platform} onChange={(p) => setSold((s) => (p === s.platform ? s : { ...s, platform: p, fees: '', shipping: '' }))} />
          <MoneyField
            label="Fees"
            value={sold.fees}
            onChangeText={(v) => setSold((s) => ({ ...s, fees: v }))}
            placeholder={soldFeesAuto.toFixed(2)}
            hint="Leave blank to use the platform's usual fee."
          />
          <MoneyField
            label="Shipping you paid"
            value={sold.shipping}
            onChangeText={(v) => setSold((s) => ({ ...s, shipping: v }))}
            placeholder={String(soldShipAuto)}
          />
          <Button title="Save sale" icon="check" onPress={confirmSold} disabled={!soldPrice} />
        </View>
      </Sheet>

      <Sheet visible={editOpen} onClose={() => setEditOpen(false)} title="Edit item">
        <View style={styles.sheetBody}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field label="Name" value={edit.name} onChangeText={(v) => setEdit((e) => ({ ...e, name: v }))} maxLength={60} />
          <MoneyField
            label="What you paid"
            value={edit.cost}
            onChangeText={(v) => setEdit((e) => ({ ...e, cost: v }))}
            error={edit.cost.trim() && parseMoney(edit.cost) == null ? 'Enter a price like 12 or 12.50' : null}
          />
          <Button title="Save" onPress={confirmEdit} disabled={!edit.name.trim()} />
        </View>
      </Sheet>
      {dialog}
    </Screen>
  );
}

function SideStat({ label, value }) {
  return (
    <View style={styles.sideStat}>
      <Text style={styles.sideLabel}>{label}</Text>
      <Text style={styles.sideValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: GUTTER, paddingTop: 0, gap: scaleSize(14) },
  head: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(14) },
  name: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(20), lineHeight: scaleFont(27) },
  meta: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5) },
  stepper: { flexDirection: 'row', gap: scaleSize(6) },
  step: { flex: 1, gap: scaleSize(6), paddingVertical: scaleSize(4), minHeight: 44 },
  stepBar: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)' },
  stepLabel: { color: colors.textMuted, fontFamily: fonts.bold, fontSize: scaleFont(12), textAlign: 'center' },
  ledger: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: scaleSize(20),
    padding: scaleSize(16),
  },
  ledgerTop: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: scaleSize(12) },
  ledgerSide: { flexDirection: 'row', gap: scaleSize(18), paddingBottom: scaleSize(8) },
  sideStat: { alignItems: 'flex-end' },
  sideLabel: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(11.5) },
  sideValue: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(16), fontVariant: ['tabular-nums'] },
  profit: { fontFamily: fonts.bold, fontSize: scaleFont(34), lineHeight: scaleFont(46), fontVariant: ['tabular-nums'] },
  ledgerNote: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: scaleFont(12),
    marginTop: scaleSize(8),
    paddingTop: scaleSize(8),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  nextCard: { gap: scaleSize(14) },
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8) },
  nextTitle: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(15.5) },
  editSale: { minHeight: 32, justifyContent: 'center' },
  editSaleText: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13.5) },
  tabsCard: { padding: scaleSize(12), paddingBottom: scaleSize(6) },
  small: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), lineHeight: scaleFont(18) },
  tight: { paddingVertical: scaleSize(4) },
  foot: { alignItems: 'center', gap: scaleSize(2), marginTop: scaleSize(4) },
  sheetBody: { gap: scaleSize(16), paddingBottom: scaleSize(8) },
});
