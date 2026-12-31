import '@fontsource-variable/anek-latin/wght.css';
import './styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useCallback, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, Outlet, RouterProvider, ScrollRestoration } from 'react-router';
import { Problem } from './api';
import { Account } from './pages/Account';
import { BranchPage, Branches, History, Inside, Overview } from './pages/Clinic';
import { Door } from './pages/Door';
import { Clinics, Join, NewClinic } from './pages/Start';
import { RolePage, Roles, Staff, StaffPage } from './pages/Team';
import { SessionProvider, SignedInOnly } from './session';
import { Toast } from './ui';

const cache = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (n, e) => n < 2 && (!(e instanceof Problem) || e.status === 0 || e.status >= 500),
    },
  },
});

function Root() {
  const [toast, setToast] = useState('');
  const timer = useRef(0);
  const say = useCallback((text: string) => {
    clearTimeout(timer.current);
    setToast(text);
    timer.current = window.setTimeout(() => setToast(''), 5000);
  }, []);
  return (
    <Toast value={say}>
      <SessionProvider>
        <Outlet />
      </SessionProvider>
      <ScrollRestoration />
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
    </Toast>
  );
}
const Lost = () => (
  <main className="page">
    <h1>There’s nothing at this address</h1>
    <div>
      <Link className="btn" to="/">
        Go to ClinicAssist
      </Link>
    </div>
  </main>
);
const Broken = () => (
  <main className="page">
    <h1>This page stopped working</h1>
    <p>Reload to carry on. What you had already saved is safe.</p>
    <div>
      <a className="btn" href="/">
        Reload
      </a>
    </div>
  </main>
);

const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <Broken />,
    children: [
      { path: 'sign-in', element: <Door key="in" mode="in" /> },
      { path: 'sign-up', element: <Door key="up" mode="up" /> },
      { path: 'forgot', element: <Door key="forgot" mode="forgot" /> },
      { path: 'join', element: <Join /> },
      {
        element: (
          <SignedInOnly>
            <Outlet />
          </SignedInOnly>
        ),
        children: [
          { index: true, element: <Clinics /> },
          { path: 'new-clinic', element: <NewClinic /> },
          { path: 'account', element: <Account /> },
          {
            path: 'c/:clinicId',
            element: <Inside />,
            children: [
              { index: true, element: <Overview /> },
              { path: 'staff', element: <Staff /> },
              { path: 'staff/new', element: <StaffPage /> },
              { path: 'staff/:id', element: <StaffPage /> },
              { path: 'roles', element: <Roles /> },
              { path: 'roles/new', element: <RolePage /> },
              { path: 'roles/:id', element: <RolePage /> },
              { path: 'branches', element: <Branches /> },
              { path: 'branches/new', element: <BranchPage /> },
              { path: 'branches/:id', element: <BranchPage /> },
              { path: 'history', element: <History /> },
            ],
          },
        ],
      },
      { path: '*', element: <Lost /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={cache}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
