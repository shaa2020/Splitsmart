import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { radii, spacing, useTheme } from '@/theme';

/**
 * Attach a photo of the paper bill to read from while entering items.
 * The photo stays on screen only; automatic reading is not implemented yet.
 */
export function ReceiptPhoto({ uri, onChange }: { uri: string | null; onChange: (uri: string | null) => void }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canUseCamera = Platform.OS !== 'web';

  const pick = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Camera access was denied. You can allow it in your phone settings, or choose a photo instead.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled && result.assets[0]) {
        onChange(result.assets[0].uri);
        setExpanded(true);
      }
    } catch {
      setError("Couldn't open the photo picker on this device.");
    }
  };

  return (
    <Card padding="lg" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Receipt photo</Text>
          <Text variant="caption" tone="muted">
            {uri ? 'Use it as a reference while you enter the items.' : 'Snap the bill so it is easy to copy the items in.'}
          </Text>
        </View>
      </View>

      {uri ? (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="imagebutton"
          accessibilityLabel={expanded ? 'Shrink receipt photo' : 'Enlarge receipt photo'}>
          <Image source={{ uri }} style={[styles.photo, { height: expanded ? 520 : 140, backgroundColor: colors.surfaceMuted }]} resizeMode={expanded ? 'contain' : 'cover'} />
        </Pressable>
      ) : null}

      <View style={styles.buttons}>
        {canUseCamera ? (
          <Button label={uri ? 'Retake' : 'Take photo'} icon="camera-outline" variant="secondary" size="sm" onPress={() => pick('camera')} />
        ) : null}
        <Button label={uri ? 'Change photo' : 'Choose photo'} icon="image-outline" variant="secondary" size="sm" onPress={() => pick('library')} />
        {uri ? <Button label="Remove" variant="ghost" size="sm" onPress={() => onChange(null)} /> : null}
      </View>
      {error ? (
        <Text variant="caption" tone="negative">
          {error}
        </Text>
      ) : null}
      <Text variant="caption" tone="subtle">
        Automatic reading of the photo isn&apos;t available yet — type the items below. The photo isn&apos;t saved with the expense.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  photo: { width: '100%', borderRadius: radii.md },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
