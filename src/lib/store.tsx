import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { announce } from './alerts';
import { byId, can as allowed, emptyDB, withDefaults, type Out } from './logic';
import { erasePhotos } from './photos';
import { eraseData, readData, writeData } from './storage';
import type { DB, Staff } from './types';

export const hashPin = (pin: string, salt: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
export const newSalt = () => Crypto.randomUUID();

// ---- short messages at the top of the screen ----
type Msg = { text: string; bad?: boolean; key: number };
let push: (m: Msg) => void = () => {};
export const onToast = (fn: (m: Msg) => void) => { push = fn; };
export const toast = (text: string, bad = false) => push({ text, bad, key: Date.now() });

interface Store {
  db: DB; me?: Staff; loading: boolean; loadError: boolean; saveError: boolean; reload: () => void;
  /** Runs an action, saves the result and returns it. Shows `error` as a message unless `quiet`. */
  act: <T>(fn: (db: DB) => Out<T>, quiet?: boolean) => Out<T>;
  can: (perm: string) => boolean;
  signIn: (staffId: string, pin: string) => Promise<boolean>; enter: (staffId: string) => void; signOut: () => void; erase: () => Promise<void>;
}
const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(emptyDB);
  const [meId, setMeId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const cur = useRef(db); const usable = useRef(false); const queue = useRef<Promise<void>>(Promise.resolve());

  const load = useCallback(async () => {
    try {
      const raw = await readData();
      if (raw) { cur.current = withDefaults(JSON.parse(raw) as DB); setDb(cur.current); }
      usable.current = true;
    } catch { usable.current = false; setLoadError(true); } // never write over data that could not be read
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  const reload = useCallback(() => { setLoading(true); setLoadError(false); load(); }, [load]);

  // Typing saves as it goes, so writes are grouped; leaving the app writes straight away.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    if (!timer.current) return;
    clearTimeout(timer.current); timer.current = undefined;
    queue.current = queue.current.then(async () => {
      try { await writeData(JSON.stringify(cur.current)); setSaveError(false); } catch { setSaveError(true); }
    });
  }, []);
  const save = useCallback(() => {
    if (!usable.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  }, [flush]);
  // The day can change while the app is in the background; redraw on return so "today" is right.
  const [, tick] = useState(0);
  useEffect(() => {
    const s = AppState.addEventListener('change', a => { if (a === 'active') tick(x => x + 1); else flush(); });
    const t = setInterval(() => tick(x => x + 1), 60_000);
    return () => { s.remove(); clearInterval(t); };
  }, [flush]);

  const who = useRef(meId); useEffect(() => { who.current = meId; }, [meId]);
  const act = useCallback(<T,>(fn: (d: DB) => Out<T>, quiet = false): Out<T> => {
    const before = cur.current.notices[0]?.id;
    const out = fn(cur.current);
    if (out.error) { if (!quiet) toast(out.error, true); return out; }
    cur.current = out.db; setDb(out.db); save();
    const n = out.db.notices[0];
    if (n && n.id !== before && allowed(out.db, byId(out.db.staff, who.current), n.kind === 'payment' ? 'pay.view' : 'queue.view')) announce(out.db.settings.alerts, n.title, n.body);
    return out;
  }, [save]);

  const me = byId(db.staff, meId);
  const value = useMemo<Store>(() => ({
    db, me: me?.active ? me : undefined, loading, loadError, saveError, reload, act,
    can: p => allowed(db, me, p),
    signIn: async (id, pin) => {
      const s = byId(cur.current.staff, id);
      const ok = !!s?.active && (await hashPin(pin, s.salt)) === s.pinHash;
      if (ok) setMeId(id);
      return ok;
    },
    enter: setMeId, signOut: () => setMeId(undefined),
    erase: async () => { flush(); await queue.current; await eraseData(); erasePhotos(); cur.current = emptyDB(); usable.current = true; setMeId(undefined); setLoadError(false); setDb(cur.current); },
  }), [db, me, loading, loadError, saveError, reload, act, flush]);
  // tick is read by context consumers through a fresh object once a minute
  return <Ctx.Provider value={{ ...value }}>{children}</Ctx.Provider>;
}
