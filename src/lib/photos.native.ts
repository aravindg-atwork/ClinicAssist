import { Directory, File, Paths } from 'expo-file-system';
import { uid } from './logic';
// Only the file name is saved with the clinic data, because the folder's full path changes when the app is updated.
const dir = () => new Directory(Paths.document, 'photos');
const MARK = 'photo:';
const fileOf = (ref: string) => new File(dir(), ref.slice(MARK.length));
/** Copies a picked picture into the app's own folder and returns what to save. */
export const keepPhoto = async (picked: string): Promise<string> => {
  if (picked.startsWith(MARK)) return picked;
  const d = dir(); if (!d.exists) d.create({ intermediates: true });
  const name = `${uid()}.jpg`; await new File(picked).copy(new File(d, name));
  return MARK + name;
};
export const photoUri = (ref: string) => ref.startsWith(MARK) ? fileOf(ref).uri : ref;
/** Removes pictures nothing points to any more. A picture that can't be removed only wastes space, so that is not an error. */
export const dropPhotos = (refs: (string | undefined)[]) => { for (const r of refs) if (r?.startsWith(MARK)) try { const f = fileOf(r); if (f.exists) f.delete(); } catch { /* see above */ } };
export const erasePhotos = () => { const d = dir(); if (d.exists) d.delete(); };
