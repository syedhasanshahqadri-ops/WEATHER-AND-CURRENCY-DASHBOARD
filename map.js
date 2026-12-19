here/* ================= SkyRate : map.js =================
   Navigate screen. Leaflet map, OSRM routing, live GPS position and speed,
   traffic (estimate, or live with an optional TomTom key), spoken guidance in
   English or Urdu, and voice commands. Plain JavaScript, no build step.
   Uses helpers from script.js: $, $$, store, toast, isDark. */
(()=>{
'use strict';
const root=document.getElementById('v-map');
if(!root)return;
if(!window.L){
  window.NavMap={show(){const m=document.getElementById('mapwrap');if(m)m.innerHTML='<div class="err"><h2>The map could not load</h2><p class="mu">Reload the page while you are online.</p></div>'},hide(){}};
  return;
}

/* ---------- Small helpers ---------- */
const D2R=Math.PI/180,ER=6371008.8;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hav=(a,b)=>{const dl=(b[0]-a[0])*D2R,dn=(b[1]-a[1])*D2R,h=Math.sin(dl/2)**2+Math.cos(a[0]*D2R)*Math.cos(b[0]*D2R)*Math.sin(dn/2)**2;return 2*ER*Math.asin(Math.min(1,Math.sqrt(h)))};
const bearing=(a,b)=>{const y=Math.sin((b[1]-a[1])*D2R)*Math.cos(b[0]*D2R),x=Math.cos(a[0]*D2R)*Math.sin(b[0]*D2R)-Math.sin(a[0]*D2R)*Math.cos(b[0]*D2R)*Math.cos((b[1]-a[1])*D2R);return (Math.atan2(y,x)/D2R+360)%360};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const S={
  vg:store.get('mvg',true),vl:store.get('mvl','en'),un:store.get('mun','km'),
  tf:store.get('mtf',false),sat:store.get('msat',false),mode:store.get('mmode','car'),key:store.get('mkey','')
};
const save=()=>{store.set('mvg',S.vg);store.set('mvl',S.vl);store.set('mun',S.un);store.set('mtf',S.tf);store.set('msat',S.sat);store.set('mmode',S.mode);store.set('mkey',S.key)};

/* ---------- Icons (no emojis) ---------- */
const IC={
  loc:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/><circle cx="12" cy="12" r="7"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  vol:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m17 9 4 6m0-6-4 6"/>',
  traffic:'<rect x="8" y="3" width="8" height="18" rx="3"/><circle cx="12" cy="8" r="1.100"/><circle cx="12" cy="12" r="1.100"/><circle cx="12" cy="16" r="1.100"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  swap:'<path d="M7 4v16M7 4 3.500 7.500M7 4l3.500 3.500M17 20V4M17 20l-3.500-3.500M17 20l3.500-3.500"/>',
  center:'<path d="M12 3 5 20l7-4 7 4z"/>',
  gps:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/><circle cx="12" cy="12" r="7"/>'
};
const ico=(n,c='i')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const MI={
  'straight':'<path d="M12 20V5M6.500 10.500 12 5l5.500 5.500"/>',
  'left':'<path d="M18 20v-5a4 4 0 0 0-4-4H6M10 7l-4 4 4 4"/>',
  'right':'<path d="M6 20v-5a4 4 0 0 1 4-4h8M14 7l4 4-4 4"/>',
  'slight left':'<path d="M16 20v-6L9 7M9 13V7h6"/>',
  'slight right':'<path d="M8 20v-6l7-7M15 13V7H9"/>',
  'sharp left':'<path d="M17 21v-9a5 5 0 0 0-5-5 5 5 0 0 0-5 5v3M4 12l3 3.500 3-3.500"/>',
  'sharp right':'<path d="M7 21v-9a5 5 0 0 1 5-5 5 5 0 0 1 5 5v3M20 12l-3 3.500-3-3.500"/>',
  'uturn':'<path d="M8 21V9a4 4 0 0 1 8 0v7M12.500 12.500 16 16l3.500-3.500"/>',
  'roundabout':'<circle cx="12" cy="15" r="4"/><path d="M12 21v-2M12 11V3M9 6l3-3 3 3"/>',
  'merge':'<path d="M7 21c0-6 5-7 5-12M17 21c0-6-5-7-5-12M9 12l3-3 3 3"/>',
  'arrive':'<path d="M12 21s-6-5.500-6-11a6 6 0 0 1 12 0c0 5.500-6 11-6 11z"/><circle cx="12" cy="10" r="2.200"/>'
};
function iconFor(s){
  const m=s.mod||'',t=s.type;
  if(t==='arrive')return'arrive';
  if(/roundabout|rotary/.test(t))return'roundabout';
  if(m==='uturn')return'uturn';
  if(MI[m])return m;
  if(t==='merge')return'merge';
  return'straight';
}
const turnSvg=(s,c='mt')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${MI[iconFor(s)]}</svg>`;

/* ---------- Units and formatting ---------- */
function fmtDist(m,un){
  if(un==='mi'){const mi=m/1609.344;if(m<160)return{v:Math.max(50,Math.round(m*3.28084/50)*50),u:'ft'};return{v:mi<10?(Math.round(mi*10)/10):Math.round(mi),u:'mi'}}
  if(m<1000)return{v:m<100?Math.max(10,Math.round(m/10)*10):Math.round(m/50)*50,u:'m'};
  const k=m/1000;return{v:k<10?Math.round(k*10)/10:Math.round(k),u:'km'};
}
const distTxt=(m,un)=>{const d=fmtDist(m,un);return d.v+' '+d.u};
function fmtDur(s){s=Math.max(0,Math.round(s/60));if(s<1)return'1 min';if(s<60)return s+' min';const h=Math.floor(s/60),m=s%60;return h+' h'+(m?' '+m+' min':'')}
const clockAt=sec=>new Date(Date.now()+sec*1000).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
function spokenDist(m,L,un){
  if(un==='mi'){
    const mi=m/1609.344;
    if(m<160){const ft=Math.max(50,Math.round(m*3.28084/50)*50);return L==='ur'?ft+' فٹ':ft+' feet'}
    const v=mi<10?Math.round(mi*10)/10:Math.round(mi);return L==='ur'?v+' میل':v+' '+(v===1?'mile':'miles');
  }
  if(m<1000){const n=m<100?Math.max(10,Math.round(m/10)*10):Math.round(m/50)*50;return L==='ur'?n+' میٹر':n+' meters'}
  const k=m<10000?Math.round(m/100)/10:Math.round(m/1000);return L==='ur'?k+' کلومیٹر':k+' '+(k===1?'kilometer':'kilometers');
}
function spokenDur(s,L){
  const mn=Math.max(1,Math.round(s/60));
  if(mn<60)return L==='ur'?mn+' منٹ':mn+(mn===1?' minute':' minutes');
  const h=Math.floor(mn/60),m=mn%60;
  return L==='ur'?h+' گھنٹے'+(m?' '+m+' منٹ':''):h+(h===1?' hour':' hours')+(m?' '+m+(m===1?' minute':' minutes'):'');
}

/* ---------- Turn instructions: English and Urdu ---------- */
const DIRE=['north','northeast','east','southeast','south','southwest','west','northwest'];
const DIRU=['شمال','شمال مشرق','مشرق','جنوب مشرق','جنوب','جنوب مغرب','مغرب','شمال مغرب'];
const ORDE=['','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
const ORDU=['','پہلا','دوسرا','تیسرا','چوتھا','پانچواں','چھٹا','ساتواں','آٹھواں','نواں','دسواں'];
const sideOf=m=>/left/.test(m)?'left':/right/.test(m)?'right':'';
function partsEn(s){
  const m=s.mod||'',r=s.name||s.ref||'',sd=sideOf(m),t=s.type;
  const turn=()=>m==='uturn'?'Make a U-turn':m==='slight left'?'Bear left':m==='slight right'?'Bear right':m==='sharp left'?'Turn sharp left':m==='sharp right'?'Turn sharp right':m==='left'?'Turn left':m==='right'?'Turn right':'Continue straight';
  const lc=x=>x.charAt(0).toLowerCase()+x.slice(1);
  if(t==='depart')return{v:'Head '+DIRE[Math.round((s.brg||0)/45)%8],p:'on',r};
  if(t==='arrive')return{v:'Arrive at your destination'+(sd?', on your '+sd:''),p:'',r:''};
  if(t==='roundabout'||t==='rotary')return{v:s.exit?'At the roundabout, take the '+(ORDE[s.exit]||s.exit+'th')+' exit':'Enter the roundabout',p:'onto',r};
  if(t==='roundabout turn')return{v:'At the roundabout, '+lc(turn()),p:'onto',r};
  if(t==='exit roundabout'||t==='exit rotary')return{v:'Exit the roundabout',p:'onto',r};
  if(t==='merge')return{v:'Merge'+(sd?' '+sd:''),p:'onto',r};
  if(t==='on ramp')return{v:'Take the ramp'+(sd?' on the '+sd:''),p:'onto',r};
  if(t==='off ramp')return{v:'Take the exit'+(sd?' on the '+sd:''),p:'onto',r};
  if(t==='fork')return{v:'Keep '+(sd||'straight')+' at the fork',p:'onto',r};
  if(t==='end of road')return{v:'At the end of the road, '+lc(turn()),p:'onto',r};
  if(t==='new name'||t==='continue')return{v:m&&m!=='straight'?turn():'Continue straight',p:'onto',r};
  return{v:turn(),p:'onto',r};
}
function partsUr(s){
  const m=s.mod||'',r=s.name||s.ref||'',sd=sideOf(m),t=s.type,SD=sd==='left'?'بائیں':'دائیں';
  const turn=()=>m==='uturn'?'یو ٹرن لیں':m==='slight left'?'ہلکا سا بائیں مڑیں':m==='slight right'?'ہلکا سا دائیں مڑیں':m==='sharp left'?'تیزی سے بائیں مڑیں':m==='sharp right'?'تیزی سے دائیں مڑیں':m==='left'?'بائیں مڑیں':m==='right'?'دائیں مڑیں':'سیدھا چلتے رہیں';
  if(t==='depart')return{v:DIRU[Math.round((s.brg||0)/45)%8]+' کی طرف روانہ ہوں',p:'',r};
  if(t==='arrive')return{v:'آپ اپنی منزل پر پہنچ جائیں گے'+(sd?'، منزل آپ کے '+SD+' ہاتھ پر ہوگی':''),p:'',r:''};
  if(t==='roundabout'||t==='rotary')return{v:s.exit?'چوراہے سے '+(ORDU[s.exit]||s.exit+' نمبر')+' راستہ لیں':'چوراہے میں داخل ہوں',p:'',r};
  if(t==='roundabout turn')return{v:'چوراہے پر '+turn(),p:'',r};
  if(t==='exit roundabout'||t==='exit rotary')return{v:'چوراہے سے باہر نکلیں',p:'',r};
  if(t==='merge')return{v:'سڑک میں شامل ہوں',p:'',r};
  if(t==='on ramp')return{v:'ریمپ لیں',p:'',r};
  if(t==='off ramp')return{v:'باہر نکلنے کا راستہ لیں',p:'',r};
  if(t==='fork')return{v:(sd?SD+' طرف':'سیدھے')+' رہیں',p:'',r};
  if(t==='end of road')return{v:'سڑک کے آخر پر '+turn(),p:'',r};
  if(t==='new name'||t==='continue')return{v:m&&m!=='straight'?turn():'سیدھا چلتے رہیں',p:'',r};
  return{v:turn(),p:'',r};
}
const parts=(s,L)=>L==='ur'?partsUr(s):partsEn(s);
function phrase(s,L){
  const q=parts(s,L);
  if(L==='ur')return(q.r?q.r+' پر ':'')+q.v;
  return q.v+(q.r?' '+q.p+' '+q.r:'');
}
function announce(s,dist,final,L,un){
  const t=phrase(s,L);
  if(final)return t;
  const d=spokenDist(dist,L,un);
  return L==='ur'?d+' بعد، '+t:'In '+d+', '+t.charAt(0).toLowerCase()+t.slice(1);
}
const STR={
  en:{start:'Starting navigation.',reroute:'Rerouting.',arrived:'You have arrived at your destination.',noroute:'I could not find a route.',found:'Route found.',sayStart:'Say start navigation to begin.',
      eta:(t,d)=>'You will arrive in '+t+'. '+d+' to go.',far:d=>d+' to go.',spd:d=>'You are driving at '+d+'.',lim:d=>'The speed limit here is '+d+'.',
      road:n=>'You are on '+n+'.',noloc:'I cannot see your location yet.',muted:'Voice guidance is off.',unmuted:'Voice guidance is on.',
      trafficL:'Traffic is light on your route.',trafficM:'Traffic is moderate on your route.',trafficH:'Traffic is heavy on your route.',noroute2:'There is no active route.',
      heard:'Sorry, I did not understand that.',nf:q=>'I could not find '+q+'.'},
  ur:{start:'نیویگیشن شروع ہو رہی ہے۔',reroute:'راستہ دوبارہ تلاش کیا جا رہا ہے۔',arrived:'آپ اپنی منزل پر پہنچ گئے ہیں۔',noroute:'کوئی راستہ نہیں ملا۔',found:'راستہ مل گیا ہے۔',sayStart:'شروع کرنے کے لیے کہیں، شروع کرو۔',
      eta:(t,d)=>'آپ '+t+' میں پہنچ جائیں گے۔ '+d+' باقی ہے۔',far:d=>d+' باقی ہے۔',spd:d=>'آپ کی رفتار '+d+' ہے۔',lim:d=>'یہاں رفتار کی حد '+d+' ہے۔',
      road:n=>'آپ '+n+' پر ہیں۔',noloc:'ابھی آپ کی لوکیشن نہیں ملی۔',muted:'آواز والی رہنمائی بند ہے۔',unmuted:'آواز والی رہنمائی چالو ہے۔',
      trafficL:'آپ کے راستے پر ٹریفک کم ہے۔',trafficM:'آپ کے راستے پر ٹریفک درمیانی ہے۔',trafficH:'آپ کے راستے پر ٹریفک زیادہ ہے۔',noroute2:'ابھی کوئی راستہ منتخب نہیں ہے۔',
      heard:'معاف کیجیے، سمجھ نہیں آیا۔',nf:q=>q+' نہیں ملا۔'}
};

/* ---------- Traffic ---------- */
/* Without a live data source this is a typical-traffic estimate by time of day. */
function trafficEst(d){
  const day=d.getDay(),h=d.getHours()+d.getMinutes()/60;
  let f=1;
  if(day>=1&&day<=5){
    if(h>=7.5&&h<10)f=1.35;else if(h>=10&&h<12)f=1.12;else if(h>=12&&h<14)f=1.15;else if(h>=14&&h<16.5)f=1.1;else if(h>=16.5&&h<20)f=1.4;else if(h>=20&&h<22)f=1.15;
    if(day===5&&h>=12.5&&h<14.5)f=Math.max(f,1.25);
  }else if(h>=11&&h<21)f=1.15;
  return{f};
}
const lvl=f=>f<1.15?['lt','Light traffic','trafficL']:f<1.4?['md','Moderate traffic','trafficM']:['hv','Heavy traffic','trafficH'];
const chip=tf=>{if(!tf||!tf.car)return'';const l=lvl(tf.f);return`<span class="tchip ${l[0]}">${l[1]} <em>${tf.live?'Live':'Estimated'}</em></span>`};

/* ---------- Route model ---------- */
function snap(R,p,hint,fwd){
  const P=R.pts,n=P.length;
  if(n<2)return{s:0,d:0,i:0,pt:P[0],brg:0};
  const kx=Math.cos(p[0]*D2R)*111320,ky=110540;
  const scan=(a,b)=>{
    let best={d:1e12,i:a,t:0};
    for(let i=a;i<b;i++){
      const x1=(P[i][1]-p[1])*kx,y1=(P[i][0]-p[0])*ky,x2=(P[i+1][1]-p[1])*kx,y2=(P[i+1][0]-p[0])*ky,dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy;
      let t=L2?-(x1*dx+y1*dy)/L2:0;t=t<0?0:t>1?1:t;
      const d=Math.hypot(x1+t*dx,y1+t*dy);
      if(d<best.d)best={d,i,t};
    }
    return best;
  };
  let b;
  if(fwd)b=scan(Math.max(0,hint-1),n-1);
  else{b=scan(Math.max(0,hint-3),Math.min(n-1,hint+300));if(b.d>80&&(hint>3||hint+300<n-1))b=scan(0,n-1)}
  const i=b.i,t=b.t,seg=R.cum[i+1]-R.cum[i];
  return{s:R.cum[i]+seg*t,d:b.d,i,pt:[P[i][0]+(P[i+1][0]-P[i][0])*t,P[i][1]+(P[i+1][1]-P[i][1])*t],brg:bearing(P[i],P[i+1])};
}
function pointAt(R,s){
  const c=R.cum;let lo=0,hi=c.length-1;
  if(s<=0)return R.pts[0];if(s>=R.len)return R.pts[hi];
  while(hi-lo>1){const m=(lo+hi)>>1;c[m]<=s?lo=m:hi=m}
  const f=(s-c[lo])/((c[hi]-c[lo])||1);
  return[R.pts[lo][0]+(R.pts[hi][0]-R.pts[lo][0])*f,R.pts[lo][1]+(R.pts[hi][1]-R.pts[lo][1])*f];
}
function buildRoute(r,mode){
  const pts=r.geometry.coordinates.map(c=>[c[1],c[0]]),cum=[0];
  for(let i=1;i<pts.length;i++)cum[i]=cum[i-1]+hav(pts[i-1],pts[i]);
  const raw=(r.legs||[]).reduce((a,l)=>a.concat(l.steps||[]),[]);
  const steps=raw.map(s=>({type:s.maneuver.type,mod:s.maneuver.modifier||'',name:s.name||'',ref:s.ref||'',exit:s.maneuver.exit,dist:s.distance,dur:s.duration,loc:[s.maneuver.location[1],s.maneuver.location[0]],brg:s.maneuver.bearing_after,s:0}));
  const R={mode,pts,cum,len:cum[cum.length-1],dur:r.duration,steps,via:(r.legs&&r.legs[0]&&r.legs[0].summary)||''};
  let hint=0,prev=0;
  steps.forEach((st,k)=>{
    if(k===0){st.s=0;return}
    if(st.type==='arrive'){st.s=R.len;return}
    const q=snap(R,st.loc,hint,true);st.s=Math.max(prev,q.s);prev=st.s;hint=q.i;
  });
  if(!steps.length)steps.push({type:'depart',mod:'',name:'',ref:'',dist:R.len,dur:R.dur,loc:pts[0],brg:0,s:0},{type:'arrive',mod:'',name:'',ref:'',dist:0,dur:0,loc:pts[pts.length-1],brg:0,s:R.len});
  return R;
}
function remain(R,s,j){
  const st=R.steps;let dur=0;
  for(let k=j+1;k<st.length;k++)dur+=st[k].dur;
  const a=st[j].s,b=j+1<st.length?st[j+1].s:R.len,frac=b>a?clamp((s-a)/(b-a),0,1):1;
  dur+=st[j].dur*(1-frac);
  return{dist:Math.max(0,R.len-s),dur};
}

/* ---------- Voice commands: text to action ---------- */
function parseCommand(raw){
  const t=(raw||'').toLowerCase().replace(/[.,!?]/g,' ').replace(/\s+/g,' ').trim();
  if(!t)return null;
  let m;
  /* Urdu (script) */
  if(/[\u0600-\u06FF]/.test(t)){
    if((m=t.match(/^(?:مجھے\s*)?(.+?)\s*(?:کا راستہ(?:\s*(?:بتاؤ|بتائیں|دکھاؤ))?|لے چلو|لے چلیں|لے جاؤ|جانا ہے|کی طرف چلو|تک راستہ)$/)))return{cmd:'go',arg:m[1].trim()};
    if(/آواز\s*(بند|کم|خاموش)|خاموش/.test(t))return{cmd:'mute'};
    if(/آواز\s*(چالو|کھول|آن)/.test(t))return{cmd:'unmute'};
    if(/(دوبارہ|دہراؤ|اگلا موڑ|آگے کیا|پھر بتاؤ)/.test(t))return{cmd:'repeat'};
    if(/(کتنا وقت|کب پہنچ|کتنی دیر|وقت کتنا)/.test(t))return{cmd:'eta'};
    if(/(کتنی دور|فاصلہ)/.test(t))return{cmd:'dist'};
    if(/(رفتار|سپیڈ|اسپیڈ)/.test(t))return{cmd:'speed'};
    if(/(کہاں ہوں|میری لوکیشن|میرا مقام)/.test(t))return{cmd:'where'};
    if(/ٹریفک/.test(t))return/(دکھاؤ|چالو|کھولو)/.test(t)?{cmd:'traffic_on'}:/(چھپاؤ|بند)/.test(t)?{cmd:'traffic_off'}:{cmd:'traffic_say'};
    if(/(روکو|رک جاؤ|ختم کرو|بند کرو|منسوخ)/.test(t))return{cmd:'stop'};
    if(/(ڈیمو|آزمائشی)/.test(t))return{cmd:'demo'};
    if(/^(شروع|چلو|چلیں)/.test(t))return{cmd:'start'};
    return null;
  }
  /* English */
  if((m=t.match(/^(?:please )?(?:navigate|directions?|drive|route|take me|bring me|go|head|show me the way|find (?:a )?route)(?: me)? (?:to|towards|for) (?:the |a )?(.+)$/))||(m=t.match(/^how (?:do|can) i (?:get|go|drive) to (?:the |a )?(.+)$/)))return{cmd:'go',arg:m[1].trim()};
  if(/\b(unmute|voice on|sound on|turn on (the )?voice)\b/.test(t))return{cmd:'unmute'};
  if(/\b(mute|silence|be quiet|voice off|stop talking|sound off)\b/.test(t))return{cmd:'mute'};
  if(/^(stop|cancel|end|exit|quit)( the)?( navigation| route| trip| directions| guidance)?$/.test(t)||/\b(stop|end|cancel|exit)\b.*\b(navigation|route|trip|directions|guidance)\b/.test(t))return{cmd:'stop'};
  if(/\b(demo|simulate|simulation|test drive)\b/.test(t))return{cmd:'demo'};
  if(/^(start|begin|resume|go|let'?s go)( navigation| navigating| driving| route| now| the route)?$/.test(t)||/^(start|begin) (navigation|navigating|driving|the route)/.test(t))return{cmd:'start'};
  if(/\b(repeat|say that again|say again|what(?:'s| is|s) next|next turn|next instruction|what do i do)\b/.test(t))return{cmd:'repeat'};
  if(/\b(eta|arrival|time left|how much time|how long|when will i (get|arrive|reach)|when do i (get|arrive))\b/.test(t))return{cmd:'eta'};
  if(/\b(how far|distance|how many (km|kilometers|miles))\b/.test(t))return{cmd:'dist'};
  if(/\b(speed limit)\b/.test(t)||/\b(speed|how fast|am i speeding)\b/.test(t))return{cmd:'speed'};
  if(/\bwhere am i\b|\bmy (current )?(location|position)\b|\bwhat (road|street) (am i on|is this)\b/.test(t))return{cmd:'where'};
  if(/\btraffic\b/.test(t))return/\b(hide|off|disable|remove)\b/.test(t)?{cmd:'traffic_off'}:/\b(show|on|enable|display)\b/.test(t)?{cmd:'traffic_on'}:{cmd:'traffic_say'};
  if(/\bsatellite\b/.test(t))return{cmd:'sat_on'};
  if(/\b(map view|standard map|normal map|street map)\b/.test(t))return{cmd:'sat_off'};
  if(/\bzoom (in|out)\b/.test(t))return{cmd:/\bin\b/.test(t)?'zoom_in':'zoom_out'};
  if(/\b(re-?cent(er|re)|follow me|locate me|find me|show me on the map)\b/.test(t))return{cmd:'recenter'};
  if(/\b(help|commands|what can i say)\b/.test(t))return{cmd:'help'};
  if((m=t.match(/^(?:switch to |change to |use |set )?(walking|walk|cycling|cycle|bike|bicycle|driving|car)(?: mode)?$/)))return{cmd:'mode',arg:/walk/.test(m[1])?'foot':/cycl|bike/.test(m[1])?'bike':'car'};
  if((m=t.match(/^(?:please )?(?:navigate|directions?|take me|bring me)(?: me)? (?:the |a )?(.+)$/)))return{cmd:'go',arg:m[1].trim()};
  return null;
}

/* ---------- Search and routing services (free, no keys) ---------- */
async function geocode(q,bias,signal){
  try{
    const r=await fetch('https://photon.komoot.io/api/?limit=6&lang=en&q='+encodeURIComponent(q)+(bias?'&lat='+bias[0]+'&lon='+bias[1]:''),{signal});
    if(!r.ok)throw new Error('photon');
    const j=await r.json();
    return(j.features||[]).map(f=>{
      const p=f.properties||{},c=f.geometry&&f.geometry.coordinates;if(!c)return null;
      const nm=p.name||[p.housenumber,p.street].filter(Boolean).join(' ')||p.city||p.state||'Unnamed place';
      const sub=[p.name&&p.street?p.street:'',p.district,p.city,p.state,p.country].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i&&x!==nm).join(', ');
      return{name:nm,sub,lat:c[1],lon:c[0]};
    }).filter(Boolean);
  }catch(e){
    if(e&&e.name==='AbortError')throw e;
    const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q='+encodeURIComponent(q),{signal});
    if(!r.ok)throw new Error('nominatim');
    const j=await r.json();
    return j.map(x=>({name:x.name||String(x.display_name).split(',')[0],sub:String(x.display_name).split(',').slice(1,4).join(',').trim(),lat:+x.lat,lon:+x.lon}));
  }
}
async function reverseName(lat,lon){
  try{
    const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat='+lat+'&lon='+lon);
    const j=await r.json(),a=j.address||{};
    const road=a.road||a.pedestrian||a.suburb||'';
    return{name:road||String(j.display_name||'').split(',')[0]||'Dropped pin',road,area:a.suburb||a.city||a.town||a.village||''};
  }catch(e){return null}
}
async function fetchRoutes(a,b,mode){
  const co=a[1]+','+a[0]+';'+b[1]+','+b[0];
  const hosts=mode==='car'?['https://router.project-osrm.org/route/v1/driving/','https://routing.openstreetmap.de/routed-car/route/v1/driving/']
    :['https://routing.openstreetmap.de/routed-'+(mode==='bike'?'bike':'foot')+'/route/v1/driving/'];
  let err=null;
  for(const h of hosts){
    for(const alt of['3','true']){
      let j;
      try{
        const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),15000);
        const r=await fetch(h+co+'?overview=full&geometries=geojson&steps=true&alternatives='+alt,{signal:ctl.signal});
        clearTimeout(tm);
        j=await r.json();
      }catch(e){err=e;break}
      if(j.code==='Ok'&&j.routes&&j.routes.length)return j.routes.slice(0,4).map(x=>buildRoute(x,mode));
      err=new Error(j.code||'error');
      if(j.code==='NoRoute')throw err;
      if(!/Invalid/.test(j.code||''))break;
    }
  }
  throw err instanceof Error?err:new Error(String(err||'route'));
}
async function liveFactor(a,b,key){
  try{
    const r=await fetch('https://api.tomtom.com/routing/1/calculateRoute/'+a[0]+','+a[1]+':'+b[0]+','+b[1]+'/json?key='+encodeURIComponent(key)+'&traffic=true&travelMode=car&computeTravelTimeFor=all');
    if(r.status===401||r.status===403)return{bad:true};
    const j=await r.json(),s=j.routes&&j.routes[0]&&j.routes[0].summary;
    if(!s)return null;
    const base=s.noTrafficTravelTimeInSeconds||(s.travelTimeInSeconds-(s.trafficDelayInSeconds||0));
    if(!base)return null;
    return{f:clamp(s.travelTimeInSeconds/base,0.9,4),live:true};
  }catch(e){return null}
}
async function speedLimitAt(lat,lon,roadName){
  try{
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),6000);
    const q='[out:json][timeout:6];way(around:22,'+lat+','+lon+')[highway][maxspeed];out tags 8;';
    const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),signal:ctl.signal});
    clearTimeout(tm);
    const j=await r.json(),els=(j.elements||[]).filter(e=>e.tags&&e.tags.maxspeed);
    if(!els.length)return null;
    const pick=els.find(e=>roadName&&(e.tags.name===roadName||e.tags.ref===roadName))||els[0];
    const m=String(pick.tags.maxspeed).match(/(\d+)\s*(mph)?/);
    if(!m)return null;
    return Math.round(m[2]?(+m[1])*1.609:+m[1]);
  }catch(e){return null}
}

/* ---------- State ---------- */
let map=null,tileLayer=null,trafficLayer=null,casing=null,mainLine=null,doneLine=null,altLines=[],startMk=null,endMk=null,meMk=null,accC=null;
let routes=[],sel=0,dest=null,start={gps:true,name:'Your location'};
let lastFix=null,prevFix=null,spd=null,hdg=null,watchId=null,followOn=true,firstCentered=false,wl=null,rec=null,lastGeoMsg=0;
const N={on:false,sim:false,R:null,hint:0,s:0,j:0,said:{},off:0,lastReroute:0,arrived:false,simT:null,tf:null,limit:null,limAt:0,limPos:null,tfT:null};
const TH={car:[500,150,30],bike:[250,80,20],foot:[100,40,15]};
const DEMO_V={car:16,bike:8,foot:5};

/* ---------- Voice output ---------- */
let voices=[];
const loadVoices=()=>{try{voices=speechSynthesis.getVoices()||[]}catch(e){}};
if('speechSynthesis' in window){loadVoices();if(speechSynthesis.addEventListener)speechSynthesis.addEventListener('voiceschanged',loadVoices)}
const hasVoice=p=>!voices.length||voices.some(v=>v.lang&&v.lang.toLowerCase().indexOf(p)===0);
const effLang=()=>S.vl==='ur'&&hasVoice('ur')?'ur':'en';
function speak(text,o){
  o=o||{};
  if(!('speechSynthesis' in window)||!text)return;
  if(!o.force&&!S.vg)return;
  const L=o.lang||effLang(),u=new SpeechSynthesisUtterance(text);
  u.lang=L==='ur'?'ur-PK':'en-US';
  const v=voices.filter(x=>x.lang&&x.lang.toLowerCase().indexOf(L==='ur'?'ur':'en')===0);
  const pick=v.find(x=>x.localService)||v[0];
  if(pick){u.voice=pick;u.lang=pick.lang}
  try{speechSynthesis.cancel()}catch(e){}
  speechSynthesis.speak(u);
}
const reply=k=>STR[effLang()][k];
let msgT=null;
function say(t){
  if(N.on){const m=$('#mmsg');m.textContent=t;m.hidden=false;clearTimeout(msgT);msgT=setTimeout(()=>{m.hidden=true},4200)}
  else toast(t);
}

/* ---------- Map ---------- */
function baseLayer(){
  if(S.sat)return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Imagery &copy; Esri'});
  return L.tileLayer(isDark()?'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png':'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{subdomains:'abcd',maxZoom:19,attribution:'&copy; OpenStreetMap contributors &copy; CARTO'});
}
function paintBase(){if(!map)return;if(tileLayer)map.removeLayer(tileLayer);tileLayer=baseLayer().addTo(map);if(tileLayer.bringToBack)tileLayer.bringToBack()}
function paintTraffic(){
  if(!map)return;
  if(trafficLayer){map.removeLayer(trafficLayer);trafficLayer=null}
  if(S.tf&&S.key)trafficLayer=L.tileLayer('https://api.tomtom.com/traffic/map/4/tile/flow/relative/{z}/{x}/{y}.png?key='+encodeURIComponent(S.key),{maxZoom:18,opacity:.85,zIndex:5,attribution:'Traffic &copy; TomTom'}).addTo(map);
}
const dotIcon=c=>L.divIcon({className:'mmk '+c,html:'<i></i>',iconSize:[26,26],iconAnchor:[13,13]});
const pinIcon=L.divIcon({className:'mmk pin',html:'<svg viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39S3 24.500 3 15.500a13 13 0 0 1 26 0C29 24.500 16 39 16 39z"/><circle cx="16" cy="15.500" r="5"/></svg>',iconSize:[32,40],iconAnchor:[16,38]});
const meIcon=L.divIcon({className:'mmk me',html:'<div class="mhd"><svg viewBox="0 0 44 44" aria-hidden="true"><path class="ar" d="M22 2 31 15H13z"/><circle class="rg" cx="22" cy="26" r="11"/><circle class="dt" cx="22" cy="26" r="6"/></svg></div>',iconSize:[44,44],iconAnchor:[22,26]});

function ensureMap(){
  if(map)return;
  let c=store.get('mlast',null);
  if(!c&&typeof city!=='undefined'&&city&&city.lat)c=[city.lat,city.lon];
  if(!c)c=[24.8607,67.0011];
  map=L.map('map',{zoomControl:false,attributionControl:true,zoomSnap:.5}).setView(c,13);
  map.attributionControl.setPrefix('');
  L.control.zoom({position:'topleft'}).addTo(map);
  paintBase();paintTraffic();
  map.on('dragstart',()=>{if(N.on){followOn=false;paintHud()}});
  map.on('contextmenu',e=>{
    if(N.on)return;
    setDest({name:'Dropped pin',lat:e.latlng.lat,lon:e.latlng.lng,pin:true});
    reverseName(e.latlng.lat,e.latlng.lng).then(n=>{if(n&&dest&&dest.pin){dest.name=n.name;$('#mto').value=n.name}});
    plan();
  });
  new MutationObserver(paintBase).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(matchMedia('(prefers-color-scheme: dark)').addEventListener)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',paintBase);
}

function clearRoutes(){
  [casing,mainLine,doneLine].forEach(l=>{if(l)map.removeLayer(l)});
  altLines.forEach(l=>map.removeLayer(l));
  casing=mainLine=doneLine=null;altLines=[];
}
function drawRoutes(fit){
  clearRoutes();
  routes.forEach((r,i)=>{
    if(i===sel)return;
    const a=L.polyline(r.pts,{color:'#4D5A70',weight:11,opacity:.55,lineCap:'round',lineJoin:'round'}).addTo(map);
    const b=L.polyline(r.pts,{color:'#9AA8BF',weight:7,opacity:.95,lineCap:'round',lineJoin:'round'}).addTo(map);
    [a,b].forEach(l=>l.on('click',()=>selectRoute(i)));
    altLines.push(a,b);
  });
  const R=routes[sel];if(!R)return;
  casing=L.polyline(R.pts,{color:'#0B3A9E',weight:12,opacity:.95,lineCap:'round',lineJoin:'round'}).addTo(map);
  mainLine=L.polyline(R.pts,{color:'#3B82F6',weight:8,opacity:1,lineCap:'round',lineJoin:'round'}).addTo(map);
  doneLine=L.polyline([],{color:'#9AA8BF',weight:8,opacity:.95,lineCap:'round',lineJoin:'round'}).addTo(map);
  if(startMk){map.removeLayer(startMk);startMk=null}
  if(endMk){map.removeLayer(endMk);endMk=null}
  startMk=L.marker(R.pts[0],{icon:dotIcon('st'),interactive:false,keyboard:false}).addTo(map);
  endMk=L.marker(R.pts[R.pts.length-1],{icon:pinIcon,interactive:false,keyboard:false}).addTo(map);
  if(fit)map.fitBounds(L.latLngBounds(R.pts),{padding:[56,56],maxZoom:17});
}
function drawDest(){
  if(!map)return;
  if(endMk){map.removeLayer(endMk);endMk=null}
  if(dest)endMk=L.marker([dest.lat,dest.lon],{icon:pinIcon,interactive:false,keyboard:false}).addTo(map);
}
function drawMe(ll,h,acc){
  if(!map)return;
  if(!meMk)meMk=L.marker(ll,{icon:meIcon,interactive:false,keyboard:false,zIndexOffset:1000}).addTo(map);
  else meMk.setLatLng(ll);
  const d=meMk.getElement&&meMk.getElement().querySelector('.mhd');
  if(d){d.style.transform='rotate('+(h||0)+'deg)';d.classList.toggle('has',h!=null)}
  if(!N.on&&acc){
    if(!accC)accC=L.circle(ll,{radius:acc,color:'#3B82F6',weight:1,opacity:.5,fillColor:'#3B82F6',fillOpacity:.12,interactive:false}).addTo(map);
    else accC.setLatLng(ll).setRadius(acc);
  }else if(accC){map.removeLayer(accC);accC=null}
}
function follow(ll){
  if(!followOn||!map)return;
  let z=map.getZoom();
  const kmh=(spd||0)*3.6,want=N.R&&N.R.mode!=='car'?18:kmh>80?15.5:kmh>50?16.5:17;
  if(Math.abs(z-want)>=1&&!follow.t){z=want;follow.t=setTimeout(()=>{follow.t=null},12000)}
  const sz=map.getSize(),p=map.project(ll,z).subtract([0,sz.y*0.14]);
  map.setView(map.unproject(p,z),z,{animate:true,duration:.9,easeLinearity:1});
}

/* ---------- Location ---------- */
function toFix(p){const c=p.coords;return{lat:c.latitude,lon:c.longitude,acc:c.accuracy||0,speed:c.speed,heading:c.heading,ts:p.timestamp||Date.now()}}
function geoErr(e){
  if(Date.now()-lastGeoMsg<9000)return;lastGeoMsg=Date.now();
  if(e&&e.code===1)say('Location is blocked. Allow location for this site in your browser settings.');
  else if(e&&e.code===3&&N.on)say('Waiting for a GPS signal…');
  else if(e&&e.code===0)say('This device does not support location.');
  else say('Your location is not available right now.');
}
function startWatch(){
  if(watchId!=null||!navigator.geolocation)return;
  watchId=navigator.geolocation.watchPosition(p=>{if(!N.sim)onFix(toFix(p))},geoErr,{enableHighAccuracy:true,maximumAge:1000,timeout:20000});
}
function stopWatch(){if(watchId!=null&&navigator.geolocation){navigator.geolocation.clearWatch(watchId)}watchId=null}
function oneFix(){
  return new Promise((res,rej)=>{
    if(lastFix&&!lastFix.sim&&Date.now()-lastFix.ts<15000)return res([lastFix.lat,lastFix.lon]);
    if(!navigator.geolocation)return rej({code:0});
    const ok=p=>{onFix(toFix(p));startWatch();res([p.coords.latitude,p.coords.longitude])};
    navigator.geolocation.getCurrentPosition(ok,e=>{
      if(e&&e.code===1)return rej(e);
      navigator.geolocation.getCurrentPosition(ok,rej,{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
    },{enableHighAccuracy:true,timeout:10000,maximumAge:5000});
  });
}

/* ---------- Every position update ---------- */
function onFix(f){
  prevFix=lastFix;lastFix=f;
  if(!f.sim)store.set('mlast',[f.lat,f.lon]);
  let v=f.speed;
  if(v==null||isNaN(v)||v<0){
    v=null;
    if(prevFix){const dt=(f.ts-prevFix.ts)/1000;if(dt>.5&&dt<15&&(f.acc||0)<60)v=hav([prevFix.lat,prevFix.lon],[f.lat,f.lon])/dt}
  }
  if(v!=null)spd=spd==null||f.sim?v:spd*.5+v*.5;
  if(f.heading!=null&&!isNaN(f.heading)&&(spd||0)>1.5)hdg=f.heading;
  else if(prevFix&&hav([prevFix.lat,prevFix.lon],[f.lat,f.lon])>6)hdg=bearing([prevFix.lat,prevFix.lon],[f.lat,f.lon]);
  if(!N.on){
    drawMe([f.lat,f.lon],hdg,f.acc);
    if(!firstCentered&&!routes.length&&map){firstCentered=true;map.setView([f.lat,f.lon],15)}
    return;
  }
  navStep(f);
}

/* ---------- Navigation ---------- */
function navStep(f){
  if(N.arrived)return;
  const R=N.R,here=[f.lat,f.lon],sn=snap(R,here,N.hint),tol=Math.max(35,(f.acc||0)*1.5);
  let at=here;
  if(sn.d>tol){
    N.off++;
    if(N.off>=3&&Date.now()-N.lastReroute>8000)reroute(here);
  }else{
    N.off=0;N.hint=sn.i;N.s=Math.max(N.s,sn.s);at=sn.pt;
    if(doneLine)doneLine.setLatLngs(R.pts.slice(0,sn.i+1).concat([sn.pt]));
  }
  const st=R.steps;
  while(N.j+1<st.length-1&&N.s>=st[N.j+1].s-1)N.j++;
  const rem=remain(R,N.s,N.j),tf=N.tf?N.tf.f:1,left=rem.dur*tf;
  drawMe(at,hdg!=null?hdg:sn.brg,0);
  follow(at);
  const up=st[N.j+1]||st[st.length-1],dist=Math.max(0,up.s-N.s);
  const t2=st[N.j+2];
  paintBanner(up,dist,t2,t2?t2.s-up.s:null);
  paintBar(rem.dist,left);
  paintSpeed();
  if(rem.dist<=Math.max(25,(f.acc||0))){arrive();return}
  /* spoken prompts */
  const th=TH[R.mode]||TH.car,key=N.j+1;
  for(let k=th.length-1;k>=0;k--){
    if(dist<=th[k]){
      if(!N.said[key+':'+k]){
        for(let q=0;q<=k;q++)N.said[key+':'+q]=1;
        speak(announce(up,dist,k===th.length-1,effLang(),S.un));
      }
      break;
    }
  }
  limitCheck(f,st[N.j]);
}
async function limitCheck(f,step){
  if(!N.R||N.R.mode!=='car')return;
  const now=Date.now();
  if(now-N.limAt<16000||(N.limPos&&hav(N.limPos,[f.lat,f.lon])<70))return;
  N.limAt=now;N.limPos=[f.lat,f.lon];
  const v=await speedLimitAt(f.lat,f.lon,step&&(step.name||step.ref));
  if(N.on){N.limit=v;paintSpeed()}
}
function arrive(){
  N.arrived=true;
  speak(reply('arrived'));
  $('#mturn').innerHTML=turnSvg({type:'arrive'});
  $('#mdist').textContent='Arrived';
  $('#mins').textContent='You have arrived at your destination';
  $('#mroad').textContent=dest?dest.name:'';
  $('#mthen').hidden=true;
}
async function reroute(from){
  N.lastReroute=Date.now();
  say('Rerouting…');speak(reply('reroute'));
  try{
    const rs=await fetchRoutes(from,[dest.lat,dest.lon],N.R.mode);
    await trafficFor(rs,from,[dest.lat,dest.lon],N.R.mode);
    routes=rs;sel=0;N.R=rs[0];N.tf=rs[0].tf;N.hint=0;N.s=0;N.j=0;N.said={};N.off=0;
    drawRoutes(false);fillRoutes();
  }catch(e){say('Could not find a new route. Check your connection.')}
}
async function trafficFor(rs,a,b,mode){
  let live=null;
  if(mode==='car'&&S.key){
    live=await liveFactor(a,b,S.key);
    if(live&&live.bad){say('The traffic key was not accepted. Showing estimated traffic.');live=null}
  }
  const f=live||trafficEst(new Date());
  rs.forEach(r=>{r.tf={f:mode==='car'?f.f:1,live:!!(live&&mode==='car'),car:mode==='car'};r.eta=r.dur*r.tf.f});
}
async function startNav(sim){
  const R=routes[sel];
  if(!R){say('Find a route first.');return}
  if(!sim&&!start.gps){say('Set the start to Your location to begin live navigation, or use Demo drive.');return}
  /* iOS only allows speech after a tap, so wake the voice up here before any waiting */
  try{if(S.vg&&'speechSynthesis' in window){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}}catch(e){}
  if(!sim){
    try{await oneFix()}catch(e){geoErr(e);return}
  }
  N.on=true;N.sim=!!sim;N.R=R;N.hint=0;N.s=0;N.j=0;N.said={};N.off=0;N.arrived=false;N.limit=null;N.limAt=0;N.limPos=null;N.tf=R.tf||{f:1};
  followOn=true;spd=sim?0:spd;
  $('#mapwrap').classList.add('full');document.body.classList.add('navfull');
  ['mtop','mbot'].forEach(i=>{$('#'+i).hidden=false});
  $('#mspd').hidden=false;$('#mdemo-tag').hidden=!sim;
  history.pushState({nav:1},'',location.href);
  paintHud();
  setTimeout(()=>{map.invalidateSize();if(doneLine)doneLine.setLatLngs([]);const p=R.pts[0];map.setView(p,17,{animate:false})},60);
  wakeOn();
  const L=effLang(),first=R.steps[0],second=R.steps[1],d1=second?second.s:R.len;
  const dot=L==='ur'?'۔':'.';
  let txt=STR[L].start+' '+phrase(first,L)+dot;
  if(second&&d1>TH[R.mode][0]){txt+=' '+announce(second,d1,false,L,S.un)+dot;N.said['1:0']=1}
  speak(txt);
  if(sim)startSim();else startWatch();
  clearInterval(N.tfT);
  if(S.key&&R.mode==='car')N.tfT=setInterval(async()=>{if(!N.on||!lastFix)return;const l=await liveFactor([lastFix.lat,lastFix.lon],[dest.lat,dest.lon],S.key);if(l&&!l.bad){N.tf={f:l.f,live:true,car:true}}},180000);
  const here=sim?R.pts[0]:[lastFix.lat,lastFix.lon];
  if(!sim)navStep(lastFix);else onFix({lat:here[0],lon:here[1],acc:5,speed:0,heading:R.steps[0].brg,ts:Date.now(),sim:true});
}
function startSim(){
  stopSim();
  const R=N.R,v=DEMO_V[R.mode]||16;let s=0;
  N.simT=setInterval(()=>{
    if(!N.on||N.arrived){stopSim();return}
    s=Math.min(R.len,s+v);
    const p=pointAt(R,s),p2=pointAt(R,Math.min(R.len,s+8));
    onFix({lat:p[0],lon:p[1],acc:5,speed:v,heading:bearing(p,p2),ts:Date.now(),sim:true});
  },1000);
}
function stopSim(){clearInterval(N.simT);N.simT=null}
function endNav(fromPop){
  const was=N.on;
  N.on=false;N.sim=false;N.arrived=false;stopSim();clearInterval(N.tfT);
  try{if('speechSynthesis' in window)speechSynthesis.cancel()}catch(e){}
  wakeOff();
  $('#mapwrap').classList.remove('full');document.body.classList.remove('navfull');
  ['mtop','mbot','mspd','mmsg'].forEach(i=>{$('#'+i).hidden=true});
  followOn=true;
  if(was&&!fromPop&&history.state&&history.state.nav)history.back();
  if(map){setTimeout(()=>{map.invalidateSize();if(routes.length)drawRoutes(true)},60)}
  if(!/#map$/.test(location.hash))stopWatch();
  paintHud();
}
async function wakeOn(){try{if('wakeLock' in navigator)wl=await navigator.wakeLock.request('screen')}catch(e){}}
function wakeOff(){try{if(wl)wl.release()}catch(e){}wl=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&N.on)wakeOn()});
addEventListener('popstate',()=>{if(N.on)endNav(true)});

/* ---------- Screen painting ---------- */
function paintBanner(up,dist,then,gap){
  const q=parts(up,'en'),d=fmtDist(dist,S.un);
  $('#mturn').innerHTML=turnSvg(up);
  $('#mdist').textContent=d.v+' '+d.u;
  $('#mins').textContent=q.v;
  $('#mroad').textContent=q.r||'';
  const th=$('#mthen');
  if(then&&gap!=null&&gap<250&&up.type!=='arrive'&&then.type!=='arrive'){th.hidden=false;th.innerHTML='Then '+turnSvg(then,'mt2')+'<span>'+esc(parts(then,'en').v)+'</span>'}
  else if(then&&then.type==='arrive'&&gap!=null&&gap<250&&up.type!=='arrive'){th.hidden=false;th.innerHTML='Then <span>arrive at your destination</span>'}
  else th.hidden=true;
}
function paintBar(distM,sec){
  const d=fmtDist(distM,S.un);
  $('#meta').textContent=clockAt(sec);
  $('#mrem').textContent=fmtDur(sec);
  $('#mkm').textContent=d.v+' '+d.u;
  $('#mtchip').innerHTML=chip(N.tf&&{f:N.tf.f,live:N.tf.live,car:N.R&&N.R.mode==='car'});
}
function paintSpeed(){
  const kmh=Math.max(0,(spd||0)*3.6),v=S.un==='mi'?kmh/1.609:kmh;
  $('#mkmh').textContent=String(kmh<1.5?0:Math.round(v));
  $('#mkmu').textContent=S.un==='mi'?'mph':'km/h';
  const lim=$('#mlim');
  if(N.limit){const lv=S.un==='mi'?Math.round(N.limit/1.609):N.limit;lim.hidden=false;$('#mlimv').textContent=lv;$('#mspdc').classList.toggle('over',kmh>N.limit+3)}
  else{lim.hidden=true;$('#mspdc').classList.remove('over')}
}
function paintHud(){
  $('#mvoice').innerHTML=ico(S.vg?'vol':'mute');$('#mvoice').setAttribute('aria-pressed',String(!S.vg));
  $('#mvoice').setAttribute('aria-label',S.vg?'Turn voice guidance off':'Turn voice guidance on');
  $('#mtrf').setAttribute('aria-pressed',String(S.tf));$('#msat').setAttribute('aria-pressed',String(S.sat));
  $('#mrec').hidden=!(N.on&&!followOn);
  $('#mvg').checked=S.vg;$('#mtf').checked=S.tf;$('#msv').checked=S.sat;$('#mvl').value=S.vl;$('#mun').value=S.un;
  if($('#mkey')!==document.activeElement)$('#mkey').value=S.key;
  $$('#mmode button').forEach(b=>b.classList.toggle('on',b.dataset.m===S.mode));
  $('#mmic').classList.toggle('on',!!rec);$('#mtmic').classList.toggle('on',!!rec);
}
function paintFrom(){
  const f=$('#mfrom');
  if(start.gps){f.value='Your location';f.classList.add('gps')}
  else{f.value=start.name;f.classList.remove('gps')}
}

/* ---------- Route list and steps ---------- */
function fillRoutes(){
  const box=$('#mres');
  if(!routes.length){box.hidden=true;return}
  box.hidden=false;
  const best=Math.min(...routes.map(r=>r.eta));
  $('#mrl').innerHTML=routes.map((r,i)=>{
    const diff=Math.round((r.eta-best)/60);
    return`<button class="mro${i===sel?' on':''}" type="button" role="radio" aria-checked="${i===sel}" data-i="${i}"><span class="mrt"><b>${esc(fmtDur(r.eta))}</b><small>${esc(distTxt(r.len,S.un))}</small></span><span class="mrv">${i===0&&diff===0?'Fastest':diff>0?'+'+diff+' min':'Alternative'}${r.via?' &middot; via '+esc(r.via):''}</span>${chip(r.tf)}</button>`;
  }).join('');
  const R=routes[sel];
  $('#mtnote').textContent=R.mode==='car'?(R.tf.live?'Live traffic is included.':'Traffic is a typical-hours estimate. Add a free key in settings for live traffic.'):'Traffic does not apply to this mode.';
  $('#mol').innerHTML=R.steps.map(s=>{const q=parts(s,'en');return`<li>${turnSvg(s,'mt3')}<span><b>${esc(q.v)}</b>${q.r?'<small>'+esc(q.r)+'</small>':''}</span><em>${s.type==='arrive'?'':esc(distTxt(s.dist,S.un))}</em></li>`}).join('');
  const g=start.gps;
  $('#mhint').textContent=g?'Live navigation starts from your current location. Long-press the map to drop a destination pin.':'Live navigation starts from your current location. Switch the start to Your location, or use Demo drive to preview this route.';
}
function selectRoute(i){sel=i;drawRoutes(false);fillRoutes()}

/* ---------- Planning ---------- */
const recents=store.get('mrecent',[]);
function paintRecents(){const b=$('#mrc');b.hidden=!recents.length;b.innerHTML=recents.map((c,i)=>`<button class="chip" type="button" data-r="${i}">${esc(c.name)}</button>`).join('')}
function setDest(c){
  dest={name:c.name,lat:c.lat,lon:c.lon,pin:!!c.pin};
  $('#mto').value=c.name;drawDest();
}
async function plan(){
  if(!dest){say('Choose a destination first.');return false}
  const go=$('#mgo');go.disabled=true;go.textContent='Finding routes…';
  try{
    let a;
    if(start.gps){try{a=await oneFix()}catch(e){geoErr(e);return false}}
    else a=[start.lat,start.lon];
    const rs=await fetchRoutes(a,[dest.lat,dest.lon],S.mode);
    await trafficFor(rs,a,[dest.lat,dest.lon],S.mode);
    routes=rs;sel=0;drawRoutes(true);fillRoutes();
    if(!dest.pin||dest.name!=='Dropped pin'){
      const k=recents.findIndex(x=>x.name===dest.name);if(k>=0)recents.splice(k,1);
      recents.unshift({name:dest.name,lat:dest.lat,lon:dest.lon});recents.length=Math.min(recents.length,6);store.set('mrecent',recents);paintRecents();
    }
    if(window.matchMedia('(max-width:980px)').matches)setTimeout(()=>$('#mapwrap').scrollIntoView({behavior:'smooth',block:'start'}),50);
    return true;
  }catch(e){
    routes=[];clearRoutes();fillRoutes();drawDest();
    say(e&&e.message==='NoRoute'?'No route was found between these places.':'Could not get directions. Check your connection and try again.');
    return false;
  }finally{go.disabled=false;go.textContent='Get directions'}
}

/* ---------- Place search boxes ---------- */
const biasPt=()=>lastFix?[lastFix.lat,lastFix.lon]:map?[map.getCenter().lat,map.getCenter().lng]:null;
function placeInput(inp,ul,onPick){
  let list=[],tm,ac;
  const hide=()=>{ul.hidden=true;inp.setAttribute('aria-expanded','false')};
  const draw=msg=>{ul.innerHTML=msg?'<li><p>'+esc(msg)+'</p></li>':list.map((c,i)=>`<li><button type="button" role="option" data-i="${i}"><span>${esc(c.name)}</span><small>${esc(c.sub||'')}</small></button></li>`).join('');ul.hidden=false;inp.setAttribute('aria-expanded','true')};
  const choose=c=>{hide();onPick(c)};
  async function run(q){
    if(ac)ac.abort();ac=new AbortController();
    try{list=await geocode(q,biasPt(),ac.signal);draw(list.length?'':'No place found. Try another spelling.')}
    catch(e){if(e&&e.name!=='AbortError'){list=[];draw('Search needs an internet connection.')}}
  }
  inp.addEventListener('input',()=>{clearTimeout(tm);inp.classList.remove('gps');const v=inp.value.trim();if(v.length<3){hide();return}tm=setTimeout(()=>run(v),380)});
  inp.addEventListener('focus',()=>{if(inp.classList.contains('gps'))inp.select()});
  inp.addEventListener('keydown',async e=>{
    if(e.key==='Escape')hide();
    if(e.key==='Enter'){
      e.preventDefault();clearTimeout(tm);
      if(list.length&&!ul.hidden)return choose(list[0]);
      const v=inp.value.trim();
      if(v.length>=2){await run(v);if(list.length)choose(list[0])}
    }
  });
  ul.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)choose(list[+b.dataset.i])});
  document.addEventListener('click',e=>{if(!inp.parentElement.contains(e.target))hide()});
}

/* ---------- Voice commands ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function listen(){
  if(!SR){say('Voice commands need Chrome, Edge or Safari. This browser does not support them.');return}
  if(rec){try{rec.stop()}catch(e){}return}
  try{if('speechSynthesis' in window)speechSynthesis.cancel()}catch(e){}
  const r=new SR();rec=r;
  r.lang=S.vl==='ur'?'ur-PK':((navigator.language||'').indexOf('en')===0?navigator.language:'en-US');
  r.interimResults=false;r.maxAlternatives=3;
  let got=false;
  r.onresult=e=>{
    got=true;
    const alts=[...e.results[0]].map(a=>a.transcript);
    let hit=null,said=alts[0]||'';
    for(const a of alts){const c=parseCommand(a);if(c){hit=c;said=a;break}}
    say('Heard: '+said);
    if(hit)runCommand(hit);else speak(reply('heard'),{force:true});
  };
  r.onerror=e=>{
    if(e.error==='not-allowed'||e.error==='service-not-allowed')say('Microphone is blocked. Allow it in your browser settings.');
    else if(e.error==='no-speech')say('I did not hear anything. Tap the microphone and try again.');
    else if(e.error==='network')say('Voice commands need an internet connection.');
    else if(e.error!=='aborted')say('Voice command failed. Try again.');
    got=true;
  };
  r.onend=()=>{rec=null;paintHud();if(!got)say('I did not hear anything.')};
  try{r.start();say(S.vl==='ur'?'سن رہا ہوں…':'Listening…')}catch(e){rec=null}
  paintHud();
}
async function runCommand(c){
  const L=effLang(),T=STR[L],force={force:true};
  const R=N.on?N.R:routes[sel];
  switch(c.cmd){
    case'go':{
      say('Searching for '+c.arg+'…');
      let r=[];
      try{r=await geocode(c.arg,biasPt())}catch(e){}
      if(!r.length){speak(T.nf(c.arg),force);return}
      setDest(r[0]);
      if(N.on){await reroute(lastFix?[lastFix.lat,lastFix.lon]:R.pts[0]);return}
      if(await plan()){
        const R2=routes[0],sep=L==='ur'?'، ':', ',end=L==='ur'?'۔ ':'. ';
        speak(T.found+' '+spokenDur(R2.eta,L)+sep+spokenDist(R2.len,L,S.un)+end+T.sayStart,force);
      }else speak(T.noroute,force);
      return}
    case'start':if(N.on)return;startNav(false);return;
    case'demo':if(N.on)return;startNav(true);return;
    case'stop':if(N.on){endNav();speak(L==='ur'?'نیویگیشن بند ہو گئی۔':'Navigation stopped.',force)}else if(routes.length){routes=[];clearRoutes();fillRoutes();drawDest()}return;
    case'mute':S.vg=false;save();paintHud();try{speechSynthesis.cancel()}catch(e){}return;
    case'unmute':S.vg=true;save();paintHud();speak(T.unmuted,force);return;
    case'repeat':{
      if(!N.on||!N.R){speak(T.noroute2,force);return}
      const up=N.R.steps[N.j+1];if(!up)return;
      speak(announce(up,Math.max(0,up.s-N.s),false,L,S.un),force);return}
    case'eta':{
      if(!N.on||!N.R){speak(T.noroute2,force);return}
      const m=remain(N.R,N.s,N.j);speak(T.eta(spokenDur(m.dur*(N.tf?N.tf.f:1),L),spokenDist(m.dist,L,S.un)),force);return}
    case'dist':{
      if(!N.on||!N.R){speak(T.noroute2,force);return}
      speak(T.far(spokenDist(Math.max(0,N.R.len-N.s),L,S.un)),force);return}
    case'speed':{
      const kmh=(spd||0)*3.6,v=S.un==='mi'?kmh/1.609:kmh,u=S.un==='mi'?(L==='ur'?'میل فی گھنٹہ':'miles per hour'):(L==='ur'?'کلومیٹر فی گھنٹہ':'kilometers per hour');
      let t=T.spd(Math.round(v)+' '+u);
      if(N.limit)t+=' '+T.lim(Math.round(S.un==='mi'?N.limit/1.609:N.limit)+' '+u);
      speak(t,force);return}
    case'where':{
      if(N.on&&N.R){const st=N.R.steps[N.j],n=st.name||st.ref;if(n){speak(T.road(n),force);return}}
      if(!lastFix){speak(T.noloc,force);return}
      const n=await reverseName(lastFix.lat,lastFix.lon);
      speak(n&&n.road?T.road(n.road)+(n.area?' '+n.area+'.':''):T.noloc,force);return}
    case'traffic_on':S.tf=true;save();if(!S.key)say('Add a free TomTom key in Navigation settings to see live traffic colors.');paintTraffic();paintHud();return;
    case'traffic_off':S.tf=false;save();paintTraffic();paintHud();return;
    case'traffic_say':{
      if(!R||!R.tf||!R.tf.car){speak(T.noroute2,force);return}
      speak(T[lvl(N.on&&N.tf?N.tf.f:R.tf.f)[2]],force);return}
    case'sat_on':S.sat=true;save();paintBase();paintHud();return;
    case'sat_off':S.sat=false;save();paintBase();paintHud();return;
    case'zoom_in':map.zoomIn();return;
    case'zoom_out':map.zoomOut();return;
    case'recenter':recenter();return;
    case'mode':S.mode=c.arg;save();paintHud();if(dest&&!N.on)plan();return;
    case'help':say('Try: "navigate to Clifton Beach", "start navigation", "how long", "mute".');return;
  }
}
function recenter(){
  followOn=true;paintHud();
  if(N.on&&lastFix){follow([lastFix.lat,lastFix.lon])}
  else oneFix().then(a=>map.setView(a,Math.max(map.getZoom(),16))).catch(geoErr);
}

/* ---------- Wiring ---------- */
function wire(){
  placeInput($('#mto'),$('#mts'),c=>{setDest(c);plan()});
  placeInput($('#mfrom'),$('#mfs'),c=>{start={gps:false,name:c.name,lat:c.lat,lon:c.lon};paintFrom();if(dest)plan()});
  $('#mgps').onclick=()=>{start={gps:true,name:'Your location'};paintFrom();oneFix().then(a=>{map.setView(a,Math.max(map.getZoom(),15));if(dest)plan()}).catch(geoErr)};
  $('#mswap').onclick=()=>{
    if(!dest)return;
    const a=start.gps?(lastFix?{name:'Your location',lat:lastFix.lat,lon:lastFix.lon}:null):{name:start.name,lat:start.lat,lon:start.lon};
    if(!a){say('Allow your location first.');return}
    const d=dest;
    start={gps:false,name:d.name,lat:d.lat,lon:d.lon};setDest(a);paintFrom();plan();
  };
  $('#mgo').onclick=plan;
  $('#mrc').onclick=e=>{const b=e.target.closest('[data-r]');if(b){setDest(recents[+b.dataset.r]);plan()}};
  $('#mmode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;S.mode=b.dataset.m;save();paintHud();if(dest)plan()};
  $('#mrl').onclick=e=>{const b=e.target.closest('[data-i]');if(b)selectRoute(+b.dataset.i)};
  $('#mstart').onclick=()=>startNav(false);
  $('#mdemo').onclick=()=>startNav(true);
  $('#mexit').onclick=()=>endNav();
  $('#mloc').onclick=recenter;
  $('#mrec').onclick=recenter;
  $('#mmic').onclick=listen;$('#mtmic').onclick=listen;
  $('#mvoice').onclick=()=>{S.vg=!S.vg;save();paintHud();if(S.vg)speak(reply('unmuted'));else{try{speechSynthesis.cancel()}catch(e){}}};
  $('#mtrf').onclick=()=>{
    if(!S.key&&!S.tf){say('Live traffic colors need a free TomTom key. Add it in Navigation settings.');return}
    S.tf=!S.tf;save();paintTraffic();paintHud();
  };
  $('#msat').onclick=()=>{S.sat=!S.sat;save();paintBase();paintHud()};
  $('#mvg').onchange=e=>{S.vg=e.target.checked;save();paintHud()};
  $('#mtf').onchange=e=>{
    if(e.target.checked&&!S.key){e.target.checked=false;say('Live traffic colors need a free TomTom key. Paste it below first.');return}
    S.tf=e.target.checked;save();paintTraffic();paintHud();
  };
  $('#msv').onchange=e=>{S.sat=e.target.checked;save();paintBase();paintHud()};
  $('#mvl').onchange=e=>{
    S.vl=e.target.value;save();
    if(S.vl==='ur'&&!hasVoice('ur'))say('No Urdu voice is installed on this device. Spoken directions will stay in English.');
    else speak(S.vl==='ur'?'آواز والی رہنمائی اردو میں چالو ہے۔':'Voice guidance is set to English.');
  };
  $('#mun').onchange=e=>{S.un=e.target.value;save();fillRoutes();if(N.on)paintSpeed()};
  $('#mkey').onchange=e=>{
    S.key=e.target.value.trim();save();
    if(!S.key){S.tf=false;save()}
    paintTraffic();paintHud();
    if(S.key)say('Traffic key saved. Turn on Show traffic layer.');
    if(dest&&routes.length)plan();
  };
  $('#mhelp').onclick=()=>$('#mhelpd').showModal();
  $('#mhelpx').onclick=()=>$('#mhelpd').close();
  $('#mtest').onclick=()=>{speak(effLang()==='ur'?'یہ آواز کی جانچ ہے۔ آگے سیدھا چلتے رہیں۔':'This is a voice test. In 500 meters, turn left onto Main Street.',{force:true})};
  paintHud();paintFrom();paintRecents();
}

/* ---------- Public: called by script.js when the tab changes ---------- */
let wired=false;
function show(){
  if(!wired){wired=true;wire()}
  ensureMap();
  setTimeout(()=>map.invalidateSize(),60);
  if(N.on)document.body.classList.add('navfull');
  if(navigator.permissions&&navigator.permissions.query){navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted')startWatch()}).catch(()=>{})}
}
function hide(){
  document.body.classList.remove('navfull');
  if(!N.on)stopWatch();
}
window.NavMap={show,hide,_t:{snap,pointAt,buildRoute,remain,parts,phrase,announce,spokenDist,spokenDur,fmtDist,fmtDur,parseCommand,trafficEst,hav,bearing,state:()=>({N,S,routes,dest,start,lastFix,spd}),setStateForTest:o=>{if(o.routes)routes=o.routes}}};
if(location.hash==='#map')show();
})();
