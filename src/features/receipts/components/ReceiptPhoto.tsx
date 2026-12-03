import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Banner, Button, Card, Text } from '@/components/ui';
import type { CurrencyCode } from '@/domain';
import { radii, spacing, useTheme } from '@/theme';

import { canScanReceipts, scanReceipt, type ScannedReceipt } from '../scan';

export interface ReceiptPhotoValue {
  uri: string;
  width: number;
  height: number;
}

interface ReceiptPhotoProps {
  photo: ReceiptPhotoValue | null;
  onChange: (photo: ReceiptPhotoValue | null) => void;
  currency: CurrencyCode;
  /** Called with the items read from the photo. */
  onScanned: (scan: ScannedReceipt) => void;
}

/**
 * Take or choose a photo of the bill. When the scan service is available the
 * items are read automatically; the photo itself is never saved.
 */
export function ReceiptPhoto({ photo, onChange, currency, onScanned }: ReceiptPhotoProps) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<number | null>(null);
  const canUseCamera = Platform.OS !== 'web';
  const canScan = canScanReceipts();
  const uri = photo?.uri ?? null;

  const scan = async (value: ReceiptPhotoValue) => {
    setScanning(true);
    setError(null);
    setFound(null);
    try {
      const result = await scanReceipt(value, currency);
      onScanned(result);
      setFound(result.items.length);
      setExpanded(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reading the receipt failed.');
    } finally {
      setScanning(false);
    }
  };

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
      const asset = !result.canceled ? result.assets[0] : undefined;
      if (asset) {
        const value = { uri: asset.uri, width: asset.width, height: asset.height };
        onChange(value);
        setFound(null);
        if (canScan) await scan(value);
        else setExpanded(true);
      }
    } catch {
      setError("Couldn't open the photo picker on this device.");
    }
  };

  return (
    <Card padding="lg" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{canScan ? 'Scan the receipt' : 'Receipt photo'}</Text>
          <Text variant="caption" tone="muted">
            {canScan
              ? 'Take or upload a photo and SplitSmart fills in the items, add-ons and charges for you.'
              : uri
                ? 'Use it as a reference while you enter the items.'
                : 'Snap the bill so it is easy to copy the items in.'}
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
        {photo && canScan && !scanning ? (
          <Button label="Read again" icon="scan-outline" variant="ghost" size="sm" onPress={() => scan(photo)} />
        ) : null}
        {uri ? <Button label="Remove" variant="ghost" size="sm" onPress={() => onChange(null)} /> : null}
      </View>
      {scanning ? <Banner tone="info" icon="scan-outline" title="Reading the receipt…" message="This usually takes 5–15 seconds." /> : null}
      {found !== null ? (
        <Banner
          tone="positive"
          icon="checkmark-circle-outline"
          title={`Found ${found} item${found === 1 ? '' : 's'}`}
          message="Check each line against the photo — tap it to enlarge — and fix anything that was misread."
        />
      ) : null}
      {error ? (
        <Text variant="caption" tone="negative">
          {error}
        </Text>
      ) : null}
      <Text variant="caption" tone="subtle">
        {canScan
          ? 'The photo is sent to an AI service to read it, then discarded — it isn’t saved with the bill. You can always type items in yourself.'
          : 'Automatic reading isn’t available in this copy of the app — type the items below. The photo isn’t saved with the expense.'}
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
