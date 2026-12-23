import { Icon } from '@blueprintjs/core';
import { Link } from 'react-router-dom';
import { dateLabel, duration, money, number, statusLabel } from '@/data/format';

export function Status({ status }) {
  return <span className={`status status--${status}`}><span />{statusLabel[status] || statusLabel.unknown}</span>;
}

export function Stat({ label, value, detail, icon, tone }) {
  return (
    <div className="stat">
      <div className="stat-label"><span>{label}</span><span className={`stat-icon tone-${tone}`}><Icon icon={icon} size={17} /></span></div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

export function AppCards({ items }) {
  return (
    <div className="app-grid">
      {items.map((app) => (
        <Link key={app.id} to={`/apps/${app.id}`} className="app-card">
          <div className="app-card-top">
            <span className="app-symbol" style={{ '--app-color': app.color }}>{app.initials}</span>
            <div><strong>{app.name}</strong><small>{app.category}</small></div>
            <Icon icon="arrow-top-right" size={15} />
          </div>
          <Status status={app.status} />
          <dl>
            <div><dt>{app.id === 'gathera' ? 'SMS purchases (gross)' : 'Forte cash collected'}</dt><dd>{money(app.id === 'gathera' ? app.grossSmsReceipts : app.income)}</dd></div>
            <div><dt>Downtime</dt><dd>{duration(app.downtime)}</dd></div>
            <div><dt>{app.metric}</dt><dd>{number(app.activity)}</dd></div>
          </dl>
        </Link>
      ))}
    </div>
  );
}

export function IncidentList({ incidents }) {
  if (!incidents.length) return <p className="empty">No recorded incidents in this period.</p>;

  return (
    <ul className="incident-list">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <span className={`incident-icon ${incident.ended ? 'is-resolved' : 'is-open'}`}>
            <Icon icon={incident.ended ? 'tick' : 'warning-sign'} size={15} />
          </span>
          <div>
            <strong>{incident.title}</strong>
            <small>{incident.appName} · {dateLabel(incident.started)}</small>
            <span className="incident-meta">{incident.ended ? `Resolved · ${duration(incident.minutes)}` : `Ongoing · ${duration(incident.minutes)}`}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
