import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Txt';
import { MUSCLE_LABEL, parentGroups, type Muscle } from '../data/muscles';
import { useMuscleGroups } from './useMuscleGroups';
import { colors } from '../theme/colors';
import { styles } from './ui';


/**
 * Primary + secondary muscle picker: tap muscles on the body map or in the
 * grouped list. Primary is filled, secondary is outlined.
 */
export function MusclePicker({ primary, secondary, onChange }: {
  primary: Muscle; secondary: Muscle[];
  onChange: (primary: Muscle, secondary: Muscle[]) => void;
}) {
  const { GROUPS, REGIONS, groupOf } = useMuscleGroups();
  const parents = parentGroups(REGIONS.flatMap((r) => r.groups));
  const parentOf = (g: string) => parents.find((p) => p.groups.includes(g))?.name ?? g;
  // Open groups: the ones with the current primary/secondary muscles start open.
  const [open, setOpen] = useState<Set<string>>(() => new Set([primary, ...secondary].map((m) => parentOf(groupOf(m)))));
  // Single tap = primary, double tap = toggle secondary (single tap waits briefly for a second tap).
  const pending = useRef<{ m: Muscle; t: ReturnType<typeof setTimeout> } | null>(null);

  const tap = (m: Muscle) => {
    const p = pending.current;
    if (p && p.m === m) {
      clearTimeout(p.t);
      pending.current = null;
      if (m !== primary) onChange(primary, secondary.includes(m) ? secondary.filter((x) => x !== m) : [...secondary, m]);
      return;
    }
    if (p) clearTimeout(p.t);
    pending.current = { m, t: setTimeout(() => { pending.current = null; onChange(m, secondary.filter((x) => x !== m)); }, 260) };
  };

  return (
    <View style={{ gap: 12 }}>
      {/* Summary */}
      <View style={{ backgroundColor: colors.surface, borderRadius: colors.retro ? 0 : 14, padding: 12, gap: 6 }}>
        <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 }}>PRIMARY</Text>
        <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 16 }}>{MUSCLE_LABEL[primary]} <Text style={{ color: colors.textDim, fontWeight: '500', fontSize: 13 }}>· {groupOf(primary)}</Text></Text>
        <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginTop: 4 }}>SECONDARY</Text>
        <Text style={{ color: secondary.length ? colors.text : colors.textDim }}>
          {secondary.length ? secondary.map((m) => MUSCLE_LABEL[m]).join(', ') : 'None'}
        </Text>
      </View>

      <Text style={[styles.dim, { fontSize: 12 }]}>
        Tap a group to open it · tap = primary · double-tap = secondary
      </Text>

      <View>
        {parents.map(({ name: g, groups }) => {
          const list = groups.flatMap((x) => GROUPS[x]);
          if (!list.length) return null;
          const isOpen = open.has(g);
          const picked = list.filter((m) => m === primary || secondary.includes(m));
          return (
            <View key={g} style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Pressable onPress={() => setOpen((o) => { const n = new Set(o); if (n.has(g)) n.delete(g); else n.add(g); return n; })}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
                <Text style={{ color: colors.text, fontSize: 18, flex: 1 }}>{g}</Text>
                {picked.length > 0 && <Text style={[styles.dim, { marginRight: 10, flexShrink: 1 }]} numberOfLines={1}>{picked.map((m) => (m === primary ? '● ' : '○ ') + MUSCLE_LABEL[m]).join(', ')}</Text>}
                <Text style={{ color: colors.textDim }}>{isOpen ? '▾' : '▸'}</Text>
              </Pressable>
              {isOpen && (
                <View style={{ gap: 10, paddingBottom: 14 }}>
                  {groups.filter((x) => GROUPS[x].length).map((sub) => (
                    <View key={sub} style={{ gap: 8 }}>
                      {(groups.length > 1 || sub !== g) && <Text style={{ color: colors.textDim, fontSize: 13, fontWeight: '600' }}>{sub}</Text>}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {GROUPS[sub].map((m) => {
                          const isP = m === primary;
                          const isS = secondary.includes(m);
                          return (
                            <Pressable key={m} onPress={() => tap(m)}
                              style={{
                                paddingHorizontal: 12, paddingVertical: 8, borderRadius: colors.retro ? 0 : 999, borderWidth: 1.5,
                                borderColor: isP || isS ? colors.accent : colors.border,
                                backgroundColor: isP ? colors.accent : isS ? colors.accentDim : colors.surfaceAlt,
                              }}>
                              <Text style={{ color: isP ? colors.onAccent : isS ? colors.accent : colors.text, fontWeight: isP || isS ? '800' : '600', fontSize: 14 }}>
                                {isP ? '● ' : isS ? '○ ' : ''}{MUSCLE_LABEL[m]}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
