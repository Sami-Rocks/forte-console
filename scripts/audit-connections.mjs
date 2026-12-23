// Owner terminal: exercises actual production services without printing secrets,
// personal data, individual payments, or full response bodies.
import { execFileSync } from 'node:child_process';
const project = 'forte-551c2', region = 'europe-west2';
const cloud = args => execFileSync('gcloud', [...args, '--project='+project, '--quiet'], {
  encoding:'utf8', stdio:['ignore','pipe','inherit'],
}).trim();
const service = name => JSON.parse(cloud(['run','services','describe',name,'--region='+region,'--format=json(status.url,status.latestReadyRevisionName,status.traffic)'])).status;
const backend = service('forte-backend'), consoleService = service('forte-console');
for (const [name, details] of [['Backend',backend], ['Console',consoleService]]) {
  console.log(name+':', details.latestReadyRevisionName, 'traffic:', details.traffic.map(t=>t.revisionName+' '+(t.percent||0)+'%').join(', '));
}
const https = value => {
  const url = new URL(value);
  if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash) throw new Error('Invalid service URL');
  return url;
};
const backendUrl = https(backend.url), consoleUrl = https(consoleService.url);
const request = (base,path,headers={}) => fetch(new URL(path,base),{headers,redirect:'error',signal:AbortSignal.timeout(45_000)});
const token=cloud(['secrets','versions','access','latest','--secret=forte-reporting-token']);
if (!token) throw new Error('Missing Forte reporting credential');
let failed=false;
function check(label, pass) {
  console.log(pass?'PASS':'FAIL',label);
  if (!pass) failed=true;
}
const unauthorized=await request(backendUrl,'/api/v1/overview?days=7',{authorization:'Bearer invalid'});
check('Backend rejects invalid credentials',unauthorized.status===401);
await unauthorized.body?.cancel();
const unauthConsole=await request(consoleUrl,'/api/console/overview?days=7');
check('Console protects reporting without a session',unauthConsole.status===401);
await unauthConsole.body?.cancel();
const session=await request(consoleUrl,'/api/auth/session');
const sessionBody=session.ok?await session.json():null;
check('Console public session check is unauthenticated',session.status===200 && sessionBody?.authenticated===false);
for (const days of [7,30,90]) {
  const response=await request(backendUrl,'/api/v1/overview?days='+days,{authorization:'Bearer '+token});
  check('Authenticated '+days+'-day report',response.ok);
  if (!response.ok) { await response.body?.cancel(); continue; }
  const body=await response.json();
  if (!Array.isArray(body.metrics?.sources)) {check('Product reporting schema present',false); continue;}
  for (const app of body.metrics.sources) {
    const health=body.uptime?.apps?.find(item=>item.id===app.appId)?.status;
    console.log(app.appId, 'health='+health);
    if (health!=='operational') failed=true;
    for (const kind of ['activity','finance']) {
      const report=app[kind];
      if (kind==='finance' && app.appId==='relay' && report.status==='unsupported') {
        console.log('  finance: not applicable'); continue;
      }
      if (report.status!=='connected') {console.log('  '+kind+': '+report.status+' '+(report.reason||''));failed=true;continue;}
      check(app.appId+' '+kind+' daily coverage',report.rows.length===days);
      const unavailable=report.metrics.filter(m=>m.total==null).map(m=>m.key);
      if (unavailable.length) console.log('  unavailable metrics:',unavailable.join(', '));
      for (const metric of report.metrics) {
        const known=report.rows.map(row=>row[metric.key]).filter(v=>v!=null);
        const sum=known.length?known.reduce((total,v)=>total+v,0):null;
        if (metric.total!==sum || metric.coverageDays!==known.length) check(app.appId+' '+metric.key+' aggregate reconciliation',false);
      }
    }
  }
}
console.log(failed?'Audit has outstanding checks.':'All configured report and auth checks passed.');
process.exitCode=failed?1:0;
