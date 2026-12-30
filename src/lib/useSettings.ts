import { useStore } from './store';
import type { Settings } from './types';
/** Settings that apply as soon as they are changed. */
export const useSettings = () => { const { db, can, act } = useStore(); return { s: db.settings, can, set: (x: Partial<Settings>) => { act(d => ({ db: { ...d, settings: { ...d.settings, ...x } } })); } }; };
