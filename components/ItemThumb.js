import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { categories } from '../constants/itemMetadata';
import { colors } from '../constants/theme';
import { scaleSize } from '../utils/responsive';

export default function ItemThumb({ item, size = 48 }) {
  const s = scaleSize(size);
  const radius = s * 0.26;
  if (item?.photo) {
    return <Image source={{ uri: item.photo }} style={[styles.base, { width: s, height: s, borderRadius: radius }]} accessibilityIgnoresInvertColors />;
  }
  const icon = categories.find((c) => c.value === item?.category)?.icon || 'package';
  return (
    <View style={[styles.base, styles.placeholder, { width: s, height: s, borderRadius: radius }]}>
      <Feather name={icon} size={s * 0.42} color={colors.gold} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.card },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
});
