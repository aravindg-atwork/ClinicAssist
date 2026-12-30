import type { useRouter } from 'expo-router';
import { setStatus, type Out } from './logic';
import type { DB } from './types';
type Act = <T>(fn: (db: DB) => Out<T>, quiet?: boolean) => Out<T>;
/** Calls a patient in, then opens the consultation for people who write one. */
export const startVisit = (act: Act, r: ReturnType<typeof useRouter>, id: string, write: boolean) => { const o = act(db => setStatus(db, id, 'consult')); if (!o.error && write) r.push(`/consult/${id}`); };
