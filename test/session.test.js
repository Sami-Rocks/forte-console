import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createSessionAuth } from '../server/session.js';

const env = { CONSOLE_USERNAME:'admin', CONSOLE_PASSWORD:'p'.repeat(24), CONSOLE_SESSION_SECRET:'s'.repeat(32), FORTE_REPORTING_TOKEN:'r'.repeat(32) };
function response() { return { writeHead(status, headers) {this.status=status;this.headers=headers;}, end(value) {this.body=JSON.parse(value);} }; }
async function request(auth, path, method, data, headers = {}) {
  const req = Readable.from(data ? [JSON.stringify(data)] : []);
  Object.assign(req,{url:'/api/auth/'+path,method,headers:{host:'console.example',origin:'https://console.example','content-type':'application/json',...headers}});
  const res=response(); await auth.handle(req,res); return res;
}
test('auth rejects configuration gaps and unauthenticated API requests', () => {
  const absent=createSessionAuth({}); assert.equal(absent.configured,false);
  const res=response(); assert.equal(absent.require({headers:{}},res),false); assert.equal(res.status,503);
  const auth=createSessionAuth(env); const noSession=response();
  assert.equal(auth.require({headers:{}},noSession),false); assert.equal(noSession.status,401);
  assert.equal(createSessionAuth({...env,CONSOLE_PASSWORD:env.FORTE_REPORTING_TOKEN}).configured,false);
});
test('sign-in validates origin and password, issues secure expiring cookie, handles logout', async () => {
  let now=Date.now();
  const auth=createSessionAuth(env,{clock:()=>now});
  const data={username:env.CONSOLE_USERNAME,password:env.CONSOLE_PASSWORD};
  assert.equal((await request(auth,'login','POST',data,{origin:'https://evil.example'})).status,403);
  assert.equal((await request(auth,'login','POST',{...data,password:'wrong'})).status,401);
  const login=await request(auth,'login','POST',data);
  assert.equal(login.status,200); assert.match(login.headers['set-cookie'], /HttpOnly; SameSite=Strict; Max-Age=28800; Secure/);
  assert.ok(!JSON.stringify(login).includes(env.CONSOLE_PASSWORD));
  const cookie=login.headers['set-cookie'].split(';')[0];
  assert.equal(auth.authenticated({headers:{cookie}}),true);
  assert.equal(auth.authenticated({headers:{cookie:cookie+'x'}}),false);
  assert.equal((await request(auth,'session','GET',null,{cookie})).body.authenticated,true);
  const logout=await request(auth,'logout','POST',null,{cookie});
  assert.match(logout.headers['set-cookie'], /Max-Age=0/);
  now += 8*60*60*1000+1000;
  assert.equal(auth.authenticated({headers:{cookie}}),false);
});
test('repeated wrong passwords are throttled', async () => {
  const auth=createSessionAuth(env);
  for(let i=0;i<20;i++) assert.equal((await request(auth,'login','POST',{username:'admin',password:'bad'})).status,401);
  assert.equal((await request(auth,'login','POST',{username:'admin',password:'bad'})).status,429);
});
