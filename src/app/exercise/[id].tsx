import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ExerciseForm } from '../../components/ExerciseForm';

export default function ExerciseEditorScreen() {
  const { id, gym } = useLocalSearchParams<{ id: string; gym?: string }>();
  const isNew = id === 'new';
  return (
    <>
      <Stack.Screen options={{ title: isNew ? 'New exercise' : 'Edit exercise' }} />
      <ExerciseForm
        id={isNew ? null : id}
        initialGymId={gym ?? null}
        onSaved={() => router.back()}
        onDeleted={() => router.back()}
        onDuplicated={(nid) => router.replace({ pathname: '/exercise/[id]', params: { id: nid, ...(gym ? { gym } : {}) } })}
        onViewProgress={isNew ? undefined : () => router.push({ pathname: '/progress/[id]', params: { id } })}
      />
    </>
  );
}
