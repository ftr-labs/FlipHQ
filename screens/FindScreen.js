import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList, Linking, ActivityIndicator } from 'react-native';
import * as Location from 'expo-location';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SUPABASE_FUNCTIONS_URL, APP_SHARED_SECRET } from '@env';
import Screen, { ScreenHeader, GUTTER, useBottomInset } from '../components/Screen';
import { Button, Notice } from '../components/ui';
import { colors, fonts } from '../constants/theme';
import { saveSavedSpot, getSavedSpots, removeSavedSpot, saveSearchCache, getSearchCache } from '../utils/logManager';
import { getDeviceId } from '../utils/deviceId';
import { scaleFont, scaleSize } from '../utils/responsive';

const PLACES_API_URL = `${SUPABASE_FUNCTIONS_URL}/places-proxy`;
const TIMEOUT_MS = 20000;

const toRad = (deg) => deg * (Math.PI / 180);
const distanceKm = (lat1, lon1, lat2, lon2) => {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const ago = (ts) => {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  return `${Math.round(mins / 60)} h ago`;
};

export default function FindScreen({ navigation }) {
  const bottomInset = useBottomInset();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [scannedAt, setScannedAt] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [interested, setInterested] = useState({});
  const [message, setMessage] = useState(null);
  const [denied, setDenied] = useState(false);

  const loadSavedSpots = useCallback(async () => {
    const saved = await getSavedSpots();
    setInterested(Object.fromEntries(saved.map((s) => [s.id, true])));
  }, []);

  useFocusEffect(useCallback(() => {
    loadSavedSpots();
  }, [loadSavedSpots]));

  const scanArea = useCallback(async () => {
    setMessage(null);
    const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({ status: 'denied' }));
    if (status !== 'granted') {
      setDenied(true);
      return;
    }
    setDenied(false);
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      // Location has no timeout of its own and can wait forever indoors.
      const loc = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        new Promise((_, reject) => controller.signal.addEventListener('abort', () => reject(Object.assign(new Error('timeout'), { name: 'AbortError' })))),
      ]);
      const { latitude, longitude } = loc.coords;
      const deviceId = await getDeviceId();

      const resp = await fetch(PLACES_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SHARED_SECRET },
        body: JSON.stringify({ deviceId, latitude, longitude }),
        signal: controller.signal,
      });
      const data = await resp.json().catch(() => ({}));

      if (data.status === 'OVER_LIMIT') {
        setMessage(data.message || "You've hit today's scan limit. Try again tomorrow.");
        return;
      }
      if (data.status === 'ZERO_RESULTS') {
        setResults([]);
        setMessage('No thrift stores or sales found within about 12 miles.');
        return;
      }
      if (data.status !== 'OK') {
        setMessage("Couldn't search right now. Try again in a minute.");
        return;
      }

      const places = (data.results || [])
        .filter((p) => p.business_status !== 'CLOSED_PERMANENTLY')
        .map((p) => ({
          id: p.place_id,
          name: p.name,
          address: p.vicinity,
          lat: p.geometry?.location?.lat,
          lng: p.geometry?.location?.lng,
          rating: p.rating,
          ratings: p.user_ratings_total,
          openNow: p.open_now ?? p.opening_hours?.open_now,
          distance: distanceKm(latitude, longitude, p.geometry?.location?.lat, p.geometry?.location?.lng),
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 15);

      setResults(places);
      setScannedAt(Date.now());
      await saveSearchCache(places);
    } catch (e) {
      setMessage(e?.name === 'AbortError'
        ? 'That took too long. Check your signal and try again.'
        : "Couldn't search right now. Check your connection.");
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cache = await getSearchCache();
      if (cache?.results?.length) {
        setResults(cache.results);
        setScannedAt(cache.timestamp);
        return;
      }
      const { status } = await Location.getForegroundPermissionsAsync().catch(() => ({ status: 'undetermined' }));
      if (status === 'granted' || status === 'undetermined') scanArea();
      else setDenied(true);
    })();
  }, [scanArea]);

  const toggleInterested = async (spot) => {
    try {
      if (interested[spot.id]) await removeSavedSpot(spot.id);
      else await saveSavedSpot(spot);
      setInterested((prev) => ({ ...prev, [spot.id]: !prev[spot.id] }));
    } catch {
      setMessage("Couldn't save that spot.");
    }
  };

  const openInMaps = (spot) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.name)}&query_place_id=${spot.id}`;
    Linking.openURL(url).catch(() => {});
  };

  const renderItem = ({ item }) => {
    const expanded = expandedId === item.id;
    const miles = (item.distance * 0.621371).toFixed(1);
    return (
      <Pressable
        onPress={() => setExpandedId(expanded ? null : item.id)}
        style={({ pressed }) => [styles.card, expanded && styles.cardExpanded, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${item.name}, ${miles} miles away`}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardIcon}>
            <Feather name={interested[item.id] ? 'bookmark' : 'map-pin'} size={scaleSize(17)} color={interested[item.id] ? colors.gold : colors.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
            <Text style={styles.meta}>
              {miles} mi
              {item.rating ? ` · ${item.rating.toFixed(1)}★ (${item.ratings ?? 0})` : ''}
              {item.openNow == null ? '' : ' · '}
              {item.openNow === true ? <Text style={{ color: colors.green }}>Open now</Text> : item.openNow === false ? 'Closed now' : ''}
            </Text>
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={scaleSize(20)} color={colors.textMuted} />
        </View>

        {expanded && (
          <View style={styles.cardBody}>
            <Text style={styles.address}>{item.address}</Text>
            <View style={styles.actions}>
              <Pressable onPress={() => openInMaps(item)} style={[styles.action, styles.actionPrimary]} accessibilityRole="button">
                <Feather name="navigation" size={scaleSize(14)} color={colors.navy} />
                <Text style={[styles.actionText, { color: colors.navy }]}>Directions</Text>
              </Pressable>
              <Pressable onPress={() => toggleInterested(item)} style={styles.action} accessibilityRole="button" accessibilityState={{ selected: !!interested[item.id] }}>
                <Feather name="bookmark" size={scaleSize(14)} color={colors.gold} />
                <Text style={styles.actionText}>{interested[item.id] ? 'Saved' : 'Save'}</Text>
              </Pressable>
              <Pressable onPress={() => navigation.navigate('Log', { fromSpot: item.name })} style={styles.action} accessibilityRole="button">
                <Feather name="camera" size={scaleSize(14)} color={colors.gold} />
                <Text style={styles.actionText}>Log here</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <Screen scroll>
      <ScreenHeader
        title="Flip spots"
        subtitle={scannedAt ? `Within about 12 miles · ${ago(scannedAt)}` : 'Within about 12 miles'}
        onBack={() => navigation.goBack()}
        right={
          <Pressable
            onPress={scanArea}
            disabled={loading}
            hitSlop={10}
            style={({ pressed }) => [loading && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Search again"
          >
            <Feather name="refresh-cw" size={scaleSize(19)} color={colors.gold} />
          </Pressable>
        }
      />

      {message && results.length ? <View style={styles.inlineNotice}><Notice tone="warn">{message}</Notice></View> : null}

      {loading && !results.length ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={styles.centerText}>Looking for thrift stores and sales nearby...</Text>
        </View>
      ) : denied && !results.length ? (
        <View style={styles.center}>
          <Feather name="map-pin" size={scaleSize(40)} color={colors.goldLine} />
          <Text style={styles.centerTitle}>Location is off</Text>
          <Text style={styles.centerText}>FlipHQ uses your location only to find spots near you. It isn't saved.</Text>
          <Button title="Open Settings" variant="secondary" onPress={() => Linking.openSettings()} />
        </View>
      ) : !results.length ? (
        <View style={styles.center}>
          <Feather name="search" size={scaleSize(40)} color={colors.goldLine} />
          <Text style={styles.centerText}>{message || 'Find thrift stores, flea markets and estate sales near you.'}</Text>
          <Button title="Search nearby" icon="map-pin" onPress={scanArea} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          refreshing={loading}
          onRefresh={scanArea}
          contentContainerStyle={[styles.list, { paddingBottom: bottomInset + scaleSize(24) }]}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={<Text style={styles.attribution}>Places data powered by Google</Text>}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inlineNotice: { paddingHorizontal: GUTTER, marginBottom: scaleSize(10) },
  list: { paddingHorizontal: GUTTER, paddingTop: scaleSize(4), gap: scaleSize(12) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: scaleSize(36), gap: scaleSize(14), paddingBottom: scaleSize(60) },
  centerTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: scaleFont(18) },
  centerText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14.5), lineHeight: scaleFont(22), textAlign: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: scaleSize(18),
    padding: scaleSize(14),
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardExpanded: { borderColor: colors.goldLine, backgroundColor: colors.cardStrong },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12) },
  cardIcon: {
    width: scaleSize(38),
    height: scaleSize(38),
    borderRadius: scaleSize(12),
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontSize: scaleFont(15.5), fontFamily: fonts.bold },
  meta: { color: colors.textMuted, fontSize: scaleFont(12.5), fontFamily: fonts.regular, marginTop: scaleSize(2) },
  cardBody: { marginTop: scaleSize(12), paddingTop: scaleSize(12), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.16)' },
  address: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: scaleFont(14), lineHeight: scaleFont(20), marginBottom: scaleSize(12) },
  actions: { flexDirection: 'row', gap: scaleSize(8) },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSize(6),
    minHeight: 42,
    borderRadius: scaleSize(11),
    borderWidth: 1,
    borderColor: colors.goldLine,
  },
  actionPrimary: { backgroundColor: colors.gold, borderColor: colors.gold },
  actionText: { color: colors.gold, fontFamily: fonts.bold, fontSize: scaleFont(13) },
  attribution: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: scaleFont(11.5), textAlign: 'center', marginTop: scaleSize(8) },
});
