import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import { fadeStyle, popStyle, slideUpStyle, useAppear } from './motion';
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
  const [dialog, setDialog] = useState<(DialogState & { n: number }) | null>(null);
  useEffect(() => {
    let n = 0;
    push = (d) => setDialog({ ...d, n: ++n });
    return () => { push = null; };
  }, []);
  if (!dialog) return null;
  // A new view per dialog, so each one animates in.
  return <DialogView key={dialog.n} dialog={dialog} onGone={() => setDialog((d) => (d?.n === dialog.n ? null : d))} />;
}

function DialogView({ dialog, onGone }: { dialog: DialogState; onGone: () => void }) {
  const { v, leave } = useAppear();
  const [closing, setClosing] = useState(false);
  const close = (b?: DialogButton) => {
    if (closing) return;
    setClosing(true);
    leave(() => { onGone(); b?.onPress?.(); });
  };
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const actions = dialog.buttons.filter((b) => b.style !== 'cancel');

  // Three or more choices read as a menu: a sheet from the bottom with one row per choice.
  if (actions.length >= 3) {
    return (
      <Modal visible transparent animationType="none" onRequestClose={() => close(cancel)}>
        <Animated.View style={[{ flex: 1, backgroundColor: '#000a' }, fadeStyle(v)]}>
          <Pressable style={{ flex: 1 }} onPress={() => close(cancel)} />
        </Animated.View>
        <Animated.View style={[{ backgroundColor: colors.surface, borderTopLeftRadius: colors.retro ? 0 : 22, borderTopRightRadius: colors.retro ? 0 : 22,
          borderTopWidth: colors.retro ? 2 : 0, borderColor: colors.text, paddingHorizontal: 8, paddingTop: 10, paddingBottom: 28 }, slideUpStyle(v, 500)]}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 8 }} />
          <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 12, gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{dialog.title}</Text>
            {dialog.message ? <Text style={{ color: colors.textDim, fontSize: 13, lineHeight: 18 }}>{dialog.message}</Text> : null}
          </View>
          {/* Line between the title and the choices. */}
          <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 12, marginBottom: 6 }} />
          {actions.map((b) => (
            <Pressable key={b.text} onPress={() => close(b)}
              style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 12, justifyContent: 'center', borderRadius: colors.retro ? 0 : 14, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}>
              <Text style={{ color: b.style === 'destructive' ? colors.danger : colors.text, fontSize: 16, fontWeight: '500' }}>{b.text}</Text>
            </Pressable>
          ))}
        </Animated.View>
      </Modal>
    );
  }

  // Up to two choices: a card; Cancel sits in the same row as the other buttons.
  const row = [...(cancel ? [cancel] : []), ...actions];
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close(cancel)}>
      <Animated.View style={[{ flex: 1, backgroundColor: '#000b' }, fadeStyle(v)]}>
        <Pressable style={{ flex: 1, justifyContent: 'center', padding: 24 }} onPress={() => close(cancel)}>
          <Animated.View style={popStyle(v)}>
            <Pressable style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 18, padding: 20, gap: 10, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: colors.mf ? '700' : '800' }}>{dialog.title}</Text>
              {dialog.message ? <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 21 }}>{dialog.message}</Text> : null}
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                {row.map((b) => (
                  <Pressable key={b.text} onPress={() => close(b)}
                    style={{ flexShrink: 1, paddingHorizontal: row.length > 2 ? 12 : 16, paddingVertical: 10, borderRadius: colors.retro ? 0 : colors.mf ? 999 : 12, alignItems: 'center',
                      backgroundColor: b.style === 'cancel' ? colors.surfaceAlt : b.style === 'destructive' ? colors.danger : colors.accent }}>
                    <Text numberOfLines={1} style={{ fontWeight: '700', color: b.style === 'cancel' ? colors.textDim : colors.onAccent }}>{b.text}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}
