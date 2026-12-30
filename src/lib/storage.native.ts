import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { loadSaved, writeSaved, type Slots } from './saved';
// A file, because Android can't read back a key-value entry larger than about 2 MB.
const KEY = 'clinicassist.db.v1';
const at = (name: string) => new File(Paths.document, name);
const main = () => at('clinic.json'), next = () => at('clinic.next.json');
const text = async (f: File) => (f.exists ? f.text() : null);
let hasOld = true;
const io: Slots = {
  main: () => text(main()), next: () => text(next()), old: () => AsyncStorage.getItem(KEY),
  writeNext: async s => { const f = next(); f.create({ overwrite: true }); await f.write(s); },
  swap: () => next().move(main(), { overwrite: true }),
  dropOld: async () => { if (hasOld) { await AsyncStorage.removeItem(KEY); hasOld = false; } },
};
export const readData = () => loadSaved(io);
export const writeData = (s: string) => writeSaved(io, s);
export const eraseData = async () => { for (const f of [next(), main()]) if (f.exists) f.delete(); await AsyncStorage.removeItem(KEY); };
