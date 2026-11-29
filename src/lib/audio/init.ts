import { setAudioModeAsync } from 'expo-audio';

/**
 * Applies a safe startup audio session before settings hydrate. SettingsRuntime
 * becomes the single owner after hydration so user preferences don't race with
 * this bootstrap value.
 */
export async function initAudioSession(): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
}
