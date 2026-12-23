import { apps } from '../data/apps.js';

const DAY = 86_400_000;
const major = (n) => n == null ? null : n / 100;
const minutes = (n) => n == null ? null : n / 60;
const sourceActivityKeys = {
  gathera: ['visitor_check_ins', 'sms_segments_accepted'],
  'studio-282': ['paid_orders_by_order_date', 'users_registered'],
  relay: ['submissions', 'forms_created'],
  'idaba-eats': ['completedOrders', 'onlineOrdersCreated'],
};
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
    const source = metrics.sources?.find((source) => source.appId === app.id);
    const keys = sourceActivityKeys[app.id] || [];
    const sourceActivity = source?.activity?.status === 'connected' ? source.activity : null;
    const gatheraGross = app.id === 'gathera' && source?.finance?.status === 'connected'
      ? source.finance.metrics.find(metric => metric.key === 'gross_payments_collected') : null;
    const primary = sourceActivity?.metrics.find(metric => metric.key === keys[0]);
    const secondary = sourceActivity?.metrics.find(metric => metric.key === keys[1]);
    return {
      ...app, source, initials: style?.initials || app.name.slice(0, 1).toUpperCase(), color: style?.color || '#b5a3ff',
      metric: primary?.label ?? app.primaryMetric, secondaryMetric: secondary?.label ?? app.secondaryMetric,
      grossSmsReceipts: major(gatheraGross?.total), grossSmsReceiptCoverage: gatheraGross?.coverageDays ?? 0,
      income: major(app.finance?.cashCollectedMinor), costs: major(app.finance?.expensesMinor),
      netCash: major(app.finance?.netCashMinor), outstanding: major(app.finance?.outstandingMinor),
      activity: sourceActivity ? primary?.total ?? null : app.activity?.primaryCount ?? null, secondary: sourceActivity ? secondary?.total ?? null : app.activity?.secondaryCount ?? null, activeUserDays: sourceActivity ? null : app.activity?.activeUserDays ?? null,
      downtime: minutes(probe?.downtimeSeconds), uptime: probe?.probes?.successfulCheckPercent ?? null,
      probes: probe?.probes ?? null, status: probe?.status || 'unknown', lastCheck: probe?.lastCheck ?? null,
      financeCoverage: app.finance?.coverageDays ?? 0, activityCoverage: sourceActivity ? primary?.coverageDays ?? 0 : app.activity?.coverageDays ?? 0,
    };
  });
  // One collections figure per app per UTC date. For Gathera, use the verified
  // SMS purchase report when known, otherwise use its Forte ledger collections.
  // Never add both on the same date: they may describe the same payment.
  // Other apps contribute only Forte's own ledger cash, not merchant sales.
  const receiptDays = new Map(metrics.trend.map(row => [row.date, []]));
  const receiptRecords = [];
  for (const app of items) {
    const sourceRows = app.id === 'gathera' && app.source?.finance?.status === 'connected'
      ? new Map(app.source.finance.rows.map(row => [row.date, row.gross_payments_collected])) : new Map();
    const ledgerRows = new Map(metrics.records.filter(row => row.appId === app.id && row.finance != null)
      .map(row => [row.date, row.finance]));
    const values = [];
    for (const [date, daily] of receiptDays) {
      const gross = sourceRows.get(date);
      const ledger = ledgerRows.get(date);
      const collected = gross ?? ledger?.cashCollectedMinor ?? null;
      values.push(collected);
      daily.push(collected);
      // Keep meaningful receipts and ledger entries; zero-only product days
      // remain visible in the chart but do not crowd out recent payments.
      if (ledger || (collected != null && collected > 0)) receiptRecords.push({
        appId: app.id, appName: app.name, date: Date.parse(date),
        income: major(collected), basis: gross != null ? 'Verified SMS purchases' : 'Forte ledger',
        costs: major(ledger?.expensesMinor), outstanding: major(ledger?.outstandingMinor),
      });
    }
    app.reportedReceipts = major(totalKnown(values));
    app.receiptCoverage = values.filter(value => value != null).length;
  }
  const reportedReceipts = major(totalKnown([...receiptDays.values()].map(totalKnown)));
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
  const finance = metrics.totals.finance;
  const gathera = items.find(app => app.id === 'gathera');
  const activity = totalKnown(items.map(item => item.activity));
  return {
    apps: items, days: metrics.days, asOf: metrics.asOf, currency: metrics.currency,
    reportedReceipts, receiptReportingApps: items.filter(app => app.receiptCoverage > 0).length, receiptRecords,
    grossSmsReceipts: gathera?.grossSmsReceipts ?? null, grossSmsReceiptCoverage: gathera?.grossSmsReceiptCoverage ?? 0,
    income: major(finance?.cashCollectedMinor), costs: major(finance?.expensesMinor), netCash: major(finance?.netCashMinor),
    outstanding: major(finance?.outstandingMinor), outstandingAsOf: finance?.outstandingAsOf ?? null,
    activity, downtime: totalKnown(items.map((app) => app.downtime)),
    financeReportingApps: finance?.reportingApps ?? 0, activityReportingApps: items.filter(item => item.activity != null).length,
    monitoredApps: items.filter((app) => app.downtime != null).length,
    history, openIncidents: history.filter((incident) => !incident.ended),
    alerts: alerts.map((alert) => ({ ...alert, appName: names.get(alert.appId) || alert.appId })),
    trend: metrics.trend.map((row) => {
      const activity = totalKnown(items.map(item => {
        if (item.source?.activity?.status === 'connected') return item.source.activity.rows.find(day => day.date === row.date)?.[sourceActivityKeys[item.id]?.[0]] ?? null;
        return metrics.records.find(record => record.appId === item.id && record.date === row.date)?.activity?.primaryCount ?? null;
      }));
      return { date: Date.parse(row.date), reportedReceipts: major(totalKnown(receiptDays.get(row.date) || [])), income: major(row.cashCollectedMinor), activity,
        grossSmsReceipts: gathera?.source?.finance?.status === 'connected'
          ? major(gathera.source.finance.rows.find(day => day.date === row.date)?.gross_payments_collected) : null };
    }),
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
    if (!response.ok) throw Object.assign(new Error(body.error || 'Reporting API unavailable'), { status: response.status });
    return normalizeOverview(body);
  },
};
