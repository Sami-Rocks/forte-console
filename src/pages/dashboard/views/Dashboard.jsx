import { useContext, useMemo, useState } from 'react';
import { Icon } from '@blueprintjs/core';
import { Link, Navigate, useParams } from 'react-router-dom';
import Data from '@/context/Data';
import { apps } from '@/data/demo';
import { dateLabel, duration, money, number } from '@/data/format';
import { monitoringService } from '@/services/monitoring';
import { AppCards, IncidentList, Stat, Status } from '@/components/interface/Metrics';
import { TrendChart } from '@/components/interface/TrendChart';

const metrics = {
  income: { label: 'Cash collected', format: money, color: '--coral' },
  activity: { label: 'Activity events', format: number, color: '--mint' },
  minutes: { label: 'Downtime minutes', format: number, color: '--lavender' },
};

function PageTitle({ label, title, description }) {
  return <div className="page-title"><p className="eyebrow">{label}</p><h1>{title}</h1><p>{description}</p></div>;
}

function ChartPanel({ data, initial = 'income', selectable = false, activityLabel }) {
  const [selected, setSelected] = useState(initial);
  const config = metrics[selected];
  const label = selected === 'activity' && activityLabel ? activityLabel : config.label;
  const value = selected === 'minutes' ? data.downtime : data[selected];

  return (
    <section className="panel trend-panel">
      <div className="panel-heading">
        <div><h2>{selectable ? 'Performance' : label}</h2><p>Daily values for the selected period</p></div>
        {selectable && (
          <div className="segmented" aria-label="Chart metric">
            {[['income', 'Revenue'], ['activity', 'Activity'], ['minutes', 'Downtime']].map(([id, title]) => (
              <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}>{title}</button>
            ))}
          </div>
        )}
      </div>
      <strong className="chart-total">{config.format(value)}{selected === 'minutes' && <small> min</small>}</strong>
      <TrendChart trend={data.trend} metric={selected} {...config} label={label} />
    </section>
  );
}

function Attention({ data }) {
  return (
    <section className="panel attention">
      <div className="panel-heading">
        <div><h2>Needs attention</h2><p>Open and recently resolved incidents</p></div>
        {data.openIncidents.length > 0 && <span className="open-count">{data.openIncidents.length} open</span>}
      </div>
      <IncidentList incidents={data.history.slice(0, 3)} />
      <Link className="panel-link" to="/uptime">View incident history <Icon icon="chevron-right" size={15} /></Link>
    </section>
  );
}

export function Overview() {
  const { overview: data } = useContext(Data);
  const available = data.apps.filter((app) => app.status === 'operational').length;
  return (
    <>
      <PageTitle label="Monitoring" title="Operations overview" description="Availability, cash collected, and activity across your apps." />
      <div className="stat-grid">
        <Stat label="Cash collected" value={money(data.income)} detail="Forte revenue across all apps" icon="credit-card" tone="coral" />
        <Stat label="Total downtime" value={duration(data.downtime)} detail="Across monitored apps" icon="time" tone="lavender" />
        <Stat label="Activity events" value={number(data.activity)} detail="Orders, responses, and check-ins" icon="chart" tone="mint" />
        <Stat label="Operational apps" value={`${available} / ${data.apps.length}`} detail={`${data.openIncidents.length} open incident${data.openIncidents.length === 1 ? '' : 's'}`} icon="pulse" tone="gold" />
      </div>
      <div className="overview-grid"><ChartPanel data={data} selectable /><Attention data={data} /></div>
      <section className="apps-section">
        <div className="section-heading"><div><h2>Monitored apps</h2><p>Select an app to see its history and finances.</p></div><span>{data.apps.length} apps</span></div>
        <AppCards items={data.apps} />
      </section>
    </>
  );
}

function Availability({ data }) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>App availability</h2><p>Downtime counts outages. Degraded performance is reported separately.</p></div></div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>App</th><th>Status</th><th>Uptime</th><th>Downtime</th></tr></thead>
          <tbody>{data.apps.map((app) => <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td><Status status={app.status} /></td><td>{app.uptime.toFixed(2)}%</td><td>{duration(app.downtime)}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function History({ data }) {
  return (
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Incident history</h2><p>Outages and degraded service in the selected period</p></div></div>
      <IncidentList incidents={data.history} />
    </section>
  );
}

export function Uptime() {
  const { overview: data } = useContext(Data);
  return (
    <>
      <PageTitle label="Monitoring" title="Uptime" description="See which apps are affected and how long incidents lasted." />
      <div className="overview-grid"><ChartPanel data={data} initial="minutes" /><History data={data} /></div>
      <Availability data={data} />
    </>
  );
}

function FinanceBreakdown({ data }) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>Finances by app</h2><p>After direct costs = collected funds minus direct costs.</p></div></div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>App</th><th>Collected</th><th>Outstanding</th><th>Direct costs</th><th>After direct costs</th></tr></thead>
          <tbody>{data.apps.map((app) => (
            <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td>{money(app.income)}</td><td>{money(app.outstanding)}</td><td>{money(app.costs)}</td><td>{money(app.income - app.costs)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function FinanceStats({ data }) {
  return (
    <div className="stat-grid">
      <Stat label="Cash collected" value={money(data.income)} detail="Funds received" icon="credit-card" tone="coral" />
      <Stat label="Outstanding" value={money(data.outstanding)} detail="Funds still due" icon="time" tone="gold" />
      <Stat label="Direct costs" value={money(data.costs)} detail="Costs attributed to apps" icon="bank-account" tone="lavender" />
      <Stat label="After direct costs" value={money(data.income - data.costs)} detail="Contribution from collections" icon="chart" tone="mint" />
    </div>
  );
}

function Transactions({ data }) {
  const rows = [...data.records].sort((a, b) => b.date - a.date).slice(0, 12);
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>Recent daily entries</h2><p>Sample ledger totals by app and date</p></div></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Date</th><th>App</th><th>Collected</th><th>Outstanding</th><th>Direct costs</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={`${row.date}-${row.appId}`}><td>{dateLabel(row.date)}</td><td>{apps.find((app) => app.id === row.appId).name}</td><td>{money(row.income)}</td><td>{money(row.outstanding)}</td><td>{money(row.costs)}</td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

export function Finances() {
  const { overview: data } = useContext(Data);
  return (
    <>
      <PageTitle label="Reporting" title="Finances" description="Track what Forte collected, what it’s owed, and the direct cost of running each app." />
      <FinanceStats data={data} />
      <ChartPanel data={data} />
      <FinanceBreakdown data={data} />
      <Transactions data={data} />
    </>
  );
}

export function Activity() {
  const { overview: data } = useContext(Data);
  return (
    <>
      <PageTitle label="Reporting" title="Activity" description="Follow orders, responses, and check-ins over time." />
      <ChartPanel data={data} initial="activity" />
      <section className="panel table-panel">
        <div className="panel-heading"><div><h2>Activity by app</h2><p>Each product reports its own usage metrics.</p></div></div>
        <div className="table-scroll"><table>
          <thead><tr><th>App</th><th>Primary activity</th><th>Supporting activity</th></tr></thead>
          <tbody>{data.apps.map((app) => <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td>{number(app.activity)} · {app.metric}</td><td>{number(app.secondary)} · {app.secondaryMetric}</td></tr>)}</tbody>
        </table></div>
      </section>
    </>
  );
}

export function AppDetail() {
  const { appId } = useParams();
  const { state } = useContext(Data);
  const data = useMemo(() => monitoringService.getOverview(state.days, appId), [state.days, appId]);
  const app = data.apps[0];
  if (!app) return <Navigate to="/" replace />;

  return (
    <>
      <PageTitle label={app.category} title={app.name} description="Availability, finances, and usage for this app." />
      <div className="stat-grid">
        <Stat label="Cash collected" value={money(data.income)} detail={`${money(data.outstanding)} outstanding`} icon="credit-card" tone="coral" />
        <Stat label="Uptime" value={`${app.uptime.toFixed(2)}%`} detail={`${duration(data.downtime)} down`} icon="pulse" tone="lavender" />
        <Stat label={app.metric} value={number(app.activity)} detail={`${number(app.secondary)} · ${app.secondaryMetric}`} icon="chart" tone="mint" />
        <Stat label="After direct costs" value={money(data.income - data.costs)} detail={`${money(data.costs)} in direct costs`} icon="bank-account" tone="gold" />
      </div>
      <div className="overview-grid"><ChartPanel key={appId} data={data} selectable activityLabel={app.metric} /><History data={data} /></div>
      <Availability data={data} />
      <Transactions data={data} />
    </>
  );
}
