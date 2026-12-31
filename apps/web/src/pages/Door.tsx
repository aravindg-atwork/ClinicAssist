import { useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api, ok, Problem, type Schema } from '../api';
import { thisDevice, useSession } from '../session';
import { Form, Btn, Field, Password, useForm, useTitle, useToast } from '../ui';

/** A token slip: the stub says where you are, the body holds the form. */
export function Slip({ num, stub, children }: { num?: string; stub: string; children: ReactNode }) {
  return (
    <main className="door">
      <div className="slip">
        <div className="stub">
          <strong style={{ font: '700 21px/1 var(--head)' }}>ClinicAssist</strong>
          <div className="tight">
            {num && (
              <span className="num" aria-hidden>
                {num}
              </span>
            )}
            <span className="sub">{stub}</span>
          </div>
        </div>
        <div className="slip-body stack">{children}</div>
      </div>
    </main>
  );
}

type From = { next?: string; email?: string; name?: string } | null;
type Mode = 'in' | 'up' | 'forgot';

export function Door({ mode }: { mode: Mode }) {
  const from = useLocation().state as From;
  const { state, begin } = useSession();
  const go = useNavigate();
  const [sent, setSent] = useState<{ email: string; password: string } | null>(null);
  const next = from?.next ?? '/';
  if (state === 'in') return <Navigate to={next} replace />;
  const enter = (r: Schema['SignedInResult']) => {
    begin(r);
    void go(next, { replace: true });
  };
  if (sent)
    return mode === 'forgot' ? (
      <NewPassword email={sent.email} enter={enter} />
    ) : (
      <Code {...sent} enter={enter} back={() => setSent(null)} />
    );
  if (mode === 'up') return <SignUp from={from} done={setSent} />;
  if (mode === 'forgot') return <Forgot from={from} done={(email) => setSent({ email, password: '' })} />;
  return <SignIn from={from} enter={enter} unproven={setSent} />;
}

function SignIn({
  from,
  enter,
  unproven,
}: {
  from: From;
  enter: (r: Schema['SignedInResult']) => void;
  unproven: (s: { email: string; password: string }) => void;
}) {
  useTitle('Sign in');
  const f = useForm({ email: from?.email ?? '', password: '' }, async (v) => {
    try {
      enter(await ok(api.POST('/api/auth/sign-in', { body: { ...v, device: thisDevice() } })));
    } catch (e) {
      if (e instanceof Problem && e.code === 'verify_email') return unproven(v);
      throw e;
    }
  });
  return (
    <Slip stub="For clinic staff and owners">
      <h1>Sign in</h1>
      <Form f={f}>
        <Field label="Email" type="email" autoComplete="username" autoFocus={!from?.email} {...f.text('email')} />
        <Password label="Password" autoComplete="current-password" {...f.text('password')} />
        <div className="row between">
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Signing in…' : 'Sign in'}
          </Btn>
          <Link to="/forgot" state={{ ...from, email: f.v.email }}>
            Forgot password?
          </Link>
        </div>
      </Form>
      <p className="sub">
        New here?{' '}
        <Link to="/sign-up" state={from}>
          Create an account
        </Link>
      </p>
    </Slip>
  );
}

function SignUp({ from, done }: { from: From; done: (s: { email: string; password: string }) => void }) {
  useTitle('Create an account');
  const f = useForm({ name: from?.name ?? '', email: from?.email ?? '', password: '' }, async (v) => {
    await ok(api.POST('/api/auth/sign-up', { body: v }));
    done(v);
  });
  return (
    <Slip num="1" stub="About you">
      <h1>Create an account</h1>
      <Form f={f}>
        <Field label="Your name" autoComplete="name" autoFocus {...f.text('name')} />
        <Field
          label="Email"
          type="email"
          autoComplete="username"
          readOnly={!!from?.email && !!from.next?.startsWith('/join')}
          hint="We’ll send a code here to check it’s yours."
          {...f.text('email')}
        />
        <Password
          label="Password"
          autoComplete="new-password"
          hint="At least 10 letters or numbers. A few words together work well."
          {...f.text('password')}
        />
        <div>
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Sending the code…' : 'Send me a code'}
          </Btn>
        </div>
      </Form>
      <p className="sub">
        Already have an account?{' '}
        <Link to="/sign-in" state={from}>
          Sign in
        </Link>
      </p>
    </Slip>
  );
}

const digits = (s: string) => s.replace(/\D/g, '').slice(0, 6);

function Code({
  email,
  password,
  enter,
  back,
}: {
  email: string;
  password: string;
  enter: (r: Schema['SignedInResult']) => void;
  back: () => void;
}) {
  useTitle('Enter the code');
  const toast = useToast();
  const f = useForm({ code: '' }, async (v) =>
    enter(await ok(api.POST('/api/auth/verify', { body: { email, password, code: v.code, device: thisDevice() } }))),
  );
  const again = useForm({}, async () => {
    try {
      await ok(api.POST('/api/auth/sign-in', { body: { email, password, device: thisDevice() } }));
    } catch (e) {
      if (!(e instanceof Problem && e.code === 'verify_email')) throw e;
    }
    toast('If the last code is more than a minute old, a new one is on its way.');
  });
  return (
    <Slip num="2" stub="Check your email">
      <h1>Enter the code</h1>
      <p>
        If <strong>{email}</strong> is new to ClinicAssist, a 6-digit code is on its way there. It works for 15 minutes.
        If you already have an account, the email says so.
      </p>
      <Form f={f} also={again.problem}>
        <Field
          label="Code"
          className="box code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          {...f.text('code')}
          onText={(s) => f.set('code', digits(s))}
        />
        <div className="row">
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Checking…' : 'Continue'}
          </Btn>
          <Btn kind="line" busy={again.busy} onClick={() => void again.submit()}>
            Send a new code
          </Btn>
        </div>
      </Form>
      <button type="button" className="link" onClick={back}>
        Use a different email
      </button>
    </Slip>
  );
}

function Forgot({ from, done }: { from: From; done: (email: string) => void }) {
  useTitle('Forgot password');
  const f = useForm({ email: from?.email ?? '' }, async (v) => {
    await ok(api.POST('/api/auth/forgot', { body: v }));
    done(v.email);
  });
  return (
    <Slip stub="Choose a new password">
      <h1>Forgot your password?</h1>
      <Form f={f}>
        <Field
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          hint="We’ll send a code to this address."
          {...f.text('email')}
        />
        <div>
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Sending…' : 'Send me a code'}
          </Btn>
        </div>
      </Form>
      <p>
        <Link to="/sign-in" state={from}>
          Back to sign in
        </Link>
      </p>
    </Slip>
  );
}

function NewPassword({ email, enter }: { email: string; enter: (r: Schema['SignedInResult']) => void }) {
  useTitle('Choose a new password');
  const f = useForm({ code: '', password: '' }, async (v) =>
    enter(await ok(api.POST('/api/auth/reset', { body: { ...v, email, device: thisDevice() } }))),
  );
  return (
    <Slip stub="Choose a new password">
      <h1>Choose a new password</h1>
      <p>
        If <strong>{email}</strong> has an account, a 6-digit code is on its way there. Saving signs you out on every
        other device.
      </p>
      <Form f={f}>
        <Field
          label="Code"
          className="box code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          {...f.text('code')}
          onText={(s) => f.set('code', digits(s))}
        />
        <Password
          label="New password"
          autoComplete="new-password"
          hint="At least 10 letters or numbers."
          {...f.text('password')}
        />
        <div>
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Saving…' : 'Save and sign in'}
          </Btn>
        </div>
      </Form>
    </Slip>
  );
}
