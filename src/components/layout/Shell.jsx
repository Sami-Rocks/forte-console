import { useContext, useLayoutEffect, useState } from 'react';
import { Icon } from '@blueprintjs/core';
import { NavLink, Outlet } from 'react-router-dom';
import { apps, snapshotTime } from '@/data/demo';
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
  const { state } = useContext(Data);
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
          <span className="sample-label"><span className="sample-dot" /> Demo data</span>
          <div className="topbar-actions">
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
          <Outlet context={{ theme }} />
          <footer className="footnote"><span>Forte Console</span><span>Sample snapshot · {dateLabel(snapshotTime)} 2026 · GMT</span></footer>
        </main>
      </div>
    </div>
  );
}
