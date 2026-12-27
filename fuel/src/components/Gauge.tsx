import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme/colors';

/** Progress ring. `sweep` is the part of the circle that is used (1 = full ring, 0.75 = gauge open at the bottom). */
export function Gauge({ value, size, width, sweep = 1, color = colors.accent, track = colors.border, children }: {
  value: number; size: number; width: number; sweep?: number; color?: string; track?: string; children?: ReactNode;
}) {
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const mid = size / 2;
  // Starts at the top for a full ring, else so that the opening is centered at the bottom.
  const start = sweep >= 1 ? -90 : 90 + (1 - sweep) * 180;
  const arc = { cx: mid, cy: mid, r, strokeWidth: width, fill: 'none', strokeLinecap: 'round' as const, transform: `rotate(${start} ${mid} ${mid})` };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle {...arc} stroke={track} strokeDasharray={`${c * sweep} ${c}`} />
        {v > 0 && <Circle {...arc} stroke={color} strokeDasharray={`${c * sweep * v} ${c}`} />}
      </Svg>
      {children}
    </View>
  );
}
