import AsyncStorage from '@react-native-async-storage/async-storage';
// Browser version. Phones use storage.native.ts.
const KEY = 'clinicassist.db.v1';
export const readData = () => AsyncStorage.getItem(KEY);
export const writeData = (s: string) => AsyncStorage.setItem(KEY, s);
export const eraseData = () => AsyncStorage.removeItem(KEY);
