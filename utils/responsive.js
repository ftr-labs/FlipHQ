// FTR
// Responsive utility functions for scaling across different screen sizes
import { Dimensions } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Base width for scaling (iPhone SE - smallest common iPhone)
const BASE_WIDTH = 375;
const SCALE = Math.min(SCREEN_WIDTH / BASE_WIDTH, 1.3);

// Scale font size based on screen width
export const scaleFont = (size) => {
  const scale = SCALE;
  const newSize = size * scale;
  
  // Round to nearest 0.5 for better rendering
  return Math.round(newSize * 2) / 2;
};

// Scale dimensions (padding, margins, widths, heights)
export const scaleSize = (size) => {
  const scale = SCALE;
  return Math.round(size * scale);
};
