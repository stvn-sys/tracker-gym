import { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from './Txt';
import { colors } from '../theme/colors';

/**
 * In-app replacement for Alert.alert. Same call shape, but rendered by the app
 * itself so it also works in a browser (where native alerts are unavailable).
 */
export interface DialogButton { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress?: () => void }
interface DialogState { title: string; message?: string; buttons: DialogButton[] }

let push: ((d: DialogState) => void) | null = null;

export function showAlert(title: string, message?: string, buttons?: DialogButton[]) {
  push?.({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] });
}

/** Mount once near the root of the app. */
export function DialogHost() {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  useEffect(() => {
    push = setDialog;
    return () => { push = null; };
  }, []);
  if (!dialog) return null;

  const close = (b?: DialogButton) => { setDialog(null); b?.onPress?.(); };
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const actions = dialog.buttons.filter((b) => b.style !== 'cancel');

  // Three or more choices read as a menu: a sheet from the bottom with one row per choice.
  if (actions.length >= 3) {
    return (
      <Modal visible transparent animationType="slide" onRequestClose={() => close(cancel)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => close(cancel)} />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 22, borderTopRightRadius: colors.retro ? 0 : 22,
          borderTopWidth: colors.retro ? 2 : 0, borderColor: colors.text, paddingHorizontal: 8, paddingTop: 10, paddingBottom: 28 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 8 }} />
          <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10, gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{dialog.title}</Text>
            {dialog.message ? <Text style={{ color: colors.textDim, fontSize: 13, lineHeight: 18 }}>{dialog.message}</Text> : null}
          </View>
          {actions.map((b) => (
            <Pressable key={b.text} onPress={() => close(b)}
              style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 12, justifyContent: 'center', borderRadius: colors.retro ? 0 : 14, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
              <Text style={{ color: b.style === 'destructive' ? colors.danger : colors.text, fontSize: 16, fontWeight: '500' }}>{b.text}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(cancel)}>
      <Pressable style={{ flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: 28 }} onPress={() => close(cancel)}>
        <Pressable style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 18, padding: 20, gap: 10, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: colors.mf ? '700' : '800' }}>{dialog.title}</Text>
          {dialog.message ? <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 21 }}>{dialog.message}</Text> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            {dialog.buttons.map((b) => (
              <Pressable key={b.text} onPress={() => close(b)}
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: colors.retro ? 0 : colors.mf ? 999 : 12,
                  backgroundColor: b.style === 'cancel' ? 'transparent' : b.style === 'destructive' ? colors.danger : colors.accent }}>
                <Text style={{ fontWeight: '800', color: b.style === 'cancel' ? colors.textDim : colors.onAccent }}>{b.text}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
