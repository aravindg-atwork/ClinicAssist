import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ok, Problem, type Schema } from '../api';
import { Form, Btn, Field, Loaded, Pick, Tick, Unsaved, useForm, useTitle, useToast } from '../ui';
import { Gone, Head, NotForYou, useBranches, usePlace } from './Clinic';

type Person = Schema['StaffView'];
type Role = Schema['RoleView'];
const useRoles = () => {
  const { path, can } = usePlace();
  return useQuery({
    queryKey: [path.clinicId, 'roles'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}/roles', { params: { path } })),
    enabled: can('staff.view'),
  });
};
const useStaff = () => {
  const { path, can } = usePlace();
  return useQuery({
    queryKey: [path.clinicId, 'staff'],
    queryFn: () => ok(api.GET('/api/clinics/{clinicId}/staff', { params: { path } })),
    enabled: can('staff.view'),
  });
};

const login = (p: Person): [string, string] =>
  !p.active
    ? ['Access off', '']
    : p.login === 'joined'
      ? ['Can sign in', 'good']
      : p.login === 'invited'
        ? ['Invited', 'gold']
        : p.login === 'expired'
          ? ['Invite ran out', 'gold']
          : ['Not invited', ''];

export function Staff() {
  useTitle('Staff');
  const { can } = usePlace();
  const q = useStaff();
  if (!can('staff.view')) return <NotForYou />;
  return (
    <>
      <div className="row between">
        <h1>Staff</h1>
        {can('staff.edit') && (
          <Link className="btn" to="new">
            Add someone
          </Link>
        )}
      </div>
      <Loaded q={q}>
        {(all) => (
          <ul className="list">
            {all.map((p) => {
              const [word, tone] = login(p);
              return (
                <li key={p.id}>
                  <Link className={`line-row ${p.active ? '' : 'off'}`} to={p.id}>
                    <strong>
                      {p.name}
                      {p.me && <span className="sub"> (you)</span>}
                    </strong>
                    <span className="sub">{[p.roleName, p.jobTitle].filter(Boolean).join(', ')}</span>
                    <span className="sub">{p.phone}</span>
                    <span className={`tag ${tone}`}>{word}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Loaded>
    </>
  );
}

export function StaffPage() {
  const { can } = usePlace();
  const id = useParams().id;
  const staff = useStaff();
  const roles = useRoles();
  const branches = useBranches();
  if (!can(id ? 'staff.view' : 'staff.edit')) return <NotForYou />;
  return (
    <Loaded q={staff}>
      {(all) => (
        <Loaded q={roles}>
          {(rs) => (
            <Loaded q={branches}>
              {(bs) => {
                const p = all.find((x) => x.id === id);
                return id && !p ? (
                  <Gone what="person" back="../staff" />
                ) : (
                  <PersonForm key={id} p={p} roles={rs} branches={bs} />
                );
              }}
            </Loaded>
          )}
        </Loaded>
      )}
    </Loaded>
  );
}

function PersonForm({ p, roles, branches }: { p?: Person; roles: Role[]; branches: Schema['BranchView'][] }) {
  useTitle(p?.name ?? 'Add someone');
  const { path, can } = usePlace();
  const go = useNavigate();
  const cache = useQueryClient();
  const toast = useToast();
  const give = roles.filter((r) => r.canGive);
  const reach = !p || !!roles.find((r) => r.id === p.roleId)?.canGive;
  const locked = !can('staff.edit') || !reach;
  const f = useForm(
    {
      name: p?.name ?? '',
      phone: p?.phone ?? '',
      jobTitle: p?.jobTitle ?? '',
      isDoctor: p?.isDoctor ?? false,
      fee: p?.fee?.toString() ?? '',
      discountLimit: String(p?.discountLimit ?? 0),
      roleId: p?.roleId ?? '',
      branchIds: p?.branchIds ?? (branches.length === 1 ? [branches[0]!.id] : []),
      active: p?.active ?? true,
    },
    async (v) => {
      const num = (s: string, field: string) => {
        if (s.trim() && !/^\d+(\.\d{1,2})?$/.test(s.trim()))
          throw new Problem('', 'check_fields', 400, { [field]: 'Enter an amount in numbers, like 300.' });
        return s.trim() ? Number(s) : null;
      };
      if (!v.roleId) throw new Problem('', 'check_fields', 400, { roleId: 'Choose a role.' });
      const body = { ...v, fee: num(v.fee, 'fee'), discountLimit: num(v.discountLimit, 'discountLimit') ?? 0 };
      const saved = await ok(
        p
          ? api.PUT('/api/clinics/{clinicId}/staff/{id}', { params: { path: { ...path, id: p.id } }, body })
          : api.POST('/api/clinics/{clinicId}/staff', { params: { path }, body }),
      );
      await Promise.all(
        ['staff', 'roles', 'clinic'].map((k) => cache.invalidateQueries({ queryKey: [path.clinicId, k] })),
      );
      toast(p ? `${saved.name} saved` : `${saved.name} added. You can invite them now.`);
      return () => go(p ? '../staff' : `../${saved.id}`, { relative: 'path' });
    },
  );
  if (locked && p)
    return (
      <>
        <Head title={p.name} back="staff" word="Staff" />
        <div className="panel tight">
          <p>
            {p.roleName}
            {p.jobTitle && `, ${p.jobTitle}`}
          </p>
          <p>{p.phone}</p>
          {can('staff.edit') && (
            <p className="sub">{p.name} can do more than you can, so only an admin can change this.</p>
          )}
        </div>
      </>
    );
  return (
    <>
      <Unsaved dirty={f.dirty} />
      <Head title={p?.name ?? 'Add someone'} back="staff" word="Staff">
        {p && <span className={`tag ${login(p)[1]}`}>{login(p)[0]}</span>}
      </Head>
      <div className={p ? 'cols' : ''}>
        <Form f={f} className="panel stack">
          <div className="grid2">
            <Field label="Name" autoFocus={!p} {...f.text('name')} />
            <Field label="Phone" type="tel" {...f.text('phone')} />
            <Pick
              label="Role"
              hint={roles.find((r) => r.id === f.v.roleId)?.note || 'Decides what they can see and do.'}
              value={f.v.roleId}
              options={give.map((r) => ({ v: r.id, label: r.name }))}
              onChange={(x) => f.set('roleId', x)}
              wrong={f.wrong.roleId}
            />
            <Field label="Job title (optional)" {...f.text('jobTitle')} />
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">Works at</legend>
            {branches
              .filter((b) => b.active || f.v.branchIds.includes(b.id))
              .map((b) => (
                <Tick
                  key={b.id}
                  label={b.name}
                  checked={f.v.branchIds.includes(b.id)}
                  onChange={(on) =>
                    f.set('branchIds', on ? [...f.v.branchIds, b.id] : f.v.branchIds.filter((x) => x !== b.id))
                  }
                />
              ))}
            {f.wrong.branchIds && <p className="wrong">{f.wrong.branchIds}</p>}
          </fieldset>
          <Tick label="Sees patients as a doctor" checked={f.v.isDoctor} onChange={(x) => f.set('isDoctor', x)} />
          <div className="grid2">
            {f.v.isDoctor && (
              <Field
                label="Consultation fee (₹)"
                inputMode="decimal"
                hint="Leave empty to use the clinic’s usual fee."
                {...f.text('fee')}
              />
            )}
            <Field label="Largest discount they can give (₹)" inputMode="decimal" {...f.text('discountLimit')} />
          </div>
          {p && !p.me && (
            <Tick
              label="Can use ClinicAssist here"
              note="Turn this off when someone leaves. It signs them out of this clinic at once, and their past work stays."
              checked={f.v.active}
              onChange={(x) => f.set('active', x)}
            />
          )}
          <div className="row">
            <Btn type="submit" busy={f.busy}>
              {f.busy ? 'Saving…' : p ? 'Save' : 'Add them'}
            </Btn>
            <Link className="btn line" to="../staff" relative="path">
              Cancel
            </Link>
          </div>
        </Form>
        {p && p.login !== 'joined' && p.active && <InviteBox key={p.invitedEmail} p={p} />}
      </div>
    </>
  );
}

function InviteBox({ p }: { p: Person }) {
  const { path } = usePlace();
  const cache = useQueryClient();
  const toast = useToast();
  const f = useForm({ email: p.invitedEmail ?? '' }, async (body) => {
    await ok(api.POST('/api/clinics/{clinicId}/staff/{id}/invite', { params: { path: { ...path, id: p.id } }, body }));
    await cache.invalidateQueries({ queryKey: [path.clinicId, 'staff'] });
    toast(`Invite sent to ${body.email}`);
  });
  return (
    <Form f={f} className="panel stack">
      <div className="tight">
        <h2>
          {p.login === 'none'
            ? 'Invite them to sign in'
            : p.login === 'invited'
              ? 'Waiting for them to join'
              : 'Their invite ran out'}
        </h2>
        <p className="sub">
          {p.login === 'none'
            ? 'We’ll email a link that works for 7 days.'
            : 'Sending again makes a new link and stops the old one.'}
        </p>
      </div>
      <Field label="Their email" type="email" {...f.text('email')} />
      <div>
        <Btn type="submit" busy={f.busy}>
          {f.busy ? 'Sending…' : p.login === 'none' ? 'Send invite' : 'Send again'}
        </Btn>
      </div>
    </Form>
  );
}

export function Roles() {
  useTitle('Roles');
  const { can } = usePlace();
  const q = useRoles();
  if (!can('staff.view')) return <NotForYou />;
  return (
    <>
      <div className="row between">
        <h1>Roles</h1>
        {can('roles.edit') && (
          <Link className="btn" to="new">
            Add a role
          </Link>
        )}
      </div>
      <Loaded q={q}>
        {(all) => (
          <ul className="list">
            {all.map((r) => (
              <li key={r.id}>
                <Link className="line-row" to={r.id}>
                  <strong>{r.name}</strong>
                  <span className="sub">{r.note}</span>
                  <span className="sub">
                    {r.locked ? 'Every permission' : `${r.perms.length} permission${r.perms.length === 1 ? '' : 's'}`}
                  </span>
                  <span className="tag">{r.people === 1 ? '1 person' : `${r.people} people`}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </>
  );
}

export function RolePage() {
  const { can } = usePlace();
  const id = useParams().id;
  const roles = useRoles();
  const groups = useQuery({
    queryKey: ['permissions'],
    queryFn: () => ok(api.GET('/api/permissions')),
    staleTime: Infinity,
  });
  if (!can(id ? 'staff.view' : 'roles.edit')) return <NotForYou />;
  return (
    <Loaded q={roles}>
      {(all) => (
        <Loaded q={groups}>
          {(gs) => {
            const r = all.find((x) => x.id === id);
            return id && !r ? <Gone what="role" back="../roles" /> : <RoleForm key={id} r={r} groups={gs} />;
          }}
        </Loaded>
      )}
    </Loaded>
  );
}

function RoleForm({ r, groups }: { r?: Role; groups: Schema['PermissionGroup'][] }) {
  useTitle(r?.name ?? 'Add a role');
  const { path, can, clinic } = usePlace();
  const go = useNavigate();
  const cache = useQueryClient();
  const toast = useToast();
  const [asked, setAsked] = useState(false);
  const mine = clinic.me.roleName === r?.name;
  const why = r?.locked
    ? 'Admin always has every permission, so nobody gets locked out of the clinic.'
    : r && can('roles.edit') && !r.canGive
      ? 'This role can do more than you can, so only an admin can change it.'
      : '';
  const fixed = !can('roles.edit') || !!why;
  const f = useForm({ name: r?.name ?? '', note: r?.note ?? '', perms: r?.perms ?? ([] as string[]) }, async (body) => {
    await ok(
      r
        ? api.PUT('/api/clinics/{clinicId}/roles/{id}', { params: { path: { ...path, id: r.id } }, body })
        : api.POST('/api/clinics/{clinicId}/roles', { params: { path }, body }),
    );
    await Promise.all(
      ['roles', 'staff', 'clinic'].map((k) => cache.invalidateQueries({ queryKey: [path.clinicId, k] })),
    );
    toast(r ? 'Role saved' : 'Role added');
    return () => go('../roles', { relative: 'path' });
  });
  const losing = mine && !!r?.perms.includes('roles.edit') && !f.v.perms.includes('roles.edit');
  return (
    <>
      <Unsaved dirty={f.dirty} />
      <Head title={r?.name ?? 'Add a role'} back="roles" word="Roles" />
      <Form
        f={f}
        className="panel stack"
        onSubmit={() => {
          if (losing && !asked) setAsked(true);
          else void f.submit();
        }}
      >
        {why && <p className="note">{why}</p>}
        {!fixed && (
          <div className="grid2">
            <Field label="Name" autoFocus={!r} {...f.text('name')} />
            <Field label="What this role is for (optional)" {...f.text('note')} />
          </div>
        )}
        <div className="perms">
          {groups.map((g) => (
            <fieldset key={g.group}>
              <legend>{g.group}</legend>
              {g.items.map((i) => (
                <Tick
                  key={i.id}
                  label={i.label}
                  checked={f.v.perms.includes(i.id)}
                  disabled={fixed || !can(i.id)}
                  onChange={(on) => f.set('perms', on ? [...f.v.perms, i.id] : f.v.perms.filter((x) => x !== i.id))}
                />
              ))}
            </fieldset>
          ))}
        </div>
        {f.wrong.perms && <p className="wrong">{f.wrong.perms}</p>}
        {losing && asked && (
          <p className="note gold" role="alert">
            This is your own role. After saving, you won’t be able to change roles again. Press Save once more if that’s
            right.
          </p>
        )}
        {!fixed && (
          <div className="row">
            <Btn type="submit" busy={f.busy}>
              {f.busy ? 'Saving…' : r ? 'Save' : 'Add role'}
            </Btn>
            <Link className="btn line" to="../roles" relative="path">
              Cancel
            </Link>
          </div>
        )}
      </Form>
    </>
  );
}
