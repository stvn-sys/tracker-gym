import { useEffect, useRef, useState } from 'react';
import { type TextInputProps } from 'react-native';
import { TextInput } from './Txt';

/**
 * Text field that saves when you leave it or press Enter.
 * (onEndEditing does not fire in browsers, so this uses blur + submit.)
 */
export function CommitInput({ initial, onCommit, ...rest }: Omit<TextInputProps, 'value' | 'onChangeText' | 'defaultValue'> & {
  initial: string;
  onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  const [last, setLast] = useState(initial);
  const commit = () => {
    if (text === last) return;
    setLast(text);
    onCommit(text);
  };
  // Leaving the page (back / Done) before the field blurs still saves what you typed.
  const pending = useRef<() => void>(() => {});
  useEffect(() => { pending.current = text === last ? () => {} : () => onCommit(text); });
  useEffect(() => () => pending.current(), []);
  return <TextInput {...rest} value={text} onChangeText={setText} onBlur={commit} onSubmitEditing={commit} returnKeyType="done" />;
}
