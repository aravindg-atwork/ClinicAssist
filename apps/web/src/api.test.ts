import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
let calls: { path: string; auth: string | null }[] = [];
let answers: (() => Response)[] = [];
let mod: typeof import('./api');

beforeEach(async () => {
  calls = [];
  answers = [];
  vi.resetModules();
  vi.stubGlobal('location', { origin: 'http://web.test' });
  vi.stubGlobal('fetch', async (input: Request | string) => {
    calls.push(
      typeof input === 'string'
        ? { path: input, auth: null }
        : { path: new URL(input.url).pathname, auth: input.headers.get('authorization') },
    );
    const next = answers.shift();
    if (!next) throw new TypeError('no network');
    return next();
  });
  mod = await import('./api');
});
afterEach(() => vi.unstubAllGlobals());

test('an old access token is swapped once and the request sent again', async () => {
  mod.setToken('old');
  answers = [() => reply(401, {}), () => reply(200, { accessToken: 'new' }), () => reply(200, { name: 'Meena' })];
  expect(await mod.ok(mod.api.GET('/api/me'))).toMatchObject({ name: 'Meena' });
  expect(calls).toEqual([
    { path: '/api/me', auth: 'Bearer old' },
    { path: '/api/auth/renew', auth: null },
    { path: '/api/me', auth: 'Bearer new' },
  ]);
});

test('a session that is really over signs out', async () => {
  const out = vi.fn();
  mod.whenSignedOut(out);
  mod.setToken('old');
  answers = [() => reply(401, {}), () => reply(401, { code: 'signed_out' })];
  await expect(mod.ok(mod.api.GET('/api/me'))).rejects.toMatchObject({ status: 401 });
  expect(out).toHaveBeenCalledOnce();
});

test('losing the internet never looks like being signed out', async () => {
  const out = vi.fn();
  mod.whenSignedOut(out);
  mod.setToken('old');
  answers = [() => reply(401, {})];
  await expect(mod.ok(mod.api.GET('/api/me'))).rejects.toMatchObject({ code: 'offline' });
  expect(out).not.toHaveBeenCalled();
});

test('messages go beside the right boxes, and server faults stay plain', async () => {
  answers = [
    () => reply(400, { title: 'Please check', code: 'check_fields', errors: { name: ['Enter your name.'] } }),
    () => reply(500, { title: 'NullReferenceException' }),
  ];
  await expect(mod.ok(mod.api.GET('/api/me'))).rejects.toMatchObject({ fields: { name: 'Enter your name.' } });
  await expect(mod.ok(mod.api.GET('/api/me'))).rejects.toThrow('Something went wrong on our side');
});
