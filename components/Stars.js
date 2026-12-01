import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { scaleSize } from '../utils/responsive';

export default function Stars({ rating, size = 22 }) {
  return (
    <View style={{ flexDirection: 'row', gap: scaleSize(4) }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={n <= rating ? 'star' : 'star-outline'}
          size={scaleSize(size)}
          color={n <= rating ? '#FFD700' : 'rgba(255,255,255,0.25)'}
        />
      ))}
    </View>
  );
}
