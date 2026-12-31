import createClient from 'openapi-fetch';
import type { components, paths } from '../../../packages/client/api';

export type Schema = components['schemas'];

/** What the server said no to, in words we can show. `fields` go beside the matching boxes. */
export class Problem extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
const offline = () => new Problem('Couldn’t reach ClinicAssist. Check your internet, then try again.', 'offline', 0);

let token: string | null = null;
let onSignedOut = () => {};
export const setToken = (t: string | null) => void (token = t);
export const whenSignedOut = (f: () => void) => void (onSignedOut = f);

async function reach(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw offline();
  }
}

/** Gets a fresh access token from the cookie. Tabs take turns, so two never swap the cookie at the same moment. */
let renewing: Promise<boolean> | null = null;
export function renew(): Promise<boolean> {
  const go = async () => {
    const r = await reach('/api/auth/renew', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"refreshToken":null}',
    });
    if (r.ok) {
      token = ((await r.json()) as Schema['SignedInResult']).accessToken;
      return true;
    }
    if (r.status === 401) {
      token = null;
      return false;
    }
    throw await toProblem(r);
  };
  renewing ??= (async () => (navigator.locks ? await navigator.locks.request('renew', go) : await go()))().finally(
    () => (renewing = null),
  );
  return renewing;
}

async function send(request: Request): Promise<Response> {
  const attempt = () => {
    const r = request.clone();
    if (token) r.headers.set('authorization', `Bearer ${token}`);
    return reach(r);
  };
  const first = await attempt();
  if (first.status !== 401 || !token) return first;
  if (await renew()) return attempt();
  onSignedOut();
  return first;
}

async function toProblem(r: Response, body?: unknown) {
  const p = (body ?? (await r.json().catch(() => ({})))) as {
    title?: string;
    code?: string;
    errors?: Record<string, string[]>;
  };
  const fields = Object.fromEntries(Object.entries(p.errors ?? {}).map(([k, v]) => [k, v[0] ?? '']));
  const text = p.code && p.title ? p.title : 'Something went wrong on our side. Try again in a minute.';
  return new Problem(text, p.code ?? 'unknown', r.status, fields);
}

export const api = createClient<paths>({ baseUrl: location.origin, fetch: send });

/** Turns a reply into its data, or throws a Problem. */
export async function ok<T>(reply: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await reply;
  if (!response.ok) throw await toProblem(response, error || {});
  return data as T;
}
