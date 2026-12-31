import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { api, ok, Problem, type Schema } from '../api';
import { useMe, useSession } from '../session';
import { Form, Area, Btn, Field, Loaded, Pick, Tick, Unsaved, useClose, useForm, useTitle, useToast } from '../ui';
import { clinicTypes } from './Start';

export type Place = { clinic: Schema['ClinicView']; can: (perm: string) => boolean; path: { clinicId: string } };
export const usePlace = () => useOutletContext<Place>();
export const useBranches = () => {
  const { path } = usePlace();
  return useQuery({
    queryKey: [path.clinicId, 'branches'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}/branches', { params: { path } })),
  });
};

export function Inside() {
  const clinicId = useParams().clinicId!;
  const path = { clinicId };
  const q = useQuery({
    queryKey: [clinicId, 'clinic'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}', { params: { path } })),
  });
  if (q.error instanceof Problem && q.error.status === 404 && !q.data)
    return (
      <main className="page">
        <h1>You can’t open this clinic</h1>
        <p>Your access may have been turned off, or the link is wrong. Ask the clinic’s admin.</p>
        <div>
          <Link className="btn" to="/">
            Go to my clinics
          </Link>
        </div>
      </main>
    );
  return (
    <Loaded q={q}>
      {(clinic) => {
        const can = (p: string) => clinic.me.perms.includes(p);
        const tabs = [
          ['', 'Overview', true],
          ['staff', 'Staff', can('staff.view')],
          ['roles', 'Roles', can('staff.view')],
          ['branches', 'Branches', true],
          ['history', 'History', can('clinic.edit')],
        ] as const;
        return (
          <>
            <header className="top">
              <div className="top-in">
                <Switcher clinic={clinic} />
                <nav className="tabs" aria-label="Clinic">
                  {tabs
                    .filter((t) => t[2])
                    .map(([to, label]) => (
                      <NavLink key={to} to={to} end={!to}>
                        {label}
                      </NavLink>
                    ))}
                </nav>
                <Link to="/account" className="small">
                  My account
                </Link>
              </div>
            </header>
            <main className="page">
              <Outlet key={clinicId} context={{ clinic, can, path } satisfies Place} />
            </main>
          </>
        );
      }}
    </Loaded>
  );
}

function Switcher({ clinic }: { clinic: Schema['ClinicView'] }) {
  const [open, setOpen] = useState(false);
  const ref = useClose(open, () => setOpen(false));
  const { end } = useSession();
  const others = useMe().data!.clinics.filter((c) => c.id !== clinic.id);
  return (
    <div className="pick" ref={ref}>
      <button type="button" className="who" aria-expanded={open} onClick={() => setOpen(!open)}>
        {clinic.name}
      </button>
      {open && (
        <div className="menu">
          {others.map((c) => (
            <Link key={c.id} className="item" to={`/c/${c.id}`} onClick={() => setOpen(false)}>
              {c.name}
            </Link>
          ))}
          <Link className="item" to="/new-clinic">
            Add another clinic
          </Link>
          <button type="button" className="item" onClick={() => void end()}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export const day = (s: string, tz?: string) =>
  new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });

export function Overview() {
  const { clinic, can, path } = usePlace();
  useTitle(clinic.name);
  const branches = useBranches();
  const staff = useQuery({
    queryKey: [path.clinicId, 'staff'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}/staff', { params: { path } })),
    enabled: can('staff.view'),
  });
  const [editing, setEditing] = useState(false);
  const cache = useQueryClient();
  const toast = useToast();
  const f = useForm({ name: clinic.name, clinicType: clinic.clinicType, timezone: clinic.timezone }, async (body) => {
    const c = await ok(api.PUT('/api/clinics/{clinicId}', { params: { path }, body }));
    cache.setQueryData([path.clinicId, 'clinic'], c);
    void cache.invalidateQueries({ queryKey: ['me'] });
    setEditing(false);
    toast('Clinic details saved');
  });
  const alone = staff.data?.filter((s) => s.active).length === 1;
  const types = clinicTypes.includes(clinic.clinicType) ? clinicTypes : [clinic.clinicType, ...clinicTypes];
  return (
    <>
      <Unsaved dirty={f.dirty} />
      <div className="tight">
        <h1>{clinic.name}</h1>
        <p className="sub">
          You’re here as {clinic.me.name}, {clinic.me.roleName}.
        </p>
      </div>
      <div className="cols">
        <section className="panel stack" aria-label="Clinic details">
          {editing ? (
            <Form f={f}>
              <h2>Clinic details</h2>
              <Field label="Clinic name" autoFocus {...f.text('name')} />
              <Pick
                label="Kind of clinic"
                value={f.v.clinicType}
                options={types.map((t) => ({ v: t, label: t }))}
                onChange={(t) => f.set('clinicType', t)}
                wrong={f.wrong.clinicType}
              />
              <Pick
                label="Time zone"
                hint="Decides when a new day of tokens begins."
                value={f.v.timezone}
                options={zones(clinic.timezone)}
                onChange={(t) => f.set('timezone', t)}
                wrong={f.wrong.timezone}
              />
              <div className="row">
                <Btn type="submit" busy={f.busy}>
                  {f.busy ? 'Saving…' : 'Save'}
                </Btn>
                <Btn
                  kind="line"
                  onClick={() => {
                    f.reset();
                    setEditing(false);
                  }}
                >
                  Cancel
                </Btn>
              </div>
            </Form>
          ) : (
            <>
              <div className="row between">
                <h2>Clinic details</h2>
                {can('clinic.edit') && (
                  <Btn kind="line" onClick={() => setEditing(true)}>
                    Change details
                  </Btn>
                )}
              </div>
              <Facts
                rows={[
                  ['Kind of clinic', clinic.clinicType],
                  ['Time zone', clinic.timezone.replace('_', ' ')],
                  [
                    'Branches',
                    branches.data
                      ?.filter((b) => b.active)
                      .map((b) => b.name)
                      .join(', ') ?? '…',
                  ],
                ]}
              />
              {clinic.plan?.status === 'trial' && (
                <p className="note gold">Your free trial runs until {day(clinic.plan.endsAt, clinic.timezone)}.</p>
              )}
            </>
          )}
        </section>
        <div className="stack">
          {alone && can('staff.edit') && (
            <section className="panel stack">
              <h2>Add your team</h2>
              <p>Add your doctors and front desk staff, choose what each may do, and send them an invite by email.</p>
              <div>
                <Link className="btn" to="staff/new">
                  Add someone
                </Link>
              </div>
            </section>
          )}
          <section className="panel stack">
            <h2>Patients and the queue</h2>
            <p>
              These are still in the phone app, saved on that phone. They move here next, so every device shows the same
              queue.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

const zones = (now: string) =>
  [...new Set(['Asia/Kolkata', now, ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'Asia/Calcutta')])].map(
    (v) => ({ v, label: v.replaceAll('_', ' ') }),
  );

export const Facts = ({ rows }: { rows: [string, string][] }) => (
  <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, auto) 1fr', gap: '10px 24px', margin: 0 }}>
    {rows.map(([k, v]) => (
      <div key={k} style={{ display: 'contents' }}>
        <dt className="sub">{k}</dt>
        <dd style={{ margin: 0, fontWeight: 550 }}>{v || 'Not added'}</dd>
      </div>
    ))}
  </dl>
);

export function Branches() {
  useTitle('Branches');
  const { can } = usePlace();
  return (
    <>
      <div className="row between">
        <h1>Branches</h1>
        {can('clinic.edit') && (
          <Link className="btn" to="new">
            Add a branch
          </Link>
        )}
      </div>
      <Loaded q={useBranches()}>
        {(all) => (
          <ul className="list">
            {all.map((b) => {
              const inside = (
                <>
                  <strong>{b.name}</strong>
                  <span className="sub">{b.phone || 'No phone added'}</span>
                  <span className="sub">Receipts start with {b.receiptPrefix}</span>
                  <span className={`tag ${b.active ? 'good' : ''}`}>{b.active ? 'Open' : 'Closed'}</span>
                </>
              );
              return (
                <li key={b.id}>
                  {can('clinic.edit') ? (
                    <Link className="line-row" to={b.id}>
                      {inside}
                    </Link>
                  ) : (
                    <div className="line-row">{inside}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Loaded>
    </>
  );
}

export function BranchPage() {
  const { can } = usePlace();
  const id = useParams().id;
  const q = useBranches();
  if (!can('clinic.edit')) return <NotForYou />;
  if (!id) return <BranchForm />;
  return (
    <Loaded q={q}>
      {(all) => {
        const b = all.find((x) => x.id === id);
        return b ? <BranchForm key={id} b={b} /> : <Gone what="branch" back="../branches" />;
      }}
    </Loaded>
  );
}

function BranchForm({ b }: { b?: Schema['BranchView'] }) {
  useTitle(b?.name ?? 'Add a branch');
  const { path } = usePlace();
  const go = useNavigate();
  const cache = useQueryClient();
  const toast = useToast();
  const f = useForm(
    {
      name: b?.name ?? '',
      address: b?.address ?? '',
      phone: b?.phone ?? '',
      receiptPrefix: b?.receiptPrefix ?? '',
      active: b?.active ?? true,
    },
    async (body) => {
      await ok(
        b
          ? api.PUT('/api/clinics/{clinicId}/branches/{id}', { params: { path: { ...path, id: b.id } }, body })
          : api.POST('/api/clinics/{clinicId}/branches', { params: { path }, body }),
      );
      await cache.invalidateQueries({ queryKey: [path.clinicId, 'branches'] });
      toast(b ? 'Branch saved' : 'Branch added');
      return () => go('../branches', { relative: 'path' });
    },
  );
  return (
    <>
      <Unsaved dirty={f.dirty} />
      <Head title={b ? b.name : 'Add a branch'} back="branches" word="Branches" />
      <Form f={f} className="panel stack narrow">
        <div className="grid2">
          <Field label="Name or area" autoFocus={!b} {...f.text('name')} />
          <Field label="Phone" type="tel" {...f.text('phone')} />
        </div>
        <Area label="Address" hint="Printed on receipts and prescriptions." {...f.text('address')} />
        <Field
          label="Receipt letters"
          hint="Receipt numbers from this branch start with these, like AN-104. Each branch needs its own."
          maxLength={4}
          style={{ maxWidth: 140 }}
          {...f.text('receiptPrefix')}
        />
        {b && (
          <div>
            <Tick label="This branch is open" checked={f.v.active} onChange={(x) => f.set('active', x)} />
            {f.wrong.active && <p className="wrong">{f.wrong.active}</p>}
          </div>
        )}
        <div className="row">
          <Btn type="submit" busy={f.busy}>
            {f.busy ? 'Saving…' : b ? 'Save' : 'Add branch'}
          </Btn>
          <Link className="btn line" to="../branches" relative="path">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}

export const Head = ({
  title,
  back,
  word,
  children,
}: {
  title: string;
  back: string;
  word: string;
  children?: React.ReactNode;
}) => {
  const { path } = usePlace();
  return (
    <div className="tight">
      <Link to={`/c/${path.clinicId}/${back}`}>← {word}</Link>
      <div className="row">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
};
export const NotForYou = () => (
  <div className="tight">
    <h1>Your role can’t open this</h1>
    <p>Ask your clinic’s admin if you need it.</p>
  </div>
);
export const Gone = ({ what, back }: { what: string; back: string }) => (
  <div className="tight">
    <h1>We couldn’t find that {what}</h1>
    <p>
      <Link to={back} relative="path">
        See all
      </Link>
    </p>
  </div>
);

export function History() {
  useTitle('History');
  const { can, path, clinic } = usePlace();
  const q = useQuery({
    queryKey: [path.clinicId, 'history'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}/history', { params: { path } })),
    enabled: can('clinic.edit'),
  });
  if (!can('clinic.edit')) return <NotForYou />;
  const things: Record<string, string> = { clinic: 'the clinic', branch: 'branch', role: 'role', staff: '' };
  const parts: Record<string, string> = {
    Name: 'name',
    ClinicType: 'kind of clinic',
    Timezone: 'time zone',
    Address: 'address',
    Phone: 'phone',
    ReceiptPrefix: 'receipt letters',
    Active: 'on or off',
    Note: 'note',
    Perms: 'permissions',
    RoleId: 'role',
    JobTitle: 'job title',
    IsDoctor: 'doctor or not',
    Fee: 'fee',
    DiscountLimit: 'discount limit',
  };
  return (
    <>
      <div className="tight">
        <h1>History</h1>
        <p className="sub">The last 100 changes to the clinic, its staff and roles.</p>
      </div>
      <Loaded q={q}>
        {(rows) => (
          <ul className="list">
            {rows.map((r) => {
              const d = JSON.parse(r.detail) as { Name?: string; changed?: string[] };
              return (
                <li key={r.id} style={{ padding: '12px 20px' }} className="row between">
                  <span>
                    <strong>{r.who || 'Someone'}</strong> {r.action} {things[r.entity] ?? r.entity}{' '}
                    {r.action === 'joined' ? 'the clinic' : d.Name}
                    {d.changed && <span className="sub"> ({d.changed.map((c) => parts[c] ?? c).join(', ')})</span>}
                  </span>
                  <time className="sub small" dateTime={r.at}>
                    {new Date(r.at).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: clinic.timezone,
                    })}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </Loaded>
    </>
  );
}
