import { useMemo, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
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
  const overview = useMemo(() => monitoringService.getOverview(state.days), [state.days]);

  return (
    <BrowserRouter>
      <Data.Provider value={{ state, overview }}>
        <Dispatch.Provider value={dispatch}>
          <Main />
        </Dispatch.Provider>
      </Data.Provider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<Application />);
