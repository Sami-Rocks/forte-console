import { useContext, useState } from 'react';
import { Icon } from '@blueprintjs/core';
import { Link, Navigate, useParams } from 'react-router-dom';
import Data from '@/context/Data';
import { dateLabel, duration, money, number, percent } from '@/data/format';
import { AppCards, IncidentList, Stat, Status } from '@/components/interface/Metrics';
import { TrendChart } from '@/components/interface/TrendChart';

const metrics = {
  reportedReceipts: { label: 'Reported receipts', format: money, color: '--coral' },
  grossSmsReceipts: { label: 'Gathera SMS payments (gross)', format: money, color: '--coral' },
  income: { label: 'Forte cash collected', format: money, color: '--coral' },
  activity: { label: 'Activity events', format: number, color: '--mint' },
  minutes: { label: 'Downtime minutes', format: number, color: '--lavender' },
};

function PageTitle({ label, title, description }) {
  return <div className="page-title"><p className="eyebrow">{label}</p><h1>{title}</h1><p>{description}</p></div>;
}

function ChartPanel({ data, initial = 'reportedReceipts', selectable = false, activityLabel }) {
  const [selected, setSelected] = useState(initial);
  const config = metrics[selected];
  const label = selected === 'activity' && activityLabel ? activityLabel : config.label;
  const value = selected === 'minutes' ? data.downtime : data[selected];

  return (
    <section className="panel trend-panel">
      <div className="panel-heading">
        <div><h2>{selectable ? 'Performance' : label}</h2><p>{selected === 'minutes' ? 'Recorded incident time by UTC day; gaps indicate unknown coverage.' : selected === 'reportedReceipts' ? 'Gathera verified SMS receipts plus other Forte ledger collections. A single source per app/day; not net profit.' : selected === 'grossSmsReceipts' ? 'Verified paid SMS purchases by payment date. Gross receipts, before fees and costs; not net profit.' : 'Daily reported values. Product activity uses one primary metric per app; Forte cash is separately recorded.'}</p></div>
        {selectable && (
          <div className="segmented" aria-label="Chart metric">
            {[['reportedReceipts', 'Receipts'], ['income', 'Forte ledger'], ...(data.apps.some(app => app.id === 'gathera') ? [['grossSmsReceipts', 'SMS payments']] : []), ['activity', 'Activity'], ['minutes', 'Downtime']].map(([id, title]) => (
              <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}>{title}</button>
            ))}
          </div>
        )}
      </div>
      <strong className="chart-total">{config.format(value)}{selected === 'minutes' && value != null && <small> min</small>}</strong>
      {(selected === 'minutes' ? data.downtimeTrend : data.trend).some((row) => row[selected] != null)
        ? <TrendChart trend={selected === 'minutes' ? data.downtimeTrend : data.trend} metric={selected} {...config} label={label} />
        : <p className="empty chart-empty">No reported {selected === 'minutes' ? 'incident time' : ['reportedReceipts', 'income', 'grossSmsReceipts'].includes(selected) ? 'financial data' : 'activity'} for this period.</p>}
    </section>
  );
}

function SourceSection({ app, kind }) {
  const section = app.source?.[kind];
  const [selection, setSelection] = useState(null);
  const format = kind === 'finance' ? money : number;
  const convert = (value) => value == null ? null : kind === 'finance' ? value / 100 : value;
  const metric = section?.metrics?.find((item) => item.key === selection)
    || section?.metrics?.find((item) => item.coverageDays > 0) || section?.metrics?.[0];
  const status = section?.status;
  const messages = { unsupported: 'Reporting API not available', unconfigured: 'Server credential not configured', unavailable: 'Source API unavailable' };
  return <section className="panel table-panel">
    <div className="panel-heading"><div><h2>{app.name} · {kind === 'finance' ? 'Source finances' : 'Source activity'}</h2>
      <p>{kind === 'finance' ? 'Product-reported figures; not added to Forte cash or profit.' : 'Daily activity directly from the product API.'}</p></div>
      <span>{status === 'connected' ? 'Connected' : messages[status] || 'Not configured'}</span>
    </div>
    {status === 'connected' && <>
      <div className="table-scroll"><table><thead><tr><th>Metric</th><th>Reported total</th><th>Known days</th></tr></thead>
        <tbody>{section.metrics.map((item) => <tr key={item.key}><th><button type="button" className="source-metric" aria-pressed={metric?.key === item.key} onClick={() => setSelection(item.key)}>{item.label}</button></th><td>{item.total == null ? 'Unavailable' : format(convert(item.total))}</td><td>{item.coverageDays}/{section.rows.length}</td></tr>)}</tbody></table></div>
      {metric?.coverageDays > 0 && <TrendChart trend={section.rows.map((row) => ({ date: Date.parse(row.date), value: convert(row[metric.key]) }))} metric="value" label={metric.label} color={kind === 'finance' ? '--coral' : '--mint'} format={format} />}
    </>}
    {status === 'unavailable' && <p className="empty">{section.reason}</p>}
  </section>;
}

function SourceReports({ data, kind }) {
  return data.apps.map((app) => <SourceSection key={app.id + ':' + kind} app={app} kind={kind} />);
}

function Attention({ data }) {
  return (
    <section className="panel attention">
      <div className="panel-heading">
        <div><h2>Needs attention</h2><p>Open and recently resolved incidents</p></div>
        {data.openIncidents.length > 0 && <span className="open-count">{data.openIncidents.length} open</span>}
      </div>
      {data.alerts.length > 0 && <ul className="alert-list">{data.alerts.map((alert) => <li key={alert.id}><Icon icon="warning-sign" size={15} /><span>{alert.appName}: {({ outage: 'Active outage', monitor_stale: 'Monitoring data is stale', report_stale: 'Daily reports are missing', source_unavailable: 'Product reporting API unavailable', source_unconfigured: 'Product reporting credentials or origin missing' })[alert.type] || alert.type}</span></li>)}</ul>}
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
        <Stat label="Total reported receipts" value={money(data.reportedReceipts)} detail={`Reported by ${data.receiptReportingApps}/${data.apps.length} apps · gross`} icon="credit-card" tone="coral" />
        <Stat label="Total downtime" value={duration(data.downtime)} detail={`Observed for ${data.monitoredApps}/${data.apps.length} apps`} icon="time" tone="lavender" />
        <Stat label="Reported activity" value={number(data.activity)} detail={`Reported by ${data.activityReportingApps}/${data.apps.length} apps`} icon="chart" tone="mint" />
        <Stat label="Operational apps" value={`${available} / ${data.apps.length}`} detail={`${data.openIncidents.length} open incident${data.openIncidents.length === 1 ? '' : 's'}`} icon="pulse" tone="gold" />
      </div>
      <GatheraReceiptSummary data={data} />
      <div className="overview-grid"><ChartPanel data={data} initial="reportedReceipts" selectable /><Attention data={data} /></div>
      <section className="apps-section">
        <div className="section-heading"><div><h2>Monitored apps</h2><p>Select an app to see its history and finances.</p></div><span>{data.apps.length} apps</span></div>
        <AppCards items={data.apps} />
      </section>
      <SourceReports data={data} kind="activity" />
    </>
  );
}

function Availability({ data }) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>App availability</h2><p>Successful probes are not time-based uptime. Coverage is observed vs expected checks.</p></div></div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>App</th><th>Status</th><th>Successful probes</th><th>Checks / expected</th><th>Avg latency</th><th>Downtime</th></tr></thead>
          <tbody>{data.apps.map((app) => <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td><Status status={app.status} /></td><td>{percent(app.uptime)}</td><td>{app.probes ? `${number(app.probes.total)} / ${number(app.probes.expectedChecks)}` : '—'}</td><td>{app.probes?.averageLatencyMs == null ? '—' : `${number(app.probes.averageLatencyMs)} ms`}</td><td>{duration(app.downtime)}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function History({ data }) {
  return (
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Incident history</h2><p>Recorded outages in the selected period</p></div></div>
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
      <div className="panel-heading"><div><h2>Finances by app</h2><p>Reported receipts include verified Gathera SMS purchases, otherwise ledger collections. Ledger cash and net cash remain separate.</p></div></div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>App</th><th>Reported receipts</th><th>Ledger collections</th><th>Outstanding</th><th>Cash expenses</th><th>Ledger net cash</th><th>Receipt coverage</th></tr></thead>
          <tbody>{data.apps.map((app) => (
            <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td>{money(app.reportedReceipts)}</td><td>{money(app.income)}</td><td>{money(app.outstanding)}{app.finance?.outstandingAsOf && <small className="cell-subtitle">{dateLabel(app.finance.outstandingAsOf)}</small>}</td><td>{money(app.costs)}</td><td>{money(app.netCash)}</td><td>{app.receiptCoverage}/{data.days}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function GatheraReceiptSummary({ data }) {
  const app = data.apps.find(item => item.id === 'gathera');
  if (!app) return null;
  return <section className="panel">
    <div className="panel-heading"><div><h2>Gathera SMS payments</h2><p>Verified gross receipts · {app.grossSmsReceiptCoverage}/{data.days} days reported. Not net profit or Forte ledger cash.</p></div><Link to="/apps/gathera">View Gathera</Link></div>
    <strong className="chart-total">{money(app.grossSmsReceipts)}</strong>
    {app.grossSmsReceipts == null && <p className="empty">Payment reporting unavailable; this does not mean zero payments.</p>}
  </section>;
}

function FinanceStats({ data }) {
  return (
    <div className="stat-grid">
      <Stat label="Total reported receipts" value={money(data.reportedReceipts)} detail={`Reported by ${data.receiptReportingApps}/${data.apps.length} apps · gross`} icon="credit-card" tone="coral" />
      <Stat label="Outstanding" value={money(data.outstanding)} detail={data.outstandingAsOf ? `Balance at ${dateLabel(data.outstandingAsOf)}` : 'No comparable balance available'} icon="time" tone="gold" />
      <Stat label="Cash expenses" value={money(data.costs)} detail="Costs attributed to apps" icon="bank-account" tone="lavender" />
      <Stat label="Ledger net cash" value={money(data.netCash)} detail="Ledger collections minus ledger expenses" icon="chart" tone="mint" />
    </div>
  );
}

function Infrastructure({ data }) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>Infrastructure</h2><p>Reported costs and requests; infrastructure costs are not added to cash expenses again.</p></div></div>
      <div className="table-scroll"><table>
        <thead><tr><th>App</th><th>Hosting</th><th>Database</th><th>Other</th><th>Requests</th><th>Errors</th><th>Coverage</th></tr></thead>
        <tbody>{data.apps.map((app) => <tr key={app.id}>
          <th><Link to={`/apps/${app.id}`}>{app.name}</Link></th>
          <td>{money(app.infrastructure?.hostingCostMinor == null ? null : app.infrastructure.hostingCostMinor / 100)}</td>
          <td>{money(app.infrastructure?.databaseCostMinor == null ? null : app.infrastructure.databaseCostMinor / 100)}</td>
          <td>{money(app.infrastructure?.otherCostMinor == null ? null : app.infrastructure.otherCostMinor / 100)}</td>
          <td>{number(app.infrastructure?.requestCount)}</td><td>{number(app.infrastructure?.errorCount)}</td><td>{app.infrastructure?.coverageDays ?? 0}/{data.days}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
  );
}

function Transactions({ data }) {
  const rows = [...data.receiptRecords].sort((a, b) => b.date - a.date).slice(0, 12);
  return (
    <section className="panel table-panel">
      <div className="panel-heading"><div><h2>Recent daily entries</h2><p>Reported daily receipts and their source; balances and expenses come from the ledger.</p></div></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Date</th><th>App</th><th>Reported receipts</th><th>Source</th><th>Outstanding</th><th>Cash expenses</th></tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={6} className="empty">No receipt entries received.</td></tr>}{rows.map((row) => <tr key={`${row.date}-${row.appId}`}><td>{dateLabel(row.date)}</td><td>{row.appName}</td><td>{money(row.income)}</td><td>{row.basis}</td><td>{money(row.outstanding)}</td><td>{money(row.costs)}</td></tr>)}</tbody>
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
      <GatheraReceiptSummary data={data} />
      <ChartPanel data={data} />
      <FinanceBreakdown data={data} />
      <SourceReports data={data} kind="finance" />
      <Infrastructure data={data} />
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
          <thead><tr><th>App</th><th>Primary activity</th><th>Supporting activity</th><th>Active user-days</th><th>Coverage</th></tr></thead>
          <tbody>{data.apps.map((app) => <tr key={app.id}><th><Link to={`/apps/${app.id}`}>{app.name}</Link></th><td>{number(app.activity)} · {app.metric}</td><td>{number(app.secondary)} · {app.secondaryMetric}</td><td>{number(app.activeUserDays)}</td><td>{app.activityCoverage}/{data.days}</td></tr>)}</tbody>
        </table></div>
      </section>
      <SourceReports data={data} kind="activity" />
    </>
  );
}

export function AppDetail() {
  const { appId } = useParams();
  const { overview: data } = useContext(Data);
  const app = data.apps[0];
  if (!app) return <Navigate to="/" replace />;

  return (
    <>
      <PageTitle label={app.category} title={app.name} description="Availability, finances, and usage for this app." />
      <div className="stat-grid">
        <Stat label="Reported receipts" value={money(app.reportedReceipts)} detail={`${app.receiptCoverage}/${data.days} days reported · gross`} icon="credit-card" tone="coral" />
        <Stat label="Successful probes" value={percent(app.uptime)} detail={`${duration(data.downtime)} down`} icon="pulse" tone="lavender" />
        <Stat label={app.metric} value={number(app.activity)} detail={`${number(app.secondary)} · ${app.secondaryMetric}`} icon="chart" tone="mint" />
        <Stat label="Net cash" value={money(data.netCash)} detail={`${money(data.costs)} in cash expenses`} icon="bank-account" tone="gold" />
      </div>
      <div className="overview-grid"><ChartPanel key={appId} data={data} initial="reportedReceipts" selectable activityLabel={app.metric} /><History data={data} /></div>
      <Availability data={data} />
      <SourceReports data={data} kind="activity" />
      <SourceReports data={data} kind="finance" />
      <Infrastructure data={data} />
      <Transactions data={data} />
    </>
  );
}
