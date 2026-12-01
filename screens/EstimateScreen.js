import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { useRoute, useNavigation, CommonActions } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { saveLoggedItem } from '../utils/logManager';
import { calculateValuation, calculateGenericValuation, formatMoney } from '../utils/valuation';
import { scaleFont, scaleSize, getResponsiveValue } from '../utils/responsive';
import Screen, { ScreenHeader, GUTTER } from '../components/Screen';
import Stars from '../components/Stars';
import { humanize } from '../utils/format';

const GENERAL_TOOLS = [
  { name: 'eBay Sold Listings', url: 'https://www.ebay.com/sch/i.html?LH_Complete=1&LH_Sold=1' },
  { name: 'WorthPoint', url: 'https://www.worthpoint.com' },
];

const COLLECTIBLE_TOOLS = {
  tradingCard: [
    { name: 'TCGPlayer', url: 'https://www.tcgplayer.com' },
    { name: 'eBay Sold Listings', url: 'https://www.ebay.com/sch/i.html?_nkw=trading+cards&LH_Complete=1&LH_Sold=1' },
    { name: 'PSA Price Guide', url: 'https://www.psacard.com/price-guide' },
  ],
  coin: [
    { name: 'PCGS Price Guide', url: 'https://www.pcgs.com/priceguide' },
    { name: 'NGC Coin Explorer', url: 'https://www.ngccoin.com/coin-explorer' },
    { name: 'eBay Sold Listings', url: 'https://www.ebay.com/sch/i.html?_nkw=coins&LH_Complete=1&LH_Sold=1' },
  ],
  comicBook: [
    { name: 'GoCollect', url: 'https://gocollect.com' },
    { name: 'eBay Sold Listings', url: 'https://www.ebay.com/sch/i.html?_nkw=comic+books&LH_Complete=1&LH_Sold=1' },
    { name: 'CGC Census', url: 'https://www.cgccomics.com/census/' },
  ],
  sportsMemorabilia: [
    { name: 'PSA', url: 'https://www.psacard.com' },
    { name: 'Heritage Auctions', url: 'https://www.ha.com' },
    { name: 'eBay Sold Listings', url: 'https://www.ebay.com/sch/i.html?_nkw=sports+memorabilia&LH_Complete=1&LH_Sold=1' },
  ],
};

const Row = ({ label, value, valueColor, last }) => (
  <View style={[styles.row, !last && styles.rowDivider]}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={[styles.rowValue, valueColor && { color: valueColor }]}>{value}</Text>
  </View>
);


export default function EstimateScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const {
    isGeneric = false,
    category,
    subcategory,
    condition,
    type,
    source,
    itemName: initialItemName,
    acquisitionCost = 0,
    marketPrice = null,
    marketSampleSize = 0,
  } = route.params || {};

  const [showNameModal, setShowNameModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [itemName, setItemName] = useState(initialItemName || '');

  const hasValidParams = isGeneric ? !!condition : !!(subcategory && type);

  const resetToHome = () =>
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      })
    );

  useEffect(() => {
    if (hasValidParams) return undefined;
    setErrorMessage('Missing required information. Returning to home.');
    setShowErrorModal(true);
    const timer = setTimeout(() => {
      navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Home' }] }));
    }, 2000);
    return () => clearTimeout(timer);
  }, [hasValidParams, navigation]);

  const valuation = !hasValidParams ? {
    estimatedValue: 0,
    fixCost: 0,
    postFixValue: 0,
    profit: 0,
    lowProfit: 0,
    highProfit: 0,
    demandScore: 0,
    fixabilityScore: 0,
    rating: 0,
    usedMarketData: false,
    marketSampleSize: 0,
    insufficientData: false,
  } : isGeneric ? calculateGenericValuation({
    condition,
    acquisitionCost,
    marketPrice,
    marketSampleSize,
  }) : calculateValuation({
    category,
    subcategory,
    type,
    condition,
    acquisitionCost,
    marketPrice,
    marketSampleSize,
  });

  const {
    estimatedValue,
    fixCost,
    postFixValue,
    profit,
    lowProfit,
    highProfit,
    demandScore,
    fixabilityScore,
    rating,
    usedMarketData,
    marketSampleSize: usedSampleSize,
    insufficientData,
  } = valuation;

  const noData = isGeneric && insufficientData;
  const isCollectible = !isGeneric && category === 'collectibles';
  const profitColor = profit >= 0 ? '#32CD32' : '#ff6b6b';

  const openTool = async (url) => {
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error opening URL:', error);
      }
    }
  };

  const handleLog = async () => {
    const finalName = itemName.trim();
    if (!finalName) {
      setShowNameModal(false);
      setErrorMessage('Please give your item a name.');
      setShowErrorModal(true);
      return;
    }

    const base = {
      name: finalName,
      condition,
      estimatedValue,
      fixCost,
      postFixValue,
      acquisitionCost,
      profit,
      marketPrice,
      marketSampleSize,
      source: source || 'Custom Entry',
      loggedAt: new Date().toISOString(),
    };

    await saveLoggedItem(isGeneric ? { ...base, isGeneric: true } : { ...base, category, subcategory, type });
    setShowNameModal(false);
    resetToHome();
  };

  const onSave = () => {
    // Manual mode: the user typed this name themselves. Smart mode: it's an AI guess, so let them check it.
    if (initialItemName && !isGeneric) {
      handleLog();
    } else {
      setShowNameModal(true);
    }
  };

  const renderCollectibles = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Collectibles need a specialist</Text>
      <Text style={styles.cardBody}>
        Prices swing too much by grade and edition for a quick estimate. Check recent sold prices here:
      </Text>
      <View style={styles.toolList}>
        {(COLLECTIBLE_TOOLS[subcategory] || GENERAL_TOOLS).map((tool) => (
          <Pressable
            key={tool.name}
            style={({ pressed }) => [styles.toolItem, pressed && { opacity: 0.7 }]}
            onPress={() => openTool(tool.url)}
          >
            <Text style={styles.toolText}>{tool.name}</Text>
            <Feather name="external-link" size={scaleSize(15)} color="#FFD700" />
          </Pressable>
        ))}
      </View>
      <Text style={styles.metaText}>{humanize(category)} • {humanize(subcategory)} • {humanize(type)}</Text>
      {acquisitionCost > 0 && <Text style={styles.metaText}>You paid {formatMoney(acquisitionCost)}</Text>}
    </View>
  );

  const renderNoData = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Not enough market data</Text>
      <Text style={styles.cardBody}>
        We couldn't find enough current eBay listings for "{initialItemName}" to price it with confidence.
        Try describing it more specifically (brand, model), or log it manually if it fits one of the categories.
      </Text>
    </View>
  );

  const renderEstimate = () => (
    <>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Estimated profit</Text>
        <Text style={[styles.heroValue, { color: profitColor }]}>{formatMoney(profit)}</Text>
        <Text style={styles.heroRange}>
          Likely {formatMoney(lowProfit)} to {formatMoney(highProfit)}
        </Text>
        <Stars rating={rating} />
        <Text style={styles.heroCaption}>Flip worthiness</Text>
      </View>

      <View style={styles.card}>
        {isGeneric ? (
          <>
            <Row label="Est. resale value" value={formatMoney(postFixValue)} />
            <Row label="You paid" value={formatMoney(Number(acquisitionCost) || 0)} />
            <Row label="Condition" value={condition} />
            <Row label="Live comps found" value={`${usedSampleSize} listings`} last />
          </>
        ) : (
          <>
            <Row label="Value once fixed" value={formatMoney(postFixValue)} />
            <Row label="Value as-is" value={formatMoney(estimatedValue)} />
            <Row label="Est. fix cost" value={formatMoney(fixCost)} />
            <Row label="You paid" value={formatMoney(Number(acquisitionCost) || 0)} />
            <Row label="Market demand" value={`${demandScore}/10`} />
            <Row label="Fixability" value={`${fixabilityScore}/10`} last />
          </>
        )}
      </View>

      <Text style={styles.disclosureText}>
        {usedMarketData
          ? `Rough numbers, informed by ${usedSampleSize} current eBay listing${usedSampleSize === 1 ? '' : 's'}. Profit is before selling fees and shipping. Always check current prices before you buy.`
          : 'Rough estimates from typical resale prices. Profit is before selling fees and shipping. Always check current prices before you buy.'}
      </Text>
    </>
  );

  return (
    <Screen>
      <ScreenHeader title="Valuation" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isGeneric && initialItemName ? (
          <View style={styles.itemBlock}>
            <Text style={styles.itemEyebrow}>We read this as</Text>
            <Text style={styles.itemTitle} numberOfLines={2}>{initialItemName}</Text>
          </View>
        ) : null}

        {noData ? renderNoData() : isCollectible ? renderCollectibles() : renderEstimate()}
      </ScrollView>

      <View style={styles.footer}>
        {!noData && (
          <Pressable style={({ pressed }) => [styles.logBtn, pressed && { opacity: 0.9 }]} onPress={onSave}>
            <Text style={styles.logBtnText}>Save to Inventory</Text>
          </Pressable>
        )}
        <Pressable style={styles.ditchBtn} onPress={noData ? () => navigation.goBack() : resetToHome}>
          <Text style={styles.ditchBtnText}>{noData ? 'Go Back & Retry' : 'Ditch It'}</Text>
        </Pressable>
      </View>

      <Modal
        visible={showNameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNameModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Name Your Item</Text>
            <Text style={styles.modalSubtitle}>Give this gem a name to track it</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Vintage Leather Jacket"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={itemName}
              onChangeText={setItemName}
              autoFocus
              keyboardAppearance="dark"
            />
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalBtn, styles.modalCancelBtn]}
                onPress={() => setShowNameModal(false)}
              >
                <Text style={styles.modalBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalSaveBtn]}
                onPress={handleLog}
              >
                <Text style={[styles.modalBtnText, { color: '#001f3f' }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={showErrorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowErrorModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.errorModalContent]}>
            <View style={styles.errorIconContainer}>
              <Feather name="alert-circle" size={scaleSize(32)} color="#ff4444" />
            </View>
            <Text style={styles.modalTitle}>Error</Text>
            <Text style={styles.modalSubtitle}>{errorMessage}</Text>
            <Pressable
              style={[styles.modalBtn, styles.modalCancelBtn]}
              onPress={() => setShowErrorModal(false)}
            >
              <Text style={styles.modalBtnText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(4),
    paddingBottom: scaleSize(20),
    gap: scaleSize(16),
  },
  itemBlock: {
    gap: scaleSize(2),
  },
  itemEyebrow: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: scaleFont(11),
    fontFamily: 'Poppins-SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  itemTitle: {
    color: '#fff',
    fontSize: scaleFont(20),
    fontFamily: 'Poppins-SemiBold',
  },
  hero: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: scaleSize(20),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingVertical: scaleSize(24),
    paddingHorizontal: scaleSize(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 4,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: scaleFont(11),
    fontFamily: 'Poppins-SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroValue: {
    fontSize: scaleFont(48),
    lineHeight: scaleFont(70),
    fontFamily: 'Poppins-SemiBold',
    marginTop: scaleSize(2),
  },
  heroRange: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: scaleFont(13),
    fontFamily: 'Poppins-Regular',
    marginBottom: scaleSize(16),
  },

  heroCaption: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: scaleFont(11),
    fontFamily: 'Poppins-Regular',
    marginTop: scaleSize(6),
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: scaleSize(20),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: scaleSize(18),
    paddingVertical: scaleSize(6),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: scaleSize(13),
    gap: scaleSize(12),
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  rowLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
  },
  rowValue: {
    color: '#fff',
    fontSize: scaleFont(15),
    fontFamily: 'Poppins-SemiBold',
  },
  cardTitle: {
    color: '#fff',
    fontSize: scaleFont(18),
    fontFamily: 'Poppins-SemiBold',
    marginTop: scaleSize(14),
    marginBottom: scaleSize(6),
  },
  cardBody: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
    lineHeight: scaleSize(21),
    marginBottom: scaleSize(14),
  },
  toolList: {
    gap: scaleSize(8),
    marginBottom: scaleSize(14),
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingVertical: scaleSize(13),
    paddingHorizontal: scaleSize(14),
    borderRadius: scaleSize(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  toolText: {
    color: '#fff',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
  },
  metaText: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: scaleFont(12),
    fontFamily: 'Poppins-Regular',
    marginBottom: scaleSize(10),
  },
  disclosureText: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: scaleFont(11),
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
    lineHeight: scaleSize(16),
    paddingHorizontal: scaleSize(8),
  },
  footer: {
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(12),
    paddingBottom: scaleSize(8),
    gap: scaleSize(4),
  },
  logBtn: {
    backgroundColor: '#FFD700',
    paddingVertical: scaleSize(16),
    borderRadius: scaleSize(14),
    alignItems: 'center',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  logBtnText: {
    color: '#001f3f',
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(16),
  },
  ditchBtn: {
    paddingVertical: scaleSize(12),
    alignItems: 'center',
  },
  ditchBtnText: {
    color: 'rgba(255,255,255,0.5)',
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(14),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: scaleSize(24),
  },
  modalContent: {
    backgroundColor: '#001a35',
    borderRadius: scaleSize(22),
    padding: scaleSize(22),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    width: '100%',
    maxWidth: getResponsiveValue(scaleSize(320), scaleSize(360), scaleSize(400)),
  },
  errorModalContent: {
    alignItems: 'center',
  },
  errorIconContainer: {
    width: scaleSize(64),
    height: scaleSize(64),
    borderRadius: scaleSize(32),
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scaleSize(20),
  },
  modalTitle: {
    color: '#fff',
    fontSize: scaleFont(20),
    fontFamily: 'Poppins-SemiBold',
    marginBottom: scaleSize(8),
  },
  modalSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
    marginBottom: scaleSize(24),
    textAlign: 'center',
    lineHeight: scaleSize(20),
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: scaleSize(12),
    padding: scaleSize(16),
    color: '#fff',
    fontFamily: 'Poppins-Regular',
    fontSize: scaleFont(16),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: scaleSize(24),
  },
  modalButtons: {
    flexDirection: 'row',
    gap: scaleSize(12),
  },
  modalBtn: {
    flex: 1,
    paddingVertical: scaleSize(14),
    borderRadius: scaleSize(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtn: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  modalSaveBtn: {
    backgroundColor: '#FFD700',
  },
  modalBtnText: {
    color: '#fff',
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(14),
  },
});
