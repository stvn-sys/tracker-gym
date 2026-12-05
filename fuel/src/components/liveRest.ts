/** Shares the running rest timer between the workout screen and the mini workout bar. */
import { useSyncExternalStore } from 'react';

let restEndsAt: number | null = null;
const listeners = new Set<() => void>();

export function setLiveRest(endsAt: number | null) {
  restEndsAt = endsAt;
  listeners.forEach((l) => l());
}
export function useLiveRest() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => restEndsAt,
  );
}
