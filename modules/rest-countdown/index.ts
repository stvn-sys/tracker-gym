/**
 * Local Expo module (Android): ongoing rest notification with a live countdown
 * (Android chronometer) and Skip / +30 s buttons. Missing on web and iOS.
 */
import { requireOptionalNativeModule } from 'expo';

interface RestCountdownNative {
  show(endsAtMs: number, title: string, body: string): void;
  cancel(): void;
  addListener(event: 'onAction', cb: (e: { action: 'skip' | 'add30' }) => void): { remove(): void };
}

export default requireOptionalNativeModule<RestCountdownNative>('RestCountdown');
