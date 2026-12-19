import { useEffect, useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useLocation, matchPath } from 'react-router-dom';
import Data from '@/context/Data';
import Dispatch from '@/context/Dispatch';
import { initialState } from '@/data/initialState';
import reducer from '@/reducers';
import { monitoringService } from '@/services/monitoring';
import Main from '@/routes/Main';
import '@blueprintjs/core/lib/css/blueprint.css';
import '@/styles/application.scss';

function Application() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { pathname } = useLocation();
  const appId = matchPath('/apps/:appId', pathname)?.params.appId;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const key = JSON.stringify([state.days, appId, revision]);
  useEffect(() => {
    const controller = new AbortController();
    monitoringService.getOverview(state.days, appId, controller.signal)
      .then((overview) => { if (!controller.signal.aborted) setResult({ key, overview }); })
      .catch((error) => { if (!controller.signal.aborted) setResult({ key, error: error.message }); });
    return () => controller.abort();
  }, [key, state.days, appId]);
  const current = result?.key === key ? result : null;

  return (
    <Data.Provider value={{ state, overview: current?.overview, error: current?.error, loading: !current, refresh: () => setRevision((n) => n + 1) }}>
      <Dispatch.Provider value={dispatch}><Main /></Dispatch.Provider>
    </Data.Provider>
  );
}

createRoot(document.getElementById('root')).render(<BrowserRouter><Application /></BrowserRouter>);
