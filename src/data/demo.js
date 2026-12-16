export const DAY = 86_400_000;
export const snapshotTime = Date.parse('2026-12-16T17:00:00Z');

export const apps = [
  { id: 'gathera', name: 'Gathera', category: 'Forte product', initials: 'G', color: '#b5a3ff', metric: 'Check-ins', secondaryMetric: 'SMS sent', dailyActivity: 47, dailyIncome: 370, dailyCost: 78 },
  { id: 'studio-282', name: 'Studio 282', category: 'Forte product', initials: 'S', color: '#f4b68b', metric: 'Orders', secondaryMetric: 'Storefront visits', dailyActivity: 9, dailyIncome: 250, dailyCost: 110 },
  { id: 'relay', name: 'Relay', category: 'Forte product', initials: 'R', color: '#72d4c1', metric: 'Responses', secondaryMetric: 'Surveys submitted', dailyActivity: 29, dailyIncome: 71, dailyCost: 20 },
  { id: 'idaba-eats', name: 'Idaba Eats', category: 'Client software', initials: 'I', color: '#fa8b85', metric: 'Orders', secondaryMetric: 'Kitchen updates', dailyActivity: 46, dailyIncome: 143, dailyCost: 40 },
];

export const incidents = [
  { id: 'inc-1', appId: 'idaba-eats', service: 'Kitchen order sync', title: 'Kitchen updates delayed', started: '2026-12-16T15:43:00Z', ended: null, type: 'degraded' },
  { id: 'inc-2', appId: 'gathera', service: 'SMS delivery', title: 'SMS delivery interruption', started: '2026-12-15T10:08:00Z', ended: '2026-12-15T10:26:00Z', type: 'down' },
  { id: 'inc-3', appId: 'studio-282', service: 'Storefront checkout', title: 'Checkout recovered', started: '2026-12-12T18:20:00Z', ended: '2026-12-12T18:34:00Z', type: 'down' },
  { id: 'inc-4', appId: 'relay', service: 'Response ingestion', title: 'Response sync restored', started: '2026-12-04T11:24:00Z', ended: '2026-12-04T11:41:00Z', type: 'down' },
  { id: 'inc-5', appId: 'idaba-eats', service: 'Ordering API', title: 'Ordering API unavailable', started: '2026-11-22T17:20:00Z', ended: '2026-11-22T18:16:00Z', type: 'down' },
  { id: 'inc-6', appId: 'gathera', service: 'Guest check-in', title: 'Guest check-in unavailable', started: '2026-10-11T09:00:00Z', ended: '2026-10-11T09:29:00Z', type: 'down' },
];

export const dailyRecords = apps.flatMap((app, appIndex) => Array.from({ length: 90 }, (_, index) => {
  const date = snapshotTime - (89 - index) * DAY;
  const trend = 0.62 + index / 125;
  const variation = (Math.sin(index * 1.74 + appIndex) + Math.cos(index * 0.59 + appIndex)) * 0.17;
  const activity = Math.round(app.dailyActivity * (trend + variation));
  const income = Math.round(app.dailyIncome * (trend + variation));
  return {
    appId: app.id,
    date,
    activity,
    secondary: Math.round(activity * [2.2, 12.4, 0.25, 1.85][appIndex]),
    income,
    outstanding: index % 8 === appIndex ? Math.round(income * 0.67) : 0,
    costs: Math.round(app.dailyCost * trend),
  };
}));
