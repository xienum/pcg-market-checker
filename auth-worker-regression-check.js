import fs from 'node:fs';
import assert from 'node:assert/strict';

const worker=fs.readFileSync(new URL('./auth-worker/src/index.js',import.meta.url),'utf8');
const migration=fs.readFileSync(new URL('./auth-worker/migrations/0001_init.sql',import.meta.url),'utf8');
const config=JSON.parse(fs.readFileSync(new URL('./auth-worker/wrangler.jsonc',import.meta.url),'utf8'));
const auth=fs.readFileSync(new URL('./auth.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');

const checks=[
 ['Worker health endpoint exists',worker.includes("u.pathname==='/health'")],
 ['OTP request endpoint exists',worker.includes("u.pathname==='/auth/request-code'")],
 ['OTP verify endpoint exists',worker.includes("u.pathname==='/auth/verify-code'")],
 ['OTP expires after five minutes',worker.includes('now+300')],
 ['OTP resend throttling exists',worker.includes('now-prev.created_at<30')],
 ['OTP attempt limit exists',worker.includes('row.attempts>=5')],
 ['OTP is single-use',worker.includes('used_at')],
 ['Session expiry is twelve hours',worker.includes('now+43200')],
 ['Session lookup uses D1',worker.includes('FROM sessions WHERE token_hash=?')],
 ['Market data API requires authentication',worker.includes("u.pathname==='/api/data'")&&worker.includes("if(!await auth(r,e))")],
 ['Internal data API requires ingest token',worker.includes('e.INGEST_TOKEN')],
 ['D1 binding is configured',config.d1_databases?.some(x=>x.binding==='DB'&&x.database_name==='pcg-market-auth')],
 ['OTP table migration exists',migration.includes('CREATE TABLE IF NOT EXISTS otp_codes')],
 ['Session table migration exists',migration.includes('CREATE TABLE IF NOT EXISTS sessions')],
 ['Market data table migration exists',migration.includes('CREATE TABLE IF NOT EXISTS market_data')],
 ['Frontend requests Discord OTP',auth.includes('/auth/request-code')],
 ['Frontend verifies OTP',auth.includes('/auth/verify-code')],
 ['Frontend reads data through authenticated API',app.includes("window.PCG_AUTH.api('/api/data')")],
 ['Login overlay is visible before authentication',/<div id="pcgAuthLock">/.test(html)],
 ['Legacy client-side PIN is removed',!html.includes('pcgPinLock')&&!html.includes('827d5449d1f191275051481e75c4ce10e930a64b5585a546363c340d63347089')],
 ['Main page loads auth.js before app.js',html.indexOf('auth.js')>=0&&html.indexOf('auth.js')<html.indexOf('app.js')]
];
const failed=checks.filter(([,ok])=>!ok);
for(const [name,ok] of checks) console.log((ok?'PASS ':'FAIL ')+name);
if(failed.length) throw new Error('Authentication regression checks failed: '+failed.map(x=>x[0]).join(', '));
console.log('AUTHENTICATION REGRESSION CHECKS PASS '+checks.length+'/'+checks.length);
