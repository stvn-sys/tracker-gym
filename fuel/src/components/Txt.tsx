/**
 * Text and TextInput with the theme's fonts. The retro look uses a monospace body
 * font (bold for weights 600+) and a pixel font for small caps labels (letter-spaced
 * text up to 14 px). Without a theme font they behave like the React Native ones.
 */
import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native';
import { fonts } from '../theme/colors';

function themed(style: TextProps['style']): TextProps['style'] {
  if (!fonts.body) return style;
  const s = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const label = (s.letterSpacing ?? 0) >= 0.4 && (s.fontSize ?? 14) <= 14;
  const bold = s.fontWeight != null && /^(bold|[6-9]00)$/.test(String(s.fontWeight));
  const fontFamily = s.fontFamily ?? (label ? fonts.pixel : bold ? fonts.bold : fonts.body);
  // Custom font files carry their own weight; a fontWeight on top makes Android fall back.
  return [style, { fontFamily, fontWeight: 'normal' }];
}

export const Text = forwardRef<ComponentRef<typeof RNText>, TextProps>(function Text(props, ref) {
  return <RNText ref={ref} {...props} style={themed(props.style)} />;
});

export const TextInput = forwardRef<ComponentRef<typeof RNTextInput>, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput ref={ref} {...props} style={themed(props.style as TextProps['style']) as TextInputProps['style']} />;
});
