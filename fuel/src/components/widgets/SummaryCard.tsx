import { View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from '../Txt';
import { sumMacros } from '../../domain/meals';
import { foodForDate } from '../../repo/food';
import { getGoals } from '../../repo/kv';
import { colors } from '../../theme/colors';
import { Gauge } from '../Gauge';
import { Card } from '../ui';
import { Bar, useLoad } from './common';
import { fmt, Section } from './Section';

/** Calories left in a gauge, with eaten and goal next to it and the macros below. */
export function SummaryCard({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [data] = useLoad(async () => ({ food: await foodForDate(db, date), goals: await getGoals(db) }), [db, date]);
  const details = () => router.push({ pathname: '/day/[date]', params: { date } });
  if (!data) return <Section title="Summary"><Card style={{ height: 250 }}>{null}</Card></Section>;

  const t = sumMacros(data.food);
  const g = data.goals;
  const left = g.calories - t.calories;
  return (
    <Section title="Summary" link="Details" onLink={details}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Side value={fmt(t.calories)} label="Eaten" />
          <Gauge value={g.calories > 0 ? t.calories / g.calories : 0} size={148} width={10} sweep={0.75} color={left < 0 ? colors.danger : colors.accent}>
            <Text style={{ color: left < 0 ? colors.danger : colors.text, fontSize: 30, fontWeight: '700' }}>{fmt(Math.abs(left))}</Text>
            <Text style={{ color: colors.textDim, fontSize: 14 }}>{left < 0 ? 'Over' : 'Remaining'}</Text>
          </Gauge>
          <Side value={fmt(g.calories)} label="Goal" />
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Macro label="Carbs" value={t.carbsG} goal={g.carbsG} />
          <Macro label="Protein" value={t.proteinG} goal={g.proteinG} />
          <Macro label="Fat" value={t.fatG} goal={g.fatG} />
        </View>
      </Card>
    </Section>
  );
}

function Side({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ color: colors.text, fontSize: 19, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: colors.textDim, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

function Macro({ label, value, goal }: { label: string; value: number; goal: number }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={{ color: colors.textDim, fontSize: 14, textAlign: 'center' }}>{label}</Text>
      <Bar value={goal > 0 ? value / goal : 0} height={6} />
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>{fmt(value)} / {fmt(goal)} g</Text>
    </View>
  );
}
