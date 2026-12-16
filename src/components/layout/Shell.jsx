import { useContext } from 'react';
import { Icon } from '@blueprintjs/core';
import { NavLink, Outlet } from 'react-router-dom';
import { apps, snapshotTime } from '@/data/demo';
import Data from '@/context/Data';
import Dispatch from '@/context/Dispatch';
import { changePeriod } from '@/actions';
import { dateLabel } from '@/data/format';

const links = [
  ['/', 'dashboard', 'Overview'],
  ['/uptime', 'pulse', 'Uptime'],
  ['/finances', 'credit-card', 'Finances'],
  ['/activity', 'chart', 'Activity'],
];

export function Shell() {
  const { state } = useContext(Data);
  const dispatch = useContext(Dispatch);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Forte Console home">
          <span className="brand-mark">F<span>.</span></span>
          <span><strong>Forte</strong><small>Console</small></span>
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
        <div className="sidebar-note"><span className="sample-dot" /> Sample workspace</div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="topbar-name">Forte workspace</span>
          <div className="topbar-actions">
            <span className="sample-label"><span className="sample-dot" /> Demo data</span>
            <label className="period-select">
              <Icon icon="calendar" size={15} />
              <select aria-label="Reporting period" value={state.days} onChange={(event) => dispatch(changePeriod(Number(event.target.value)))}>
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </label>
          </div>
        </header>
        <main className="content">
          <Outlet />
          <footer className="footnote"><span>Forte Console</span><span>Sample snapshot · {dateLabel(snapshotTime)} 2026 · GMT</span></footer>
        </main>
      </div>
    </div>
  );
}
