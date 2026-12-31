// Browser version: the picture itself is kept. Phones use photos.native.ts, which keeps files.
export const keepPhoto = async (picked: string): Promise<string> => picked;
export const photoUri = (ref: string) => ref;
export const dropPhotos = (_refs: (string | undefined)[]) => {};
export const erasePhotos = () => {};
