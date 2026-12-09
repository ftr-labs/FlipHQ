import React from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Pressable 
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Screen, { ScreenHeader, GUTTER, useBottomInset } from '../components/Screen';
import { CommonActions } from '@react-navigation/native';
import { scaleFont, scaleSize } from '../utils/responsive';

const steps = [
  {
    title: 'FIND',
    icon: 'map-pin',
    color: '#60A5FA',
    body: 'Thrift stores, flea markets, estate sales and pawn shops near you, sorted by distance. Save the good ones.',
  },
  {
    title: 'SNAP IT',
    icon: 'camera',
    color: '#FFD700',
    body: "Take a photo or describe it. We name it, check what it's listed for on eBay right now, and show you the listings we used.",
  },
  {
    title: 'BUY OR PASS',
    icon: 'check-circle',
    color: '#4ADE80',
    body: "Get the most you should pay and what you'd clear after platform fees and shipping. Broken? We compare fixing it with selling it as-is.",
  },
  {
    title: 'FIX, LIST, SELL',
    icon: 'box',
    color: '#A78BFA',
    body: 'Every find moves from Found to Ready, Listed and Sold. Repair guides, a list price, a listing written for you, and your real profit when it sells.',
  },
  {
    title: 'FLIPBOT',
    icon: 'message-circle',
    color: '#F472B6',
    body: 'Your sidekick for pricing, repairs, shipping and listings. Open it from any item and it already knows the numbers.',
  },
];

export default function HowItWorksScreen({ navigation }) {
  const bottomInset = useBottomInset();
  return (
    <Screen scroll>
      <ScreenHeader title="How it works" onBack={() => navigation.goBack()} />

      <ScrollView 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + scaleSize(24) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pipelineContainer}>

          {steps.map((step, index) => (
            <View key={index} style={styles.stepWrapper}>
              {index < steps.length - 1 && <View style={styles.connector} />}
              {/* Dot / Icon */}
              <View style={[styles.iconCircle, { borderColor: step.color }]}>
                <Feather name={step.icon} size={scaleSize(18)} color={step.color} />
              </View>

              {/* Content Card */}
              <View style={styles.card}>
                <Text style={[styles.stepTitle, { color: step.color }]}>{step.title}</Text>
                <Text style={styles.stepBody}>{step.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Ready to start your hunt?</Text>
          <Pressable 
            style={styles.ctaBtn}
            onPress={() => {
              navigation.dispatch(
                CommonActions.reset({
                  index: 1,
                  routes: [{ name: 'Home' }, { name: 'Log' }],
                })
              );
            }}
          >
            <Text style={styles.ctaBtnText}>Log your first find</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: GUTTER,
    paddingTop: scaleSize(8),
    paddingBottom: scaleSize(32),
  },
  pipelineContainer: {
    position: 'relative',
  },
  connector: {
    position: 'absolute',
    left: scaleSize(19),
    top: scaleSize(44),
    bottom: -scaleSize(28),
    width: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  stepWrapper: {
    flexDirection: 'row',
    marginBottom: scaleSize(32),
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: scaleSize(40),
    height: scaleSize(40),
    borderRadius: scaleSize(20),
    backgroundColor: '#001a35',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    marginRight: scaleSize(20),
  },
  card: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: scaleSize(16),
    padding: scaleSize(16),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  stepTitle: {
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-SemiBold',
    marginBottom: scaleSize(8),
    letterSpacing: 1,
  },
  stepBody: {
    color: 'rgba(255, 255, 255, 0.74)',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
    lineHeight: scaleSize(22),
  },
  footer: {
    marginTop: scaleSize(20),
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontFamily: 'Poppins-Regular',
    fontSize: scaleFont(14),
    marginBottom: scaleSize(16),
  },
  ctaBtn: {
    backgroundColor: '#FFD700',
    paddingVertical: scaleSize(14),
    paddingHorizontal: scaleSize(40),
    borderRadius: scaleSize(12),
  },
  ctaBtnText: {
    color: '#001f3f',
    fontFamily: 'Poppins-SemiBold',
    fontSize: scaleFont(15),
  },
});
