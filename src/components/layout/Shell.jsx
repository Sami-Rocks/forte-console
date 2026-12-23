import { useContext, useLayoutEffect, useState } from 'react';
import { Icon } from '@blueprintjs/core';
import { NavLink, Outlet } from 'react-router-dom';
import { apps } from '@/data/apps';
import Data from '@/context/Data';
import Dispatch from '@/context/Dispatch';
import { changePeriod } from '@/actions';
import { dateLabel } from '@/data/format';
import { DotField } from './DotField';

const links = [
  ['/', 'dashboard', 'Overview'],
  ['/uptime', 'pulse', 'Uptime'],
  ['/finances', 'credit-card', 'Finances'],
  ['/activity', 'chart', 'Activity'],
];

export function Shell() {
  const { state, overview, error, loading, refreshing, refresh, signOut } = useContext(Data);
  const dispatch = useContext(Dispatch);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f7f2e9' : '#151412';
    try {
      localStorage.setItem('forte-theme', theme);
    } catch {
      // The theme still works for the current visit.
    }
  }, [theme]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Forte Console home">
          <span className="wordmark">Forte<span className="period" aria-hidden="true" /></span>
          <small>Console</small>
        </NavLink>
        <nav className="nav" aria-label="Console">
          <p className="nav-label">Workspace</p>
          {links.map(([href, icon, label]) => (
            <NavLink key={href} to={href} end={href === '/'}><Icon icon={icon} size={17} />{label}</NavLink>
          ))}
        </nav>
        <nav className="nav app-nav" aria-label="Apps">
          <p className="nav-label">Monitored apps</p>
          {apps.map((app) => (
            <NavLink key={app.id} to={`/apps/${app.id}`}>
              <span className="app-symbol" style={{ '--app-color': app.color }}>{app.initials}</span>{app.name}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="workspace">
        <DotField theme={theme} />
        <header className="topbar">
          <span className={'sample-label ' + (overview ? 'live-label' : '')} role="status"><span className="sample-dot" />{loading ? 'Connecting…' : refreshing ? 'Refreshing…' : error ? 'API unavailable' : 'Live reporting'}</span>
          <div className="topbar-actions"><button className="theme-toggle" type="button" onClick={signOut}>Sign out</button><button className="theme-toggle" type="button" onClick={refresh} disabled={loading || refreshing} aria-label="Refresh reporting data"><Icon icon="refresh" size={15} /><span>Refresh</span></button>
            <label className="period-select">
              <Icon icon="calendar" size={15} />
              <select aria-label="Reporting period" value={state.days} onChange={(event) => dispatch(changePeriod(Number(event.target.value)))}>
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </label>
            <button className="theme-toggle" type="button" onClick={() => setTheme(nextTheme)} aria-label={`Switch to ${nextTheme} mode`}>
              <span className={`theme-icon theme-icon--${nextTheme}`} aria-hidden="true" />
              <span>{nextTheme === 'light' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </header>
        <main className="content">
          {loading ? <section className="panel connection-state" role="status"><Icon icon="cloud" size={25} /><h2>Loading reporting data</h2><p>Connecting to FORTE backend.</p></section> : error ? <section className="panel connection-state" role="alert"><Icon icon="warning-sign" size={25} /><h2>Could not load reporting data</h2><p>{error}</p><button className="theme-toggle" type="button" onClick={refresh}>Try again</button></section> : <Outlet context={{ theme }} />}
          <footer className="footnote"><span>Forte Console</span><span>{overview ? `Updated · ${dateLabel(overview.asOf)} ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }).format(new Date(overview.asOf))} GMT` : 'Awaiting reporting data'}</span></footer>
        </main>
      </div>
    </div>
  );
}
