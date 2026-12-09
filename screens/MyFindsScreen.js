import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList, TextInput, Share } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import Screen, { ScreenHeader, GUTTER, useBottomInset } from '../components/Screen';
import ItemThumb from '../components/ItemThumb';
import { Button, Chip, Notice } from '../components/ui';
import { colors, fonts, STATUS_COLORS } from '../constants/theme';
import { STATUSES, STATUS_LABELS, toCsv } from '../utils/items';
import { itemProfit, summarize, formatMoney } from '../utils/money';
import { getLoggedItems, getSettings } from '../utils/logManager';
import { scaleFont, scaleSize } from '../utils/responsive';

export default function MyFindsScreen({ navigation, route }) {
  const bottomInset = useBottomInset();
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState({ minProfit: 10 });
  const [filter, setFilter] = useState(route.params?.filter || 'all');
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      try {
        const [list, s] = await Promise.all([getLoggedItems(), getSettings()]);
        if (!active) return;
        setItems(list);
        setSettings(s);
        setError(null);
      } catch {
        if (active) setError("Couldn't load your inventory.");
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []));

  const profits = useMemo(() => new Map(items.map((i) => [i.id, itemProfit(i, settings)])), [items, settings]);
  const summary = useMemo(() => summarize(items, settings), [items, settings]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) =>
      (filter === 'all' || i.status === filter) &&
      (!q || `${i.name} ${i.notes || ''} ${i.source || ''}`.toLowerCase().includes(q)));
  }, [items, filter, query]);

  const exportCsv = async () => {
    try {
      await Share.share({ message: toCsv(items, (i) => profits.get(i.id)), title: 'FlipHQ inventory' });
    } catch {
      setError("Couldn't open the share sheet.");
    }
  };

  const renderItem = ({ item }) => {
    const p = profits.get(item.id);
    return (
      <Pressable
        onPress={() => navigation.navigate('Item', { id: item.id })}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${STATUS_LABELS[item.status]}, ${p.unknown ? 'no price' : `${p.actual ? 'profit' : 'expected profit'} ${formatMoney(p.profit)}`}`}
      >
        <ItemThumb item={item} size={48} />
        <View style={styles.rowBody}>
          <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
          <View style={styles.rowMeta}>
            <View style={[styles.dot, { backgroundColor: STATUS_COLORS[item.status] }]} />
            <Text style={[styles.rowStatus, { color: STATUS_COLORS[item.status] }]}>{STATUS_LABELS[item.status]}</Text>
            <Text style={styles.rowDate}>· {new Date(item.soldAt || item.loggedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
          </View>
        </View>
        <View style={styles.rowRight}>
          <Text style={[styles.rowProfit, { color: p.unknown ? colors.textMuted : p.profit < 0 ? colors.red : p.actual ? colors.green : colors.text }]}>
            {p.unknown ? '—' : formatMoney(p.profit)}
          </Text>
          <Text style={styles.rowProfitLabel}>{p.actual ? 'profit' : 'expected'}</Text>
        </View>
      </Pressable>
    );
  };

  const counts = { all: items.length, ...summary.counts };

  return (
    <Screen scroll>
      <ScreenHeader
        title="Inventory"
        subtitle={items.length ? `${formatMoney(summary.realized)} made · ${formatMoney(summary.potential)} expected` : undefined}
        onBack={() => navigation.goBack()}
        right={items.length ? (
          <Pressable onPress={exportCsv} hitSlop={10} accessibilityLabel="Export inventory as CSV">
            <Feather name="share" size={scaleSize(19)} color={colors.gold} />
          </Pressable>
        ) : null}
      />

      {items.length ? (
        <View style={styles.controls}>
          <View style={styles.search}>
            <Feather name="search" size={scaleSize(16)} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search your finds"
              placeholderTextColor={colors.placeholder}
              style={styles.searchInput}
              keyboardAppearance="dark"
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel="Search inventory"
            />
          </View>
          <FlatList
            horizontal
            data={['all', ...STATUSES]}
            keyExtractor={(s) => s}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            renderItem={({ item: s }) => (
              <Chip small label={s === 'all' ? 'All' : STATUS_LABELS[s]} count={counts[s] ?? 0} selected={filter === s} onPress={() => setFilter(s)} />
            )}
          />
        </View>
      ) : null}

      {error ? <View style={{ paddingHorizontal: GUTTER }}><Notice tone="error">{error}</Notice></View> : null}

      {loaded && !items.length ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Feather name="box" size={scaleSize(30)} color={colors.gold} />
          </View>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyText}>Log your first find and it lands here, with what it's worth and where it is in the flip.</Text>
          <Button title="Log a find" icon="camera" onPress={() => navigation.navigate('Log')} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: bottomInset + scaleSize(24) }]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={loaded ? (
            <Text style={styles.noMatch}>{query ? `Nothing matches "${query}".` : `No ${STATUS_LABELS[filter]?.toLowerCase() ?? ''} items.`}</Text>
          ) : null}
          initialNumToRender={12}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: scaleSize(12), marginBottom: scaleSize(8) },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(10),
    marginHorizontal: GUTTER,
    paddingHorizontal: scaleSize(14),
    borderRadius: scaleSize(12),
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: scaleFont(15), paddingVertical: scaleSize(11), minHeight: 44 },
  filters: { gap: scaleSize(8), paddingHorizontal: GUTTER },
  list: { paddingHorizontal: GUTTER, paddingTop: scaleSize(4), gap: scaleSize(10) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(12),
    padding: scaleSize(12),
    borderRadius: scaleSize(16),
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowBody: { flex: 1, gap: scaleSize(3) },
  rowName: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(15) },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6) },
  dot: { width: 7, height: 7, borderRadius: 4 },
  rowStatus: { fontFamily: fonts.bold, fontSize: scaleFont(12) },
  rowDate: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(12) },
  rowRight: { alignItems: 'flex-end' },
  rowProfit: { fontFamily: fonts.bold, fontSize: scaleFont(16), fontVariant: ['tabular-nums'] },
  rowProfitLabel: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(11) },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER * 1.5, gap: scaleSize(12), paddingBottom: scaleSize(60) },
  emptyIcon: {
    width: scaleSize(68),
    height: scaleSize(68),
    borderRadius: scaleSize(20),
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scaleSize(6),
  },
  emptyTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(20) },
  emptyText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14), lineHeight: scaleFont(21), textAlign: 'center', marginBottom: scaleSize(8) },
  noMatch: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(14), textAlign: 'center', marginTop: scaleSize(40) },
});
