import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { toast } from './store';
type From = 'camera' | 'library';
const choose = async (from: From, square: boolean) => {
  const o = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 1, ...(square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}) };
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { toast('Allow the camera for this app in your phone’s settings, then try again', true); return; }
  const x = await (from === 'camera' ? ImagePicker.launchCameraAsync(o) : ImagePicker.launchImageLibraryAsync(o));
  return x.canceled ? undefined : x.assets[0];
};
const sorry = () => toast('That picture couldn’t be used. Try another.', true);
/** Picks a picture and makes it smaller. The result is temporary until `keepPhoto` is called with it. */
export const pickPhoto = async (from: From, o: { width: number; square?: boolean }): Promise<string | undefined> => {
  try {
    const a = await choose(from, !!o.square); if (!a) return;
    let job = ImageManipulator.manipulate(a.uri); if (a.width > o.width) job = job.resize({ width: o.width, height: null });
    const web = Platform.OS === 'web', out = await (await job.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: web });
    return web ? `data:image/jpeg;base64,${out.base64}` : out.uri;
  } catch { sorry(); }
};
/** Logos are kept inside the clinic data, because PDFs need the picture itself. */
export const pickLogo = async (): Promise<string | undefined> => {
  try {
    const a = await choose('library', true); if (!a) return;
    const out = await (await ImageManipulator.manipulate(a.uri).resize({ width: 240, height: null }).renderAsync()).saveAsync({ format: SaveFormat.PNG, base64: true });
    return `data:image/png;base64,${out.base64}`;
  } catch { sorry(); }
};
