import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, ok, Problem } from '../api';
import { useMe, useSession } from '../session';
import { Form, Btn, Loaded, Password, Pick, Trouble, useForm, useTitle, useToast } from '../ui';

export function Account() {
  useTitle('My account');
  const me = useMe().data!;
  const { end } = useSession();
  const toast = useToast();
  const cache = useQueryClient();
  const devices = useQuery({ queryKey: ['devices'], queryFn: () => ok(api.GET('/api/me/devices')) });
  const out = useMutation({
    mutationFn: (id: string) => ok(api.DELETE('/api/me/devices/{id}', { params: { path: { id } } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['devices'] }),
  });
  const f = useForm({ current: '', next: '' }, async (body, reset) => {
    await ok(api.POST('/api/me/password', { body }));
    void cache.invalidateQueries({ queryKey: ['devices'] });
    reset();
    toast('Password changed. Your other devices are signed out.');
  });
  const [look, setLook] = useState(document.documentElement.dataset.look ?? 'device');
  const changeLook = (v: string) => {
    setLook(v);
    if (v === 'device') delete document.documentElement.dataset.look;
    else document.documentElement.dataset.look = v;
    try {
      if (v === 'device') localStorage.removeItem('look');
      else localStorage.setItem('look', v);
    } catch {
      // Storage is blocked: the choice lasts until the page is closed.
    }
  };
  return (
    <main className="page">
      <div className="tight">
        <Link to="/">← Back to my clinic</Link>
        <div className="row between">
          <h1>{me.name}</h1>
          <Btn kind="line" onClick={() => void end()}>
            Sign out
          </Btn>
        </div>
        <p className="sub">{me.email}</p>
      </div>
      <div className="cols">
        <section className="stack">
          <h2>Where you’re signed in</h2>
          {out.error instanceof Problem && <Trouble p={out.error} />}
          <Loaded q={devices}>
            {(all) => (
              <ul className="list">
                {all.map((d) => (
                  <li key={d.id} className="row between" style={{ padding: '14px 20px' }}>
                    <span>
                      <strong>{d.name}</strong>
                      <span className="sub small" style={{ display: 'block' }}>
                        Last used{' '}
                        {new Date(d.lastUsedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    </span>
                    {d.thisOne ? (
                      <span className="tag good">This one</span>
                    ) : (
                      <Btn
                        kind="line"
                        busy={out.isPending}
                        aria-label={`Sign out ${d.name}`}
                        onClick={() => out.mutate(d.id)}
                      >
                        Sign out
                      </Btn>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </section>
        <div className="stack">
          <Form f={f} className="panel stack">
            <h2>Change password</h2>
            <input type="email" autoComplete="username" value={me.email} readOnly hidden />
            <Password label="Current password" autoComplete="current-password" {...f.text('current')} />
            <Password
              label="New password"
              autoComplete="new-password"
              hint="At least 10 letters or numbers."
              {...f.text('next')}
            />
            <div>
              <Btn type="submit" busy={f.busy}>
                {f.busy ? 'Saving…' : 'Change password'}
              </Btn>
            </div>
          </Form>
          <section className="panel">
            <Pick
              label="Colours"
              value={look}
              options={[
                { v: 'device', label: 'Same as this device' },
                { v: 'light', label: 'Light' },
                { v: 'dark', label: 'Dark' },
              ]}
              onChange={changeLook}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
