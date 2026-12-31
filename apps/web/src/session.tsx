import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api, ok, Problem, renew, setToken, whenSignedOut, type Schema } from './api';
import { Btn, Loaded, Trouble } from './ui';

type Session = {
  state: 'checking' | 'in' | 'out';
  begin: (r: Schema['SignedInResult']) => void;
  end: () => Promise<void>;
};
const Context = createContext<Session>(null!);
export const useSession = () => useContext(Context);
export const useMe = () => {
  const { state } = useSession();
  return useQuery({ queryKey: ['me'], queryFn: () => ok(api.GET('/api/me')), enabled: state === 'in' });
};
/** The website is one of the person's signed-in devices, so give it a name they'll recognise. */
export const thisDevice = () => {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const on = /iPhone|iPad/.test(ua)
    ? 'iPhone or iPad'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac/.test(ua)
        ? 'Mac'
        : /Windows/.test(ua)
          ? 'Windows'
          : 'computer';
  return { name: `${browser} on ${on}`, web: true };
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [state, setState] = useState<Session['state']>('checking');
  const [trouble, setTrouble] = useState<Problem | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    whenSignedOut(() => {
      cache.clear();
      setState('out');
    });
    let here = true;
    renew().then(
      (yes) => here && setState(yes ? 'in' : 'out'),
      (e) => here && setTrouble(e instanceof Problem ? e : new Problem('ClinicAssist didn’t start.', '', 0)),
    );
    return () => void (here = false);
  }, [cache, tries]);
  const begin: Session['begin'] = (r) => {
    cache.clear();
    setToken(r.accessToken);
    setState('in');
  };
  const end = async () => {
    await ok(api.POST('/api/auth/sign-out'));
    setToken(null);
    cache.clear();
    setState('out');
  };
  if (state === 'checking')
    return (
      <main className="door">
        {trouble && (
          <div className="panel stack">
            <Trouble p={trouble} />
            <div>
              <Btn
                onClick={() => {
                  setTrouble(null);
                  setTries(tries + 1);
                }}
              >
                Try again
              </Btn>
            </div>
          </div>
        )}
      </main>
    );
  return <Context value={{ state, begin, end }}>{children}</Context>;
}

/** Pages behind sign-in. Afterwards the person returns to the page they asked for. */
export function SignedInOnly({ children }: { children: ReactNode }) {
  const at = useLocation();
  const me = useMe();
  if (useSession().state === 'out') return <Navigate to="/sign-in" replace state={{ next: at.pathname }} />;
  return me.data ? (
    children
  ) : (
    <main className="page">
      <Loaded q={me}>{() => null}</Loaded>
    </main>
  );
}
