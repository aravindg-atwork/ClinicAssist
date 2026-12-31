import { Platform } from 'react-native';
import { cleanPhone } from './logic';
import { toast } from './store';
export const hasContacts = Platform.OS !== 'web';
/** Opens the phone's own contact list. The app only sees the person who is picked. */
export const pickContact = async (): Promise<{ name: string; phones: string[] } | undefined> => {
  try {
    // The newer picker can't read the picked person on an iPhone without access to every contact; this one can.
    const C = await import('expo-contacts/legacy');
    if (Platform.OS === 'android' && !(await C.requestPermissionsAsync()).granted) { toast('Allow contacts for this app in your phone’s settings, then try again', true); return; }
    const x = await C.presentContactPickerAsync(); if (!x) return;
    const phones = [...new Set((x.phoneNumbers ?? []).map(p => cleanPhone(p.number ?? '')).filter(Boolean))];
    if (!phones.length) toast('That contact has no phone number', true);
    return { name: x.name ?? '', phones };
  } catch { toast('Contacts couldn’t be opened', true); }
};
