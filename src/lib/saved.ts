/** Where the clinic's data is kept. `main` is the live copy, `next` is a new copy being written, `old` is the first version's storage. */
export interface Slots {
  main: () => Promise<string | null>; next: () => Promise<string | null>; old: () => Promise<string | null>;
  writeNext: (s: string) => Promise<void>; swap: () => Promise<void>; dropOld: () => Promise<void>;
}
const whole = (s: string | null) => { if (!s) return false; try { JSON.parse(s); return true; } catch { return false; } };

/** Returns the saved data, or null when there is none. Throws when there is data that can't be read, so it is never written over. */
export const loadSaved = async (io: Slots): Promise<string | null> => {
  const main = await io.main(); if (whole(main)) return main;
  // A crash while swapping can leave only the new copy, which was already complete.
  const next = await io.next(); if (whole(next)) return next;
  if (main !== null) throw new Error('Saved data is damaged');
  return io.old();
};
export const writeSaved = async (io: Slots, s: string) => { await io.writeNext(s); await io.swap(); await io.dropOld(); };
