import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api, ok, Problem } from '../api';
import { useMe, useSession } from '../session';
import { Form, Btn, Field, Loaded, Pick, Tick, Trouble, useForm, useTitle } from '../ui';
import { Slip } from './Door';

export const clinicTypes = [
  'Naturopathy',
  'General practice',
  'Ayurveda',
  'Homeopathy',
  'Physiotherapy',
  'Dental',
  'Skin',
  'Children',
  'Eye',
  'Other',
];

/** Goes straight in when there's only one clinic. */
export function Clinics() {
  useTitle('Your clinics');
  const { end } = useSession();
  const clinics = useMe().data!.clinics;
  if (!clinics.length) return <Navigate to="/new-clinic" replace />;
  if (clinics.length === 1) return <Navigate to={`/c/${clinics[0]!.id}`} replace />;
  return (
    <Slip num={String(clinics.length)} stub="Your clinics">
      <h1>Where are you today?</h1>
      <div className="tight">
        {clinics.map((c) => (
          <Link key={c.id} className="btn line" style={{ justifyContent: 'flex-start' }} to={`/c/${c.id}`}>
            {c.name}
          </Link>
        ))}
      </div>
      <div className="row between">
        <Link to="/new-clinic">Add another clinic</Link>
        <button type="button" className="link" onClick={() => void end()}>
          Sign out
        </button>
      </div>
    </Slip>
  );
}

export function NewClinic() {
  useTitle('Your clinic');
  const { end } = useSession();
  const me = useMe().data!;
  const go = useNavigate();
  const cache = useQueryClient();
  const f = useForm(
    { name: '', clinicType: 'Naturopathy', branchName: '', phone: '', iAmADoctor: false },
    async (v) => {
      const c = await ok(api.POST('/api/clinics', { body: v }));
      await cache.invalidateQueries({ queryKey: ['me'] });
      void go(`/c/${c.id}`, { replace: true });
    },
  );
  const first = !me.clinics.length;
  return (
    <Slip num={first ? '3' : undefined} stub="Your clinic">
      <div className="tight">
        <h1>{first ? 'Set up your clinic' : 'Add another clinic'}</h1>
        <p className="sub">
          {first ? `Welcome, ${me.name}. ` : ''}Free to try for 30 days. Joining a clinic that already uses
          ClinicAssist? Open the link in their email instead.
        </p>
      </div>
      <Form f={f}>
        <Field label="Clinic name" autoFocus {...f.text('name')} />
        <Pick
          label="Kind of clinic"
          value={f.v.clinicType}
          options={clinicTypes.map((t) => ({ v: t, label: t }))}
          onChange={(t) => f.set('clinicType', t)}
          wrong={f.wrong.clinicType}
        />
        <div className="grid2">
          <Field label="First branch" hint="Usually the area, like Anna Nagar." {...f.text('branchName')} />
          <Field label="Clinic phone" type="tel" {...f.text('phone')} />
        </div>
        <Tick
          label="I also see patients as a doctor"
          checked={f.v.iAmADoctor}
          onChange={(x) => f.set('iAmADoctor', x)}
        />
        <div className="row between">
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Setting up…' : 'Open my clinic'}
          </Btn>
          {first ? (
            <button type="button" className="link" onClick={() => void end()}>
              Sign out
            </button>
          ) : (
            <Link to="/">Cancel</Link>
          )}
        </div>
      </Form>
    </Slip>
  );
}

export function Join() {
  useTitle('Join a clinic');
  const at = useLocation();
  const token = at.hash.slice(1);
  const { state, end } = useSession();
  const me = useMe();
  const go = useNavigate();
  const cache = useQueryClient();
  const invite = useQuery({
    queryKey: ['invite', token],
    queryFn: () => ok(api.POST('/api/invites/look', { body: { token } })),
    retry: false,
    staleTime: Infinity,
  });
  const accept = useMutation({
    mutationFn: () => ok(api.POST('/api/invites/accept', { body: { token } })),
    onSuccess: async (c) => {
      await cache.invalidateQueries({ queryKey: ['me'] });
      void go(`/c/${c.id}`, { replace: true });
    },
  });
  const over = invite.error instanceof Problem && invite.error.code === 'invite_over';
  return (
    <Slip stub="You’re invited">
      {over ? (
        <>
          <h1>This invite is over</h1>
          <p>{invite.error!.message}</p>
          <p>
            <Link to="/">Go to ClinicAssist</Link>
          </p>
        </>
      ) : (
        <Loaded q={invite}>
          {(i) => {
            const next = { next: `/join#${token}`, email: i.email, name: i.name };
            const mine = me.data?.email === i.email;
            return (
              <>
                <h1>Join {i.clinicName}</h1>
                <p>
                  They’ve added you as <strong>{i.name}</strong>, using {i.email}.
                </p>
                {accept.error instanceof Problem && <Trouble p={accept.error} />}
                {state === 'out' ? (
                  <div className="row">
                    <Link className="btn" to="/sign-up" state={next}>
                      Create an account
                    </Link>
                    <Link className="btn line" to="/sign-in" state={next}>
                      I have an account
                    </Link>
                  </div>
                ) : !me.data ? null : mine ? (
                  <div>
                    <Btn busy={accept.isPending} onClick={() => accept.mutate()}>
                      {accept.isPending ? 'Joining…' : `Join ${i.clinicName}`}
                    </Btn>
                  </div>
                ) : (
                  <>
                    <p className="note gold">
                      You’re signed in as {me.data.email}. Sign out, then use {i.email} to join.
                    </p>
                    <div>
                      <Btn onClick={() => void end()}>Sign out</Btn>
                    </div>
                  </>
                )}
              </>
            );
          }}
        </Loaded>
      )}
    </Slip>
  );
}
