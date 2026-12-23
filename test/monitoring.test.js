import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOverview, monitoringService } from '../src/services/monitoring.js';
import { money, number, percent, duration } from '../src/data/format.js';
import { reportingHandler } from '../server/reporting.js';

const snapshot = {
  uptime: { from: '2026-12-12T12:00:00Z', asOf: '2026-12-19T12:00:00Z', apps: [
    { id: 'gathera', status: 'operational', downtimeSeconds: 7200, probes: { total: 10, successfulCheckPercent: 80, expectedChecks: 100 } },
    { id: 'relay', status: 'unconfigured', downtimeSeconds: null, probes: null },
  ], incidents: [{ id: '1', appId: 'gathera', startedAt: '2026-12-17T23:00:00Z', endedAt: '2026-12-18T01:00:00Z', downtimeSeconds: 7200 }] },
  metrics: { sources: [], days: 7, asOf: '2026-12-19T12:00:00Z', currency: 'GHS', apps: [
    { id: 'gathera', name: 'Gathera', primaryMetric: 'Check-ins', secondaryMetric: 'SMS sent',
      finance: { coverageDays: 1, cashCollectedMinor: 12345, expensesMinor: 2000, outstandingMinor: 500, netCashMinor: 10345, outstandingAsOf: '2026-12-18' },
      activity: { coverageDays: 1, primaryCount: 7, secondaryCount: 0, activeUserDays: 3 } },
    { id: 'relay', name: 'Relay', primaryMetric: 'Responses', secondaryMetric: 'Surveys submitted', finance: null, activity: null },
  ], totals: { finance: { reportingApps: 1, cashCollectedMinor: 12345, expensesMinor: 2000, outstandingMinor: null, netCashMinor: 10345 }, activity: { reportingApps: 1, primaryCount: 7 } },
  trend: [{ date: '2026-12-18', cashCollectedMinor: 12345, primaryCount: 7 }, { date: '2026-12-19', cashCollectedMinor: null, primaryCount: null }],
  records: [{ appId: 'gathera', date: '2026-12-18', finance: { cashCollectedMinor: 12345, expensesMinor: 2000, outstandingMinor: 500 } }, { appId: 'relay', date: '2026-12-18', finance: null }] },
  alerts: [{ id: 'report:relay', appId: 'relay', type: 'report_stale' }],
};

test('maps pesewas, coverage, zero values and missing balances without inventing data', () => {
  const data = normalizeOverview(snapshot);
  assert.equal(data.income, 123.45);
  assert.equal(data.netCash, 103.45);
  assert.equal(data.outstanding, null);
  assert.equal(data.apps[0].outstanding, 5);
  assert.equal(data.apps[0].secondary, 0);
  assert.equal(data.apps[0].activeUserDays, 3);
  assert.equal(data.apps[1].income, null);
  assert.equal(data.apps[1].uptime, null);
  assert.equal(data.apps[0].uptime, 80);
  assert.equal(data.trend[1].income, null);
  assert.equal(data.records.length, 1);
  assert.equal(data.alerts[0].appName, 'Relay');
  assert.equal(data.downtimeTrend.find((row) => row.date === Date.parse('2026-12-17')).minutes, 60);
  assert.equal(data.downtimeTrend.find((row) => row.date === Date.parse('2026-12-18')).minutes, 60);
  assert.equal(data.downtimeTrend.find((row) => row.date === Date.parse('2026-12-19')).minutes, null);
  assert.equal(data.downtime, 120);
});

test('formatters distinguish missing values from zero', () => {
  for (const formatter of [money, number, percent, duration]) {
    assert.equal(formatter(null), '—');
    assert.notEqual(formatter(0), '—');
  }
});

function response() {
  return { writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = JSON.parse(body); } };
}

test('proxy authenticates upstream only, permits scoped reads, rejects arbitrary paths and methods', async () => {
  const seen = [];
  const proxy = reportingHandler({ FORTE_API_URL: 'https://example.test', FORTE_REPORTING_TOKEN: 'secret-for-test' }, async (url, options) => {
    seen.push({ url: url.href, options });
    return { ok: true, json: async () => snapshot };
  });
  const res = response();
  await proxy({ method: 'GET', url: '/api/console/overview?days=7&app=gathera', headers: { authorization: 'Basic user' } }, res);
  assert.equal(res.status, 200);
  assert.equal(seen[0].url, 'https://example.test/api/v1/overview?days=7&app=gathera');
  assert.equal(seen[0].options.headers.authorization, 'Bearer secret-for-test');
  assert.equal(seen[0].options.redirect, 'error');
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.ok(!JSON.stringify(res.body).includes('secret-for-test'));
  for (const [method, url, status] of [
    ['PUT', '/api/console/overview', 405], ['GET', '/api/console/reports', 404],
    ['GET', '/api/console/overview?days=1', 400], ['GET', '/api/console/overview?url=https://evil.test', 400],
  ]) {
    const output = response();
    await proxy({ method, url, headers: {} }, output);
    assert.equal(output.status, status);
  }
  assert.equal(seen.length, 1);
});

test('missing token and upstream failure produce explicit errors', async () => {
  const missing = reportingHandler({}, () => assert.fail('must not fetch'));
  let res = response();
  await missing({ method: 'GET', url: '/api/console/overview' }, res);
  assert.equal(res.status, 503);
  res = response();
  const failing = reportingHandler({ FORTE_REPORTING_TOKEN: 'test' }, async () => ({ ok: false, status: 401 }));
  await failing({ method: 'GET', url: '/api/console/overview' }, res);
  assert.equal(res.status, 502);
  assert.match(res.body.error, /credential was rejected/);
});

test('preserves source reports without mixing merchant sales into Forte cash', () => {
  const source = { appId: 'gathera', activity: { status: 'connected', metrics: [], rows: [] }, finance: { status: 'connected', metrics: [{ key: 'gross_payments_collected', total: 999999 }], rows: [] } };
  const data = normalizeOverview({ ...snapshot, metrics: { ...snapshot.metrics, sources: [source] } });
  assert.deepEqual(data.apps[0].source, source);
  assert.equal(data.income, 123.45);
  assert.equal(data.apps[1].source, undefined);
});

test('uses product activity for overview while leaving Forte cash ledger separate', () => {
  const source = { appId: 'gathera', activity: { status:'connected', metrics:[{key:'visitor_check_ins',label:'Visitor check-ins',total:4,coverageDays:1},{key:'sms_segments_accepted',label:'SMS segments accepted',total:7,coverageDays:1}], rows:[{date:'2026-12-18',visitor_check_ins:4,sms_segments_accepted:7}] }, finance:{status:'connected',metrics:[],rows:[]} };
  const data = normalizeOverview({...snapshot, metrics:{...snapshot.metrics,sources:[source]}});
  assert.equal(data.activity,4);
  assert.equal(data.apps[0].metric,'Visitor check-ins');
  assert.equal(data.apps[0].secondary,7);
  assert.equal(data.trend[0].activity,4);
  assert.equal(data.income,123.45);
});
test('outdated backend cannot silently display an empty dashboard', async () => {
  const old = {...snapshot,metrics:{...snapshot.metrics,sources:undefined}};
  const proxy = reportingHandler({FORTE_REPORTING_TOKEN:'test'}, async () => ({ok:true,json:async()=>old}));
  const res=response();await proxy({method:'GET',url:'/api/console/overview'},res);
  assert.equal(res.status,502);
  assert.match(res.body.error,/outdated reporting revision/);
});

test('surfaces Gathera verified SMS payments separately from Forte cash, with daily values', () => {
  const finance = { status: 'connected', metrics: [{ key: 'gross_payments_collected', total: 35000, coverageDays: 2 }], rows: [
    { date: '2026-12-18', gross_payments_collected: 35000 },
    { date: '2026-12-19', gross_payments_collected: 0 },
  ] };
  const data = normalizeOverview({ ...snapshot, metrics: { ...snapshot.metrics, sources: [{ appId: 'gathera', finance }] } });
  assert.equal(data.grossSmsReceipts, 350);
  assert.equal(data.apps[0].grossSmsReceipts, 350);
  assert.equal(data.grossSmsReceiptCoverage, 2);
  assert.equal(data.trend[0].grossSmsReceipts, 350);
  assert.equal(data.trend[1].grossSmsReceipts, 0);
  assert.equal(data.income, 123.45);
  assert.equal(data.netCash, 103.45);
});
test('unavailable Gathera receipts are never shown as zero', () => {
  const data = normalizeOverview({ ...snapshot, metrics: { ...snapshot.metrics, sources: [{ appId: 'gathera', finance: { status: 'unavailable' } }] } });
  assert.equal(data.grossSmsReceipts, null);
  assert.equal(data.grossSmsReceiptCoverage, 0);
  assert.equal(data.trend[0].grossSmsReceipts, null);
});

test('includes verified SMS payments in overall collections once, even when a ledger overlaps', () => {
  const gathera = { appId: 'gathera', finance: { status: 'connected',
    metrics: [{ key: 'gross_payments_collected', total: 35000, coverageDays: 2 }],
    rows: [{ date: '2026-12-18', gross_payments_collected: 35000 }, { date: '2026-12-19', gross_payments_collected: 0 }] } };
  const idaba = { appId: 'idaba-eats', finance: { status: 'connected',
    metrics: [{ key: 'merchantSalesMinor', total: 900000, coverageDays: 2 }],
    rows: [{ date: '2026-12-18', merchantSalesMinor: 900000 }] } };
  const data = normalizeOverview({ ...snapshot, metrics: { ...snapshot.metrics,
    apps: [...snapshot.metrics.apps, { id: 'idaba-eats', name: 'Idaba Eats', finance: null, activity: null }],
    records: [...snapshot.metrics.records, { appId: 'relay', date: '2026-12-19', finance: { cashCollectedMinor: 1500 } }],
    sources: [gathera, idaba],
  } });
  assert.equal(data.reportedReceipts, 365);
  assert.equal(data.apps[0].reportedReceipts, 350);
  assert.equal(data.apps[2].reportedReceipts, null);
  assert.equal(data.receiptReportingApps, 2);
  assert.equal(data.trend[0].reportedReceipts, 350);
  assert.equal(data.trend[1].reportedReceipts, 15);
  assert.equal(data.income, 123.45);
  assert.equal(data.netCash, 103.45);
  assert.equal(data.receiptRecords.find(r => r.appId === 'gathera').basis, 'Verified SMS purchases');
  assert.equal(data.receiptRecords.find(r => r.appId === 'relay').basis, 'Forte ledger');
});

test('falls back to ledger on missing source days without inventing receipts', () => {
  const data = normalizeOverview({ ...snapshot, metrics: { ...snapshot.metrics, sources: [{ appId: 'gathera', finance: { status: 'unavailable' } }] } });
  assert.equal(data.reportedReceipts, 123.45);
  assert.equal(data.trend[0].reportedReceipts, 123.45);
  assert.equal(data.trend[1].reportedReceipts, null);
  assert.equal(data.receiptReportingApps, 1);
  assert.equal(data.apps[0].receiptCoverage, 1);
});
