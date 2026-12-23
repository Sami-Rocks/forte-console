import { useEffect, useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useLocation, matchPath } from 'react-router-dom';
import Data from '@/context/Data';
import Dispatch from '@/context/Dispatch';
import { initialState } from '@/data/initialState';
import reducer from '@/reducers';
import { monitoringService } from '@/services/monitoring';
import Main from '@/routes/Main';
import { SignIn } from '@/components/layout/SignIn';
import '@blueprintjs/core/lib/css/blueprint.css';
import '@/styles/application.scss';

function Application({ onSignOut }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { pathname } = useLocation();
  const appId = matchPath('/apps/:appId', pathname)?.params.appId;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const scope = JSON.stringify([state.days, appId]);
  const key = JSON.stringify([scope, revision]);
  useEffect(() => {
    const controller = new AbortController();
    monitoringService.getOverview(state.days, appId, controller.signal)
      .then((overview) => { if (!controller.signal.aborted) setResult({ key, scope, overview }); })
      .catch((error) => { if (!controller.signal.aborted) { if (error.status === 401) onSignOut(); else setResult({ key, scope, error: error.message }); } });
    return () => controller.abort();
  }, [key, scope, state.days, appId]);
  useEffect(() => {
    // Refresh while visible, and once when returning to an idle tab.
    // The proxy timeout is shorter than this interval.
    const refreshVisible = () => { if (document.visibilityState === 'visible') setRevision(n => n + 1); };
    const interval = setInterval(refreshVisible, 60_000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', refreshVisible); };
  }, []);
  const current = result?.scope === scope ? result : null;
  const refreshing = Boolean(current && current.key !== key);

  return (
    <Data.Provider value={{ state, overview: current?.overview, error: refreshing ? undefined : current?.error, loading: !current || (refreshing && !current.overview), refreshing, refresh: () => setRevision((n) => n + 1), signOut: onSignOut }}>
      <Dispatch.Provider value={dispatch}><Main /></Dispatch.Provider>
    </Data.Provider>
  );
}

function AuthenticatedConsole() {
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/session', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal })
      .then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error); setSession(Boolean(body.authenticated)); })
      .catch(err => { if (!controller.signal.aborted) { setError(err.message); setSession(false); } });
    return () => controller.abort();
  }, []);
  async function signOut() {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      if (!response.ok) throw new Error('Sign-out failed; please retry.');
      setSession(false); setError('');
    } catch (err) { setError(err.message); }
  }
  if (session === null) return <div className="sign-in-screen" role="status">Checking session…</div>;
  if (!session) return <SignIn error={error} onSuccess={() => { setError(''); setSession(true); }} />;
  return <><Application onSignOut={signOut} />{error && <div className="sign-in-error" role="alert">{error}</div>}</>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthenticatedConsole /></BrowserRouter>);
