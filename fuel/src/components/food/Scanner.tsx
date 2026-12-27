import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Text } from '../Txt';
import { colors } from '../../theme/colors';
import { Button, styles } from '../ui';

export const WEB_NOTE = 'Food search and barcode scanning use the Open Food Facts database and work in the installed app. The browser preview cannot reach it.';

/** Camera view that reports the first barcode it sees. */
export function Scanner({ busy, onCode }: { busy: boolean; onCode: (code: string) => void }) {
  const [permission, request] = useCameraPermissions();
  const [done, setDone] = useState(false);
  if (Platform.OS === 'web') return <Text style={[styles.dim, { margin: 16 }]}>{WEB_NOTE}</Text>;
  if (!permission) return <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} />;
  if (!permission.granted) {
    return (
      <View style={{ margin: 16, gap: 12 }}>
        <Text style={styles.text}>Camera access is needed to scan barcodes.</Text>
        <Button label="Allow camera" onPress={request} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, marginHorizontal: 16, marginBottom: 16, borderRadius: colors.retro ? 0 : 6, overflow: 'hidden' }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={done || busy ? undefined : ({ data }) => { setDone(true); onCode(data); }}
      />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#000a' }}>
        <Text style={{ color: '#fff', textAlign: 'center' }}>{busy ? 'Looking it up…' : 'Point the camera at the barcode'}</Text>
      </View>
    </View>
  );
}
