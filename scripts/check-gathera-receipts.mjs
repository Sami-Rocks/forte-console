// Run in an authorized Forte owner terminal. Prints only aggregate amounts,
// never the reporting token or individual purchase records.
import { execFileSync } from 'node:child_process';
const days = process.argv[2] || '30';
if (!['7','30','90'].includes(days)) throw new Error('Choose a 7, 30 or 90 day window');
const token = execFileSync('gcloud', ['secrets','versions','access','latest','--secret=forte-reporting-token','--project=forte-551c2'], {encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
if (!token) throw new Error('Forte reporting credential unavailable');
const url = new URL('https://forte-backend-436954285663.europe-west2.run.app/api/v1/overview');
url.searchParams.set('days',days);
url.searchParams.set('app','gathera');
const response = await fetch(url,{headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(45_000)});
if (!response.ok) throw new Error('Forte reporting HTTP '+response.status);
const body = await response.json();
const report = body.metrics?.sources?.find(source=>source.appId==='gathera')?.finance;
if (report?.status !== 'connected') throw new Error('Gathera finance '+(report?.status || 'report missing'));
const metric=report.metrics.find(m=>m.key==='gross_payments_collected');
if (!metric || metric.total == null) throw new Error('Verified SMS purchase receipts unavailable');
console.log('Gathera SMS payments (gross): GHS '+(metric.total/100).toFixed(2));
console.log('Reported days:',metric.coverageDays+'/'+days);
for (const row of report.rows) {
  if (Number.isSafeInteger(row.gross_payments_collected) && row.gross_payments_collected>0) console.log(row.date, 'GHS '+(row.gross_payments_collected/100).toFixed(2));
}
