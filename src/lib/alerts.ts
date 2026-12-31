import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { Settings } from './types';
type A = Settings['alerts'];
export const hasPhoneAlerts = Platform.OS !== 'web';
let player: AudioPlayer | undefined;
const chime = async () => { try { player ??= createAudioPlayer(require('../../assets/chime.wav')); await player.seekTo(0); player.play(); } catch { /* an alert without its sound is still shown */ } };

// Loaded only when phone notifications are on, because most clinics will not need them.
const load = async () => {
  const N = await import('expo-notifications');
  N.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('clinic', { name: 'Clinic alerts', importance: N.AndroidImportance.HIGH });
    await N.setNotificationChannelAsync('clinic-quiet', { name: 'Clinic alerts without sound', importance: N.AndroidImportance.HIGH, sound: null });
  }
  return N;
};
let ready: ReturnType<typeof load> | undefined;
const phone = () => (ready ??= load().catch(e => { ready = undefined; throw e; }));
export const allowPhoneAlerts = async () => { try { return (await (await phone()).requestPermissionsAsync()).granted; } catch { return false; } };

/** Shows, sounds and vibrates one alert, as set under Queue and alerts. Returns false if the phone notification couldn't be shown. */
export const announce = async (a: A, title: string, body: string): Promise<boolean> => {
  if (a.vibrate && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  if (a.phone && hasPhoneAlerts) try {
    const N = await phone();
    if ((await N.getPermissionsAsync()).granted) {
      await N.scheduleNotificationAsync({ content: { title, body, sound: a.sound ? 'default' : false }, trigger: Platform.OS === 'android' ? { channelId: a.sound ? 'clinic' : 'clinic-quiet' } : null });
      return true;
    }
  } catch { /* falls back to the sound below */ }
  if (a.sound) await chime();
  return !a.phone;
};
