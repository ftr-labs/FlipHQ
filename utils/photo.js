// studioFTR
// Loaded on demand: a runtime without these native modules (older Expo Go) must not crash the whole app at launch.

/**
 * Takes or picks a photo and returns two versions:
 * - ai: base64 JPEG, 1024px long edge, for identification (never stored)
 * - thumb: data URI, 240px, stored with the item
 * Returns null if the user cancelled. Throws Error('permission') if access was denied.
 */
export const getItemPhoto = async (source) => {
  const ImagePicker = require('expo-image-picker');
  const { manipulateAsync, SaveFormat } = require('expo-image-manipulator');
  const fromCamera = source === 'camera';
  if (fromCamera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('permission');
  }

  const options = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const result = fromCamera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;

  const { uri, width, height } = result.assets[0];
  const resizeTo = (edge) =>
    width >= height ? { resize: { width: Math.min(edge, width || edge) } } : { resize: { height: Math.min(edge, height || edge) } };

  const [ai, thumb] = await Promise.all([
    manipulateAsync(uri, [resizeTo(1024)], { compress: 0.7, format: SaveFormat.JPEG, base64: true }),
    manipulateAsync(uri, [resizeTo(240)], { compress: 0.5, format: SaveFormat.JPEG, base64: true }),
  ]);

  return {
    ai: ai.base64,
    thumb: `data:image/jpeg;base64,${thumb.base64}`,
    previewUri: ai.uri,
  };
};
