import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { useBlocker } from 'react-router';
import { Problem } from './api';

export const Toast = createContext<(text: string) => void>(() => {});
export const useToast = () => useContext(Toast);
export const useTitle = (t: string) => useEffect(() => void (document.title = `${t} · ClinicAssist`), [t]);

export function Btn({
  busy,
  children,
  kind = '',
  ...rest
}: { busy?: boolean; kind?: string } & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={`btn ${kind}`}
      aria-disabled={busy}
      {...rest}
      onClick={busy ? (e) => e.preventDefault() : rest.onClick}
    >
      {children}
    </button>
  );
}

/** One form: its values, the messages beside each box, and what happens on save. `save` may return what to do once it's saved. */
export function useForm<T extends object>(
  start: T,
  save: (v: T, reset: () => void) => Promise<void | (() => unknown)>,
) {
  const [v, setV] = useState(start);
  const [wrong, setWrong] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const [failed, setFailed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  // Runs only once the form counts as saved (Unsaved, a child, hears first), so nobody is asked about unsaved changes.
  const [after, setAfter] = useState<(() => unknown) | null>(null);
  useEffect(() => void after?.(), [after]);
  const set = <K extends keyof T>(k: K, value: T[K]) => {
    setV((x) => ({ ...x, [k]: value }));
    setWrong((w) => Object.fromEntries(Object.entries(w).filter(([name]) => name !== k)));
    setDirty(true);
  };
  const reset = () => {
    setV(start);
    setWrong({});
    setProblem(null);
    setDirty(false);
  };
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setWrong({});
    try {
      const then = await save(v, reset);
      setDirty(false);
      if (then) setAfter(() => then);
    } catch (x) {
      const p =
        x instanceof Problem ? x : new Problem('Something went wrong on this page. Reload, then try again.', 'page', 0);
      setWrong(p.fields);
      if (!Object.keys(p.fields).length) setProblem(p);
      setFailed((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };
  const text = (k: keyof T & string) => ({
    value: v[k] as string,
    onText: (s: string) => set(k, s as T[typeof k]),
    wrong: wrong[k],
  });
  return { v, set, text, wrong, problem, failed, busy, dirty, submit, reset };
}

type FormState = { submit: () => Promise<void>; problem: Problem | null; failed: number };
/** Shows what went wrong at the top, and moves to the first box that needs fixing. */
export function Form({
  f,
  className = 'stack',
  also,
  onSubmit,
  children,
}: {
  f: FormState;
  className?: string;
  also?: Problem | null;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (f.failed) ref.current?.querySelector<HTMLElement>('[aria-invalid=true], [role=alert]')?.focus();
  }, [f.failed]);
  return (
    <form
      ref={ref}
      className={className}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (onSubmit) onSubmit();
        else void f.submit();
      }}
    >
      <Trouble p={f.problem ?? also ?? null} />
      {children}
    </form>
  );
}

export const Trouble = ({ p }: { p: Problem | null }) =>
  p && (
    <p className="note bad" role="alert" tabIndex={-1}>
      {p.message}
    </p>
  );

type FieldProps = { label: string; hint?: ReactNode; wrong?: string };
export function Field({
  label,
  hint,
  wrong,
  value,
  onText,
  ...rest
}: FieldProps & { value: string; onText: (s: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="box"
        value={value}
        onChange={(e) => onText(e.target.value)}
        aria-invalid={!!wrong}
        aria-describedby={`${id}-n`}
        {...rest}
      />
      <Under id={`${id}-n`} hint={hint} wrong={wrong} />
    </div>
  );
}
export function Password(p: FieldProps & { value: string; onText: (s: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="tight">
      <Field {...p} type={show ? 'text' : 'password'} />
      <button type="button" className="link small" onClick={() => setShow(!show)}>
        {show ? 'Hide password' : 'Show password'}
      </button>
    </div>
  );
}
export function Area({
  label,
  hint,
  wrong,
  value,
  onText,
}: FieldProps & { value: string; onText: (s: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        className="box"
        value={value}
        onChange={(e) => onText(e.target.value)}
        aria-invalid={!!wrong}
        aria-describedby={`${id}-n`}
      />
      <Under id={`${id}-n`} hint={hint} wrong={wrong} />
    </div>
  );
}
const Under = ({ id, hint, wrong }: { id: string; hint?: ReactNode; wrong?: string }) => (
  <div id={id} className={wrong ? 'wrong' : 'hint'} hidden={!wrong && !hint}>
    {wrong || hint}
  </div>
);
export const Tick = ({
  label,
  note,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  note?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) => (
  <label className="tick">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span>
      {label}
      {note && (
        <span className="hint" style={{ display: 'block' }}>
          {note}
        </span>
      )}
    </span>
  </label>
);

/** Closes something open on an outside click or Escape. */
export function useClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('pointerdown', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', click);
      document.removeEventListener('keydown', key);
    };
  });
  return ref;
}

export type Option = { v: string; label: string };
export function Pick({
  label,
  hint,
  wrong,
  value,
  options,
  onChange,
}: FieldProps & { value: string; options: Option[]; onChange: (v: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const [at, setAt] = useState(0);
  const [up, setUp] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const ref = useClose(open, () => setOpen(false));
  const searchable = options.length > 8;
  const shown = options.filter((o) => o.label.toLowerCase().includes(find.trim().toLowerCase()));
  const show = () => {
    const r = button.current!.getBoundingClientRect();
    setUp(window.innerHeight - r.bottom < 340 && r.top > window.innerHeight - r.bottom);
    setFind('');
    setAt(
      Math.max(
        0,
        options.findIndex((o) => o.v === value),
      ),
    );
    setOpen(true);
  };
  const choose = (o?: Option) => {
    if (o) onChange(o.v);
    setOpen(false);
    button.current?.focus();
  };
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, at, id]);
  const keys = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        show();
      }
      return;
    }
    const move = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: shown.length - 1 }[e.key];
    if (move !== undefined) {
      e.preventDefault();
      setAt(Math.min(shown.length - 1, Math.max(0, move)));
    } else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) {
      e.preventDefault();
      choose(shown[at]);
    } else if (e.key === 'Tab') setOpen(false);
  };
  const active = open ? `${id}-${at}` : undefined;
  return (
    <div className="field">
      <span className="label" id={`${id}-l`}>
        {label}
      </span>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys belong to the button and search box inside */}
      <div className="pick" ref={ref} onKeyDown={keys}>
        <button
          ref={button}
          type="button"
          className="box"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-invalid={!!wrong}
          aria-labelledby={`${id}-l ${id}-v`}
          aria-describedby={`${id}-n`}
          aria-controls={`${id}-list`}
          aria-activedescendant={active}
          onClick={() => (open ? setOpen(false) : show())}
        >
          <span id={`${id}-v`}>{options.find((o) => o.v === value)?.label ?? 'Choose'}</span>
        </button>
        {open && (
          <div className={`menu ${up ? 'up' : ''}`}>
            {searchable && (
              <input
                autoFocus
                aria-label={`Search ${label.toLowerCase()}`}
                placeholder="Search"
                value={find}
                aria-controls={`${id}-list`}
                aria-activedescendant={active}
                onChange={(e) => {
                  setFind(e.target.value);
                  setAt(0);
                }}
              />
            )}
            <ul role="listbox" id={`${id}-list`} aria-labelledby={`${id}-l`}>
              {shown.map((o, i) => (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keys are handled above
                <li
                  key={o.v}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={o.v === value}
                  className={i === at ? 'on' : ''}
                  onClick={() => choose(o)}
                  onPointerMove={() => setAt(i)}
                >
                  {o.label}
                </li>
              ))}
            </ul>
            {!shown.length && (
              <p className="hint" style={{ padding: 10 }}>
                Nothing matches “{find}”.
              </p>
            )}
          </div>
        )}
      </div>
      <Under id={`${id}-n`} hint={hint} wrong={wrong} />
    </div>
  );
}

export function Ask({
  title,
  children,
  yes,
  no = 'Cancel',
  bad,
  onYes,
  onNo,
}: {
  title: string;
  children: ReactNode;
  yes: string;
  no?: string;
  bad?: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onNo();
      }}
      aria-label={title}
    >
      <div className="stack">
        <h2>{title}</h2>
        <div>{children}</div>
        <div className="row">
          <Btn kind={bad ? 'bad' : ''} onClick={onYes}>
            {yes}
          </Btn>
          <Btn kind="line" onClick={onNo}>
            {no}
          </Btn>
        </div>
      </div>
    </dialog>
  );
}

/** Asks before leaving a form with unsaved changes. */
export function Unsaved({ dirty }: { dirty: boolean }) {
  const latest = useRef(dirty);
  useEffect(() => void (latest.current = dirty), [dirty]);
  const b = useBlocker(
    ({ currentLocation, nextLocation }) => latest.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);
  return b.state === 'blocked' ? (
    <Ask
      title="Leave without saving?"
      yes="Leave"
      no="Keep editing"
      bad
      onYes={() => b.proceed()}
      onNo={() => b.reset()}
    >
      Your changes on this page will be lost.
    </Ask>
  ) : null;
}

/** Shows a list or page once it has loaded, and says what to do when it hasn't. */
export function Loaded<T>({
  q,
  children,
}: {
  q: { data?: T; error: Error | null; refetch: () => void; isFetching: boolean };
  children: (data: T) => ReactNode;
}) {
  if (q.data !== undefined) return children(q.data);
  if (q.error)
    return (
      <div className="panel stack">
        <Trouble p={q.error instanceof Problem ? q.error : new Problem('This page didn’t load.', '', 0)} />
        <div>
          <Btn busy={q.isFetching} onClick={() => q.refetch()}>
            Try again
          </Btn>
        </div>
      </div>
    );
  return (
    <div className="tight" role="status" aria-label="Loading">
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
