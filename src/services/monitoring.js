import { apps } from '../data/apps.js';

const DAY = 86_400_000;
const major = (n) => n == null ? null : n / 100;
const minutes = (n) => n == null ? null : n / 60;
const totalKnown = (values) => values.some((n) => n != null) ? values.reduce((sum, n) => sum + (n ?? 0), 0) : null;

export function normalizeOverview({ uptime, metrics, alerts }) {
  const from = Date.parse(uptime.from), now = Date.parse(uptime.asOf);
  const names = new Map(metrics.apps.map((app) => [app.id, app.name]));
  const history = uptime.incidents.map((incident) => ({
    id: incident.appId + ':' + incident.id, appId: incident.appId, appName: names.get(incident.appId) || incident.appId,
    title: 'Service outage', started: incident.startedAt, ended: incident.endedAt,
    minutes: minutes(incident.downtimeSeconds),
  }));
  const items = metrics.apps.map((app) => {
    const probe = uptime.apps.find((item) => item.id === app.id);
    const style = apps.find((item) => item.id === app.id);
    return {
      ...app, source: metrics.sources?.find((source) => source.appId === app.id), initials: style?.initials || app.name.slice(0, 1).toUpperCase(), color: style?.color || '#b5a3ff',
      metric: app.primaryMetric, secondaryMetric: app.secondaryMetric,
      income: major(app.finance?.cashCollectedMinor), costs: major(app.finance?.expensesMinor),
      netCash: major(app.finance?.netCashMinor), outstanding: major(app.finance?.outstandingMinor),
      activity: app.activity?.primaryCount ?? null, secondary: app.activity?.secondaryCount ?? null, activeUserDays: app.activity?.activeUserDays ?? null,
      downtime: minutes(probe?.downtimeSeconds), uptime: probe?.probes?.successfulCheckPercent ?? null,
      probes: probe?.probes ?? null, status: probe?.status || 'unknown', lastCheck: probe?.lastCheck ?? null,
      financeCoverage: app.finance?.coverageDays ?? 0, activityCoverage: app.activity?.coverageDays ?? 0,
    };
  });
  const downtimeTrend = [];
  // The uptime window is rolling, while financial/activity windows use UTC dates.
  // Only outage intervals are known by day; do not invent zero downtime for unsampled days.
  for (let date = Math.floor(from / DAY) * DAY; date <= now; date += DAY) {
    const end = Math.min(date + DAY, now);
    const values = uptime.incidents.map((incident) => {
      const start = Math.max(from, Date.parse(incident.startedAt));
      const finish = start + incident.downtimeSeconds * 1000;
      const overlap = Math.max(0, Math.min(end, finish) - Math.max(date, start));
      return overlap > 0 ? overlap / 60000 : null;
    });
    downtimeTrend.push({ date, minutes: totalKnown(values) });
  }
  const finance = metrics.totals.finance, activity = metrics.totals.activity;
  return {
    apps: items, days: metrics.days, asOf: metrics.asOf, currency: metrics.currency,
    income: major(finance?.cashCollectedMinor), costs: major(finance?.expensesMinor), netCash: major(finance?.netCashMinor),
    outstanding: major(finance?.outstandingMinor), outstandingAsOf: finance?.outstandingAsOf ?? null,
    activity: activity?.primaryCount ?? null, downtime: totalKnown(items.map((app) => app.downtime)),
    financeReportingApps: finance?.reportingApps ?? 0, activityReportingApps: activity?.reportingApps ?? 0,
    monitoredApps: items.filter((app) => app.downtime != null).length,
    history, openIncidents: history.filter((incident) => !incident.ended),
    alerts: alerts.map((alert) => ({ ...alert, appName: names.get(alert.appId) || alert.appId })),
    trend: metrics.trend.map((row) => ({ date: Date.parse(row.date), income: major(row.cashCollectedMinor), activity: row.primaryCount })),
    downtimeTrend,
    records: metrics.records.filter((row) => row.finance != null).map((row) => ({
      appId: row.appId, appName: names.get(row.appId) || row.appId, date: Date.parse(row.date),
      income: major(row.finance.cashCollectedMinor), costs: major(row.finance.expensesMinor), outstanding: major(row.finance.outstandingMinor),
    })),
  };
}

export const monitoringService = {
  async getOverview(days, appId, signal) {
    const query = new URLSearchParams({ days: String(days) });
    if (appId) query.set('app', appId);
    const response = await fetch('/api/console/overview?' + query, { signal, cache: 'no-store', credentials: 'same-origin' });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Reporting API unavailable');
    return normalizeOverview(body);
  },
};
