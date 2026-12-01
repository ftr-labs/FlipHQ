// HowItWorksScreen.js — Pro Visual Roadmap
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
    icon: 'search',
    color: '#1E90FF',
    body: 'Discover flip-worthy items around you — thrift stores, garage sales, and pawn shops. Use our area scanner to uncover hidden gems.',
  },
  {
    title: 'LOG + VALUE',
    icon: 'edit-2',
    color: '#FFD700',
    body: 'Spotted something? Just describe it in plain words. We check live eBay listings and tell you what it\'s worth and what you could make. Prefer to pick a category yourself? That works too.',
  },
  {
    title: 'FIX',
    icon: 'tool',
    color: '#32CD32',
    body: 'Don\'t guess. We provide one-tap access to YouTube repair guides and a professional toolkit tailored to your specific item.',
  },
  {
    title: 'FLIP',
    icon: 'dollar-sign',
    color: '#FFA500',
    body: 'Sell it smart. Compare marketplaces like eBay vs. FB Marketplace and follow our Pro Listing checklist to maximize your profit.',
  },
  {
    title: 'MY FINDS',
    icon: 'box',
    color: '#9370DB',
    body: 'Monitor your hustle. Track your inventory from "Found" to "Flipped" and watch your total earned profit grow.',
  },
  {
    title: 'FLIPBOT',
    icon: 'message-circle',
    color: '#FF69B4',
    body: 'Your AI sidekick. Get sassy advice, deep-dive valuations, and strategic tips to help you make the most of every find.',
  },
];

export default function HowItWorksScreen({ navigation }) {
  const bottomInset = useBottomInset();
  return (
    <Screen scroll>
      <ScreenHeader title="Hustle Roadmap" onBack={() => navigation.goBack()} />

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
                  index: 0,
                  routes: [{ name: 'Home' }],
                })
              );
            }}
          >
            <Text style={styles.ctaBtnText}>Get Started</Text>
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
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: scaleFont(14),
    fontFamily: 'Poppins-Regular',
    lineHeight: scaleSize(22),
  },
  footer: {
    marginTop: scaleSize(20),
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.4)',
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
