import { apps, dailyRecords, DAY, incidents, snapshotTime } from '@/data/demo';

const incidentEnd = (incident) => incident.ended ? Date.parse(incident.ended) : snapshotTime;
const sumRecords = (records, field) => records.reduce((sum, record) => sum + record[field], 0);

export const monitoringService = {
  getOverview(days, appId) {
    const from = snapshotTime - days * DAY;
    const scopedApps = appId ? apps.filter((app) => app.id === appId) : apps;
    const hasApp = (id) => scopedApps.some((app) => app.id === id);
    const records = dailyRecords.filter((record) => record.date > from && hasApp(record.appId));
    const history = incidents
      .filter((incident) => hasApp(incident.appId) && incidentEnd(incident) > from)
      .map((incident) => ({
        ...incident,
        minutes: Math.round((incidentEnd(incident) - Math.max(from, Date.parse(incident.started))) / 60_000),
      }));
    const appMetrics = scopedApps.map((app) => {
      const rows = records.filter((record) => record.appId === app.id);
      const disruptions = history.filter((incident) => incident.appId === app.id);
      const downtime = disruptions.filter((incident) => incident.type === 'down').reduce((sum, incident) => sum + incident.minutes, 0);
      const open = disruptions.find((incident) => !incident.ended);
      return {
        ...app,
        income: sumRecords(rows, 'income'),
        costs: sumRecords(rows, 'costs'),
        outstanding: sumRecords(rows, 'outstanding'),
        activity: sumRecords(rows, 'activity'),
        secondary: sumRecords(rows, 'secondary'),
        downtime,
        uptime: 100 * (1 - downtime / (days * 1440)),
        status: open?.type ?? 'operational',
        series: rows.map((record) => record.activity),
      };
    });
    const trend = Array.from({ length: days }, (_, index) => {
      const date = snapshotTime - (days - 1 - index) * DAY;
      const rows = records.filter((record) => record.date === date);
      return {
        date,
        income: sumRecords(rows, 'income'),
        activity: sumRecords(rows, 'activity'),
        minutes: history.filter((incident) => Date.parse(incident.started.slice(0, 10)) === Date.parse(new Date(date).toISOString().slice(0, 10)))
          .filter((incident) => incident.type === 'down').reduce((sum, incident) => sum + incident.minutes, 0),
      };
    });

    return {
      apps: appMetrics, history, trend, records, days,
      income: sumRecords(appMetrics, 'income'),
      outstanding: sumRecords(appMetrics, 'outstanding'),
      costs: sumRecords(appMetrics, 'costs'),
      activity: sumRecords(appMetrics, 'activity'),
      downtime: sumRecords(appMetrics, 'downtime'),
      openIncidents: history.filter((incident) => !incident.ended),
    };
  },
};
