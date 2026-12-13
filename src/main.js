import "./style.css";
import * as store from "./store.js";
import { empty } from "./store.js";
import { buildPlan, splitLabel } from "./plan.js";

const APP_VERSION = "1.0.0";
let user = null;

const DEFAULT_PROGRAM={
 a:{key:"a",letter:"א",name:"גב, כתפיים, טרייספס",exercises:[
  {name:"עליות מתח",sets:3,reps:8,repsLabel:"8-10",weight:"bw",muscles:"גב",rest:120,restLabel:"2 דק׳",guide:"https://www.youtube.com/watch?v=yq5sKhDyFfA"},
  {name:"חתירה במשקולת יד בצד אחד",sets:3,reps:10,repsLabel:"10-12 לכל צד",weight:16,muscles:"גב",rest:90,restLabel:"90 שנ׳",guide:"https://www.youtube.com/watch?v=qlw3eT8wWME"},
  {name:"לחיצת כתפיים בישיבה עם משקולות יד",sets:3,reps:10,repsLabel:"10-12",weight:12,muscles:"כתפיים",rest:120,restLabel:"2 דק׳",guide:"https://www.youtube.com/watch?v=3Kj1i4tMxm4"},
  {name:"הרמה צידית במשקולות יד",sets:2,reps:12,repsLabel:"12-15",weight:6,muscles:"כתפיים",rest:60,restLabel:"60 שנ׳",guide:"https://www.youtube.com/watch?v=9XCmBpmDG7g"},
  {name:"מקבילים (דיפס)",sets:2,reps:12,repsLabel:"12-15",weight:"bw",muscles:"טרייספס",rest:90,restLabel:"90 שנ׳",guide:"https://www.youtube.com/watch?v=i1S0n--wHJo"},
  {name:"הארכת טרייספס מעל הראש במשקולת",sets:2,reps:10,repsLabel:"10-12",weight:10,muscles:"טרייספס",rest:60,restLabel:"60 שנ׳",guide:"https://www.youtube.com/watch?v=R_C3K-AeUQg"}]},
 b:{key:"b",letter:"ג",name:"חזה, ביספס, אמות",exercises:[
  {name:"לחיצת חזה בשכיבה עם מוט",sets:3,reps:6,repsLabel:"6-8",weight:40,muscles:"חזה",rest:150,restLabel:"2-3 דק׳",guide:"https://www.youtube.com/watch?v=_H12oKb095E"},
  {name:"לחיצת חזה בשיפוע במשקולות יד",sets:3,reps:8,repsLabel:"8-10",weight:16,muscles:"חזה",rest:120,restLabel:"2 דק׳",guide:"https://www.youtube.com/watch?v=0F4Cea8OTpA"},
  {name:"כפיפת מרפקים במשקולות יד",sets:3,reps:10,repsLabel:"10-12",weight:12,muscles:"ביספס",rest:90,restLabel:"90 שנ׳",guide:"https://www.youtube.com/watch?v=QHQ8Zn-cqe4"},
  {name:"כפיפת פטיש במשקולות יד",sets:2,reps:10,repsLabel:"10-12",weight:12,muscles:"ביספס",rest:60,restLabel:"60 שנ׳",guide:"https://www.youtube.com/watch?v=akF1REQ8RD0"},
  {name:"כפיפת מפרקים במשקולות יד",sets:2,reps:12,repsLabel:"12-15",weight:8,muscles:"אמות",rest:60,restLabel:"60 שנ׳",guide:"https://www.youtube.com/watch?v=Ws6HyaJsE94"},
  {name:"הליכת איכרים עם משקולות יד",sets:2,reps:30,repsLabel:"30-40 מטר",weight:16,muscles:"אמות",rest:60,restLabel:"60 שנ׳",guide:"https://www.youtube.com/watch?v=cj1FllWnz_s"}]},
 c:{key:"c",letter:"ה",name:"גב וחזה",exercises:[
  {name:"חתירה עם תמיכה בחזה",sets:3,reps:6,repsLabel:"6-8",weight:30,muscles:"גב",rest:120,restLabel:"2 דק׳",guide:"https://www.youtube.com/watch?v=J3DhFFdDUm4"},
  {name:"פולאובר במשקולת יד על ספסל",sets:3,reps:10,repsLabel:"10-12",weight:12,muscles:"גב",rest:90,restLabel:"90 שנ׳",guide:"https://www.youtube.com/watch?v=snm4csCL3NY"},
  {name:"לחיצת חזה בשכיבה עם מוט",sets:3,reps:6,repsLabel:"6-8",weight:40,muscles:"חזה",rest:150,restLabel:"2-3 דק׳",guide:"https://www.youtube.com/watch?v=_H12oKb095E"},
  {name:"פרפר בשכיבה במשקולות יד",sets:3,reps:10,repsLabel:"10-12",weight:12,muscles:"חזה",rest:90,restLabel:"90 שנ׳",guide:"https://www.youtube.com/watch?v=AVJUvoqRJsE"}]}
};
const PG=()=>S.plan?.workouts||DEFAULT_PROGRAM;
const CY=()=>S.plan?.cycle||["a","b","c"];
const NUMW=["","אחד","שני","שלושה","ארבעה"];
const RUN_TYPES=[["easy","קלה"],["intervals","אינטרוולים"],["sprints","ספרינטים"],["long","ארוכה"],["tempo","טמפו"],["recovery","התאוששות"]];
const DIST=["easy","long","tempo","recovery"];
const REST_OPTIONS=[60,90,120,180];
const BASE=(()=>{const seen=new Set(),o=[];Object.values(DEFAULT_PROGRAM).forEach(p=>p.exercises.forEach(e=>{if(!seen.has(e.name)){seen.add(e.name);o.push(e)}}));return o})();
const LIB=[
 {name:"חתירה עם גומייה",muscles:"גב",sets:3,reps:12,repsLabel:"12-15",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true},
 {name:"סופרמן",muscles:"גב",sets:3,reps:12,repsLabel:"12-15",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true},
 {name:"שכיבות סמיכה פייק",muscles:"כתפיים",sets:3,reps:8,repsLabel:"8-10",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true},
 {name:"בייספס עם גומייה",muscles:"יד קדמית",sets:3,reps:12,repsLabel:"12-15",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true},
 {name:"הרמות עקבים על מדרגה",muscles:"תאומים",sets:3,reps:15,repsLabel:"15-20",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true},
 {name:"ישיבה על הקיר",muscles:"רגליים",sets:3,reps:30,repsLabel:"30-45 שנ׳",weight:"bw",rest:60,restLabel:"60 שנ׳",guide:"",home:true}];
const CATS=["חזה","גב","כתפיים","יד קדמית","יד אחורית","אמות","רגליים","ירך אחורית","ישבן","תאומים","בטן","כל הגוף","קרדיו"];
const CAT_ALIAS={"ביספס":"יד קדמית","טרייספס":"יד אחורית"};
const catOf=e=>CAT_ALIAS[e.muscles]||(CATS.includes(e.muscles)?e.muscles:"אחר");
let pickCat="all",pickQ="";
let EXT=[];
const IMG="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";
function loadExt(){fetch("./exercises.json").then(r=>r.ok?r.json():[]).then(a=>{EXT=a.map(x=>({name:x.n,en:x.en,muscles:x.c,equip:x.e,home:x.h,sets:3,reps:10,repsLabel:"8-12",weight:x.h?"bw":0,rest:90,restLabel:"90 שנ׳",guide:"",img:x.i?IMG+x.i:"",tips:x.t||[],video:x.v||"",base:!!x.base,ext:true})).sort((a,b)=>a.name.localeCompare(b.name,"he"));
 if(modal?.t==="picker"){const el=document.getElementById("pickList");if(el)el.innerHTML=pickList(pickQ)}}).catch(()=>{})}
const allEx=()=>{const own=[...BASE,...LIB,...(S.custom||[])],have=new Set(own.map(e=>e.name));return[...own,...EXT.filter(e=>!e.base&&!have.has(e.name))]};
const extInfo=n=>EXT.find(e=>e.name===n)||null;
const byName=n=>allEx().find(e=>e.name===n);
let S=empty();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=u=>/^https?:\/\//i.test(u||"")?u:"";

/* program + session helpers (same logic as the Base44 app) */
function prog(k){const p=PG()[k]||PG()[CY()[0]];const ov=S.overrides[p.key]||{};
 return{...p,exercises:p.exercises.map((e,i)=>ov[i]&&byName(ov[i])?{...byName(ov[i]),orig:e.name}:e)}}
const totalSets=p=>p.exercises.reduce((s,e)=>s+e.sets,0);
const guideFor=n=>S.guides[n]||byName(n)?.guide||"";
const lastWorkoutFor=k=>S.workouts.find(w=>w.program_key===k)||null;
function lastSetMap(w){const m={};(w?.exercises||[]).forEach(e=>{if(e.sets?.length)m[e.name]=e.sets[e.sets.length-1]});return m}
function lastText(w,n){const s=lastSetMap(w)[n];if(!s)return"אין נתונים מהפעם הקודמת";return`בפעם הקודמת: ${s.bodyweight||!s.weight?"משקל גוף":s.weight+" ק״ג"} × ${s.reps}`}
function best(n,bw){let weight=0,reps=0;S.workouts.forEach(w=>(w.exercises||[]).forEach(e=>{if(e.name!==n)return;(e.sets||[]).forEach(s=>{if(!bw&&+s.weight>weight)weight=+s.weight;if(bw&&+s.reps>reps)reps=+s.reps})}));return{weight,reps}}
function bestText(n,bw){const b=best(n,bw);return bw?(b.reps?`שיא: ${b.reps} חזרות`:""):(b.weight?`שיא: ${b.weight} ק״ג`:"")}
function setsFor(ex,idx,prev){const bw=ex.weight==="bw",p=prev[ex.name],o=[];
 for(let i=0;i<ex.sets;i++)o.push({exerciseIndex:idx,exerciseName:ex.name,muscles:ex.muscles,setNumber:i+1,setsCount:ex.sets,bodyweight:bw,weight:bw?0:(p?.weight??ex.weight),reps:p?.reps??ex.reps,repsLabel:ex.repsLabel,rest:ex.rest,done:false});return o}
function buildSets(p,last){const prev=lastSetMap(last);return p.exercises.flatMap((e,i)=>setsFor(e,i,prev))}
function group(done){const g=new Map();done.forEach(s=>{if(!g.has(s.exerciseIndex))g.set(s.exerciseIndex,{name:s.exerciseName,muscles:s.muscles,sets:[]});g.get(s.exerciseIndex).sets.push({weight:+s.weight||0,reps:+s.reps||0,bodyweight:!!s.bodyweight})});return[...g.values()]}

/* dates */
const dayKey=v=>{const d=new Date(v);d.setHours(0,0,0,0);return d.getTime()};
const weekStart=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d};
const hebDate=v=>new Date(v).toLocaleDateString("he-IL",{day:"numeric",month:"numeric",year:"2-digit"});
const shortDate=v=>new Date(v).toLocaleDateString("he-IL",{day:"2-digit",month:"2-digit"});
function weekly(){const f=weekStart().getTime();return S.workouts.filter(w=>dayKey(w.date)>=f).length+S.runs.filter(r=>dayKey(r.date)>=f).length}
function streak(){const days=new Set([...S.workouts,...S.runs].map(x=>dayKey(x.date)));if(!days.size)return 0;const t=dayKey(new Date()),D=864e5;let c=days.has(t)?t:days.has(t-D)?t-D:null;if(c===null)return 0;let n=0;while(days.has(c)){n++;c-=D}return n}

/* run math */
function parsePace(v){const r=String(v||"").trim();if(!r)return 0;const p=r.split(/[:.]/);if(p.length===1){const m=parseFloat(p[0]);return isFinite(m)?Math.round(m*60):0}return(parseInt(p[0])||0)*60+(parseInt(p[1].padEnd(2,"0").slice(0,2))||0)}
function fmtPace(s){const t=Math.round(s);return`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`}
const rnd=(v,d=1)=>String(Math.round(v*10**d)/10**d);
const runLabel=k=>(RUN_TYPES.find(t=>t[0]===k)||[,"ריצה"])[1];

/* icons */
const IC={eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 dumb:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
 trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
 left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',
 swap:'<path d="M7 4 3 8l4 4"/><path d="M3 8h13a5 5 0 0 1 0 10h-1"/>',
 play:'<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
 trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'};
const ic=(n,c="i")=>`<svg class="${c}" viewBox="0 0 24 24">${IC[n]}</svg>`;

/* state */
let authMode="in";let view="home",arg=null,sess=null,modal=null,runType="easy",restTimer=null;
let role="athlete",trainees=[],traineesLoaded=false,tv={email:null,status:null};
const NONAV=new Set(["session","login","onb"]);
const app=document.getElementById("app"),mroot=document.getElementById("modal");

function toast(t){const e=document.getElementById("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2200)}
function celebrate(text){const e=document.getElementById("pr");let bits="";const cols=["#E11D2E","#ff3347","#fff","#8f0f1b"];
 for(let i=0;i<28;i++){const a=Math.random()*Math.PI*2,d=120+Math.random()*180;bits+=`<s style="background:${cols[i%4]};--x:${Math.cos(a)*d}px;--y:${Math.sin(a)*d}px;--r:${Math.random()*720}deg"></s>`}
 e.innerHTML=bits+`<div class="box"><div class="tro"><svg viewBox="0 0 24 24">${IC.trophy}</svg></div><h2>שיא אישי חדש!</h2><p>${esc(text)}</p></div>`;
 e.classList.add("on");try{navigator.vibrate&&navigator.vibrate([60,40,60])}catch(x){}
 clearTimeout(celebrate.t);celebrate.t=setTimeout(()=>e.classList.remove("on"),2300)}
const tile=(v,l)=>`<div class="tile"><b>${v}</b><span>${l}</span></div>`;
const back=to=>`<button class="back" data-act="go" data-arg="${to}">${ic("right")} חזור</button>`;
const chipsRest=()=>`<div class="chips">${REST_OPTIONS.map(s=>`<button class="chip${S.settings.rest_seconds===s?" on":""}" data-act="rest" data-arg="${s}">${s} שנ׳</button>`).join("")}</div>`;
const guideBtn=n=>`<button class="mini" data-act="info" data-arg="${esc(n)}">${ic("play")} הסבר וסרטון</button>`;
const ytSearch=e=>"https://www.youtube.com/results?search_query="+encodeURIComponent((e?.en||e?.name||"")+(e?.en?" exercise proper form":" תרגיל ביצוע נכון"));
function lastFor(n){for(const w of S.workouts){const e=(w.exercises||[]).find(x=>x.name===n);if(e?.sets?.length)return e.sets[e.sets.length-1]}return null}
function infoHtml(n){const own=byName(n),xi=extInfo(n),e={...(xi||{}),...(own||{}),name:n},tips=xi?.tips||[],img=xi?.img||"";
 const mine=safeUrl(S.guides[n]||own?.guide||xi?.video||""),bw=e.weight==="bw",b=best(n,bw),l=lastFor(n);
 const pr=bw?(b.reps?b.reps+" חזרות":"—"):(b.weight?b.weight+" ק״ג":"—");
 const last=l?(l.bodyweight||!l.weight?"משקל גוף":l.weight+" ק״ג")+" × "+l.reps:"—";
 const chip=(t,on)=>`<span class="chip${on?" on":""}" style="height:28px;padding:0 10px;font-size:12px">${esc(t)}</span>`;
 return`${modal.prev?`<button class="back" data-act="infoBack">${ic("right")} חזרה לרשימה</button>`:""}
 <div style="display:flex;gap:14px;align-items:center">${img?`<img alt="" src="${esc(img)}" style="width:92px;height:92px;flex:none;object-fit:cover;border-radius:14px;background:#fff">`:`<span class="ico" style="width:92px;height:92px;border-radius:14px">${ic("dumb")}</span>`}
 <div><h3>${esc(n)}</h3><div class="chips mt8" style="gap:6px">${chip(catOf(e),1)}${e.equip?chip(e.equip):""}${e.sets?chip(e.sets+" × "+(e.repsLabel||e.reps)):""}${e.restLabel&&e.restLabel!=="—"?chip("מנוחה "+e.restLabel):""}</div></div></div>
 <div class="grid2 mt16"><div class="tile" style="text-align:center;padding:12px"><b dir="ltr">${esc(pr)}</b><span>שיא אישי</span></div><div class="tile" style="text-align:center;padding:12px"><b dir="ltr" style="font-size:18px">${esc(last)}</b><span>פעם קודמת</span></div></div>
 <p class="s13 m55 mt20">דגשים</p>
 ${tips.length?`<div class="mt12">${tips.map((t,k)=>`<div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:12px"><span class="ico" style="width:26px;height:26px;color:var(--red);font-size:13px">${k+1}</span><span class="s14" style="line-height:1.55">${esc(t)}</span></div>`).join("")}</div><p class="note">הדגשים מבוססים על הוראות הביצוע במאגר הפתוח free-exercise-db.</p>`
  :`<p class="s13 m30 mt8" style="line-height:1.6">אין עדיין דגשים ממקור מוסמך לתרגיל הזה.</p>`}
 <div class="mt16" style="display:flex;gap:8px"><a class="btn" style="gap:8px;flex:1" href="${esc(mine||ytSearch(e))}" target="_blank" rel="noopener">${ic("play")} ${mine?"צפה בסרטון":"חיפוש סרטון ביוטיוב"}</a>
 <button class="btn2" style="width:52px;flex:none" data-act="guideEdit" data-arg="${esc(n)}" aria-label="${mine?"החלף קישור לסרטון":"הוסף קישור לסרטון"}"><svg class="i" viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div>
 <button class="ghost mt8" data-act="close">סגור</button>`}

const V={
home(){const p=prog(CY()[S.settings.cycle_index%CY().length]);
 return`<p class="s13 m40">${new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</p>
 <h1>מה בתוכנית היום?</h1>
 <div class="card p20 mt24"><div class="row"><span class="pill">האימון הבא</span><span class="s13 m40">אימון ${p.letter}</span></div>
 <h2 class="mt16">${p.name}</h2><p class="s13 m40 mt4">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
 <button class="btn mt20" data-act="start" data-arg="${p.key}">התחל אימון</button></div>
 <div class="grid2 mt12">${tile(`<bdi>${weekly()}/${S.profile?.days||5}</bdi>`,"אימונים השבוע")}${tile(streak()+" ימים","ברצף")}</div>
 <p class="s12 m30 mt24 mb12">עוד היום</p>
 <button class="card listrow" data-act="go" data-arg="run"><span class="ico red">${ic("act")}</span><span style="flex:1"><span class="s15" style="display:block">ריצה</span><span class="s12 m40">בחירת סוג אימון</span></span><span class="m30">${ic("left")}</span></button>`},
workouts(){return`<h1>האימונים שלי</h1><p class="s13 m40 mt4">סבב של ${CY().length===2?"שני":NUMW[CY().length]} אימונים: ${CY().map(k=>PG()[k].letter+"׳").join(" ")}${S.plan?` · ${esc(S.plan.label)}`:""}</p>
 <div class="stack mt24">${CY().map(k=>{const p=prog(k);return`<button class="card p20" style="display:block;width:100%" data-act="go" data-arg="detail:${k}">
 <div class="row"><span class="s12 red">אימון ${p.letter}</span><span class="s12 m40">${p.exercises.length} תרגילים</span></div>
 <h2 class="mt8" style="font-size:20px">${p.name}</h2>
 <div class="row mt16"><span class="s12 m40">${totalSets(p)} סטים</span><span class="tag" style="border:1px solid var(--line);color:#fff;padding:6px 16px">פתח</span></div></button>`}).join("")}</div>`},
detail(){const p=prog(arg),prev=lastWorkoutFor(p.key);
 return`${back("workouts")}<p class="s12 red">אימון ${p.letter}</p><h1>${p.name}</h1><p class="s13 m40 mt4">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
 <p class="s12 m30 mt24 mb12">זמן מנוחה</p>${chipsRest()}
 <div class="stack mt24">${p.exercises.map((e,i)=>{const bw=e.weight==="bw",bt=bestText(e.name,bw);return`<div class="card" style="padding:14px 16px">
 <div class="row" style="align-items:flex-start"><div><p class="s15">${esc(e.name)}</p><p class="s12 red mt4">${esc(e.muscles)}</p></div><span class="tag" dir="ltr">${e.sets} × ${esc(e.repsLabel)}</span></div>
 <div class="wrapr s11 m30 mt8"><span>${lastText(prev,e.name)}</span>${bt?`<span class="m55">${bt}</span>`:""}<span>מנוחה מומלצת: ${esc(e.restLabel)}</span></div>
 ${e.orig?`<p class="s11 m40 mt8">הוחלף במקום: ${esc(e.orig)}</p>`:""}
 <div class="wrapr mt8" style="gap:8px">${guideBtn(e.name)}<button class="mini w" data-act="swapDetail" data-arg="${i}">${ic("swap")} החלף תרגיל</button>${e.orig?`<button class="mini w" data-act="restore" data-arg="${i}">שחזר מקורי</button>`:""}</div></div>`}).join("")}</div>
 <button class="btn mt24" data-act="start" data-arg="${p.key}">התחל אימון</button>`},
session(){const sets=sess.sets,ci=sets.findIndex(s=>!s.done),cur=sets[ci],p=prog(sess.key);
 if(!cur)return`<p class="s13 m40">שומר…</p>`;
 const done=sets.filter(s=>s.done).length,next=sets[ci+1],prev=lastWorkoutFor(sess.key),bt=bestText(cur.exerciseName,cur.bodyweight);
 const nl=!next?"סיום האימון":next.exerciseIndex===cur.exerciseIndex?`סט ${next.setNumber} מתוך ${next.setsCount}`:next.exerciseName;
 return`${back("home")}<div class="row s12 m40"><span>אימון ${p.letter} · ${p.name}</span><span dir="ltr">${done}/${sets.length} סטים</span></div>
 <div class="bar"><i style="width:${done/sets.length*100}%"></i></div>
 <div class="mt32"><p class="s12 m30">סט <span dir="ltr">${cur.setNumber}/${cur.setsCount}</span></p>
 <h1 style="font-size:28px">${esc(cur.exerciseName)}</h1><p class="s13 red mt4">${esc(cur.muscles)}</p>
 <div class="wrapr mt8" style="gap:8px">${guideBtn(cur.exerciseName)}<button class="mini w" data-act="swapSess">${ic("swap")} החלף תרגיל</button></div>
 <div class="wrapr s11 m40 mt8"><span>${lastText(prev,cur.exerciseName)}</span>${bt?`<span class="m55">· ${bt}</span>`:""}</div></div>
 <div class="grid2 mt24"><label><span class="lb">משקל (ק״ג)</span>${cur.bodyweight?`<input class="field" style="font-size:16px" value="משקל גוף" readonly>`:`<input class="field" type="number" inputmode="decimal" dir="ltr" data-in="w" value="${esc(cur.weight)}">`}</label>
 <label><span class="lb">חזרות</span><input class="field" type="number" inputmode="numeric" dir="ltr" data-in="r" value="${esc(cur.reps)}"></label></div>
 <p class="s11 m30 mt12" style="text-align:center">יעד: ${esc(cur.repsLabel)} · מנוחה ${S.settings.rest_seconds} שנ׳</p>
 <button class="btn mt24" data-act="doneSet">סיום סט</button><p class="s12 m40 mt16" style="text-align:center">הבא: ${esc(nl)}</p>
 <div class="mt32"><button class="btn2" data-act="confirm" data-arg="early">סיום אימון מוקדם</button><button class="ghost mt8" data-act="confirm" data-arg="cancel">בטל</button></div>`},
run(){const dist=DIST.includes(runType);
 return`${back("home")}<h1>ריצה</h1><p class="s13 m40 mt4">בחר סוג אימון ומלא את הפרטים</p>
 <div class="chips mt24">${RUN_TYPES.map(([k,l])=>`<button class="chip${runType===k?" on":""}" data-act="runType" data-arg="${k}">${l}</button>`).join("")}</div>
 ${dist?`<div class="grid3 mt24"><label><span class="lb">ק״מ</span><input id="rkm" class="field" type="number" inputmode="decimal" dir="ltr" data-in="km"></label>
 <label><span class="lb">זמן (דק׳)</span><input id="rmin" class="field" type="number" inputmode="decimal" dir="ltr" data-in="min"></label>
 <label><span class="lb">קצב (דק׳:שנ׳)</span><input id="rpace" class="field" placeholder="5:30" dir="ltr" data-in="pace"></label></div>`
 :`<div class="grid2 mt24"><label><span class="lb">זמן כולל (דק׳)</span><input id="rmin" class="field" type="number" inputmode="decimal" dir="ltr"></label>
 <label><span class="lb">סבבים</span><input id="rrounds" class="field" type="number" inputmode="numeric" dir="ltr"></label></div>`}
 <p id="rerr" class="s12 red mt16"></p><button class="btn mt16" data-act="saveRun">שמור ריצה</button>
 <p class="s12 m30 mt32 mb12">שלוש הריצות האחרונות</p>
 ${S.runs.length?`<div class="stack">${S.runs.slice(0,3).map(r=>`<div class="card row" style="padding:14px 16px"><div><p class="s14">${runLabel(r.run_type)}</p><p class="s11 m30 mt4">${hebDate(r.date)}</p></div>
 <div class="s12 m55" dir="ltr">${[r.km?r.km+" ק״מ":"",r.pace_seconds?fmtPace(r.pace_seconds)+"/ק״מ":"",!r.km&&r.minutes?r.minutes+" דק׳":"",r.rounds?r.rounds+" סבבים":""].filter(Boolean).join(" · ")}</div></div>`).join("")}</div>`:`<p class="s13 m30">עוד לא נרשמו ריצות.</p>`}`},
progress(){const ws=weekStart(),days=[...Array(7)].map((_,i)=>{const d=new Date(ws);d.setDate(ws.getDate()+i);return d.getTime()});
 const cnt=(arr,t)=>arr.filter(x=>{const v=new Date(x.date).getTime();return v>=t&&v<t+864e5}).length;
 const data=days.map(t=>({w:cnt(S.workouts,t),r:cnt(S.runs,t)})),mx=Math.max(1,...data.map(d=>Math.max(d.w,d.r)));
 return`<h1>התקדמות</h1>
 <div class="grid3 mt20">${tile(S.workouts.length,"אימוני כוח")}${tile(S.runs.length,"ריצות")}${tile(S.weights[0]?`<bdi>${S.weights[0].kg}</bdi>`:"—","משקל אחרון")}</div>
 <div class="card p16 mt24"><p class="s13 m55">משקל גוף לאורך זמן</p>${S.weights.length>=2?`<div class="fig"><svg id="wchart" direction="ltr" style="direction:ltr"></svg></div>`:`<p class="s12 m30 mt12">רשום לפחות שתי מדידות לתצוגת גרף.</p>`}</div>
 <div class="card p16 mt24"><div class="row"><div><p class="s13 m55">סיכום שבועי</p><p class="s11 m30 mt4">${hebDate(days[0])} - ${hebDate(days[6])}</p></div><button class="mini w" data-act="report">ייצוא דוח</button></div>
 <div class="week">${data.map(d=>`<div class="d"><i style="height:${d.w/mx*100}%;background:var(--red)"></i><i style="height:${d.r/mx*100}%;background:var(--blue)"></i></div>`).join("")}</div>
 <div class="wl">${["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"].map(x=>`<span>${x}</span>`).join("")}</div>
 <div class="lg"><span><i style="background:var(--red)"></i>כוח</span><span><i style="background:var(--blue)"></i>ריצות</span></div></div>
 <div class="card p16 mt24"><div class="row"><p class="s13 m55">תמונות מעקב</p><label class="s12 red" style="cursor:pointer;min-height:32px;display:flex;align-items:center">+ הוסף תמונה<input type="file" accept="image/*" id="photoIn" hidden></label></div>
 ${S.photos.length?`<div class="photos">${S.photos.map(p=>`<button data-act="photo" data-arg="${esc(p.id)}" aria-label="פתח תמונה"><img alt="" src="${esc(p.src)}"></button>`).join("")}</div>`:`<p class="s12 m30 mt12">העלה תמונה כדי לעקוב אחרי השינוי הוויזואלי לאורך זמן.</p>`}</div>
 <div class="card p16 mt24"><p class="s13 m55">רישום משקל גוף</p><div class="mt12" style="display:flex;gap:10px"><input id="kgIn" class="field" type="number" inputmode="decimal" placeholder="ק״ג" dir="ltr"><button class="btn" style="width:110px;flex:none" data-act="saveKg">שמור</button></div>
 ${S.weights.length?`<div class="stack mt16">${S.weights.slice(0,5).map(w=>`<div class="row s13"><span class="m40">${hebDate(w.date)}</span><span dir="ltr">${w.kg} ק״ג</span></div>`).join("")}</div>`:""}</div>
 <p class="s12 m30 mt32 mb12">5 האימונים האחרונים</p>
 ${S.workouts.length?`<div class="stack">${S.workouts.slice(0,5).map(w=>`<div class="card row" style="padding:14px 16px"><div><p class="s14">${esc(w.program_name)}</p><p class="s11 m30 mt4">${hebDate(w.date)}</p></div><div class="s12 m55" dir="ltr">${w.duration_minutes||0} דק׳${w.rpe?` <span class="m40">· RPE ${w.rpe}</span>`:""}</div></div>`).join("")}</div>`:`<p class="s13 m30">עוד לא הושלם אימון.</p>`}`},
me(){return`<h1>אני</h1>
 <div class="card p16 mt24">${store.cloud?`<p class="s12 m30">החשבון המחובר</p><p class="s15 mt4" dir="ltr" style="text-align:right;overflow-wrap:anywhere">${esc(user?.email||user?.displayName||"—")}</p><button class="mini mt12" data-act="logout">התנתקות</button>`
  :`<p class="s12 m30">מצב מקומי</p><p class="s14 mt4">הנתונים נשמרים רק בדפדפן הזה. כשמחברים את Firebase נכנסים עם חשבון, והנתונים מסונכרנים בין המכשירים.</p>`}</div>
 <p class="s12 m30 mt24 mb12">זמן מנוחה</p>${chipsRest()}
 ${planCard()}${roleCard()}<p class="note mt12">טיימר המנוחה מתחיל מהזמן שבחרת כאן, ואפשר להאריך אותו ב-30 שניות בכל פעם.</p>
 ${installHint()}
 <div class="mt32 stack"><button class="btn2 danger" data-act="confirm" data-arg="wipe">מחק את כל הנתונים</button></div>
 <p class="note mt24" style="text-align:center">ProTrack · גרסה ${APP_VERSION}</p>`},
trainees(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 if(!store.cloud)return`<h1>מתאמנים</h1><p class="s13 m40 mt16" style="line-height:1.6">מצב מאמן דורש חיבור ל-Firebase. אחרי החיבור תוכל להזמין מתאמנים כאן.</p>`;
 return`<h1>מתאמנים</h1><p class="s13 m40 mt4">${trainees.length?`${trainees.length} מתאמנים`:"עוד אין מתאמנים"}</p>
 <div class="card p16 mt24"><p class="s13 m55">מתאמן חדש</p><p class="s12 m30 mt4" style="line-height:1.6">המתאמן מתחבר עם המייל הזה, והחיבור נוצר אוטומטית.</p>
 <div class="stack mt12"><input id="tName" class="field sm" placeholder="שם"><input id="tMail" class="field sm" type="email" placeholder="אימייל" dir="ltr"><input id="tPhone" class="field sm" type="tel" placeholder="טלפון" dir="ltr"></div>
 <p id="tErr" class="s12 red mt8" style="min-height:16px"></p><button class="btn mt12" data-act="addTrainee">הזמן מתאמן</button></div>
 <div class="stack mt24">${trainees.map(t=>`<button class="card listrow" data-act="go" data-arg="tr:${esc(t.email)}"><span class="ico red">${ic("user")}</span><span style="flex:1"><span class="s15" style="display:block">${esc(t.name)}</span><span class="s12 m40" dir="ltr" style="display:block;text-align:start">${esc(t.email)}</span></span><span class="m30">${ic("left")}</span></button>`).join("")}</div>`},
ctrainee(){
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 const head=`${back("trainees")}<p class="s12 red">מתאמן</p><h1>${esc(t.name)}</h1><p class="s13 m40 mt4" dir="ltr">${esc(arg)}</p>`;
 const removeBtn=`<div class="mt32"><button class="btn2 danger" data-act="rmTrainee" data-arg="${esc(arg)}">הסר מתאמן</button></div>`;
 if(tv.status==="loading")return head+`<p class="s13 m40 mt24">טוען…</p>`;
 if(tv.status==="pending")return head+`<div class="card p16 mt24"><p class="s13 m55">עדיין לא התחבר</p><p class="s12 m30 mt8" style="line-height:1.6">המתאמן צריך להיכנס לאפליקציה עם המייל הזה כדי שתוכל לראות את הנתונים שלו.</p></div>`+removeBtn;
 if(tv.status==="error")return head+`<p class="s13 red mt24">לא הצלחנו לטעון את הנתונים של המתאמן.</p>`+removeBtn;
 const{workouts,weights}=tv.data;
 return head+`<p class="s12 m30 mt24 mb12">אימונים אחרונים</p><div class="stack">${workouts.map(w=>`<div class="card row" style="padding:14px 16px"><div><p class="s14">${esc(w.program_name)}</p><p class="s11 m30 mt4">${hebDate(w.date)}</p></div><div class="s12 m55" dir="ltr">${w.duration_minutes||0} דק׳${w.rpe?` · RPE ${w.rpe}`:""}</div></div>`).join("")||`<p class="s13 m30">עוד לא הושלם אימון.</p>`}</div>
 <p class="s12 m30 mt24 mb12">משקל</p><div class="card p16 stack">${weights.slice(0,5).map(w=>`<div class="row s13"><span class="m40">${hebDate(w.date)}</span><span dir="ltr">${w.kg} ק״ג</span></div>`).join("")||`<p class="s13 m30">אין מדידות</p>`}</div>${removeBtn}`},
login(){const up=authMode==="up";return`<div class="auth">
 <div class="auth-logo" dir="ltr">PRO<b>TRACK</b></div>
 <h1 class="auth-h">${up?"יצירת חשבון":"התחברות"}</h1><p class="auth-sub">${up?"כמה פרטים, ואתה בפנים.":"ברוך שובך. היכנס כדי להמשיך."}</p>
 <form class="auth-form" data-form="${up?"emailUp":"emailIn"}" novalidate>
  ${up?`<label class="auth-l">שם מלא<input id="lName" class="field sm" autocomplete="name" placeholder="השם שלך"></label>`:""}
  <label class="auth-l">${up?"אימייל":"שם משתמש"}<input id="lEmail" class="field sm" type="email" autocomplete="${up?"email":"username"}" placeholder="האימייל שלך" dir="ltr"></label>
  <label class="auth-l">סיסמה<span class="auth-pw"><input id="lPw" class="field sm" type="password" autocomplete="${up?"new-password":"current-password"}" placeholder="${up?"6 תווים לפחות":"הסיסמה שלך"}" dir="ltr"><button type="button" class="auth-eye" data-act="pwEye" aria-label="הצג סיסמה">${ic("eye")}</button></span></label>
  ${up?"":`<button type="button" class="auth-link" data-act="forgot">שכחתי סיסמה</button>`}
  <p id="lErr" class="s12 red" style="min-height:18px;margin:6px 0 0" aria-live="polite"></p>
  <button class="btn" type="submit">${up?"צור חשבון":"כניסה"}</button>
 </form>
 <div class="or"><span>או</span></div>
 <button class="btn2 auth-g" data-act="google"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 12.7 28l-6.5 5A20 20 0 0 0 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg> ${up?"הרשמה":"כניסה"} עם Google</button>
 <div class="auth-grow"></div>
 <div class="auth-foot"><p>${up?"כבר יש לך חשבון?":"אין לך חשבון עדיין?"}</p><button class="btn2" data-act="authMode" data-arg="${up?"in":"up"}">${up?"התחברות":"צור חשבון"}</button></div>
 </div>`}
};

const roleCard=()=>store.cloud?`<div class="card p16 mt24"><p class="s13 m55">מצב מאמן</p><p class="s12 m30 mt4" style="line-height:1.6">מוסיף לשונית "מתאמנים": מזמינים מתאמן במייל, ורואים את האימונים והמשקל שלו.</p><button class="mini mt12" data-act="toggleRole">${role==="coach"?"כבה מצב מאמן":"הפעל מצב מאמן"}</button></div>`:"";
async function loadTrainees(){traineesLoaded=true;try{trainees=await store.listTrainees()}catch(e){console.error(e);trainees=[];toast("טעינת המתאמנים נכשלה")}render()}
async function openTrainee(email){tv={email,status:"loading"};render();
 try{const inv=await store.traineeInfo(email);tv=inv?.traineeUid?{email,status:"ok",data:await store.loadTraineeData(inv.traineeUid)}:{email,status:"pending"}}
 catch(e){console.error(e);tv={email,status:"error"}}
 render()}
async function removeTrainee(em){try{await store.removeTrainee(em);traineesLoaded=false;tv={email:null,status:null};toast("המתאמן הוסר");go("trainees")}catch(e){console.error(e);toast("ההסרה נכשלה")}}
function nav(){let t=[["home","בית","home"],["workouts","אימונים","dumb"],["progress","התקדמות","trend"],["me","אני","user"]];
 if(role==="coach")t.splice(3,0,["trainees","מתאמנים","user"]);
 const act=view==="detail"?"workouts":view==="run"?"home":view==="ctrainee"?"trainees":view;
 return`<nav><div class="g" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k,l,i])=>`<button class="${act===k?"on":""}" data-act="go" data-arg="${k}">${ic(i)}<span>${l}</span></button>`).join("")}</div></nav>`}

function render(){app.innerHTML=`<div class="wrap${NONAV.has(view)?" nonav":""}">${V[view]()}</div>${NONAV.has(view)?"":nav()}`;renderModal();if(view==="progress")drawWeight()}

let roW=null;
function drawWeight(){const s=document.getElementById("wchart");if(!s)return;
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight,d=[...S.weights].reverse();const ks=d.map(x=>+x.kg);let mn=Math.min(...ks),mx=Math.max(...ks);if(mx-mn<1){mn-=.5;mx+=.5}
 const pl=36,pr=8,pt=10,pb=22,x=i=>pl+i*(W-pl-pr)/(d.length-1),y=v=>pt+(mx-v)*(H-pt-pb)/(mx-mn);
 const pts=d.map((p,i)=>`${x(i)},${y(+p.kg)}`).join(" ");const step=Math.max(1,Math.ceil(d.length/(W<360?3:5)));
 s.innerHTML=`<line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" stroke="#2A2A2E"/>
 <text x="${pl-6}" y="${y(mx)+4}" fill="rgba(255,255,255,.4)" font-size="11" text-anchor="end">${rnd(mx)}</text><text x="${pl-6}" y="${y(mn)+4}" fill="rgba(255,255,255,.4)" font-size="11" text-anchor="end">${rnd(mn)}</text>
 <polyline points="${pts}" fill="none" stroke="#E11D2E" stroke-width="2"/>${d.map((p,i)=>`<circle cx="${x(i)}" cy="${y(+p.kg)}" r="3" fill="#E11D2E"/>`).join("")}
 ${d.map((p,i)=>i%step===0||i===d.length-1?`<text x="${x(i)}" y="${H-6}" fill="rgba(255,255,255,.4)" font-size="11" text-anchor="middle">${shortDate(p.date)}</text>`:"").join("")}`};
 draw();if(roW)roW.disconnect();roW=new ResizeObserver(draw);roW.observe(s)}

/* modals */
function renderModal(){if(!modal){mroot.innerHTML="";return}const m=modal;let h="";
 if(m.t==="rest")h=`<p class="s13 m40" style="text-align:center">זמן מנוחה</p><p class="big" dir="ltr" id="restLeft">${fmtPace(m.left)}</p>
 <div class="stack mt24"><button class="btn2" data-act="rest30">+30 שניות</button><button class="btn" data-act="closeRest">דלג</button></div>`;
 if(m.t==="picker")h=`<h3>בחר תרגיל חלופי</h3><p class="s12 m40 mt4">במקום: ${esc(m.exclude)}${m.ctx==="detail"?" · יישמר בתוכנית":" · לאימון הזה בלבד"}</p>
 <input class="field sm mt12" placeholder="חיפוש לפי שם או שריר…" data-in="pq" value="${esc(pickQ)}"><div class="chips mt12" id="pickCats">${catChips()}</div><button class="addman mt12" data-act="manual">＋ הוספה ידנית</button><div class="mt12" id="pickList">${pickList(pickQ)}</div><button class="btn2 mt12" data-act="close">ביטול</button>`;
 if(m.t==="custom")h=`<button class="back" data-act="backPick">${ic("right")} חזרה לרשימה</button><h3>תרגיל חדש</h3><p class="s12 m40 mt4">יתווסף לספרייה ויחליף את: ${esc(m.exclude)}</p>
 <div class="stack mt16"><label><span class="lb2">שם התרגיל</span><input id="cName" class="field sm" placeholder="למשל: לחיצת רגליים"></label>
 <label><span class="lb2">קבוצת שריר</span><select id="cMus" class="field sm">${CATS.map(c=>`<option>${c}</option>`).join("")}</select></label>
 <div class="grid3"><label><span class="lb">סטים</span><input id="cSets" class="field" type="number" inputmode="numeric" dir="ltr" value="3"></label>
 <label><span class="lb">חזרות</span><input id="cReps" class="field" placeholder="10-12" dir="ltr" value="10-12"></label>
 <label><span class="lb">משקל (ק״ג)</span><input id="cW" class="field" type="number" inputmode="decimal" dir="ltr" placeholder="0"></label></div>
 <label class="tog"><input type="checkbox" id="cBw"><span>תרגיל במשקל גוף</span></label><label class="tog"><input type="checkbox" id="cHome"><span>אפשר לעשות בלי חדר כושר</span></label>
 <label><span class="lb2">קישור הדרכה (לא חובה)</span><input id="cUrl" class="field sm" placeholder="https://youtube.com/..." dir="ltr"></label></div>
 <p id="cErr" class="s12 red mt12"></p><div class="stack mt12"><button class="btn" data-act="saveCustom">הוסף והחלף</button><button class="btn2" data-act="close">ביטול</button></div>`;
 if(m.t==="info")h=infoHtml(m.name);
 if(m.t==="guide")h=`<h3>קישור הדרכה לתרגיל</h3><p class="s12 m40 mt4">${esc(m.name)}</p><input id="guideIn" class="field sm mt12" placeholder="https://..." dir="ltr" value="${esc(S.guides[m.name]||"")}">
 <div class="stack mt16"><button class="btn" data-act="saveGuide">שמור</button><button class="btn2" data-act="close">ביטול</button></div>`;
 if(m.t==="confirm"){const c={rmTrainee:["להסיר את המתאמן?","הקשר ייפסק והמתאמן לא יראה יותר את המאמן. הנתונים שלו לא נמחקים.","כן, הסר"],cancel:["לבטל את האימון?","הסטים שביצעת בסבב הזה לא יישמרו.","כן, בטל אימון"],early:["לסיים את האימון עכשיו?","יישמרו רק הסטים שהשלמת, והמחזור יתקדם לאימון הבא.","סיים ושמור"],wipe:["למחוק את כל הנתונים?","כל האימונים, הריצות, מדידות המשקל והתמונות יימחקו לצמיתות.","כן, מחק הכול"]}[m.k];
 h=`<h3>${c[0]}</h3><p class="s13 m40 mt8" style="line-height:1.6">${c[1]}</p><div class="stack mt20"><button class="btn" data-act="yes">${c[2]}</button><button class="btn2" data-act="close">חזרה</button></div>`}
 if(m.t==="rpe")h=`<h3>איך היה האימון?</h3><p class="s12 m40 mt8">דרג את המאמץ מ-1 (קל) עד 5 (קשה מאוד)</p><div class="rpe mt16">${[1,2,3,4,5].map(n=>`<button data-act="rate" data-arg="${n}">${n}</button>`).join("")}</div><button class="ghost mt8" data-act="rate" data-arg="0">דלג</button>`;
 if(m.t==="photo"){const p=S.photos.find(x=>x.id===m.id);h=`<img alt="" src="${esc(p?.src)}" style="width:100%;max-height:52vh;object-fit:contain;border-radius:10px"><p class="s12 m40 mt8">${p?hebDate(p.date):""}</p>
 <div class="stack mt12"><button class="btn2" data-act="close">סגור</button><button class="btn" data-act="delPhoto">מחק תמונה</button></div>`}
 if(m.t==="report")h=reportHtml();
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true">${h}</div></div>`}
function catChips(){const o=[["all","הכול"],["home","בלי חדר כושר"],...CATS.map(c=>[c,c])];
 return o.map(([k,l])=>`<button class="chip${pickCat===k?" on":""}" data-act="pickCat" data-arg="${esc(k)}">${esc(l)}</button>`).join("")}
function pickList(q){q=q.trim();pickQ=q;
 const ql=q.toLowerCase(),l=allEx().filter(e=>e.name!==modal.exclude&&(!q||e.name.includes(q)||(e.en||"").toLowerCase().includes(ql)||e.muscles.includes(q)||catOf(e).includes(q))
  &&(pickCat==="all"||(pickCat==="home"?e.home||e.weight==="bw":catOf(e)===pickCat)));
 if(!l.length)return`<p class="s12 m30" style="text-align:center;padding:16px 0">אין תוצאות.</p>`;
 return[...CATS,"אחר"].map(c=>{const g=l.filter(e=>catOf(e)===c);if(!g.length)return"";
  const cap=!q&&pickCat==="all"?12:400,more=g.length-cap;
  return`<p class="s12 m30 mt12 mb12">${esc(c)} · ${g.length}</p><div class="stack">${g.slice(0,cap).map(e=>`<div style="display:flex;gap:6px"><button class="pick" style="flex:1" data-act="pick" data-arg="${esc(e.name)}"><p class="s14">${esc(e.name)}</p><p class="s11 m40 mt4">${esc(e.muscles)} · ${e.sets}×${esc(e.repsLabel)}${e.home||e.weight==="bw"?" · בלי חדר כושר":""}${e.equip?" · "+esc(e.equip):""}${e.custom?" · שלי":""}</p></button><button class="pick" style="width:46px;flex:none;text-align:center" data-act="info" data-arg="${esc(e.name)}" aria-label="הסבר על ${esc(e.name)}">?</button></div>`).join("")}</div>${more>0?`<button class="mini w mt8" data-act="pickCat" data-arg="${esc(c)}">עוד ${more} ב${esc(c)}</button>`:""}`}).join("")}
function reportHtml(){const ws=weekStart().getTime(),we=ws+7*864e5,inW=x=>{const t=new Date(x.date).getTime();return t>=ws&&t<we};
 const w=S.workouts.filter(inW),r=S.runs.filter(inW),min=w.reduce((s,x)=>s+(x.duration_minutes||0),0)+r.reduce((s,x)=>s+(+x.minutes||0),0),km=r.reduce((s,x)=>s+(+x.km||0),0);
 const rows=["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"].map((d,i)=>{const t=ws+i*864e5,c=a=>a.filter(x=>{const v=new Date(x.date).getTime();return v>=t&&v<t+864e5}).length;return`<tr><td style="text-align:right">${d}</td><td>${c(w)}</td><td>${c(r)}</td></tr>`}).join("");
 return`<h3>דוח אימונים שבועי</h3><div class="rep" id="repBox"><b style="font-size:16px">דוח אימונים שבועי</b><p style="font-size:12px;color:#555;margin-top:2px">${hebDate(ws)} - ${hebDate(we-864e5)}</p>
 <div class="st"><div><b>${w.length}</b>אימוני כוח</div><div><b>${r.length}</b>ריצות</div><div><b>${Math.round(min)}</b>סה״כ דקות</div><div><b>${km.toFixed(1)}</b>סה״כ ק״מ</div></div>
 <table><thead><tr><th style="text-align:right">יום</th><th>כוח</th><th>ריצות</th></tr></thead><tbody>${rows}</tbody></table></div>
 <div class="stack mt16"><button class="btn" data-act="pdf">הורד PDF</button><button class="btn2" data-act="close">סגור</button></div>`}

function go(to){if(to.startsWith("detail:")){view="detail";arg=to.slice(7)}else if(to.startsWith("tr:")){view="ctrainee";arg=to.slice(3)}else view=to;modal=null;stopRest();render();window.scrollTo(0,0)}
function stopRest(){clearInterval(restTimer);restTimer=null}
function openRest(sec){modal={t:"rest",end:Date.now()+sec*1000,left:sec};renderModal();stopRest();restTimer=setInterval(()=>{if(!modal||modal.t!=="rest"){stopRest();return}modal.left=Math.max(0,Math.ceil((modal.end-Date.now())/1000));if(modal.left<=0){stopRest();modal=null;renderModal();try{navigator.vibrate&&navigator.vibrate(200)}catch(e){}return}const e=document.getElementById("restLeft");if(e)e.textContent=fmtPace(modal.left)},1000)}

function checkPr(set){const b=best(set.exerciseName,set.bodyweight),has=set.bodyweight?b.reps>0:b.weight>0;if(!has)return;
 const sb=sess.sets.filter(s=>s.done&&s.exerciseName===set.exerciseName).reduce((a,s)=>Math.max(a,set.bodyweight?+s.reps||0:+s.weight||0),0);
 const top=set.bodyweight?Math.max(b.reps,sb):Math.max(b.weight,sb),v=set.bodyweight?+set.reps:+set.weight;
 if(v>top)celebrate(set.bodyweight?`${set.reps} חזרות`:`${set.weight} ק״ג`)}
function finish(){const done=sess.sets.filter(s=>s.done);if(!done.length){sess=null;go("home");return}
 const p=prog(sess.key),rec={id:uid(),date:new Date().toISOString(),program_key:sess.key,program_name:p.name,duration_minutes:Math.max(1,Math.round((Date.now()-sess.started)/6e4)),exercises:group(done)};
 S.workouts.unshift(rec);S.settings.cycle_index=(S.settings.cycle_index+1)%CY().length;store.put("workouts",rec);store.meta();releaseWake();sess.savedId=rec.id;modal={t:"rpe"};renderModal()}

const A={
 go,
 start(k){sess={key:k,sets:buildSets(prog(k),lastWorkoutFor(k)),started:Date.now()};go("session");holdWake()},
 rest(s){S.settings.rest_seconds=+s;store.meta();render()},
 guideEdit(n){modal={t:"guide",name:n,back:modal&&modal.t==="info"?modal:null};renderModal()},
 saveGuide(){const v=document.getElementById("guideIn").value.trim();if(!safeUrl(v)){toast("הקישור צריך להתחיל ב-https://");return}S.guides[modal.name]=v;store.meta();const b=modal.back;modal=b;render()},
 swapDetail(i){const p=prog(arg);pickCat="all";pickQ="";modal={t:"picker",ctx:"detail",idx:+i,exclude:p.exercises[i].name};renderModal()},
 restore(i){const o=S.overrides[arg]||{};delete o[i];S.overrides[arg]=o;store.meta();render();toast("התרגיל המקורי הוחזר")},
 swapSess(){const c=sess.sets.find(s=>!s.done);pickCat="all";pickQ="";modal={t:"picker",ctx:"session",exclude:c.exerciseName};renderModal()},
 pick(name){const ex=byName(name);if(ex?.ext){const{ext,...rec}=ex;S.custom=S.custom||[];S.custom.push(rec);store.meta()}if(modal.ctx==="detail"){const o=S.overrides[arg]||{};if(PG()[arg].exercises[modal.idx].name===name)delete o[modal.idx];else o[modal.idx]=name;S.overrides[arg]=o;store.meta()}
 else{const ci=sess.sets.findIndex(s=>!s.done),c=sess.sets[ci],idx=c.exerciseIndex,doneOf=sess.sets.filter(s=>s.exerciseIndex===idx&&s.done).length;
  const nw=setsFor(ex,idx,lastSetMap(lastWorkoutFor(sess.key))).slice(doneOf);const keep=sess.sets.filter(s=>!(s.exerciseIndex===idx&&!s.done));
  const pos=keep.findIndex(s=>s.exerciseIndex>idx);if(doneOf){sess.sets.forEach(s=>{if(s.exerciseIndex===idx&&s.done)s.exerciseIndex=idx-0.5})}
  keep.splice(pos<0?keep.length:pos,0,...nw);sess.sets=keep}
 modal=null;render();toast("התרגיל הוחלף")},
 doneSet(){const ci=sess.sets.findIndex(s=>!s.done),c=sess.sets[ci];checkPr(c);c.done=true;if(ci===sess.sets.length-1){render();finish()}else{render();openRest(S.settings.rest_seconds)}},
 rest30(){modal.end+=30000;modal.left+=30;const e=document.getElementById("restLeft");if(e)e.textContent=fmtPace(modal.left)},
 closeRest(){stopRest();modal=null;renderModal()},
 confirm(k){modal={t:"confirm",k};renderModal()},
 yes(){const k=modal.k,em=modal.email;modal=null;if(k==="rmTrainee"){removeTrainee(em);return}if(k==="cancel"){sess=null;releaseWake();go("home")}else if(k==="early")finish();else{const keep=S.settings.rest_seconds;S=empty();S.settings.rest_seconds=keep;render();store.wipe().then(()=>toast("כל הנתונים נמחקו")).catch(()=>toast("המחיקה נכשלה, נסה שוב"))}},
 close(){modal=null;renderModal()},
 info(n){modal={t:"info",name:n,prev:modal&&modal.t==="picker"?modal:null};renderModal()},
 infoBack(){modal=modal.prev;renderModal()},
 pickCat(c){pickCat=c;document.getElementById("pickCats").innerHTML=catChips();document.getElementById("pickList").innerHTML=pickList(pickQ)},
 addTrainee(){const g=id=>document.getElementById(id),err=g("tErr"),mail=g("tMail").value.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)){err.textContent="צריך אימייל תקין.";return}
  store.addTrainee({email:mail,name:g("tName").value.trim(),phone:g("tPhone").value.trim()}).then(()=>{traineesLoaded=false;toast("המתאמן הוזמן");render()}).catch(e=>{console.error(e);err.textContent="לא הצלחתי להזמין. ייתכן שכבר קיימת הזמנה למייל הזה."})},
 rmTrainee(em){modal={t:"confirm",k:"rmTrainee",email:em};renderModal()},
 async toggleRole(){const next=role==="coach"?"athlete":"coach";try{await store.setRole(next);role=next;traineesLoaded=false;if(next==="athlete"&&(view==="trainees"||view==="ctrainee"))go("me");else render();toast(next==="coach"?"מצב מאמן הופעל":"מצב מאמן כובה")}catch(e){console.error(e);toast("השינוי נכשל")}},
 rate(n){const w=S.workouts.find(x=>x.id===sess.savedId);if(w&&+n){w.rpe=+n;store.put("workouts",w)}sess=null;go("home");toast("האימון נשמר")},
 runType(k){runType=k;render()},
 saveRun(){const err=document.getElementById("rerr");const val=id=>document.getElementById(id)?.value;
 if(DIST.includes(runType)){const km=parseFloat(val("rkm")),mn=parseFloat(val("rmin")),pc=parsePace(val("rpace"));
  if([km>0,mn>0,pc>0].filter(Boolean).length<2){err.textContent="מלא לפחות שניים מהשלושה: ק״מ, זמן או קצב.";return}
  addRun({id:uid(),date:new Date().toISOString(),run_type:runType,km:km>0?km:+(mn*60/pc).toFixed(2),minutes:mn>0?mn:+(km*pc/60).toFixed(1),pace_seconds:pc>0?pc:Math.round(mn*60/km)})}
 else addRun({id:uid(),date:new Date().toISOString(),run_type:runType,minutes:parseFloat(val("rmin"))||0,rounds:parseFloat(val("rrounds"))||0});
 render();toast("הריצה נשמרה")},
 saveKg(){const kg=parseFloat(document.getElementById("kgIn").value);if(!kg)return;const wr={id:uid(),date:new Date().toISOString(),kg};S.weights.unshift(wr);store.put("weights",wr);render();toast("המשקל נשמר")},
 photo(id){modal={t:"photo",id};renderModal()},
 delPhoto(){const p=S.photos.find(x=>x.id===modal.id);S.photos=S.photos.filter(x=>x.id!==modal.id);modal=null;if(p)store.delPhoto(p);render()},
 report(){modal={t:"report"};renderModal()},
 manual(){modal={...modal,t:"custom"};renderModal();document.getElementById("cName").focus()},
 backPick(){modal={...modal,t:"picker"};renderModal()},
 saveCustom(){const g=id=>document.getElementById(id),name=g("cName").value.trim(),err=g("cErr");
  if(!name){err.textContent="צריך לתת שם לתרגיל.";return}
  if(byName(name)){err.textContent="כבר יש תרגיל בשם הזה. בחר אותו מהרשימה.";return}
  const url=g("cUrl").value.trim();if(url&&!safeUrl(url)){err.textContent="הקישור צריך להתחיל ב-https://";return}
  const bw=g("cBw").checked,repsLabel=g("cReps").value.trim()||"10",reps=parseInt(repsLabel)||10,sets=Math.min(10,Math.max(1,parseInt(g("cSets").value)||3));
  S.custom=S.custom||[];S.custom.push({name,home:g("cHome").checked,muscles:g("cMus").value.trim()||"כל הגוף",sets,reps,repsLabel,weight:bw?"bw":(parseFloat(g("cW").value)||0),rest:null,restLabel:"—",guide:url,custom:true});
  store.meta();modal={...modal,t:"picker"};A.pick(name)},

};
const IN={
 w(v){sess.sets.find(s=>!s.done).weight=v},r(v){sess.sets.find(s=>!s.done).reps=v},
 pq(v){document.getElementById("pickList").innerHTML=pickList(v)},
 km(v,t){runCalc("km")},min(){runCalc("min")},pace(){runCalc("pace")}
};
function runCalc(f){const g=id=>document.getElementById(id),K=g("rkm"),M=g("rmin"),P=g("rpace");g("rerr").textContent="";
 const km=parseFloat(K.value),mn=parseFloat(M.value),pc=parsePace(P.value);
 if(f==="km"){if(km>0&&mn>0)P.value=fmtPace(mn*60/km);else if(km>0&&pc>0)M.value=rnd(km*pc/60)}
 else if(f==="min"){if(km>0&&mn>0)P.value=fmtPace(mn*60/km);else if(mn>0&&pc>0)K.value=rnd(mn*60/pc,2)}
 else if(km>0&&pc>0)M.value=rnd(km*pc/60);else if(mn>0&&pc>0)K.value=rnd(mn*60/pc,2)}

document.addEventListener("click",e=>{const t=e.target.closest("[data-act]");if(!t)return;e.preventDefault();A[t.dataset.act]?.(t.dataset.arg,t)});
document.addEventListener("submit",e=>{const f=e.target.closest("[data-form]");if(!f)return;e.preventDefault();A[f.dataset.form]?.()});
document.addEventListener("input",e=>{const t=e.target.closest("[data-in]");if(t)IN[t.dataset.in]?.(t.value,t)});
document.addEventListener("change",e=>{if(e.target.id!=="photoIn")return;const f=e.target.files?.[0];e.target.value="";if(!f)return;const r=new FileReader();
 r.onload=()=>{const img=new Image();img.onload=()=>{const sc=Math.min(1,1080/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext("2d").drawImage(img,0,0,c.width,c.height);
 const dataUrl=c.toDataURL("image/jpeg",.82);toast("מעלה תמונה…");c.toBlob(async blob=>{try{const rec=await store.addPhoto(blob,dataUrl,uid());S.photos.unshift(rec);store.put("photos",rec);render();toast("התמונה נשמרה")}catch(err){console.error(err);toast("העלאת התמונה נכשלה")}},"image/jpeg",.82)};img.src=r.result};r.readAsDataURL(f)});

/* ---------- app (real version) additions ---------- */
function addRun(r){S.runs.unshift(r);store.put("runs",r)}
let wake=null;
async function holdWake(){try{wake=await navigator.wakeLock?.request("screen")}catch(e){wake=null}}
function releaseWake(){try{wake?.release()}catch(e){}wake=null}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&sess&&!wake)holdWake()});
const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone;
function installHint(){if(standalone())return"";const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
 return`<div class="card p16 mt24"><p class="s13 m55">התקנה בטלפון</p><p class="s13 mt8" style="line-height:1.6">${ios?"ב-Safari: לחץ על כפתור השיתוף ובחר \"הוסף למסך הבית\".":"ב-Chrome: לחץ על ⋮ ובחר \"התקן אפליקציה\" או \"הוסף למסך הבית\"."}</p>
 ${deferredInstall?`<button class="btn mt12" data-act="install">התקן עכשיו</button>`:""}</div>`}
let deferredInstall=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;if(view==="me")render()});
const AUTH_ERR={"pt/no-name":"צריך להזין שם.","auth/invalid-email":"האימייל לא תקין.","auth/missing-password":"צריך להזין סיסמה.","auth/weak-password":"הסיסמה צריכה להיות באורך 6 תווים לפחות.","auth/email-already-in-use":"כבר יש חשבון עם האימייל הזה. לחץ \"כניסה\".","auth/invalid-credential":"האימייל או הסיסמה לא נכונים.","auth/wrong-password":"האימייל או הסיסמה לא נכונים.","auth/user-not-found":"אין חשבון עם האימייל הזה. לחץ \"הרשמה\".","auth/too-many-requests":"יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.","auth/network-request-failed":"אין חיבור לאינטרנט.","auth/popup-closed-by-user":"החלון נסגר לפני שהכניסה הסתיימה.","auth/unauthorized-domain":"הכתובת הזו עוד לא אושרה ב-Firebase (Authorized domains).","auth/operation-not-allowed":"כניסה עם אימייל וסיסמה עוד לא הופעלה ב-Firebase (Authentication › Sign-in method).","auth/configuration-not-found":"Authentication עוד לא הופעל בפרויקט ב-Firebase.","auth/popup-blocked":"הדפדפן חסם את חלון הכניסה של Google. אפשר חלונות קופצים לאתר ונסה שוב, או היכנס עם אימייל וסיסמה.","auth/operation-not-supported-in-this-environment":"כניסה עם Google לא נתמכת כשהאפליקציה פתוחה מהאייקון במסך הבית. פתח אותה בדפדפן, או היכנס עם אימייל וסיסמה.","auth/cancelled-popup-request":"החלון נסגר לפני שהכניסה הסתיימה."};
const authErr=e=>{const el=document.getElementById("lErr");if(el)el.textContent=AUTH_ERR[e?.code]||("משהו השתבש. נסה שוב."+(e?.code?" ("+e.code+")":""));console.error(e)};
const creds=()=>[document.getElementById("lEmail").value.trim(),document.getElementById("lPw").value];
Object.assign(A,{
 google(){store.signInGoogle().catch(authErr)},
 emailIn(){const[e,p]=creds();store.signInEmail(e,p).catch(authErr)},
 emailUp(){const[e,p]=creds(),n=(document.getElementById("lName")?.value||"").trim();if(!n){authErr({code:"pt/no-name"});return}store.signUpEmail(e,p,n).catch(authErr)},
 authMode(m){authMode=m==="up"?"up":"in";render()},
 pwEye(){const i=document.getElementById("lPw");if(i)i.type=i.type==="password"?"text":"password"},
 forgot(){const[e]=creds();if(!e){authErr({code:"auth/invalid-email"});return}store.resetPassword(e).then(()=>{document.getElementById("lErr").textContent="שלחנו לך מייל לאיפוס הסיסמה."}).catch(authErr)},
 logout(){store.logout()},
 async install(){if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;render()},
 async pdf(){const box=document.getElementById("repBox");if(!box)return;toast("מכין PDF…");
  try{const[{default:html2canvas},{jsPDF}]=await Promise.all([import("html2canvas"),import("jspdf")]);
   const c=await html2canvas(box,{backgroundColor:"#ffffff",scale:2});const pdf=new jsPDF({orientation:"portrait",unit:"pt",format:"a4"});
   const W=pdf.internal.pageSize.getWidth()-40;pdf.addImage(c.toDataURL("image/png"),"PNG",20,20,W,c.height*W/c.width);pdf.save("protrack-weekly.pdf")}
  catch(e){console.error(e);toast("יצירת ה-PDF נכשלה")}}
});

/* ---------- onboarding: personal program for a new user ---------- */
const OBS=(p)=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const OI={dumb:'<path d="M6.5 6v12M17.5 6v12M3 9.5v5M21 9.5v5M6.5 12h11"/>',body:'<circle cx="12" cy="5" r="2.2"/><path d="M5 9h14M12 9v5l-3 7M12 14l3 7"/>',run:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',mix:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',flame:'<path d="M12 22c4 0 7-3 7-7 0-5-4-7-5-11-2 3-3 4-5 5-2 2-4 4-4 6 0 4 3 7 7 7z"/>',zap:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',up:'<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',back:'<path d="m9 18 6-6-6-6"/>',check:'<path d="M20 6 9 17l-5-5"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',home:'<path d="M3 10 12 3l9 7v11H3z"/><path d="M9 21v-6h6v6"/>',gym:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M10 21v-4h4v4"/>'};
let ob=null;
const obNew=()=>({step:0,sex:"m",age:28,height:175,weight:78,days:4,type:"weights",goal:"muscle",place:"gym",...(S.profile||{}),step:0});
const OB_TYPES=[["weights","dumb","כוח במשקולות","מוטות, משקולות ומכונות"],["bodyweight","body","משקל גוף","שכיבות סמיכה, מתח, סקוואט"],["run","run","ריצה וקרדיו","ריצה בשילוב אימוני כוח"],["mixed","mix","משולב","קצת מהכול"]];
const OB_GOALS=[["muscle","dumb","בניית שריר","3 סטים × 8-12 חזרות"],["strength","zap","כוח","פחות חזרות, יותר משקל"],["fat","flame","ירידה במשקל","יותר חזרות, פחות מנוחה"]];
const OB_RANGE={age:[14,90,1],height:[130,220,1],weight:[35,200,1]};
const WEEKDAYS=["א","ב","ג","ד","ה","ו","ש"],DAYMAP={2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5]};
function obTop(){const segs=[1,2,3,4,5].map(k=>`<i class="${k<=ob.step?"on":""}"></i>`).join("");
 return`<div class="ob-top"><button class="ob-ib" data-act="ob" data-arg="back" aria-label="חזרה">${OBS(OI.back)}</button><div class="ob-segs" role="progressbar" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${Math.min(ob.step,5)}">${segs}</div>${ob.step<5?`<button class="ob-skip" data-act="ob" data-arg="skip">דלג</button>`:""}</div>`}
function obStep(lbl,k,u){return`<div class="ob-card ob-stp"><button class="ob-ib" data-act="ob" data-arg="inc:${k}:1" aria-label="הוסף">${OBS(OI.plus)}</button><div><p class="ob-lbl">${lbl}</p><p><span class="ob-n">${ob[k]}</span><span class="ob-u">${u}</span></p></div><button class="ob-ib" data-act="ob" data-arg="inc:${k}:-1" aria-label="הפחת">${OBS(OI.minus)}</button></div>`}
const obCheck=`<span class="ob-tick">${OBS(OI.check)}</span>`;
V.onb=function(){if(!ob)ob=obNew();const s=ob.step,P=(e,h,sub)=>`<p class="ob-eye">${e}</p><h1 class="ob-h">${h}</h1><p class="ob-sub">${sub}</p>`;
 if(s===0)return`<div class="ob">
  <div class="ob-ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="104" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="14"/><circle class="ob-arc" cx="120" cy="120" r="104" fill="none" stroke="#e11d2e" stroke-width="14" stroke-linecap="round" transform="rotate(-90 120 120)"/><circle cx="120" cy="120" r="80" fill="#0d0d0f"/></svg><span>${OBS(OI.zap).replace('width="22" height="22"','width="60" height="60"')}</span></div>
  <p class="ob-eye" style="text-align:center">פחות מדקה</p><h1 class="ob-h" style="text-align:center">בוא נבנה לך<br>תוכנית אימונים</h1><p class="ob-sub" style="text-align:center">5 שאלות קצרות, ותוכנית שמתאימה לך.</p>
  <div class="ob-grow"></div>
  ${[["cal","לפי הימים שלך","2 עד 6 אימונים בשבוע"],["target","לפי המטרה שלך","שריר, כוח או ירידה במשקל"],["up","מעקב התקדמות","שיאים, משקל ונפח אימון"]].map(([i,b,sm])=>`<div class="ob-feat"><span class="ob-ic">${OBS(OI[i])}</span><div><b>${b}</b><small>${sm}</small></div></div>`).join("")}
  <button class="btn mt20" data-act="ob" data-arg="next">בוא נתחיל</button><button class="ghost mt8" data-act="ob" data-arg="skip">יש לי כבר תוכנית, אגדיר לבד</button></div>`;
 if(s===1)return`<div class="ob">${obTop()}${P("שלב 1 · עליך","ספר לנו עליך","כדי להתאים עומסים ולעקוב אחרי ההתקדמות.")}
  <p class="ob-label">מין</p><div class="ob-seg"><button class="${ob.sex==="m"?"on":""}" data-act="ob" data-arg="set:sex:m">גבר</button><button class="${ob.sex==="f"?"on":""}" data-act="ob" data-arg="set:sex:f">אישה</button></div>
  <p class="ob-label">נתונים</p>${obStep("גיל","age","שנים")}${obStep("גובה","height","ס״מ")}${obStep("משקל","weight","ק״ג")}
  <div class="ob-grow"></div><button class="btn mt20" data-act="ob" data-arg="next">המשך</button></div>`;
 if(s===2){const d=+ob.days;return`<div class="ob">${obTop()}${P("שלב 2 · זמינות","כמה פעמים בשבוע?","בחר מספר שתוכל לעמוד בו לאורך זמן.")}
  <div class="ob-hero"><span class="ob-big">${d}</span><span class="ob-u">אימונים<br>בשבוע</span></div>
  <div class="ob-days">${[2,3,4,5,6].map(n=>`<button class="ob-card ob-n ${n===d?"sel":""}" data-act="ob" data-arg="set:days:${n}" aria-pressed="${n===d}">${n}</button>`).join("")}</div>
  <div class="ob-card ob-note"><span class="ob-ic">${OBS(OI.mix)}</span><div><b>חלוקה: ${esc(splitLabel(ob))}</b><small>${d<=3?"כל שריר עובד בכל אימון":d===4?"כל שריר מקבל 2 אימונים בשבוע":"כל קבוצת שרירים מקבלת אימון משלה"}</small></div></div>
  <div class="ob-grow"></div><button class="btn mt20" data-act="ob" data-arg="next">המשך</button></div>`}
 if(s===3)return`<div class="ob">${obTop()}${P("שלב 3 · סגנון","איך אתה אוהב להתאמן?","אפשר לשנות בכל רגע.")}
  <div class="ob-grid">${OB_TYPES.map(([k,i,b,sm])=>`<button class="ob-card ob-tile ${ob.type===k?"sel":""}" data-act="ob" data-arg="set:type:${k}" aria-pressed="${ob.type===k}">${ob.type===k?obCheck:""}<span class="ob-ic">${OBS(OI[i])}</span><b>${b}</b><small>${sm}</small></button>`).join("")}</div>
  <div class="ob-grow"></div><button class="btn mt20" data-act="ob" data-arg="next">המשך</button></div>`;
 if(s===4)return`<div class="ob">${obTop()}${P("שלב 4 · מטרה","מה המטרה?","קובע את טווח החזרות והמנוחה.")}
  ${OB_GOALS.map(([k,i,b,sm])=>`<button class="ob-card ob-row ${ob.goal===k?"sel":""}" data-act="ob" data-arg="set:goal:${k}" aria-pressed="${ob.goal===k}"><span class="ob-ic">${OBS(OI[i])}</span><div><b>${b}</b><small>${sm}</small></div>${ob.goal===k?obCheck:""}</button>`).join("")}
  ${ob.type==="bodyweight"?"":`<p class="ob-label">איפה תתאמן?</p><div class="ob-seg"><button class="${ob.place==="gym"?"on":""}" data-act="ob" data-arg="set:place:gym">${OBS(OI.gym)} חדר כושר</button><button class="${ob.place==="home"?"on":""}" data-act="ob" data-arg="set:place:home">${OBS(OI.home)} בבית</button></div>`}
  <div class="ob-grow"></div><button class="btn mt20" data-act="ob" data-arg="build">בנה לי תוכנית</button></div>`;
 const pl=ob.plan,first=pl.workouts[pl.cycle[0]].exercises[0],days=ob.type==="run"?DAYMAP[Math.max(2,Math.min(6,+ob.days))]:DAYMAP[+ob.days];let li=0;
 const wk=WEEKDAYS.map((d,i)=>{const on=days.includes(i);const L=on?pl.workouts[pl.cycle[li++%pl.cycle.length]].letter:"·";return`<div class="${on?"on":""}"><span>${d}</span><b>${L}</b></div>`}).join("");
 const tName={weights:"כוח במשקולות",bodyweight:"משקל גוף",run:"ריצה וכוח",mixed:"משולב"}[ob.type],gName={muscle:"בניית שריר",strength:"כוח",fat:"ירידה במשקל"}[ob.goal];
 return`<div class="ob">${obTop()}<p class="ob-eye">מוכן</p><h1 class="ob-h">התוכנית שלך</h1><p class="ob-sub">${tName} · ${gName} · ${ob.place==="home"||ob.type==="bodyweight"?"בבית":"חדר כושר"}</p>
  <div class="ob-stats"><div class="ob-card"><p class="ob-n">${pl.cycle.length}</p><small>אימונים בסבב</small></div><div class="ob-card"><p class="ob-n" dir="ltr">${first.sets}×${esc(first.repsLabel)}</p><small>סטים × חזרות</small></div><div class="ob-card"><p class="ob-n">${esc(first.restLabel)}</p><small>מנוחה</small></div></div>
  <p class="ob-label">השבוע שלך${ob.type==="run"?" · בשאר הימים: ריצה":""}</p><div class="ob-week">${wk}</div>
  <p class="ob-label">האימונים</p>${pl.cycle.map(k=>{const w=pl.workouts[k];return`<div class="ob-card ob-plan"><span class="ob-lt">${w.letter}</span><div><b>אימון ${w.letter} · ${esc(w.name)}</b><small>${w.exercises.length} תרגילים · ${w.exercises.map(e=>esc(e.name)).slice(0,3).join(", ")}…</small></div></div>`}).join("")}
  <p class="note mt12">אפשר להחליף כל תרגיל אחר כך במסך האימונים.</p>
  <button class="btn mt20" data-act="ob" data-arg="apply">התחל להתאמן</button><button class="ghost mt8" data-act="ob" data-arg="back">חזרה ושינוי</button></div>`};
A.ob=function(a){const[c,k,v]=String(a).split(":");
 if(c==="next"){ob.step=Math.min(4,ob.step+1)}
 else if(c==="back"){if(ob.step===0){A.ob("skip");return}ob.step-=1}
 else if(c==="set"){ob[k]=k==="days"?+v:v}
 else if(c==="inc"){const[mn,mx]=OB_RANGE[k];ob[k]=Math.max(mn,Math.min(mx,(+ob[k])+(+v)))}
 else if(c==="build"){ob.plan=buildPlan(ob,byName);ob.step=5}
 else if(c==="skip"){S.settings.onboarded=true;store.meta();ob=null;go("home");return}
 else if(c==="apply"){const{plan,step,...profile}=ob;S.plan=plan;S.profile=profile;S.settings.onboarded=true;S.settings.cycle_index=0;
  if(+profile.weight&&(!S.weights[0]||+S.weights[0].kg!==+profile.weight)){const wr={id:uid(),date:new Date().toISOString(),kg:+profile.weight};S.weights.unshift(wr);store.put("weights",wr)}
  store.meta();ob=null;go("home");toast("התוכנית שלך מוכנה");return}
 render();window.scrollTo(0,0)};
A.obStart=function(){ob=obNew();ob.step=1;go("onb")};
A.planReset=function(){S.plan=null;S.settings.cycle_index=0;store.meta();render();toast("חזרת לתוכנית המקורית")};
const planCard=()=>`<div class="card p16 mt24"><p class="s13 m55">התוכנית שלי</p><p class="s14 mt4">${S.plan?`${esc(S.plan.label)} · ${S.plan.cycle.length} אימונים בסבב`:"התוכנית המקורית: א׳ ג׳ ה׳"}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap" class="mt12"><button class="mini" data-act="obStart">בנה לי תוכנית חדשה</button>${S.plan?`<button class="mini" data-act="planReset">חזרה לתוכנית המקורית</button>`:""}</div></div>`;

store.bind(()=>S,e=>toast(e?.message==="storage-full"?"האחסון במכשיר מלא, חלק מהנתונים לא נשמרו":"השמירה נכשלה. בדוק את החיבור לאינטרנט"));
app.innerHTML=`<div class="wrap"><p class="s13 m40">טוען…</p></div>`;
store.init(async u=>{
 if(!u){user=null;S=empty();sess=null;modal=null;view="login";render();return}
 user=u;app.innerHTML=`<div class="wrap"><p class="s13 m40">טוען את הנתונים שלך…</p></div>`;
 const within=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(Object.assign(new Error("timeout"),{code:"timeout"})),ms))]);
 try{S=await within(store.load(),15000)}catch(e){console.error(e);
  const why=e?.code==="timeout"?"החיבור למסד הנתונים לא הגיב.":e?.code==="permission-denied"?"אין הרשאה לקרוא את הנתונים.":"טעינת הנתונים נכשלה"+(e?.code?" ("+e.code+")":"")+".";
  app.innerHTML=`<div class="wrap"><h1>לא הצלחנו לטעון את הנתונים</h1><p class="s14 m55 mt12" style="line-height:1.7">${why} בדרך כלל זה אומר שב-Firebase עוד לא נוצר Firestore Database, או שהחוקים שלו לא פורסמו.</p><button class="btn mt24" onclick="location.reload()">נסה שוב</button><button class="ghost mt8" onclick="document.dispatchEvent(new Event('pt-logout'))">התנתקות</button></div>`;
  return}
 role=await within(store.roleOf(),8000).catch(()=>"athlete");
 const coachName=await within(store.claimInvite(),8000).catch(()=>null);
 if(coachName)setTimeout(()=>toast(`חובר למאמן: ${coachName}`),600);
loadExt();
 const fresh=!S.settings.onboarded&&!S.plan&&!S.profile&&!S.workouts.length&&!S.runs.length;
 view=fresh?"onb":"home";if(fresh)ob=null;render();
}).catch(e=>{console.error(e);app.innerHTML=`<div class="wrap"><p class="s14">לא הצלחנו להתחבר ל-Firebase. בדוק את ההגדרות ב-firebase-config.js.</p></div>`});

document.addEventListener("pt-logout",()=>store.logout());
if("serviceWorker" in navigator&&import.meta.env.PROD)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
