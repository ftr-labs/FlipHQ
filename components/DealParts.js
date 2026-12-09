import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Linking } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Row, Chip, Label, LinkRow, MoneyField } from './ui';
import { colors, fonts } from '../constants/theme';
import { ebaySoldUrl } from '../constants/links';
import { PLATFORMS, PLATFORM_IDS, formatMoney, isLocal, defaultShipping } from '../utils/money';
import { scaleFont, scaleSize } from '../utils/responsive';

const openUrl = (url) => Linking.openURL(url).catch(() => {});

export const profitColor = (n) => (n > 0 ? colors.green : n < 0 ? colors.red : colors.text);

const minus = (n, cents) => (n ? `−${formatMoney(n, { cents })}` : '$0');

export function PlatformPicker({ platform, onChange, shippingText, onShippingChange, category, label = 'Where to sell' }) {
  const p = PLATFORMS[platform];
  const showsShipping = !p.local && p.sellerShips;
  return (
    <View>
      <Label style={styles.label}>{label}</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {PLATFORM_IDS.map((id) => (
          <Chip key={id} small label={PLATFORMS[id].label} selected={platform === id} onPress={() => onChange(id)} />
        ))}
      </ScrollView>
      <Text style={styles.feeNote}>
        <Feather name={isLocal(platform) ? 'map-pin' : 'truck'} size={scaleSize(12)} color={colors.textMuted} />  {p.note}
      </Text>
      {showsShipping && onShippingChange ? (
        <MoneyField
          label="Shipping you pay"
          value={shippingText}
          onChangeText={onShippingChange}
          placeholder={String(defaultShipping(platform, category))}
          hint="Typical label cost for this kind of item. Change it if you know better."
          style={{ marginTop: scaleSize(16) }}
        />
      ) : null}
    </View>
  );
}

export function Perforation() {
  return (
    <View style={styles.perf} accessible={false}>
      {Array.from({ length: 48 }, (_, i) => <View key={i} style={styles.dash} />)}
    </View>
  );
}

export function Receipt({ lines, total, totalLabel = 'You clear', totalColor }) {
  return (
    <View>
      {lines.filter(Boolean).map((l) => (
        <Row key={l.label} label={l.label} value={l.value} muted={l.muted} last />
      ))}
      <Perforation />
      <Row label={totalLabel} value={total} valueColor={totalColor} strong last />
    </View>
  );
}

export function DealReceipt({ deal, platform, cost, costEntered = true, onEditSale }) {
  return (
    <Receipt
      lines={[
        { label: 'Sells for about', value: formatMoney(deal.salePrice) },
        { label: `${PLATFORMS[platform]?.label ?? 'Platform'} fees`, value: minus(deal.fee, true), muted: true },
        { label: 'Shipping', value: minus(deal.shipping), muted: true },
        deal.fixCost ? { label: 'Repair', value: minus(deal.fixCost), muted: true } : null,
        { label: costEntered ? 'You pay' : 'You pay (not set)', value: minus(cost, true), muted: true },
      ]}
      total={formatMoney(deal.profit)}
      totalColor={profitColor(deal.profit)}
    />
  );
}

export function SoldReceipt({ item, profit }) {
  return (
    <Receipt
      lines={[
        { label: 'Sold for', value: item.soldPrice != null ? formatMoney(item.soldPrice, { cents: true }) : 'Not recorded' },
        { label: `${PLATFORMS[item.platform]?.label ?? 'Platform'} fees`, value: minus(profit.fees, true), muted: true },
        { label: 'Shipping', value: minus(profit.shipping, true), muted: true },
        profit.fix ? { label: 'Repair', value: minus(profit.fix, true), muted: true } : null,
        { label: 'You paid', value: minus(profit.cost, true), muted: true },
      ]}
      totalLabel="Profit"
      total={profit.unknown ? 'Unknown' : formatMoney(profit.profit)}
      totalColor={profit.unknown ? colors.textMuted : profitColor(profit.profit)}
    />
  );
}

const CONFIDENCE_TEXT = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Rough guess',
  yours: 'Your price',
  none: 'No data',
};

export const confidenceText = (c) => CONFIDENCE_TEXT[c] ?? '';

function RangeBar({ prices }) {
  const sorted = [...prices].sort((a, b) => a - b);
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  const mid = sorted[Math.floor(sorted.length / 2)];
  const span = hi - lo || 1;
  return (
    <View style={styles.range} accessibilityLabel={`Asking prices from ${formatMoney(lo)} to ${formatMoney(hi)}, middle ${formatMoney(mid)}`}>
      <View style={styles.rangeTrack}>
        {sorted.map((p, i) => (
          <View key={i} style={[styles.rangeTick, { left: `${((p - lo) / span) * 100}%` }]} />
        ))}
        <View style={[styles.rangeMid, { left: `${((mid - lo) / span) * 100}%` }]} />
      </View>
      <View style={styles.rangeLabels}>
        <Text style={styles.rangeEnd}>{formatMoney(lo)}</Text>
        <Text style={styles.rangeMidText}>Middle {formatMoney(mid)}</Text>
        <Text style={styles.rangeEnd}>{formatMoney(hi)}</Text>
      </View>
    </View>
  );
}

export function Comps({ comps = [], sampleSize = 0, searchQuery, usedTable }) {
  const prices = comps.map((c) => Number(c.price)).filter((n) => n > 0);
  return (
    <View>
      <Text style={styles.compsLead}>
        {sampleSize
          ? `${sampleSize} used listings on eBay right now${usedTable ? ', blended with typical resale prices' : ''}. Asking prices run high, so we estimate about 18% under them.`
          : usedTable
            ? 'Based on typical resale prices for this kind of item. No live listings matched.'
            : 'No live listings matched this item.'}
      </Text>
      {prices.length >= 2 ? <RangeBar prices={prices} /> : null}
      {comps.map((c, i) => (
        <Pressable
          key={`${c.url}-${i}`}
          onPress={() => c.url && openUrl(c.url)}
          accessibilityRole="link"
          style={({ pressed }) => [styles.comp, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.compTitle} numberOfLines={1}>{c.title}</Text>
          <Text style={styles.compPrice}>{formatMoney(c.price)}</Text>
        </Pressable>
      ))}
      {searchQuery ? (
        <LinkRow icon="search" label="Check sold prices on eBay" onPress={() => openUrl(ebaySoldUrl(searchQuery))} last />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: scaleSize(10) },
  chipRow: { gap: scaleSize(8), paddingRight: scaleSize(20) },
  feeNote: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12.5), marginTop: scaleSize(10) },
  perf: { flexDirection: 'row', overflow: 'hidden', gap: 4, marginVertical: scaleSize(6) },
  dash: { width: 6, height: 1.5, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.28)' },
  compsLead: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(13), lineHeight: scaleFont(19), marginBottom: scaleSize(4) },
  range: { marginTop: scaleSize(12), marginBottom: scaleSize(8) },
  rangeTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 4 },
  rangeTick: { position: 'absolute', top: -2, width: 2, height: 10, marginLeft: -1, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  rangeMid: { position: 'absolute', top: -4, width: 14, height: 14, marginLeft: -7, borderRadius: 7, backgroundColor: colors.gold, borderWidth: 3, borderColor: colors.navy },
  rangeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: scaleSize(10) },
  rangeEnd: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12), fontVariant: ['tabular-nums'] },
  rangeMidText: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(12), fontVariant: ['tabular-nums'] },
  comp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(12),
    paddingVertical: scaleSize(9),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  compTitle: { flex: 1, color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(13) },
  compPrice: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(14), fontVariant: ['tabular-nums'] },
});
