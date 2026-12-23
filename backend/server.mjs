// Node 24+: local-only loopback dashboard, synthetic demo OR manually supplied redacted files.
// No outgoing network requests, no automated collection, no remote provider integration.
import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {aggregate,aggregateExport,demoReports,manualRows} from './aggregate.mjs';
const root=new URL('../dashboard/',import.meta.url);
const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
function json(res,status,obj){res.writeHead(status,{'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
async function readBody(req){let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>8192)throw Error('Request too large');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
function same(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb)}
function parseFilters(url){const from=url.searchParams.get('from')||undefined,to=url.searchParams.get('to')||undefined,vehicleClass=url.searchParams.get('vehicleClass')||undefined,fuel=url.searchParams.get('fuel')||undefined;
 for(const d of [from,to])if(d&&!/^\d{4}-\d{2}-\d{2}$/.test(d))throw Error('Invalid date');
 if(from&&to&&from>to)throw Error('Invalid date range');
 for(const v of [vehicleClass,fuel])if(v&&!/^[a-z0-9-]{1,32}$/.test(v))throw Error('Invalid filter');
 return{from,to,vehicleClass,fuel}
}
export function demoProvider({password,rows=demoReports()}){
 return{demo:true,mode:'demo',login:async(email,pw)=>{if(email!=='owner-demo'||!same(password,pw))throw Error('Unauthorized');return {}},rows:async()=>rows,purge:async()=>0,logout:async()=>{}};
}
export function manualProvider({password,rows}){
 return{demo:false,mode:'manual',login:async(email,pw)=>{if(email!=='owner-local'||!same(password,pw))throw Error('Unauthorized');return {}},rows:async()=>rows,purge:async()=>0,logout:async()=>{}};
}
export function createServer(provider){
 const sessions=new Map();let recentFailures=[];
 return http.createServer(async(req,res)=>{
  res.setHeader('cache-control','private, no-store');
  res.setHeader('x-content-type-options','nosniff');
  res.setHeader('referrer-policy','no-referrer');
  res.setHeader('content-security-policy',"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  const host=req.headers.host??'';
  if(!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)){json(res,403,{error:'Loopback only'});return}
  if(req.headers.origin&&req.headers.origin!=='http://'+host){json(res,403,{error:'Invalid origin'});return}
  const url=new URL(req.url,'http://'+host),method=req.method;
  const sid=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('roada_owner='))?.slice(12);
  let session=sid?sessions.get(sid):undefined;
  if(session&&Date.now()>session.end){sessions.delete(sid);session=undefined}
  try{
   if(method==='GET'&&url.pathname in assets){const [file,mime]=assets[url.pathname];res.writeHead(200,{'content-type':mime});res.end(await readFile(new URL(file,root)));return}
   if(method==='GET'&&url.pathname==='/api/session'){json(res,200,{demo:provider.demo,mode:provider.mode,authenticated:!!session});return}
   if(method==='POST'&&url.pathname==='/api/login'){
    recentFailures=recentFailures.filter(x=>Date.now()-x<60_000);
    if(recentFailures.length>=8){json(res,429,{error:'Try again in a minute'});return}
    const body=await readBody(req);if(!body||typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>254||body.password.length>256){json(res,400,{error:'Invalid login'});return}
    try{const p=await provider.login(body.email,body.password);const token=randomBytes(32).toString('hex');if(sid)sessions.delete(sid);sessions.set(token,{p,end:Date.now()+3600_000});res.setHeader('set-cookie','roada_owner='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600');json(res,200,{authenticated:true,demo:provider.demo,mode:provider.mode})}
    catch{recentFailures.push(Date.now());json(res,401,{error:'Owner sign-in rejected'})}return
   }
   if(!session){json(res,401,{error:'Owner sign-in required'});return}
   if(method==='GET'&&url.pathname==='/api/summary'){
    const filters=parseFilters(url);json(res,200,{...aggregate(await provider.rows(session.p,filters),filters,provider.demo),mode:provider.mode});return
   }
   if(method==='GET'&&url.pathname==='/api/export'){
    const filters=parseFilters(url),summary=aggregate(await provider.rows(session.p,filters),filters,provider.demo);
    res.setHeader('content-disposition','attachment; filename="roada-beta-summary.json"');json(res,200,aggregateExport(summary));return
   }
   if(method==='POST'&&url.pathname==='/api/purge'){json(res,200,{deleted:await provider.purge(session.p)});return}
   if(method==='POST'&&url.pathname==='/api/logout'){sessions.delete(sid);res.setHeader('set-cookie','roada_owner=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');await provider.logout(session.p);json(res,200,{authenticated:false});return}
   json(res,404,{error:'Not found'})
  }catch(e){json(res,400,{error:'Unable to complete request. Check connection and filters.'})}
 })
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const demo=process.argv.includes('--demo'),manual=process.argv.includes('--manual');if(Number(demo)+Number(manual)!==1){console.error('Use --demo OR --manual <report.json> ...');process.exit(1)}
 const port=Number(process.env.PORT??8787);const password=demo||manual?randomBytes(16).toString('hex'):undefined;
 let provider;
 if(demo)provider=demoProvider({password});else if(manual){
  const paths=process.argv.slice(process.argv.indexOf('--manual')+1);if(!paths.length||paths.length>100){console.error('Supply 1–100 owner-exported beta JSON files');process.exit(1)}
  const values=[];for(const path of paths){const raw=await readFile(path);if(raw.length>262144)throw Error('Manual file too large');values.push(JSON.parse(raw.toString('utf8')))}
  provider=manualProvider({password,rows:manualRows(values)});
 }
 createServer(provider).listen(port,'127.0.0.1',()=>{console.log('Private ROADA dashboard http://127.0.0.1:'+port);if(demo)console.log('Synthetic demo only. Username owner-demo; temporary password '+password);if(manual)console.log('Local files only; no remote sync. Username owner-local; temporary password '+password)})
}

