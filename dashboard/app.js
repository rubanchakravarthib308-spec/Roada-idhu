'use strict';
const by=id=>document.getElementById(id), set=(id,v)=>{by(id).textContent=v??'—'}, fmt=n=>Number(n).toLocaleString('en-IN'), rupee=n=>n===null?'—':'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const filters=()=>{const q=new URLSearchParams();for(const [k,id] of [['from','from'],['to','to'],['vehicleClass','vehicle'],['fuel','fuel']])if(by(id).value)q.set(k,by(id).value);return q};
async function api(path,body){
 const opts=body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)};
 const r=await fetch(path,opts);const data=await r.json();if(!r.ok){let e=Error(data.error||'Request failed');e.status=r.status;throw e}return data;
}
function displaySession(s){by('login').hidden=s.authenticated;by('app').hidden=!s.authenticated;by('logout').hidden=!s.authenticated;set('mode',s.demo?'Synthetic demo':s.mode==='manual'?'Manual local files':'Local dashboard');by('demo-banner').hidden=!s.demo&&s.mode!=='manual';by('demo-banner').textContent=s.demo?'SYNTHETIC DEMO — Entirely fabricated sample locations and expenses. No real tester data.':'MANUAL IMPORT — One local source, not a count of independent testers. No remote upload.';by('purge').hidden=s.mode==='manual'||s.demo;if(!s.authenticated&&(s.demo||s.mode==='manual'))by('email').value=s.demo?'owner-demo':'owner-local'}
function rows(id,data){const el=by(id);el.replaceChildren();if(!data.length)data=[['No observations','—']];for(const values of data){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v??'—';tr.appendChild(td)}el.appendChild(tr)}}
function list(id,obj){const el=by(id);el.replaceChildren();const entries=Object.entries(obj);if(!entries.length){el.textContent='No observations';return}for(const [key,count] of entries){const row=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong');name.textContent=key;value.textContent=fmt(count);row.append(name,value);el.append(row)}}
function bars(id,obj,total){const el=by(id);el.replaceChildren();for(const [key,count] of Object.entries(obj)){const row=document.createElement('div');row.className='barrow';const label=document.createElement('span');label.textContent=key;const bar=document.createElement('progress');bar.max=Math.max(1,total);bar.value=count;bar.setAttribute('aria-label',key);const n=document.createElement('strong');n.textContent=fmt(count);row.append(label,bar,n);el.appendChild(row)}}
const ns='http://www.w3.org/2000/svg';function svg(tag,attrs,text){const x=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>x.setAttribute(k,String(v)));if(text!==undefined)x.textContent=text;return x}
function map(points){
 const el=by('map');el.replaceChildren();for(let i=30;i<640;i+=40)el.append(svg('line',{x1:i,x2:i,y1:0,y2:330,stroke:'#d3e5df','stroke-width':1}));for(let i=25;i<330;i+=40)el.append(svg('line',{x1:0,x2:640,y1:i,y2:i,stroke:'#d3e5df','stroke-width':1}));
 if(!points.length){el.append(svg('text',{x:320,y:165,'text-anchor':'middle',fill:'#486e67','font-size':16},'No consented locations'));return}
 const lats=points.map(p=>p.lat),lons=points.map(p=>p.lon),a=Math.min(...lats),b=Math.max(...lats),c=Math.min(...lons),d=Math.max(...lons);
 for(const p of points){const x=d===c?320:35+(p.lon-c)/(d-c)*570,y=b===a?165:295-(p.lat-a)/(b-a)*260;
  const marker=svg('circle',{cx:x,cy:y,r:Math.min(18,5+Math.sqrt(p.candidateCount)*3),fill:p.repeatedRoadCandidate?'#087aaf':'#dd9221','fill-opacity':'.83',stroke:'#fff','stroke-width':2});
  marker.append(svg('title',{},p.candidateCount+' candidate(s), '+p.distinctTrips+' observed pass(es), '+p.distinctTesters+' tester(s); ±'+p.accuracyM+'m coarse group'));el.append(marker)
 }
 el.append(svg('text',{x:14,y:17,fill:'#476e67','font-size':10},'Relative GPS position · north up'));
}
function render(s){
 set('rides',fmt(s.rides));set('participants',(s.mode==='manual'?'Local source':fmt(s.testers)+' distinct testers')+' · '+(s.vehicles?fmt(s.vehicles)+' vehicle IDs':'vehicle count unavailable'));
 set('events',fmt(s.candidateEvents));set('distance',fmt(s.distanceKm)+' km · '+(s.eventsPerKm===null?'—':fmt(s.eventsPerKm))+' events/km'+(s.candidateEpisodes!==null?' · '+s.candidateEpisodes+' grouped episodes ('+s.episodeRides+' rides)':''));
 set('value',rupee(s.illustrativeTotal));set('expense',rupee(s.reportedExpense));
 set('coverage',s.locationCoverage===null?'No GPS evidence':s.locationCoverage+'% events with location');
 set('quality','Mean reported GPS accuracy: '+(s.gpsAccuracyMeanM??'—')+' m · Mean impact speed: '+(s.gpsSpeedMeanKmh??'—')+' km/h · Observer-confirmed: '+s.confirmed);
 bars('severity',s.bands,s.candidateEvents);bars('causes',s.causes,s.candidateEvents);map(s.clusters);
 rows('clusters',s.clusters.slice(0,100).map(c=>[c.lat.toFixed(4)+', '+c.lon.toFixed(4),c.candidateCount,c.roadLike,c.distinctTrips,c.distinctTesters,c.repeatedRoadCandidate?'Repeat candidate':'Unverified']));
 list('categories',s.categories);list('stops',s.stopReasons);set('downtime','Reported stopped time: '+fmt(s.stopMinutes)+' min · '+fmt(s.expenseCount)+' expense entries');
 rows('daily',s.daily.map(d=>[d.day,fmt(d.rides),fmt(d.impacts),fmt(d.km)]));
 set('notice',s.lastSync?(s.mode==='manual'?'Last imported: ':'Last received: ')+new Date(s.lastSync).toLocaleString()+' · '+s.clusterCount+' coarse location groups':'No matching consented observations');
}
async function refresh(){const btn=by('refresh');btn.disabled=true;set('notice','Loading…');try{render(await api('/api/summary?'+filters()))}catch(e){set('notice',e.message);if(e.status===401)displaySession(await api('/api/session'))}finally{btn.disabled=false}}
by('login-form').addEventListener('submit',async e=>{e.preventDefault();set('login-error','');const pw=by('password');try{displaySession(await api('/api/login',{email:by('email').value,password:pw.value}));await refresh()}catch(e){set('login-error',e.message)}finally{pw.value=''}});
by('logout').addEventListener('click',async()=>{try{await api('/api/logout',{});by('app').hidden=true;displaySession(await api('/api/session'));document.querySelectorAll('#app tbody,#app .list,#app svg').forEach(n=>n.replaceChildren())}catch(e){set('notice',e.message)}});
by('filters').addEventListener('submit',e=>{e.preventDefault();refresh()});by('refresh').addEventListener('click',refresh);
by('export').addEventListener('click',()=>{location.assign('/api/export?'+filters())});
by('purge').addEventListener('click',async()=>{try{const r=await api('/api/purge',{});await refresh();set('notice','Removed '+r.deleted+' expired reports.')}catch(e){set('notice',e.message)}});
(async()=>{try{const s=await api('/api/session');displaySession(s);if(s.authenticated)await refresh()}catch(e){by('login').hidden=false;set('login-error',e.message)}})();

