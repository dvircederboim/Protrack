import "./style.css";
import * as store from "./store.js";
import { empty } from "./store.js";
import { buildPlan, splitLabel, scheme } from "./plan.js";
import { Muscles } from "./muscles.js";
import { musclesOf } from "./muscle-exercises.js";
import { live } from "./live.js";
import{encName,decName,inviteText}from"./invite.js";
import { LANG, LOC, tr, setLang, loadDict, watchRoot, ready as I18N_READY } from "./i18n.js";

const APP_VERSION = "1.0.0";
let user = null;
const WD7=LANG==="en"?["S","M","T","W","T","F","S"]:["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"];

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
const PG=()=>(S.coachPlan||S.plan)?.workouts||DEFAULT_PROGRAM;
const CY=()=>(S.coachPlan||S.plan)?.cycle||["a","b","c"];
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
function loadExt(){loadDict("exercises").catch(()=>{});fetch("./exercises.json").then(r=>r.ok?r.json():[]).then(a=>{EXT=a.map(x=>({name:x.n,en:x.en,muscles:x.c,equip:x.e,home:x.h,sets:3,reps:10,repsLabel:"8-12",weight:x.h?"bw":0,rest:90,restLabel:"90 שנ׳",guide:"",img:x.i?IMG+x.i:"",tips:x.t||[],video:x.v||"",base:!!x.base,ext:true})).sort((a,b)=>a.name.localeCompare(b.name,"he"));
 if(modal?.t==="picker"){const el=document.getElementById("pickList");if(el)el.innerHTML=pickList(pickQ)}}).catch(()=>{})}
const allEx=()=>{const own=[...BASE,...LIB,...(S.custom||[])],have=new Set(own.map(e=>e.name));return[...own,...EXT.filter(e=>!e.base&&!have.has(e.name))]};
const extInfo=n=>EXT.find(e=>e.name===n)||null;
const byName=n=>allEx().find(e=>e.name===n)||xlFind76(n);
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
const hebDate=v=>new Date(v).toLocaleDateString(LOC,{day:"numeric",month:"numeric",year:"2-digit"});
const shortDate=v=>new Date(v).toLocaleDateString(LOC,{day:"2-digit",month:"2-digit"});
function weekly(){const f=weekStart().getTime();return S.workouts.filter(w=>dayKey(w.date)>=f).length+S.runs.filter(r=>dayKey(r.date)>=f).length}
function streak(){const days=new Set([...S.workouts,...S.runs].map(x=>dayKey(x.date)));if(!days.size)return 0;const t=dayKey(new Date()),D=864e5;let c=days.has(t)?t:days.has(t-D)?t-D:null;if(c===null)return 0;let n=0;while(days.has(c)){n++;c-=D}return n}

/* run math */
function parsePace(v){const r=String(v||"").trim();if(!r)return 0;const p=r.split(/[:.]/);if(p.length===1){const m=parseFloat(p[0]);return isFinite(m)?Math.round(m*60):0}return(parseInt(p[0])||0)*60+(parseInt(p[1].padEnd(2,"0").slice(0,2))||0)}
function fmtPace(s){const t=Math.round(s);return`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`}
const rnd=(v,d=1)=>String(Math.round(v*10**d)/10**d);
const runLabel=k=>(RUN_TYPES.find(t=>t[0]===k)||[,"ריצה"])[1];

/* icons */
const IC={check:'<path d="M20 6 9 17l-5-5"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 dumb:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
 trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
 left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',
 swap:'<path d="M7 4 3 8l4 4"/><path d="M3 8h13a5 5 0 0 1 0 10h-1"/>',
 play:'<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
 trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'};
const ic=(n,c="i")=>`<svg class="${c}" data-i="${n}" viewBox="0 0 24 24">${IC[n]}</svg>`;

/* state */
let authMode="in",newCoach=false;let view="home",arg=null,sess=null,modal=null,runType="easy",restTimer=null;
let role="athlete",trainees=[],traineesLoaded=false,tv={email:null,status:null};
const NONAV=new Set(["session","login","onb"]);
const app=document.getElementById("app"),mroot=document.getElementById("modal");
/* the same screen or sheet is always updated in place, never rebuilt (see live.js) */
live(app,h=>h.trimStart().startsWith('<div class="wrap')?role+"|"+view+"|"+(typeof arg==="object"?"":arg):null);live(mroot,()=>modal?.t||null);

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
 <button hidden class="btn2" style="width:52px;flex:none" data-act="guideEdit" data-arg="${esc(n)}" aria-label="${mine?"החלף קישור לסרטון":"הוסף קישור לסרטון"}"><svg class="i" viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div>
 <button class="ghost mt8" data-act="close">סגור</button>`}

const V={
home(){const p=prog(CY()[S.settings.cycle_index%CY().length]);
 return`<p class="s13 m40">${new Date().toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"})}</p>
 <h1>מה בתוכנית היום?</h1>${coachHome()}
 <div class="card p20 mt24"><div class="row"><span class="pill">האימון הבא</span><span class="s13 m40">אימון ${p.letter}</span></div>
 <h2 class="mt16">${esc(p.name)}</h2><p class="s13 m40 mt4">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
 <button class="btn mt20" data-act="start" data-arg="${p.key}">התחל אימון</button></div>
 <div class="grid2 mt12">${tile(`<bdi>${weekly()}/${S.profile?.days||5}</bdi>`,"אימונים השבוע")}${tile(streak()+" ימים","ברצף")}</div>
 <p class="s12 m30 mt24 mb12">עוד היום</p>
 <button class="card listrow" data-act="go" data-arg="run"><span class="ico red">${ic("act")}</span><span style="flex:1"><span class="s15" style="display:block">ריצה</span><span class="s12 m40">בחירת סוג אימון</span></span><span class="m30">${ic("left")}</span></button>`},
workouts(){return`<h1>האימונים שלי</h1><p class="s13 m40 mt4">סבב של ${CY().length===2?"שני":NUMW[CY().length]} אימונים: ${CY().map(k=>PG()[k].letter+"׳").join(" ")}${S.plan?` · ${esc(S.plan.label)}`:""}</p>
 <div class="stack mt24">${CY().map(k=>{const p=prog(k);return`<button class="card p20" style="display:block;width:100%" data-act="go" data-arg="detail:${k}">
 <div class="row"><span class="s12 red">אימון ${p.letter}</span><span class="s12 m40">${p.exercises.length} תרגילים</span></div>
 <h2 class="mt8" style="font-size:20px">${esc(p.name)}</h2>
 <div class="row mt16"><span class="s12 m40">${totalSets(p)} סטים</span><span class="tag" style="border:1px solid var(--line);color:#fff;padding:6px 16px">פתח</span></div></button>`}).join("")}</div>`},
detail(){const p=prog(arg),prev=lastWorkoutFor(p.key);
 return`${back("workouts")}<p class="s12 red">אימון ${p.letter}</p><h1>${esc(p.name)}</h1><p class="s13 m40 mt4">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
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
 return`${back("home")}<div class="row s12 m40"><span>אימון ${p.letter} · ${esc(p.name)}</span><span dir="ltr">${done}/${sets.length} סטים</span></div>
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
 <div class="wl">${WD7.map(x=>`<span>${x}</span>`).join("")}</div>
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
 <div class="stack mt12"><input id="tName" class="field sm" placeholder="שם"><input id="tMail" class="field sm" type="email" placeholder="אימייל" dir="ltr"><input id="tPhone" class="field sm" type="tel" placeholder="טלפון" dir="ltr"><input id="tAge" class="field sm" type="number" min="10" max="99" inputmode="numeric" placeholder="גיל (לא חובה)"></div>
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
 <h1 class="auth-h">${up?"חשבון מאמן חדש":"התחברות"}</h1><p class="auth-sub">${up?"פותחים חשבון, ומוסיפים מתאמנים מתוך האפליקציה.":"מתאמנים: השתמשו בשם המשתמש והסיסמה שקיבלתם מהמאמן."}</p>
 <form class="auth-form" data-form="${up?"emailUp":"emailIn"}" novalidate>
  ${up?`<label class="auth-l">שם מלא<input id="lName" class="field sm" autocomplete="name" placeholder="השם שלך"></label>`:""}
  <label class="auth-l">${up?"אימייל":"שם משתמש"}<input id="lEmail" class="field sm" type="${up?"email":"text"}" autocomplete="${up?"email":"username"}" autocapitalize="none" spellcheck="false" placeholder="${up?"האימייל שלך":"שם משתמש או אימייל"}" dir="ltr"></label>
  <label class="auth-l">סיסמה<span class="auth-pw"><input id="lPw" class="field sm" type="password" autocomplete="${up?"new-password":"current-password"}" placeholder="${up?"6 תווים לפחות":"הסיסמה שלך"}" dir="ltr"><button type="button" class="auth-eye" data-act="pwEye" aria-label="הצג סיסמה">${ic("eye")}</button></span></label>
  ${up?"":`<button type="button" class="auth-link" data-act="forgot">שכחתי סיסמה</button>`}
  <p id="lErr" class="s12 red" style="min-height:18px;margin:6px 0 0" aria-live="polite"></p>
  <button class="btn" type="submit">${up?"צור חשבון":"כניסה"}</button>
 </form>
 <div class="auth-grow"></div>
 <div class="auth-foot"><p>${up?"כבר יש לך חשבון?":"מאמן ואין לך חשבון?"}</p><button class="btn2" data-act="authMode" data-arg="${up?"in":"up"}">${up?"התחברות":"צור חשבון"}</button></div>
 </div>`}
};

const roleCard=()=>store.cloud?`<div class="card p16 mt24"><p class="s13 m55">מצב מאמן</p><p class="s12 m30 mt4" style="line-height:1.6">מוסיף לשונית "מתאמנים": מזמינים מתאמן במייל, ורואים את האימונים והמשקל שלו.</p><button class="mini mt12" data-act="toggleRole">${role==="coach"?"כבה מצב מאמן":"הפעל מצב מאמן"}</button></div>`:"";
async function loadTrainees(){traineesLoaded=true;try{trainees=await store.listTrainees()}catch(e){console.error(e);trainees=[];toast("טעינת המתאמנים נכשלה")}render();loadSummaries()}
async function openTrainee(email){tv={email,status:"loading"};ted={};ttab="ov";render();
 try{const inv=await store.traineeInfo(email);tv=inv?.traineeUid?{email,status:"ok",data:await store.loadTraineeData(inv.traineeUid)}:{email,status:"pending"}}
 catch(e){console.error(e);tv={email,status:"error"}}
 render()}
async function removeTrainee(em){try{await store.removeTrainee(em);traineesLoaded=false;tv={email:null,status:null};toast("המתאמן הוסר");go("trainees")}catch(e){console.error(e);toast("ההסרה נכשלה")}}
function nav(){let t=[["home","בית","home"],["workouts","אימונים","dumb"],["progress","התקדמות","trend"],["me","אני","user"]];
 if(role==="coach")t.splice(3,0,["trainees","מתאמנים","user"]);
 const act=view==="detail"?"workouts":view==="run"?"home":view==="ctrainee"?"trainees":view;
 return`<nav>${isDesk()?`<div class="dk-brand" dir="ltr">PRO<b>TRACK</b></div>`:""}<div class="g" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k,l,i])=>`<button class="${act===k?"on":""}" data-act="go" data-arg="${k}">${ic(i)}<span>${l}</span></button>`).join("")}</div>${isDesk()?`<div class="dk-me"><span class="crm-av sm">${esc((user?.displayName||"מ")[0])}</span><span><b>${esc(user?.displayName||"מאמן")}</b><small>מצב מאמן</small></span></div>`:""}</nav>`}

function render(){_dk=isDesk();const dk=_dk&&!NONAV.has(view);document.body.classList.toggle("desk",dk);if(dk&&view==="ctrainee")view="trainees";
 app.innerHTML=`<div class="wrap${NONAV.has(view)?" nonav":""}${view==="session"?" ws":""}${dk&&["trainees","overview","builder"].includes(view)?" dk-wrap":""}">${V[view]()}</div>${NONAV.has(view)?"":nav()}`;renderModal();if(view==="progress")drawWeight()}

let roW=null;
function drawWeight(){const s=document.getElementById("wchart");if(!s)return;
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight,d=[...S.weights].reverse();const ks=d.map(x=>+x.kg);let mn=Math.min(...ks),mx=Math.max(...ks);if(mx-mn<1){mn-=.5;mx+=.5}
 const pl=36,pr=8,pt=10,pb=22,x=i=>pl+i*(W-pl-pr)/(d.length-1),y=v=>pt+(mx-v)*(H-pt-pb)/(mx-mn);
 const pts=d.map((p,i)=>`${x(i)},${y(+p.kg)}`).join(" ");const step=Math.max(1,Math.ceil(d.length/(W<360?3:5)));
 s.innerHTML=`<line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" stroke="rgba(255,255,255,.12)"/>
 <text x="${pl-6}" y="${y(mx)+4}" fill="#A1A1AA" font-size="11" text-anchor="end">${rnd(mx)}</text><text x="${pl-6}" y="${y(mn)+4}" fill="#A1A1AA" font-size="11" text-anchor="end">${rnd(mn)}</text>
 <polyline points="${pts}" fill="none" stroke="#E11D2E" stroke-width="2"/>${d.map((p,i)=>`<circle cx="${x(i)}" cy="${y(+p.kg)}" r="3" fill="#E11D2E"/>`).join("")}
 ${d.map((p,i)=>i%step===0||i===d.length-1?`<text x="${x(i)}" y="${H-6}" fill="#A1A1AA" font-size="11" text-anchor="middle">${shortDate(p.date)}</text>`:"").join("")}`};
 draw();if(roW)roW.disconnect();roW=new ResizeObserver(draw);roW.observe(s)}

/* modals */
function renderModal(){if(!modal){mroot.innerHTML="";return}const m=modal;let h="";
 if(m.t==="rest"){mroot.innerHTML=restHtml();return}
 if(m.t==="msg")h=msgModal();
 if(m.t==="meal")h=mealModal();
 if(m.t==="kg")h=kgModal();
 if(m.t==="meas")h=measModal();
 if(m.t==="pw")h=pwModal();
 if(m.t==="restSet")h=`<h3>מנוחה בין סטים</h3><p class="s12 m40 mt4">הטיימר אחרי כל סט מתחיל מהזמן הזה.</p><div class="mt12">${chipsRest()}</div><button class="btn mt16" data-act="close">סיום</button>`;
 if(m.t==="sessMenu")h=`<h3>לצאת מהאימון?</h3><p class="s13 m40 mt8" style="line-height:1.6">אפשר לסיים עכשיו ולשמור את הסטים שעשית, או לבטל את האימון.</p><div class="stack mt16"><button class="btn" data-act="sessEnd" data-arg="early">סיים ושמור</button><button class="btn2" data-act="close">המשך באימון</button><button class="ghost" data-act="sessEnd" data-arg="cancel">בטל את האימון</button></div>`;
 if(m.t==="newTrainee")h=newTraineeModal();
 if(m.t==="creds")h=credsModal();
 if(m.t==="rest")h=`<p class="s13 m40" style="text-align:center">זמן מנוחה</p><p class="big" dir="ltr" id="restLeft">${fmtPace(m.left)}</p>
 <div class="stack mt24"><button class="btn2" data-act="rest30">+30 שניות</button><button class="btn" data-act="closeRest">דלג</button></div>`;
 if(m.t==="picker")h=`${m.ctx==="builder"||m.ctx==="pe"?`<h3>הוספת תרגיל</h3><p class="s12 m40 mt4">בוחרים קבוצת שריר, או מחפשים לפי שם</p>`:`<h3>בחר תרגיל חלופי</h3><p class="s12 m40 mt4">במקום: ${esc(m.exclude)}${m.ctx==="detail"?" · יישמר בתוכנית":" · לאימון הזה בלבד"}</p>`}
 <input class="field sm mt12" placeholder="חיפוש לפי שם או שריר…" data-in="pq" value="${esc(pickQ)}"><div class="chips mt12" id="pickCats">${catChips()}</div><button class="addman mt12" data-act="manual">＋ תרגיל חדש למאגר</button><div class="mt12" id="pickList">${pickList(pickQ)}</div><button class="btn2 mt12" data-act="close">ביטול</button>`;
 if(m.t==="custom")h=`<button class="back" data-act="backPick">${ic("right")} חזרה לרשימה</button><h3>תרגיל חדש</h3><p class="s12 m40 mt4">${m.ctx==="builder"||m.ctx==="pe"?"יישמר במאגר התרגילים שלך ויתווסף לאימון":"יתווסף לספרייה ויחליף את: "+esc(m.exclude)}</p>
 <div class="stack mt16"><label><span class="lb2">שם התרגיל</span><input id="cName" class="field sm" placeholder="למשל: לחיצת רגליים"></label>
 <label><span class="lb2">קבוצת שריר</span><select id="cMus" class="field sm">${CATS.map(c=>`<option>${c}</option>`).join("")}</select></label>
 <div class="grid3"><label><span class="lb">סטים</span><input id="cSets" class="field" type="number" inputmode="numeric" dir="ltr" value="3"></label>
 <label><span class="lb">חזרות</span><input id="cReps" class="field" placeholder="10-12" dir="ltr" value="10-12"></label>
 <label><span class="lb">משקל (ק״ג)</span><input id="cW" class="field" type="number" inputmode="decimal" dir="ltr" placeholder="0"></label></div>
 <label class="tog"><input type="checkbox" id="cBw"><span>תרגיל במשקל גוף</span></label><label class="tog"><input type="checkbox" id="cHome"><span>אפשר לעשות בלי חדר כושר</span></label>
 <label><span class="lb2">קישור הדרכה (לא חובה)</span><input id="cUrl" class="field sm" placeholder="https://youtube.com/..." dir="ltr"></label></div>
 <p id="cErr" class="s12 red mt12"></p><div class="stack mt12"><button class="btn" data-act="saveCustom">${m.ctx==="builder"||m.ctx==="pe"?"הוסף לאימון":"הוסף והחלף"}</button><button class="btn2" data-act="close">ביטול</button></div>`;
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
 const lib=role==="coach";if(lib)xload76();
 const LB={};let ln=0;if(lib&&XL76.rows){const hv=new Set(l.map(e=>e.name)),k=q?xn76(q).split(" ").filter(Boolean):[];
  for(const r of XL76.rows){if(r[0]===modal.exclude||hv.has(r[0]))continue;const c=xcat76(r);if(!(pickCat==="all"||(pickCat==="home"?r[4]!=="חדר כושר":c===pickCat)))continue;if(k.length&&!(k.every(w=>r.k.includes(w))||c.includes(q)))continue;(LB[c]||(LB[c]=[])).push(r);ln++}}
 const head=lib?`<p class="s12 m40 mt12">${XL76.rows?`כולל המאגר המלא · ${XL76.rows.length.toLocaleString("en-US")} תרגילים`:XL76.err?"המאגר המלא לא נטען. בדקו חיבור ונסו שוב.":"טוען את המאגר המלא…"}</p>`:"";
 if(!l.length&&!ln)return head+`<p class="s12 m30" style="text-align:center;padding:16px 0">אין תוצאות.</p>`;
 const row=e=>`<div style="display:flex;gap:6px"><button class="pick" style="flex:1" data-act="pick" data-arg="${esc(e.name)}"><p class="s14">${esc(e.name)}</p><p class="s11 m40 mt4">${esc(e.muscles)} · ${e.sets}×${esc(e.repsLabel)}${e.home||e.weight==="bw"?" · בלי חדר כושר":""}${e.equip?" · "+esc(e.equip):""}${e.custom?" · שלי":""}</p></button><button class="pick" style="width:46px;flex:none;text-align:center" data-act="info" data-arg="${esc(e.name)}" aria-label="הסבר על ${esc(e.name)}">?</button></div>`;
 return head+[...CATS,"אחר"].map(c=>{const g=l.filter(e=>catOf(e)===c),lg=LB[c]||[],tot=g.length+lg.length;if(!tot)return"";
  const all=!q&&pickCat==="all",cap=all?12:pickN76,more=tot-cap,items=[...g.slice(0,cap),...lg.slice(0,Math.max(0,cap-g.length)).map(xobj76)];
  return`<p class="s12 m30 mt12 mb12">${esc(c)} · ${tot.toLocaleString("en-US")}</p><div class="stack">${items.map(row).join("")}</div>${more>0?(all?`<button class="mini w mt8" data-act="pickCat" data-arg="${esc(c)}">עוד ${more.toLocaleString("en-US")} ב${esc(c)}</button>`:`<button class="mini w mt8" data-act="pickMore76">עוד תרגילים</button>`):""}`}).join("")}
function reportHtml(){const ws=weekStart().getTime(),we=ws+7*864e5,inW=x=>{const t=new Date(x.date).getTime();return t>=ws&&t<we};
 const w=S.workouts.filter(inW),r=S.runs.filter(inW),min=w.reduce((s,x)=>s+(x.duration_minutes||0),0)+r.reduce((s,x)=>s+(+x.minutes||0),0),km=r.reduce((s,x)=>s+(+x.km||0),0);
 const rows=WD7.map((d,i)=>{const t=ws+i*864e5,c=a=>a.filter(x=>{const v=new Date(x.date).getTime();return v>=t&&v<t+864e5}).length;return`<tr><td style="text-align:right">${d}</td><td>${c(w)}</td><td>${c(r)}</td></tr>`}).join("");
 return`<h3>דוח אימונים שבועי</h3><div class="rep" id="repBox"><b style="font-size:16px">דוח אימונים שבועי</b><p style="font-size:12px;color:#B9A7AA;margin-top:2px">${hebDate(ws)} - ${hebDate(we-864e5)}</p>
 <div class="st"><div><b>${w.length}</b>אימוני כוח</div><div><b>${r.length}</b>ריצות</div><div><b>${Math.round(min)}</b>סה״כ דקות</div><div><b>${km.toFixed(1)}</b>סה״כ ק״מ</div></div>
 <table><thead><tr><th style="text-align:right">יום</th><th>כוח</th><th>ריצות</th></tr></thead><tbody>${rows}</tbody></table></div>
 <div class="stack mt16"><button class="btn" data-act="pdf">הורד PDF</button><button class="btn2" data-act="close">סגור</button></div>`}

function go(to){if(to.startsWith("detail:")){view="detail";arg=to.slice(7)}else if(to.startsWith("tr:")){view=isDesk()?"trainees":"ctrainee";arg=to.slice(3)}else if(to==="trainees"){view=to;arg=null}else view=to;modal=null;stopRest();render();window.scrollTo(0,0)}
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
 rest(s){S.settings.rest_seconds=+s;store.meta();render();if(modal?.t==="restSet")renderModal()},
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
 yes(){const k=modal.k,em=modal.email;modal=null;if(k==="rmTrainee"){removeTrainee(em);return}if(k==="cancel"){sess=null;releaseWake();go("home")}else if(k==="early")finish();else{const keep=S.settings.rest_seconds;S=empty();myFace=null;S.settings.rest_seconds=keep;render();store.wipe().then(()=>toast("כל הנתונים נמחקו")).catch(()=>toast("המחיקה נכשלה, נסה שוב"))}},
 close(){modal=null;renderModal()},
 info(n){modal={t:"info",name:n,prev:modal&&modal.t==="picker"?modal:null};renderModal()},
 infoBack(){modal=modal.prev;renderModal()},
 pickCat(c){pickN76=100;pickCat=c;document.getElementById("pickCats").innerHTML=catChips();document.getElementById("pickList").innerHTML=pickList(pickQ)},
 addTrainee(){const g=id=>document.getElementById(id),err=g("tErr"),mail=g("tMail").value.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)){err.textContent="צריך אימייל תקין.";return}
  const age=parseInt(g("tAge")?.value)||0;store.addTrainee({email:mail,name:g("tName").value.trim(),phone:g("tPhone").value.trim()}).then(()=>{if(age>=10&&age<=99){tm74(mail).age=age;store.meta()}traineesLoaded=false;toast("המתאמן הוזמן");render()}).catch(e=>{console.error(e);err.textContent="לא הצלחתי להזמין. ייתכן שכבר קיימת הזמנה למייל הזה."})},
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
 pq(v){pickN76=100;document.getElementById("pickList").innerHTML=pickList(v)},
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
async function saveProgressPhoto27(m){
 if(m.saving)return;
 if(navigator.onLine===false&&store.cloud)return toast("אין חיבור לאינטרנט. נסו שוב לאחר החיבור");
 const owner=S;
 m.saving=true;
 try{
  const img=mroot.querySelector(".preview27");
  if(!img?.naturalWidth)throw new Error("image");
  const canvas=document.createElement("canvas");
  let src;
  for(const size of [1080,900,720,540]){
   const sc=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*sc));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*sc));
   canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
   src=canvas.toDataURL("image/jpeg",.82);
   if(src.length<=750000)break;
  }
  const btn=mroot.querySelector('[data-act="confirm27"]');
  btn.disabled=true;btn.textContent="שומר…";
  const rec=await store.addPhoto(src,m.photoId??=uid());
  if(S!==owner)return;
  S.photos=[rec,...(S.photos||[]).filter(p=>p.id!==rec.id)];
  if(modal===m){modal=null;renderModal()}
  render();toast("התמונה נשמרה");
 }catch(err){
  m.saving=false;
  if(modal===m)renderModal();
  toast(err.code==="permission-denied"||err.message==="signed-out"?"אין הרשאה לשמירה. יש להתחבר מחדש":"שמירת התמונה נכשלה. נסו שוב");
 }
}



/* ---------- app (real version) additions ---------- */
function addRun(r){S.runs.unshift(r);store.put("runs",r)}
let wake=null;
async function holdWake(){try{wake=await navigator.wakeLock?.request("screen")}catch(e){wake=null}}
function releaseWake(){try{wake?.release()}catch(e){}wake=null}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&sess&&!wake)holdWake()});
/* CAP: running inside the phone app (Capacitor), not in a browser. There the page's own address is internal, so links that go out use the live one */
const CAP=!!window.Capacitor?.isNativePlatform?.(),APPURL=()=>CAP?"https://dvircederboim.github.io/Protrack/":location.origin+location.pathname;
const standalone=()=>CAP||matchMedia("(display-mode: standalone)").matches||navigator.standalone;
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
 emailUp(){const[e,p]=creds(),n=(document.getElementById("lName")?.value||"").trim();if(!n){authErr({code:"pt/no-name"});return}if(e.endsWith("@"+store.TRAINEE_DOMAIN)){authErr({code:"auth/invalid-email"});return}newCoach=true;store.signUpEmail(e,p,n).catch(err=>{newCoach=false;authErr(err)})},
 authMode(m){authMode=m==="up"?"up":"in";render()},
 pwEye(){const i=document.getElementById("lPw");if(i)i.type=i.type==="password"?"text":"password"},
 forgot(){const[e]=creds();if(!e){document.getElementById("lErr").textContent="הזן קודם את שם המשתמש או האימייל.";return}if(!e.includes("@")){document.getElementById("lErr").textContent="שכחת את הסיסמה? המאמן שלך יכול לתת לך סיסמה חדשה.";return}store.resetPassword(e).then(()=>{document.getElementById("lErr").textContent="שלחנו לך מייל לאיפוס הסיסמה."}).catch(authErr)},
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

/* ---------- coach CRM ---------- */
let tsum={},ttab="ov",ted=null,newTr=null;const DESK_TEST=false;
const dayISO=(d=new Date())=>{const z=new Date(d);z.setMinutes(z.getMinutes()-z.getTimezoneOffset());return z.toISOString().slice(0,10)};
const daysBetween=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
function payState(t){const pu=t.payment?.paidUntil;if(!pu)return null;const d=daysBetween(dayISO(),pu);
 return d<0?{cls:"bad",txt:"חוב",days:-d}:d<=5?{cls:"mid",txt:`עוד ${d} ימים`,days:d}:{cls:"ok",txt:"שולם",days:d}}
function alertsFor(t){const out=[],s=tsum[t.email],p=payState(t);
 if(p?.cls==="bad")out.push({lvl:"r",kind:"pay",txt:`התשלום לא התקבל · ${p.days} ימי איחור`});
 if(s?.data){const lw=s.data.workouts[0];const idle=lw?daysBetween(lw.date,new Date()):null;
  if(idle!==null&&idle>=7)out.push({lvl:"r",kind:"idle",txt:`לא התאמן ${idle} ימים`});
  if(!lw&&t.traineeUid)out.push({lvl:"y",kind:"idle",txt:"עוד לא השלים אימון"});
  const vu=s.data.plan?.validUntil;if(vu){const d=daysBetween(dayISO(),vu);if(d<0)out.push({lvl:"r",kind:"plan",txt:"התוכנית הסתיימה"});else if(d<=3)out.push({lvl:"y",kind:"plan",txt:`התוכנית נגמרת בעוד ${d} ימים`})}
  if(!s.data.plan)out.push({lvl:"y",kind:"plan",txt:"עוד אין תוכנית"})}
 return out}
const weekCount=ws=>{const f=weekStart().getTime();return ws.filter(w=>dayKey(w.date)>=f).length};
async function loadSummaries(){await Promise.all(trainees.filter(t=>t.traineeUid).map(async t=>{try{tsum[t.email]={data:await store.loadTraineeData(t.traineeUid,true)}}catch(e){console.error(e);tsum[t.email]={err:1}}}));if(["trainees","overview","payments","ctrainee"].includes(view))render()}
const incomeMonth=()=>{const m=dayISO().slice(0,7);return trainees.reduce((s,t)=>s+(t.payments||[]).filter(p=>p.date.slice(0,7)===m).reduce((a,p)=>a+(+p.amount||0),0),0)};

let _dk=null;const isDesk=()=>role==="coach"&&matchMedia("(min-width:1024px)").matches;
function deskTrainees(){
 const p=t=>payState(t),debt=trainees.filter(t=>p(t)?.cls==="bad").reduce((a,t)=>a+(+t.payment?.amount||0),0);
 const wk=trainees.reduce((a,t)=>a+(tsum[t.email]?.data?weekCount(tsum[t.email].data.workouts):0),0);
 const editing=arg&&(ttab==="plan"||ttab==="menu");
 const rows=trainees.map(t=>{const s=tsum[t.email],st=p(t),al=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1))[0],pl=s?.data?.plan;
  const wkTxt=!t.traineeUid?"ממתין":s?.data?(pl?`${weekCount(s.data.workouts)}/${pl.cycle.length}`:`${weekCount(s.data.workouts)}`):"…";
  return`<tr class="${arg===t.email?"on":""}" data-act="go" data-arg="tr:${esc(t.email)}" tabindex="0"><td><span class="dk-who">${crmav(t,"sm")}<span><b>${esc(t.name)}</b><small dir="ltr">${esc(t.username||store.usernameOf(t.email)||"")}</small></span></span></td>
  ${editing?"":`<td class="num">${wkTxt}</td><td>${pl?.validUntil?new Date(pl.validUntil).toLocaleDateString(LOC):pl?"ללא תאריך":"<span class='m30'>אין תוכנית</span>"}</td><td>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:"<span class='m30'>—</span>"}</td>`}
  <td>${al?`<span class="dk-al ${al.lvl}"><i></i>${editing?"":esc(al.txt)}</span>`:""}</td></tr>`}).join("");
 const panel=arg?`<aside class="dk-panel">${V.ctrainee()}</aside>`:`<aside class="dk-panel dk-empty"><p class="s15">בחר מתאמן מהרשימה</p><p class="s13 m40 mt8">כאן ייפתח הכרטיס שלו: סקירה, תוכנית, תפריט ותשלום.</p></aside>`;
 return`<header class="dk-head"><div><p class="s13 m40">${new Date().toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"})}</p><h1>המתאמנים שלי</h1></div><button class="btn dk-add" data-act="newTrainee">+ מתאמן חדש</button></header>
 <div class="dk-kpis">${tile(trainees.length,"מתאמנים")}${tile(`<bdi>₪${incomeMonth().toLocaleString("en-US")}</bdi>`,"הכנסה החודש")}${tile(`<bdi>₪${debt.toLocaleString("en-US")}</bdi>`,"חובות פתוחים")}${tile(wk,"אימונים השבוע")}</div>
 <div class="dk-split${editing?" wide":""}"><section class="dk-list"><table class="dk-table"><thead><tr><th>מתאמן</th>${editing?"":"<th>השבוע</th><th>תוכנית עד</th><th>תשלום</th>"}<th>${editing?"":"דורש תשומת לב"}</th></tr></thead><tbody>${rows||`<tr><td colspan="5" class="m40">עוד אין מתאמנים</td></tr>`}</tbody></table></section>${panel}</div>`}
V.trainees=function(){
 if(isDesk()&&traineesLoaded&&(store.cloud||DESK_TEST))return deskTrainees();
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 if(!store.cloud)return`<h1>מתאמנים</h1><p class="s13 m40 mt16" style="line-height:1.6">מצב מאמן דורש חיבור ל-Firebase.</p>`;
 const al=trainees.map(t=>{const a=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));return a.length?{...a[0],more:a.length-1,t}:null}).filter(Boolean).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));
 return`<p class="s13 m40">${new Date().toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"})}</p><h1>המתאמנים שלי</h1>
 <div class="grid2 mt16">${tile(trainees.length,"מתאמנים")}${tile(`<bdi>₪${incomeMonth().toLocaleString("en-US")}</bdi>`,"הכנסה החודש")}</div>
 ${al.length?`<p class="s12 m30 mt24 mb12">דורש תשומת לב · ${al.length}</p>${al.map(a=>`<button class="crm-al ${a.lvl==="y"?"y":""}" data-act="go" data-arg="tr:${esc(a.t.email)}"><span class="crm-dot"></span><span style="flex:1;text-align:start"><b class="s14" style="display:block">${esc(a.t.name)}</b><span class="s12 m40">${esc(a.txt)}${a.more?` · ועוד ${a.more}`:""}</span></span></button>`).join("")}`:""}
 <p class="s12 m30 mt24 mb12">${trainees.length?"כל המתאמנים":"עוד אין מתאמנים"}</p>
 <div class="stack">${trainees.map(t=>{const s=tsum[t.email],p=payState(t);const sub=!t.traineeUid?"ממתין לחיבור":s?.data?(s.data.plan?`${weekCount(s.data.workouts)}/${s.data.plan.cycle.length} אימונים השבוע`:`${weekCount(s.data.workouts)} אימונים השבוע`):"טוען…";
  return`<button class="card crm-tr" data-act="go" data-arg="tr:${esc(t.email)}">${crmav(t)}<span style="flex:1;min-width:0;text-align:start"><b class="s15" style="display:block">${esc(t.name)}</b><span class="s12 m40">${esc(sub)}</span></span>${p?`<span class="crm-tag ${p.cls}">${p.txt}</span>`:""}</button>`}).join("")}</div>
 <button class="btn mt16" data-act="newTrainee">הוסף מתאמן</button>`};

const genPw=()=>{const a="abcdefghjkmnpqrstuvwxyz23456789";let s="";const r=crypto.getRandomValues(new Uint32Array(8));for(const x of r)s+=a[x%a.length];return s};
function newTraineeModal(){const n=newTr||{};return`<h3>מתאמן חדש</h3><p class="s12 m40 mt4" style="line-height:1.6">תיצור לו שם משתמש וסיסמה, והוא נכנס איתם לאפליקציה. אין צורך במייל.</p>
 <div class="stack mt16"><label class="auth-l">שם מלא<input id="nName" class="field sm" value="${esc(n.name||"")}" placeholder="למשל: דנה כהן"></label>
 <label class="auth-l">טלפון<input id="nPhone" class="field sm" type="tel" dir="ltr" value="${esc(n.phone||"")}" placeholder="050-0000000"></label>
 <label class="auth-l">שם משתמש<input id="nUser" class="field sm" dir="ltr" autocapitalize="none" spellcheck="false" value="${esc(n.username||"")}" placeholder="dana.cohen"></label>
 <label class="auth-l">סיסמה<span class="auth-pw"><input id="nPw" class="field sm" dir="ltr" value="${esc(n.password||genPw())}"><button type="button" class="auth-eye" data-act="genPw" aria-label="סיסמה חדשה">${ic("swap")}</button></span></label></div>
 <p id="nErr" class="s12 red mt8" style="min-height:18px" aria-live="polite"></p>
 <button class="btn mt8" data-act="issueTrainee">צור חשבון למתאמן</button><button class="ghost mt8" data-act="close">ביטול</button>`}
function credsModal(){const c=modal.creds,msg=`היי ${c.name}, פתחתי לך חשבון ב-ProTrack:\n${APPURL()}\nשם משתמש: ${c.username}\nסיסמה: ${c.password}`;
 return`<h3>החשבון מוכן</h3><p class="s13 m40 mt4">שלח למתאמן את הפרטים. הסיסמה מוצגת עכשיו בלבד.</p>
 <div class="card p16 mt16"><div class="crm-kv"><span>שם משתמש</span><b dir="ltr">${esc(c.username)}</b></div><div class="crm-kv"><span>סיסמה</span><b dir="ltr">${esc(c.password)}</b></div></div>
 <a class="btn mt16" href="https://wa.me/${esc((c.phone||"").replace(/\D/g,"").replace(/^0/,"972"))}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה בוואטסאפ</a>
 <button class="btn2 mt8" data-act="copyCreds">העתקת הפרטים</button><button class="ghost mt8" data-act="close">סגור</button>`}

V.ctrainee=function(){
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const uname=t.username||store.usernameOf(t.email);
 const head=`${isDesk()?"":back("trainees")}<p class="s12 red">מתאמן${t.created?` · מאז ${new Date(t.created).toLocaleDateString(LOC,{month:"long",year:"numeric"})}`:""}</p><h1>${esc(t.name)}</h1><p class="s13 m40 mt4" dir="ltr" style="text-align:right">${esc(uname||t.email)}${t.phone?" · "+esc(t.phone):""}</p>`;
 if(tv.status==="loading")return head+`<p class="s13 m40 mt24">טוען…</p>`;
 if(tv.status==="pending")return head+`<div class="card p16 mt24"><p class="s13 m55">עדיין לא התחבר</p><p class="s12 m30 mt8">המתאמן צריך להיכנס לאפליקציה כדי שתוכל לראות את הנתונים שלו.</p></div>${rmBtn(arg)}`;
 if(tv.status==="error")return head+`<p class="s13 red mt24">לא הצלחנו לטעון את הנתונים של המתאמן.</p>${rmBtn(arg)}`;
 const tabs=[["ov","סקירה"],["plan","תוכנית"],["menu","תפריט"],["pay","תשלום"]];
 const bar=`<div class="crm-tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${ttab===k}" class="${ttab===k?"on":""}" data-act="ttab" data-arg="${k}">${l}</button>`).join("")}</div>`;
 return head+bar+({ov:crmOverview,plan:crmPlan,menu:crmMenu,pay:crmPay}[ttab])(t)};
const rmBtn=em=>`<div class="mt32"><button class="btn2 danger" data-act="rmTrainee" data-arg="${esc(em)}">הסר מתאמן</button></div>`;

function crmOverview(t){const{workouts,weights,meals,menu}=tv.data;
 const w0=weights[weights.length-1],w1=weights[0],dKg=w0&&w1?(w1.kg-w0.kg).toFixed(1):null;
 const m=dayISO().slice(0,7),mon=workouts.filter(w=>w.date.slice(0,7)===m).length;
 const nm=menu?.meals?.length||0,adh=nm&&meals.length?Math.round(100*meals.slice(0,7).reduce((s,x)=>s+(x.checked||[]).length,0)/(nm*Math.min(7,meals.length))):null;
 return`<div class="grid2 mt16">${tile(dKg!==null?`<bdi>${dKg>0?"+":""}${dKg}</bdi>`:"—","ק״ג מההתחלה")}${tile(adh!==null?adh+"%":"—","עמידה בתפריט")}${tile(mon,"אימונים החודש")}${tile(workouts[0]?hebDate(workouts[0].date):"—","אימון אחרון")}</div>
 <p class="s12 m30 mt24 mb12">יעד</p><input id="tGoal" class="field sm" value="${esc(t.goal||"")}" placeholder="למשל: ירידה ל-62 ק״ג עד מרץ">
 <p class="s12 m30 mt24 mb12">הערות של המאמן <span class="m30">· נראה רק לך</span></p><textarea id="tNotes" class="field sm crm-ta" placeholder="פציעות, העדפות, מה סוכם בשיחה…">${esc(t.notes||"")}</textarea>
 <button class="btn2 mt12" data-act="saveTrNotes">שמור יעד והערות</button>
 <p class="s12 m30 mt24 mb12">אימונים אחרונים</p><div class="stack">${workouts.slice(0,6).map(w=>`<div class="card row" style="padding:14px 16px"><div><p class="s14">${esc(w.program_name)}</p><p class="s11 m30 mt4">${hebDate(w.date)}</p></div><div class="s12 m55" dir="ltr">${w.duration_minutes||0} דק׳${w.rpe?` · RPE ${w.rpe}`:""}</div></div>`).join("")||`<p class="s13 m30">עוד לא הושלם אימון.</p>`}</div>
 <p class="s12 m30 mt24 mb12">משקל</p><div class="card p16 stack">${weights.slice(0,5).map(w=>`<div class="row s13"><span class="m40">${hebDate(w.date)}</span><span dir="ltr">${w.kg} ק״ג</span></div>`).join("")||`<p class="s13 m30">אין מדידות</p>`}</div>${rmBtn(t.email)}`}

/* plan editor: ted.plan is a draft copy of what the trainee will get */
function planDraft(){if(!ted.plan){const p=tv.data.plan;ted.plan=p?JSON.parse(JSON.stringify(p)):null;ted.wi=0}return ted.plan}
function syncPlan(){const p=ted?.plan;if(!p)return;const g=id=>document.getElementById(id);
 p.cycle.forEach((k,wi)=>{const w=p.workouts[k];if(g("pwName"+wi))w.name=g("pwName"+wi).value.trim()||w.name;
  w.exercises.forEach((e,i)=>{const s=g(`ps${wi}_${i}`),r=g(`pr${wi}_${i}`);if(s)e.sets=Math.max(1,Math.min(10,parseInt(s.value)||e.sets));if(r){e.repsLabel=r.value.trim()||e.repsLabel;e.reps=parseInt(e.repsLabel)||e.reps}})});
 if(g("pNote"))p.note=g("pNote").value.trim();if(g("pUntil"))p.validUntil=g("pUntil").value||""}
function wEditor(p,wi){const w=p.workouts[p.cycle[wi]];
 return`<label class="auth-l">שם האימון<input id="pwName${wi}" class="field sm" value="${esc(w.name)}"></label>
 <div class="stack mt12">${w.exercises.map((e,i)=>`<div class="card crm-ex"><div style="flex:1;min-width:0"><b class="s15" style="display:block">${esc(e.name)}</b><span class="s12 m40">${esc(e.muscles||"")}${e.guide?" · סרטון":""}</span></div>
  <input id="ps${wi}_${i}" class="crm-num" inputmode="numeric" value="${e.sets}" aria-label="סטים"><span class="m40 s12">×</span><input id="pr${wi}_${i}" class="crm-num" dir="ltr" value="${esc(e.repsLabel||e.reps)}" aria-label="חזרות">
  <button class="crm-x" data-act="pxDel" data-arg="${wi}:${i}" aria-label="הסר תרגיל">×</button></div>`).join("")||`<p class="s13 m30">אין עדיין תרגילים</p>`}</div>
 <div class="crm-add mt12"><input id="pxNew${wi}" class="field sm" list="exList" placeholder="הוסף תרגיל מהמאגר…"><button class="btn2" data-act="pxAdd" data-arg="${wi}">הוסף</button></div>
 ${p.cycle.length>1?`<button class="ghost mt8" data-act="pwDel" data-arg="${wi}">הסר את אימון ${w.letter}</button>`:""}`}
function crmPlan(){const p=planDraft(),dk=isDesk();
 if(!p)return`<div class="card p16 mt16"><p class="s15">עוד אין תוכנית</p><p class="s12 m40 mt4" style="line-height:1.6">מתחילים מתבנית ואז מתאימים תרגילים, סטים וחזרות.</p>
  <p class="s12 m30 mt16 mb8">ימים בשבוע</p><div class="chips">${[2,3,4,5].map(n=>`<button class="chip${(ted.tpl?.days||3)===n?" on":""}" data-act="tpl" data-arg="days:${n}">${n}</button>`).join("")}</div>
  <p class="s12 m30 mt12 mb8">מטרה</p><div class="chips">${[["muscle","שריר"],["strength","כוח"],["fat","ירידה במשקל"]].map(([k,l])=>`<button class="chip${(ted.tpl?.goal||"muscle")===k?" on":""}" data-act="tpl" data-arg="goal:${k}">${l}</button>`).join("")}</div>
  <p class="s12 m30 mt12 mb8">מקום</p><div class="chips">${[["gym","חדר כושר"],["home","בבית"]].map(([k,l])=>`<button class="chip${(ted.tpl?.place||"gym")===k?" on":""}" data-act="tpl" data-arg="place:${k}">${l}</button>`).join("")}</div>
  <button class="btn mt16" data-act="tplBuild">צור תוכנית מהתבנית</button></div>`;
 const info=`<p class="s13 m40 mt16">${esc(p.label||"")} · ${p.cycle.length} אימונים בסבב${tv.data.plan?.updated?` · נשלחה ${hebDate(tv.data.plan.updated)}`:" · עוד לא נשלחה"}</p>`;
 const foot=`<label class="auth-l">הערה למתאמן<textarea id="pNote" class="field sm crm-ta" placeholder="למשל: בלחיצת חזה 2 שניות בירידה">${esc(p.note||"")}</textarea></label>
 <label class="auth-l mt12">התוכנית בתוקף עד<input id="pUntil" class="field sm" type="date" value="${esc(p.validUntil||"")}"></label>`;
 const dl=`<datalist id="exList">${allEx().map(e=>`<option value="${esc(e.name)}">`).join("")}</datalist>`;
 if(dk)return info+`<div class="dk-wcols mt16">${p.cycle.map((c,wi)=>`<section class="dk-wcol"><p class="dk-wl">אימון ${p.workouts[c].letter}</p>${wEditor(p,wi)}</section>`).join("")}${p.cycle.length<6?`<button class="dk-wnew" data-act="pwAdd">+ אימון נוסף</button>`:""}</div>${dl}
  <div class="dk-pfoot mt24"><div style="flex:1">${foot}</div><div class="dk-pact"><button class="btn" data-act="sendPlan">שלח למתאמן</button><button class="ghost mt8" data-act="planRedo">התחל מתבנית אחרת</button></div></div>`;
 return info+`<div class="chips mt12">${p.cycle.map((c,i)=>`<button class="chip${i===ted.wi?" on":""}" data-act="pw" data-arg="${i}">אימון ${p.workouts[c].letter}</button>`).join("")}${p.cycle.length<6?`<button class="chip" data-act="pwAdd" aria-label="הוסף אימון">+</button>`:""}</div>
 <div class="mt16">${wEditor(p,ted.wi)}</div>${dl}<div class="mt16">${foot}</div>
 <button class="btn mt16" data-act="sendPlan">שלח למתאמן</button><button class="ghost mt8" data-act="planRedo">התחל מתבנית אחרת</button>`}

const MEAL_DEF=()=>({name:"ארוחה",kcal:0,items:""});
function menuDraft(){if(!ted.menu){const m=tv.data.menu;ted.menu=m?JSON.parse(JSON.stringify(m)):{kcal:0,protein:0,carbs:0,fat:0,meals:[{name:"ארוחת בוקר",kcal:0,items:""},{name:"צהריים",kcal:0,items:""},{name:"ערב",kcal:0,items:""}]}}return ted.menu}
function syncMenu(){const m=ted?.menu;if(!m)return;const g=id=>document.getElementById(id);
 ["kcal","protein","carbs","fat"].forEach(k=>{if(g("mt_"+k))m[k]=parseInt(g("mt_"+k).value)||0});
 m.meals.forEach((x,i)=>{if(g("mn"+i))x.name=g("mn"+i).value.trim()||x.name;if(g("mk"+i))x.kcal=parseInt(g("mk"+i).value)||0;if(g("mi"+i))x.items=g("mi"+i).value})}
function crmMenu(){const m=menuDraft();
 return`<p class="s13 m40 mt16">${tv.data.menu?.updated?`נשלח ${hebDate(tv.data.menu.updated)}`:"עוד לא נשלח תפריט"}</p>
 <p class="s12 m30 mt16 mb8">יעד יומי</p><div class="crm-mac">${[["kcal","קלוריות"],["protein","חלבון (גר׳)"]].map(([k,l])=>`<label><input id="mt_${k}" class="crm-num" inputmode="numeric" value="${m[k]||""}" placeholder="0"><span>${l}</span></label>`).join("")}</div>
 ${m.meals.map((x,i)=>`<div class="card p16 mt12"><div style="display:flex;gap:8px;align-items:center"><input id="mn${i}" class="field sm" style="flex:1" value="${esc(x.name)}" aria-label="שם הארוחה"><input id="mk${i}" class="crm-num" inputmode="numeric" value="${x.kcal||""}" placeholder="קל׳" aria-label="קלוריות"><button class="crm-x" data-act="mDel" data-arg="${i}" aria-label="הסר ארוחה">×</button></div>
  <textarea id="mi${i}" class="field sm crm-ta mt8" placeholder="מה בארוחה, שורה לכל מאכל. למשל: חזה עוף · 150 גר׳">${esc(x.items||"")}</textarea></div>`).join("")}
 <button class="btn2 mt12" data-act="mAdd">+ הוסף ארוחה</button>
 <p class="note mt12">התפריט הוא הנחיה כללית ואינו מחליף ייעוץ של דיאטן/ית קליני/ת.</p>
 <button class="btn mt16" data-act="sendMenu">שלח למתאמן</button>`}

function crmPay(t){const p=t.payment||{},st=payState(t);
 return`<div class="card p16 mt16"><div class="crm-kv"><span>סטטוס</span>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:`<span class="m40">לא הוגדר</span>`}</div><div class="crm-kv"><span>שולם עד</span><b>${p.paidUntil?new Date(p.paidUntil).toLocaleDateString(LOC):"—"}</b></div></div>
 <label class="auth-l mt16">מחיר חודשי (₪)<input id="payAmt" class="field sm" inputmode="numeric" value="${p.amount||""}" placeholder="למשל 600"></label>
 <label class="auth-l mt12">שולם עד תאריך<input id="payUntil" class="field sm" type="date" value="${esc(p.paidUntil||"")}"></label>
 <button class="btn2 mt12" data-act="savePay">שמור</button>
 <button class="btn mt12" data-act="markPaid">התקבל תשלום לחודש נוסף</button>
 <p class="s12 m30 mt24 mb12">היסטוריית תשלומים</p><div class="card p16 stack">${(t.payments||[]).slice().reverse().map(x=>`<div class="row s13"><span class="m40">${hebDate(x.date)}</span><span dir="ltr">₪${(+x.amount||0).toLocaleString("en-US")}</span></div>`).join("")||`<p class="s13 m30">עוד אין תשלומים</p>`}</div>`}

const curT=()=>trainees.find(x=>x.email===arg);
async function saveT(patch,msg){const t=curT();if(!t)return;Object.assign(t,patch);render();try{await store.updateTrainee(t.email,patch);toast(msg)}catch(e){console.error(e);toast("השמירה נכשלה")}}
Object.assign(A,{
 newTrainee(){newTr=null;modal={t:"newTrainee"};renderModal()},
 genPw(){const i=document.getElementById("nPw");if(i)i.value=genPw()},
 async issueTrainee(){const g=id=>document.getElementById(id),err=g("nErr");
  const v={name:g("nName").value.trim(),phone:g("nPhone").value.trim(),username:g("nUser").value.trim().toLowerCase(),password:g("nPw").value.trim()};newTr=v;
  if(!v.name){err.textContent="צריך שם.";return}
  if(!/^[a-z0-9._-]{3,24}$/.test(v.username)){err.textContent="שם משתמש: 3–24 תווים באנגלית, מספרים, נקודה או מקף.";return}
  if(v.password.length<6){err.textContent="הסיסמה צריכה להיות באורך 6 תווים לפחות.";return}
  err.textContent="יוצר חשבון…";
  try{const rec=await store.issueTrainee(v);trainees.push(rec);modal={t:"creds",creds:v};newTr=null;renderModal();render()}
  catch(e){console.error(e);err.textContent=e?.code==="auth/email-already-in-use"?"שם המשתמש הזה תפוס. בחר שם אחר.":e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"יצירת החשבון נכשלה"+(e?.code?" ("+e.code+")":"")+"."}},
 copyCreds(){const c=modal.creds;const t=`שם משתמש: ${c.username}\nסיסמה: ${c.password}`;navigator.clipboard?.writeText(t).then(()=>toast("הפרטים הועתקו"),()=>toast("ההעתקה נכשלה"))},
 ttab(k){if(ttab==="plan")syncPlan();if(ttab==="menu")syncMenu();ttab=k;render()},
 saveTrNotes(){saveT({goal:document.getElementById("tGoal").value.trim(),notes:document.getElementById("tNotes").value.trim()},"נשמר")},
 tpl(a){const[k,v]=a.split(":");ted.tpl={days:3,goal:"muscle",place:"gym",...ted.tpl,[k]:k==="days"?+v:v};render()},
 tplBuild(){const o={days:3,goal:"muscle",place:"gym",type:"weights",...ted.tpl};ted.plan=buildPlan(o,byName);ted.wi=0;render()},
 planRedo(){ted.plan=null;ted.tpl=null;render()},
 pw(i){syncPlan();ted.wi=+i;render()},
 pwAdd(){syncPlan();const p=ted.plan,n=p.cycle.length,key="g"+Date.now().toString(36);p.workouts[key]={key,letter:["א","ב","ג","ד","ה","ו"][n],name:"אימון חדש",exercises:[]};p.cycle.push(key);ted.wi=n;render()},
 pwDel(a){syncPlan();const p=ted.plan,wi=a!==undefined&&a!==null&&a!==""?+a:ted.wi,k=p.cycle[wi];p.cycle.splice(wi,1);delete p.workouts[k];p.cycle.forEach((c,i)=>p.workouts[c].letter=["א","ב","ג","ד","ה","ו"][i]);ted.wi=0;render()},
 pxDel(a){syncPlan();const[wi,i]=a.split(":").map(Number),p=ted.plan;p.workouts[p.cycle[wi]].exercises.splice(i,1);render()},
 pxAdd(a){syncPlan();const wi=+a,n=document.getElementById("pxNew"+wi).value.trim(),e=byName(n);if(!e){toast("בחר תרגיל מהרשימה");return}
  const p=ted.plan,s=scheme(tv.data.plan?.goal||"muscle",e.name);p.workouts[p.cycle[wi]].exercises.push({name:e.name,muscles:e.muscles||"",guide:e.guide||e.video||"",weight:e.weight==="bw"||e.home?"bw":(typeof e.weight==="number"?e.weight:0),...s});render()},
 async sendPlan(){syncPlan();const t=curT();if(!t?.traineeUid)return;const p=ted.plan;if(!p.cycle.every(k=>p.workouts[k].exercises.length)){toast("בכל אימון צריך לפחות תרגיל אחד");return}
  try{await store.sendToTrainee(t.traineeUid,"plan",p);tv.data.plan={...p,updated:new Date().toISOString()};toast("התוכנית נשלחה");render()}catch(e){console.error(e);toast(e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"השליחה נכשלה")}},
 mAdd(){syncMenu();ted.menu.meals.push(MEAL_DEF());render()},
 mDel(i){syncMenu();ted.menu.meals.splice(+i,1);render()},
 async sendMenu(){syncMenu();const t=curT();if(!t?.traineeUid)return;
  try{ted.menu.coachName=user?.displayName||"המאמן שלך";await store.sendToTrainee(t.traineeUid,"menu",ted.menu);tv.data.menu={...ted.menu,updated:new Date().toISOString()};toast("התפריט נשלח");render()}catch(e){console.error(e);toast(e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"השליחה נכשלה")}},
 savePay(){const amt=parseInt(document.getElementById("payAmt").value)||0,pu=document.getElementById("payUntil").value||"";saveT({payment:{...(curT()?.payment||{}),amount:amt,paidUntil:pu}},"נשמר")},
 markPaid(){const t=curT();if(!t)return;const amt=parseInt(document.getElementById("payAmt").value)||t.payment?.amount||0;
  const base=t.payment?.paidUntil&&t.payment.paidUntil>dayISO()?new Date(t.payment.paidUntil):new Date();base.setMonth(base.getMonth()+1);
  saveT({payment:{amount:amt,paidUntil:dayISO(base)},payments:[...(t.payments||[]),{date:new Date().toISOString(),amount:amt}]},"התשלום נרשם")},
 toggleMeal(i){const id=dayISO();let r=S.meals.find(x=>x.id===id);if(!r){r={id,date:new Date().toISOString(),checked:[]};S.meals.unshift(r)}
  const k=+i;r.checked=r.checked.includes(k)?r.checked.filter(x=>x!==k):[...r.checked,k];store.put("meals",r);render()},
});

/* trainee side: what the coach sent */
function coachHome(){const cp=S.coachPlan,cm=S.coachMenu;if(!cp&&!cm)return"";
 let h=cp?`<div class="crm-from"><span class="crm-av">${esc((cp.coachName||"מ")[0])}</span><div><b class="s14" style="display:block">התוכנית מהמאמן שלך</b><span class="s12 m40">עודכנה ${hebDate(cp.updated)}</span></div></div>${cp.note?`<div class="card p16 mt8"><p class="s12 red">הערה מהמאמן</p><p class="s14 mt4" style="line-height:1.6">${esc(cp.note)}</p></div>`:""}`:"";
 if(cm?.meals?.length){const r=S.meals.find(x=>x.id===dayISO()),ch=r?.checked||[],eaten=cm.meals.reduce((s,m,i)=>s+(ch.includes(i)?+m.kcal||0:0),0);
  h+=`<p class="s12 m30 mt24 mb12">התפריט היום${cm.kcal?` · ${eaten.toLocaleString("en-US")} מתוך ${(+cm.kcal).toLocaleString("en-US")} קל׳`:""}</p>${cm.meals.map((m,i)=>`<button class="card crm-tr" data-act="toggleMeal" data-arg="${i}" aria-pressed="${ch.includes(i)}"><span class="crm-chk${ch.includes(i)?" on":""}">${ch.includes(i)?ic("check"):""}</span><span style="flex:1;min-width:0;text-align:start"><b class="s15" style="display:block">${esc(m.name)}</b><span class="s12 m40" style="white-space:pre-line">${esc((m.items||"").split("\n").filter(Boolean).join(" · "))}${m.kcal?` · ${m.kcal} קל׳`:""}</span></span></button>`).join("")}`}
 return h}

/* ================= v2: light design, separate coach and trainee apps ================= */
Object.assign(IC,{
 msg:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.3A8 8 0 1 1 21 12z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 food:'<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9"/>',
 card:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6 6 0 0 1 3.5 5.5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 scale:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 10a5 5 0 0 1 8 0l-3 2.5"/>',
 tri:'<path d="M7 4.5v15l12-7.5z"/>',
 link:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
 up:'<path d="M12 19V5M6 11l6-6 6 6"/>',down:'<path d="M12 5v14M6 13l6 6 6-6"/>',
 copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'});
const isTraineeAcct=()=>!!store.usernameOf(user?.email);
const curPlan=()=>S.coachPlan||(isTraineeAcct()?null:S.plan);
const noPlan=()=>role!=="coach"&&!curPlan()&&isTraineeAcct();
const firstName=()=>((user?.displayName||"").trim().split(/\s+/)[0])||store.usernameOf(user?.email)||"";
const greet=()=>{const h=new Date().getHours();return h<5?"לילה טוב":h<12?"בוקר טוב":h<17?"צהריים טובים":h<21?"ערב טוב":"לילה טוב"};
const todayStr=()=>new Date().toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"});
/* a photo when there is one, else the first letter. n: a name, a trainee, or {self:1,name} for the signed-in trainee */
const AI87={},FACES={};let myFace=null;const okFace=x=>typeof x==="string"&&x.length<150000&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(x)?x:"",faceOf=t=>okFace(t?.self?myFace?.src:FACES[t?.traineeUid]?.src);
const avatar=(n,c="")=>{const o=n&&typeof n==="object"?n:null,f=o?faceOf(o):"";return`<span class="av ${c}">${f?`<img src="${f}" alt="">`:esc(((String(o?o.name||"":n||"")||"?").trim()[0])||"?")}</span>`};
const crmav=(t,c="")=>avatar(t,c).replace('class="av ','class="crm-av ');
const hdr=(title,sub,right="",left="")=>`<header class="hd">${left}<div class="hd-t"><p class="hd-s">${sub}</p><h1>${title}</h1></div>${right}</header>`;
const coachName=()=>S.coachPlan?.coachName||S.coachMenu?.coachName||"המאמן שלך";
const nis=v=>`<bdi>₪${(Math.round(+v||0)).toLocaleString("en-US")}</bdi>`;
const ago=v=>{const d=daysBetween(dayISO(new Date(v)),dayISO());return d<=0?new Date(v).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"}):d===1?"אתמול":d<7?`לפני ${d} ימים`:hebDate(v)};

/* the plan's own exercises win (sets, reps, note, guide), overrides only for self-made plans */
prog=function(k){const p=PG()[k]||PG()[CY()[0]];const ov=S.coachPlan?{}:(S.overrides[p.key]||{});
 return{...p,exercises:p.exercises.map((e,i)=>ov[i]&&byName(ov[i])?{...byName(ov[i]),orig:e.name}:e)}};

/* ---------- navigation: two separate apps ---------- */
nav=function(){const coach=role==="coach";
 const t=coach?[["overview","סקירה","grid"],["trainees","מתאמנים","users"],["payments","תשלומים","card"],["me","אני","user"]]
  :[["home","בית","home"],["workouts","אימונים","dumb"],["menu","תפריט","food"],["chat","צ׳אט","msg"],["progress","התקדמות","trend"],["me","אני","user"]];
 const act={detail:"workouts",run:"home",ctrainee:"trainees",builder:"trainees"}[view]||view;
 const unread=coach?unreadTotal():(typeof tUnread==="function"?tUnread():0);
 return`<nav>${isDesk()?`<div class="dk-brand"><i></i>ProTrack</div>`:""}<div class="g" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k,l,i])=>`<button class="${act===k?"on":""}" data-act="go" data-arg="${k}"${act===k?' aria-current="page"':""}>${ic(i)}<span>${l}</span>${(k==="trainees"||k==="chat")&&unread?`<span class="badge" aria-label="${unread} הודעות חדשות">${unread}</span>`:""}</button>`).join("")}</div>${isDesk()?`<div class="dk-me">${avatar(user?.displayName||"מ","r")}<span><b>${esc(user?.displayName||"מאמן")}</b><small>חשבון מאמן</small></span></div>`:""}</nav>`};

/* ---------- trainee: home ---------- */
function todayMeals(){return S.meals.find(x=>x.id===dayISO())||null}
function eatenToday(){const m=S.coachMenu,r=todayMeals(),ch=r?.checked||[];return(m?.meals||[]).reduce((s,x,i)=>s+(ch.includes(i)?+x.kcal||0:0),0)+(r?.extra||[]).reduce((s,x)=>s+(+x.kcal||0),0)}
function mealRows(limit){const m=S.coachMenu,ch=todayMeals()?.checked||[];
 return(m.meals||[]).slice(0,limit||99).map((x,i)=>`<button class="ml${ch.includes(i)?" done":""}" data-act="toggleMeal" data-arg="${i}" aria-pressed="${ch.includes(i)}"><span class="chk${ch.includes(i)?" on":""}">${ch.includes(i)?ic("check"):""}</span><span style="flex:1;min-width:0"><b>${esc(x.name)}</b>${x.items?`<small>${esc(x.items.split("\n").filter(Boolean).join(" · "))}</small>`:""}</span>${x.kcal?`<span class="k">${x.kcal} קל׳</span>`:""}</button>`).join("")}
Object.assign(V,{
home(){
 const msgBtn=`<button class="ib" data-act="msgCoach" aria-label="הודעה למאמן">${ic("msg")}</button>`;
 let h=hdr(`${greet()}${firstName()?", "+esc(firstName()):""}`,todayStr(),msgBtn,avatar(firstName()||"?"));
 if(noPlan())h+=`<div class="hero"><p class="hero-k">התוכנית שלך</p><h2>המאמן שלך עוד לא שלח תוכנית</h2><p class="hero-s">ברגע שהתוכנית תגיע, היא תופיע כאן.</p><button class="hero-go" data-act="msgCoach">${ic("msg")} שלח הודעה למאמן</button></div>`;
 else{const k=CY()[S.settings.cycle_index%CY().length],p=prog(k),f=weekStart().getTime(),doneK=new Set(S.workouts.filter(w=>dayKey(w.date)>=f).map(w=>w.program_key));
  h+=`<div class="hero"><p class="hero-k">האימון של היום · אימון ${p.letter}</p><h2>${esc(p.name)}</h2><p class="hero-s">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
  <div class="hero-wk">${CY().map(c=>`<span class="${doneK.has(c)?"on":""}">${PG()[c].letter}׳<i></i></span>`).join("")}</div>
  <button class="hero-go" data-act="start" data-arg="${k}">${ic("tri")} התחל אימון</button></div>`}
 if(S.coachPlan?.note)h+=`<div class="card cnote">${avatar(coachName(),"r")}<div><b>${esc(coachName())} · המאמן שלך</b><p>${esc(S.coachPlan.note)}</p></div></div>`;
 const w=S.weights[0],wOld=S.weights.find(x=>daysBetween(dayISO(new Date(x.date)),dayISO())>=28)||S.weights[S.weights.length-1],dw=w&&wOld&&w!==wOld?(w.kg-wOld.kg):null;
 h+=`<div class="grid2 mt12"><div class="tile k"><span>משקל</span><b>${w?`<bdi>${w.kg}</bdi>`:"—"}</b>${dw!==null?`<span class="badge" style="align-self:flex-start;margin-top:6px"><bdi>${dw>0?"+":""}${dw.toFixed(1)} ק״ג</bdi></span>`:`<span class="badge l" style="align-self:flex-start;margin-top:6px">ק״ג</span>`}</div>
 <div class="tile k"><span>רצף</span><b>${streak()===1?"יום 1":streak()+" ימים"}</b><span class="badge ${streak()>=3?"r":"l"}" style="align-self:flex-start;margin-top:6px">${weekly()} אימונים השבוע</span></div></div>`;
 if(S.coachMenu?.meals?.length)h+=`<div class="sec"><h3>התפריט היום</h3><button data-act="go" data-arg="menu">${eatenToday().toLocaleString("en-US")} / ${(+S.coachMenu.kcal||0).toLocaleString("en-US")} קל׳</button></div><div class="card">${mealRows(3)}</div>`;
 h+=`<div class="sec"><h3>עוד היום</h3></div><button class="card listrow" data-act="go" data-arg="run"><span class="ico red">${ic("act")}</span><span style="flex:1"><b class="s15" style="display:block">הוספת ריצה</b><span class="s12 m40">רושמים ריצה שעשית, והמאמן רואה אותה</span></span><span class="m30">${ic("left")}</span></button>`;
 return h},

workouts(){
 if(noPlan())return hdr("האימונים שלי","התוכנית מהמאמן")+`<div class="card empty mt16"><span class="ico">${ic("dumb")}</span><h3>עוד אין תוכנית</h3><p class="s13 m40 mt4">המאמן שלך יבנה לך תוכנית, והיא תופיע כאן.</p><button class="btn2 mt16" data-act="msgCoach">${ic("msg")} הודעה למאמן</button></div>`;
 const pl=curPlan();
 return hdr("האימונים שלי",S.coachPlan?`התוכנית מ${esc(coachName())}${S.coachPlan.updated?` · עודכנה ${hebDate(S.coachPlan.updated)}`:""}`:`סבב של ${CY().length} אימונים`)
 +(pl?.validUntil?`<p class="s12 m40 mt8">בתוקף עד ${new Date(pl.validUntil).toLocaleDateString(LOC)}</p>`:"")
 +`<div class="stack mt16">${CY().map(k=>{const p=prog(k);return`<button class="card p16" style="display:block;width:100%;text-align:start" data-act="go" data-arg="detail:${k}">
 <div class="row"><span class="tag k">אימון ${p.letter}</span><span class="s12 m40">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</span></div>
 <h2 class="mt12">${esc(p.name)}</h2><p class="s12 m40 mt4">${esc([...new Set(p.exercises.map(e=>catOf(e)))].slice(0,4).join(" · "))}</p></button>`}).join("")}</div>`},

detail(){const p=prog(arg);
 return`${back("workouts")}<span class="tag k">אימון ${p.letter}</span><h1 class="mt8">${esc(p.name)}</h1><p class="s13 m40 mt4">${p.exercises.length} תרגילים · ${totalSets(p)} סטים</p>
 <div class="stack mt16">${p.exercises.map(e=>{const g=safeUrl(e.guide||guideFor(e.name)),bt=bestText(e.name,e.weight==="bw");return`<div class="card p16">
 <div class="row" style="align-items:flex-start"><div><b class="s15" style="display:block">${esc(e.name)}</b><span class="s12 m40">${esc(e.muscles||"")}${bt?` · ${bt}`:""}</span></div><span class="tag k" dir="rtl">${e.sets} × ${esc(e.repsLabel||e.reps)}</span></div>
 ${e.note?`<div class="ws-note">${avatar(coachName(),"r")}<span>${esc(e.note)}</span></div>`:""}
 <div class="wrapr mt12" style="gap:6px">${g?`<a class="mini" href="${esc(g)}" target="_blank" rel="noopener">${ic("tri")} מדריך לתרגיל</a>`:""}<button class="mini" data-act="info" data-arg="${esc(e.name)}">היסטוריה ודגשים</button></div></div>`}).join("")}</div>
 <p class="s12 m30 mt20 mb8">זמן מנוחה בין סטים</p>${chipsRest()}
 <button class="btn mt20" data-act="start" data-arg="${p.key}">${ic("tri")} התחל אימון</button><button class="ghost mt8" data-act="msgCoach" data-arg="${esc("אימון "+p.letter+" · "+p.name)}">שאלה על האימון? הודעה למאמן</button>`},

session(){const sets=sess.sets,ci=sets.findIndex(s=>!s.done),cur=sets[ci],p=prog(sess.key);
 if(!cur)return`<p class="s13 m40">שומר…</p>`;
 const order=[...new Set(sets.map(s=>s.exerciseIndex))],pos=order.indexOf(cur.exerciseIndex),ex=p.exercises[cur.exerciseIndex]||{name:cur.exerciseName};
 const rows=sets.filter(s=>s.exerciseIndex===cur.exerciseIndex),lw=lastWorkoutFor(sess.key),prevSets=(lw?.exercises||[]).find(e=>e.name===cur.exerciseName)?.sets||[];
 const g=safeUrl(ex.guide||guideFor(cur.exerciseName)),nextSet=sets[ci+1];
 const nl=!nextSet?"זה הסט האחרון באימון":nextSet.exerciseIndex===cur.exerciseIndex?`אחריו: סט ${nextSet.setNumber} מתוך ${nextSet.setsCount}`:`התרגיל הבא: ${nextSet.exerciseName}`;
 const prog2=order.map((x,i)=>`<i class="${i<pos?"d":i===pos?"c":""}"></i>`).join("");
 const row=(s,i)=>{const st=s.done?"done":s===cur?"cur":"fut",pv=prevSets[i],pvt=pv?`${pv.bodyweight||!pv.weight?"גוף":pv.weight}×${pv.reps}`:"—";
  const kg=s.bodyweight?`<span class="f">גוף</span>`:s===cur?`<input class="f" type="number" inputmode="decimal" dir="ltr" data-in="w" value="${esc(s.weight)}" aria-label="משקל בסט ${s.setNumber}">`:`<span class="f">${esc(s.weight)}</span>`;
  const rp=s===cur?`<input class="f" type="number" inputmode="numeric" dir="ltr" data-in="r" value="${esc(s.reps)}" placeholder="${esc(s.repsLabel)}" aria-label="חזרות בסט ${s.setNumber}">`:`<span class="f">${s.done?esc(s.reps):esc(s.repsLabel||s.reps)}</span>`;
  const ck=s.done?`<span class="chk on">${ic("check")}</span>`:s===cur?`<button class="chk" data-act="doneSet" aria-label="סיום סט ${s.setNumber}"></button>`:`<span class="chk"></span>`;
  return`<div class="ws-set ${st}"><span class="n">${s.setNumber}</span><span class="prev">${pvt}</span>${kg}${rp}${ck}</div>`};
 return`<div class="ws-top"><button class="ib" data-act="sessMenu" aria-label="יציאה מהאימון">${ic("right")}</button><div class="hd-t"><p class="hd-s">אימון ${p.letter} · ${esc(p.name)}</p><h1>תרגיל ${pos+1} מתוך ${order.length}</h1></div><span class="ws-clock" id="sessClock">${fmtPace((Date.now()-sess.started)/1000)}</span></div>
 <div class="ws-prog">${prog2}</div>
 <div class="card ws-card"><h2>${esc(cur.exerciseName)}</h2><div class="ws-tags"><span class="tag k">${cur.setsCount} סטים × ${esc(cur.repsLabel)} חזרות</span>${cur.muscles?`<span class="tag">${esc(cur.muscles)}</span>`:""}</div>
 ${g?`<a class="ws-guide" href="${esc(g)}" target="_blank" rel="noopener"><span class="pb">${ic("tri")}</span><span style="flex:1">מדריך לתרגיל<small>${S.coachPlan?"סרטון שהמאמן צירף":"סרטון הדרכה"}</small></span><span class="m30">${ic("left")}</span></a>`:""}
 ${ex.note?`<div class="ws-note">${avatar(coachName(),"r")}<span><b>${esc(coachName())}:</b> ${esc(ex.note)}</span></div>`:""}
 <div class="ws-set h"><span>סט</span><span>פעם קודמת</span><span>ק״ג</span><span>חזרות</span><span></span></div>${rows.map(row).join("")}
 <p class="ws-next">${esc(nl)}</p></div>
 <div class="ws-foot"><button class="msg" data-act="msgCoach" data-arg="${esc("אימון "+p.letter+" · "+cur.exerciseName)}">${ic("msg")} הודעה למאמן</button><button class="btn" data-act="doneSet">סיום סט ${cur.setNumber}</button></div>`},

menu(){const m=S.coachMenu,r=todayMeals(),ex=r?.extra||[],eaten=eatenToday(),tg=+m?.kcal||0;
 let h=hdr("התפריט שלי",m?`מ${esc(coachName())}${m.updated?` · עודכן ${hebDate(m.updated)}`:""}`:todayStr());
 h+=`<div class="card nut mt16"><div class="nut-top"><div><p class="s12 m40" style="font-weight:700">נאכל היום</p><p class="nut-big mt4">${eaten.toLocaleString("en-US")}<small>${tg?`/ ${tg.toLocaleString("en-US")} קל׳`:"קל׳"}</small></p></div>${tg?`<span class="badge ${eaten>tg?"r":""}">${eaten>tg?`${(eaten-tg).toLocaleString("en-US")} מעל היעד`:`נשארו ${(tg-eaten).toLocaleString("en-US")}`}</span>`:""}</div>
 ${tg?`<div class="bar"><i style="width:${Math.min(100,eaten/tg*100)}%"></i></div>`:""}
 ${m&&m.protein?`<div class="mac"><div><b>${m.protein||0} גר׳</b><span>חלבון ביום</span></div></div>`:""}</div>`;
 h+=m?.meals?.length?`<div class="sec"><h3>הארוחות של היום</h3><span class="s12 m40">${(r?.checked||[]).length}/${m.meals.length}</span></div><div class="card">${mealRows()}</div>`
  :`<div class="card empty mt16"><span class="ico">${ic("food")}</span><h3>עוד אין תפריט</h3><p class="s13 m40 mt4">המאמן שלך ישלח תפריט, והוא יופיע כאן.</p></div>`;
 h+=`<div class="sec"><h3>אכלתי משהו נוסף</h3></div><div class="card p16">${ex.map((x,i)=>`<div class="row" style="padding:4px 0"><span class="s14">${esc(x.name)}</span><span style="display:flex;align-items:center;gap:6px"><span class="s13 m40">${x.kcal} קל׳</span><button class="x" data-act="delFood" data-arg="${i}" aria-label="הסר">×</button></span></div>`).join("")}
 <div class="addfood"><input id="fName" class="field sm" placeholder="מה אכלת?"><input id="fKcal" class="field sm" style="width:84px;flex:none;text-align:center" type="number" inputmode="numeric" placeholder="קל׳" dir="ltr"><button class="btn" data-act="addFood">הוסף</button></div></div>`;
 const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return dayISO(d)});
 const kOf=id=>{const x=S.meals.find(y=>y.id===id);if(!x)return 0;return(m?.meals||[]).reduce((s,mm,i)=>s+((x.checked||[]).includes(i)?+mm.kcal||0:0),0)+(x.extra||[]).reduce((s,e)=>s+(+e.kcal||0),0)};
 const mx=Math.max(tg,...days.map(kOf),1);
 h+=`<div class="sec"><h3>7 הימים האחרונים</h3></div><div class="card p16"><div class="days7">${days.map(d=>{const k=kOf(d);return`<div><i title="${k} קל׳"><s class="${tg&&k>=tg*.9&&k<=tg*1.1?"ok":""}" style="height:${k/mx*100}%"></s></i><span>${WD7[new Date(d).getDay()]}</span></div>`}).join("")}</div><p class="note mt12">אדום: יום שעמדת בו ביעד הקלוריות (פחות או יותר 10%).</p></div>
 <p class="note mt16">התפריט הוא הנחיה כללית ואינו מחליף ייעוץ של דיאטן/ית קליני/ת.</p>`;
 return h},

me(){const coach=role==="coach",uname=store.usernameOf(user?.email);
 return hdr("אני",coach?"חשבון מאמן":"חשבון מתאמן")+`<div class="card p16 mt16"><div style="display:flex;gap:12px;align-items:center">${avatar(user?.displayName||uname||"?",coach?"r":"")}<div style="flex:1"><b class="s15" style="display:block">${esc(user?.displayName||uname||"—")}</b><span class="s12 m40" dir="ltr">${esc(uname||user?.email||"")}</span></div><button class="mini" data-act="logout">התנתקות</button></div></div>
 ${coach?"":`<div class="sec"><h3>זמן מנוחה בין סטים</h3></div>${chipsRest()}<p class="note mt8">הטיימר מתחיל מהזמן הזה, ואפשר להוסיף 30 שניות בכל פעם.</p>
 <button class="card listrow mt16" data-act="msgCoach"><span class="ico red">${ic("msg")}</span><span style="flex:1"><b class="s15" style="display:block">הודעה למאמן</b><span class="s12 m40">שאלה, כאב, בקשה לשינוי</span></span><span class="m30">${ic("left")}</span></button>`}
 ${installHint()}<p class="note mt24" style="text-align:center">ProTrack · גרסה ${APP_VERSION}</p>`}
});

/* ---------- messages to the coach ---------- */
const MSG_CHIPS=["כאב לי ב","התרגיל קשה מדי","התרגיל קל מדי","אפשר להחליף תרגיל?","לא הבנתי איך לבצע"];
function msgModal(){return`<h3>הודעה למאמן</h3>${modal.ctx?`<p class="s12 m40 mt4">${esc(modal.ctx)}</p>`:""}
 <div class="chips mt12">${MSG_CHIPS.map(c=>`<button class="chip" data-act="msgChip" data-arg="${esc(c)}">${esc(c)}</button>`).join("")}</div>
 <textarea id="msgTxt" class="field sm crm-ta mt12" rows="4" placeholder="מה תרצה לכתוב למאמן?"></textarea><p id="msgErr" class="s12 red mt8" aria-live="polite"></p>
 <button class="btn mt8" data-act="sendMsg">${ic("msg")} שלח</button><button class="ghost mt4" data-act="close">ביטול</button>`}
const unreadOf=t=>(tsum[t.email]?.data?.messages||[]).filter(x=>!t.msgRead||x.date>t.msgRead).length;
const unreadTotal=()=>trainees.reduce((s,t)=>s+unreadOf(t),0);

/* ---------- rest overlay ---------- */
const RING=2*Math.PI*45;
function restHtml(){const m=modal,nx=sess?.sets.find(s=>!s.done);
 const lbl=!nx?"מנוחה":nx.setNumber===1?`מנוחה לפני ${nx.exerciseName}`:`מנוחה לפני סט ${nx.setNumber}`;
 return`<div class="rest-ov" role="dialog" aria-modal="true" aria-label="${esc(lbl)}"><p class="ro-l">${esc(lbl)}</p>
 <div class="ro-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/><circle id="restArc" cx="50" cy="50" r="45" fill="none" stroke="#E11D2E" stroke-width="5" stroke-linecap="round" stroke-dasharray="${RING}" stroke-dashoffset="${RING*(1-m.left/m.total)}"/></svg>
 <div class="ro-c"><b id="restLeft" dir="ltr">${fmtPace(m.left)}</b><small id="restTot">מתוך ${fmtPace(m.total)}</small></div></div>
 <div class="ro-btns"><button class="btn2" data-act="rest30">30+ שנ׳</button><button class="btn" data-act="closeRest">דלג</button></div>
 ${nx?`<div class="ro-next"><span class="av r">${nx.setNumber}</span><div><b>הסט הבא · ${esc(nx.exerciseName)}</b><small>${nx.bodyweight?"משקל גוף":esc(nx.weight)+" ק״ג"} × ${esc(nx.repsLabel||nx.reps)} חזרות</small></div></div>`:""}</div>`}
function restTick(){const e=document.getElementById("restLeft"),a=document.getElementById("restArc"),t=document.getElementById("restTot");
 if(e)e.textContent=fmtPace(modal.left);if(a)a.setAttribute("stroke-dashoffset",RING*(1-modal.left/modal.total));if(t)t.textContent="מתוך "+fmtPace(modal.total)}
openRest=function(sec){modal={t:"rest",end:Date.now()+sec*1000,left:sec,total:sec};renderModal();stopRest();
 restTimer=setInterval(()=>{if(!modal||modal.t!=="rest"){stopRest();return}modal.left=Math.max(0,Math.ceil((modal.end-Date.now())/1000));
  if(modal.left<=0){stopRest();modal=null;renderModal();try{S.settings.vibrate!==false&&navigator.vibrate&&navigator.vibrate([200,80,200])}catch(e){}return}restTick()},1000)};
let sessClock=null;
function tickClock(){clearInterval(sessClock);sessClock=setInterval(()=>{const e=document.getElementById("sessClock");if(!e||!sess){clearInterval(sessClock);return}e.textContent=fmtPace((Date.now()-sess.started)/1000)},1000)}

/* ---------- coach: overview ---------- */
const actIcon={w:"dumb",kg:"scale",msg:"msg",run:"act"};
function activity(){const o=[];trainees.forEach(t=>{const d=tsum[t.email]?.data;if(!d)return;
 d.workouts.slice(0,5).forEach(w=>o.push({date:w.date,k:"w",t,b:`${t.name} סיים ${w.program_name}`,s:`${w.duration_minutes||0} דק׳${w.rpe?` · מאמץ ${w.rpe}/5`:""}`}));
 d.weights.slice(0,3).forEach(w=>o.push({date:w.date,k:"kg",t,b:`${t.name} עדכן משקל`,s:`${w.kg} ק״ג`}));
 (d.runs||[]).slice(0,3).forEach(r=>o.push({date:r.date,k:"run",t,b:`${t.name} רץ`,s:[r.km?r.km+" ק״מ":"",r.minutes?r.minutes+" דק׳":""].filter(Boolean).join(" · ")}))});
 return o.sort((a,b)=>a.date<b.date?1:-1)}
function allMessages(){const o=[];trainees.forEach(t=>(tsum[t.email]?.data?.messages||[]).forEach(m=>o.push({...m,t,isNew:!t.msgRead||m.date>t.msgRead})));return o.sort((a,b)=>a.date<b.date?1:-1)}
const ACT_LBL={pay:"תזכורת",idle:"הודעה",plan:"תוכנית"};
function attnRows(limit){const al=trainees.map(t=>{const a=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));return a.length?{...a[0],more:a.length-1,t}:null}).filter(Boolean).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));
 return{n:al.length,html:al.slice(0,limit||99).map(a=>`<button class="crm-al ${a.lvl==="r"?"r":""}" data-act="go" data-arg="${a.kind==="plan"?"bld:":"tr:"}${esc(a.t.email)}">${avatar(a.t,a.lvl==="r"?"r":"")}<span style="min-width:0"><b>${esc(a.t.name)}</b><small>${esc(a.txt)}${a.more?` · ועוד ${a.more}`:""}</small></span><span class="act">${ACT_LBL[a.kind]||"פתח"}</span></button>`).join("")}}
V.overview=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),act=trainees.filter(t=>t.traineeUid).length;
 const debt=trainees.filter(t=>payState(t)?.cls==="bad").reduce((a,t)=>a+(+t.payment?.amount||0),0),debtN=trainees.filter(t=>payState(t)?.cls==="bad").length;
 const since=Date.now()-30*864e5,w30=trainees.reduce((a,t)=>a+(tsum[t.email]?.data?.workouts||[]).filter(w=>new Date(w.date).getTime()>=since).length,0);
 const adhVals=trainees.map(t=>{const d=tsum[t.email]?.data;if(!d?.plan)return null;const n=d.plan.cycle?.length||0;if(!n)return null;return Math.min(1,weekCount(d.workouts)/n)}).filter(v=>v!==null);
 const adh=adhVals.length?Math.round(100*adhVals.reduce((a,b)=>a+b,0)/adhVals.length):null;
 const kpi=(l,v,b)=>`<div class="card kpi"><p>${l}</p><div class="v">${v}</div>${b}</div>`;
 const kpis=`<div class="kpis${dk?" dk five":""}">${kpi("מתאמנים פעילים",act,`<span class="badge l">${trainees.length} בסך הכל</span>`)}${kpi("הכנסה החודש",nis(incomeMonth()),`<span class="badge">צפוי ${nis(trainees.reduce((a,t)=>a+(+t.payment?.amount||0),0))}</span>`)}${dk?kpi("אימונים ב-30 יום",w30,`<span class="badge l">כל המתאמנים</span>`):""}${kpi(dk?"עמידה בתוכנית השבוע":"עמידה בתוכנית",adh===null?"—":adh+"%",`<span class="badge l">ממוצע</span>`)}${kpi("חובות פתוחים",nis(debt),debtN?`<span class="badge r">${debtN} מתאמנים</span>`:`<span class="badge l">אין חובות</span>`)}</div>`;
 const N=dk?21:14,days=[...Array(N)].map((_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(N-1)+i);return d.getTime()});
 const cnt=days.map(t0=>trainees.reduce((a,t)=>a+(tsum[t.email]?.data?.workouts||[]).filter(w=>{const v=new Date(w.date).getTime();return v>=t0&&v<t0+864e5}).length,0));
 const mx=Math.max(1,...cnt),hi=cnt.indexOf(Math.max(...cnt));
 const chart=`<div class="card p16"><div class="row"><div><h3>אימונים לפי יום</h3><p class="s12 m40 mt4">כמה אימונים השלימו המתאמנים שלך · ${N} ימים</p></div><span class="badge l">סה״כ ${cnt.reduce((a,b)=>a+b,0)}</span></div>
 <div class="bars" role="img" aria-label="אימונים לפי יום">${cnt.map((c,i)=>`<i class="${i===hi&&c?"hi":i===N-1?"on":""}" style="height:${Math.max(4,c/mx*100)}%">${i===hi&&c?`<b>${c}</b>`:""}</i>`).join("")}</div>
 <div class="bx">${days.filter((_,i)=>i%Math.ceil(N/5)===0||i===N-1).map(t=>`<span>${new Date(t).toLocaleDateString(LOC,{day:"numeric",month:"numeric"})}</span>`).join("")}</div></div>`;
 const at=attnRows(dk?5:4);
 const attn=`<div class="card p16"><div class="row"><h3>דורש תשומת לב</h3>${at.n?`<span class="badge r">${at.n}</span>`:""}</div>${at.html||`<p class="s13 m40 mt12">כל המתאמנים במסלול.</p>`}</div>`;
 const msgs=allMessages().slice(0,dk?5:4);
 const msgBox=`<div class="card"><div class="row p16" style="padding-bottom:6px"><h3>הודעות ממתאמנים</h3>${unreadTotal()?`<span class="badge r">${unreadTotal()} חדשות</span>`:""}</div>${msgs.map(m=>`<button class="msg-i${m.isNew?" new":""}" style="display:block;width:100%;text-align:start" data-act="go" data-arg="tr:${esc(m.t.email)}"><div class="row"><b class="s13">${esc(m.t.name)}</b><small>${ago(m.date)}</small></div>${m.ctx?`<small>${esc(m.ctx)}</small>`:""}<p>${esc(m.text)}</p></button>`).join("")||`<p class="s13 m40" style="padding:0 16px 16px">עוד אין הודעות.</p>`}</div>`;
 const acts=activity().slice(0,dk?6:5);
 const actBox=`<div class="card p16"><h3>פעילות אחרונה</h3><div class="mt8">${acts.map(a=>`<div class="act-i"><span class="ico">${ic(actIcon[a.k])}</span><div style="min-width:0"><b>${esc(a.b)}</b><small>${esc(a.s)}</small></div><time>${ago(a.date)}</time></div>`).join("")||`<p class="s13 m40">עוד אין פעילות.</p>`}</div></div>`;
 const add=`<button class="${dk?"btn dk-add":"ib red"}" data-act="newTrainee" aria-label="מתאמן חדש">${ic("plus")}${dk?" מתאמן חדש":""}</button>`;
 const head=dk?`<div class="dk-head"><div><p class="s13 m40">${todayStr()}</p><h1>${greet()}${firstName()?", "+esc(firstName()):""}</h1><p class="s12 m40 mt4">${act} מתאמנים פעילים · ${at.n} דורשים תשומת לב</p></div>${add}</div>`
  :hdr(`${greet()}${firstName()?", "+esc(firstName()):""}`,todayStr(),add,avatar(firstName()||"מ","r"));
 if(dk)return head+kpis+`<div class="ov-grid"><div>${chart}<div class="ov-two">${actBox}${msgBox}</div></div><div>${attn}</div></div>`;
 return head+kpis+`<div class="mt16">${attn}</div><div class="mt12">${msgBox}</div><div class="mt12">${chart}</div><div class="mt12">${actBox}</div>`};

/* ---------- coach: payments ---------- */
V.payments=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const exp=trainees.reduce((a,t)=>a+(+t.payment?.amount||0),0),bad=trainees.filter(t=>payState(t)?.cls==="bad");
 const order=[...trainees].sort((a,b)=>(payState(a)?.cls==="bad"?0:payState(a)?.cls==="mid"?1:2)-(payState(b)?.cls==="bad"?0:payState(b)?.cls==="mid"?1:2));
 return hdr("תשלומים",todayStr())+`<div class="kpis${isDesk()?" dk":""}"><div class="card kpi"><p>התקבל החודש</p><div class="v">${nis(incomeMonth())}</div><span class="badge l">מתוך ${nis(exp)} צפוי</span></div><div class="card kpi"><p>חובות פתוחים</p><div class="v">${nis(bad.reduce((a,t)=>a+(+t.payment?.amount||0),0))}</div>${bad.length?`<span class="badge r">${bad.length} מתאמנים</span>`:`<span class="badge l">אין חובות</span>`}</div></div>
 <div class="sec"><h3>לפי מתאמן</h3></div><div class="card">${order.map(t=>{const st=payState(t),p=t.payment||{};return`<div class="crm-tr">${crmav(t)}<button style="flex:1;min-width:0;text-align:start" data-act="go" data-arg="tr:${esc(t.email)}"><b>${esc(t.name)}</b><small>${p.amount?nis(p.amount)+" לחודש":"לא הוגדר מחיר"}${p.paidUntil?` · שולם עד ${new Date(p.paidUntil).toLocaleDateString(LOC)}`:""}</small></button>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:""}<button class="mini" data-act="payQuick" data-arg="${esc(t.email)}">התקבל</button></div>`}).join("")||`<p class="s13 m40 p16">עוד אין מתאמנים.</p>`}</div>
 <p class="note mt12">"התקבל" רושם תשלום בגובה המחיר החודשי ומאריך את "שולם עד" בחודש.</p>`};

/* ---------- coach: trainee card ---------- */
V.ctrainee=function(){
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const uname=t.username||store.usernameOf(t.email);
 const wa=t.phone?`<a class="ib" href="https://wa.me/${esc(t.phone.replace(/\D/g,"").replace(/^0/,"972"))}" target="_blank" rel="noopener" aria-label="וואטסאפ">${ic("msg")}</a>`:"";
 const head=`${isDesk()?"":back("trainees")}<div class="hd">${avatar(t,"")}<div class="hd-t"><p class="hd-s">מתאמן${t.created?` · מאז ${new Date(t.created).toLocaleDateString(LOC,{month:"long",year:"numeric"})}`:""}</p><h1>${esc(t.name)}</h1></div>${wa}</div><p class="s12 m40 mt4" dir="ltr" style="text-align:right">${esc(uname||t.email)}${t.phone?" · "+esc(t.phone):""}</p>`;
 if(tv.status==="loading")return head+`<p class="s13 m40 mt24">טוען…</p>`;
 if(tv.status==="pending")return head+`<div class="card p16 mt16"><b class="s14">עדיין לא התחבר</b><p class="s12 m40 mt4">המתאמן צריך להיכנס לאפליקציה עם שם המשתמש והסיסמה שקיבל.</p></div>${rmBtn(arg)}`;
 if(tv.status==="error")return head+`<p class="s13 red mt24">לא הצלחנו לטעון את הנתונים של המתאמן.</p>${rmBtn(arg)}`;
 const nm=(tv.data.messages||[]).filter(x=>!t.msgRead||x.date>t.msgRead).length;
 const tabs=[["ov","סקירה"],["plan","תוכנית"],["menu","תפריט"],["msg","הודעות"],["pay","תשלום"]];
 const bar=`<div class="crm-tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${ttab===k}" class="${ttab===k?"on":""}" data-act="ttab" data-arg="${k}">${l}${k==="msg"&&nm?`<span class="n">${nm}</span>`:""}</button>`).join("")}</div>`;
 return head+bar+({ov:crmOverview,plan:crmPlanSummary,menu:crmMenu,msg:crmMsgs,pay:crmPay}[ttab])(t)};
function crmMsgs(t){const ms=tv.data.messages||[],r0=t.msgRead0!==undefined?t.msgRead0:t.msgRead;
 return ms.length?`<div class="card mt16">${ms.map(m=>`<div class="msg-i${!r0||m.date>r0?" new":""}"><div class="row"><small>${m.ctx?esc(m.ctx):"הודעה"}</small><small>${ago(m.date)}</small></div><p>${esc(m.text)}</p></div>`).join("")}</div>
 ${t.phone?`<a class="btn2 mt12" href="https://wa.me/${esc(t.phone.replace(/\D/g,"").replace(/^0/,"972"))}" target="_blank" rel="noopener">${ic("msg")} לענות בוואטסאפ</a>`:""}`
 :`<div class="card empty mt16"><span class="ico">${ic("msg")}</span><h3>עוד אין הודעות</h3><p class="s13 m40 mt4">כשהמתאמן ילחץ "הודעה למאמן", ההודעה תופיע כאן.</p></div>`}
function crmPlanSummary(t){const p=tv.data.plan;
 if(!p)return`<div class="card empty mt16"><span class="ico">${ic("dumb")}</span><h3>ל${esc(t.name)} עוד אין תוכנית</h3><p class="s13 m40 mt4">בונים אימונים מתרגילים לפי קבוצות שריר, וקובעים סטים, חזרות, הערה וקישור למדריך.</p><button class="btn mt16" data-act="go" data-arg="bld:${esc(t.email)}">${ic("plus")} צור תוכנית</button></div>`;
 const vu=p.validUntil?daysBetween(dayISO(),p.validUntil):null;
 return`<div class="row mt16"><p class="s12 m40">נשלחה ${p.updated?hebDate(p.updated):""}${p.validUntil?` · בתוקף עד ${new Date(p.validUntil).toLocaleDateString(LOC)}`:""}</p>${vu!==null&&vu<=3?`<span class="badge r">${vu<0?"הסתיימה":`נגמרת בעוד ${vu} ימים`}</span>`:""}</div>
 <div class="stack mt12">${p.cycle.map(k=>{const w=p.workouts[k];return`<div class="card p16"><div class="row"><span class="tag k">אימון ${w.letter}</span><span class="s12 m40">${w.exercises.length} תרגילים</span></div><h3 class="mt8">${esc(w.name)}</h3><p class="s12 m40 mt4" style="line-height:1.6">${w.exercises.map(e=>`${esc(e.name)} ${e.sets}×${esc(e.repsLabel||e.reps)}`).join(" · ")}</p></div>`}).join("")}</div>
 ${p.note?`<div class="ws-note">${avatar(firstName()||"מ","r")}<span>${esc(p.note)}</span></div>`:""}
 <button class="btn mt16" data-act="go" data-arg="bld:${esc(t.email)}">שנה תוכנית</button>`}

/* ---------- coach: program builder ---------- */
function syncB(){const p=ted?.plan;if(!p)return;const g=id=>document.getElementById(id);
 p.cycle.forEach((k,wi)=>{const w=p.workouts[k];if(g("pwName"+wi))w.name=g("pwName"+wi).value.trim()||w.name;
  w.exercises.forEach((e,i)=>{const s=g(`ps${wi}_${i}`),r=g(`pr${wi}_${i}`),n=g(`pn${wi}_${i}`),u=g(`pu${wi}_${i}`);
   if(s)e.sets=Math.max(1,Math.min(10,parseInt(s.value)||e.sets));if(r){e.repsLabel=r.value.trim()||e.repsLabel;e.reps=parseInt(e.repsLabel)||e.reps}
   if(n)e.note=n.value.trim();if(u)e.guide=u.value.trim()})});
 if(g("pNote"))p.note=g("pNote").value.trim();if(g("pUntil"))p.validUntil=g("pUntil").value||""}
syncPlan=syncB;
const LET=["א","ב","ג","ד","ה","ו"];
function bldWorkout(p,wi){const w=p.workouts[p.cycle[wi]];
 return`<label class="lb2" for="pwName${wi}">שם האימון</label><input id="pwName${wi}" class="field sm" value="${esc(w.name)}" placeholder="למשל: פלג גוף עליון">
 <div class="mt12">${w.exercises.map((e,i)=>`<div class="card bld-ex"><div class="bld-h"><div class="bld-ord"><button data-act="exMove" data-arg="${wi}:${i}:-1" aria-label="הזז למעלה"${i?"":" disabled"}>▲</button><button data-act="exMove" data-arg="${wi}:${i}:1" aria-label="הזז למטה"${i<w.exercises.length-1?"":" disabled"}>▼</button></div><div style="flex:1;min-width:0"><b>${esc(e.name)}</b><small>${esc(catOf(e))}</small></div><button class="crm-x" data-act="pxDel" data-arg="${wi}:${i}" aria-label="הסר את ${esc(e.name)}">×</button></div>
  <div class="bld-g"><label>סטים<input id="ps${wi}_${i}" class="field" inputmode="numeric" value="${e.sets}"></label><label>חזרות<input id="pr${wi}_${i}" class="field" dir="ltr" value="${esc(e.repsLabel||e.reps)}"></label>
  <label class="w2">הערה למתאמן<input id="pn${wi}_${i}" class="field sm" value="${esc(e.note||"")}" placeholder="למשל: 3 שניות בירידה"></label>
  <label class="w2">קישור למדריך<input id="pu${wi}_${i}" class="field sm" dir="ltr" value="${esc(e.guide||"")}" placeholder="https://youtube.com/..."></label></div></div>`).join("")||`<p class="s13 m40" style="padding:6px 2px">עוד אין תרגילים באימון הזה.</p>`}</div>
 <button class="addman mt12" data-act="bldAdd" data-arg="${wi}">${ic("plus")} הוסף תרגיל</button>
 ${p.cycle.length>1?`<button class="ghost" data-act="pwDel" data-arg="${wi}">הסר את אימון ${w.letter}</button>`:""}`}
V.builder=function(){
 const t=trainees.find(x=>x.email===arg)||{name:"",email:arg};
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const head=`${back("tr:"+arg)}<p class="hd-s">בניית תוכנית</p><h1>${esc(t.name)}</h1>`;
 if(tv.status!=="ok")return head+`<p class="s13 m40 mt16">${tv.status==="pending"?"המתאמן עוד לא התחבר. אפשר לבנות תוכנית אחרי שייכנס לאפליקציה.":"טוען…"}</p>`;
 const p=planDraft(),dk=isDesk();
 if(!p)return head+`<p class="s13 m40 mt4">עוד אין תוכנית. איך מתחילים?</p>
  <button class="card opt mt16" data-act="bldNew"><span class="ico red">${ic("plus")}</span><span style="flex:1"><b>תוכנית ריקה</b><small>בונים כל אימון בעצמך, תרגיל אחרי תרגיל</small></span>${ic("left")}</button>
  <div class="card p16 mt12"><b class="s15" style="display:block">מתבנית</b><p class="s12 m40 mt4">נקודת התחלה שאפשר לשנות אחר כך.</p>
  <p class="s12 m40 mt12 mb8" style="font-weight:700">ימים בשבוע</p><div class="chips">${[2,3,4,5].map(n=>`<button class="chip${(ted.tpl?.days||3)===n?" on":""}" data-act="tpl" data-arg="days:${n}">${n}</button>`).join("")}</div>
  <p class="s12 m40 mt12 mb8" style="font-weight:700">מטרה</p><div class="chips">${[["muscle","שריר"],["strength","כוח"],["fat","ירידה במשקל"]].map(([k,l])=>`<button class="chip${(ted.tpl?.goal||"muscle")===k?" on":""}" data-act="tpl" data-arg="goal:${k}">${l}</button>`).join("")}</div>
  <p class="s12 m40 mt12 mb8" style="font-weight:700">מקום</p><div class="chips">${[["gym","חדר כושר"],["home","בבית"]].map(([k,l])=>`<button class="chip${(ted.tpl?.place||"gym")===k?" on":""}" data-act="tpl" data-arg="place:${k}">${l}</button>`).join("")}</div>
  <button class="btn2 mt16" data-act="tplBuild">צור מהתבנית</button></div>`;
 const status=`<p class="s12 m40 mt4">${p.cycle.length} אימונים · ${tv.data.plan?.updated?`נשלחה לאחרונה ${hebDate(tv.data.plan.updated)}`:"עוד לא נשלחה"}</p>`;
 const foot=`<div class="card p16 mt16"><label class="lb2" for="pNote">הערה כללית למתאמן</label><textarea id="pNote" class="field sm crm-ta" placeholder="מופיעה למתאמן במסך הבית">${esc(p.note||"")}</textarea>
  <div class="grid2 mt12"><label class="lb2">התוכנית בתוקף עד<input id="pUntil" class="field sm" type="date" value="${esc(p.validUntil||"")}"></label><label class="lb2">יעד משקל (קילו)<input id="pGoalKg" class="field sm" type="number" inputmode="decimal" dir="ltr" value="${esc(p.weightGoal||"")}" placeholder="לא חובה"></label></div></div>`;
 const acts=`<button class="btn mt16" data-act="sendPlan">שלח למתאמן</button><button class="ghost mt4" data-act="planRedo">להתחיל מחדש</button>`;
 if(dk)return head+status+`<div class="dk-wcols mt16">${p.cycle.map((c,wi)=>`<section class="dk-wcol"><p class="dk-wl">אימון ${p.workouts[c].letter}</p>${bldWorkout(p,wi)}</section>`).join("")}${p.cycle.length<6?`<button class="dk-wnew" data-act="pwAdd">${ic("plus")} אימון נוסף</button>`:""}</div>
  <div class="dk-pfoot"><div style="flex:1">${foot}</div><div class="dk-pact">${acts}</div></div>`;
 ted.wi=Math.min(ted.wi||0,p.cycle.length-1);
 return head+status+`<div class="chips mt16">${p.cycle.map((c,i)=>`<button class="chip${i===ted.wi?" on":""}" data-act="pw" data-arg="${i}">אימון ${p.workouts[c].letter}</button>`).join("")}${p.cycle.length<6?`<button class="chip" data-act="pwAdd" aria-label="הוסף אימון">+ אימון</button>`:""}</div>
 <div class="mt16">${bldWorkout(p,ted.wi)}</div>${foot}${acts}`};

/* ---------- actions ---------- */
const _pick=A.pick,_doneSet=A.doneSet,_start=A.start;
Object.assign(A,{
 start(k){_start(k);tickClock()},
 doneSet(){_doneSet();if(view==="session")tickClock()},
 sessMenu(){modal={t:"sessMenu"};renderModal()},
 rest30(){modal.end+=30000;modal.left+=30;modal.total+=30;restTick()},
 msgCoach(ctx){modal={t:"msg",ctx:ctx||""};renderModal();setTimeout(()=>document.getElementById("msgTxt")?.focus(),50)},
 msgChip(c){const e=document.getElementById("msgTxt");if(!e)return;e.value=(e.value?e.value.trimEnd()+" ":"")+c+(c.endsWith("?")?"":" ");e.focus()},
 sendMsg(){const txt=(document.getElementById("msgTxt")?.value||"").trim();if(!txt){document.getElementById("msgErr").textContent="כתוב קודם את ההודעה.";return}
  const rec={id:uid(),date:new Date().toISOString(),text:txt.slice(0,1000),ctx:modal.ctx||"",from:"trainee"};S.messages=S.messages||[];S.messages.unshift(rec);store.put("messages",rec);
  modal=view==="session"?null:null;renderModal();toast("ההודעה נשלחה למאמן")},
 addFood(){const n=document.getElementById("fName").value.trim(),k=parseInt(document.getElementById("fKcal").value)||0;if(!n){toast("כתוב מה אכלת");return}
  const id=dayISO();let r=S.meals.find(x=>x.id===id);if(!r){r={id,date:new Date().toISOString(),checked:[]};S.meals.unshift(r)}r.extra=[...(r.extra||[]),{name:n.slice(0,60),kcal:k}];store.put("meals",r);render()},
 delFood(i){const r=todayMeals();if(!r)return;r.extra=(r.extra||[]).filter((_,j)=>j!==+i);store.put("meals",r);render()},
 payQuick(em){const t=trainees.find(x=>x.email===em);if(!t)return;const amt=+t.payment?.amount||0;if(!amt){go("tr:"+em);ttab="pay";render();toast("קודם קבע מחיר חודשי");return}
  const base=t.payment?.paidUntil&&t.payment.paidUntil>dayISO()?new Date(t.payment.paidUntil):new Date();base.setMonth(base.getMonth()+1);
  const patch={payment:{amount:amt,paidUntil:dayISO(base)},payments:[...(t.payments||[]),{date:new Date().toISOString(),amount:amt}]};Object.assign(t,patch);render();
  store.updateTrainee(em,patch).then(()=>{toast("התשלום נרשם");pushAcct70(t)}).catch(e=>{console.error(e);toast("השמירה נכשלה")})},
 ttab(k){if(ttab==="menu")syncMenu();ttab=k;
  if(k==="msg"){const t=curT(),ms=tv.data?.messages||[];if(t&&ms.length&&(!t.msgRead||ms[0].date>t.msgRead)){t.msgRead0=t.msgRead||"";t.msgRead=ms[0].date;store.updateTrainee(t.email,{msgRead:t.msgRead}).catch(()=>{})}}
  render()},
 bldNew(){ted.plan={cycle:["g1"],workouts:{g1:{key:"g1",letter:"א",name:"אימון א",exercises:[]}},created:new Date().toISOString(),label:"תוכנית אישית"};ted.wi=0;render()},
 tplBuild(){const o={days:3,goal:"muscle",place:"gym",type:"weights",...ted.tpl};ted.plan=buildPlan(o,byName);ted.plan.goal=o.goal;ted.wi=0;render()},
 pw(i){syncB();ted.wi=+i;render()},
 pwAdd(){syncB();const p=ted.plan,n=p.cycle.length,key="g"+Date.now().toString(36);p.workouts[key]={key,letter:LET[n],name:"אימון "+LET[n],exercises:[]};p.cycle.push(key);ted.wi=n;render()},
 pwDel(a){syncB();const p=ted.plan,wi=a!==undefined&&a!==""?+a:ted.wi,k=p.cycle[wi];p.cycle.splice(wi,1);delete p.workouts[k];p.cycle.forEach((c,i)=>p.workouts[c].letter=LET[i]);ted.wi=0;render()},
 pxDel(a){syncB();const[wi,i]=a.split(":").map(Number),p=ted.plan;p.workouts[p.cycle[wi]].exercises.splice(i,1);render()},
 exMove(a){syncB();const[wi,i,d]=a.split(":").map(Number),l=ted.plan.workouts[ted.plan.cycle[wi]].exercises,j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];render()},
 bldAdd(wi){syncB();pickCat="all";pickQ="";modal={t:"picker",ctx:"builder",wi:+wi,exclude:""};renderModal()},
 pick(name){if(modal?.ctx!=="builder")return _pick(name);
  const e=byName(name);if(!e)return;if(e.ext){const{ext,...rec}=e;S.custom=S.custom||[];if(!S.custom.some(x=>x.name===rec.name)){S.custom.push(rec);store.meta()}}
  const p=ted.plan,w=p.workouts[p.cycle[modal.wi]],sc=scheme(p.goal||"muscle",e.name);
  w.exercises.push({name:e.name,muscles:e.muscles||catOf(e),sets:sc.sets||e.sets||3,reps:sc.reps||e.reps||10,repsLabel:sc.repsLabel||e.repsLabel||"8-12",rest:sc.rest||e.rest||90,restLabel:sc.restLabel||e.restLabel||"",weight:e.weight==="bw"||(e.home&&!e.weight)?"bw":(typeof e.weight==="number"?e.weight:0),guide:safeUrl(e.guide||e.video||""),note:""});
  modal=null;render();toast("נוסף: "+e.name)},
 async sendPlan(){syncB();const t=curT();if(!t?.traineeUid)return;const p=ted.plan;
  if(!p.cycle.every(k=>p.workouts[k].exercises.length)){toast("בכל אימון צריך לפחות תרגיל אחד");return}
  const bad=p.cycle.flatMap(k=>p.workouts[k].exercises).find(e=>e.guide&&!safeUrl(e.guide));if(bad){toast(`הקישור של "${bad.name}" צריך להתחיל ב-https://`);return}
  try{const data={...p,coachName:user?.displayName||"המאמן שלך"};await store.sendToTrainee(t.traineeUid,"plan",data);tv.data.plan={...data,updated:new Date().toISOString()};if(tsum[t.email]?.data)tsum[t.email].data.plan=tv.data.plan;ted.plan=null;
   ttab="plan";go("tr:"+t.email);toast("התוכנית נשלחה ל"+t.name)}
  catch(e){console.error(e);toast(e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"השליחה נכשלה")}},
 planRedo(){ted.plan=null;ted.tpl=null;render()},
});
const _go=go;
go=function(to){if(typeof to==="string"&&to.startsWith("bld:")){view="builder";arg=to.slice(4);modal=null;stopRest();render();window.scrollTo(0,0);return}
 if(view==="builder"&&ted?.plan)syncB();
 if(typeof to==="string"&&to.startsWith("tr:")&&role==="coach"&&tv.email!==to.slice(3))ttab="ov";
 _go(to)};
A.go=go;

/* ---------- login: trainee or coach ---------- */
let authWho="trainee";
V.login=function(){const up=authMode==="up",coach=authWho==="coach"||up;
 return`<div class="auth"><div class="auth-logo" dir="ltr"><i></i>ProTrack</div>
 <h1 class="auth-h">${up?"חשבון מאמן חדש":"התחברות"}</h1><p class="auth-sub">${up?"פותחים חשבון, ומוסיפים מתאמנים מתוך האפליקציה.":coach?"נכנסים עם האימייל והסיסמה של חשבון המאמן.":"נכנסים עם שם המשתמש והסיסמה שקיבלת מהמאמן."}</p>
 ${up?"":`<div class="seg" role="tablist"><button role="tab" aria-selected="${!coach}" class="${coach?"":"on"}" data-act="authWho" data-arg="trainee">אני מתאמן</button><button role="tab" aria-selected="${coach}" class="${coach?"on":""}" data-act="authWho" data-arg="coach">אני מאמן</button></div>`}
 <form class="auth-form" data-form="${up?"emailUp":"emailIn"}" novalidate>
  ${up?`<label class="auth-l">שם מלא<input id="lName" class="field sm" autocomplete="name" placeholder="השם שלך"></label>`:""}
  <label class="auth-l">${coach?"אימייל":"שם משתמש"}<input id="lEmail" class="field sm" type="${coach?"email":"text"}" autocomplete="${up?"email":"username"}" autocapitalize="none" spellcheck="false" placeholder="${coach?"name@example.com":"למשל dana.cohen"}" dir="ltr"></label>
  <label class="auth-l">סיסמה<span class="auth-pw"><input id="lPw" class="field sm" type="password" autocomplete="${up?"new-password":"current-password"}" placeholder="${up?"6 תווים לפחות":"הסיסמה שלך"}" dir="ltr"><button type="button" class="auth-eye" data-act="pwEye" aria-label="הצג סיסמה">${ic("eye")}</button></span></label>
  ${up?"":`<button type="button" class="auth-link" data-act="forgot">שכחתי סיסמה</button>`}
  <p id="lErr" class="s12 red" style="min-height:18px;margin:4px 0 0" aria-live="polite"></p>
  <button class="btn" type="submit">${up?"צור חשבון מאמן":"כניסה"}</button>
 </form><div class="auth-grow"></div>
 ${coach||up?`<div class="auth-foot"><p>${up?"כבר יש לך חשבון?":"מאמן חדש?"}</p><button class="btn2" data-act="authMode" data-arg="${up?"in":"up"}">${up?"התחברות":"צור חשבון מאמן"}</button></div>`:`<div class="auth-foot"><p>אין לך שם משתמש? המאמן שלך יוצר לך אותו.</p></div>`}</div>`};
Object.assign(A,{
 authWho(w){authWho=w==="coach"?"coach":"trainee";render()},
 sessEnd(k){modal={t:"confirm",k};A.yes()},
});


/* ================= v3: trainee pages from the approved sketches ================= */
Object.assign(IC,{check2:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',padlock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 vib:'<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4 8v8M20 8v8"/>',ruler:'<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
 send:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',out:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>',chev:'<path d="M6 9l6 6 6-6"/>'});
const DOW=["א","ב","ג","ד","ה","ו","ש"];
const DEF_DAYS={1:[[0]],2:[[0],[3]],3:[[0],[2],[4]],4:[[0],[1],[3],[4]],5:[[0],[1],[2],[3],[4]],6:[[0],[1],[2],[3],[4],[5]]};
function ensureDays(p){if(!p||!p.cycle)return p;if(p.cycle.some(k=>(p.workouts[k].days||[]).length))return p;const d=DEF_DAYS[p.cycle.length]||[];p.cycle.forEach((k,i)=>p.workouts[k].days=d[i]?[...d[i]]:[]);return p}
function schedule(){const p=ensureDays(JSON.parse(JSON.stringify(curPlan()||{cycle:CY(),workouts:PG()})));const m={};p.cycle.forEach(k=>(p.workouts[k].days||[]).forEach(d=>{if(m[d]===undefined)m[d]=k}));return m}
function weekDates(off=0){const s=weekStart();s.setDate(s.getDate()+7*off);return[...Array(7)].map((_,i)=>{const d=new Date(s);d.setDate(s.getDate()+i);return d})}
const doneOn=d=>S.workouts.filter(w=>dayKey(w.date)===dayKey(d));
const runsOn=d=>S.runs.filter(r=>dayKey(r.date)===dayKey(d));
const isToday=d=>dayKey(d)===dayKey(new Date());
const hhmm=v=>new Date(v).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit",hour12:false});
const estMin=p=>Math.max(20,Math.round((totalSets(p)*2.6+6)/5)*5);
const KILO=v=>`<bdi>${v}</bdi> קילו`;

/* ---------- nutrition data ---------- */
const MEAL_T={b:"ארוחת בוקר",m:"ביניים",l:"צהריים",d:"ערב",s:"נשנוש"};
const MEAL_ORDER=["b","m","l","d","s"];
// Approximate kcal per 100 g, until the coach's own food list arrives.
const FOODS=[["חזה עוף צלוי",165,31],["טונה במים",116,25.5],["סלמון",208,20.4],["ביצה",143,12.6],["חלבון ביצה",52,10.9],["קוטג׳",98,11.1],["יוגורט טבעי",61,3.5],["חלב 3%",60,3.2],
 ["אורז לבן מבושל",130,2.7],["אורז מלא מבושל",123,2.7],["פסטה מבושלת",158,5.8],["תפוח אדמה אפוי",93,2.5],["בטטה אפויה",90,2],["שיבולת שועל",389,16.9],["גרנולה",471,10],["לחם מלא",247,13],["פיתה",275,9.1],
 ["חומוס מבושל",164,8.9],["עדשים מבושלות",116,9],["בננה",89,1.1],["תפוח",52,0.3],["תמרים",282,2.5],["שקדים",579,21.2],["אגוזי מלך",654,15.2],["חמאת בוטנים",588,25],["טחינה גולמית",595,17],["שמן זית",884,0],
 ["אבוקדו",160,2],["עגבנייה",18,0.9],["מלפפון",15,0.7],["גזר",41,0.9]];
const foodOf=n=>{const x=FOODS.find(f=>f[0]===(n||"").trim());return x?x[1]:null};
// Approximate grams per 100 g for generic foods. Prefer explicit product values.
function protein28(r){
 if(r.p!=null&&r.p!=="")return +r.p;
 const pp=r.pp??r.proteinPer100??FOODS.find(f=>f[0]===r.name?.trim())?.[2];
 return pp!=null&&pp!==""&&+r.g>0?Math.round(+pp*r.g/10)/10:null
}
const items28=r=>(r?.log||[]).flatMap(l=>l.items||[]).map(i=>({...i,p:protein28(i)}));
function dayRec(id){return S.meals.find(x=>x.id===id)||null}
function kcalOfRec(r){if(!r)return 0;return(r.log||[]).reduce((a,l)=>a+l.items.reduce((b,i)=>b+(+i.kcal||0),0),0)}
eatenToday=function(){return kcalOfRec(dayRec(dayISO()))};
let nutDay=null,nutOpen=null;

/* ---------- trainee: home ---------- */
function weekCircles(){const sc=schedule(),ds=weekDates(),plan=Object.keys(sc).length,done=ds.filter(d=>doneOn(d).length).length;
 return`<div class="card wk7"><div class="row"><b class="s14">השבוע שלך</b><span class="badge">${Math.min(done,plan)}/${plan} אימונים</span></div><div class="wk7-r">${ds.map((d,i)=>{const ok=doneOn(d).length,pl=sc[i]!==undefined,t=isToday(d);
  return`<div class="wk7-d${t?" t":""}"><span class="wk7-c${ok?" ok":pl?" p":""}" aria-label="יום ${DOW[i]}׳${ok?" · בוצע":pl?" · אימון":""}">${ok?ic("check2"):pl?"<i></i>":""}</span>${DOW[i]}׳</div>`}).join("")}</div></div>`}
function coachBubble(){const n=S.coachPlan?.note;if(!n)return"";const cn=coachName();
 return`<div class="card cb"><div class="cb-h">${avatar(cn,"r")}<div class="cb-t"><small>${esc(cn)} · המאמן שלך${S.coachPlan.updated?" · "+ago(S.coachPlan.updated):""}</small>${esc(n)}</div></div>
 <div class="cb-in"><input id="cReply" class="field sm" placeholder="כתוב תשובה ל${esc(cn.split(" ")[0])}…" aria-label="תשובה למאמן"><button class="ib red" data-act="replyCoach" aria-label="שלח">${ic("send")}</button></div></div>`}
function timeline(){const items=[],now=new Date(),sc=schedule(),dow=now.getDay(),r=dayRec(dayISO());
 (r?.log||[]).forEach(l=>{const k=l.items.reduce((a,i)=>a+(+i.kcal||0),0);items.push({t:l.time,st:"d",html:`<div class="card tl-c"><span class="chk on">${ic("check")}</span><div style="flex:1;min-width:0"><b>${esc(MEAL_T[l.type]||"ארוחה")}</b><small>${esc(l.items.map(i=>i.name).join(" · "))}</small></div><span class="tl-k">${k} קל׳</span></div>`})});
 S.weights.filter(w=>isToday(w.date)).slice(0,1).forEach(w=>items.push({t:w.date,st:"d",html:`<div class="card tl-c"><span class="chk on">${ic("check")}</span><div style="flex:1"><b>שקילה</b><small>${KILO(w.kg)}</small></div></div>`}));
 const dn=doneOn(now)[0];
 if(dn)items.push({t:dn.date,st:"d",html:`<div class="card tl-c"><span class="chk on">${ic("check")}</span><div style="flex:1;min-width:0"><b>${esc(dn.program_name)}</b><small>בוצע · ${dn.duration_minutes||0} דק׳</small></div></div>`});
 else if(sc[dow]!==undefined){const p=prog(sc[dow]);items.push({t:now.toISOString(),st:"n",lbl:"עכשיו",html:`<div class="tl-main"><span class="tl-ic">${ic("dumb")}</span><div style="flex:1;min-width:0"><b>אימון ${p.letter}</b><small>${esc(p.name)} · כ-${estMin(p)} דק׳</small></div><button class="tl-go" data-act="start" data-arg="${p.key}">התחל</button></div>`})}
 else{const k=CY()[S.settings.cycle_index%CY().length];items.push({t:now.toISOString(),st:"",lbl:"היום",html:`<div class="card tl-c"><span class="ico" style="width:32px;height:32px">${ic("moon")}</span><div style="flex:1"><b>יום מנוחה</b><small>לפי התוכנית מהמאמן</small></div><button class="mini" data-act="start" data-arg="${k}">להתאמן בכל זאת</button></div>`})}
 items.sort((a,b)=>a.t<b.t?-1:1);
 return`<div class="tl">${items.map(i=>`<div class="tl-r ${i.st}"><time>${i.lbl||hhmm(i.t)}</time>${i.html}</div>`).join("")}<div class="tl-r add"><time></time><button class="addman" data-act="newMeal">${ic("plus")} רישום ארוחה</button></div></div>`}
V.home=function(){
 const msgBtn=`<button class="ib" data-act="msgCoach" aria-label="הודעה למאמן">${ic("msg")}</button>`;
 let h=hdr(`${greet()}${firstName()?", "+esc(firstName()):""}`,todayStr(),msgBtn,avatar(firstName()||"?"));
 if(noPlan())return h+`<div class="hero"><p class="hero-k">התוכנית שלך</p><h2>המאמן שלך עוד לא שלח תוכנית</h2><p class="hero-s">ברגע שהתוכנית תגיע, היא תופיע כאן.</p><button class="hero-go" data-act="msgCoach">${ic("msg")} שלח הודעה למאמן</button></div><div class="sec"><h3>היום שלך</h3></div>${timeline()}`;
 return h+weekCircles()+coachBubble()+`<div class="sec"><h3>היום שלך</h3></div>${timeline()}`};

/* ---------- trainee: workouts (weekly schedule) ---------- */
let wkOff=0;
V.workouts=function(){
 if(noPlan())return hdr("האימונים שלי","התוכנית מהמאמן")+`<div class="card empty mt16"><span class="ico">${ic("dumb")}</span><h3>עוד אין תוכנית</h3><p class="s13 m40 mt4">המאמן שלך יבנה לך תוכנית, והיא תופיע כאן.</p><button class="btn2 mt16" data-act="msgCoach">${ic("msg")} הודעה למאמן</button></div>`;
 const sc=schedule(),ds=weekDates(wkOff),plan=Object.keys(sc).length,done=ds.filter(d=>doneOn(d).length).length,f=d=>d.toLocaleDateString(LOC,{day:"numeric",month:"long"});
 const lbl=wkOff===0?"השבוע":wkOff===-1?"שבוע שעבר":wkOff===1?"שבוע הבא":"";
 const rows=ds.map((d,i)=>{const w=doneOn(d),r=runsOn(d),k=sc[i],t=isToday(d),past=dayKey(d)<dayKey(new Date());
  const day=`<div class="wkr-d"><small>${DOW[i]}׳</small><b>${d.getDate()}</b></div>`;
  if(w.length||r.length){const x=w[0];return`<div class="wkr done">${day}<div class="wkr-b"><b>${x?esc(x.program_name):"ריצה"}</b><small>בוצע · ${x?`${x.duration_minutes||0} דק׳`:`${r[0].km||""} ק״מ`}${w.length+r.length>1?` · ועוד ${w.length+r.length-1}`:""}</small></div></div>`}
  if(k===undefined)return`<div class="wkr rest">${day}<div class="wkr-b"><b>מנוחה</b></div></div>`;
  const p=prog(k);
  if(t)return`<div class="wkr today">${day}<div class="wkr-b"><b>אימון ${p.letter} · ${esc(p.name)}</b><small>${p.exercises.length} תרגילים · כ-${estMin(p)} דק׳</small></div><button class="tl-go" data-act="start" data-arg="${k}">${ic("tri")} התחל</button></div>`;
  return`<button class="wkr${past?" miss":""}" data-act="go" data-arg="detail:${k}">${day}<div class="wkr-b"><b>אימון ${p.letter} · ${esc(p.name)}</b><small>${past?"לא בוצע":`${p.exercises.length} תרגילים · כ-${estMin(p)} דק׳`}</small></div><span class="m30">${ic("left")}</span></button>`}).join("");
 return hdr("האימונים שלי",S.coachPlan?`התוכנית מ${esc(coachName())}`:"התוכנית שלך")+`<div class="card p16 mt16"><div class="row"><div><p class="s12 m40" style="font-weight:700">${lbl?lbl+" · ":""}${f(ds[0])} – ${f(ds[6])}</p><b class="s15" style="display:block;margin-top:2px">${Math.min(done,plan)} מתוך ${plan} אימונים</b></div><div style="display:flex;gap:6px"><button class="ib" data-act="wk" data-arg="-1" aria-label="שבוע קודם"${wkOff<=-8?" disabled":""}>${ic("right")}</button><button class="ib" data-act="wk" data-arg="1" aria-label="שבוע הבא"${wkOff>=2?" disabled":""}>${ic("left")}</button></div></div><div class="bar"><i style="width:${plan?Math.min(100,done/plan*100):0}%"></i></div></div>
 <div class="card mt12" style="padding:0">${rows}</div>`};

/* ---------- trainee: nutrition (log what you ate) ---------- */
V.menu=function(){
 const ds=weekDates(),id=nutDay||dayISO(),r=dayRec(id),tg=+S.coachMenu?.kcal||0,eat=kcalOfRec(r),log=(r?.log||[]).slice().sort((a,b)=>a.time<b.time?-1:1);
 if(nutOpen===null&&log.length)nutOpen=log[log.length-1].id;
 const strip=ds.map(d=>{const di=dayISO(d),k=kcalOfRec(dayRec(di)),ok=tg&&k>=tg*.9&&k<=tg*1.1,fut=dayKey(d)>dayKey(new Date());
  return`<button class="ds-d${di===id?" t":""}${ok?" ok":k?" mid":""}" data-act="nutDay" data-arg="${di}"${fut?" disabled":""} aria-pressed="${di===id}"><small>${DOW[d.getDay()]}׳</small><b>${d.getDate()}</b><i></i></button>`}).join("");
 const meals=log.map(l=>{const k=l.items.reduce((a,i)=>a+(+i.kcal||0),0),op=nutOpen===l.id;
  return`<div class="card mc"><button class="mc-h" data-act="nutOpen" data-arg="${l.id}" aria-expanded="${op}"><b>${esc(MEAL_T[l.type]||"ארוחה")}</b><small>${hhmm(l.time)} · ${k} קל׳</small><span class="m30" style="margin-inline-start:auto;${op?"transform:rotate(180deg)":""}">${ic("chev")}</span></button>
  ${op?`${l.items.map(i=>`<div class="mc-i">${esc(i.name)}<span class="m40 s12">${i.g?i.g+" גר׳":""}</span><span class="mc-k">${i.kcal}</span></div>`).join("")}<div class="mc-f"><button class="mini" data-act="delMeal" data-arg="${l.id}">מחיקה</button></div>`:""}</div>`}).join("");
 const legacy="";
 return hdr("התזונה שלי",new Date(id).toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"}))+`<div class="ds">${strip}</div>
 <div class="card strip"><b>${eat.toLocaleString("en-US")}</b><div class="bar" style="margin:0;flex:1"><i style="width:${tg?Math.min(100,eat/tg*100):0}%"></i></div><span class="s12 m40" style="font-weight:700">${tg?tg.toLocaleString("en-US")+" קל׳":"קל׳"}</span></div>
 <div class="sec"><h3>${id===dayISO()?"מה אכלתי היום":"מה אכלתי"}</h3><span class="s12 m40">${log.length} ארוחות</span></div>${meals||`<div class="card empty"><span class="ico">${ic("food")}</span><p class="s13 m40">עוד לא נרשמו ארוחות${id===dayISO()?" היום":""}.</p></div>`}${legacy}
 `};
function mealType(){const h=new Date().getHours();return h<10?"b":h<12?"m":h<16?"l":h<21?"d":"s"}
function mealModal(){const m=modal,tot=m.rows.reduce((a,r)=>a+(+r.kcal||0),0);
 return`<h3>ארוחה חדשה להיום</h3><p class="s12 m40 mt4">איזו ארוחה אכלת?</p><div class="chips mt12">${MEAL_ORDER.map(k=>`<button class="chip${m.type===k?" on":""}" data-act="mealType" data-arg="${k}">${MEAL_T[k].replace("ארוחת ","")}</button>`).join("")}</div>
 <div class="fr-h"><span>מה אכלת</span><span>כמה גרם</span><span>קל׳</span></div>
 ${m.rows.map((r,i)=>`<div class="fr"><input class="field sm" list="foodList" data-food="n" data-i="${i}" value="${esc(r.name)}" placeholder="למשל: חזה עוף צלוי" aria-label="מוצר ${i+1}"><input class="field sm" type="number" inputmode="numeric" dir="ltr" data-food="g" data-i="${i}" value="${esc(r.g)}" placeholder="גרם" aria-label="גרמים"><input class="field sm" type="number" inputmode="numeric" dir="ltr" data-food="k" data-i="${i}" value="${esc(r.kcal)}" placeholder="—" aria-label="קלוריות"></div><label class="row s12 mt8">חלבון במנה (גרם)<input class="field sm" style="width:100px" type="number" min="0" step="any" inputmode="decimal" dir="ltr" data-food="p" data-i="${i}" value="${protein28(r)??""}" placeholder="—"></label>`).join("")}
 <datalist id="foodList">${FOODS.map(f=>`<option value="${esc(f[0])}">${f[1]} קל׳ ל-100 גר׳</option>`).join("")}</datalist>
 <button class="addman mt8" data-act="mealRow">${ic("plus")} עוד מוצר</button>
 <div class="row mt12" style="border-top:1px solid var(--line);padding-top:12px"><span class="s13 m40">סה״כ בארוחה</span><b class="s15" id="mealTot">${tot} קל׳</b></div><p id="mealErr" class="s12 red mt4" aria-live="polite"></p>
 <button class="btn mt8" data-act="saveMeal">שמור ${esc(MEAL_T[m.type])}</button><button class="ghost" data-act="close">ביטול</button>`}
function syncMeal(){document.querySelectorAll("[data-food]").forEach(e=>{const r=modal.rows[+e.dataset.i];if(!r)return;const k=e.dataset.food;if(k==="n"&&r.name!==e.value){r.name=e.value;delete r.pp;delete r.per;delete r.p;}if(k==="g")r.g=e.value;if(k==="k"){r.kcal=e.value;r.manual=true}})}
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset||!t.dataset.food||modal?.t!=="meal")return;syncMeal();const i=+t.dataset.i,r=modal.rows[i];
 if(t.dataset.food==="p"){r.p=t.value===""?null:Math.max(0,+t.value);return}
 if(["n","g"].includes(t.dataset.food)){
 const input=document.querySelector(`[data-food="p"][data-i="${i}"]`);
 if(input)input.value=protein28(r)??"";
 }
 if(t.dataset.food!=="k"){const per=foodOf(r.name);if(per!==null&&r.g){r.kcal=String(Math.round(per*(+r.g)/100));r.manual=false;const kEl=document.querySelector(`[data-food="k"][data-i="${i}"]`);if(kEl)kEl.value=r.kcal}}
 const tot=modal.rows.reduce((a,x)=>a+(+x.kcal||0),0),te=document.getElementById("mealTot");if(te)te.textContent=tot+" קל׳"});

/* ---------- trainee: progress ---------- */
function records(){const m={};S.workouts.slice().reverse().forEach(w=>(w.exercises||[]).forEach(e=>(e.sets||[]).forEach(s=>{if(s.bodyweight||!+s.weight)return;const v=+s.weight,c=m[e.name];if(!c||v>c.v)m[e.name]={n:e.name,v,date:w.date}})));
 return Object.values(m).sort((a,b)=>a.date<b.date?1:-1)}
const MEAS=[["waist","מותניים","ס״מ"],["chest","חזה","ס״מ"],["arm","יד","ס״מ"],["fat","שומן","%"]];
V.progress=function(){
 const w=S.weights[0],w0=S.weights[S.weights.length-1],goal=+S.coachPlan?.weightGoal||0;
 const pct=w&&w0&&goal&&w0.kg!==goal?Math.max(0,Math.min(1,(w0.kg-w.kg)/(w0.kg-goal))):null;
 const mStart=new Date();mStart.setDate(1);mStart.setHours(0,0,0,0);
 const mw=S.workouts.filter(x=>new Date(x.date)>=mStart).length,perWk=Object.keys(schedule()).length,target=+S.coachPlan?.monthTarget||Math.round(perWk*4.3)||12,rp=Math.min(1,mw/target);
 const R=2*Math.PI*42;
 const tiles=`<div class="grid2 mt16"><button class="card p16" style="text-align:start" data-act="kgSheet"><p class="s12 m40" style="font-weight:700">משקל</p><p class="pg-v">${w?KILO(w.kg):"—"}</p>
  ${w&&w0&&w!==w0?`<p class="s12 m40 mt4"><bdi>${w0.kg} ← ${w.kg}</bdi></p>`:`<p class="s12 m40 mt4">${w?"השקילה הראשונה":"לחץ לרישום משקל"}</p>`}
  ${pct!==null?`<div class="bar" style="margin-top:10px"><i style="width:${pct*100}%"></i></div><div class="row s11 m40 mt4" style="font-weight:700"><span>היעד ${goal}</span><span>${Math.round(pct*100)}%</span></div>`:`<span class="mini mt8" style="min-height:28px">${ic("plus")} שקילה</span>`}</button>
  <div class="card p16"><p class="s12 m40" style="font-weight:700">אימונים החודש</p><div class="pg-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="#E11D2E" stroke-width="10" stroke-linecap="round" stroke-dasharray="${R}" stroke-dashoffset="${R*(1-rp)}"/></svg><div><b>${mw}</b><small>מתוך ${target}</small></div></div></div></div>`;
 const rec=records().slice(0,5);
 const recs=`<div class="card p16 mt12"><div class="row"><h3>שיאים</h3></div>${rec.map(r=>`<div class="pr2"><div style="flex:1;min-width:0"><b class="s14" style="display:block">${esc(r.n)}</b><span class="s12 m40">${ago(r.date)}</span></div><div style="text-align:left"><span class="s15">${KILO(r.v)}</span>${daysBetween(dayISO(new Date(r.date)),dayISO())<=7?`<span class="badge r" style="display:table;margin:4px auto 0 0">שיא חדש</span>`:""}</div></div>`).join("")||`<p class="s13 m40 mt8">השיאים יופיעו כאן אחרי האימון הראשון עם משקלים.</p>`}</div>`;
 const mm=S.measures||[],last=mm[0],first=mm[mm.length-1];
 const meas=`<div class="card p16 mt12"><div class="row"><div><h3>מדדי גוף</h3>${last?`<p class="s11 m40 mt4">עודכן ${hebDate(last.date)}</p>`:""}</div><button class="mini ink" data-act="measSheet">עדכון מדדי גוף</button></div>${last?`<div class="ms">${MEAS.map(([k,l,u])=>{const v=last[k],d=first&&first!==last&&v!=null&&first[k]!=null?+(v-first[k]).toFixed(1):null;return`<button data-act="measSheet" data-arg="${k}"><b>${v??"—"}${v!=null&&u==="%"?"%":""}</b><span>${l}</span>${d?`<small>${d>0?"+":""}${d}${u==="%"?"%":""}</small>`:""}</button>`}).join("")}</div>`:`<p class="s13 m40 mt8">מותניים, חזה, יד ואחוז שומן. מומלץ פעם בשבועיים.</p>`}</div>`;
 return hdr("ההתקדמות שלי","")+tiles+recs+meas};
function kgModal(){const last=S.weights.slice(0,4);return`<h3>רישום משקל</h3><div class="mt12" style="display:flex;gap:10px"><input id="kgIn" class="field" type="number" inputmode="decimal" placeholder="קילו" dir="ltr"><button class="btn" style="width:110px;flex:none" data-act="saveKg">שמור</button></div>
 ${last.length?`<div class="mt16">${last.map(w=>`<div class="row s13" style="padding:8px 0;border-top:1px solid var(--line)"><span class="m40">${hebDate(w.date)}</span><span>${KILO(w.kg)}</span></div>`).join("")}</div>`:""}<button class="ghost mt8" data-act="close">סגור</button>`}
let measKey="waist";
function seriesOf(k){if(k==="kg")return S.weights.map(w=>({date:w.date,v:+w.kg})).reverse();return(S.measures||[]).filter(m=>m[k]!=null).map(m=>({date:m.date,v:+m[k]})).reverse()}
function lineChart(pts){if(pts.length<2)return`<p class="s13 m40" style="padding:24px 0;text-align:center">${pts.length?"צריך עוד מדידה אחת כדי לראות גרף.":"עוד אין מדידות."}</p>`;
 const W=320,H=110,vs=pts.map(p=>p.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=mx-mn||1,t0=new Date(pts[0].date).getTime(),t1=new Date(pts[pts.length-1].date).getTime(),tr=t1-t0||1;
 const xy=pts.map(p=>[((new Date(p.date).getTime()-t0)/tr)*(W-12)+6,H-12-((p.v-mn)/rg)*(H-34)]);const ln=xy.map(p=>p.map(n=>n.toFixed(1)).join(",")).join(" ");
 const f=d=>new Date(d).toLocaleDateString(LOC,{day:"numeric",month:"numeric"});
 return`<svg viewBox="0 0 ${W} ${H+14}" class="mchart" role="img" aria-label="גרף התקדמות"><defs><linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#E11D2E" stop-opacity=".18"/><stop offset="1" stop-color="#E11D2E" stop-opacity="0"/></linearGradient></defs>
 <g stroke="rgba(255,255,255,.1)">${[22,55,88].map(y=>`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`).join("")}</g><path d="M${xy[0][0]},${H} L${ln.replace(/ /g," L")} L${xy[xy.length-1][0]},${H}Z" fill="url(#mg)"/>
 <polyline points="${ln}" fill="none" stroke="#E11D2E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${xy.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${i===xy.length-1?5:3.5}" fill="${i===xy.length-1?"#E11D2E":"#fff"}" stroke="${i===xy.length-1?"#fff":"#E11D2E"}" stroke-width="2"/>`).join("")}
 <g font-size="10" fill="#A1A1AA" font-family="Heebo"><text x="2" y="${H+12}">${f(pts[0].date)}</text><text x="${W-2}" y="${H+12}" text-anchor="end">${f(pts[pts.length-1].date)}</text></g></svg>`}
function measModal(){const k=modal.key||measKey,all=[["kg","משקל","קילו"],...MEAS],u=all.find(x=>x[0]===k)[2],pts=seriesOf(k),cur=pts[pts.length-1],d=pts.length>1?+(cur.v-pts[0].v).toFixed(1):null,l=(S.measures||[])[0]||{};
 return`<div class="row"><h3>מדדי גוף</h3><button class="mini" data-act="close">סגור</button></div>
 <div class="chips mt12">${all.map(([kk,lb])=>`<button class="chip${kk===k?" on":""}" data-act="measKey" data-arg="${kk}">${lb}</button>`).join("")}</div>
 <div class="row mt12" style="justify-content:flex-start;align-items:flex-end"><b class="pg-v" style="margin:0">${cur?`<bdi>${cur.v}</bdi> <span class="s15">${u==="%"?"%":u}</span>`:"—"}</b>${d?`<span class="badge" style="margin-bottom:6px"><bdi>${d>0?"+":""}${d}</bdi> ${u==="%"?"%":u} מההתחלה</span>`:""}</div>
 ${lineChart(pts)}
 ${pts.length?`<div class="mhist">${pts.slice().reverse().slice(0,4).map(p=>`<div><span>${hebDate(p.date)}</span><b><bdi>${p.v}</bdi> ${u==="%"?"%":u}</b></div>`).join("")}</div>`:""}
 ${k==="kg"?`<div class="mnew"><b class="s13">שקילה חדשה · היום</b><div style="display:flex;gap:8px;margin-top:8px"><input id="kgIn" class="field" type="number" inputmode="decimal" dir="ltr" placeholder="קילו"><button class="btn" style="width:110px;flex:none" data-act="saveKg">שמור</button></div></div>`
 :`<div class="mnew"><b class="s13">מדידה חדשה · היום</b><div class="mnew-g">${MEAS.map(([kk,lb,uu])=>`<label>${lb}${uu==="%"?" %":""}<input id="ms_${kk}" class="field" type="number" inputmode="decimal" dir="ltr" placeholder="${l[kk]??""}"></label>`).join("")}</div><button class="btn mt12" data-act="saveMeas">שמור מדידה</button></div>`}`}

/* ---------- trainee: me ---------- */
const _meCoach=V.me;
V.me=function(){if(role==="coach")return _meCoach();
 const uname=store.usernameOf(user?.email),cn=coachName(),cf=cn.split(" ")[0],ph=S.coachPlan?.coachPhone,rs=S.settings.rest_seconds||90,vu=curPlan()?.validUntil;
 const ch=`<span class="m30">${ic("left")}</span>`;
 return`<div class="me-h">${avatar(user?.displayName||uname||"?","")}<b>${esc(user?.displayName||uname||"—")}</b><small dir="ltr">${esc(uname||user?.email||"")}</small>
 <div class="me-c"><button class="mini" data-act="msgCoach">${ic("msg")} הודעה ל${esc(cf)}</button>${ph?`<a class="mini" href="https://wa.me/${esc(String(ph).replace(/\D/g,"").replace(/^0/,"972"))}" target="_blank" rel="noopener">${ic("phone")} וואטסאפ</a>`:""}</div></div>
 ${S.coachPlan?`<p class="gl">המאמן</p><div class="card"><div class="lr">${avatar(cn,"r")}<span>${esc(cn)}</span><span class="lr-v">${vu?"תוכנית עד "+new Date(vu).toLocaleDateString(LOC,{day:"numeric",month:"numeric"}):""}</span></div></div>`:""}
 <p class="gl">אימון</p><div class="card"><button class="lr" data-act="restSheet"><span class="lr-i">${ic("clock")}</span><span>מנוחה בין סטים</span><span class="lr-v">${rs} שנ׳ ${ch}</span></button>
 <button class="lr" data-act="tglVib" role="switch" aria-checked="${S.settings.vibrate!==false}"><span class="lr-i">${ic("vib")}</span><span>רטט בסוף המנוחה</span><span class="tgl${S.settings.vibrate!==false?"":" off"}"></span></button></div>
 <p class="gl">חשבון</p><div class="card">${store.cloud?`<button class="lr" data-act="pwSheet"><span class="lr-i">${ic("padlock")}</span><span>שינוי סיסמה</span><span class="lr-v">${ch}</span></button>`:""}${coachRow68()}<button class="lr" data-act="legal66"><span class="lr-i">${ic("padlock")}</span><span>תנאי שימוש ופרטיות</span><span class="lr-v">${ch}</span></button><button class="lr" data-act="logout" style="color:var(--red2)"><span class="lr-i" style="color:var(--red2)">${ic("out")}</span><span>התנתקות</span></button></div>
 ${installHint()}<p class="note mt24" style="text-align:center">ProTrack · גרסה ${APP_VERSION}</p>`};
function pwModal(){return`<h3>שינוי סיסמה</h3><p class="s12 m40 mt4">אחרי השינוי, המאמן לא יראה את הסיסמה החדשה.</p>
 <label class="auth-l mt12">הסיסמה הנוכחית<input id="pwCur" class="field sm" type="password" autocomplete="current-password" dir="ltr"></label>
 <label class="auth-l mt12">סיסמה חדשה<input id="pwNew" class="field sm" type="password" autocomplete="new-password" dir="ltr" placeholder="6 תווים לפחות"></label>
 <p id="pwErr" class="s12 red mt8" aria-live="polite"></p><button class="btn mt8" data-act="savePw">שמור סיסמה</button><button class="ghost" data-act="close">ביטול</button>`}

/* ---------- coach builder: days and weight goal ---------- */
const _bldWorkout=bldWorkout;
bldWorkout=function(p,wi){const w=p.workouts[p.cycle[wi]],h=_bldWorkout(p,wi),i=h.indexOf('<div class="mt12">');
 const days=`<p class="lb2 mt12">ימי האימון</p><div class="chips">${DOW.map((d,j)=>`<button class="chip sm${(w.days||[]).includes(j)?" on":""}" data-act="wDay" data-arg="${wi}:${j}" aria-pressed="${(w.days||[]).includes(j)}">${d}׳</button>`).join("")}</div>`;
 return i<0?h+days:h.slice(0,i)+days+h.slice(i)};
const _planDraft=planDraft;
planDraft=function(){const p=_planDraft();return ensureDays(p)};
const _syncB=syncB;
syncB=function(){_syncB();const p=ted?.plan,g=document.getElementById("pGoalKg");if(p&&g)p.weightGoal=parseFloat(g.value)||0};
syncPlan=syncB;

Object.assign(A,{
 replyCoach(){const e=document.getElementById("cReply"),t=(e?.value||"").trim();if(!t){e?.focus();return}
  const rec={id:uid(),date:new Date().toISOString(),text:t.slice(0,1000),ctx:"תשובה: "+(S.coachPlan?.note||"").slice(0,40),from:"trainee"};S.messages.unshift(rec);store.put("messages",rec);e.value="";toast("התשובה נשלחה")},
 wk(d){wkOff=Math.max(-8,Math.min(2,wkOff+(+d)));render()},
 nutDay(d){nutDay=d===dayISO()?null:d;nutOpen=null;render()},
 nutOpen(id){nutOpen=nutOpen===id?"":id;render()},
 newMeal(){nutDay=null;modal={t:"meal",type:mealType(),rows:[{name:"",g:"",kcal:""}]};renderModal()},
 mealType(k){syncMeal();modal.type=k;renderModal()},
 mealRow(){syncMeal();modal.rows.push({name:"",g:"",kcal:""});renderModal();const l=document.querySelectorAll('[data-food="n"]');l[l.length-1]?.focus()},
 saveMeal(){syncMeal();const items=modal.rows.filter(r=>r.name.trim()).map(r=>({name:r.name.trim().slice(0,60),g:+r.g||0,kcal:Math.round(+r.kcal||0)}));
  if(!items.length){document.getElementById("mealErr").textContent="כתוב לפחות מוצר אחד.";return}
  const id=dayISO();let r=S.meals.find(x=>x.id===id);if(!r){r={id,date:new Date().toISOString(),checked:[]};S.meals.unshift(r)}
  const l={id:uid(),type:modal.type,time:new Date().toISOString(),items};r.log=[...(r.log||[]),l];store.put("meals",r);nutOpen=l.id;modal=null;renderModal();render();toast(MEAL_T[l.type]+" נשמרה")},
 delMeal(lid){const r=dayRec(nutDay||dayISO());if(!r)return;r.log=(r.log||[]).filter(l=>l.id!==lid);store.put("meals",r);render()},
 kgSheet(){modal={t:"kg"};renderModal();setTimeout(()=>document.getElementById("kgIn")?.focus(),50)},
 measSheet(k){modal={t:"meas",key:k||measKey};renderModal()},
 measKey(k){measKey=k;modal.key=k;renderModal()},
 saveMeas(){const rec={id:uid(),date:new Date().toISOString()};let any=false;MEAS.forEach(([k])=>{const v=parseFloat(document.getElementById("ms_"+k)?.value);if(v){rec[k]=v;any=true}});
  if(!any){toast("מלא לפחות מדד אחד");return}const prev=(S.measures||[])[0]||{};MEAS.forEach(([k])=>{if(rec[k]==null&&prev[k]!=null)rec[k]=prev[k]});
  S.measures=[rec,...(S.measures||[])];store.put("measures",rec);renderModal();render();toast("המדידה נשמרה")},
 restSheet(){modal={t:"restSet"};renderModal()},
 tglVib(){S.settings.vibrate=S.settings.vibrate===false;store.meta();render()},
 pwSheet(){modal={t:"pw"};renderModal()},
 async savePw(){const c=document.getElementById("pwCur").value,n=document.getElementById("pwNew").value,err=document.getElementById("pwErr");
  if(n.length<6){err.textContent="הסיסמה החדשה צריכה 6 תווים לפחות.";return}err.textContent="שומר…";
  try{await store.changePassword(c,n);modal=null;renderModal();toast("הסיסמה עודכנה")}
  catch(e){console.error(e);err.textContent=/wrong-password|invalid-credential/.test(e?.code||"")?"הסיסמה הנוכחית לא נכונה.":e?.code==="auth/too-many-requests"?"יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.":"השינוי נכשל"+(e?.code?" ("+e.code+")":"")+"."}},
 wDay(a){syncB();const[wi,d]=a.split(":").map(Number),w=ted.plan.workouts[ted.plan.cycle[wi]];w.days=w.days||[];w.days=w.days.includes(d)?w.days.filter(x=>x!==d):[...w.days,d].sort();render()},
});
const _saveKg=A.saveKg;A.saveKg=function(){_saveKg();if(modal?.t==="kg"){modal=null;renderModal()}else if(modal?.t==="meas")renderModal()};



/* ================= v4: coach app from the approved desktop sketches (also on phone) ================= */
Object.assign(IC,{pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',xx:'<path d="M6 6l12 12M18 6 6 18"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',side:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>',
 dots:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'});
const cv={drawer:false,tq:"",tf:"all",nday:null,nwk:0,psel:null,pq:"",pf:"all",msel:null,mq:"",mf:"all",libCat:"all",libQ:""};
let ped=null,med=null,wz=null;
const waNum=p=>String(p||"").replace(/\D/g,"").replace(/^0/,"972");
const fname=n=>(n||"").trim().split(/\s+/)[0]||"";
const trData=t=>tsum[t.email]?.data;
const GOALS=[["loss","ירידה במשקל"],["mass","עלייה במסה"],["tone","חיטוב"],["fit","כושר כללי"],["rehab","שיקום"]];
const goalLbl=k=>(GOALS.find(g=>g[0]===k)||[,""])[1];
const LEVELS=[["beg","מתחילים"],["mid","ביניים"],["adv","מתקדמים"]];
const lvlLbl=k=>(LEVELS.find(g=>g[0]===k)||[,""])[1];
const kcalOf=(name,g)=>{const k=foodOf(name);return k&&+g?Math.round(k*(+g)/100):null};
const sumMenu=m=>(m.meals||[]).reduce((a,x)=>a+mealKcal(x),0);
const mealKcal=x=>x.list?x.list.reduce((a,i)=>a+(+i.kcal||0),0):(+x.kcal||0);
const logKcal=l=>l.items.reduce((a,i)=>a+(+i.kcal||0),0);
const plannedDays=p=>{if(!p)return 0;ensureDays(p);return p.cycle.reduce((s,k)=>s+(p.workouts[k].days||[]).length,0)};
const sortAl=a=>a.sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));
const tagGoal=t=>t.goalKey?goalLbl(t.goalKey):"";
const dmy=v=>v?new Date(v).toLocaleDateString(LOC,{day:"numeric",month:"numeric"}):"";

/* ---------- shared bits ---------- */
const c4head=(title,sub,right="")=>`<header class="c4-h"><div><p class="s13 m40">${sub}</p><h1>${title}</h1></div><div class="c4-ha">${right}</div></header>`;
const avs=(list,max=4)=>list.length?`<span class="c4-avs">${list.slice(0,max).map((t,i)=>`<span class="${i===1?"r":""}">${esc(((t.name||"?").trim()[0])||"?")}</span>`).join("")}${list.length>max?`<span class="g">+${list.length-max}</span>`:""}</span>`:`<span class="m30 s12">—</span>`;
function chatSend(t,msg){const d=trData(t)||(tv.email===t.email?tv.data:null);if(!t.traineeUid||!d)return Promise.reject(new Error("no-trainee"));
 const msgs=[...(d.chat?.msgs||[]),msg].slice(-300);d.chat={msgs,updated:new Date().toISOString()};if(tv.email===t.email&&tv.data)tv.data.chat=d.chat;if(tsum[t.email]?.data)tsum[t.email].data.chat=d.chat;
 return store.sendToTrainee(t.traineeUid,"chat",{msgs})}
const errTxt=e=>e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"השמירה נכשלה";

/* ---------- navigation and layout ---------- */
const _nav3=nav;
nav=function(){if(role!=="coach")return _nav3();const dk=isDesk();
 const t=dk?[["overview","סקירה","grid"],["trainees","מתאמנים","users"],["plans","תוכניות","dumb"],["menus","תפריטים","food"],["payments","תשלומים","card"],["messages","הודעות","msg"]]
  :[["overview","סקירה","grid"],["trainees","מתאמנים","users"],["plans","תוכניות","dumb"],["menus","תפריטים","food"],["me","אני","user"]];
 const act={ctrainee:"trainees",newtr:"trainees",builder:"trainees",stats80:"me",names80:"me"}[view]||view,unread=unreadTotal(),debt=trainees.filter(x=>payState(x)?.cls==="bad").length;
 const badge=k=>k==="messages"&&unread?`<span class="badge">${unread}</span>`:k==="trainees"&&!dk&&unread?`<span class="badge">${unread}</span>`:k==="payments"&&debt?`<span class="badge">${debt}</span>`:"";
 return`<nav>${dk?`<div class="dk-brand"><i></i>ProTrack</div>`:""}<div class="g" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k,l,i])=>`<button class="${act===k?"on":""}" data-act="go" data-arg="${k}"${act===k?' aria-current="page"':""}>${ic(i)}<span>${l}</span>${badge(k)}</button>`).join("")}</div>${dk?`<button class="dk-me" data-act="go" data-arg="me">${avatar(user?.displayName||"מ","r")}<span><b>${esc(user?.displayName||"מאמן")}</b><small>חשבון מאמן</small></span></button>`:""}</nav>`};
const WIDE=["trainees","overview","builder","ctrainee","newtr","plans","menus","payments","messages"];
render=function(){_dk=isDesk();const dk=_dk&&!NONAV.has(view);document.body.classList.toggle("desk",dk);document.body.classList.toggle("c4",role==="coach");
 app.innerHTML=`<div class="wrap${NONAV.has(view)?" nonav":""}${view==="session"?" ws":""}${dk&&WIDE.includes(view)?" dk-wrap":""}">${V[view]()}</div>${NONAV.has(view)?"":nav()}`;renderModal();if(view==="progress")drawWeight()};
loadSummaries=async function(){await Promise.all(trainees.filter(t=>t.traineeUid).map(async t=>{try{tsum[t.email]={data:await store.loadTraineeData(t.traineeUid,true)}}catch(e){console.error(e);tsum[t.email]={err:1}}}));if(role==="coach"&&!modal)render()};
const _go3=go;
go=function(to){if(typeof to!=="string")return _go3(to);
 pedSync();
 if(to.startsWith("bld:")){ttab="plan";to="tr:"+to.slice(4)}
 if(to.startsWith("chat:")){ttab="chat";to="tr:"+to.slice(5);cv.keepTab=true}
 if(to.startsWith("tr:")&&role==="coach"){const em=to.slice(3);if(tv.email!==em){if(!cv.keepTab)ttab="ov";ped=null;med=null;cv.nday=null;cv.nwk=0}cv.keepTab=false;cv.drawer=false;view="ctrainee";arg=em;modal=null;stopRest();render();window.scrollTo(0,0);return}
 if(to==="newtr"){wz=wzNew();view="newtr";arg=null;modal=null;render();window.scrollTo(0,0);return}
 if(to==="plans"||to==="menus"){if(to==="plans")ped=cv.psel?ped:null;else med=cv.msel?med:null}
 _go3(to)};
A.go=go;

/* ---------- overview ---------- */
function kgLostMonth(){const m0=new Date();m0.setDate(1);m0.setHours(0,0,0,0);let tot=0;
 trainees.forEach(t=>{const ws=trData(t)?.weights||[];if(ws.length<2)return;const latest=ws[0];if(new Date(latest.date)<m0)return;
  const before=ws.find(w=>new Date(w.date)<m0)||ws[ws.length-1];const d=(+before.kg)-(+latest.kg);if(d>0)tot+=d});return Math.round(tot*10)/10}
function nutAdh(t){const d=trData(t);if(!d||!d.menu)return null;const ds=[...Array(7)].map((_,i)=>{const x=new Date();x.setDate(x.getDate()-i);return dayISO(x)});
 const logged=ds.filter(id=>(d.meals||[]).some(r=>r.id===id&&(r.log||[]).length)).length;return Math.round(100*logged/7)}
function wins(){const o=[];trainees.forEach(t=>{const d=trData(t);if(!d)return;const pl=plannedDays(d.plan),wk=weekCount(d.workouts||[]);
  if(pl&&wk>=pl)o.push({t,txt:`השלים את כל ${pl} האימונים השבוע`});
  const ws=d.weights||[];if(ws.length>1){const wAgo=ws.find(w=>daysBetween(w.date,new Date())>=6&&daysBetween(w.date,new Date())<=8);if(wAgo){const dd=Math.round(((+wAgo.kg)-(+ws[0].kg))*10)/10;if(+ws[0].kg>0&&+wAgo.kg>0&&Number.isFinite(dd)&&dd>=0.3)o.push({t,txt:`ירד ${dd} קילו בשבוע האחרון`})}}});return o}
V.overview=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),act=trainees.filter(t=>t.traineeUid).length,wk=trainees.reduce((a,t)=>a+(trData(t)?weekCount(trData(t).workouts):0),0),pl=trainees.reduce((a,t)=>a+plannedDays(trData(t)?.plan),0);
 const exp=trainees.reduce((a,t)=>a+(+t.payment?.amount||0),0),inc=incomeMonth(),kg=kgLostMonth();
 const kpi=(l,v,b,cls="")=>`<div class="card kpi ${cls}"><p>${l}</p><div class="v">${v}</div>${b}</div>`;
 const kpis=`<div class="kpis c4-k">${kpi("רווח החודש",nis(inc),`<span class="badge l">מתוך ${nis(exp)} צפוי</span>`,"dark")}${kpi("אימונים השבוע",`<bdi>${wk}${pl?`<small>/${pl}</small>`:""}</bdi>`,`<span class="badge l">${pl?Math.round(100*wk/pl)+"% מהמתוכנן":"כל המתאמנים"}</span>`)}${kpi("קילוגרמים שירדו החודש",`<bdi>${kg?"-"+kg:"0"}</bdi>`,`<span class="badge l">סך כל המתאמנים</span>`)}${kpi("מתאמנים",trainees.length,`<span class="badge l">${act} פעילים</span>`)}</div>`;
 const at=attnRows(dk?6:4);
 const panel=(title,badge,body,more="")=>`<div class="card c4-p"><div class="c4-ph"><h3>${title}</h3>${badge}${more?`<button class="c4-more" data-act="go" data-arg="${more}">הכל ${ic("left")}</button>`:""}</div>${body}</div>`;
 const attn=panel("דורש טיפול",at.n?`<span class="badge r">${at.n}</span>`:"",at.html||`<p class="s13 m40">כל המתאמנים במסלול.</p>`,"trainees");
 const msgs=allMessages().slice(0,dk?5:3);
 const msgBox=panel("הודעות",unreadTotal()?`<span class="badge r">${unreadTotal()} חדשות</span>`:"",msgs.map(m=>`<button class="c4-msg${m.isNew?" new":""}" data-act="go" data-arg="chat:${esc(m.t.email)}">${avatar(m.t,m.isNew?"r":"")}<span><b>${esc(m.t.name)}<time>${ago(m.date)}</time></b><small>${esc(m.text)}</small></span></button>`).join("")||`<p class="s13 m40">עוד אין הודעות.</p>`,dk?"messages":"");
 const pays=[...trainees].filter(t=>payState(t)&&payState(t).cls!=="ok").sort((a,b)=>(payState(a).cls==="bad"?0:1)-(payState(b).cls==="bad"?0:1));
 const debt=pays.filter(t=>payState(t).cls==="bad").reduce((a,t)=>a+(+t.payment?.amount||0),0);
 const payBox=panel("חובות ותשלומים",debt?`<span class="badge r">${nis(debt)} חוב</span>`:"",pays.slice(0,5).map(t=>{const st=payState(t);return`<div class="c4-pay">${avatar(t,st.cls==="bad"?"r":"")}<span><b>${esc(t.name)}</b><small>${nis(t.payment?.amount||0)} · ${st.cls==="bad"?`איחור ${st.days} ימים`:`עוד ${st.days} ימים`}</small></span>${t.phone?`<a class="mini" href="https://wa.me/${waNum(t.phone)}?text=${encodeURIComponent(`היי ${fname(t.name)}, תזכורת לתשלום החודשי (${(+t.payment?.amount||0)} ₪). תודה!`)}" target="_blank" rel="noopener">תזכורת</a>`:""}<button class="mini dark" data-act="payQuick" data-arg="${esc(t.email)}">התקבל</button></div>`}).join("")||`<p class="s13 m40">אין חובות פתוחים, וכל התשלומים בזמן.</p>`,"payments");
 const w=wins();
 const winBox=panel("ניצחונות השבוע",w.length?`<span class="badge">${w.length}</span>`:"",w.slice(0,4).map(x=>`<button class="c4-win" data-act="go" data-arg="tr:${esc(x.t.email)}">${ic("star")}<span><b>${esc(x.t.name)}</b><small>${esc(x.txt)}</small></span></button>`).join("")||`<p class="s13 m40">עוד אין ניצחונות השבוע.</p>`);
 const na=trainees.map(t=>({t,v:nutAdh(t)})).filter(x=>x.v!==null).sort((a,b)=>a.v-b.v);
 const nutBox=panel("עמידה בתזונה",na.length?`<span class="badge l">ממוצע ${Math.round(na.reduce((a,x)=>a+x.v,0)/na.length)}%</span>`:"",na.slice(0,4).map(x=>`<button class="c4-bar" data-act="go" data-arg="tr:${esc(x.t.email)}"><b>${esc(x.t.name)}</b><i><i style="width:${x.v}%" class="${x.v<50?"r":""}"></i></i><span>${x.v}%</span></button>`).join("")+(na.length?`<p class="s12 m40 mt8">ימים עם תיעוד ארוחות ב-7 הימים האחרונים</p>`:`<p class="s13 m40">כשמתאמנים עם תפריט יתעדו ארוחות, זה יופיע כאן.</p>`));
 const bc=panel("הודעה לכולם","",`<textarea id="bcTxt" class="field sm crm-ta" rows="3" placeholder="למשל: שבוע טוב לכולם! השבוע מתמקדים בשינה 💪"></textarea><button class="btn mt8" data-act="broadcast">${ic("send")} שלח ל-${act} מתאמנים</button>`);
 const add=`<button class="${dk?"btn dk-add":"ib red"}" data-act="go" data-arg="newtr" aria-label="מתאמן חדש">${ic("plus")}${dk?" מתאמן חדש":""}</button>`;
 const head=c4head(`${greet()}${firstName()?", "+esc(firstName()):""}`,todayStr(),add);
 if(dk)return head+kpis+`<div class="c4-g3 mt16">${attn}${msgBox}${payBox}</div><div class="c4-g3 mt16">${winBox}${nutBox}</div>`;
 return head+kpis+`<div class="stack mt16">${attn}${msgBox}${payBox}${winBox}${nutBox}</div>`};

/* ---------- trainees: cards ---------- */
function trCard(t){const d=trData(t),st=payState(t),al=sortAl(alertsFor(t))[0],pl=plannedDays(d?.plan),wk=d?weekCount(d.workouts):0,ws=d?.weights||[];
 const dKg=ws.length>1?Math.round(((+ws[0].kg)-(+ws[ws.length-1].kg))*10)/10:null;
 return`<button class="card c4-tc" data-act="go" data-arg="tr:${esc(t.email)}"><div class="c4-tch">${avatar(t,al?.lvl==="r"?"r":"")}<span><b>${esc(t.name)}</b><small>${esc(tagGoal(t)||t.goal||t.username||store.usernameOf(t.email)||"")}</small></span>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:""}</div>
 ${!t.traineeUid?`<p class="s12 m40">ממתין שיתחבר לאפליקציה</p>`:`<div class="c4-ts"><div><b>${d?`${wk}${pl?"/"+pl:""}`:"…"}</b><span>השבוע</span></div><div><b><bdi>${dKg===null?"—":(dKg>0?"+":"")+dKg}</bdi></b><span>ק״ג</span></div><div><b>${d?.workouts?.[0]?dmy(d.workouts[0].date):"—"}</b><span>אימון אחרון</span></div></div>`}
 ${al?`<p class="c4-al ${al.lvl}"><i></i>${esc(al.txt)}</p>`:`<p class="c4-al ok"><i></i>במסלול</p>`}</button>`}
function trFiltered(){const q=cv.tq.trim();return trainees.filter(t=>(!q||(t.name||"").includes(q)||(t.username||"").includes(q))&&(cv.tf==="all"||(cv.tf==="attn"&&alertsFor(t).length)||(cv.tf==="debt"&&payState(t)?.cls==="bad")||(cv.tf==="wait"&&!t.traineeUid)))}
V.trainees=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),add=`<button class="${dk?"btn dk-add":"ib red"}" data-act="go" data-arg="newtr" aria-label="מתאמן חדש">${ic("plus")}${dk?" מתאמן חדש":""}</button>`;
 const f=[["all","הכל",trainees.length],["attn","דורש טיפול",trainees.filter(t=>alertsFor(t).length).length],["debt","חוב",trainees.filter(t=>payState(t)?.cls==="bad").length],["wait","ממתינים",trainees.filter(t=>!t.traineeUid).length]];
 return c4head("המתאמנים שלי",`${trainees.length} מתאמנים · ${trainees.filter(t=>t.traineeUid).length} פעילים`,add)+
 `<div class="c4-bar2"><label class="c4-srch">${ic("search")}<input data-in="tq" value="${esc(cv.tq)}" placeholder="חיפוש מתאמן…" aria-label="חיפוש מתאמן"></label><div class="chips">${f.map(([k,l,n])=>`<button class="chip${cv.tf===k?" on":""}" data-act="tf" aria-pressed="${cv.tf===k}" data-arg="${k}">${l}${n&&k!=="all"?` · ${n}`:""}</button>`).join("")}</div></div>
 <div class="c4-tg" id="trGrid">${trFiltered().map(trCard).join("")||`<p class="s13 m40">${trainees.length?"לא נמצאו מתאמנים.":"עוד אין מתאמנים. הוסף את הראשון."}</p>`}</div>`};
IN.tq=v=>{cv.tq=v;const g=document.getElementById("trGrid");if(g)g.innerHTML=trFiltered().map(trCard).join("")||`<p class="s13 m40">לא נמצאו מתאמנים.</p>`};

/* ---------- trainee page ---------- */
const T4=[["ov","סקירה"],["plan","תוכנית"],["nut","תזונה"],["chat","הודעות ותשלום"]];
V.ctrainee=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 if(tv.email!==arg){const k=ttab;openTrainee(arg).then(()=>{});ttab=k;return`<p class="s13 m40">טוען…</p>`}
 if(!T4.some(x=>x[0]===ttab))ttab="ov";
 const dk=isDesk(),p=tv.data?.plan,nm=unreadOf(t);
 const sub=[p?.validUntil?`תוכנית עד ${dmy(p.validUntil)}`:"",p?.weightGoal?`יעד ${p.weightGoal} קילו`:"",tagGoal(t)].filter(Boolean).join(" · ")||(t.username||store.usernameOf(t.email)||"");
 const who=`<div class="c4-who">${dk?"":`<button class="ib" data-act="go" data-arg="trainees" aria-label="חזרה">${ic("right")}</button>`}${face86(t)}<div><b>${esc(t.name)}</b><small>${esc(sub)}</small></div>${dk?"":`<button class="mini" data-act="drawer">פרטים</button>`}</div>`;
 const tabs=`<div class="c4-tabs" role="tablist">${T4.map(([k,l])=>`<button role="tab" aria-selected="${ttab===k}" class="${ttab===k?"on":""}" data-act="ttab" data-arg="${k}">${l}${k==="chat"&&nm?`<span class="n">${nm}</span>`:""}</button>`).join("")}</div>`;
 const top=`${dk?`<button class="c4-crumb" data-act="go" data-arg="trainees">${ic("right")} המתאמנים</button>`:""}<div class="c4-top">${who}${tabs}</div>`;
 let body;
 if(tv.status==="loading")body=`<p class="s13 m40 mt24">טוען…</p>`;
 else if(tv.status==="pending")body=`<div class="card p16 mt16"><b class="s14">${esc(fname(t.name))} עוד לא התחבר</b><p class="s12 m40 mt4">כשייכנס לאפליקציה עם שם המשתמש והסיסמה שקיבל, יופיעו כאן האימונים, התזונה וההודעות שלו.</p></div>`;
 else if(tv.status==="error")body=`<p class="s13 red mt24">לא הצלחנו לטעון את הנתונים של המתאמן.</p>`;
 else body=({ov:tOv,plan:tPlan,nut:tNut,chat:tChat}[ttab])(t);
 return top+body+(dk?`<button class="c4-pull" data-act="drawer">${ic("left")} פרטי ${esc(fname(t.name))}</button>`:"")+(cv.drawer?drawerHtml(t):"")};
function drawerHtml(t){const un=t.username||store.usernameOf(t.email);
 return`<div class="c4-dim" data-act="drawer"></div><aside class="c4-drw" aria-label="פרטי המתאמן"><div class="row"><b class="s15">פרטי מתאמן</b><button class="ib" data-act="drawer" aria-label="סגור">${ic("xx")}</button></div>
 <div class="c4-dh">${avatar(t,"r")}<b>${esc(t.name)}</b><small dir="ltr">${esc(un||t.email)}</small></div>
 <div class="c4-dc">${t.phone?`<a class="mini" href="https://wa.me/${waNum(t.phone)}" target="_blank" rel="noopener">${ic("msg")} וואטסאפ</a><a class="mini" href="tel:${esc(t.phone)}">${ic("phone")} חיוג</a>`:""}</div>
 <div class="card p16 mt12"><div class="crm-kv"><span>טלפון</span><b dir="ltr">${esc(t.phone||"—")}</b></div><div class="crm-kv"><span>מתאמן מאז</span><b>${t.created?new Date(t.created).toLocaleDateString(LOC):"—"}</b></div><div class="crm-kv"><span>מטרה</span><b>${esc(tagGoal(t)||"—")}</b></div><div class="crm-kv"><span>תשלום</span><b>${t.payment?.amount?nis(t.payment.amount)+" לחודש":"—"}</b></div></div>
 <label class="auth-l mt12">יעד<input id="tGoal" class="field sm" value="${esc(t.goal||"")}" placeholder="למשל: ירידה ל-62 ק״ג עד מרץ"></label>
 <label class="auth-l mt12">הערות שלי · רק אני רואה<textarea id="tNotes" class="field sm crm-ta" placeholder="פציעות, העדפות, מה סוכם בשיחה…">${esc(t.notes||"")}</textarea></label>
 <button class="btn2 mt8" data-act="saveTrNotes">שמור</button><button class="ghost mt8 danger" data-act="rmTrainee" data-arg="${esc(t.email)}">הסר מתאמן</button></aside>`}

function tOv(t){const{workouts=[],weights=[]}=tv.data,p=tv.data.plan,pl=plannedDays(p),wk=weekCount(workouts),m=dayISO().slice(0,7),mon=workouts.filter(w=>w.date.slice(0,7)===m).length;
 const w0=weights[weights.length-1],w1=weights[0],dKg=w0&&w1?Math.round((w1.kg-w0.kg)*10)/10:null,al=sortAl(alertsFor(t));
 return`<div class="c4-ovg mt16"><div class="stack">${al.length?`<div class="card c4-p"><h3>דורש טיפול</h3>${al.map(a=>`<p class="c4-al ${a.lvl}"><i></i>${esc(a.txt)}</p>`).join("")}</div>`:""}
 <div class="kpis c4-k">${[[w1?KILO(w1.kg):"—","משקל נוכחי"],[dKg===null?"—":`<bdi>${dKg>0?"+":""}${dKg}</bdi>`,"ק״ג מההתחלה"],[`${wk}${pl?"/"+pl:""}`,"אימונים השבוע"],[mon,"אימונים החודש"]].map(([v,l])=>`<div class="card kpi"><p>${l}</p><div class="v">${v}</div></div>`).join("")}</div>
 <div class="card c4-p"><h3>אימונים אחרונים</h3>${workouts.slice(0,6).map(w=>`<div class="act-i"><span class="ico">${ic("dumb")}</span><div><b>${esc(w.program_name)}</b><small>${hebDate(w.date)}</small></div><time>${w.duration_minutes||0} דק׳${w.rpe?` · מאמץ ${w.rpe}/5`:""}</time></div>`).join("")||`<p class="s13 m40">עוד לא הושלם אימון.</p>`}</div></div>
 <div class="stack"><div class="card c4-p"><h3>משקל</h3>${weights.slice(0,6).map(w=>`<div class="crm-kv"><span>${hebDate(w.date)}</span><b>${KILO(w.kg)}</b></div>`).join("")||`<p class="s13 m40">אין שקילות.</p>`}</div>
 ${(tv.data.measures||[]).length?`<div class="card c4-p"><h3>מדדי גוף</h3>${(()=>{const l=tv.data.measures[0];return MEAS.filter(([k])=>l[k]!=null).map(([k,lb,u])=>`<div class="crm-kv"><span>${lb}</span><b><bdi>${l[k]}</bdi> ${u}</b></div>`).join("")})()}<p class="s12 m40 mt8">נמדד ${hebDate(tv.data.measures[0].date)}</p></div>`:""}
 ${t.notes?`<div class="card c4-p"><h3>הערות שלי</h3><p class="s13" style="line-height:1.6;white-space:pre-line">${esc(t.notes)}</p></div>`:""}</div></div>`}

/* ---------- plan editor (trainee plan and plan templates share it) ---------- */
function pedSync(){if(!ped?.plan)return;const p=ped.plan,g=id=>document.getElementById(id),w=p.workouts[p.cycle[ped.wi]];
 if(w){if(g("pe_wn"))w.name=g("pe_wn").value.trim()||w.name;
  w.exercises.forEach((e,i)=>{const s=g("pe_s"+i),r=g("pe_r"+i),tt=g("pe_t"+i),n=g("pe_n"+i),u=g("pe_u"+i),kg=g("pe_kg"+i);
   if(s)e.sets=Math.max(1,Math.min(10,parseInt(s.value)||e.sets));if(r){e.repsLabel=r.value.trim()||e.repsLabel;e.reps=parseInt(e.repsLabel)||e.reps}
   if(tt){const v=parseInt(tt.value);if(v){e.rest=v;e.restLabel=v+" שנ׳"}}if(n)e.note=n.value.trim();if(u)e.guide=u.value.trim();if(kg&&kg.value!==""){const v=parseFloat(kg.value);if(!isNaN(v)&&e.weight!=="bw")e.weight=v}})}
 if(g("pe_until"))p.validUntil=g("pe_until").value||"";if(g("pe_goalkg"))p.weightGoal=parseFloat(g("pe_goalkg").value)||0;if(g("pe_note"))p.note=g("pe_note").value.trim();if(g("pe_ol39"))p.overload=g("pe_ol39").checked;
 if(g("pe_name")){p.label=g("pe_name").value.trim()||p.label;ped.name=p.label}if(g("pe_tgoal"))ped.goal=g("pe_tgoal").value;if(g("pe_level"))ped.level=g("pe_level").value}
function blankPlan(label){return{cycle:["g1"],workouts:{g1:{key:"g1",letter:"א",name:"אימון א",days:[0],exercises:[]}},label:label||"תוכנית אישית",created:new Date().toISOString()}}
function genPlan(days,goal){const g={loss:"fat",tone:"fat",mass:"muscle",fit:"muscle",rehab:"muscle"}[goal]||"muscle";const p=buildPlan({days,goal:g,place:"gym",type:"weights"},byName);p.goal=g;return ensureDays(p)}
function exRow(e,i,full){const op=ped.open===i,bw=e.weight==="bw";
 const base=`<span class="c4-ord"><button type="button" data-pe-drag="${i}" aria-label="גרירת תרגיל, ניתן להשתמש בחצים במקלדת" style="touch-action:none;cursor:grab;min-width:44px;min-height:44px;font-size:24px;background:transparent;border:0;color:inherit">⠿</button></span>
 <span class="c4-exn"><b>${esc(e.name)}</b><small>${esc(e.muscles||catOf(e))}</small></span>
 <label class="c4-f"><span>סטים</span><input id="pe_s${i}" class="field" inputmode="numeric" value="${e.sets}"></label><label class="c4-f"><span>חזרות</span><input id="pe_r${i}" class="field" dir="ltr" value="${esc(e.repsLabel||e.reps)}"></label><label class="c4-f"><span>מנוחה (שנ׳)</span><input id="pe_t${i}" class="field" inputmode="numeric" value="${e.rest||90}"></label>`;
 if(full)return`<div class="c4-ex full">${base}<label class="c4-f w"><span>הערה למתאמן</span><input id="pe_n${i}" class="field sm" value="${esc(e.note||"")}" placeholder="הערה למתאמן"></label><label class="c4-f w"><span>קישור למדריך</span><input id="pe_u${i}" class="field sm" dir="ltr" value="${esc(e.guide||"")}" placeholder="https://"></label><button class="crm-x" data-act="peDel" data-arg="${i}" aria-label="הסר את ${esc(e.name)}">×</button></div>`;
 return`<div class="c4-ex${op?" open":""}">${base}<button class="c4-pen" data-act="peOpen" data-arg="${i}" aria-label="${op?"סגור":"ערוך"} את ${esc(e.name)}">${ic(op?"xx":"pen")}</button>
 ${op?`<div class="c4-exx"><label class="c4-f w"><span>הערה למתאמן</span><input id="pe_n${i}" class="field sm" value="${esc(e.note||"")}" placeholder="למשל: 3 שניות בירידה"></label><label class="c4-f w"><span>קישור למדריך</span><input id="pe_u${i}" class="field sm" dir="ltr" value="${esc(e.guide||"")}" placeholder="https://youtube.com/..."></label>
 ${bw?"":`<label class="c4-f"><span>משקל התחלתי</span><input id="pe_kg${i}" class="field" inputmode="decimal" dir="ltr" value="${+e.weight||""}" placeholder="קילו"></label>`}<span class="c4-exb"><button class="btn2" data-act="peSwap" data-arg="${i}">החלף תרגיל</button><button class="btn2 danger" data-act="peDel" data-arg="${i}">מחק</button></span></div>`:""}</div>`}
function wTabs(){const p=ped.plan;return`<div class="c4-wt">${p.cycle.map((k,i)=>{const w=p.workouts[k];return`<button class="${i===ped.wi?"on":""}" data-act="peW" aria-pressed="${i===ped.wi}" data-arg="${i}"><b>אימון ${w.letter} · ${esc(w.name)}</b><small>${w.exercises.length} תרגילים${(w.days||[]).length?" · "+w.days.map(d=>DOW[d]+"׳").join(" "):""}</small></button>`}).join("")}${p.cycle.length<6?`<button class="c4-wadd" data-act="peWAdd">+ אימון</button>`:""}</div>`}
function wBody(full){const p=ped.plan,w=p.workouts[p.cycle[ped.wi]];
 return`<div class="c4-wh"><input id="pe_wn" class="field sm" value="${esc(w.name)}" aria-label="שם האימון"><div class="chips">${DOW.map((d,j)=>`<button class="chip sm${(w.days||[]).includes(j)?" on":""}" data-act="peDay" data-arg="${j}" aria-pressed="${(w.days||[]).includes(j)}">${d}</button>`).join("")}</div>${p.cycle.length>1?`<button class="ghost c4-wdel" data-act="peWDel">מחק אימון</button>`:""}</div>
 ${full?`<div class="c4-exh"><span></span><span>תרגיל</span><span>סטים</span><span>חזרות</span><span>מנוחה</span><span>הערה למתאמן</span><span>מדריך</span><span></span></div>`:""}<div class="c4-exl${full?" full":""}">${w.exercises.map((e,i)=>exRow(e,i,full)).join("")||`<p class="s13 m40 p16">עוד אין תרגילים באימון הזה.</p>`}</div>
 <button class="addman mt8" data-act="pePick">${ic("plus")} הוסף תרגיל מהמאגר</button>`}
function libList(){const q=cv.libQ.trim(),own=allEx().filter(e=>(cv.libCat==="all"||catOf(e)===cv.libCat)&&(!q||e.name.includes(q)||(e.en||"").toLowerCase().includes(q.toLowerCase()))).slice(0,60),hv=new Set(own.map(e=>e.name)),l=[...own,...xlSearch76(q,e=>!hv.has(e.name)&&(cv.libCat==="all"||catOf(e)===cv.libCat),60)].slice(0,60);
 const hint=q?(XL76.rows?`<p class="s12 m40 mt8">כולל המאגר המלא · ${XL76.rows.length.toLocaleString("en-US")} תרגילים</p>`:XL76.err?"":`<p class="s12 m40 mt8">טוען את המאגר המלא…</p>`):`<p class="s12 m40 mt8">הקלידו שם תרגיל כדי לחפש גם במאגר המלא.</p>`;
 return hint+l.map(e=>`<button class="c4-li" data-act="peAdd" data-arg="${esc(e.name)}"><span><b>${esc(e.name)}</b><small>${esc(catOf(e))}${e.home?" · בבית":""}</small></span><i>+</i></button>`).join("")||`<p class="s13 m40">לא נמצאו תרגילים.</p>`}
IN.lq=v=>{if(v.trim())xload76();cv.libQ=v;const e=document.getElementById("libList");if(e)e.innerHTML=libList()};
function planStart(ctx){const tp=S.tplPlans||[];
 return`<div class="card p16 mt16"><h3>${ctx==="tr"?"עוד אין תוכנית":"תבנית חדשה"}</h3><p class="s13 m40 mt4">איך מתחילים?</p>
 <div class="c4-opts mt12"><button class="c4-op" data-act="peBlank"><b>תוכנית ריקה</b><small>בונים כל אימון בעצמך</small></button>${[2,3,4].map(n=>`<button class="c4-op" data-act="peGen" data-arg="${n}"><b>תבנית מוכנה · ${n} ימים</b><small>נקודת התחלה שאפשר לשנות</small></button>`).join("")}
 ${ctx==="tr"?tp.map(x=>`<button class="c4-op on" data-act="peTpl" data-arg="${esc(x.id)}"><b>${esc(x.name)}</b><small>מהתבניות שלך · ${x.plan.cycle.length} ימים</small></button>`).join(""):""}</div></div>`}
function tPlan(t){const dk=isDesk();
 if(!ped||ped.kind!=="tr"||ped.email!==t.email){const p=tv.data.plan;ped={kind:"tr",email:t.email,plan:p?ensureDays(JSON.parse(JSON.stringify(p))):null,wi:0,open:null}}
 if(!ped.plan)return planStart("tr");ped.wi=Math.min(ped.wi,ped.plan.cycle.length-1);const p=ped.plan,sent=tv.data.plan?.updated;
 const meta=`<div class="card c4-meta"><label class="c4-f"><span>בתוקף עד</span><input id="pe_until" class="field sm" type="date" value="${esc(p.validUntil||"")}"></label><label class="c4-f"><span>יעד משקל (קילו)</span><input id="pe_goalkg" class="field sm" inputmode="decimal" dir="ltr" value="${esc(p.weightGoal||"")}" placeholder="לא חובה"></label><label class="c4-f w ol39-t"><span>הצעת העלאת משקל למתאמן<small class="m40" style="display:block">כשכל הסטים בטווח העליון פעמיים ברצף</small></span><input type="checkbox" id="pe_ol39"${p.overload===false?"":" checked"}></label><label class="c4-f w"><span>הערה כללית · מופיעה ל${esc(fname(t.name))} בדף הבית</span><input id="pe_note" class="field sm" value="${esc(p.note||"")}" placeholder="למשל: השבוע מעלים משקל בסקוואט"></label>
 <div class="c4-ma"><span class="s12 m40">${sent?"נשלחה "+ago(sent):"עוד לא נשלחה"}</span><button class="btn2" data-act="peSaveTpl">שמור כתבנית</button><button class="btn" data-act="peSend">${ic("send")} שלח ל${esc(fname(t.name))}</button></div></div>`;
 const lib=dk?`<aside class="c4-lib"><b class="s14">מאגר תרגילים</b><input class="field sm mt8" data-in="lq" value="${esc(cv.libQ)}" placeholder="חיפוש תרגיל…" aria-label="חיפוש תרגיל"><div class="chips mt8">${[["all","הכל"],...CATS.slice(0,11).map(c=>[c,c])].map(([k,l])=>`<button class="chip sm${cv.libCat===k?" on":""}" data-act="libCat" data-arg="${esc(k)}">${l}</button>`).join("")}</div><div id="libList" class="c4-lil mt8">${libList()}</div><button class="addman mt8" data-act="peNewEx">${ic("plus")} תרגיל חדש למאגר</button></aside>`:"";
 return meta+`<div class="c4-pl${dk?"":" ph"}">${wTabs()}<section class="card c4-wb">${wBody(dk)}</section>${lib}</div><button class="ghost mt8" data-act="peRedo">להתחיל תוכנית מחדש</button>`}

/* ---------- nutrition ---------- */
const MEAT=["עוף","הודו","בקר","בשר","שניצל","קציצ","טונה","סלמון","דג","המבורגר","כבד","פרגית","סטייק"],DAIRY=["יוגורט","קוטג","גבינ","חלב","לאבנה","שמנת","מעדן"];
function prefsOf(meals){const cnt={},cat={b:0,d:0,v:0};let n=0;
 (meals||[]).forEach(r=>(r.log||[]).forEach(l=>{n++;let m=0,d=0;l.items.forEach(i=>{const k=(i.name||"").trim();if(!k)return;cnt[k]=(cnt[k]||0)+1;if(MEAT.some(w=>k.includes(w)))m=1;else if(DAIRY.some(w=>k.includes(w)))d=1});if(m)cat.b++;else if(d)cat.d++;else cat.v++}));
 const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);return{n,cat,top}}
function wkDays(off){const s=weekStart();s.setDate(s.getDate()+7*off);return[...Array(7)].map((_,i)=>{const d=new Date(s);d.setDate(s.getDate()+i);return d})}
function tNut(t){const d=tv.data,menu=d.menu,meals=d.meals||[],dk=isDesk(),day=cv.nday||dayISO(),rec=meals.find(r=>r.id===day),logs=(rec?.log||[]).slice().sort((a,b)=>a.time<b.time?-1:1);
 const eaten=logs.reduce((a,l)=>a+logKcal(l),0),tgt=+menu?.kcal||0,pr=prefsOf(meals),fn=fname(t.name);
 const strip=`<div class="c4-days"><button class="ib" data-act="nWk" data-arg="-1" aria-label="שבוע קודם">${ic("right")}</button>${wkDays(cv.nwk).map((x,i)=>{const id=dayISO(x),has=meals.some(r=>r.id===id&&(r.log||[]).length),fut=x>new Date();return`<button class="${id===day?"on":""}${isToday(x)?" t":""}" data-act="nDay" data-arg="${id}"${fut?" disabled":""}><small>${DOW[i]}׳</small><b>${x.getDate()}</b><i class="${has?"g":""}"></i></button>`}).join("")}<button class="ib" data-act="nWk" data-arg="1" aria-label="שבוע הבא"${cv.nwk>=0?" disabled":""}>${ic("left")}</button></div>`;
 const btns=`<div class="c4-ha">${menu?`<button class="btn2" data-act="menuEdit">${ic("pen")} עריכת תפריט</button>`:""}<button class="btn" data-act="menuNew">${ic("plus")} תפריט חדש</button></div>`;
 const main=`<div class="card c4-p"><div class="c4-ph"><h3>מה ${esc(fn)} אכלה · ${new Date(day).toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})}</h3>${menu?`<span class="s12 m40">${esc(menu.name||"התפריט")} · ${(+menu.kcal||0).toLocaleString("en-US")} קל׳</span>`:""}</div>
 <div class="c4-big"><b>${eaten.toLocaleString("en-US")}</b><span>${tgt?`מתוך ${tgt.toLocaleString("en-US")} קל׳`:"קל׳"}</span></div>${tgt?`<div class="c4-prog"><i style="width:${Math.min(100,Math.round(100*eaten/tgt))}%" class="${eaten>tgt*1.15?"r":""}"></i></div>`:""}
 <div class="c4-mac">${[[logs.length+(menu?.meals?.length?"/"+menu.meals.length:""),"ארוחות"],[menu?.protein?menu.protein+" גר׳":"—","יעד חלבון"]].map(([v,l])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
 ${logs.map(l=>`<div class="c4-log"><div class="row"><b>${esc(MEAL_T[l.type]||"ארוחה")}</b><span class="s12 m40" dir="ltr">${hhmm(l.time)} · ${logKcal(l)} קל׳</span></div>${l.items.map(i=>`<div class="row s13"><span>${esc(i.name)} <span class="m40">${i.g?i.g+" גר׳":""}</span></span><span class="m40">${i.kcal||0}</span></div>`).join("")}</div>`).join("")||`<p class="s13 m40 mt12">${esc(fn)} לא תיעדה ארוחות ביום הזה.</p>`}</div>`;
 const tot=pr.cat.b+pr.cat.d+pr.cat.v,pc=v=>tot?Math.round(100*v/tot):0;
 const pref=`<div class="card c4-p"><div class="c4-ph"><h3>מה ${esc(fn)} אוהבת</h3>${pr.n?`<span class="badge l">לפי ${pr.n} ארוחות</span>`:""}</div>${pr.n?`<p class="s12 m40">מתעדכן לבד מכל ארוחה שהיא מתעדת</p>
 ${[["בשרי / דגים",pr.cat.b,"r"],["חלבי",pr.cat.d,""],["אחר",pr.cat.v,""]].map(([l,v,c])=>`<div class="c4-bar"><b>${l}</b><i><i style="width:${pc(v)}%" class="${c}"></i></i><span>${pc(v)}%</span></div>`).join("")}
 <p class="lb2 mt12">אוכלת הכי הרבה</p><div class="c4-fc">${pr.top.slice(0,8).map(([k,v])=>`<span>${esc(k)} <small>×${v}</small></span>`).join("")}</div>
 <button class="btn mt12" data-act="menuPref">${ic("plus")} בנה תפריט לפי ההעדפות</button>`:`<p class="s13 m40">כש${esc(fn)} תתעד ארוחות, נראה כאן מה היא אוכלת הכי הרבה.</p>`}</div>`;
 return`<div class="c4-nh mt16">${strip}${btns}</div><div class="c4-ng mt12">${main}<div class="stack">${pref}</div></div>`}

/* ---------- menu editor (trainee menu and menu templates share it) ---------- */
const MEAL_NAMES=[["ארוחת בוקר","08:00"],["ביניים","11:00"],["צהריים","13:30"],["ביניים","16:30"],["ערב","19:30"]];
function normMenu(m){m=JSON.parse(JSON.stringify(m||{}));m.meals=(m.meals||[]).map(x=>({name:x.name||"ארוחה",time:x.time||"",list:x.list||String(x.items||"").split("\n").filter(Boolean).map(s=>{const[n,g]=s.split("·").map(z=>z.trim());return{name:n,g:parseInt(g)||"",kcal:""}}),kcal:x.kcal}));
 m.meals.forEach(x=>{if(x.list.length&&x.list.every(i=>!i.kcal)&&x.kcal){x.list[0].kcal=x.kcal}});return m}
function blankMenu(){return{name:"תפריט חדש",kcal:1800,protein:120,carbs:180,fat:55,meals:MEAL_NAMES.filter((_,i)=>i!==3).map(([n,t])=>({name:n,time:t,list:[]}))}}
function medSync(){if(!med?.menu)return;const m=med.menu,g=id=>document.getElementById(id);
 [["kcal","me_kcal"],["protein","me_pro"],["carbs","me_carb"],["fat","me_fat"]].forEach(([k,id])=>{if(g(id))m[k]=parseInt(g(id).value)||0});if(g("me_name"))m.name=g("me_name").value.trim()||m.name;if(g("me_goal"))m.goal=g("me_goal").value;
 m.meals.forEach((x,i)=>{if(g(`me_t${i}`))x.time=g(`me_t${i}`).value;if(g(`me_mn${i}`))x.name=g(`me_mn${i}`).value.trim()||x.name;x.list.forEach((it,j)=>{const n=g(`me_n${i}_${j}`),gr=g(`me_g${i}_${j}`),k=g(`me_k${i}_${j}`);if(n)it.name=n.value.trim();if(gr)it.g=parseInt(gr.value)||"";if(k)it.kcal=parseInt(k.value)||""})})}
function menuEditor(){const m=med.menu,tot=sumMenu(m),tg=+m.kcal||0,sug=med.prefs||[];
 const tgt=`<div class="c4-tgt"><label><span>קלוריות</span><input id="me_kcal" class="field" inputmode="numeric" value="${m.kcal||""}"><i><i style="width:${tg?Math.min(100,Math.round(100*tot/tg)):0}%" class="${tg&&tot>tg*1.05?"r":""}"></i></i><small>בתפריט: <bdi>${tot.toLocaleString("en-US")}</bdi></small></label><label><span>חלבון (גר׳)</span><input id="me_pro" class="field" inputmode="numeric" value="${m.protein||""}"></label></div>`;
 const meals=m.meals.map((x,i)=>{const op=med.open===i,k=mealKcal(x);
  if(!op)return`<div class="c4-ml"><div class="c4-mlh"><b>${esc(x.name)}</b>${x.time?`<span class="c4-tm" dir="ltr">${esc(x.time)}</span>`:""}<span class="k">${k} קל׳</span><button class="c4-pen" data-act="meOpen" data-arg="${i}" aria-label="ערוך את ${esc(x.name)}">${ic("pen")}</button></div><p class="s12 m40">${x.list.length?esc(x.list.map(it=>`${it.name}${it.g?" "+it.g+" גר׳":""}`).join(" · ")):"עוד אין מוצרים"}</p></div>`;
  return`<div class="c4-ml open"><div class="c4-mlh"><input id="me_mn${i}" class="field sm" value="${esc(x.name)}" aria-label="שם הארוחה" style="max-width:180px"><input id="me_t${i}" class="field sm c4-tm" type="time" value="${esc(x.time||"")}" aria-label="שעה"><span class="k">${k} קל׳</span><button class="c4-pen" data-act="meOpen" data-arg="${i}" aria-label="סגור">${ic("xx")}</button></div>
  <div class="c4-ih"><span>מוצר</span><span>גרם</span><span>קל׳</span><span></span></div>${x.list.map((it,j)=>`<div class="c4-it"><input id="me_n${i}_${j}" class="field sm" list="foodList" value="${esc(it.name)}" placeholder="מוצר" data-mi="${i}:${j}"><input id="me_g${i}_${j}" class="field sm" inputmode="numeric" value="${it.g}" placeholder="גר׳" data-mi="${i}:${j}"><input id="me_k${i}_${j}" class="field sm" inputmode="numeric" value="${it.kcal}" placeholder="קל׳"><button class="crm-x" data-act="meDelI" data-arg="${i}:${j}" aria-label="הסר מוצר">×</button></div>`).join("")}
  <div class="row mt8"><button class="c4-lnk" data-act="meAddI" data-arg="${i}">+ מוצר</button><button class="c4-lnk m40" data-act="meDelM" data-arg="${i}">מחק ארוחה</button></div>
  ${sug.length?`<p class="lb2 mt8">מתאים ל${esc(med.fn||"")}</p><div class="c4-sg">${sug.filter(s=>!x.list.some(it=>it.name===s)).slice(0,6).map(s=>`<button data-act="meSug" data-arg="${i}|${esc(s)}">+ ${esc(s)}</button>`).join("")}</div>`:""}</div>`}).join("");
 return tgt+`<div class="stack mt12">${meals}</div><button class="addman mt8" data-act="meAddM">${ic("plus")} ארוחה</button><datalist id="foodList">${FOODS.map(f=>`<option value="${esc(f[0])}">`).join("")}</datalist>`}
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset?.mi||!med)return;const[i,j]=t.dataset.mi.split(":").map(Number),n=document.getElementById(`me_n${i}_${j}`),g=document.getElementById(`me_g${i}_${j}`),k=document.getElementById(`me_k${i}_${j}`);
 const v=kcalOf(n?.value,g?.value);if(v!==null&&k){k.value=v}});
function menuModal(){const tr=med.kind==="tr";
 return`<div class="c4-mh"><h3>${med.isNew?"תפריט חדש":"עריכת תפריט"}${tr?" ל"+esc(med.fn):""}</h3><button class="ib" data-act="close" aria-label="סגור">${ic("xx")}</button></div>
 ${med.fromPrefs?`<p class="c4-note">נבנה לפי מה ש${esc(med.fn)} אוכלת הכי הרבה. אפשר לשנות הכל.</p>`:""}
 <label class="auth-l mt8">שם התפריט<input id="me_name" class="field sm" value="${esc(med.menu.name||"")}"></label><div class="mt12">${menuEditor()}</div>
 <div class="c4-mf"><button class="btn2" data-act="meSaveTpl">שמור כתבנית</button><button class="btn" data-act="meSend">${ic("send")} שמור ושלח ל${esc(med.fn)}</button></div>`}

/* ---------- messages and payment ---------- */
function thread(t){const d=tv.data,a=(d.messages||[]).map(m=>({...m,from:"t"})),b=(d.chat?.msgs||[]).map(m=>({...m,from:"c"}));return[...a,...b].sort((x,y)=>x.date<y.date?-1:1)}
function bubble(m,t){const time=`${hhmm(m.date)}`;
 if(m.kind==="pay")return`<div class="c4-pc${m.paid?" ok":""}"><small>בקשת תשלום${m.label?" · "+esc(m.label):""}</small><b>${nis(m.amount)}</b><span>${m.due?"עד "+new Date(m.due).toLocaleDateString(LOC):""}</span><em>${m.paid?"שולם ✓":`${esc(fname(t.name))} רואה כפתור "שילמתי"`}</em></div>`;
 return`<div class="c4-b ${m.from==="c"?"me":""}">${m.ctx&&m.from==="t"?`<small class="c4-ctx">${esc(m.ctx)}</small>`:""}${esc(m.text)}<small>${time}${m.from==="c"?" · ✓":""}</small></div>`}
function tChat(t){const dk=isDesk(),th=thread(t),p=t.payment||{};let last="";
 const items=th.map(m=>{const dd=dayISO(new Date(m.date)),sep=dd!==last?`<div class="c4-sep">${dd===dayISO()?"היום":daysBetween(dd,dayISO())===1?"אתמול":new Date(m.date).toLocaleDateString(LOC,{day:"numeric",month:"long"})}</div>`:"";last=dd;return sep+bubble(m,t)}).join("");
 const chat=`<div class="card c4-chat"><div class="c4-ph"><h3>צ׳אט עם ${esc(fname(t.name))}</h3>${t.phone?`<a class="mini" href="https://wa.me/${waNum(t.phone)}" target="_blank" rel="noopener">${ic("msg")} וואטסאפ</a>`:""}</div>
 <div class="c4-th" id="chatTh">${items||`<p class="s13 m40" style="text-align:center;padding:30px 0">עוד אין הודעות. כתוב ל${esc(fname(t.name))} את ההודעה הראשונה.</p>`}</div>
 <div class="c4-qr">${["כל הכבוד על השבוע! 💪","איך הרגיש האימון?","אל תשכח/י לשקול מחר","קיבלתי, תודה!"].map(q=>`<button data-act="chatQ" data-arg="${esc(q)}">${esc(q)}</button>`).join("")}</div>
 <div class="c4-in"><button class="mini" data-act="payReq">₪ בקשת תשלום</button><input id="chatIn" class="field sm" placeholder="כתוב ל${esc(fname(t.name))}…" aria-label="הודעה" enterkeyhint="send"><button class="ib red" data-act="chatSend" aria-label="שלח">${ic("send")}</button></div></div>`;
 const pays=(t.payments||[]).slice().reverse();
 const side=`<div class="stack"><div class="card c4-p"><div class="c4-ph"><h3>היסטוריית תשלומים</h3><span class="s12 m40">סה״כ ${nis(pays.reduce((a,x)=>a+(+x.amount||0),0))}</span></div>${payState(t)?`<p class="mt4"><span class="crm-tag ${payState(t).cls}">${payState(t).txt}</span> <span class="s12 m40">${p.paidUntil?"שולם עד "+new Date(p.paidUntil).toLocaleDateString(LOC):""}</span></p>`:""}
 ${pays.map(x=>`<div class="crm-kv"><span>${new Date(x.date).toLocaleDateString(LOC,{month:"long",year:"numeric"})}<small class="m40"> · ${dmy(x.date)}</small></span><span class="crm-tag ok">${nis(x.amount)}</span></div>`).join("")||`<p class="s13 m40">עוד אין תשלומים.</p>`}
 <button class="btn mt12" data-act="markPaid4">התקבל תשלום לחודש נוסף</button></div>
 <div class="card c4-p"><h3>הגדרות תשלום</h3><div class="grid2 mt8"><label class="c4-f"><span>מחיר לחודש (₪)</span><input id="payAmt" class="field sm" inputmode="numeric" value="${p.amount||""}" placeholder="600"></label><label class="c4-f"><span>שולם עד</span><input id="payUntil" class="field sm" type="date" value="${esc(p.paidUntil||"")}"></label></div>
 <label class="c4-tg2"><input type="checkbox" id="payRem"${p.remind!==false?" checked":""}><span>תזכורת ל${esc(fname(t.name))} 3 ימים לפני</span></label><label class="c4-tg2"><input type="checkbox" id="payShow"${t.payShow!==false?" checked":""}><span>הצג ל${esc(fname(t.name))} את המחיר ואת תאריך התשלום</span></label><button class="btn2 mt8" data-act="savePay4">שמור</button></div></div>`;
 return`<div class="c4-cg mt16">${chat}${side}</div>`}
function payReqModal(){const t=curT(),p=t?.payment||{},d=new Date();d.setDate(d.getDate()+7);
 return`<h3>בקשת תשלום</h3><p class="s12 m40 mt4">תופיע ל${esc(fname(t?.name))} בצ׳אט, עם כפתור "שילמתי".</p><div class="grid2 mt12"><label class="c4-f"><span>סכום (₪)</span><input id="prAmt" class="field sm" inputmode="numeric" value="${p.amount||""}"></label><label class="c4-f"><span>עד תאריך</span><input id="prDue" class="field sm" type="date" value="${dayISO(d)}"></label></div>
 <label class="c4-f mt12"><span>על מה</span><input id="prLbl" class="field sm" value="${new Date().toLocaleDateString(LOC,{month:"long"})}"></label><button class="btn mt16" data-act="payReqSend">שלח בקשה</button><button class="ghost" data-act="close">ביטול</button>`}

/* ---------- messages page ---------- */
V.messages=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const rows=trainees.filter(t=>t.traineeUid).map(t=>{const d=trData(t),ms=[...(d?.messages||[]).map(m=>({...m,f:"t"})),...(d?.chat?.msgs||[]).map(m=>({...m,f:"c"}))].sort((a,b)=>a.date<b.date?1:-1);return{t,last:ms[0],n:unreadOf(t)}}).sort((a,b)=>(b.last?.date||"")>(a.last?.date||"")?1:-1);
 return c4head("הודעות",unreadTotal()?`${unreadTotal()} הודעות חדשות`:"אין הודעות חדשות")+`<div class="card mt16">${rows.map(r=>`<button class="c4-msg${r.n?" new":""}" data-act="go" data-arg="chat:${esc(r.t.email)}">${avatar(r.t,r.n?"r":"")}<span><b>${esc(r.t.name)}${r.last?`<time>${ago(r.last.date)}</time>`:""}</b><small>${r.last?(r.last.f==="c"?"אתה: ":"")+esc(r.last.kind==="pay"?"בקשת תשלום":r.last.text):"עוד אין הודעות"}</small></span>${r.n?`<span class="badge">${r.n}</span>`:""}</button>`).join("")||`<p class="s13 m40 p16">עוד אין מתאמנים מחוברים.</p>`}</div>`};

/* ---------- plans library ---------- */
const tplUsers=id=>trainees.filter(t=>trData(t)?.plan?.tplId===id);
function plansRows(){const q=cv.pq.trim();return(S.tplPlans||[]).filter(x=>(!q||x.name.includes(q))&&(cv.pf==="all"||x.goal===cv.pf))}
V.plans=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),all=S.tplPlans||[],sel=ped?.draft&&ped.id===cv.psel?ped:all.find(x=>x.id===cv.psel);
 if(sel&&(!ped||ped.kind!=="tpl"||ped.id!==sel.id))ped={kind:"tpl",id:sel.id,plan:ensureDays(JSON.parse(JSON.stringify(sel.plan))),name:sel.name,goal:sel.goal,level:sel.level,wi:0,open:null};
 if(!sel&&ped?.kind==="tpl")ped=null;
 const head=c4head("תוכניות אימון",`${all.length} תוכניות · ${trainees.filter(t=>trData(t)?.plan?.tplId).length} מתאמנים משויכים`,`<button class="${dk?"btn dk-add":"ib red"}" data-act="tplNew" aria-label="תוכנית חדשה">${ic("plus")}${dk?" תוכנית חדשה":""}</button>`);
 const rows=plansRows();
 const table=`<div class="card c4-tbl"><table><thead><tr><th>תוכנית</th><th>מטרה</th><th>מתאמנים</th></tr></thead><tbody>${rows.map(x=>`<tr class="${x.id===cv.psel?"on":""}" data-act="pSel" data-arg="${esc(x.id)}" tabindex="0"><td><b>${esc(x.name)}</b><small>${x.plan.cycle.reduce((a,k)=>a+x.plan.workouts[k].exercises.length,0)} תרגילים · ${x.plan.cycle.length===1?"אימון אחד":x.plan.cycle.length+" אימונים"}${x.level?" · "+lvlLbl(x.level):""}</small></td><td>${x.goal?`<span class="crm-tag">${goalLbl(x.goal)}</span>`:"—"}</td><td>${avs(tplUsers(x.id),3)}</td></tr>`).join("")||`<tr><td colspan="3" class="m40">${all.length?"לא נמצאו תוכניות.":"עוד אין תבניות. צור תוכנית חדשה, או שמור תוכנית של מתאמן כתבנית."}</td></tr>`}</tbody></table></div>`;
 const filt=`<div class="c4-bar2"><label class="c4-srch">${ic("search")}<input data-in="plq" value="${esc(cv.pq)}" placeholder="חיפוש תוכנית…" aria-label="חיפוש תוכנית"></label><div class="chips">${[["all","הכל"],...GOALS].map(([k,l])=>`<button class="chip${cv.pf===k?" on":""}" data-act="pf" data-arg="${k}">${l}</button>`).join("")}</div></div>`;
 if(!sel)return head+filt+table;
 const n=tplUsers(sel.id).length;ped.wi=Math.min(ped.wi,ped.plan.cycle.length-1);
 const panel=`<section class="card c4-panel"><div class="c4-mh">${dk?"":`<button class="ib" data-act="pSel" data-arg="" aria-label="חזרה">${ic("right")}</button>`}<input id="pe_name" class="field c4-tt" value="${esc(ped.name||"")}" aria-label="שם התוכנית"><button class="ib" data-act="pSel" data-arg="" aria-label="${ped.draft?"ביטול":"סגור"}">${ic("xx")}</button></div>
 ${ped.draft?'<p class="s13 mt8" role="status">טיוטה · טרם נשמרה</p>':""}
 <div class="grid2 mt8"><label class="c4-f"><span>מטרה</span><select id="pe_tgoal" class="field sm"><option value="">—</option>${GOALS.map(([k,l])=>`<option value="${k}"${ped.goal===k?" selected":""}>${l}</option>`).join("")}</select></label><label class="c4-f"><span>רמה</span><select id="pe_level" class="field sm"><option value="">—</option>${LEVELS.map(([k,l])=>`<option value="${k}"${ped.level===k?" selected":""}>${l}</option>`).join("")}</select></label></div>
 <div class="mt12">${wTabs()}</div><div class="mt8">${wBody(false)}</div>
 <div class="c4-mf">${ped.draft?"" : '<button class="btn2" data-act="tplDup">שכפל</button>'}<button class="btn2" data-act="tplAssign">${ped.draft?"שמור ושייך למתאמן":"שייך למתאמן"}</button>${ped.draft?"" : '<button class="ghost danger" data-act="tplDel">מחק</button>'}<span style="flex:1"></span><button class="btn2" data-act="tplSave">שמור</button>${n?`<button class="btn" data-act="tplSaveUp">שמור ועדכן ל-${n}</button>`:""}</div></section>`;
 if(!dk)return head+panel;
 return head+filt+`<div class="c4-lp">${table}${panel}</div>`};
IN.plq=v=>{cv.pq=v;render();const i=document.querySelector('[data-in="plq"]');if(i){i.focus();i.setSelectionRange(v.length,v.length)}};

/* ---------- menus library ---------- */
const mtplUsers=id=>trainees.filter(t=>trData(t)?.menu?.tplId===id);
V.menus=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),all=S.tplMenus||[],sel=all.find(x=>x.id===cv.msel);
 if(sel&&(!med||med.kind!=="tpl"||med.id!==sel.id))med={kind:"tpl",id:sel.id,menu:normMenu(sel.menu),open:null};
 if(!sel&&med?.kind==="tpl")med=null;
 const head=c4head("תפריטים",`${all.length} תפריטים · ${trainees.filter(t=>trData(t)?.menu?.tplId).length} מתאמנים משויכים`,`<button class="${dk?"btn dk-add":"ib red"}" data-act="mtNew" aria-label="תפריט חדש">${ic("plus")}${dk?" תפריט חדש":""}</button>`);
 const q=cv.mq.trim(),rows=all.filter(x=>(!q||x.name.includes(q))&&(cv.mf==="all"||x.menu.goal===cv.mf));
 const table=`<div class="card c4-tbl"><table><thead><tr><th>תפריט</th><th>מטרה</th><th>מתאמנים</th></tr></thead><tbody>${rows.map(x=>`<tr class="${x.id===cv.msel?"on":""}" data-act="mSel" data-arg="${esc(x.id)}" tabindex="0"><td><b>${esc(x.name)}</b><small>${x.menu.meals.length} ארוחות · ${(+x.menu.kcal||0).toLocaleString("en-US")} קל׳</small></td><td>${x.menu.goal?`<span class="crm-tag">${goalLbl(x.menu.goal)}</span>`:"—"}</td><td>${mtplUsers(x.id).length?avs(mtplUsers(x.id),3):"0"}</td></tr>`).join("")||`<tr><td colspan="3" class="m40">${all.length?"לא נמצאו תפריטים.":"עוד אין תפריטים. צור תפריט חדש, או שמור תפריט של מתאמן כתבנית."}</td></tr>`}</tbody></table></div>`;
 const filt=`<div class="c4-bar2"><label class="c4-srch">${ic("search")}<input data-in="mq" value="${esc(cv.mq)}" placeholder="חיפוש תפריט…" aria-label="חיפוש תפריט"></label><div class="chips">${[["all","הכל"],...GOALS.slice(0,4)].map(([k,l])=>`<button class="chip${cv.mf===k?" on":""}" data-act="mf" data-arg="${k}">${l}</button>`).join("")}</div></div>`;
 if(!sel)return head+filt+table;
 const n=mtplUsers(sel.id).length;
 const panel=`<section class="card c4-panel"><div class="c4-mh">${dk?"":`<button class="ib" data-act="mSel" data-arg="" aria-label="חזרה">${ic("right")}</button>`}<input id="me_name" class="field c4-tt" value="${esc(med.menu.name||"")}" aria-label="שם התפריט"><button class="ib" data-act="mSel" data-arg="" aria-label="סגור">${ic("xx")}</button></div>
 <label class="c4-f mt8"><span>מטרה</span><select id="me_goal" class="field sm"><option value="">—</option>${GOALS.slice(0,4).map(([k,l])=>`<option value="${k}"${med.menu.goal===k?" selected":""}>${l}</option>`).join("")}</select></label>
 <div class="mt12">${menuEditor()}</div>
 <div class="c4-mf"><button class="btn2" data-act="mtDup">שכפל</button><button class="btn2" data-act="mtAssign">שייך למתאמן</button><button class="ghost danger" data-act="mtDel">מחק</button><span style="flex:1"></span><button class="btn2" data-act="mtSave">שמור</button>${n?`<button class="btn" data-act="mtSaveUp">שמור ועדכן ל-${n}</button>`:""}</div></section>`;
 if(!dk)return head+panel;
 return head+filt+`<div class="c4-lp">${table}${panel}</div>`};
IN.mq=v=>{cv.mq=v;render();const i=document.querySelector('[data-in="mq"]');if(i){i.focus();i.setSelectionRange(v.length,v.length)}};
function assignModal(){const list=trainees.filter(t=>t.traineeUid);
 return`<h3>שייך ${modal.kind==="plan"?"את התוכנית":"את התפריט"}</h3><p class="s12 m40 mt4">${modal.kind==="plan"?"התוכנית":"התפריט"} יישלח למתאמן ויחליף את ${modal.kind==="plan"?"התוכנית":"התפריט"} שיש לו עכשיו.</p>
 <div class="stack mt12">${list.map(t=>`<button class="c4-msg" data-act="${modal.kind==="plan"?"tplTo":"mtTo"}" data-arg="${esc(t.email)}">${avatar(t)}<span><b>${esc(t.name)}</b><small>${esc((modal.kind==="plan"?trData(t)?.plan?.label:trData(t)?.menu?.name)||(modal.kind==="plan"?"אין תוכנית":"אין תפריט"))}</small></span></button>`).join("")||`<p class="s13 m40">אין מתאמנים מחוברים.</p>`}</div><button class="ghost mt8" data-act="close">ביטול</button>`}

/* ---------- new trainee: five steps that close into one line ---------- */
const HE2L={"א":"a","ב":"b","ג":"g","ד":"d","ה":"h","ו":"o","ז":"z","ח":"ch","ט":"t","י":"i","כ":"k","ך":"k","ל":"l","מ":"m","ם":"m","נ":"n","ן":"n","ס":"s","ע":"a","פ":"p","ף":"f","צ":"tz","ץ":"tz","ק":"k","ר":"r","ש":"sh","ת":"t"};
function translit(w){w=(w||"").trim();if(/[a-z]/i.test(w))return w.toLowerCase().replace(/[^a-z0-9]/g,"");return[...w].map((c,i)=>i===0&&c==="ו"?"v":i===0&&c==="י"?"y":i===w.length-1&&c==="ה"?"a":HE2L[c]||"").join("").replace(/(.)\1+/g,"$1")}
function wzNew(){const s=new Date();return{step:0,done:null,d:{first:"",last:"",phone:"",birth:"",email:"",sex:"f",user:"",pw:genPw(),goal:"loss",height:"",kg:"",goalKg:"",until:"",waist:"",chest:"",hips:"",arm:"",fat:"",exp:"",limits:"",plan:"",days:[],menu:"",kcal:"",protein:"",carbs:"",fat2:"",welcome:"",amount:"",day:String(s.getDate()),start:dayISO(s),method:"bit",ptype:"monthly",commit:"",fee:"",remind:true,alertMe:true,firstPaid:false,chan:"wa",msg:""}}}
const WZ=["פרטים","יעד ומדדים","תוכנית ותפריט","תשלום","שליחה"];
const wzName=d=>[d.first,d.last].filter(Boolean).join(" ").trim();
function wzSync(){if(!wz)return;const d=wz.d,g=id=>document.getElementById("wz_"+id);
 Object.keys(d).forEach(k=>{const e=g(k);if(!e)return;if(e.type==="checkbox")d[k]=e.checked;else d[k]=e.value});
 if(!wz.userEdited&&d.first&&!g("user")?.dataset.edited){}}
function age(b){if(!b)return 30;const x=new Date(b);if(isNaN(x))return 30;return Math.max(14,Math.floor((Date.now()-x)/3.156e10))}
function calcTargets(d){const w=+d.kg,h=+d.height;if(!w||!h)return null;const a=age(d.birth),bmr=10*w+6.25*h-5*a+(d.sex==="m"?5:-161),tdee=bmr*1.45;
 const adj={loss:-450,mass:300,tone:-200,fit:0,rehab:0}[d.goal]||0,kcal=Math.round((tdee+adj)/50)*50,prot=Math.round(w*(d.goal==="fit"||d.goal==="rehab"?1.6:2)),fat=Math.round(w*.8),carbs=Math.max(0,Math.round((kcal-prot*4-fat*9)/4));return{kcal,protein:prot,carbs,fat}}
function wzSummary(i){const d=wz.d,tp=(S.tplPlans||[]).find(x=>x.id===d.plan),tm=(S.tplMenus||[]).find(x=>x.id===d.menu);
 return[[wzName(d),d.phone,d.sex==="m"?"גבר":"אישה",d.birth?age(d.birth):""].filter(Boolean).join(" · "),
  [goalLbl(d.goal),d.kg&&d.goalKg?`${d.kg} ← ${d.goalKg} קילו`:"",d.until?"עד "+dmy(d.until):"",d.height?d.height+" ס״מ":""].filter(Boolean).join(" · "),
  [d.plan?(tp?tp.name:d.plan.startsWith("gen")?`תבנית מוכנה · ${d.plan.slice(3)} ימים`:""):"תוכנית אחר כך",d.days.length?d.days.map(x=>DOW[x]+"׳").join(" "):"",d.menu?(tm?tm.name:""):"בלי תפריט"].filter(Boolean).join(" · "),
  [d.amount?`₪${d.amount}`:"",d.day?d.day+" בחודש":"",d.remind?"תזכורת 3 ימים לפני":""].filter(Boolean).join(" · ")][i]}
function wzMsg(){const d=wz.d,url=APPURL()+"?t="+encodeURIComponent(d.user||"");return d.msg||`היי ${d.first||""}! 👋 ברוך/ה הבא/ה ל-ProTrack\nהכניסה לאפליקציה:\n${url}\nשם משתמש: ${d.user}\nסיסמה: ${d.pw}\n${d.plan||d.menu?"התוכנית כבר מחכה לך 💪":"נדבר בקרוב 💪"}`}
const wf=(id,l,v,o="")=>`<label class="c4-f"><span>${l}</span><input id="wz_${id}" class="field sm" value="${esc(v)}" ${o}></label>`;
const wch=(id,opts,v)=>`<div class="chips">${opts.map(([k,l])=>`<button class="chip${v===k?" on":""}" data-act="wzSet" data-arg="${id}:${k}">${l}</button>`).join("")}</div><input type="hidden" id="wz_${id}" value="${esc(v)}">`;
function wzStep(i){const d=wz.d;
 if(i===0)return`<div class="c4-g3c">${wf("first","שם פרטי",d.first,'autocomplete="off"')}${wf("last","שם משפחה",d.last)}${wf("phone","טלפון",d.phone,'type="tel" dir="ltr" inputmode="tel" placeholder="050-0000000"')}</div>
 <div class="c4-g3c mt12">${wf("birth","תאריך לידה",d.birth,'type="date"')}${wf("email","אימייל · לא חובה",d.email,'type="email" dir="ltr"')}<div class="c4-f"><span>מגדר</span>${wch("sex",[["f","אישה"],["m","גבר"]],d.sex)}</div></div>
 <div class="grid2 mt12">${wf("user","שם משתמש · נוצר מהשם",d.user,'dir="ltr" autocapitalize="none" spellcheck="false" placeholder="dana.cohen"')}<label class="c4-f"><span>סיסמה ראשונה</span><span class="auth-pw"><input id="wz_pw" class="field sm" dir="ltr" value="${esc(d.pw)}"><button type="button" class="auth-eye" data-act="wzPw" aria-label="סיסמה חדשה">${ic("swap")}</button></span></label></div>
 <p class="s12 m40 mt8">המתאמן יוכל להחליף את הסיסמה במסך "אני".</p>`;
 if(i===1){const dd=+d.kg&&+d.goalKg?Math.round((d.kg-d.goalKg)*10)/10:null,wks=d.until?Math.max(1,Math.round(daysBetween(dayISO(),d.until)/7)):null;
  return`<div class="c4-f"><span>מטרה</span>${wch("goal",GOALS,d.goal)}</div><div class="c4-g4 mt12">${wf("height","גובה (ס״מ)",d.height,'inputmode="numeric"')}${wf("kg","משקל היום (קילו)",d.kg,'inputmode="decimal" dir="ltr"')}${wf("goalKg","יעד משקל",d.goalKg,'inputmode="decimal" dir="ltr"')}${wf("until","עד תאריך",d.until,'type="date"')}</div>
  ${dd&&wks?`<p class="c4-note mt8">${dd>0?"‎-":"+"}${Math.abs(dd)} קילו ב-${wks} שבועות · כ-${Math.abs(Math.round(dd/wks*10)/10)} קילו לשבוע</p>`:""}
  <p class="lb2 mt16">מדדים התחלתיים <span class="m40">· לא חובה · יופיעו בהתקדמות</span></p><div class="c4-g6">${wf("waist","מותניים",d.waist,'inputmode="decimal"')}${wf("chest","חזה",d.chest,'inputmode="decimal"')}${wf("hips","ירכיים",d.hips,'inputmode="decimal"')}${wf("arm","זרוע",d.arm,'inputmode="decimal"')}${wf("fat","% שומן",d.fat,'inputmode="decimal"')}${wf("exp","ניסיון",d.exp,'placeholder="למשל: חצי שנה"')}</div>
  <div class="mt12">${wf("limits","מגבלות / פציעות",d.limits,'placeholder="למשל: כאבי ברכיים"')}</div>`}
 if(i===2){const tg=calcTargets(d),tp=S.tplPlans||[],tm=S.tplMenus||[];
  return`<div class="c4-g2w"><div><p class="lb2">תוכנית אימונים</p><div class="c4-opts">${tp.map(x=>`<button class="c4-op${d.plan===x.id?" on":""}" data-act="wzSet" data-arg="plan:${esc(x.id)}"><b>${esc(x.name)}</b><small>${x.plan.cycle.length===1?"אימון אחד":x.plan.cycle.length+" אימונים"} · ${tplUsers(x.id).length} מתאמנים</small></button>`).join("")}${[2,3,4].map(n=>`<button class="c4-op${d.plan==="gen"+n?" on":""}" data-act="wzSet" data-arg="plan:gen${n}"><b>תבנית מוכנה · ${n} ימים</b><small>לפי המטרה · אפשר לשנות אחר כך</small></button>`).join("")}<button class="c4-op dash${!d.plan?" on":""}" data-act="wzSet" data-arg="plan:"><b>אבנה אחר כך</b></button></div>
  ${d.plan?`<p class="lb2 mt12">ימי אימון</p><div class="chips">${DOW.map((x,j)=>`<button class="chip sm${d.days.includes(j)?" on":""}" data-act="wzDay" data-arg="${j}">${x}</button>`).join("")}</div>`:""}</div>
  <div><p class="lb2">תפריט ${tg?`<span class="m40">· חושב לפי ${d.kg} קילו, ${d.height} ס״מ</span>`:""}</p><div class="c4-g4" style="grid-template-columns:1fr 1fr">${wf("kcal","קלוריות",d.kcal||tg?.kcal||"",'inputmode="numeric"')}${wf("protein","חלבון",d.protein||tg?.protein||"",'inputmode="numeric"')}</div>
  <div class="c4-opts mt8">${tm.map(x=>`<button class="c4-op${d.menu===x.id?" on":""}" data-act="wzSet" data-arg="menu:${esc(x.id)}"><b>${esc(x.name)}</b><small>${x.menu.meals.length} ארוחות · ${(+x.menu.kcal||0).toLocaleString("en-US")} קל׳</small></button>`).join("")}<button class="c4-op dash${!d.menu?" on":""}" data-act="wzSet" data-arg="menu:"><b>בלי תפריט · אבנה לפי מה שהוא/היא אוהב/ת</b></button></div></div></div>
  <div class="mt12">${wf("welcome","הודעת פתיחה · תופיע בדף הבית",d.welcome,`placeholder="ברוך/ה הבא/ה ${esc(d.first)}! מתחילים 💪"`)}</div>`}
 if(i===3)return`<div class="c4-g4">${wf("amount","מחיר לחודש (₪)",d.amount,'inputmode="numeric" placeholder="600"')}${wf("day","יום חיוב בחודש",d.day,'inputmode="numeric"')}${wf("start","התחלה",d.start,'type="date"')}<div class="c4-f"><span>אמצעי</span>${wch("method",[["bit","ביט"],["bank","העברה"],["cash","מזומן"]],d.method)}</div></div>
 <div class="c4-g3c mt12"><div class="c4-f"><span>סוג</span>${wch("ptype",[["monthly","חודשי"],["pack","חבילה"],["once","חד פעמי"]],d.ptype)}</div>${wf("commit","התחייבות",d.commit,'placeholder="למשל: 3 חודשים"')}${wf("fee","דמי הרשמה · לא חובה",d.fee,'inputmode="numeric"')}</div>
 <div class="stack mt12"><label class="c4-tg2"><input type="checkbox" id="wz_remind"${d.remind?" checked":""}><span>תזכורת אוטומטית למתאמן 3 ימים לפני החיוב</span></label><label class="c4-tg2"><input type="checkbox" id="wz_alertMe"${d.alertMe?" checked":""}><span>להתריע לי אם לא שולם עד 3 ימים אחרי</span></label><label class="c4-tg2"><input type="checkbox" id="wz_firstPaid"${d.firstPaid?" checked":""}><span>התשלום הראשון כבר התקבל</span></label></div>`;
 const tp=S.tplPlans||[];
 return`<div class="c4-g2w"><div><p class="lb2">ההודעה שתישלח</p><textarea id="wz_msg" class="field sm crm-ta c4-wa" rows="7">${esc(wzMsg())}</textarea><p class="s12 m40 mt4">אפשר לערוך את הנוסח לפני השליחה.</p></div>
 <div><p class="lb2">איך לשלוח</p>${wch("chan",[["wa","וואטסאפ"],["sms","SMS"],["copy","העתקה"]],d.chan)}<div class="c4-after mt12"><b>אחרי היצירה:</b><span>✓ ${esc(d.first||"המתאמן")} יופיע/תופיע ברשימת המתאמנים</span>${d.plan||d.menu?`<span>✓ ${[d.plan?"התוכנית":"",d.menu?"התפריט":""].filter(Boolean).join(" ו")} יחכו באפליקציה</span>`:""}${d.amount?`<span>✓ התשלום ${nis(d.amount)} יירשם בכרטיס</span>`:""}</div></div></div>
 <p id="wzErr" class="s12 red mt8" aria-live="polite"></p><div class="c4-mf"><button class="btn2" data-act="wzCreate" data-arg="none">רק צור, בלי לשלוח</button><button class="btn" data-act="wzCreate" data-arg="send">צור ושלח ל${esc(d.first||"מתאמן")}</button></div>`}
V.newtr=function(){if(!wz)wz=wzNew();const dk=isDesk(),d=wz.d;
 const head=`${dk?`<button class="c4-crumb" data-act="go" data-arg="trainees">${ic("right")} המתאמנים</button>`:back("trainees")}`+c4head(wzName(d)&&wz.step>0?`מתאמן חדש · ${esc(wzName(d))}`:"מתאמן חדש",wz.done?"נוצר":`שלב ${wz.step+1} מתוך 5`,wz.done?"":`<button class="btn2" data-act="go" data-arg="trainees">ביטול</button>`);
 if(wz.done){const c=wz.done,msg=c.msg,ph=waNum(c.phone);
  return head+`<div class="card p16 mt16 c4-done"><span class="ico red">${ic("check")}</span><h3>${esc(c.name)} נוסף/ה</h3><p class="s13 m40 mt4">${c.warn?esc(c.warn):"החשבון מוכן. נשאר לשלוח את פרטי הכניסה."}</p>
  <div class="card p16 mt12"><div class="crm-kv"><span>שם משתמש</span><b dir="ltr">${esc(c.username)}</b></div><div class="crm-kv"><span>סיסמה</span><b dir="ltr">${esc(c.password)}</b></div></div>
  <div class="c4-mf">${c.chan==="sms"?`<a class="btn" href="sms:${esc(c.phone||"")}?&body=${encodeURIComponent(msg)}">שליחה ב-SMS</a>`:c.chan==="copy"?`<button class="btn" data-act="wzCopy">העתקת ההודעה</button>`:`<a class="btn" href="https://wa.me/${ph}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ic("msg")} שליחה בוואטסאפ</a>`}<button class="btn2" data-act="go" data-arg="tr:${esc(c.email)}">לכרטיס של ${esc(fname(c.name))}</button><button class="ghost" data-act="go" data-arg="newtr">+ מתאמן נוסף</button></div></div>`}
 return head+`<div class="c4-acc mt16">${WZ.map((l,i)=>i<wz.step?`<div class="c4-ar"><i>${ic("check")}</i><b>${l}</b><span>${esc(wzSummary(i)||"")}</span><button class="c4-lnk" data-act="wzGo" data-arg="${i}">ערוך</button></div>`
  :i===wz.step?`<section class="card c4-as"><h3><i>${i+1}</i>${l}</h3>${wzStep(i)}${i<4?`<p id="wzErr" class="s12 red mt8" aria-live="polite"></p><div class="c4-mf"><button class="btn dark" data-act="wzNext">המשך ${ic("left")}</button></div>`:""}</section>`
  :`<div class="c4-ar lk"><i>${i+1}</i><b>${l}</b></div>`).join("")}</div>`};

/* ---------- trainee side: coach chat and payment requests ---------- */
const coachMsgs=()=>(S.coachChat?.msgs||[]);
const _coachBubble=coachBubble;
coachBubble=function(){const c=coachMsgs(),last=c[c.length-1];if(!last||(S.coachPlan?.updated&&last.date<S.coachPlan.updated&&S.coachPlan.note))return _coachBubble();const cn=coachName();
 const body=last.kind==="pay"?`בקשת תשלום · ${nis(last.amount)}${last.due?" עד "+new Date(last.due).toLocaleDateString(LOC):""}`:esc(last.text);
 return`<div class="card cb"><div class="cb-h">${avatar(cn,"r")}<div class="cb-t"><small>${esc(cn)} · המאמן שלך · ${ago(last.date)}</small>${body}</div></div>
 ${last.kind==="pay"&&!last.paid&&!S.messages.some(m=>m.payId===last.id)?`<button class="btn mt8" data-act="iPaid" data-arg="${esc(last.id)}">שילמתי</button>`:`<div class="cb-in"><input id="cReply" class="field sm" placeholder="כתוב תשובה ל${esc(cn.split(" ")[0])}…" aria-label="תשובה למאמן"><button class="ib red" data-act="replyCoach" aria-label="שלח">${ic("send")}</button></div>`}</div>`};
const _msgModal=msgModal;
msgModal=function(){const c=coachMsgs();if(!c.length)return _msgModal();
 const th=[...c.map(m=>({...m,f:"c"})),...(S.messages||[]).map(m=>({...m,f:"t"}))].sort((a,b)=>a.date<b.date?-1:1).slice(-8);
 return`<div class="c4-th sm">${th.map(m=>m.kind==="pay"?`<div class="c4-pc"><small>בקשת תשלום</small><b>${nis(m.amount)}</b>${!S.messages.some(x=>x.payId===m.id)?`<button class="mini dark" data-act="iPaid" data-arg="${esc(m.id)}">שילמתי</button>`:`<em>שלחת "שילמתי"</em>`}</div>`:`<div class="c4-b ${m.f==="t"?"me":""}">${esc(m.text)}<small>${ago(m.date)}</small></div>`).join("")}</div>`+_msgModal()};
const _replyCoach=A.replyCoach;
A.replyCoach=function(){const c=coachMsgs(),last=c[c.length-1];if(!last||last.kind==="pay")return _replyCoach();const e=document.getElementById("cReply"),t=(e?.value||"").trim();if(!t){e?.focus();return}
 const rec={id:uid(),date:new Date().toISOString(),text:t.slice(0,1000),ctx:"תשובה: "+(last.text||"").slice(0,40),from:"trainee"};S.messages.unshift(rec);store.put("messages",rec);e.value="";toast("התשובה נשלחה")};

/* ---------- modals ---------- */
const _renderModal4=renderModal;
renderModal=function(){if(modal&&["menuEd","payReq","assign"].includes(modal.t)){const h=modal.t==="menuEd"?menuModal():modal.t==="payReq"?payReqModal():assignModal();
 mroot.innerHTML=`<div class="sheet${modal.t==="menuEd"?" c4-wide":""}"><div role="dialog" aria-modal="true">${h}</div></div>`;return}
 _renderModal4()};

/* ---------- actions ---------- */
function curPlanTpl(){return ped?.kind==="tpl"?(S.tplPlans||[]).find(x=>x.id===ped.id):null}
function trByEmail(em){return trainees.find(x=>x.email===em)}
async function sendPlanTo(t,plan,tplId){const data={...plan,coachName:user?.displayName||"המאמן שלך",tplId:tplId||plan.tplId||""};await store.sendToTrainee(t.traineeUid,"plan",data);
 const rec={...data,updated:new Date().toISOString()};if(tsum[t.email]?.data)tsum[t.email].data.plan=rec;if(tv.email===t.email&&tv.data)tv.data.plan=rec}
function menuOut(m,tplId){const meals=m.meals.map(x=>({name:x.name,time:x.time||"",list:x.list.filter(i=>i.name),kcal:mealKcal(x),items:x.list.filter(i=>i.name).map(i=>`${i.name}${i.g?" · "+i.g+" גר׳":""}`).join("\n")}));
 return{name:m.name||"תפריט",goal:m.goal||"",kcal:+m.kcal||0,protein:+m.protein||0,carbs:+m.carbs||0,fat:+m.fat||0,meals,tplId:tplId||m.tplId||""}}
async function sendMenuTo(t,m,tplId){const data={...menuOut(m,tplId),coachName:user?.displayName||"המאמן שלך"};await store.sendToTrainee(t.traineeUid,"menu",data);
 const rec={...data,updated:new Date().toISOString()};if(tsum[t.email]?.data)tsum[t.email].data.menu=rec;if(tv.email===t.email&&tv.data)tv.data.menu=rec}
const curEx=()=>ped.plan.workouts[ped.plan.cycle[ped.wi]];
Object.assign(A,{
 drawer(){cv.drawer=!cv.drawer;render()},
 tf(k){cv.tf=k;render()},pf(k){cv.pf=k;render()},mf(k){cv.mf=k;render()},
 ttab(k){pedSync();if(modal?.t==="menuEd")medSync();ttab=k;
  if(k==="chat"){const t=curT(),ms=tv.data?.messages||[];if(t&&ms.length&&(!t.msgRead||ms[0].date>t.msgRead)){t.msgRead0=t.msgRead||"";t.msgRead=ms[0].date;store.updateTrainee(t.email,{msgRead:t.msgRead}).catch(()=>{})}}
  render();if(k==="chat")setTimeout(()=>{const e=document.getElementById("chatTh");if(e)e.scrollTop=e.scrollHeight},30)},
 saveTrNotes(){saveT({goal:document.getElementById("tGoal").value.trim(),notes:document.getElementById("tNotes").value.trim()},"נשמר")},
 async broadcast(){const e=document.getElementById("bcTxt"),txt=(e?.value||"").trim();if(!txt){e?.focus();return}const list=trainees.filter(t=>t.traineeUid&&trData(t));
  let ok=0;await Promise.all(list.map(t=>chatSend(t,{id:uid(),date:new Date().toISOString(),text:txt.slice(0,1000)}).then(()=>ok++).catch(err=>console.error(err))));toast(ok===list.length?`נשלח ל-${ok} מתאמנים`:`נשלח ל-${ok} מתוך ${list.length}`);if(ok)e.value=""},
 /* plan editor */
 peW(i){pedSync();ped.wi=+i;ped.open=null;render()},
 peWAdd(){pedSync();const p=ped.plan,n=p.cycle.length,key="g"+Date.now().toString(36);p.workouts[key]={key,letter:LET[n],name:"אימון "+LET[n],days:[],exercises:[]};p.cycle.push(key);ped.wi=n;render()},
 peWDel(){pedSync();const p=ped.plan,k=p.cycle[ped.wi];p.cycle.splice(ped.wi,1);delete p.workouts[k];p.cycle.forEach((c,i)=>p.workouts[c].letter=LET[i]);ped.wi=0;render()},
 peDay(j){pedSync();const w=curEx(),d=+j;w.days=w.days||[];w.days=w.days.includes(d)?w.days.filter(x=>x!==d):[...w.days,d].sort();render()},
 peOpen(i){pedSync();ped.open=ped.open===+i?null:+i;render()},
 peMove(a){pedSync();const[i,d]=a.split(":").map(Number),l=curEx().exercises,j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];if(ped.open===i)ped.open=j;render()},
 peDel(i){pedSync();curEx().exercises.splice(+i,1);ped.open=null;render()},
 peAdd(name){pedSync();const e=byName(name);if(!e)return;if(e.ext){const{ext,...rec}=e;S.custom=S.custom||[];if(!S.custom.some(x=>x.name===rec.name)){S.custom.push(rec);store.meta()}}
  const sc=scheme(ped.plan.goal||"muscle",e.name);curEx().exercises.push({name:e.name,muscles:e.muscles||catOf(e),sets:sc.sets||3,reps:sc.reps||10,repsLabel:sc.repsLabel||"8-12",rest:sc.rest||90,restLabel:sc.restLabel||"90 שנ׳",weight:e.weight==="bw"||(e.home&&!e.weight)?"bw":(typeof e.weight==="number"?e.weight:0),guide:safeUrl(e.guide||e.video||""),note:""});
  if(modal){modal=null}render();toast("נוסף: "+e.name)},
 pePick(){pedSync();pickCat="all";pickQ="";modal={t:"picker",ctx:"pe",exclude:""};renderModal()},
 peSwap(i){pedSync();pickCat="all";pickQ="";modal={t:"picker",ctx:"pe-swap",idx:+i,exclude:curEx().exercises[+i].name};renderModal()},
 peNewEx(){pedSync();modal={t:"custom",ctx:"pe",exclude:""};renderModal()},
 libCat(c){cv.libCat=c;render()},
 peBlank(){ped.plan=blankPlan();ped.wi=0;render()},
 peGen(n){const t=curT(),g=ped.kind==="tr"?(t?.goalKey||"mass"):(ped.goal||"mass");ped.plan=genPlan(+n,g);ped.wi=0;render()},
 peTpl(id){const x=(S.tplPlans||[]).find(y=>y.id===id);if(!x)return;ped.plan=ensureDays(JSON.parse(JSON.stringify(x.plan)));ped.plan.tplId=x.id;ped.plan.label=x.name;ped.wi=0;render()},
 peRedo(){ped.plan=null;render()},
 async peSend(){pedSync();const t=curT();if(!t?.traineeUid)return;const p=ped.plan;
  if(!p.cycle.every(k=>p.workouts[k].exercises.length)){toast("בכל אימון צריך לפחות תרגיל אחד");return}
  const bad=p.cycle.flatMap(k=>p.workouts[k].exercises).find(e=>e.guide&&!safeUrl(e.guide));if(bad){toast(`הקישור של "${bad.name}" צריך להתחיל ב-https://`);return}
  try{await sendPlanTo(t,p);ped.plan=ensureDays(JSON.parse(JSON.stringify(tv.data.plan)));render();toast("התוכנית נשלחה ל"+fname(t.name))}catch(e){console.error(e);toast(errTxt(e))}},
 peSaveTpl(){pedSync();const t=curT(),p=ped.plan,id=uid();S.tplPlans=[...(S.tplPlans||[]),{id,name:p.label&&p.label!=="תוכנית אישית"?p.label:`התוכנית של ${fname(t?.name)}`,goal:t?.goalKey||"",level:"",plan:JSON.parse(JSON.stringify({cycle:p.cycle,workouts:p.workouts,label:p.label,goal:p.goal})),updated:new Date().toISOString()}];store.meta();toast("נשמר בתוכניות")},
 /* plan templates */
 pSel(id){pedSync();if(ped?.kind==="tpl")ped=null;cv.psel=id||null;render()},
 tplNew(){
  if(ped?.draft&&ped.kind==="tpl")return;
  pedSync();
  ped={kind:"tpl",draft:true,id:uid(),name:"תוכנית חדשה",goal:"",level:"",plan:ensureDays(genPlan(3,"mass")),wi:0,open:null};
  cv.psel=ped.id;render()
 },
 tplDup(){pedSync();const x=curPlanTpl();if(!x)return;const id=uid();S.tplPlans=[...S.tplPlans,{...JSON.parse(JSON.stringify(x)),id,name:(ped.name||x.name)+" (עותק)",plan:JSON.parse(JSON.stringify(ped.plan))}];store.meta();cv.psel=id;ped=null;render();toast("שוכפל")},
 tplDel(){const x=curPlanTpl();if(!x)return;modal={t:"confirm4",k:"tplDel",title:`למחוק את "${x.name}"?`,body:"התבנית תימחק. מתאמנים שכבר קיבלו אותה ימשיכו עם התוכנית שלהם.",ok:"כן, מחק"};renderModal()},
 tplSave(){
  pedSync();
  if(ped?.kind!=="tpl")return;
  const x=ped.draft?{id:ped.id,name:"תוכנית חדשה"}:curPlanTpl();
  if(!x)return;
  Object.assign(x,{name:ped.name||x.name,goal:ped.goal||"",level:ped.level||"",plan:JSON.parse(JSON.stringify(ped.plan)),updated:new Date().toISOString()});
  if(ped.draft){S.tplPlans=[...(S.tplPlans||[]),x];delete ped.draft}
  store.meta();render();toast("נשמר")},
 async tplSaveUp(){A.tplSave();const x=curPlanTpl();if(!x)return;const list=tplUsers(x.id);let ok=0;await Promise.all(list.map(t=>{const cur=trData(t)?.plan||{};return sendPlanTo(t,{...x.plan,label:x.name,note:cur.note||"",validUntil:cur.validUntil||"",weightGoal:cur.weightGoal||0},x.id).then(()=>ok++).catch(e=>console.error(e))}));render();toast(`עודכן אצל ${ok} מתאמנים`)},
 tplAssign(){pedSync();modal={t:"assign",kind:"plan"};renderModal()},
 async tplTo(em){A.tplSave();const x=curPlanTpl(),t=trByEmail(em);if(!x||!t)return;modal=null;renderModal();try{await sendPlanTo(t,{...x.plan,label:x.name},x.id);render();toast(`נשלח ל${fname(t.name)}`)}catch(e){console.error(e);toast(errTxt(e))}},
 /* menu editor */
 menuEdit(){const t=curT();med={kind:"tr",email:t.email,fn:fname(t.name),menu:normMenu(tv.data.menu),open:null,prefs:prefsOf(tv.data.meals).top.map(x=>x[0]).slice(0,12)};modal={t:"menuEd"};renderModal()},
 menuNew(){const t=curT();med={kind:"tr",email:t.email,fn:fname(t.name),menu:blankMenu(),open:0,isNew:true,prefs:prefsOf(tv.data.meals).top.map(x=>x[0]).slice(0,12)};modal={t:"menuEd"};renderModal()},
 menuPref(){const t=curT(),pr=prefsOf(tv.data.meals),m=blankMenu(),by={b:[],m:[],l:[],d:[]};
  (tv.data.meals||[]).forEach(r=>(r.log||[]).forEach(l=>{const k=by[l.type]?l.type:"m";l.items.forEach(i=>{if(i.name&&!by[k].some(z=>z.name===i.name))by[k].push({name:i.name,g:i.g||"",kcal:i.kcal||""})})}));
  const cnt=Object.fromEntries(pr.top);["b","m","l","d"].forEach((k,i)=>{m.meals[i].list=by[k].sort((a,b)=>(cnt[b.name]||0)-(cnt[a.name]||0)).slice(0,3)});
  m.name=`התפריט של ${fname(t.name)}`;med={kind:"tr",email:t.email,fn:fname(t.name),menu:m,open:0,isNew:true,fromPrefs:true,prefs:pr.top.map(x=>x[0]).slice(0,12)};modal={t:"menuEd"};renderModal()},
 meOpen(i){medSync();med.open=med.open===+i?null:+i;modal?renderModal():render()},
 meAddI(i){medSync();med.menu.meals[+i].list.push({name:"",g:"",kcal:""});modal?renderModal():render();const l=document.querySelectorAll(`[id^="me_n${i}_"]`);l[l.length-1]?.focus()},
 meDelI(a){medSync();const[i,j]=a.split(":").map(Number);med.menu.meals[i].list.splice(j,1);modal?renderModal():render()},
 meDelM(i){medSync();med.menu.meals.splice(+i,1);med.open=null;modal?renderModal():render()},
 meAddM(){medSync();med.menu.meals.push({name:"ארוחה",time:"",list:[]});med.open=med.menu.meals.length-1;modal?renderModal():render()},
 meSug(a){medSync();const[i,n]=a.split("|");const k=foodOf(n);med.menu.meals[+i].list.push({name:n,g:k?100:"",kcal:k||""});modal?renderModal():render()},
 async meSend(){medSync();const t=trByEmail(med.email);if(!t?.traineeUid)return;if(!med.menu.meals.some(x=>x.list.some(i=>i.name))){toast("הוסף לפחות מוצר אחד");return}
  try{await sendMenuTo(t,med.menu);modal=null;renderModal();render();toast("התפריט נשלח ל"+fname(t.name))}catch(e){console.error(e);toast(errTxt(e))}},
 meSaveTpl(){medSync();const id=uid(),m=menuOut(med.menu);S.tplMenus=[...(S.tplMenus||[]),{id,name:m.name,menu:m,updated:new Date().toISOString()}];store.meta();toast("נשמר בתפריטים")},
 /* menu templates */
 mSel(id){medSync();if(med?.kind==="tpl")med=null;cv.msel=id||null;render()},
 mtNew(){medSync();const id=uid(),m=blankMenu();S.tplMenus=[...(S.tplMenus||[]),{id,name:m.name,menu:menuOut(m),updated:new Date().toISOString()}];store.meta();cv.msel=id;med=null;render()},
 mtDup(){medSync();const x=(S.tplMenus||[]).find(y=>y.id===med?.id);if(!x)return;const id=uid(),m=menuOut(med.menu);S.tplMenus=[...S.tplMenus,{id,name:m.name+" (עותק)",menu:{...m,name:m.name+" (עותק)"},updated:new Date().toISOString()}];store.meta();cv.msel=id;med=null;render();toast("שוכפל")},
 mtDel(){const x=(S.tplMenus||[]).find(y=>y.id===med?.id);if(!x)return;modal={t:"confirm4",k:"mtDel",title:`למחוק את "${x.name}"?`,body:"התפריט יימחק מהרשימה. מתאמנים שכבר קיבלו אותו ימשיכו איתו.",ok:"כן, מחק"};renderModal()},
 mtSave(){medSync();const x=(S.tplMenus||[]).find(y=>y.id===med?.id);if(!x)return;const m=menuOut(med.menu);Object.assign(x,{name:m.name,menu:m,updated:new Date().toISOString()});store.meta();render();toast("נשמר")},
 async mtSaveUp(){A.mtSave();const x=(S.tplMenus||[]).find(y=>y.id===med?.id);if(!x)return;let ok=0;await Promise.all(mtplUsers(x.id).map(t=>sendMenuTo(t,normMenu(x.menu),x.id).then(()=>ok++).catch(e=>console.error(e))));render();toast(`עודכן אצל ${ok} מתאמנים`)},
 mtAssign(){medSync();modal={t:"assign",kind:"menu"};renderModal()},
 async mtTo(em){A.mtSave();const x=(S.tplMenus||[]).find(y=>y.id===med?.id),t=trByEmail(em);if(!x||!t)return;modal=null;renderModal();try{await sendMenuTo(t,normMenu(x.menu),x.id);render();toast(`נשלח ל${fname(t.name)}`)}catch(e){console.error(e);toast(errTxt(e))}},
 /* nutrition day */
 nDay(id){cv.nday=id===dayISO()?null:id;render()},
 nWk(d){cv.nwk=Math.min(0,Math.max(-8,cv.nwk+(+d)));render()},
 /* chat and payment */
 chatQ(q){const e=document.getElementById("chatIn");if(e){e.value=q;e.focus()}},
 async chatSend(){const e=document.getElementById("chatIn"),txt=(e?.value||"").trim(),t=curT();if(!txt){e?.focus();return}
  try{await chatSend(t,{id:uid(),date:new Date().toISOString(),text:txt.slice(0,1000)});render();A.ttab("chat");document.getElementById("chatIn")?.focus()}catch(err){console.error(err);toast(errTxt(err))}},
 payReq(){modal={t:"payReq"};renderModal()},
 async payReqSend(){const t=curT(),amt=parseInt(document.getElementById("prAmt").value)||0;if(!amt){toast("כתוב סכום");return}
  const m={id:uid(),date:new Date().toISOString(),kind:"pay",amount:amt,due:document.getElementById("prDue").value||"",label:document.getElementById("prLbl").value.trim()};
  try{await chatSend(t,m);modal=null;renderModal();A.ttab("chat");toast("הבקשה נשלחה")}catch(e){console.error(e);toast(errTxt(e))}},
 savePay4(){const amt=parseInt(document.getElementById("payAmt").value)||0,pu=document.getElementById("payUntil").value||"",rm=document.getElementById("payRem").checked;saveT({payment:{...(curT()?.payment||{}),amount:amt,paidUntil:pu,remind:rm},...(document.getElementById("payShow")?{payShow:document.getElementById("payShow").checked}:{})},"נשמר")},
 markPaid4(){const t=curT();if(!t)return;const amt=parseInt(document.getElementById("payAmt")?.value)||t.payment?.amount||0;if(!amt){toast("קודם קבע מחיר חודשי");return}
  const base=t.payment?.paidUntil&&t.payment.paidUntil>dayISO()?new Date(t.payment.paidUntil):new Date();base.setMonth(base.getMonth()+1);
  const d=tv.data,ch=d?.chat?.msgs||[],open=[...ch].reverse().find(m=>m.kind==="pay"&&!m.paid);if(open&&t.traineeUid){open.paid=true;store.sendToTrainee(t.traineeUid,"chat",{msgs:ch}).catch(()=>{})}
  saveT({payment:{...(t.payment||{}),amount:amt,paidUntil:dayISO(base)},payments:[...(t.payments||[]),{date:new Date().toISOString(),amount:amt}]},"התשלום נרשם")},
 /* trainee side */
 iPaid(id){const m=coachMsgs().find(x=>x.id===id);if(!m)return;const rec={id:uid(),date:new Date().toISOString(),text:`שילמתי ${m.amount} ₪${m.label?" ("+m.label+")":""}`,ctx:"תשלום",from:"trainee",payId:id};S.messages.unshift(rec);store.put("messages",rec);if(modal?.t==="msg")renderModal();render();toast("עדכנו את המאמן")},
 /* new trainee */
 wzSet(a){wzSync();const i=a.indexOf(":"),k=a.slice(0,i),v=a.slice(i+1);wz.d[k]=v;
  if(k==="plan"&&v){const x=(S.tplPlans||[]).find(y=>y.id===v),n=x?x.plan.cycle.length:+v.slice(3)||3;if(!wz.d.days.length||wz.d.days.length!==n)wz.d.days=(DEF_DAYS[n]||[]).map(z=>z[0])}
  render()},
 wzDay(j){wzSync();const d=+j,a=wz.d.days;wz.d.days=a.includes(d)?a.filter(x=>x!==d):[...a,d].sort();render()},
 wzPw(){const e=document.getElementById("wz_pw");if(e)e.value=genPw()},
 wzGo(i){wzSync();wz.step=+i;render()},
 wzNext(){wzSync();const d=wz.d,err=document.getElementById("wzErr");
  if(wz.step===0){if(!d.first.trim()){err.textContent="צריך שם פרטי.";return}if(!d.user)d.user=[translit(d.first),translit(d.last)].filter(Boolean).join(".").slice(0,24);
   d.user=d.user.toLowerCase();if(!/^[a-z0-9._-]{3,24}$/.test(d.user)){if(wz.userAsked){err.textContent="שם משתמש: 3–24 תווים באנגלית, מספרים, נקודה או מקף.";return}wz.userAsked=true;render();return}
   if((d.pw||"").length<6){err.textContent="הסיסמה צריכה 6 תווים לפחות.";return}if(trainees.some(t=>(t.username||store.usernameOf(t.email))===d.user)){err.textContent="שם המשתמש הזה כבר בשימוש אצלך.";return}}
  if(wz.step===2){const tg=calcTargets(d);if(tg){if(!d.kcal)d.kcal=tg.kcal;if(!d.protein)d.protein=tg.protein;if(!d.carbs)d.carbs=tg.carbs;if(!d.fat2)d.fat2=tg.fat}}
  wz.step=Math.min(4,wz.step+1);if(wz.step===4)wz.d.msg="";render();window.scrollTo(0,0)},
 async wzCreate(how){wzSync();const d=wz.d,err=document.getElementById("wzErr"),name=wzName(d);if(!name){wz.step=0;render();return}
  err.textContent="יוצר חשבון…";const msg=d.msg||wzMsg();
  let rec;try{rec=await store.issueTrainee({name,phone:d.phone.trim(),username:d.user,password:d.pw})}
  catch(e){console.error(e);err.textContent=e?.code==="auth/email-already-in-use"?"שם המשתמש הזה תפוס. חזור לשלב 1 ובחר שם אחר.":e?.code==="permission-denied"?"אין הרשאה. צריך לעדכן את כללי האבטחה ב-Firebase.":"יצירת החשבון נכשלה"+(e?.code?" ("+e.code+")":"")+".";return}
  const start=d.start||dayISO(),pu=new Date(start);if(d.firstPaid)pu.setMonth(pu.getMonth()+1);
  const extra={goalKey:d.goal,goal:[goalLbl(d.goal),d.goalKg?`יעד ${d.goalKg} קילו`:"",d.until?"עד "+dmy(d.until):""].filter(Boolean).join(" · "),notes:[d.limits?"מגבלות: "+d.limits:"",d.exp?"ניסיון: "+d.exp:""].filter(Boolean).join("\n"),
   profile:{sex:d.sex,birth:d.birth,email:d.email,height:+d.height||0,startKg:+d.kg||0,goalKg:+d.goalKg||0,until:d.until,measures:{waist:+d.waist||0,chest:+d.chest||0,hips:+d.hips||0,arm:+d.arm||0,fat:+d.fat||0}},
   payment:d.amount?{amount:+d.amount,day:+d.day||1,method:d.method,type:d.ptype,commit:d.commit,fee:+d.fee||0,remind:!!d.remind,alertMe:!!d.alertMe,paidUntil:dayISO(pu)}:null,
   payments:d.firstPaid&&d.amount?[{date:new Date().toISOString(),amount:+d.amount}]:[]};
  Object.assign(rec,extra);trainees.push(rec);let warn="";
  try{await store.updateTrainee(rec.email,extra)}catch(e){console.error(e);warn="החשבון נוצר, אבל חלק מהפרטים לא נשמרו."}
  try{tsum[rec.email]={data:{workouts:[],weights:[],meals:[],plan:null,menu:null,messages:[],runs:[],measures:[],chat:null}};
   if(d.plan){const x=(S.tplPlans||[]).find(y=>y.id===d.plan),p=x?JSON.parse(JSON.stringify(x.plan)):genPlan(+d.plan.slice(3)||3,d.goal);if(x)p.label=x.name;
    p.cycle.forEach((k,i)=>p.workouts[k].days=d.days[i]!==undefined?[d.days[i]]:[]);p.note=d.welcome||"";p.weightGoal=+d.goalKg||0;p.validUntil=d.until||"";await sendPlanTo(rec,p,x?.id)}
   if(d.menu){const x=(S.tplMenus||[]).find(y=>y.id===d.menu);if(x){const m=normMenu(x.menu);Object.assign(m,{kcal:+d.kcal||m.kcal,protein:+d.protein||m.protein,carbs:+d.carbs||m.carbs,fat:+d.fat2||m.fat});await sendMenuTo(rec,m,x.id)}}
   if(d.welcome&&!d.plan)await chatSend(rec,{id:uid(),date:new Date().toISOString(),text:d.welcome})}
  catch(e){console.error(e);warn="החשבון נוצר, אבל התוכנית או התפריט לא נשלחו. אפשר לשלוח מהכרטיס."}
  wz.done={name,email:rec.email,username:d.user,password:d.pw,phone:d.phone,msg,chan:how==="send"?d.chan:"copy",warn};render();window.scrollTo(0,0)},
 wzCopy(){navigator.clipboard?.writeText(wz.done.msg).then(()=>toast("ההודעה הועתקה"),()=>toast("ההעתקה נכשלה"))},
 newTrainee(){go("newtr")},
 /* generic confirm for v4 */
 yes4(){const k=modal.k;modal=null;renderModal();
  if(k==="tplDel"){S.tplPlans=(S.tplPlans||[]).filter(x=>x.id!==cv.psel);cv.psel=null;ped=null;store.meta();render();toast("נמחק")}
  if(k==="mtDel"){S.tplMenus=(S.tplMenus||[]).filter(x=>x.id!==cv.msel);cv.msel=null;med=null;store.meta();render();toast("נמחק")}},
});
const _rm4b=renderModal;
renderModal=function(){if(modal?.t==="confirm4"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true"><h3>${esc(modal.title)}</h3><p class="s13 m40 mt8" style="line-height:1.6">${esc(modal.body)}</p><div class="stack mt20"><button class="btn" data-act="yes4">${esc(modal.ok)}</button><button class="btn2" data-act="close">חזרה</button></div></div></div>`;return}_rm4b()};
const _pick4=A.pick;
A.pick=function(name){if(modal?.ctx==="pe")return A.peAdd(name);
 if(modal?.ctx==="pe-swap"){const e=byName(name);if(!e)return;const l=curEx().exercises,o=l[modal.idx];l[modal.idx]={...o,name:e.name,muscles:e.muscles||catOf(e),guide:safeUrl(e.guide||e.video||"")||o.guide,weight:e.weight==="bw"||(e.home&&!e.weight)?"bw":(typeof o.weight==="number"?o.weight:0)};modal=null;renderModal();render();toast("הוחלף: "+e.name);return}
 return _pick4(name)};
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target?.id==="chatIn"){e.preventDefault();A.chatSend()}});



/* ================= v5: documents the trainee signs (each coach uploads their own) ================= */
const DOCMAX=3*1024*1024,ACK="קראתי את המסמך, והפרטים שמסרתי נכונים";
let docLib=null;const docCache={},tdocs={};
const kb=n=>n>1048576?(Math.round(n/104857.6)/10)+"MB":Math.max(1,Math.round(n/1024))+"KB";
const isPdf=m=>(m.type||"").includes("pdf");
async function loadDocLib(){try{docLib=await store.docList()}catch(e){console.error(e);docLib=[]}render()}
function pickFile(){return new Promise(res=>{const i=document.createElement("input");i.type="file";i.accept="application/pdf,image/png,image/jpeg";i.onchange=()=>res(i.files[0]||null);i.click()})}
async function uploadDoc(){const p=pickFile(),f=await p;if(!f)return null;
 if(!/pdf|png|jpe?g/.test(f.type)){toast("אפשר להעלות PDF או תמונה (PNG, JPG)");return null}
 if(f.size>DOCMAX){toast(`הקובץ ${kb(f.size)}. אפשר עד 3MB.`);return null}
 toast("מעלה את הקובץ…");try{const m=await store.docUpload(f);docLib=[m,...(docLib||[])];toast("הקובץ נשמר");return m}catch(e){console.error(e);toast(errTxt(e));return null}}
const b64bytes=d=>Uint8Array.from(atob(d.split(",")[1]),c=>c.charCodeAt(0));
async function docDataOf(meta,owner){const k=owner+":"+meta.id;if(!docCache[k])docCache[k]=await store.docData(meta,owner);return docCache[k]}
async function renderDocPages(meta,owner,el){if(!el)return;el.innerHTML=`<p class="s13 m40 p16">טוען את המסמך…</p>`;
 try{const d=await docDataOf(meta,owner);if(!d)throw new Error("empty");
  if(!isPdf(meta)){el.innerHTML=`<img src="${d}" alt="${esc(meta.name)}">`;return}
  const pdfjs=await import("pdfjs-dist"),w=(await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;pdfjs.GlobalWorkerOptions.workerSrc=w;
  const pdf=await pdfjs.getDocument({data:b64bytes(d),standardFontDataUrl:new URL("pdfjs/standard_fonts/",location.href).href,useSystemFonts:false}).promise;el.innerHTML="";
  for(let p=1;p<=Math.min(pdf.numPages,20);p++){const pg=await pdf.getPage(p),vp=pg.getViewport({scale:1.8}),c=document.createElement("canvas");c.dir="ltr";c.style.direction="ltr";c.width=vp.width;c.height=vp.height;c.setAttribute("aria-label",`עמוד ${p}`);el.appendChild(c);await pg.render({canvasContext:c.getContext("2d"),viewport:vp,canvas:c}).promise}}
 catch(e){console.error(e);el.innerHTML=`<p class="s13 red p16">לא הצלחנו להציג את המסמך.</p>`}}
async function signedPdf(meta,owner,sign){const{PDFDocument}=await import("pdf-lib"),d=await docDataOf(meta,owner),bytes=b64bytes(d);let pdf;
 if(isPdf(meta))pdf=await PDFDocument.load(bytes,{ignoreEncryption:true});
 else{pdf=await PDFDocument.create();const img=(meta.type||"").includes("png")?await pdf.embedPng(bytes):await pdf.embedJpg(bytes),pg=pdf.addPage([595,842]),sc=Math.min(555/img.width,802/img.height);pg.drawImage(img,{x:(595-img.width*sc)/2,y:(842-img.height*sc)/2,width:img.width*sc,height:img.height*sc})}
 const c=document.createElement("canvas");c.width=1190;c.height=1684;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,1190,1684);x.direction="rtl";x.textAlign="right";x.fillStyle="#0B0B0C";
 x.font="bold 52px Heebo, Arial, sans-serif";x.fillText("אישור וחתימה",1110,170);x.font="34px Heebo, Arial, sans-serif";
 [`מסמך: ${meta.name}`,`שם: ${sign.signer}`,`תאריך ושעה: ${new Date(sign.signedAt).toLocaleString(LOC)}`,`הצהרה: ${sign.ack}`].forEach((l,i)=>x.fillText(l,1110,270+i*62));
 const im=new Image();im.src=sign.sig;await im.decode();x.strokeStyle="#D4D4D8";x.lineWidth=2;x.strokeRect(80,560,1030,380);const sc=Math.min(990/im.width,340/im.height);x.drawImage(im,595-im.width*sc/2,750-im.height*sc/2,im.width*sc,im.height*sc);
 x.font="28px Heebo, Arial, sans-serif";x.fillStyle="#71717A";x.fillText("חתימה",1100,985);x.fillText("נחתם באפליקציית ProTrack",1100,1600);
 const png=await pdf.embedPng(await (await fetch(c.toDataURL("image/png"))).arrayBuffer()),pg=pdf.addPage([595,842]);pg.drawImage(png,{x:0,y:0,width:595,height:842});
 const out=await pdf.save(),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([out],{type:"application/pdf"}));a.download=`${meta.name} - חתום - ${sign.signer}.pdf`;document.body.appendChild(a);a.click();a.remove()}

/* coach: document cards */
const docCard=(m,on,act,arg)=>`<button class="c5-doc${on?" on":""}" data-act="${act}" data-arg="${esc(arg||m.id)}" aria-pressed="${!!on}"><span class="c5-ft${on?" r":""}">${isPdf(m)?"PDF":"IMG"}</span><span><b>${esc(m.name)}</b><small>${kb(m.size)}</small></span>${on?`<i>${ic("check")}</i>`:""}</button>`;
function wzDocs(){if(docLib===null){loadDocLib();return`<p class="s12 m40">טוען מסמכים…</p>`}const sel=wz.d.docs||[];
 return`<div class="c4-ph mt16" style="margin-bottom:6px"><b class="s14">מסמך לחתימה</b><span class="s12 red" style="margin-inline-start:auto">יחתמו עליו בכניסה הראשונה</span></div>
 <div class="c5-docs">${docLib.map(m=>docCard(m,sel.includes(m.id),"wzDoc")).join("")}<button class="c5-doc up" data-act="wzUp">${ic("plus")} העלאת קובץ</button></div><p class="s12 m40 mt4">${docLib.length?"אפשר לבחור יותר ממסמך אחד. ":""}PDF או תמונה, עד 3MB.</p>`}
const _wzStep5=wzStep;wzStep=function(i){const h=_wzStep5(i);return i===0?h+wzDocs():h};
const _wzSum5=wzSummary;wzSummary=function(i){const s=_wzSum5(i),n=(wz.d.docs||[]).length;return i===0&&n?`${s} · ${n} מסמכים לחתימה`:s};
function docsBox(t){const st=tdocs[t.email];if(!t.traineeUid)return"";if(!st){store.docsOfTrainee(t.traineeUid).then(r=>{tdocs[t.email]=r;render()}).catch(e=>{console.error(e);tdocs[t.email]={list:[],signs:[],err:1};render()});return`<div class="card p16 mt12"><b class="s14">מסמכים</b><p class="s12 m40 mt4">טוען…</p></div>`}
 return`<div class="card p16 mt12"><div class="row"><b class="s14">מסמכים</b><button class="c4-lnk" data-act="docAdd">+ מסמך</button></div>${st.list.map(d=>{const s=st.signs.find(x=>x.id===d.id);
  return`<div class="c5-row"><span class="c5-ft${s?" r":""}">${isPdf(d)?"PDF":"IMG"}</span><span><b>${esc(d.name)}</b><small>${s?`נחתם ${new Date(s.signedAt).toLocaleString(LOC,{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})}`:`נשלח ${dmy(d.sentAt)}`}</small></span><span class="crm-tag ${s?"ok":"mid"}">${s?"נחתם":"ממתין"}</span></div>
  <div class="c5-ra"><button class="mini" data-act="docView" data-arg="${esc(d.id)}">צפייה</button>${s?`<button class="mini dark" data-act="docSigned" data-arg="${esc(d.id)}">הורדת החתום</button>`:""}</div>`}).join("")||`<p class="s12 m40 mt8">עוד לא נשלחו מסמכים לחתימה.</p>`}</div>`}
const _drawer5=drawerHtml;drawerHtml=function(t){const h=_drawer5(t),k=h.indexOf('<label class="auth-l mt12">יעד');return k<0?h+docsBox(t):h.slice(0,k)+docsBox(t)+h.slice(k)};
function libCard(){if(docLib===null){loadDocLib();return""}
 return`<div class="card p16 mt16"><div class="row"><h3>המסמכים שלי</h3><button class="c4-lnk" data-act="libUp">+ העלאת קובץ</button></div><p class="s12 m40 mt4">הצהרת בריאות, תקנון וכל מסמך שהמתאמנים חותמים עליו. PDF או תמונה, עד 3MB.</p>
 ${docLib.map(m=>`<div class="c5-row"><span class="c5-ft">${isPdf(m)?"PDF":"IMG"}</span><span><b>${esc(m.name)}</b><small>${kb(m.size)} · ${dmy(m.date)}</small></span><button class="mini" data-act="libView" data-arg="${esc(m.id)}">צפייה</button><button class="crm-x" data-act="libDel" data-arg="${esc(m.id)}" aria-label="מחק את ${esc(m.name)}">×</button></div>`).join("")||`<p class="s13 m40 mt12">עוד לא העלית מסמכים.</p>`}</div>`}
const _me5=V.me;V.me=function(){const h=_me5();return role==="coach"?h+libCard():h};
function docViewModal(){const m=modal.meta;return`<div class="c4-mh"><h3>${esc(m.name)}</h3><button class="ib" data-act="close" aria-label="סגור">${ic("xx")}</button></div><div id="docPages" class="c5-pages mt12"></div>`}
function docAddModal(){return`<h3>מסמך לחתימה</h3><p class="s12 m40 mt4">המתאמן יתבקש לחתום עליו בכניסה הבאה לאפליקציה.</p><div class="c5-docs one mt12">${(docLib||[]).map(m=>docCard(m,false,"docSend")).join("")}<button class="c5-doc up" data-act="docUpSend">${ic("plus")} העלאת קובץ חדש</button></div><button class="ghost mt8" data-act="close">ביטול</button>`}
const _rm5=renderModal;renderModal=function(){if(modal?.t==="docView"||modal?.t==="docAdd"){mroot.innerHTML=`<div class="sheet${modal.t==="docView"?" c4-wide":""}"><div role="dialog" aria-modal="true">${modal.t==="docView"?docViewModal():docAddModal()}</div></div>`;if(modal.t==="docView")renderDocPages(modal.meta,modal.owner,document.getElementById("docPages"));return}_rm5()};

/* trainee: sign before entering the app */
let sg={i:0,strokes:[],cur:null};
const pendDocs=()=>{const d=S.myDocs;if(!d)return[];return d.list.filter(x=>!d.signs.some(s=>s.id===x.id))};
NONAV.add("sign");
V.sign=function(){const p=pendDocs(),m=p[0];if(!m){setTimeout(()=>{view="home";render()});return""}
 const all=S.myDocs.list.length,n=all-p.length+1,cn=S.coachPlan?.coachName||"המאמן שלך";
 return`<div class="c5-sign"><div class="auth-logo" dir="ltr"><i></i>ProTrack</div>${all>1?`<div class="c5-st">${S.myDocs.list.map((_,i)=>`<i class="${i<n?"on":""}"></i>`).join("")}</div>`:""}
 <h1>לפני שמתחילים</h1><p class="s13 m55" style="line-height:1.6">${esc(cn)} ביקש שתקרא/י ותחתום/י על "${esc(m.name)}".${all>1?` מסמך ${n} מתוך ${all}.`:""}</p>
 <div id="signPages" class="c5-pages${sg.full?" full":""}"></div><button class="btn2 c5-full" data-act="sgFull">${sg.full?"הקטנה":"פתיחה במסך מלא"}</button>
 <label class="c5-ck"><input type="checkbox" id="sgAck"><span>${ACK}</span></label>
 <div class="c5-pad"><small>חתימה</small><canvas id="sgPad" aria-label="אזור חתימה. חתמו עם האצבע או העכבר"></canvas><button class="c4-lnk" data-act="sgClear">נקה</button></div>
 <p id="sgErr" class="s12 red" aria-live="polite"></p><button class="btn" data-act="sgDone">חתימה והמשך</button></div>`};
function sigSetup(){const m=pendDocs()[0];if(!m)return;renderDocPages(m,"me",document.getElementById("signPages"));
 const c=document.getElementById("sgPad");if(!c)return;const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;c.width=r.width*dpr;c.height=r.height*dpr;const x=c.getContext("2d");x.scale(dpr,dpr);x.lineWidth=2.6;x.lineCap="round";x.lineJoin="round";x.strokeStyle="#0B0B0C";
 const draw=()=>{x.clearRect(0,0,r.width,r.height);sg.strokes.forEach(s=>{x.beginPath();s.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));if(s.length===1)x.lineTo(s[0][0]+.1,s[0][1]);x.stroke()})};draw();sg.draw=draw;
 const pt=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);sg.cur=[pt(e)];sg.strokes.push(sg.cur);draw();document.getElementById("sgErr").textContent=""};
 c.onpointermove=e=>{if(!sg.cur)return;sg.cur.push(pt(e));draw()};c.onpointerup=c.onpointercancel=()=>{sg.cur=null}}
const _r5=render;render=function(){_r5();if(view==="sign")sigSetup()};

Object.assign(A,{
 wzDoc(id){wzSync();const a=wz.d.docs||[];wz.d.docs=a.includes(id)?a.filter(x=>x!==id):[...a,id];render()},
 async wzUp(){wzSync();const m=await uploadDoc();if(m){wz.d.docs=[...(wz.d.docs||[]),m.id];render()}},
 async libUp(){if(await uploadDoc())render()},
 libView(id){const m=(docLib||[]).find(x=>x.id===id);if(m){modal={t:"docView",meta:m,owner:"lib"};renderModal()}},
 libDel(id){const m=(docLib||[]).find(x=>x.id===id);if(!m)return;modal={t:"confirm4",k:"libDel",id,title:`למחוק את "${m.name}"?`,body:"המסמך יימחק מהספרייה שלך. מתאמנים שכבר קיבלו אותו ימשיכו לראות אותו, והחתימות שלהם נשמרות.",ok:"כן, מחק"};renderModal()},
 docView(id){const t=curT(),d=tdocs[t?.email]?.list.find(x=>x.id===id);if(d){modal={t:"docView",meta:d,owner:t.traineeUid};renderModal()}},
 async docSigned(id){const t=curT(),st=tdocs[t?.email],d=st?.list.find(x=>x.id===id),s=st?.signs.find(x=>x.id===id);if(!d||!s)return;toast("מכין את הקובץ…");try{await signedPdf(d,t.traineeUid,s)}catch(e){console.error(e);toast("לא הצלחנו להכין את הקובץ")}},
 docAdd(){if(docLib===null)loadDocLib();modal={t:"docAdd"};renderModal()},
 async docSend(id){const t=curT(),m=(docLib||[]).find(x=>x.id===id);if(!t?.traineeUid||!m)return;modal=null;renderModal();toast("שולח…");
  try{const list=await store.docSend(t.traineeUid,m,tdocs[t.email]?.list);tdocs[t.email]={...(tdocs[t.email]||{signs:[]}),list};render();toast(`נשלח ל${fname(t.name)} לחתימה`)}catch(e){console.error(e);toast(errTxt(e))}},
 async docUpSend(){const m=await uploadDoc();if(m)A.docSend(m.id)},
 sgFull(){sg.full=!sg.full;const e=document.getElementById("signPages"),b=document.querySelector(".c5-full");if(e)e.classList.toggle("full",sg.full);if(b)b.textContent=sg.full?"הקטנה":"פתיחה במסך מלא"},
 sgClear(){sg.strokes=[];sg.draw?.()},
 async sgDone(){const m=pendDocs()[0],err=document.getElementById("sgErr");if(!m)return;
  if(!document.getElementById("sgAck").checked){err.textContent="סמנו קודם שקראתם את המסמך.";return}
  if(!sg.strokes.some(s=>s.length>2)){err.textContent="חסרה חתימה. חתמו בתוך המסגרת.";return}
  const c=document.getElementById("sgPad"),now=new Date().toISOString();
  const rec={id:m.id,docId:m.id,name:m.name,signedAt:now,date:now,signer:user?.displayName||store.usernameOf(user?.email)||"",ack:ACK,sig:c.toDataURL("image/png")};
  err.textContent="שומר…";try{await store.signDoc(rec);S.myDocs.signs.push(rec);sg={i:0,strokes:[],cur:null};if(pendDocs().length){render();window.scrollTo(0,0)}else{view="home";render();toast("תודה! המסמך נחתם")}}
  catch(e){console.error(e);err.textContent="השמירה נכשלה. בדקו את החיבור ונסו שוב."}},
});
const _yes5=A.yes4;A.yes4=function(){if(modal?.k==="libDel"){const id=modal.id,m=(docLib||[]).find(x=>x.id===id);modal=null;renderModal();if(!m)return;
 store.docDelete(m).then(()=>{docLib=docLib.filter(x=>x.id!==id);render();toast("נמחק")}).catch(e=>{console.error(e);toast(errTxt(e))});return}return _yes5()};
const _wzCreate5=A.wzCreate;A.wzCreate=async function(how){wzSync();const ids=[...(wz.d.docs||[])];await _wzCreate5(how);const c=wz.done;if(!c||!ids.length)return;
 const t=trainees.find(x=>x.email===c.email);if(!t?.traineeUid)return;let list=[];
 try{for(const id of ids){const m=(docLib||[]).find(x=>x.id===id);if(m)list=await store.docSend(t.traineeUid,m,list)}tdocs[t.email]={list,signs:[]}}
 catch(e){console.error(e);c.warn=(c.warn?c.warn+" ":"")+"המסמכים לחתימה לא נשלחו. אפשר לשלוח מהכרטיס של המתאמן.";render()}};



/* ================= v6: live chat (both sides) ================= */
Object.assign(IC,{mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',img:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
 reply:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v3"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 swap2:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',play:'<path d="M8 5v14l11-7z"/>',pause:'<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'});
const EMO=["👍","❤️","🔥","💪","👏","😂"];
const chat={st:null,un:null,who:null,tuid:null,reply:null,att:null,q:"",gf:"all",rec:null,tpl:false,sentTyping:0,readSent:"",audio:null};
const mediaCache={};
const meSide=()=>role==="coach"?"c":"t";
const chatItems=st=>[...(st?.tm||[]).map(m=>({...m,from:"t"})),...(st?.cm||[]).map(m=>({...m,from:"c"}))].sort((a,b)=>a.date<b.date?-1:1);
const otherState=()=>meSide()==="c"?(chat.st?.tst||{}):(chat.st?.cst||{});
const myState=()=>meSide()==="c"?(chat.st?.cst||{}):(chat.st?.tst||{});
const unreadFrom=(st,side)=>{const read=(side==="c"?st?.tst:st?.cst)?.readAt||"";return chatItems(st).filter(m=>m.from===side&&m.date>read).length};
const hm=d=>new Date(d).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"});
const durTxt=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;
/* availability */
function availNow(a){if(!a?.on)return null;const n=new Date(),d=n.getDay(),t=n.toTimeString().slice(0,5),inDay=(a.days||[]).includes(d);if(inDay&&t>=a.from&&t<a.to)return null;
 for(let i=0;i<8;i++){const x=new Date(n);x.setDate(n.getDate()+i);if(!(a.days||[]).includes(x.getDay()))continue;if(i===0&&t>=a.from)continue;return i===0?`היום ב-${a.from}`:i===1?`מחר ב-${a.from}`:`ביום ${DOW[x.getDay()]}׳ ב-${a.from}`}return"בקרוב"}
const availLine=a=>{if(!a?.on)return"";const ds=(a.days||[]).map(d=>DOW[d]+"׳");return a.msg||`זמין ${ds.length>2?ds[0]+"–"+ds[ds.length-1]:ds.join(" ")} ${a.from}–${a.to}. ההודעה תחכה עד אז.`};

/* ---------- bubbles ---------- */
function reactsOf(m){const a=(chat.st?.tst?.reacts||{})[m.id],b=(chat.st?.cst?.reacts||{})[m.id];return[a,b].filter(Boolean)}
function ticks(m){const r=otherState().readAt||"";return m.date<=r?`<span class="c6-tk on" aria-label="נקרא">✓✓</span>`:`<span class="c6-tk" aria-label="נשלח">✓</span>`}
function ctxHtml(m){const c=m.ctxCard||(m.ctx&&m.from==="t"&&!m.kind?{kind:"note",title:m.ctx}:null);if(!c)return"";return`<div class="c6-ctx"><i>${ic(c.kind==="meal"?"food":c.kind==="ex"?"dumb":"msg")}</i><span><b>${esc(c.title)}</b>${c.sub?`<small>${esc(c.sub)}</small>`:""}</span></div>`}
function mediaHtml(m){const x=m.media;if(!x)return"";const side=m.from;
 if(x.kind==="img")return`<button class="c6-img" data-act="c6Img" data-arg="${esc(m.id)}" style="aspect-ratio:${x.w||4}/${x.h||3}"><img data-media="${esc(x.id)}" data-side="${side}" data-ch="${x.chunks}" alt="תמונה"></button>`;
 return`<div class="c6-au"><button class="c6-pl" data-act="c6Play" data-arg="${esc(x.id)}|${side}|${x.chunks}" aria-label="נגן הודעה קולית">${ic(chat.audio?.id===x.id&&!chat.audio.el.paused?"pause":"play")}</button><span class="c6-wv">${[...Array(26)].map((_,i)=>`<i style="height:${6+((i*7919+x.id.charCodeAt(i%x.id.length))%18)}px"></i>`).join("")}</span><span class="s12">${durTxt(x.dur||0)}</span></div>`}
function bubble6(m){const me=meSide(),mine=m.from===me,rx=reactsOf(m),cn=role==="coach"?fname(curT()?.name):coachName().split(" ")[0];
 const rxs=rx.length?`<span class="c6-rx">${rx.join(" ")}</span>`:"";
 if(m.kind==="win")return"";/* v21: no win cards in the chat */
 if(m.kind==="pay"){const paid=m.paid||(chat.st?.tm||[]).some(x=>x.payId===m.id);
  return`<div class="c4-pc${paid?" ok":""}${mine?"":" them"}" data-mid="${esc(m.id)}"><small>בקשת תשלום${m.label?" · "+esc(m.label):""}</small><b>${nis(m.amount)}</b><span>${m.due?"עד "+new Date(m.due).toLocaleDateString(LOC):""}</span>${me==="t"&&!paid?`<button class="btn mt8" data-act="iPaid" data-arg="${esc(m.id)}">שילמתי</button>`:`<em>${paid?"שולם ✓":`${esc(cn)} רואה כפתור "שילמתי"`}</em>`}</div>`}
 if(m.kind==="req"){const r=(chat.st?.cst?.reqs||{})[m.id],L={ex:["swap2","בקשת שינוי תרגיל"],menu:["food","בקשת שינוי בתפריט"],days:["cal","שינוי ימי אימון"]}[m.req?.type]||["msg","בקשה"];
  return`<div class="c6-req${r?" done":""}${mine?" me":""}" data-mid="${esc(m.id)}"><div class="h">${ic(L[0])}${L[1]} · ${hm(m.date)}</div><div class="bd">${m.req?.title?`<b>${esc(m.req.title)}</b>`:""}${esc(m.text||"")}</div>
  <div class="ac">${r?`<span class="ok">✓ טופל${r.note?": "+esc(r.note):""}</span>`:me==="c"?`${m.req?.type!=="days"?`<button class="p" data-act="c6ReqDo" data-arg="${esc(m.id)}">${m.req?.type==="menu"?"עריכת התפריט":"החלף תרגיל בתוכנית"}</button>`:`<button class="p" data-act="c6ReqDo" data-arg="${esc(m.id)}">לתוכנית</button>`}<button data-act="c6Reply" data-arg="${esc(m.id)}">ענה בהודעה</button><button data-act="c6ReqDone" data-arg="${esc(m.id)}">סמן כטופל</button>`:`<span class="w">ממתין ל${esc(cn)}</span>`}</div>${rxs}</div>`}
 const rep=m.replyTo?`<div class="c6-rep">${esc((m.replyTo.text||"").slice(0,90))}</div>`:"";
 return`<div class="c6-b${mine?" me":""}" data-mid="${esc(m.id)}">${rep}${ctxHtml(m)}${mediaHtml(m)}${m.text?`<p>${esc(m.text)}</p>`:""}<small>${hm(m.date)}${mine?" "+ticks(m):""}</small>${rxs}</div>`}
function typingHtml(){const o=otherState(),last=chatItems(chat.st).filter(m=>m.from!==meSide()).pop();if(!o.typingAt||Date.now()-new Date(o.typingAt)>6000||(last&&last.date>o.typingAt))return"";
 return`<div class="c6-ty"><i></i><i></i><i></i></div>`}
function threadHtml(){const items=chatItems(chat.st),q=(chat.q||"").trim();let last="",h="";
 const list=q?items.filter(m=>(m.text||"").includes(q)||(m.req?.title||"").includes(q)):items;
 list.forEach(m=>{const d=dayISO(new Date(m.date));if(d!==last){h+=`<div class="c6-sep">${d===dayISO()?"היום":daysBetween(d,dayISO())===1?"אתמול":new Date(m.date).toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})}</div>`;last=d}h+=bubble6(m)});
 const a=role==="coach"?null:chat.st?.cst?.avail,away=availNow(a);
 if(away&&items.length&&items[items.length-1].from==="t")h+=`<div class="c6-away">🌙 ${esc(availLine(a))}</div>`;
 return(h||`<p class="c6-empty">${q?"לא נמצאו הודעות.":"עוד אין הודעות. כתבו את ההודעה הראשונה 👋"}</p>`)+typingHtml()}
function headHtml(){const coach=role==="coach",t=coach?curT():null,nm=coach?t?.name:coachName(),o=otherState(),seen=o.seenAt?Date.now()-new Date(o.seenAt):1e12;
 const away=coach?null:availNow(chat.st?.cst?.avail);
 const sub=away?`<small class="m40">חוזר ${esc(away)}</small>`:seen<150000?`<small class="on">מחובר עכשיו</small>`:o.seenAt?`<small class="m40">נראה לאחרונה ${ago(o.seenAt)}</small>`:`<small class="m40">${coach?"מתאמן":"המאמן שלך"}</small>`;
 return`<span class="av${coach?"":" r"}">${esc((nm||"?").trim()[0]||"?")}${seen<150000?"<i></i>":""}</span><span class="c6-hn"><b>${esc(nm||"")}${coach?"":" · המאמן שלך"}</b>${sub}</span>`}
function preHtml(){let h="";if(chat.reply){const m=chatItems(chat.st).find(x=>x.id===chat.reply);h+=`<div class="c6-pre">${ic("reply")}<span><b>תגובה ל${m?.from===meSide()?"הודעה שלך":"הודעה"}</b><small>${esc((m?.text||m?.req?.title||"").slice(0,70))}</small></span><button class="crm-x" data-act="c6Unreply" aria-label="בטל תגובה">×</button></div>`}
 if(chat.att){const a=chat.att;h+=`<div class="c6-pre att">${ic(a.kind==="req"?"swap2":a.ctxCard?.kind==="meal"?"food":"dumb")}<span><b>${esc(a.kind==="req"?{ex:"בקשת שינוי תרגיל",menu:"בקשת שינוי בתפריט",days:"שינוי ימי אימון"}[a.req.type]+(a.req.title?" · "+a.req.title:""):a.ctxCard.title)}</b>${a.ctxCard?.sub?`<small>${esc(a.ctxCard.sub)}</small>`:""}</span><button class="crm-x" data-act="c6Unatt" aria-label="הסר">×</button></div>`}
 if(chat.rec)h+=`<div class="c6-pre rec"><i class="dot"></i><span><b>מקליט… <span id="c6recT">0:00</span></b><small>עד דקה</small></span><button class="mini" data-act="recCancel">ביטול</button><button class="mini dark" data-act="recSend">שליחה</button></div>`;
 return h}
const QR_T=["👍 קיבלתי","סיימתי את האימון 💪","יש לי שאלה על התפריט"],QR_W=["המשקל כבד מדי","המשקל קל מדי","כואב לי ב…","איך מבצעים נכון?"],QR_C=["כל הכבוד על השבוע! 💪","איך הרגיש האימון?","אל תשכח/י לשקול מחר","קיבלתי, תודה!"];
function chipsHtml(inWs){if(role!=="coach")return(inWs?QR_W:QR_T).map(q=>`<button data-act="c6Q" data-arg="${esc(q)}">${esc(q)}</button>`).join("");
 const tp=S.chatTpl||[];return`<button class="tpl${chat.tpl?" on":""}" data-act="c6Tpl">★ התבניות שלי${tp.length?" · "+tp.length:""}</button>`+(chat.tpl?tp.map((q,i)=>`<button data-act="c6Q" data-arg="${esc(q)}">${esc(q.length>40?q.slice(0,40)+"…":q)}</button><button class="x" data-act="c6TplDel" data-arg="${i}" aria-label="מחק תבנית">×</button>`).join("")||`<span class="s12 m40">עוד אין תבניות</span>`:QR_C.map(q=>`<button data-act="c6Q" data-arg="${esc(q)}">${esc(q)}</button>`).join(""))+`<button class="sv" data-act="c6TplAdd">+ שמור כתבנית</button>`}
function chatBox(opts={}){const coach=role==="coach";
 return`<div class="c6${opts.sheet?" sheet6":""}${opts.full?" full6":""}"><div class="c6-top">${opts.full?`<button class="ib" data-act="c6Back" aria-label="חזרה">${ic("right")}</button>`:""}<div class="c6-hd" id="c6hd">${headHtml()}</div></div>${opts.search?`<label class="c6-srch">${ic("search")}<input data-in="c6q" value="${esc(chat.q)}" placeholder="חיפוש בהודעות…" aria-label="חיפוש בהודעות"></label>`:""}
 <div class="c6-th" id="c6th" role="log" aria-live="polite">${threadHtml()}</div><div class="c6-qr" id="c6qr">${chipsHtml(opts.ws)}</div><div id="c6pre">${preHtml()}</div>
 <div class="c6-in">${coach?`<button class="mini" data-act="payReq">₪ בקשת תשלום</button>`:""}<button class="c6-ib" data-act="c6Plus" aria-label="${coach?"צירוף תמונה":"צירוף ובקשות"}">${ic(coach?"img":"plus")}</button><input id="c6txt" class="field sm" data-ph="1" placeholder="כתוב${coach?" ל"+esc(fname(curT()?.name)):"/י ל"+esc(coachName().split(" ")[0])}…" aria-label="הודעה" enterkeyhint="send" autocomplete="off"><button class="c6-ib" data-act="recStart" aria-label="הקלטה קולית">${ic("mic")}</button><button class="ib red" data-act="c6Send" aria-label="שלח">${ic("send")}</button></div></div>`}
async function loadMedia(){document.querySelectorAll("img[data-media]:not([src])").forEach(async el=>{const id=el.dataset.media;try{if(!mediaCache[id])mediaCache[id]=await store.mediaGet(chat.tuid,el.dataset.side,{id,chunks:+el.dataset.ch});el.src=mediaCache[id]}catch(e){console.error(e)}})}
function paint(){const th=document.getElementById("c6th");if(!th)return false;const near=th.scrollHeight-th.scrollTop-th.clientHeight<120;th.innerHTML=threadHtml();if(near||!chat.painted){th.scrollTop=th.scrollHeight;chat.painted=true}
 const hd=document.getElementById("c6hd");if(hd)hd.innerHTML=headHtml();loadMedia();markRead();return true}
const paintPre=()=>{const e=document.getElementById("c6pre");if(e)e.innerHTML=preHtml()};
function markRead(){if(!chat.st||document.visibilityState!=="visible"||!document.getElementById("c6th"))return;const other=meSide()==="c"?"t":"c",l=chatItems(chat.st).filter(m=>m.from===other).pop();if(!l||l.date<=(myState().readAt||"")||chat.readSent===l.date)return;
 chat.readSent=l.date;const now=new Date().toISOString();store.chatState(chat.tuid,meSide(),{readAt:now,seenAt:now}).catch(e=>console.error(e));
 if(role==="coach"){const t=curT(),ms=chat.st.tm||[];if(t&&ms.length&&(!t.msgRead||ms[0].date>t.msgRead)){t.msgRead=ms[0].date;store.updateTrainee(t.email,{msgRead:t.msgRead}).catch(()=>{})}}}
/* ---------- listeners ---------- */
function chatStop(){if(chat.un){chat.un();chat.un=null}chat.who=null;chat.st=null;chat.painted=false}
function chatStart(t){const key=t?t.email:"me";if(chat.who===key)return;chatStop();chat.who=key;chat.tuid=t?t.traineeUid:null;if(t&&!t.traineeUid)return;
 chat.un=store.chatListen(chat.tuid,st=>{const before=chat.st;chat.st=st;
  if(role==="coach"){if(tv.data){tv.data.messages=st.tm;tv.data.chat={msgs:st.cm}}if(tsum[t.email]?.data){tsum[t.email].data.messages=st.tm;tsum[t.email].data.chat={msgs:st.cm}}}
  else{S.messages=st.tm;S.coachChat={msgs:st.cm}}
  if(!paint()){const u0=before?unreadFrom(before,meSide()==="c"?"t":"c"):-1,u1=unreadFrom(st,meSide()==="c"?"t":"c");if(u0!==u1&&!modal&&["home","session"].includes(view))render()}});
 store.chatState(chat.tuid,meSide(),{seenAt:new Date().toISOString()}).catch(()=>{})}
setInterval(()=>{if(!chat.st)return;const hd=document.getElementById("c6hd");if(hd){hd.innerHTML=headHtml();const th=document.getElementById("c6th");if(th){const ty=th.querySelector(".c6-ty"),want=typingHtml();if(!!ty!==!!want)paint()}}},2500);
setInterval(()=>{if(chat.un&&document.visibilityState==="visible")store.chatState(chat.tuid,meSide(),{seenAt:new Date().toISOString()}).catch(()=>{})},60000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")markRead()});
document.addEventListener("input",e=>{if(e.target?.id!=="c6txt"||!chat.st)return;const n=Date.now();if(n-chat.sentTyping>3000){chat.sentTyping=n;store.chatState(chat.tuid,meSide(),{typingAt:new Date().toISOString()}).catch(()=>{})}});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target?.id==="c6txt"){e.preventDefault();A.c6Send()}});
/* long press / right click on a bubble */
let lpT=null;
document.addEventListener("pointerdown",e=>{const b=e.target.closest?.("[data-mid]");if(!b||e.target.closest("button,a,input"))return;clearTimeout(lpT);lpT=setTimeout(()=>{lpT=null;openLp(b.dataset.mid)},450)});
["pointerup","pointercancel","pointermove"].forEach(ev=>document.addEventListener(ev,e=>{if(ev==="pointermove"&&Math.abs(e.movementX)+Math.abs(e.movementY)<3)return;clearTimeout(lpT)}));
document.addEventListener("contextmenu",e=>{const b=e.target.closest?.("[data-mid]");if(b){e.preventDefault();openLp(b.dataset.mid)}});
function openLp(mid){const m=chatItems(chat.st).find(x=>x.id===mid);if(!m)return;navigator.vibrate?.(15);chat.lpPrev=modal;modal={t:"lp6",mid,prev:modal};renderModal()}
function lpModal(){const m=chatItems(chat.st).find(x=>x.id===modal.mid),mine=(myState().reacts||{})[modal.mid];
 return`<div class="c6-lpe">${EMO.map(e=>`<button class="${mine===e?"on":""}" data-act="c6React" data-arg="${esc(modal.mid)}|${e}" aria-label="תגובה ${e}">${e}</button>`).join("")}</div>
 <div class="c6-lpm">${m?.kind==="win"||m?.kind==="pay"?"":`<button data-act="c6Reply" data-arg="${esc(modal.mid)}">${ic("reply")} תגובה להודעה</button>`}${m?.text?`<button data-act="c6Copy" data-arg="${esc(modal.mid)}">${ic("copy")} העתקה</button>`:""}${role==="coach"&&m?.from==="c"&&m?.text?`<button data-act="c6TplFrom" data-arg="${esc(modal.mid)}">★ שמירה כתבנית</button>`:""}</div><button class="ghost mt8" data-act="close">סגירה</button>`}
/* trainee: requests */
function reqModal(){const p=S.coachPlan,mn=S.coachMenu,k=modal.k;
 if(k==="ex"){const ws=p?p.cycle.map(c=>p.workouts[c]):[];return`<h3>איזה תרגיל לשנות?</h3><div class="stack mt12">${ws.map(w=>`<p class="lb2">אימון ${esc(w.letter)} · ${esc(w.name)}</p>${w.exercises.map(e=>`<button class="c4-li" data-act="c6ReqPick" data-arg="ex|${esc(e.name)} · אימון ${esc(w.letter)}"><span><b>${esc(e.name)}</b><small>${e.sets}×${esc(e.repsLabel||e.reps)}</small></span><i>›</i></button>`).join("")}`).join("")||`<p class="s13 m40">עוד אין תוכנית.</p>`}</div><button class="ghost mt8" data-act="close">ביטול</button>`}
 const ms=(mn?.meals||[]);return`<h3>מה לשנות בתפריט?</h3><div class="stack mt12">${ms.map(x=>{const items=(x.list&&x.list.length?x.list.map(i=>i.name):String(x.items||"").split("\n").map(s=>s.split("·")[0].trim())).filter(Boolean);return`<p class="lb2">${esc(x.name)}</p>${items.map(i=>`<button class="c4-li" data-act="c6ReqPick" data-arg="menu|${esc(x.name)} · ${esc(i)}"><span><b>${esc(i)}</b></span><i>›</i></button>`).join("")||`<button class="c4-li" data-act="c6ReqPick" data-arg="menu|${esc(x.name)}"><span><b>כל הארוחה</b></span><i>›</i></button>`}`}).join("")||`<p class="s13 m40">עוד אין תפריט.</p>`}</div><button class="ghost mt8" data-act="close">ביטול</button>`}
function plusModal(){return`<h3>מה לשלוח?</h3><div class="stack mt12"><button class="c6-pm on" data-act="c6ReqOpen" data-arg="ex">${ic("swap2")}<span><b>בקשת שינוי תרגיל</b><small>בחר/י תרגיל מהתוכנית שלך</small></span></button><button class="c6-pm" data-act="c6ReqOpen" data-arg="menu">${ic("food")}<span><b>בקשת שינוי בתפריט</b><small>מוצר שלא מתאים לך</small></span></button><button class="c6-pm" data-act="c6ReqOpen" data-arg="days">${ic("cal")}<span><b>שינוי ימי אימון</b><small>למשל: השבוע לא אוכל בשלישי</small></span></button><button class="c6-pm" data-act="c6Photo">${ic("img")}<span><b>תמונה</b><small>צלחת, ביצוע תרגיל או התקדמות</small></span></button></div><button class="ghost mt8" data-act="close">ביטול</button>`}
function imgModal(){return`<div class="c4-mh"><h3>תמונה</h3><button class="ib" data-act="close" aria-label="סגור">${ic("xx")}</button></div><img class="c6-full" src="${mediaCache[modal.id]||""}" alt="תמונה">`}
/* ---------- trainee chat screen and in-workout sheet ---------- */
/* v17b: chat is a tab, the nav stays visible */
V.chat=function(){if(!chat.who)chatStart(null);chat.painted=false;return`<div class="c6-page">${chatBox({full:true})}</div>`};
function wsSheetHtml(){const c=sess?sess.sets.find(s=>!s.done):null,el=sess?Math.round((Date.now()-sess.started)/1000):0;
 return`<div class="c6-run"><i></i><span>האימון ממשיך ברקע${c?` · ${esc(c.exerciseName)} · סט ${c.setNumber}`:""}</span><b id="c6runT">${durTxt(el)}</b><button class="ib" data-act="close" aria-label="חזרה לאימון">${ic("xx")}</button></div>${chatBox({sheet:true,ws:true})}`}
setInterval(()=>{const e=document.getElementById("c6runT");if(e&&sess)e.textContent=durTxt(Math.round((Date.now()-sess.started)/1000))},1000);
/* home and workout entry points: unread badge */
const tUnread=()=>role==="coach"||!chat.st?0:unreadFrom(chat.st,"c");
const _vh6=V.home;V.home=function(){const h=_vh6(),n=tUnread();return n?h.replace(/(<button class="ib" data-act="msgCoach"[^>]*>)/,`$1<span class="c6-bd">${n}</span>`):h};
const _vs6=V.session;V.session=function(){const h=_vs6(),n=tUnread();return h.replace(/<button class="msg" data-act="msgCoach" data-arg="([^"]*)">[\s\S]*?<\/button>/,(_,a)=>`<button class="c6-wsb" data-act="msgCoach" data-arg="${a}" aria-label="צ'אט עם המאמן">${ic("msg")}${n?`<span class="c6-bd">${n}</span>`:""}</button>`)};
/* ---------- coach: chat tab ---------- */
function galleryHtml(){const items=chatItems(chat.st).filter(m=>m.media?.kind==="img"),f=chat.gf,tag=m=>m.ctxCard?.kind==="meal"?"meal":m.ctxCard?.kind==="ex"?"ex":"other";
 const list=items.filter(m=>f==="all"||tag(m)===f).reverse();
 return`<div class="card c4-p"><div class="c4-ph"><h3>גלריה</h3><span class="s12 m40">${items.length} תמונות</span></div><div class="chips">${[["all","הכל"],["meal","ארוחות"],["ex","ביצועים"],["other","אחר"]].map(([k,l])=>`<button class="chip sm${f===k?" on":""}" data-act="c6Gf" data-arg="${k}">${l}</button>`).join("")}</div>
 <div class="c6-gal mt8">${list.map(m=>`<button data-act="c6Img" data-arg="${esc(m.id)}"><img data-media="${esc(m.media.id)}" data-side="${m.from}" data-ch="${m.media.chunks}" alt=""></button>`).join("")||`<p class="s12 m40">עוד אין תמונות בצ'אט.</p>`}</div></div>`}
tChat=function(t){chatStart(t);chat.painted=false;const p=t.payment||{},pays=(t.payments||[]).slice().reverse();
 const side=`<div class="stack"><div class="card c4-p"><div class="c4-ph"><h3>היסטוריית תשלומים</h3><span class="s12 m40">סה״כ ${nis(pays.reduce((a,x)=>a+(+x.amount||0),0))}</span></div>${payState(t)?`<p class="mt4"><span class="crm-tag ${payState(t).cls}">${payState(t).txt}</span> <span class="s12 m40">${p.paidUntil?"שולם עד "+new Date(p.paidUntil).toLocaleDateString(LOC):""}</span></p>`:""}
 ${pays.slice(0,6).map(x=>`<div class="crm-kv"><span>${new Date(x.date).toLocaleDateString(LOC,{month:"long",year:"numeric"})}</span><span class="crm-tag ok">${nis(x.amount)}</span></div>`).join("")||`<p class="s13 m40">עוד אין תשלומים.</p>`}
 <button class="btn mt12" data-act="markPaid4">התקבל תשלום לחודש נוסף</button>
 <details class="mt12"><summary class="s13">הגדרות תשלום</summary><div class="grid2 mt8"><label class="c4-f"><span>מחיר לחודש (₪)</span><input id="payAmt" class="field sm" inputmode="numeric" value="${p.amount||""}"></label><label class="c4-f"><span>שולם עד</span><input id="payUntil" class="field sm" type="date" value="${esc(p.paidUntil||"")}"></label></div><label class="c4-tg2"><input type="checkbox" id="payRem"${p.remind!==false?" checked":""}><span>תזכורת 3 ימים לפני</span></label><label class="c4-tg2"><input type="checkbox" id="payShow"${curT()?.payShow!==false?" checked":""}><span>הצג למתאמן את המחיר ואת תאריך התשלום</span></label><button class="btn2 mt8" data-act="savePay4">שמור</button></details></div>${galleryHtml()}</div>`;
 return`<div class="c4-cg mt16"><div class="card c6-card">${chatBox({search:true})}</div>${side}</div>`};
IN.c6q=v=>{chat.q=v;const th=document.getElementById("c6th");if(th){th.innerHTML=threadHtml();loadMedia()}};
/* coach me: availability */
function availCard(){const a=S.settings.avail||{on:false,days:[0,1,2,3,4],from:"08:00",to:"20:00",msg:""};
 return`<div class="card p16 mt16"><div class="row"><div><h3>שעות זמינות</h3><p class="s12 m40 mt4">לא חובה. כשכבוי, המתאמנים לא רואים כלום.</p></div><button class="tgl${a.on?" on":""}" data-act="avOn" role="switch" aria-checked="${!!a.on}" aria-label="להציג שעות זמינות"><i></i></button></div>
 ${a.on?`<div class="chips mt12">${DOW.map((d,j)=>`<button class="chip${(a.days||[]).includes(j)?" on":""}" data-act="avDay" data-arg="${j}">${d}</button>`).join("")}</div><div class="grid2 mt12"><label class="c4-f"><span>מ-</span><input id="avFrom" class="field sm" type="time" value="${esc(a.from)}"></label><label class="c4-f"><span>עד</span><input id="avTo" class="field sm" type="time" value="${esc(a.to)}"></label></div>
 <label class="c4-f mt12"><span>ההודעה שהמתאמן יראה מחוץ לשעות</span><input id="avMsg" class="field sm" value="${esc(a.msg||"")}" placeholder="${esc(availLine({...a,msg:""}))}"></label><button class="btn2 mt12" data-act="avSave">שמור</button>`:""}</div>`}
const _me6=V.me;V.me=function(){const h=_me6();return role==="coach"?h+availCard():h};
/* ---------- wins (trainee app sends them to the chat) ---------- */
function sendWin(key,w){return;/* v21: wins no longer post to the chat */S.settings.wins=S.settings.wins||{};if(S.settings.wins[key])return;S.settings.wins[key]=1;store.meta();
 const rec={id:uid(),date:new Date().toISOString(),kind:"win",from:"trainee",...w};S.messages.unshift(rec);store.chatSendT(rec).catch(e=>console.error(e))}
const _finish6=finish;finish=function(){if(!sess||!isTraineeAcct())return _finish6();const prev={};records().forEach(r=>prev[r.n]=r.v);const done=sess.sets.filter(s=>s.done);_finish6();
 const best={};done.forEach(s=>{if(s.bodyweight||!+s.weight)return;const v=+s.weight;if(!best[s.exerciseName]||v>best[s.exerciseName].v)best[s.exerciseName]={v,r:s.reps}});
 Object.entries(best).forEach(([n,b])=>{if(prev[n]&&b.v>prev[n])sendWin(`pr:${n}:${b.v}`,{icon:"🏆",title:`שיא חדש ב${n}!`,sub:`${b.v} ק״ג × ${b.r||""} · עלייה של ${Math.round((b.v-prev[n])*10)/10} ק״ג`})});
 const p=S.coachPlan;if(p){const pl=plannedDays(ensureDays(p)),wk=weekCount(S.workouts);if(pl&&wk>=pl)sendWin(`wk:${dayISO(weekStart())}`,{icon:"🔥",title:"שבוע מלא!",sub:`כל ${pl} האימונים של השבוע הושלמו`})}};
const _saveKg6=A.saveKg;A.saveKg=function(...a){const r=_saveKg6.apply(this,a);if(isTraineeAcct()&&S.weights.length>1){const first=+S.weights[S.weights.length-1].kg,now=+S.weights[0].kg,lost=Math.floor(first-now);if(lost>=1)sendWin(`kg:${lost}`,{icon:"⚖️",title:`ירדת ${lost} ק״ג!`,sub:`מ-${first} ל-${now} ק״ג`})}return r};
/* ---------- modals ---------- */
const _rm6=renderModal;renderModal=function(){const t=modal?.t;
 if(t==="chatSheet"){mroot.innerHTML=`<div class="sheet c6-ws"><div role="dialog" aria-modal="true" aria-label="צ'אט עם המאמן">${wsSheetHtml()}</div></div>`;chat.painted=false;paint();return}
 if(["lp6","plus6","req6","img6"].includes(t)){const h=t==="lp6"?lpModal():t==="plus6"?plusModal():t==="req6"?reqModal():imgModal();mroot.innerHTML=`<div class="sheet${t==="img6"?" c4-wide":""}"><div role="dialog" aria-modal="true">${h}</div></div>`;return}
 _rm6()};
function backToChat(){const prev=modal?.prev;modal=prev&&prev.t==="chatSheet"?prev:null;renderModal()}
/* ---------- actions ---------- */
async function sendMsg(extra){const coach=role==="coach",inp=document.getElementById("c6txt"),txt=(inp?.value||"").trim(),now=new Date().toISOString();
 const base={id:uid(),date:now,...extra};if(txt)base.text=txt.slice(0,1500);if(chat.reply){const r=chatItems(chat.st).find(x=>x.id===chat.reply);if(r)base.replyTo={id:r.id,text:(r.text||r.req?.title||"").slice(0,120)}}
 if(chat.att&&!extra?.media){if(chat.att.kind==="req"){base.kind="req";base.req=chat.att.req}else base.ctxCard=chat.att.ctxCard}
 if(!base.text&&!base.media&&base.kind!=="req"){inp?.focus();return}
 chat.reply=null;chat.att=null;if(inp){inp.value="";inp.placeholder=role==="coach"?`כתוב ל${fname(curT()?.name)}…`:`כתוב/י ל${coachName().split(" ")[0]}…`}paintPre();
 if(!chat.st){toast("הצ'אט עוד נטען, נסו שוב בעוד רגע");return}try{if(coach){const t=curT();const cur=chat.st.cm||[];await store.chatSetC(t.traineeUid,[...cur,base].slice(-300))}else{base.from="trainee";await store.chatSendT(base)}}catch(e){console.error(e);toast(errTxt(e))}
 store.chatState(chat.tuid,meSide(),{typingAt:""}).catch(()=>{});chat.sentTyping=0}
function compressImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const sc=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res({data:c.toDataURL("image/jpeg",.78),w:c.width,h:c.height})};im.onerror=rej;im.src=u})}
const blobToData=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)});
Object.assign(A,{
 msgCoach(ctx){if(role==="coach")return;let card=null;if(ctx){const c=sess?sess.sets.find(s=>!s.done):null;card={kind:"ex",title:ctx,sub:c?`סט ${c.setNumber} · ${c.bodyweight?"משקל גוף":(c.weight||0)+" ק״ג"} × ${c.reps||c.targetReps||""}`:""};if(/ארוח|תפריט/.test(ctx))card.kind="meal"}
  chat.att=card?{ctxCard:card}:null;chat.reply=null;if(!chat.who)chatStart(null);
  if(view==="session"){modal={t:"chatSheet"};renderModal()}else{view="chat";render()}setTimeout(()=>document.getElementById("c6txt")?.focus(),80)},
 c6Back(){view="home";render()},
 c6Send(){sendMsg()},
 c6Q(q){const e=document.getElementById("c6txt");if(!e)return;if(q.endsWith("…")){e.value=q.slice(0,-1);e.focus();return}e.value=q;if(role!=="coach"&&!q.includes("…"))sendMsg();else e.focus()},
 c6Reply(id){chat.reply=id;if(modal?.t==="lp6")backToChat();paintPre();document.getElementById("c6txt")?.focus()},
 c6Unreply(){chat.reply=null;paintPre()},c6Unatt(){chat.att=null;paintPre()},
 async c6React(a){const[id,e]=a.split("|"),cur=(myState().reacts||{})[id];const v=cur===e?"":e;if(modal?.t==="lp6")backToChat();
  if(chat.st){const k=meSide()==="c"?"cst":"tst";chat.st[k]={...chat.st[k],reacts:{...(chat.st[k]?.reacts||{}),[id]:v}};paint()}
  try{await store.chatState(chat.tuid,meSide(),{reacts:{[id]:v}})}catch(err){console.error(err)}},
 c6Copy(id){const m=chatItems(chat.st).find(x=>x.id===id);backToChat();navigator.clipboard?.writeText(m?.text||"").then(()=>toast("הועתק"),()=>{})},
 c6Plus(){if(role==="coach")return A.c6Photo();modal={t:"plus6",prev:modal};renderModal()},
 c6ReqOpen(k){if(k==="days"){backToChat();chat.att={kind:"req",req:{type:"days",title:""}};paintPre();const e=document.getElementById("c6txt");if(e){e.placeholder="מה לשנות? למשל: השבוע לא אוכל בשלישי";e.focus()}return}modal={t:"req6",k,prev:modal.prev};renderModal()},
 c6ReqPick(a){const i=a.indexOf("|"),type=a.slice(0,i),title=a.slice(i+1);backToChat();chat.att={kind:"req",req:{type,title}};paintPre();const e=document.getElementById("c6txt");if(e){e.placeholder="למה? למשל: כואב לי בכתף בתנועה הזאת";e.focus()}},
 async c6Photo(){const f=await pickFile2("image/*");if(modal?.t==="plus6")backToChat();if(!f)return;if(!/^image\//.test(f.type)){toast("אפשר לשלוח תמונה");return}
  toast("שולח תמונה…");try{const{data,w,h}=await compressImg(f);if(data.length>2.4e6){toast("התמונה גדולה מדי");return}const m=await store.mediaPut(chat.tuid,meSide(),data);mediaCache[m.id]=data;
   const extra={media:{kind:"img",id:m.id,chunks:m.chunks,w,h}};if(chat.att?.ctxCard)extra.ctxCard=chat.att.ctxCard;await sendMsg(extra)}catch(e){console.error(e);toast("שליחת התמונה נכשלה")}},
 c6Img(id){const m=chatItems(chat.st).find(x=>x.id===id),mid=m?.media?.id;if(!mid)return;const go2=()=>{modal={t:"img6",id:mid,prev:modal};renderModal()};if(mediaCache[mid])go2();else store.mediaGet(chat.tuid,m.from,m.media).then(d=>{mediaCache[mid]=d;go2()})},
 async c6Play(a){const[id,side,ch]=a.split("|");if(chat.audio?.id===id){const el=chat.audio.el;el.paused?el.play():el.pause();paint();return}
  if(chat.audio)chat.audio.el.pause();try{if(!mediaCache[id])mediaCache[id]=await store.mediaGet(chat.tuid,side,{id,chunks:+ch});const el=new Audio(mediaCache[id]);chat.audio={id,el};el.onended=el.onpause=()=>paint();await el.play();paint()}catch(e){console.error(e);toast("לא הצלחנו לנגן")}},
 async recStart(){if(chat.rec)return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("ההקלטה לא נתמכת בדפדפן הזה");return}
  try{const s=await navigator.mediaDevices.getUserMedia({audio:true}),mt=["audio/webm;codecs=opus","audio/mp4","audio/webm"].find(x=>MediaRecorder.isTypeSupported(x))||"";const r=new MediaRecorder(s,mt?{mimeType:mt,audioBitsPerSecond:24000}:{}),parts=[];
   r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};r.start(250);chat.rec={r,s,parts,t0:Date.now()};paintPre();
   chat.recT=setInterval(()=>{const sec=(Date.now()-chat.rec.t0)/1000,e=document.getElementById("c6recT");if(e)e.textContent=durTxt(sec);if(sec>=60)A.recSend()},300)}catch(e){console.error(e);toast("אין גישה למיקרופון")}},
 recCancel(){const r=chat.rec;if(!r)return;clearInterval(chat.recT);try{r.r.stop()}catch{}r.s.getTracks().forEach(t=>t.stop());chat.rec=null;paintPre()},
 async recSend(){const r=chat.rec;if(!r)return;clearInterval(chat.recT);chat.rec=null;paintPre();const dur=Math.min(60,Math.round((Date.now()-r.t0)/1000));
  await new Promise(res=>{r.r.onstop=res;try{r.r.stop()}catch{res()}});r.s.getTracks().forEach(t=>t.stop());if(dur<1)return;
  try{const blob=new Blob(r.parts,{type:r.r.mimeType||"audio/webm"}),data=await blobToData(blob);if(data.length>2.4e6){toast("ההקלטה ארוכה מדי");return}toast("שולח הקלטה…");const m=await store.mediaPut(chat.tuid,meSide(),data);mediaCache[m.id]=data;await sendMsg({media:{kind:"audio",id:m.id,chunks:m.chunks,type:blob.type,dur}})}catch(e){console.error(e);toast("שליחת ההקלטה נכשלה")}},
 c6Tpl(){chat.tpl=!chat.tpl;const e=document.getElementById("c6qr");if(e)e.innerHTML=chipsHtml()},
 c6TplAdd(){const e=document.getElementById("c6txt"),v=(e?.value||"").trim();if(!v){toast("כתוב קודם את ההודעה, ואז שמור אותה כתבנית");e?.focus();return}S.chatTpl=[...(S.chatTpl||[]).filter(x=>x!==v),v];store.meta();chat.tpl=true;const q=document.getElementById("c6qr");if(q)q.innerHTML=chipsHtml();toast("נשמר בתבניות")},
 c6TplFrom(id){const m=chatItems(chat.st).find(x=>x.id===id);backToChat();if(!m?.text)return;S.chatTpl=[...(S.chatTpl||[]).filter(x=>x!==m.text),m.text];store.meta();chat.tpl=true;const q=document.getElementById("c6qr");if(q)q.innerHTML=chipsHtml();toast("נשמר בתבניות")},
 c6TplDel(i){S.chatTpl=(S.chatTpl||[]).filter((_,j)=>j!==+i);store.meta();const q=document.getElementById("c6qr");if(q)q.innerHTML=chipsHtml()},
 c6Gf(k){chat.gf=k;render()},
 async c6ReqDone(id,note){const t=curT();if(!t)return;const v={s:"done",note:typeof note==="string"?note:"",at:new Date().toISOString()};if(chat.st){chat.st.cst={...chat.st.cst,reqs:{...(chat.st.cst?.reqs||{}),[id]:v}};paint()}
  try{await store.chatState(t.traineeUid,"c",{reqs:{[id]:v}})}catch(e){console.error(e);toast(errTxt(e))}},
 c6ReqDo(id){const m=chatItems(chat.st).find(x=>x.id===id);if(!m)return;const t=curT();cv.reqId=id;
  if(m.req?.type==="menu"){if(tv.data?.menu)A.menuEdit();else A.menuNew();return}
  ttab="plan";ped=null;render();if(m.req?.type!=="ex"||!ped?.plan)return;const nm=(m.req.title||"").split(" · ")[0];
  const wi=ped.plan.cycle.findIndex(k=>ped.plan.workouts[k].exercises.some(e=>e.name===nm));if(wi<0){toast("התרגיל כבר לא בתוכנית");return}
  ped.wi=wi;render();const i=curEx().exercises.findIndex(e=>e.name===nm);if(i>=0)A.peSwap(i)},
 avOn(){const a=S.settings.avail||{on:false,days:[0,1,2,3,4],from:"08:00",to:"20:00",msg:""};a.on=!a.on;S.settings.avail=a;store.meta();pushAvail();render()},
 avDay(j){const a=S.settings.avail;const d=+j;a.days=a.days.includes(d)?a.days.filter(x=>x!==d):[...a.days,d].sort();render()},
 avSave(){const a=S.settings.avail;a.from=document.getElementById("avFrom").value||a.from;a.to=document.getElementById("avTo").value||a.to;a.msg=document.getElementById("avMsg").value.trim();store.meta();pushAvail();toast("נשמר")},
});
function pushAvail(){const a=S.settings.avail;trainees.filter(t=>t.traineeUid).forEach(t=>store.chatState(t.traineeUid,"c",{avail:a}).catch(e=>console.error(e)))}
function pickFile2(accept){return new Promise(res=>{const i=document.createElement("input");i.type="file";i.accept=accept;i.onchange=()=>res(i.files[0]||null);i.click()})}
/* when a request led to swapping an exercise, mark it handled */
const _pick6=A.pick;A.pick=function(name){const swap=modal?.ctx==="pe-swap",old=swap?curEx().exercises[modal.idx]?.name:"";const r=_pick6(name);
 if(swap&&cv.reqId){const id=cv.reqId;cv.reqId=null;A.c6ReqDone(id,`הוחלף ב${name}. לא לשכוח "שלח"`);toast("סומן כטופל. עכשיו לשלוח את התוכנית")}return r};
const _meSend6=A.meSend;A.meSend=async function(){const id=cv.reqId;await _meSend6();if(id&&!modal){cv.reqId=null;A.c6ReqDone(id,"התפריט עודכן")}};
/* start/stop listeners with the views */
const _r6=render;render=function(){if(role==="coach"){if(view==="ctrainee"){const t=curT();if(t&&tv.email===t.email&&tv.status==="ok")chatStart(t)}else if(chat.who&&chat.who!=="me")chatStop()}_r6();if(document.getElementById("c6th")){chat.painted=false;paint()}};



/* ================= v7: WhatsApp-style chat list ================= */
function lastPreview(m){if(!m)return"עוד אין הודעות";if(m.kind==="pay")return"₪ בקשת תשלום";if(m.kind==="win")return`${m.icon||"🏆"} ${m.title}`;if(m.kind==="req")return`בקשה: ${m.req?.title||m.text||""}`;
 if(m.media?.kind==="img")return`📷 ${m.text||"תמונה"}`;if(m.media?.kind==="audio")return`🎤 הודעה קולית (${durTxt(m.media.dur||0)})`;return m.text||""}
function convos(){return trainees.filter(t=>t.traineeUid).map(t=>{const d=trData(t),ms=[...(d?.messages||[]).map(m=>({...m,f:"t"})),...(d?.chat?.msgs||[]).map(m=>({...m,f:"c"}))].sort((a,b)=>a.date<b.date?1:-1);return{t,last:ms[0],n:unreadOf(t)}})
 .sort((a,b)=>(b.n?1:0)-(a.n?1:0)||((b.last?.date||"")>(a.last?.date||"")?1:-1))}
const convoTime=d=>{if(!d)return"";const x=new Date(d),dd=daysBetween(dayISO(x),dayISO());return dd===0?hm(d):dd===1?"אתמול":dd<7?x.toLocaleDateString(LOC,{weekday:"long"}):x.toLocaleDateString(LOC,{day:"numeric",month:"numeric"})};
function convoRow(r){const m=r.last,mine=m?.f==="c";
 return`<button class="c7-row${r.n?" new":""}" data-act="go" data-arg="chat:${esc(r.t.email)}">${avatar(r.t,r.n?"r":"")}<span class="c7-mid"><span class="c7-l1"><b>${esc(r.t.name)}</b><time>${convoTime(m?.date)}</time></span><span class="c7-l2"><span class="c7-pv">${mine?`<i class="c7-tk">✓✓</i>`:""}${esc(lastPreview(m))}</span>${r.n?`<span class="c7-n">${r.n}</span>`:""}</span></span></button>`}
function convoList(max){const l=convos();return l.slice(0,max||l.length).map(convoRow).join("")||`<p class="s13 m40 p16">עוד אין מתאמנים מחוברים.</p>`}
const _ov7=V.overview;V.overview=function(){const h=_ov7();const k=h.indexOf('<h3>הודעות</h3>');if(k<0)return h;
 const start=h.lastIndexOf('<div class="card c4-p">',k),end=h.indexOf('<div class="card c4-p"><div class="c4-ph"><h3>חובות ותשלומים',k);if(start<0||end<0)return h;
 const u=unreadTotal(),box=`<div class="card c4-p c7-box"><div class="c4-ph"><h3>הודעות</h3>${u?`<span class="badge r">${u} חדשות</span>`:""}<button class="c4-more" data-act="go" data-arg="messages">הכל ${ic("left")}</button></div>${convoList(isDesk()?5:4)}</div>`;
 return h.slice(0,start)+box+h.slice(end)};
V.messages=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}const u=unreadTotal();
 return`${isDesk()?"":back("overview")}`+c4head("הודעות",u?`${u} הודעות שלא נקראו`:"הכל נקרא")+`<div class="card c7-box mt16">${convoList()}</div>`};



/* ---------- new version available: offer a refresh ---------- */
const myBundle=[...document.scripts].map(s=>s.src).find(s=>/assets\/index-/.test(s))||"";
async function checkUpdate(){if(!myBundle||!import.meta.env.PROD)return;try{const h=await (await fetch("./?v="+Date.now(),{cache:"no-store"})).text(),m=h.match(/assets\/index-[^"']+\.js/);
 if(m&&!myBundle.includes(m[0])&&!document.getElementById("updBar")){const d=document.createElement("div");d.id="updBar";d.className="upd-bar";d.innerHTML=`<span>יש גרסה חדשה של האפליקציה</span><button data-act="reloadApp">רענון</button>`;document.body.appendChild(d)}}catch(e){}}
setTimeout(checkUpdate,4000);setInterval(checkUpdate,5*60000);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")checkUpdate()});

/* ================= v8: WhatsApp look + C1 composer ================= */
Object.assign(IC,{smile8:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.3 2.1 2 3.5 2s2.5-.7 3.5-2M9 9.8v.4M15 9.8v.4"/>',clip8:'<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.4 3.4 0 0 1 4.8 4.8l-8.1 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',cam8:'<path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>'});
const MB8={mic:'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',send:'<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="transform:scaleX(-1)"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>'};
const EMO8=["👍","💪","🔥","👏","❤️","😊","😅","🙏","✅","🎉","😂","🤔","💧","🥗","🏋️","⭐"];
const emoHtml=()=>`<div class="c8-emo" id="c8emo">${EMO8.map(e=>`<button data-act="c8Emo" data-arg="${e}" aria-label="${e}">${e}</button>`).join("")}</div>`;
chatBox=function(opts={}){const coach=role==="coach";
 return`<div class="c6 c8${opts.sheet?" sheet6":""}${opts.full?" full6":""}"><div class="c6-top">${opts.full?`<button class="ib" data-act="c6Back" aria-label="חזרה">${ic("right")}</button>`:""}<div class="c6-hd" id="c6hd">${headHtml()}</div>${!coach&&opts.full&&/^[1-9]\d{10,14}$/.test(waNum23(S.coachPlan?.coachPhone))?`<a class="wa27" href="https://wa.me/${waNum23(S.coachPlan.coachPhone)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`:""}${coach?`<button class="c8-hb" data-act="payReq" aria-label="בקשת תשלום">₪</button>`:""}</div>
 <div class="c6-th" id="c6th" role="log" aria-live="polite">${threadHtml()}</div>${opts.ws||chat.chips?`<div class="c6-qr" id="c6qr">${chipsHtml(opts.ws)}</div>`:""}${chat.emo?emoHtml():""}<div id="c6pre">${preHtml()}</div>
 <div class="c8-in"><div class="c8-pill"><button data-act="c8EmoT" aria-label="אימוג׳י">${ic("smile8")}</button><input id="c6txt" data-ph="1" placeholder="הודעה" aria-label="הודעה" enterkeyhint="send" autocomplete="off"><button data-act="c6Plus" aria-label="צירוף">${ic("clip8")}</button><button data-act="c6Photo" aria-label="תמונה">${ic("cam8")}</button></div><button class="c8-mb" id="c8mb" data-act="c8Main" aria-label="הקלטה קולית">${MB8.mic}</button></div></div>`};
function upd8(){const i=document.getElementById("c6txt"),b=document.getElementById("c8mb");if(!b)return;const s=!!(i&&i.value.trim());if(b.dataset.s===String(s))return;b.dataset.s=String(s);b.innerHTML=s?MB8.send:MB8.mic;b.setAttribute("aria-label",s?"שלח":"הקלטה קולית")}
document.addEventListener("input",e=>{if(e.target?.id==="c6txt")upd8()});
function att8(){const coach=role==="coach",it=coach?[["#7C3AED","תמונה",ic("img"),"c6Photo",""],["#F4EDEE","בקשת תשלום","<b>₪</b>","c8Pay",""],["#F59E0B","הודעות מהירות",ic("msg"),"c8Chips",""]]:[["#7C3AED","תמונה",ic("img"),"c6Photo",""],["#E11D2E","שינוי תרגיל",ic("swap2"),"c6ReqOpen","ex"],["#16A34A","שינוי בתפריט",ic("food"),"c6ReqOpen","menu"],["#2563EB","ימי אימון",ic("cal"),"c6ReqOpen","days"],["#F59E0B","הודעות מהירות",ic("msg"),"c8Chips",""]];
 return`<div class="c8-att">${it.map(([c,t,i,a,g])=>`<button data-act="${a}"${g?` data-arg="${g}"`:""}><span style="background:${c}">${i}</span>${t}</button>`).join("")}</div><button class="ghost mt8" data-act="close">ביטול</button>`}
const _rm8=renderModal;renderModal=function(){if(modal?.t==="plus6"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="צירוף">${att8()}</div></div>`;return}return _rm8()};
const _send8=A.c6Send;
Object.assign(A,{
 c6Plus(){modal={t:"plus6",prev:modal};renderModal()},
 async c6Send(){await _send8.apply(this,arguments);upd8()},
 c8Main(){const i=document.getElementById("c6txt");if(i&&i.value.trim())return A.c6Send();return A.recStart()},
 c8EmoT(){chat.emo=!chat.emo;const e=document.getElementById("c8emo");if(e)e.remove();else document.getElementById("c6pre")?.insertAdjacentHTML("beforebegin",emoHtml())},
 c8Emo(e){const i=document.getElementById("c6txt");if(!i)return;const s=i.selectionStart??i.value.length,t=i.selectionEnd??s;i.value=i.value.slice(0,s)+e+i.value.slice(t);i.focus();const p=s+e.length;try{i.setSelectionRange(p,p)}catch(_){}upd8()},
 c8Pay(){backToChat();A.payReq()},
 c8Chips(){backToChat();chat.chips=!chat.chips;const q=document.getElementById("c6qr");if(q)q.remove();else document.getElementById("c6pre")?.insertAdjacentHTML("beforebegin",`<div class="c6-qr" id="c6qr">${chipsHtml()}</div>`)}
});
const _q8=A.c6Q;if(_q8)A.c6Q=function(){const r=_q8.apply(this,arguments);upd8();return r};


const bcModal8=()=>{const n=trainees.filter(t=>t.traineeUid&&trData(t)).length;return`<h3>הודעה לכל המתאמנים</h3><p class="s13 m40 mt4">ההודעה תישלח בצ׳אט לכל ${n} המתאמנים</p><textarea id="bcTxt" class="field sm crm-ta mt12" rows="4" placeholder="למשל: שבוע טוב לכולם! השבוע מתמקדים בשינה 💪"></textarea><button class="btn mt12" data-act="broadcast">${ic("send")} שלח ל-${n} מתאמנים</button><button class="ghost mt8" data-act="close">ביטול</button>`};
const _rm8b=renderModal;renderModal=function(){if(modal?.t==="bc8"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="הודעה לכולם">${bcModal8()}</div></div>`;setTimeout(()=>document.getElementById("bcTxt")?.focus(),60);return}return _rm8b()};
const _bc8=A.broadcast;A.broadcast=async function(){const e=document.getElementById("bcTxt");if(!(e?.value||"").trim()){e?.focus();return}await _bc8.apply(this,arguments);if(modal?.t==="bc8"){modal=null;renderModal()}};
A.bcOpen=function(){modal={t:"bc8"};renderModal()};
V.messages=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}const u=unreadTotal();
 return`${isDesk()?"":back("overview")}`+c4head("הודעות",u?`${u} הודעות שלא נקראו`:"הכל נקרא",`<button class="btn c8-bc" data-act="bcOpen">${ic("send")} שליחה לכולם</button>`)+`<div class="card c7-box mt16">${convoList()}</div>`};

/* v8: mark attention items as handled */
function akey8(t,a){const d=tsum[t.email]?.data;const x=a.kind==="pay"?(t.payment?.paidUntil||""):a.kind==="plan"?(d?.plan?.validUntil||(d?.plan?"p":"none")):a.kind==="idle"?(d?.workouts?.[0]?.date||"none"):"";return`${t.email}|${a.kind}|${x}`}
const _af8=alertsFor;alertsFor=function(t){const dn=S.settings.attnDone||{};return _af8(t).filter(a=>!dn[akey8(t,a)])};
attnRows=function(limit){const al=trainees.map(t=>{const a=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));return a.length?{...a[0],more:a.length-1,t}:null}).filter(Boolean).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));
 return{n:al.length,html:al.slice(0,limit||99).map(a=>`<div class="crm-al c8-al ${a.lvl==="r"?"r":""}"><button class="c8-alm" data-act="go" data-arg="${a.kind==="plan"?"bld:":"tr:"}${esc(a.t.email)}">${avatar(a.t,a.lvl==="r"?"r":"")}<span style="min-width:0"><b>${esc(a.t.name)}</b><small>${esc(a.txt)}${a.more?` · ועוד ${a.more}`:""}</small></span></button><button class="c8-done" data-act="attnDone" data-arg="${esc(a.t.email)}" aria-label="סמן כטופל: ${esc(a.t.name)}">${ic("check")} טופל</button></div>`).join("")}};
A.attnDone=function(em){const t=trainees.find(x=>x.email===em);if(!t)return;S.settings.attnDone=S.settings.attnDone||{};alertsFor(t).forEach(a=>S.settings.attnDone[akey8(t,a)]=Date.now());store.meta();toast("סומן כטופל");render()};
/* ================= v9: workout flow (start, steppers, rest, resume, summary) ================= */
const LOGO9='<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 7v10M3.5 9.5v5M18 7v10M20.5 9.5v5M6 12h12"/></svg>';
let ac9=null;
function audio9(){try{if(!ac9){const C=window.AudioContext||window.webkitAudioContext;if(C)ac9=new C()}if(ac9?.state==="suspended")ac9.resume()}catch(e){}}
function beep9(){try{if(!ac9)return;const t=ac9.currentTime;[0,.28,.56].forEach((d,i)=>{const o=ac9.createOscillator(),g=ac9.createGain();o.type="sine";o.frequency.value=i===2?1175:880;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.35,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.22);o.connect(g);g.connect(ac9.destination);o.start(t+d);o.stop(t+d+.25)})}catch(e){}}
function restDone9(){const nx=sess?.sets.find(s=>!s.done);try{navigator.vibrate&&navigator.vibrate([250,100,250,100,400])}catch(e){}beep9();
 if(document.hidden&&"Notification"in window&&Notification.permission==="granted"){const body=nx?`${nx.exerciseName} · סט ${nx.setNumber} · ${nx.bodyweight?"משקל גוף":nx.weight+" ק״ג"} × ${nx.repsLabel||nx.reps}`:"";
  navigator.serviceWorker?.ready.then(r=>r.showNotification("⏱ המנוחה נגמרה!",{body,tag:"rest",renotify:true,vibrate:[250,100,250],icon:"./icon-192.png"})).catch(()=>{})}}
/* rest overlay: −15 / +30 / skip, previous result, sound + vibration at the end */
const prevOf9=s=>{const lw=lastWorkoutFor(sess.key),ps=(lw?.exercises||[]).find(e=>e.name===s.exerciseName)?.sets||[],pv=ps[s.setNumber-1];return pv?`${pv.bodyweight||!pv.weight?"גוף":pv.weight}×${pv.reps}`:""};
restHtml=function(){const m=modal,nx=sess?.sets.find(s=>!s.done);
 const lbl=!nx?"מנוחה":nx.setNumber===1?`מנוחה לפני ${nx.exerciseName}`:`מנוחה לפני סט ${nx.setNumber}`,pv=nx?prevOf9(nx):"";
 return`<div class="rest-ov" role="dialog" aria-modal="true" aria-label="${esc(lbl)}"><p class="ro-l">${esc(lbl)}</p>
 <div class="ro-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="#F4D4D7" stroke-width="5"/><circle id="restArc" cx="50" cy="50" r="45" fill="none" stroke="#E11D2E" stroke-width="5" stroke-linecap="round" stroke-dasharray="${RING}" stroke-dashoffset="${RING*(1-m.left/m.total)}"/></svg>
 <div class="ro-c"><b id="restLeft" dir="ltr">${fmtPace(m.left)}</b><small id="restTot">מתוך ${fmtPace(m.total)}</small></div></div>
 <div class="ro-btns r9"><button class="btn2" data-act="rest15" aria-label="פחות 15 שניות">−15</button><button class="btn2" data-act="rest30" aria-label="עוד 30 שניות">+30</button><button class="btn" data-act="closeRest">דלג</button></div>
 ${nx?`<div class="ro-next"><span class="av r">${nx.setNumber}</span><div><b>הסט הבא · ${esc(nx.exerciseName)}</b><small>${nx.bodyweight?"משקל גוף":esc(nx.weight)+" ק״ג"} × ${esc(nx.repsLabel||nx.reps)}${pv?` · בפעם הקודמת ${pv}`:""}</small></div></div>`:""}</div>`};
openRest=function(sec){modal={t:"rest",end:Date.now()+sec*1000,left:sec,total:sec};renderModal();stopRest();
 restTimer=setInterval(()=>{if(!modal||modal.t!=="rest"){stopRest();return}modal.left=Math.max(0,Math.ceil((modal.end-Date.now())/1000));
  if(modal.left<=0){stopRest();modal=null;renderModal();if(S.settings.vibrate!==false)restDone9();return}restTick()},500)};
/* E4: big − / + steppers for the current set */
const cur9=()=>sess?.sets.find(s=>!s.done);
function stepBar9(){const c=cur9();if(!c)return"";const pv=prevOf9(c);
 const st=(k,v,u,lab)=>`<div class="st9"><button class="st9-b k" data-act="st9" data-arg="${k}|+" aria-label="הוסף ${lab}">+</button><div class="st9-v"><b id="st9${k}" dir="ltr">${esc(v===""||v==null?"–":v)}</b><small>${u}</small></div><button class="st9-b" data-act="st9" data-arg="${k}|-" aria-label="הורד ${lab}">−</button></div>`;
 return`<div class="card st9-card"><div class="st9-h"><span>סט ${c.setNumber} מתוך ${c.setsCount}</span>${pv?`<span>בפעם הקודמת ${pv}</span>`:""}</div><div class="st9-row">${c.bodyweight?"":st("w",c.weight,"ק״ג","משקל")}${st("r",c.reps===""||c.reps==null?(String(c.repsLabel||"").split("-").pop()):c.reps,"חזרות","חזרה")}</div></div>`}
const _vs9=V.session;V.session=function(){const h=_vs9(),k=h.indexOf('<div class="ws-foot">');if(k<0)return h;return h.slice(0,k)+stepBar9()+h.slice(k)};
function sync9(){const c=cur9();if(!c)return;["w","r"].forEach(k=>{const v=k==="w"?c.weight:c.reps,b=document.getElementById("st9"+k),i=document.querySelector(`.ws-set.cur [data-in="${k}"]`);if(b)b.textContent=v===""||v==null?"–":v;if(i&&document.activeElement!==i)i.value=v})}
const _inw9=IN.w,_inr9=IN.r;IN.w=v=>{_inw9(v);sync9()};IN.r=v=>{_inr9(v);sync9()};
/* P1: start question */
function startHtml9(k){const p=prog(k),sets=buildSets(p,lastWorkoutFor(k)),nm=(user?.displayName||"").trim().split(" ")[0],mins=Math.max(15,Math.round(sets.length*2.6/5)*5);
 const ex=p.exercises.map((e,i)=>{const f=sets.find(s=>s.exerciseIndex===i);return`<div class="s9-ex"><span class="n9">${i+1}</span><div><b>${esc(e.name)}</b><small>${e.sets||f?.setsCount||""} × ${esc(e.repsLabel||e.reps||"")}${f&&!f.bodyweight&&f.weight?` · ${esc(f.weight)} ק״ג`:""}</small></div></div>`}).join("");
 const note=p.note||S.coachPlan?.note||"";
 return`<div class="s9" role="dialog" aria-modal="true" aria-label="התחלת אימון"><div class="s9-in"><button class="ib" data-act="close" aria-label="חזרה">${ic("right")}</button>
 <div class="s9-logo">${LOGO9}</div><h1>${nm?`היי ${esc(nm)}, `:""}מתחילים את<br>אימון ${esc(p.letter)}׳?</h1><p class="s13 m40">${esc(p.name)} · כ-${mins} דק׳</p>
 <div class="card s9-list">${ex}</div>${note&&S.coachPlan?`<div class="ws-note mt12">${avatar(coachName(),"r")}<span><b>${esc(coachName())}:</b> ${esc(note)}</span></div>`:""}
 <div class="s9-go"><button class="btn" data-act="start9" data-arg="${esc(k)}">כן, יאללה 💪</button><button class="ghost" data-act="close">לא עכשיו</button></div></div></div>`}
/* P3: exercises sheet */
function exSheet9(){const p=prog(sess.key),c=cur9(),order=[...new Set(sess.sets.map(s=>s.exerciseIndex))],dn=sess.sets.filter(s=>s.done).length;
 const rows=order.map((ix,i)=>{const ss=sess.sets.filter(s=>s.exerciseIndex===ix),d=ss.filter(s=>s.done).length,all=d===ss.length,now=c&&c.exerciseIndex===ix,nm=ss[0]?.exerciseName||p.exercises[Math.ceil(ix)]?.name||"";
  return`<div class="x9${all?" ok":now?" now":""}"><span class="n9${all?" g":now?" r":""}">${all?"✓":i+1}</span><div style="flex:1;min-width:0"><b>${esc(nm)}</b><small>${d}/${ss.length} סטים${all?" · הושלם":now?" · עכשיו":""}</small></div>${!all&&!now?`<button class="mini" data-act="jump9" data-arg="${ix}">מכשיר תפוס? עבור</button>`:""}</div>`}).join("");
 return`<div class="row"><h3>התרגילים באימון</h3><span class="s12 m40">${dn} מתוך ${sess.sets.length} סטים</span></div><div class="mt8">${rows}</div>
 <div class="stack mt16"><button class="btn" data-act="close">המשך באימון</button><button class="btn2 red9" data-act="sessEnd" data-arg="early">סיום האימון ושמירה</button><button class="ghost" data-act="confirm" data-arg="cancel">ביטול האימון</button></div>`}
/* P4: resume after the app was closed */
const SK9=()=>"pt_sess9_"+(user?.email||"");let resumeOn9=false;
function save9(){if(!resumeOn9)return;try{if(sess&&!sess.savedId&&sess.sets.some(s=>s.done))localStorage.setItem(SK9(),JSON.stringify({sess,at:Date.now()}));else if(!sess||sess.savedId)localStorage.removeItem(SK9())}catch(e){}}
function resumeHtml9(){const r=modal.r,s=r.sess,p=prog(s.key),nx=s.sets.find(x=>!x.done),dn=s.sets.filter(x=>x.done).length,ago=Math.max(1,Math.round((Date.now()-r.at)/6e4));
 const order=[...new Set(s.sets.map(x=>x.exerciseIndex))],pos=nx?order.indexOf(nx.exerciseIndex):order.length;
 return`<div class="r9-ok">✓</div><h3 style="text-align:center">האימון שלך נשמר</h3><p class="s13 m40 mt4" style="text-align:center">עצרת לפני ${ago<60?ago+" דקות":Math.round(ago/60)+" שעות"}. שום סט לא הלך לאיבוד.</p>
 <div class="r9-box"><div class="row"><b>אימון ${esc(p.letter)}׳ · ${esc(p.name)}</b><span class="s12 m40">${new Date(s.started).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})}</span></div><div class="ws-prog mt8">${order.map((x,i)=>`<i class="${i<pos?"d":i===pos?"c":""}"></i>`).join("")}</div><p class="s13 m40 mt8">${nx?`הבא: <b style="color:var(--ink)">${esc(nx.exerciseName)} · סט ${nx.setNumber} מתוך ${nx.setsCount}</b> · `:""}${dn} סטים בוצעו</p></div>
 <div class="stack mt16"><button class="btn" data-act="resume9">להמשיך מאיפה שעצרתי</button><button class="ghost" data-act="resumeEnd9">לסיים ולשמור את מה שעשיתי</button></div>`}
function resumeCheck9(){if(role==="coach"){resumeOn9=true;return}let r=null;try{r=JSON.parse(localStorage.getItem(SK9())||"null")}catch(e){}
 resumeOn9=true;if(!r?.sess?.sets||Date.now()-r.at>36e6||sess){try{localStorage.removeItem(SK9())}catch(e){}return}
 if(view==="sign")return;modal={t:"resume9",r};renderModal()}
setInterval(save9,2000);document.addEventListener("visibilitychange",()=>{if(document.hidden)save9()});addEventListener("pagehide",save9);
/* P6: summary */
const _cel9=celebrate;celebrate=function(t){if(sess){sess.prs9=sess.prs9||[];const c=sess.sets.find(s=>!s.done);sess.prs9.push({n:c?.exerciseName||"",t})}return _cel9(t)};
function sumHtml9(){const s=sess,w=S.workouts.find(x=>x.id===s?.savedId),p=prog(s.key),done=s.sets.filter(x=>x.done),vol=done.reduce((a,x)=>a+(x.bodyweight?0:(+x.weight||0)*(+x.reps||0)),0),nm=(user?.displayName||"").trim().split(" ")[0];
 const pr=(s.prs9||[]).slice(-1)[0],sel=modal.n9||0,F=[["😴","קל מדי"],["🙂","קל"],["💪","בדיוק"],["😮‍💨","קשה"],["🥵","קשה מדי"]];
 return`<div class="s9 sum9" role="dialog" aria-modal="true" aria-label="סיכום אימון"><div class="s9-in"><div class="sum9-t"><span><svg viewBox="0 0 24 24" aria-hidden="true">${IC.trophy}</svg></span></div><h1>כל הכבוד${nm?", "+esc(nm):""}!</h1><p class="s13 m40">סיימת את אימון ${esc(p.letter)}׳ · ${esc(p.name)}</p>
 <div class="sum9-k">${(()=>{const mn=w?.duration_minutes||Math.max(1,Math.round((Date.now()-s.started)/6e4));return`<div class="card"><b dir="ltr">${mn}</b><small>${mn===1?"דקה":"דקות"}</small></div>`})()}<div class="card"><b dir="ltr">${done.length}/${s.sets.length}</b><small>סטים</small></div><div class="card"><b dir="ltr">${Math.round(vol).toLocaleString("en-US")}</b><small>ק״ג הורמו</small></div></div>
 ${pr?`<div class="sum9-pr"><span>🔥</span><div><b>שיא חדש ב${esc(pr.n)}!</b><small>${esc(pr.t)}</small></div></div>`:""}
 <div class="card sum9-f"><b>איך הרגיש האימון?</b><div class="sum9-e">${F.map(([e,t],i)=>`<button class="${sel===i+1?"on":""}" data-act="feel9" data-arg="${i+1}" aria-pressed="${sel===i+1}"><span>${e}</span>${t}</button>`).join("")}</div></div>
 <div class="s9-go"><button class="btn" data-act="sum9Save">${S.coachPlan?`שמירה ושליחה ל${esc(coachName().split(" ")[0])}`:"שמירה"}</button></div></div></div>`}
const _rm9=renderModal;renderModal=function(){const t=modal?.t;
 if(t==="st9"){mroot.innerHTML=startHtml9(modal.k);return}
 if(t==="ex9"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="התרגילים באימון">${exSheet9()}</div></div>`;return}
 if(t==="resume9"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="המשך אימון">${resumeHtml9()}</div></div>`;return}
 if(t==="rpe"&&sess){mroot.innerHTML=sumHtml9();return}
 return _rm9()};
const _start9=A.start,_close9=A.close;
Object.assign(A,{
 start(k){if(sess){go("session");return}modal={t:"st9",k};renderModal()},
 start9(k){audio9();modal=null;renderModal();_start9(k)},
 sessMenu(){modal={t:"ex9"};renderModal()},
 jump9(ix){const d=sess.sets.filter(s=>s.done),u=sess.sets.filter(s=>!s.done),a=u.filter(s=>String(s.exerciseIndex)===String(ix)),b=u.filter(s=>String(s.exerciseIndex)!==String(ix));sess.sets=[...d,...a,...b];modal=null;render();save9()},
 st9(a){const[k,d]=a.split("|"),c=cur9();if(!c)return;try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}
  if(k==="w"){const v=Math.max(0,Math.round(((parseFloat(c.weight)||0)+(d==="+"?0.5:-0.5))*10)/10);c.weight=v}else{const b=parseInt(c.reps)||parseInt(String(c.repsLabel||"").split("-").pop())||0;c.reps=Math.max(0,b+(d==="+"?1:-1))}sync9()},
 rest15(){if(!modal||modal.t!=="rest")return;modal.end-=15000;modal.left=Math.max(1,modal.left-15);restTick()},
 resume9(){const r=modal.r;sess=r.sess;modal=null;renderModal();audio9();go("session");holdWake();tickClock()},
 resumeEnd9(){const r=modal.r;sess=r.sess;modal=null;try{localStorage.removeItem(SK9())}catch(e){}finish()},
 feel9(n){modal.n9=+n;renderModal()},
 async sum9Save(){const n=modal?.n9||0,s=sess,p=prog(s.key),done=s.sets.filter(x=>x.done),vol=done.reduce((a,x)=>a+(x.bodyweight?0:(+x.weight||0)*(+x.reps||0)),0),w=S.workouts.find(x=>x.id===s.savedId);
  const F=["","😴 קל מדי","🙂 קל","💪 בדיוק","😮‍💨 קשה","🥵 קשה מדי"],pr=(s.prs9||[]).slice(-1)[0];
  if(S.coachPlan&&role!=="coach"){const txt=`סיימתי את אימון ${p.letter}׳ · ${p.name} 💪\n${w?.duration_minutes||""} דק׳ · ${done.length}/${s.sets.length} סטים · ${Math.round(vol).toLocaleString("en-US")} ק״ג${pr?`\nשיא חדש ב${pr.n}: ${pr.t}`:""}${n?`\nאיך הרגיש: ${F[n]}`:""}`;
   store.chatSendT({id:uid(),date:new Date().toISOString(),text:txt,from:"trainee"}).catch(e=>console.error(e))}
  try{localStorage.removeItem(SK9())}catch(e){}A.rate(String(n))},
 close(){if(modal?.t==="resume9"){try{localStorage.removeItem(SK9())}catch(e){}}return _close9()}
});
const _yes9=A.yes;A.yes=function(){const k=modal?.k;const r=_yes9.apply(this,arguments);if(k==="cancel"){try{localStorage.removeItem(SK9())}catch(e){}}return r};
/* v9: rest-end push through the ProTrack push service (Cloudflare), so it arrives with the screen locked */
const PUSH9="https://protrack-push.dvirphoto3.workers.dev";
let sub9=null;
const dev9=()=>{let d="";try{d=localStorage.getItem("pt_dev9")||"";if(!d){d=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,"0")).join("");localStorage.setItem("pt_dev9",d)}}catch(e){d=d||"anon00000"}return d};
const u8=s=>{const p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0))};
async function push9Sub(){if(!PUSH9||!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window))return null;
 try{if(Notification.permission!=="granted")return null;const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
  if(!s){const k=(await (await fetch(PUSH9+"/key")).json()).key;s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(k)})}sub9=s.toJSON();return sub9}catch(e){console.error(e);return null}}
function push9At(sec){if(!PUSH9||!sub9||!sess)return;const nx=sess.sets.find(s=>!s.done);
 store.idToken().then(t=>fetch(PUSH9+"/at",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({id:dev9(),sub:sub9,delay:Math.max(1,Math.round(sec)),title:tr("⏱ המנוחה נגמרה!"),body:nx?`${nx.exerciseName} · סט ${nx.setNumber} · ${nx.bodyweight?"משקל גוף":nx.weight+" ק״ג"} × ${nx.repsLabel||nx.reps}`:"",tag:"rest"}),keepalive:true})).catch(()=>{})}
function push9Cancel(){if(!PUSH9||!sub9)return;store.idToken().then(t=>fetch(PUSH9+"/cancel",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({id:dev9()}),keepalive:true})).catch(()=>{})}
const _or9=openRest;openRest=function(sec){_or9(sec);push9At(sec);const iv=setInterval(()=>{if(!modal||modal.t!=="rest"){clearInterval(iv);return}if(!document.hidden&&modal.left<=2){clearInterval(iv);push9Cancel()}},500)};
const _r30=A.rest30,_r15=A.rest15,_cr9=A.closeRest,_s9=A.start9,_res9=A.resume9;
Object.assign(A,{
 rest30(){_r30.apply(this,arguments);if(modal?.t==="rest")push9At((modal.end-Date.now())/1000)},
 rest15(){_r15.apply(this,arguments);if(modal?.t==="rest")push9At((modal.end-Date.now())/1000)},
 closeRest(){push9Cancel();return _cr9.apply(this,arguments)},
 start9(k){const r=_s9.apply(this,arguments);try{if("Notification"in window&&Notification.permission==="default")Notification.requestPermission().then(()=>push9Sub()).catch(()=>{});else push9Sub()}catch(e){}return r},
 resume9(){const r=_res9.apply(this,arguments);push9Sub();return r}
});
const isIOS9=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)&&!(matchMedia("(display-mode: standalone)").matches||navigator.standalone);
const _sh9=startHtml9;startHtml9=function(k){const h=_sh9(k);if(!PUSH9||!isIOS9())return h;return h.replace('<div class="s9-go">','<p class="s9-tip">🔔 כדי לקבל התראה כשהמסך נעול: בספארי לוחצים על כפתור השיתוף ← "הוספה למסך הבית", ופותחים את האפליקציה משם.</p><div class="s9-go">')};
/* ================= v10: animations (1A set done, 9B button, PR, skeleton loading, start screen) ================= */
const RM10=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
let busy10=false,focus10=false;
const _ds10=A.doneSet;
A.doneSet=function(){if(busy10)return;const row=document.querySelector(".ws-set.cur"),b=document.querySelector(".ws-foot .btn[data-act=doneSet]");
 if(RM10()||!row||!b){focus10=true;return _ds10.apply(this,arguments)}
 busy10=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}
 row.classList.add("sw10");const ck=row.querySelector(".chk");if(ck){ck.classList.add("on10");ck.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'}
 b.disabled=true;
 setTimeout(()=>{busy10=false;focus10=true;_ds10.call(A)},480)};
/* PR celebration: red/black confetti, bouncy card, wiggling trophy */
const _cel10=celebrate;celebrate=function(t){const r=_cel10.apply(this,arguments);const e=document.getElementById("pr");if(e){const cols=["#E11D2E","#F4EDEE","#F4A3AB","#E11D2E"];e.querySelectorAll("s").forEach((s,i)=>{s.style.background=cols[i%4]})}return r};
/* skeleton instead of "טוען…", content fades up when it arrives */
const SK10='<div class="sk10" role="status" aria-label="טוען"><i style="width:55%"></i><i></i><i style="width:82%"></i><i style="width:40%"></i></div>';
let had10=false;
function skel10(){const ps=[...app.querySelectorAll("p")].filter(p=>p.textContent.trim()==="טוען…"&&!p.children.length);
 if(ps.length){ps.forEach(p=>{p.outerHTML=SK10});had10=true;return}
 if(had10&&!app.querySelector(".sk10")){had10=false;const w=app.querySelector(".wrap");if(w&&!RM10()){w.classList.remove("in10");void w.offsetWidth;w.classList.add("in10")}}}
new MutationObserver(()=>{skel10();if(focus10){focus10=false;const c=app.querySelector(".ws-set.cur");if(c&&!RM10())c.classList.add("fo10")}}).observe(app,{childList:true,subtree:true});
/* v11: sheets animate only when they open (a short fade), not on every redraw */
let lastT11=null;
const _rm11=renderModal;renderModal=function(){const t=modal?.t||null,same=t&&t===lastT11;const r=_rm11.apply(this,arguments);
 const s=mroot.querySelector(".sheet");if(s)s.classList.add(same?"nm11":"op11");lastT11=t;return r};
/* v12b: gentle scroll ends — the whole page moves as ONE piece (fixed bars stay put), spring physics, bounce on fast scroll, faint haze while there is more content */
(function(){
 if(!matchMedia("(pointer:coarse)").matches)return;
 const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches,MAX=16;
 const ht=document.createElement("div"),hb=document.createElement("div");ht.className="hz12 t";hb.className="hz12 b";document.body.append(ht,hb);
 // keep fixed bars (workout footer, full-screen chat) outside the moving page
 function lift(){const w=app.querySelector(":scope > .wrap");if(!w)return;[...w.children].forEach(c=>{if(getComputedStyle(c).position==="fixed"){c._lift=1;app.appendChild(c)}})}
 const _r12=render;render=function(){const r=_r12.apply(this,arguments);lift();return r};
 const W=()=>app.querySelector(":scope > .wrap");
 let x=0,v=0,raf=null,drag=false,y0=0,start=0,ok=false;
 const setX=n=>{x=n;const w=W();if(w)w.style.transform=Math.abs(n)<.05?"":`translate3d(0,${n.toFixed(2)}px,0)`};
 function spring(v0){cancelAnimationFrame(raf);v=v0||0;let last=performance.now();const k=170,c=19;
  const step=t=>{const dt=Math.min(.032,(t-last)/1000);last=t;v+=(-k*x-c*v)*dt;setX(x+v*dt);if(Math.abs(x)<.05&&Math.abs(v)<.5){setX(0);raf=null;return}raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}
 const rubber=d=>Math.sign(d)*MAX*(1-1/(Math.abs(d)/120+1));
 const maxY=()=>document.documentElement.scrollHeight-innerHeight,atTop=()=>scrollY<=0,atBot=()=>scrollY>=maxY()-1;
 const inner=t=>{for(let e=t;e&&e!==document.body;e=e.parentElement){if(e===mroot)return true;const s=getComputedStyle(e);if(s.position==="fixed")return true;if(/(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+2)return true}return false};
 addEventListener("touchstart",e=>{ok=!RM()&&!modal&&!inner(e.target)&&maxY()>4;drag=true;y0=e.touches[0].clientY;start=0;if(ok)cancelAnimationFrame(raf)},{passive:true});
 addEventListener("touchmove",e=>{if(!ok)return;const d=e.touches[0].clientY-y0;
  if((d>0&&atTop())||(d<0&&atBot())){if(e.cancelable)e.preventDefault();if(!start)start=d;setX(rubber(d-start+Math.sign(d)))}else{start=0;if(x)setX(0)}},{passive:false});
 addEventListener("touchend",()=>{drag=false;if(ok&&x)spring(0)},{passive:true});
 let ly=scrollY,lt=performance.now(),vel=0,cool=0;
 addEventListener("scroll",()=>{const t=performance.now(),y=scrollY,dt=t-lt;if(dt>0)vel=(y-ly)/dt;
  if(!drag&&!RM()&&!modal&&t>cool&&Math.abs(vel)>.6&&((vel<0&&y<=0)||(vel>0&&y>=maxY()-1))){cool=t+500;const s=Math.min(1,Math.abs(vel)/3);spring((vel<0?1:-1)*(140+260*s))}
  ly=y;lt=t;haze()},{passive:true});
 function haze(){const nb=document.querySelector("nav"),fb=app.querySelector(".ws-foot");hb.style.bottom=(nb?nb.offsetHeight:0)+"px";
  ht.classList.toggle("on",!modal&&scrollY>4);hb.classList.toggle("on",!modal&&!fb&&scrollY<maxY()-4)}
 new MutationObserver(()=>requestAnimationFrame(haze)).observe(app,{childList:true});addEventListener("resize",haze);setTimeout(()=>{lift();haze()},500);
})();
/* v13: nutrition — calories and protein as two rings side by side */
function ring13(p,c,v,t,u,name,emptyTxt){const R=86,C=2*Math.PI*R,f=Math.max(0,Math.min(1,p||0));
 return`<div class="r13"><div class="r13-c"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="${R}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="14"/><circle class="r13-a" cx="100" cy="100" r="${R}" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"${f?"":' style="display:none"'}/></svg>
 <div class="r13-t">${v==null?`<b class="r13-na">—</b><small>${emptyTxt}</small>`:`<b dir="ltr">${v.toLocaleString("en-US")}</b><small>${t?`מתוך ${t.toLocaleString("en-US")}${u}`:"אין יעד"}</small>`}</div></div><span class="r13-n">${name}</span></div>`}
const _vm13=V.menu;V.menu=function(){const h=_vm13();const id=nutDay||dayISO(),r=dayRec(id),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0;
 const items=items28(r),hasP=items.some(i=>i.p!=null&&i.p!==""),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0)*10)/10;
 const card=`<div class="card r13-card" role="group" aria-label="קלוריות וחלבון">${ring13(tg?eat/tg:0,"#E11D2E",eat,tg," קל׳","קלוריות")}${ring13(ptg&&hasP?prot/ptg:0,"#F4EDEE",hasP?prot:null,ptg,(LANG==="en"?" g":" ג׳"),"חלבון","אין עדיין נתוני חלבון")}</div>`;
 return h.replace(/<div class="card strip">[\s\S]*?<\/span><\/div>/,card)};
/* v14: demo-mode banner for the coach */
if(store.DEMO){const b=document.createElement("div");b.className="demo14";b.innerHTML=`<b>מצב הדגמה</b><span>25 מתאמני דמה · רק במכשיר הזה, לא נשמר</span><a href="./?demo=0">יציאה</a>`;document.body.appendChild(b)}
/* ================= v15: coach overview — KPI row, one "needs attention" list with categories, smooth yearly chart ================= */
let ovCat="all",ovAll=false,ovMetric="tr";
const CAT15={plan:["שינוי תוכנית","#7C3AED"],nut:["תזונה","#E11D2E"],msg:["הודעות","#F4EDEE"],idle:["לא מתאמנים","#B45309"],pay:["תשלומים","#15803D"]};
function ring15(p,c){const R=26,C=2*Math.PI*R;return`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="7"/><circle cx="32" cy="32" r="${R}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C*Math.max(0,Math.min(1,p))).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`}
function items15(){const out=[],dn=S.settings.attnDone||{},now=Date.now(),D3=3*864e5;
 trainees.forEach(t=>{const d=trData(t),em=esc(t.email);
  alertsFor(t).forEach(a=>{
   if(a.kind==="plan")out.push({cat:"plan",t,txt:a.txt,lvl:a.lvl,act:"עדכון תוכנית",go:"bld:"+t.email});
   else if(a.kind==="idle")out.push({cat:"idle",t,txt:a.txt,lvl:a.lvl,act:"שליחת הודעה",go:"chat:"+t.email});
   else if(a.kind==="pay")out.push({cat:"pay",t,txt:a.txt,lvl:"r",act:"התקבל",pay:t.email})});
  if(!d)return;
  (d.messages||[]).filter(m=>m.kind==="req"&&now-new Date(m.date)<14*864e5&&!dn["req|"+m.id]).forEach(m=>{const k=m.req?.type==="menu"?"nut":"plan";out.push({cat:k,t,txt:"בקשה: "+(m.req?.title||m.text||""),lvl:"r",act:k==="nut"?"תפריט":"עדכון תוכנית",go:(k==="nut"?"tr:":"bld:")+t.email,when:m.date})});
  if(d.menu){const last=(d.meals||[]).filter(r=>(r.log||[]).length).map(r=>r.id).sort().pop(),days=last?daysBetween(last,dayISO()):null;
   const key=`${t.email}|nut|${last||"none"}`;if(!dn[key]&&(days===null?t.traineeUid:days>=3))out.push({cat:"nut",t,txt:days===null?"עוד לא תיעד ארוחות":`לא תיעד ארוחות ${days} ימים`,lvl:days!==null&&days>=5?"r":"y",act:"תזכורת",go:"chat:"+t.email,key})}
  const un=unreadOf(t);if(un){const lm=(d.messages||[]).slice().sort((a,b)=>a.date<b.date?1:-1)[0];out.push({cat:"msg",t,txt:lm?`״${lastPreview(lm)}״`:"הודעה חדשה",lvl:"r",act:"תשובה",go:"chat:"+t.email,when:lm?.date,n:un})}
  const ps=payState(t);if(ps?.cls==="mid")out.push({cat:"pay",t,txt:`התשלום מתחדש ${ps.txt}`,lvl:"y",act:"תזכורת",go:"tr:"+t.email})});
 return out.sort((a,b)=>(a.lvl==="r"?0:1)-(b.lvl==="r"?0:1)||((b.when||"")>(a.when||"")?1:-1))}
function attn15(dk){const all=items15(),cnt=k=>all.filter(i=>i.cat===k).length,list=ovCat==="all"?all:all.filter(i=>i.cat===ovCat),lim=ovAll?list.length:(dk?7:5);
 const tabs=`<div class="t15" role="tablist" aria-label="סינון לפי קטגוריה"><button role="tab" aria-selected="${ovCat==="all"}" class="${ovCat==="all"?"on":""}" data-act="ovCat" data-arg="all">הכל<i>${all.length}</i></button>${Object.entries(CAT15).filter(([k])=>cnt(k)).map(([k,[n]])=>`<button role="tab" aria-selected="${ovCat===k}" class="${ovCat===k?"on":""}" data-act="ovCat" data-arg="${k}">${n}<i>${cnt(k)}</i></button>`).join("")}</div>`;
 const rows=list.slice(0,lim).map(i=>{const[cn,cc]=CAT15[i.cat],when=i.when?convoTime(i.when):"";
  return`<div class="r15"><button class="r15-m" data-act="go" data-arg="tr:${esc(i.t.email)}">${avatar(i.t,i.lvl==="r"&&i.cat!=="msg"?"r":"")}<span class="r15-t"><span class="r15-l1"><b>${esc(i.t.name)}</b><span class="r15-c" style="color:${cc}"><i style="background:${cc}"></i>${cn}</span></span><small>${esc(i.txt)}</small></span></button>${when?`<time>${when}</time>`:""}${i.pay?`<button class="mini dark" data-act="payQuick" data-arg="${esc(i.pay)}">${i.act}</button>`:`<button class="mini" data-act="go" data-arg="${esc(i.go)}" aria-label="${esc(i.act)} ל${esc(i.t.name)}">${i.act==="תזכורת"?"תזכורת ל"+esc(fname(i.t.name)):i.act}</button>`}</div>`}).join("");
 const more=list.length>lim?`<button class="r15-more" data-act="ovAll">הצג את כל ${list.length} ${ic("left")}</button>`:ovAll&&list.length>(dk?7:5)?`<button class="r15-more" data-act="ovAll">הצג פחות</button>`:"";
 return`<div class="card c15-a"><div class="row"><h3 style="flex:1">דורש תשומת לב</h3><span class="s12 m40">${all.length} פריטים</span></div>${tabs}<div class="r15-l">${rows||`<p class="s13 m40 p16">הכל במסלול. אין כרגע משהו שדורש טיפול.</p>`}</div>${more}</div>`}
/* months: last 12 including current, oldest first */
function months15(){const o=[],n=new Date();for(let i=11;i>=0;i--){const d=new Date(n.getFullYear(),n.getMonth()-i,1);o.push({k:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`,l:d.toLocaleDateString(LOC,{month:"short"}),end:new Date(d.getFullYear(),d.getMonth()+1,1)})}return o}
function series15(m){const ms=months15();
 if(m==="rev")return ms.map(x=>({...x,v:trainees.reduce((s,t)=>s+(t.payments||[]).filter(p=>String(p.date).slice(0,7)===x.k).reduce((a,p)=>a+(+p.amount||0),0),0)}));
 return ms.map(x=>({...x,v:trainees.filter(t=>t.created&&new Date(t.created)<x.end).length}))}
function curve15(pts){const n=pts.length;if(n<2)return"";const d=[];for(let i=0;i<n-1;i++)d.push((pts[i+1].y-pts[i].y)/(pts[i+1].x-pts[i].x));
 const m=[d[0],...d.slice(1).map((v,i)=>d[i]*v<=0?0:(d[i]+v)/2),d[n-2]];
 for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=m[i+1]=0;continue}const a=m[i]/d[i],b=m[i+1]/d[i],h=Math.hypot(a,b);if(h>3){m[i]=3/h*a*d[i];m[i+1]=3/h*b*d[i]}}
 let p=`M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;for(let i=0;i<n-1;i++){const dx=(pts[i+1].x-pts[i].x)/3;p+=` C${(pts[i].x+dx).toFixed(1)},${(pts[i].y+m[i]*dx).toFixed(1)} ${(pts[i+1].x-dx).toFixed(1)},${(pts[i+1].y-m[i+1]*dx).toFixed(1)} ${pts[i+1].x.toFixed(1)},${pts[i+1].y.toFixed(1)}`}return p}
function chart15(){const s=series15(ovMetric),W=480,H=170,mx=Math.max(1,...s.map(x=>x.v))*1.15,cur=s[s.length-1],prev=s[s.length-2],diff=cur.v-prev.v;
 const X=i=>W-10-i*(W-20)/(s.length-1),Y=v=>H-(v/mx)*(H-24),pts=s.map((x,i)=>({x:X(i),y:Y(x.v)}));const c=curve15(pts),fmt=v=>ovMetric==="rev"?"₪"+Math.round(v).toLocaleString("en-US"):v;
 const lbl=ovMetric==="rev"?"הכנסות החודש":"מתאמנים החודש",cx=pts[pts.length-1];
 const pill=`<g><circle cx="${cx.x}" cy="${cx.y}" r="6" fill="#fff" stroke="#E11D2E" stroke-width="3"/><rect x="${cx.x+10}" y="${cx.y-30}" width="${ovMetric==="rev"?96:72}" height="26" rx="13" fill="#ffffff"/><text x="${cx.x+10+(ovMetric==="rev"?48:36)}" y="${cx.y-12}" text-anchor="middle" font-size="12" font-weight="700" fill="#16050a">${esc(cur.l)} · ${fmt(cur.v)}</text></g>`;
 const hits=s.map((x,i)=>`<rect x="${X(i)-18}" y="0" width="36" height="${H}" fill="transparent"><title>${x.l}: ${fmt(x.v)}</title></rect>`).join("");
 const labels=s.map((x,i)=>`<text x="${X(i)}" y="${H+18}" text-anchor="middle" font-size="11" fill="${i===s.length-1?"#F4EDEE":"#6B6B73"}" font-weight="${i===s.length-1?700:400}">${esc(x.l)}</text>`).join("");
 const chip=prev.v||diff?`<span class="chip15 ${diff>=0?"up":"dn"}">${diff>=0?"+":"−"}${fmt(Math.abs(diff))} מ${esc(prev.l)}</span>`:"";
 return`<div class="card c15-c"><h3>לאורך השנה</h3><div class="row" style="align-items:baseline;gap:8px;margin-top:4px;flex-wrap:wrap"><b class="c15-big">${fmt(cur.v)}</b><span class="s12 m40">${lbl}</span>${chip}</div>
 <div class="t15" role="tablist" aria-label="מה להציג"><button role="tab" aria-selected="${ovMetric==="tr"}" class="${ovMetric==="tr"?"on":""}" data-act="ovMetric" data-arg="tr">מתאמנים</button><button role="tab" aria-selected="${ovMetric==="rev"}" class="${ovMetric==="rev"?"on":""}" data-act="ovMetric" data-arg="rev">הכנסות</button></div>
 <svg class="c15-svg" viewBox="0 -8 ${W} ${H+32}" role="img" aria-label="${esc(lbl)} ב-12 החודשים האחרונים"><defs><linearGradient id="g15" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E11D2E" stop-opacity=".22"/><stop offset="1" stop-color="#E11D2E" stop-opacity="0"/></linearGradient></defs>
 <line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="rgba(255,255,255,.1)"/><path d="${c} L${pts[pts.length-1].x},${H} L${pts[0].x},${H} Z" fill="url(#g15)"/><path d="${c}" fill="none" stroke="#E11D2E" stroke-width="3" stroke-linecap="round"/>${pill}${labels}${hits}</svg>${ovMetric==="rev"?'<p class="s12 m40">הכנסות לפי תשלומים שתועדו. אפס מציין שאין סכום רשום.</p>':""}</div>`}
V.overview=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const dk=isDesk(),act=trainees.filter(t=>t.traineeUid).length,wk=trainees.reduce((a,t)=>a+(trData(t)?weekCount(trData(t).workouts):0),0),pl=trainees.reduce((a,t)=>a+plannedDays(trData(t)?.plan),0);
 const exp=trainees.reduce((a,t)=>a+(+t.payment?.amount||0),0),inc=incomeMonth(),lm=new Date();lm.setDate(1);lm.setMonth(lm.getMonth()-1);const lk=dayISO(lm).slice(0,7);
 const incPrev=trainees.reduce((s,t)=>s+(t.payments||[]).filter(p=>String(p.date).slice(0,7)===lk).reduce((a,p)=>a+(+p.amount||0),0),0),pct=incPrev?Math.round(100*(inc-incPrev)/incPrev):null;
 const open=trainees.filter(t=>payState(t)?.cls==="bad").length,mk=dayISO().slice(0,7),nw=trainees.filter(t=>String(t.created||"").slice(0,7)===mk).length;
 const na=trainees.map(t=>nutAdh(t)).filter(v=>v!==null),nut=na.length?Math.round(na.reduce((a,v)=>a+v,0)/na.length):null,wp=pl?Math.round(100*wk/pl):null;
 const k1=`<div class="card k15"><span class="s13 m40">רווח החודש</span><b class="k15-v">${nis(inc)}</b>${pct!==null?`<span class="chip15 ${pct>=0?"up":"dn"}">${pct>=0?"+":"−"}${Math.abs(pct)}% מהחודש שעבר</span>`:""}<span class="s12 m40">מתוך ${nis(exp)} צפוי${open?` · ${open} תשלומים פתוחים`:""}</span></div>`;
 const k2=`<div class="card k15 k24">${dial22(trainees.length?act/trainees.length:0,150,"פעילים",`${act}/${trainees.length}`,"מתאמנים",`${act} פעילים מתוך ${trainees.length} מתאמנים`)}${nw?`<span class="chip15 up">+${nw} החודש</span>`:""}</div>`;
 const rg=(v,c,n)=>`<div class="k15-r"><div class="k15-rc">${ring15((v||0)/100,c)}<b>${v===null?"—":v+"%"}</b></div><span>${n}</span></div>`;
 const k3=`<div class="card k15"><span class="s13 m40">עמידה ביעדים השבוע</span><div class="k15-rs">${rg(wp,"#E11D2E","אימונים")}${rg(nut,"#F4EDEE","תזונה")}</div></div>`;
 const add=`<button class="${dk?"btn dk-add":"ib red"}" data-act="go" data-arg="newtr" aria-label="מתאמן חדש">${ic("plus")}${dk?" מתאמן חדש":""}</button>`;
 const head=c4head(`${greet()}${firstName()?", "+esc(firstName()):""}`,todayStr(),add);
 return head+`<div class="k15-row">${k1}${k2}${k3}</div><div class="c15-g">${attn15(dk)}${chart15()}</div>`};
Object.assign(A,{ovCat(k){ovCat=k;ovAll=false;render()},ovAll(){ovAll=!ovAll;render()},ovMetric(k){ovMetric=k;render()}});
/* v16: weekly wins card under the yearly chart */
// Historical weight notices may describe cumulative or conflicting periods.
function winAction26(x){
 if(/ירד|ירידה|משקל/.test(x.txt))return `<button class="mini" data-act="go" data-arg="tr:${esc(x.t.email)}">אימות נתון</button>`;
 return `<button class="mini" data-act="cheer16" data-arg="${esc(x.t.email)}" aria-label="פרגון ל${esc(x.t.name)}">פרגון</button>`
}
function wins16(){const f=weekStart().getTime(),o=[],seen=new Set();
 trainees.forEach(t=>{const d=trData(t);if(!d)return;(d.messages||[]).filter(m=>m.kind==="win"&&dayKey(m.date)>=f).forEach(m=>{const k=t.email+"|"+m.title;if(seen.has(k))return;seen.add(k);o.push({t,txt:m.title||m.text||"ניצחון",ic:m.icon||"🏆",date:m.date})})});
 wins().forEach(w=>{const k=w.t.email+"|"+w.txt;if(!seen.has(k)){seen.add(k);o.push({t:w.t,txt:w.txt,ic:/ירד/.test(w.txt)?"⬇":"✓",date:""})}});
 return o.sort((a,b)=>(b.date||"")>(a.date||"")?1:-1)}
function winsCard16(){const w=wins16();
 return`<div class="card c15-w"><div class="row"><h3 style="flex:1">ניצחונות השבוע</h3>${w.length?`<span class="chip15 up">${w.length}</span>`:""}</div>${w.slice(0,4).map(x=>`<div class="w16"><span class="w16-i">${ic("star")}</span><button class="w16-m" data-act="go" data-arg="tr:${esc(x.t.email)}"><b>${esc(x.t.name)}</b><small>${esc(x.txt)}</small></button>${winAction26(x)}</div>`).join("")||`<p class="s13 m40 mt8">עוד אין ניצחונות השבוע. כשמתאמן ישבור שיא, ישלים שבוע או ירד במשקל, זה יופיע כאן.</p>`}</div>`}
const _ov16=V.overview;V.overview=function(){const h=_ov16();const k=h.lastIndexOf('</svg></div></div>');if(k<0)return h;const at=k+'</svg></div>'.length;return h.slice(0,at).replace(/<div class="card c15-c">/,'<div class="c15-col"><div class="card c15-c">')+winsCard16()+'</div>'+h.slice(at)};
A.cheer16=function(em){const t=trainees.find(x=>x.email===em);go("chat:"+em);setTimeout(()=>{const i=document.getElementById("c6txt");if(i&&!i.value){i.value=`כל הכבוד ${fname(t?.name||"")}! 💪`;i.focus();try{upd8()}catch(e){}}},350)};
/* ================= v17: trainee "Today" screen (sketch 8): nutrition card, workout card that changes through the day, habit tiles ================= */
const H17=()=>{const h=S.settings.hab17||(S.settings.hab17={});return h[dayISO()]||(h[dayISO()]={w:0,s:0})};
function hab17Save(){const h=S.settings.hab17||{},keep=new Set(weekDates(-1).concat(weekDates()).map(dayISO));Object.keys(h).forEach(k=>{if(!keep.has(k))delete h[k]});store.meta()}
const W17=()=>+S.coachMenu?.water||2000,ST17=()=>+S.coachMenu?.steps||8000;
function ringS17(p,c,label){const R=26,C=2*Math.PI*R,f=Math.max(0,Math.min(1,p||0));return`<div class="h17-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="7"/><circle cx="32" cy="32" r="${R}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"${f?"":' style="display:none"'}/></svg><b dir="ltr">${label}</b></div>`}
function nut17(){const r=dayRec(dayISO()),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0,items=(r?.log||[]).flatMap(l=>l.items||[]),hasP=items.some(i=>i.p!=null&&i.p!==""),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0));
 const fmt=v=>v.toLocaleString("en-US"),left=tg-eat;
 return`<div class="card h17-n"><button class="h17-nb" data-act="go" data-arg="menu" aria-label="פתיחת התזונה">${ringS17(tg?eat/tg:0,"#E11D2E",fmt(eat))}<div class="h17-nt"><b>${tg?`אכלת ${fmt(eat)} מתוך ${fmt(tg)}`:`אכלת ${fmt(eat)} קל׳ היום`}</b><small>${ptg?(hasP?`חלבון ${prot} מתוך ${ptg} ג׳`:"חלבון: עוד אין נתונים"):tg?(left>0?`נשארו ${fmt(left)} קל׳`:"הגעת ליעד היומי"):"המאמן עוד לא קבע יעד"}</small>${ptg&&hasP?`<span class="bar h17-pb"><i style="width:${Math.min(100,prot/ptg*100)}%"></i></span>`:""}</div></button><button class="h17-add" data-act="newMeal" aria-label="רישום ארוחה">${ic("plus")}</button></div>`}
function vol17(w){let t=0;(w.exercises||[]).forEach(e=>(e.sets||[]).forEach(s=>{if(!s.bodyweight)t+=(+s.weight||0)*(+s.reps||0)}));return t}
function work17(){const now=new Date(),dn=doneOn(now)[0];
 if(noPlan())return`<div class="card h17-w rest"><b>עוד אין תוכנית אימונים</b><small>ברגע שהמאמן ישלח, האימון של היום יופיע כאן.</small><button class="btn2 mt12" data-act="msgCoach">${ic("msg")} הודעה למאמן</button></div>`;
 if(sess&&!sess.savedId){const p=prog(sess.key),dnS=sess.sets.filter(s=>s.done).length,tot=sess.sets.length,min=Math.max(1,Math.round((Date.now()-sess.started)/6e4));
  return`<div class="card h17-w mid"><div class="row"><span class="h17-tag red">באמצע</span><span class="s12 m40">${min} דק׳</span></div><b class="h17-wt">אימון ${esc(p.letter)} · ${esc(p.name)}</b><small>${dnS} מתוך ${tot} סטים</small><span class="bar mt8"><i style="width:${tot?dnS/tot*100:0}%"></i></span><button class="btn mt12" data-act="go" data-arg="session">חזרה לאימון</button></div>`}
 if(dn){const v=vol17(dn),sets=(dn.exercises||[]).reduce((a,e)=>a+(e.sets||[]).length,0);
  return`<div class="card h17-w done"><div class="row"><span class="h17-tag ok">${ic("check")} הושלם</span><span class="s12 m40">${hhmm(dn.date)}</span></div><b class="h17-wt">${esc(dn.program_name||"אימון")}</b><div class="h17-st"><div><b>${dn.duration_minutes||0}</b><small>דקות</small></div><div><b>${sets}</b><small>סטים</small></div><div><b dir="ltr">${v>=1000?(v/1000).toFixed(1):v}</b><small>${v>=1000?"טון":"ק״ג"} הורמו</small></div></div></div>`}
 const sc=schedule(),k=sc[now.getDay()];
 if(k!==undefined){const p=prog(k),ex=p.exercises.slice(0,3).map(e=>esc(e.name)).join(" · ");
  return`<div class="card h17-w go"><div class="h17-wh"><span class="h17-tag">האימון של היום</span><b class="h17-wt">אימון ${esc(p.letter)} · ${esc(p.name)}</b><small>${p.exercises.length} תרגילים · כ-${estMin(p)} דק׳</small><p class="h17-ex">${ex}${p.exercises.length>3?" ועוד":""}</p></div><button class="btn" data-act="start" data-arg="${k}">${ic("tri")} התחלה</button></div>`}
 let nx=null;for(let i=1;i<=7&&!nx;i++){const d=(now.getDay()+i)%7;if(sc[d]!==undefined)nx={k:sc[d],i}}
 const any=CY()[S.settings.cycle_index%CY().length];
 return`<div class="card h17-w rest"><b>יום מנוחה</b><small>${nx?`${nx.i===1?"מחר":"ביום "+DOW[(now.getDay()+nx.i)%7]+"׳"}: אימון ${esc(prog(nx.k).letter)} · ${esc(prog(nx.k).name)}`:"לפי התוכנית מהמאמן"}</small><p class="h17-ex">המנוחה היא חלק מהתוכנית. השרירים נבנים דווקא היום.</p><button class="btn2 mt12" data-act="start" data-arg="${any}">להתאמן בכל זאת</button></div>`}
function habits17(){const h=H17(),wt=W17(),stt=ST17(),kg=S.weights.find(w=>isToday(w.date));
 const T=(act,name,val,p,lbl)=>`<button class="card h17-t${p>=1?" full":""}" data-act="${act}" aria-label="${lbl}"><i style="height:${Math.round(Math.min(1,p)*100)}%"></i><b dir="ltr">${val}</b><small>${name}</small></button>`;
 return`<div class="sec"><h3>הרגלים</h3><span class="s12 m40">לחיצה לעדכון</span></div><div class="h17-hs">${T("hab17w","מים",`${(h.w/1000).toFixed(h.w%1000?1:0)}/${wt/1000}`,h.w/wt,`מים: ${h.w} מתוך ${wt} מ״ל`)}${T("hab17s","צעדים",h.s?h.s.toLocaleString("en-US"):"—",h.s/stt,`צעדים: ${h.s} מתוך ${stt}`)}${T("kgSheet","שקילה",kg?kg.kg:"—",kg?1:0,kg?`נשקלת היום: ${kg.kg}`:"רישום משקל")}</div>`}
function perfect17(){const h=H17(),now=new Date(),sc=schedule(),wOk=doneOn(now).length||sc[now.getDay()]===undefined,tg=+S.coachMenu?.kcal||0,eat=kcalOfRec(dayRec(dayISO()));
 return!noPlan()&&wOk&&h.w>=W17()&&S.weights.some(w=>isToday(w.date))&&(tg?eat>=tg*.9&&eat<=tg*1.1:eat>0)}
V.home=function(){
 const st=streak(),nm=firstName(),ini=esc((nm||user?.displayName||"?").trim()[0]||"?");
 const top=`<header class="h24-top">${myFace&&faceOf({self:1})?`<span class="h24-av" aria-hidden="true"><img src="${faceOf({self:1})}" alt=""></span>`:`<span class="h24-av" aria-hidden="true">${ini}</span>`}<div class="hd-t"><p class="hd-s">${todayStr()}</p><h1>${greet()}${nm?", "+esc(nm):""}</h1></div>${st>1?`<span class="pill24 r" aria-label="רצף של ${st} ימים">🔥 ${st} ימים ברצף</span>`:""}</header>`;
 const ok=perfect17();
 return top+`<div class="h17-wk">${week24()}</div><!--cards24--><div class="h24-g">${work17()}${nutMini24()}</div>`+habits17()+(ok?`<div class="card h17-ok" role="status"><b>יום מושלם!</b><small>${esc(coachName().split(" ")[0]||"המאמן")} רואה את זה בסקירה</small></div>`:"")};
function week24(){const sc=schedule(),ds=weekDates(),plan=Object.keys(sc).length,done=ds.filter(d=>doneOn(d).length).length;
 return`<div class="w24" role="list" aria-label="השבוע שלך · ${Math.min(done,plan)} מתוך ${plan} אימונים">${ds.map((d,i)=>{const ok=doneOn(d).length,pl=sc[i]!==undefined,t=isToday(d),R=13,C=2*Math.PI*R,f=ok?1:pl&&t?.25:0;
  return`<div class="w24-d${t?" t":""}" role="listitem" aria-label="יום ${DOW[i]}׳${ok?" · בוצע":pl?" · אימון":" · מנוחה"}"><svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" fill="none" stroke="rgba(255,255,255,${pl||ok?.16:.07})" stroke-width="4"/>${f?`<circle cx="18" cy="18" r="${R}" fill="none" stroke="${ok?"#fff":"var(--red)"}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 18 18)"/>`:""}${ok?`<path d="M12.5 18.5l3.5 3.5 7-8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`:""}</svg><small>${DOW[i]}׳</small></div>`}).join("")}</div>`}
function nutMini24(){const r=dayRec(dayISO()),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0,items=(r?.log||[]).flatMap(l=>l.items||[]),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0));
 return`<button class="card h17-n h24-n" data-act="go" data-arg="menu" aria-label="פתיחת התזונה">${tg?dial22(eat/tg,128,eat>tg?"מעל":"נשארו",Math.abs(tg-eat).toLocaleString("en-US"),"קל׳",`נאכלו ${eat} מתוך ${tg}`):dial22(0,128,"נאכלו",eat.toLocaleString("en-US"),"קל׳")}<small>${ptg?`חלבון ${prot}/${ptg}`:"תזונה"}</small></button>`}
Object.assign(A,{
 hab17w(){modal={t:"hab17",k:"w"};renderModal()},
 hab17s(){modal={t:"hab17",k:"s"};renderModal()},
 hab17add(v){const h=H17(),k=modal?.k;if(!k)return;h[k]=Math.max(0,(+h[k]||0)+(+v));hab17Save();renderModal();render()},
 hab17set(){const v=parseInt(document.getElementById("h17In")?.value||"",10);if(isNaN(v)||v<0)return;H17().s=Math.min(100000,v);hab17Save();modal=null;renderModal();render();toast("הצעדים נשמרו")}});
const _rm17=renderModal;renderModal=function(){if(modal?.t!=="hab17")return _rm17();const h=H17(),w=modal.k==="w";
 const body=w?`<h3 style="text-align:center">מים</h3><p class="h17-big" dir="ltr">${(h.w/1000).toFixed(2).replace(/\.?0+$/,"")} <small>/ ${W17()/1000} ליטר</small></p><span class="bar h17-wb"><i style="width:${Math.min(100,h.w/W17()*100)}%"></i></span>
  <div class="h17-qs mt16">${[[250,"כוס"],[500,"בקבוק קטן"],[750,"בקבוק"]].map(([v,l])=>`<button class="btn2" data-act="hab17add" data-arg="${v}">+${l}<small>${v} מ״ל</small></button>`).join("")}</div><button class="ghost mt8" data-act="hab17add" data-arg="-250"${h.w?"":" disabled"}>הורדת כוס</button>`
 :`<h3>צעדים היום</h3><p class="s12 m40 mt4">היעד: ${ST17().toLocaleString("en-US")} צעדים. את המספר רואים באפליקציית הבריאות בטלפון.</p><input id="h17In" class="field mt12" type="number" inputmode="numeric" dir="ltr" value="${h.s||""}" placeholder="למשל 6500" aria-label="מספר צעדים"><button class="btn mt12" data-act="hab17set">שמירה</button>`;
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="${w?"מים":"צעדים"}">${body}<button class="ghost" data-act="close">סגירה</button></div></div>`};
/* ================= v18a: coach → trainee overview: period switch on the cards, "what to watch" instead of recent activity ================= */
let ovPer18="w";
function per18Start(t){const p=tv.data.plan;if(ovPer18==="w")return weekStart();if(ovPer18==="m"){const d=new Date();d.setHours(0,0,0,0);d.setDate(1);return d}
 const c=p?.created||p?.updated||t.created;const ws=tv.data.workouts||[];const f=c?new Date(c):ws.length?new Date(ws[ws.length-1].date):new Date();f.setHours(0,0,0,0);return f}
function prs18(ws,from){const best={},out=[];ws.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(w=>(w.exercises||[]).forEach(e=>{let m=0;(e.sets||[]).forEach(s=>{if(!s.bodyweight&&+s.weight>m)m=+s.weight});if(!m)return;if(best[e.name]!=null&&m>best[e.name]&&new Date(w.date)>=from)out.push({n:e.name,v:m,date:w.date});best[e.name]=Math.max(best[e.name]||0,m)}));return out}
tOv=function(t){const{workouts=[],weights=[],meals=[]}=tv.data,p=tv.data.plan,pl=plannedDays(p),from=per18Start(t),fk=from.getTime(),now=new Date();
 const days=Math.max(1,Math.round((dayKey(now)-dayKey(from))/864e5)+1),weeks=Math.max(1,Math.ceil(days/7));
 const wIn=workouts.filter(w=>dayKey(w.date)>=fk).length,plan=pl?pl*(ovPer18==="w"?1:weeks):0;
 const mDays=(meals||[]).filter(m=>m.id&&new Date(m.id).getTime()>=fk&&(m.log||[]).some(l=>(l.items||[]).length)).length;
 const w1=weights[0],wb=weights.find(w=>dayKey(w.date)<fk)||weights[weights.length-1],dKg=w1&&wb&&w1!==wb?Math.round((w1.kg-wb.kg)*10)/10:null,prs=prs18(workouts,from);
 const lab={w:"השבוע",m:"החודש",p:"מתחילת התוכנית"}[ovPer18],rng=`${hebDate(from)} – היום`;
 const K=(l,v,sub)=>`<div class="card kpi k18"><p>${l}</p><div class="v">${v}</div>${sub?`<small>${sub}</small>`:""}</div>`;
 const seg=`<div class="seg18" role="tablist" aria-label="תקופה">${[["w","שבוע"],["m","חודש"],["p","מתחילת התוכנית"]].map(([k,l])=>`<button role="tab" aria-selected="${ovPer18===k}" class="${ovPer18===k?"on":""}" data-act="ovPer18" data-arg="${k}">${l}</button>`).join("")}</div>`;
 const cards=`<div class="card c4-p p18"><div class="row18"><div><b>${lab}</b> <span class="s12 m40">· ${rng}</span></div>${seg}</div><div class="kpis c4-k">${K("משקל",w1?KILO(w1.kg):"—",dKg===null?"":`<bdi>${dKg>0?"+":""}${dKg}</bdi> ק״ג ${lab}`)}${K("אימונים",`<bdi>${wIn}${plan?"/"+plan:""}</bdi>`,plan?`${Math.round(Math.min(1,wIn/plan)*100)}% מהמתוכנן`:"")}${K("תזונה",`<bdi>${mDays}/${days}</bdi>`,"ימים עם תיעוד")}${K("שיאים",prs.length,prs[0]?esc(prs[prs.length-1].n)+" "+prs[prs.length-1].v:"")}</div></div>`;
 /* what to watch: up to 4 things that need the coach */
 const watch=[],al=sortAl(alertsFor(t));al.slice(0,2).forEach(a=>watch.push({c:a.lvl==="r"?"#E11D2E":"#B45309",i:"zap",h:a.txt,s:"",b:null}));
 if(p?.validUntil){const left=Math.round((new Date(p.validUntil)-now)/864e5);if(left<=14)watch.push({c:"#E11D2E",i:"dumb",h:left<0?"התוכנית הסתיימה":`התוכנית נגמרת בעוד ${left} ימים`,s:"כדאי להכין את השלב הבא",b:["עדכון","ttab","plan"]})}
 const lm=(tv.data.messages||[]).slice().sort((a,b)=>a.date<b.date?1:-1)[0];if(lm)watch.push({c:"#7C3AED",i:"msg",h:"ההודעה האחרונה ממנו",s:`״${esc((lm.text||"").slice(0,70))}״ · ${ago(lm.date)}`,b:["תשובה","ttab","chat"]});
 if(prs.length&&watch.length<4){const x=prs[prs.length-1];watch.push({c:"#16A34A",i:"trophy",h:`שיא ב${esc(x.n)}: ${x.v} ק״ג`,s:ago(x.date),b:null})}
 const wc=`<div class="card c4-p"><h3>על מה לשים לב</h3>${watch.slice(0,4).map(x=>`<div class="w18"><span class="w18-i" style="color:${x.c};background:${x.c}14">${ic(x.i)}</span><div><b>${x.h}</b>${x.s?`<small>${x.s}</small>`:""}</div>${x.b?`<button class="mini" data-act="${x.b[1]}" data-arg="${x.b[2]}">${x.b[0]}</button>`:""}</div>`).join("")||`<p class="s13 m40">הכל במסלול. אין כרגע משהו שדורש טיפול.</p>`}</div>`;
 return`${cards}<div class="c4-ovg mt12"><div class="stack">${wc}</div>
 <div class="stack"><div class="card c4-p"><h3>משקל</h3>${weights.slice(0,6).map(w=>`<div class="crm-kv"><span>${hebDate(w.date)}</span><b>${KILO(w.kg)}</b></div>`).join("")||`<p class="s13 m40">אין שקילות.</p>`}</div>
 ${(tv.data.measures||[]).length?`<div class="card c4-p"><h3>מדדי גוף</h3>${(()=>{const l=tv.data.measures[0];return MEAS.filter(([k])=>l[k]!=null).map(([k,lb,u])=>`<div class="crm-kv"><span>${lb}</span><b><bdi>${l[k]}</bdi> ${u}</b></div>`).join("")})()}<p class="s12 m40 mt8">נמדד ${hebDate(tv.data.measures[0].date)}</p></div>`:""}
 ${t.notes?`<div class="card c4-p"><h3>הערות שלי</h3><p class="s13" style="line-height:1.6;white-space:pre-line">${esc(t.notes)}</p></div>`:""}</div></div>`};
A.ovPer18=k=>{ovPer18=k;render()};
/* ================= v18b: exercise picture in the plan editor (library picture or your own link) ================= */
Object.assign(IC,{zap:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'});
const exImg18=e=>safeUrl(e.img||"")||extInfo(e.name)?.img||"";
const _exRow18=exRow;exRow=function(e,i,full){const h=_exRow18(e,i,full),im=exImg18(e);
 return h.replace('<span class="c4-exn">',`<span class="c4-exn x18-w"><button class="x18-th" data-act="x18img" data-arg="${i}" aria-label="תמונה של ${esc(e.name)}${e.img?" (שלך)":""} · לחיצה להחלפה">${im?`<img alt="" src="${esc(im)}" loading="lazy">`:ic("dumb")}</button><span class="x18-tx">`).replace(/(<span class="c4-exn x18-w">[^]*?<\/small>)<\/span>/,"$1</span></span>")};
A.x18img=function(i){pedSync();modal={t:"x18img",i:+i};renderModal();setTimeout(()=>document.getElementById("x18In")?.focus(),60)};
A.x18save=function(clear){const w=ped?.plan?.workouts[ped.plan.cycle[ped.wi]],e=w?.exercises[modal.i];if(!e)return;const v=clear?"":document.getElementById("x18In").value.trim();
 if(v&&!safeUrl(v)){toast("הקישור צריך להתחיל ב-https://");return}if(v)e.img=v;else delete e.img;modal=null;renderModal();render();toast(v?"התמונה עודכנה":"חזרנו לתמונה מהספרייה")};
const _rm18=renderModal;renderModal=function(){if(modal?.t!=="x18img")return _rm18();const w=ped?.plan?.workouts[ped.plan.cycle[ped.wi]],e=w?.exercises[modal.i];if(!e){modal=null;return _rm18()}const im=exImg18(e);
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="תמונה של התרגיל"><h3>תמונה · ${esc(e.name)}</h3><div class="x18-pv">${im?`<img alt="" src="${esc(im)}">`:ic("dumb")}</div><p class="s12 m40 mt8">${e.img?"זו תמונה שהוספת.":im?"זו התמונה מספריית התרגילים. אפשר להחליף בקישור משלך.":"אין תמונה לתרגיל הזה. אפשר להוסיף קישור."}</p>
 <input id="x18In" class="field sm mt12" dir="ltr" placeholder="https://…/image.jpg" value="${esc(e.img||"")}" aria-label="קישור לתמונה"><button class="btn mt12" data-act="x18save">שמירה</button>${e.img?`<button class="btn2 mt8" data-act="x18save" data-arg="1">חזרה לתמונה מהספרייה</button>`:""}<button class="ghost" data-act="close">ביטול</button></div></div>`};
function planImg18(n){const p=S.coachPlan;if(!p?.workouts)return"";for(const k in p.workouts){const x=(p.workouts[k].exercises||[]).find(e=>e.name===n&&e.img);if(x)return safeUrl(x.img)||""}return""}
const _info18=infoHtml;infoHtml=function(n){const h=_info18(n),mine=planImg18(n);if(!mine)return h;
 return h.replace(/<img alt="" src="[^"]*"/,`<img alt="" src="${esc(mine)}"`).replace(/<span class="ico" style="width:92px;height:92px;border-radius:14px">[^]*?<\/span>/,`<img alt="" src="${esc(mine)}" style="width:92px;height:92px;flex:none;object-fit:cover;border-radius:14px;background:#fff">`)};
/* ================= v18c: payments — yearly chart, "needs handling" list (debt first), trainee detail, export for the accountant ================= */
let pay18Sel=null,pay18Paid=false;
function chatPrefill18(em,txt){go("chat:"+em);setTimeout(()=>{const i=document.getElementById("c6txt");if(i&&!i.value){i.value=txt;i.focus();try{upd8()}catch(e){}}},350)}
const MON18=["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
V.payments=function(){
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const st=t=>payState(t),todo=trainees.filter(t=>["bad","mid"].includes(st(t)?.cls)).sort((a,b)=>(st(a).cls==="bad"?0:1)-(st(b).cls==="bad"?0:1)||(st(b).days||0)-(st(a).days||0)),paid=trainees.filter(t=>st(t)?.cls==="ok"),none=trainees.filter(t=>!st(t));
 const owe=t=>{const s=st(t),a=+t.payment?.amount||0;return s?.cls==="bad"?a*Math.max(1,Math.ceil(s.days/30)):a},sum=todo.reduce((a,t)=>a+owe(t),0),debt=todo.filter(t=>st(t).cls==="bad").reduce((a,t)=>a+owe(t),0);
 if(!pay18Sel||!trainees.some(t=>t.email===pay18Sel))pay18Sel=(todo[0]||trainees[0])?.email||null;
 const k=ovMetric;ovMetric="rev";let ch="";try{ch=chart15()}catch(e){}ovMetric=k;ch=ch.replace(/<div class="t15" role="tablist" aria-label="מה להציג">[^]*?<\/div>/,"");
 const row=t=>{const s=st(t),on=t.email===pay18Sel;return`<button class="p18-r${on?" on":""}" data-act="pay18Sel" data-arg="${esc(t.email)}" aria-pressed="${on}">${crmav(t)}<span class="p18-n"><b>${esc(t.name)}</b><small>${s?.cls==="bad"?`באיחור ${s.days} ימים`:s?.cls==="mid"?`מועד ${s.txt}`:t.payment?.amount?"שולם":"לא הוגדר מחיר"}</small></span><span class="p18-a"><b>${nis(s?.cls==="ok"?+t.payment?.amount||0:owe(t))}</b>${s?`<small class="p18-${s.cls}">${s.cls==="bad"?"● חוב":s.cls==="mid"?"◐ ממתין":"✓ שולם"}</small>`:""}</span></button>`};
 const list=`<div class="card p18-l"><div class="row"><b style="flex:1">צריך לטפל</b>${sum?`<b class="red">${nis(sum)}</b>`:""}</div>${todo.map(row).join("")||`<p class="s13 m40 mt8">כולם שילמו 🎉</p>`}
  <button class="p18-tg" data-act="pay18Paid" aria-expanded="${pay18Paid}"><span style="color:#16A34A">${ic("check")}</span><b>שילמו · ${paid.length}</b><span class="m40">${ic(pay18Paid?"chev":"left")}</span></button>${pay18Paid?paid.map(row).join(""):""}${none.length?`<p class="s12 m40 mt8">${none.length} בלי מחיר חודשי</p>`:""}</div>`;
 const t=trainees.find(x=>x.email===pay18Sel);let det="";
 if(t){const s=st(t),p=t.payment||{},hist=(t.payments||[]).slice().sort((a,b)=>a.date<b.date?1:-1),tot=hist.reduce((a,x)=>a+(+x.amount||0),0);
  det=`<div class="card p18-d"><div class="row" style="gap:12px">${crmav(t)}<div style="flex:1;min-width:0"><h3>${esc(t.name)}</h3><p class="s12 m40">${p.amount?nis(p.amount)+" לחודש":"לא הוגדר מחיר"}${p.paidUntil?` · שולם עד ${hebDate(p.paidUntil)}`:""}</p></div>${s?`<span class="crm-tag ${s.cls}">${s.cls==="bad"?"● חוב":s.cls==="mid"?"◐ ממתין":"✓ שולם"}</span>`:""}</div>
  <div class="kpis c4-k mt12"><div class="card kpi"><p>שולם עד היום</p><div class="v">${nis(tot)}</div></div><div class="card kpi"><p>פתוח</p><div class="v">${s&&s.cls!=="ok"?nis(owe(t)):nis(0)}</div></div><div class="card kpi"><p>תשלום אחרון</p><div class="v s15">${hist[0]?hebDate(hist[0].date):"—"}</div></div></div>
  <div class="p18-act">${s&&s.cls!=="ok"?`<button class="btn2" data-act="pay18Rem" data-arg="${esc(t.email)}">${ic("msg")} תזכורת בצ׳אט</button>`:""}<button class="btn" data-act="payQuick" data-arg="${esc(t.email)}">התקבל תשלום</button><button class="mini" data-act="go" data-arg="tr:${esc(t.email)}">פתיחת הכרטיס</button></div>
  <h3 class="mt16">היסטוריה</h3>${hist.slice(0,8).map(x=>`<div class="crm-kv"><span>${hebDate(x.date)}</span><b>${nis(x.amount)}</b></div>`).join("")||`<p class="s13 m40">עוד לא נרשמו תשלומים.</p>`}</div>`}
 return`${isDesk()?"":back("overview")}`+c4head("תשלומים",todayStr(),`<button class="btn2 p18-x" data-act="pay18Exp">${ic("down")} ייצוא לרואה חשבון</button>`)+
  `<div class="p18-top"><div class="card c15-ch">${ch}</div><div class="card kpi p18-k">${(()=>{const inc=incomeMonth(),exp=inc+debt;return dial22(exp?inc/exp:0,150,"נגבה החודש",nis(inc),exp?`מתוך ${nis(exp)}`:"",`נגבה ${inc} מתוך ${exp}`)})()}<p class="mt8">חובות פתוחים</p><div class="v">${nis(debt)}</div><span class="badge ${debt?"r":"l"}">${todo.filter(t=>st(t).cls==="bad").length} מתאמנים</span></div></div>
  <div class="p18-g">${list}${det}</div>`};
Object.assign(A,{
 pay18Sel(em){pay18Sel=em;render()},
 pay18Paid(){pay18Paid=!pay18Paid;render()},
 pay18Rem(em){const t=trainees.find(x=>x.email===em);chatPrefill18(em,`היי ${fname(t?.name||"")}, רק תזכורת קטנה על התשלום של ${MON18[new Date().getMonth()]} 🙏 תודה!`)},
 pay18Exp(){const rows=[["תאריך","מתאמן","סכום (₪)","אמצעי"]];trainees.forEach(t=>(t.payments||[]).forEach(x=>rows.push([dayISO(new Date(x.date)),t.name||t.email,+x.amount||0,{bit:"ביט",bank:"העברה",cash:"מזומן"}[t.payment?.method]||""])));
  rows.splice(1,rows.length,...rows.slice(1).sort((a,b)=>a[0]<b[0]?1:-1));
  const csv="﻿"+rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(",")).join("\r\n"),a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=`ProTrack-תשלומים-${dayISO()}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast(`יוצאו ${rows.length-1} תשלומים`)}});
/* ================= v18d: messages — newest conversation on top, like WhatsApp ================= */
const _convos18=convos;convos=function(){return _convos18().sort((a,b)=>((b.last?.date||"")>(a.last?.date||"")?1:(b.last?.date||"")<(a.last?.date||"")?-1:0))};
/* ================= v18e: wins page — weight lifted together, PR streaks, wins by kind ================= */
let win18P="w";
function vol18(ws,from){let v=0;ws.forEach(w=>{if(dayKey(w.date)<from)return;(w.exercises||[]).forEach(e=>(e.sets||[]).forEach(s=>{if(!s.bodyweight)v+=(+s.weight||0)*(+s.reps||0)}))});return v}
function prStreak18(ws){const pr=prs18(ws,new Date(0)),wk=new Set(pr.map(p=>{const d=new Date(p.date);d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d.getTime()}));
 let s=0,c=weekStart().getTime();if(!wk.has(c))c-=7*864e5;while(wk.has(c)){s++;c-=7*864e5}return s}
const ton18=v=>v>=1000?`${(v/1000).toFixed(1)} טון`:`${Math.round(v)} ק״ג`;
V.wins=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const from=(win18P==="w"?weekStart():(()=>{const d=new Date();d.setHours(0,0,0,0);if(win18P==="m")d.setDate(1);else{d.setMonth(0,1)}return d})()).getTime();
 const W=wins16(),per=trainees.map(t=>{const ws=trData(t)?.workouts||[];return{t,v:vol18(ws,from),st:prStreak18(ws)}}),tot=per.reduce((a,x)=>a+x.v,0);
 const weeks=[...Array(6)].map((_,i)=>{const s=weekStart().getTime()-(5-i)*7*864e5,e=s+7*864e5;return trainees.reduce((a,t)=>a+(trData(t)?.workouts||[]).filter(w=>{const k=dayKey(w.date);return k>=s&&k<e}).reduce((b,w)=>b+vol18([w],0),0),0)});
 const mx=Math.max(1,...weeks),bars=`<div class="v18-b" role="img" aria-label="משקל שהורם בששת השבועות מהישן לחדש: ${weeks.map(ton18).join(", ")}">${weeks.map((v,i)=>`<i style="height:${Math.max(4,Math.round(v/mx*100))}%"${i===5?' class="on"':""}>${v===mx&&v>0?`<span>${ton18(v)}</span>`:""}</i>`).join("")}</div><div class="v18-bl"><span>לפני 5 שבועות</span><span>השבוע</span></div>`;
 const seg=`<div class="seg18" role="tablist" aria-label="תקופה">${[["w","השבוע"],["m","החודש"],["y","השנה"]].map(([k,l])=>`<button role="tab" aria-selected="${win18P===k}" class="${win18P===k?"on":""}" data-act="win18P" data-arg="${k}">${l}</button>`).join("")}</div>`;
 const lb=(title,sub,rows,fmt)=>`<div class="card c4-p"><h3>${title}</h3><p class="s12 m40">${sub}</p>${rows.length?rows.slice(0,5).map((x,i)=>`<button class="lb18" data-act="go" data-arg="tr:${esc(x.t.email)}"><b class="lb18-n${i?"":" top"}">${i+1}</b>${crmav(x.t)}<span class="lb18-t">${esc(x.t.name)}</span><b>${fmt(x)}</b></button>`).join(""):`<p class="s13 m40 mt8">עוד אין נתונים.</p>`}</div>`;
 const cat=x=>/ירד|ק״ג מ|משקל/.test(x.txt)||x.ic==="⬇"?"kg":/שיא/.test(x.txt)?"pr":"con",cols=[["pr","שיאים","#E11D2E"],["kg","משקל","#16A34A"],["con","עקביות","#F4EDEE"]];
 const col=([k,n,c])=>{const L=W.filter(x=>cat(x)===k);return`<div class="card c4-p"><div class="row"><i class="dot18" style="background:${c}"></i><h3 style="flex:1">${n}</h3><span class="chip15">${L.length}</span></div>${L.map(x=>`<div class="w16"><button class="w16-m" data-act="go" data-arg="tr:${esc(x.t.email)}"><b>${esc(x.t.name)}</b><small>${esc(x.txt)}</small></button>${winAction26(x)}</div>`).join("")||`<p class="s13 m40 mt8">אין עדיין.</p>`}</div>`};
 return`${isDesk()?"":back("overview")}`+c4head("ניצחונות",{w:"השבוע",m:"החודש",y:"השנה"}[win18P],seg)+
  `<div class="w18g mt16"><div class="card c4-p"><p class="s12 m40">כמה משקל הורם יחד</p><div class="v18-v">${ton18(tot)}</div><p class="s12 m40">סטים × חזרות × משקל, של כל המתאמנים</p>${bars}</div>
  ${lb("רצף שיאים","שבועות ברצף עם לפחות שיא אחד",per.filter(x=>x.st).sort((a,b)=>b.st-a.st),x=>`<bdi>${x.st}</bdi> שבועות`)}
  ${lb("הכי הרבה משקל הורם",{w:"השבוע",m:"החודש",y:"השנה"}[win18P],per.filter(x=>x.v).sort((a,b)=>b.v-a.v),x=>ton18(x.v))}</div>
  <div class="w18c mt12">${cols.map(col).join("")}</div>`};
A.win18P=k=>{win18P=k;render()};
WIDE.push("wins");
const _nav18=nav;nav=function(){let h=_nav18();if(role==="coach"&&isDesk())h=h.replace(/(<button class="[^"]*" data-act="go" data-arg="payments")/,`<button class="${view==="wins"?"on":""}" data-act="go" data-arg="wins"${view==="wins"?' aria-current="page"':""}>${ic("trophy")}<span>ניצחונות</span></button>$1`);return h};
const _wc18=winsCard16;winsCard16=function(){return _wc18().replace('<h3 style="flex:1">ניצחונות השבוע</h3>','<h3 style="flex:1">ניצחונות השבוע</h3><button class="c4-more" data-act="go" data-arg="wins">הכל '+ic("left")+'</button>')};
/* ================= v18f: new-trainee wizard — 3 questions, recommended plan with a match score, other plans as a ranked list ================= */
function wzRank18(d){const G={loss:"fat",tone:"fat",mass:"muscle",fit:"muscle",rehab:"muscle"}[d.goal]||"muscle",n=+d.q18d||3,pl=d.q18p||"gym";
 const sc=(len,goal,place)=>Math.max(5,Math.min(98,(len===n?55:Math.abs(len-n)===1?30:10)+(goal?(goal===G?28:8):18)+(place?(place===pl?15:0):10)));
 const o=(S.tplPlans||[]).map(x=>({id:x.id,name:x.name,sub:`${x.plan.cycle.length===1?"אימון אחד":x.plan.cycle.length+" אימונים"} · ${tplUsers(x.id).length} מתאמנים`,s:sc(x.plan.cycle.length,x.plan.goal,x.plan.place),ex:Object.values(x.plan.workouts||{}).flatMap(w=>(w.exercises||[]).map(e=>e.name))}));
 [2,3,4,5].forEach(k=>o.push({id:"gen"+k,name:`תבנית מוכנה · ${k} ימים`,sub:"נבנית לפי המטרה · אפשר לשנות אחר כך",s:sc(k,G,pl)-2,ex:[]}));
 return o.sort((a,b)=>b.s-a.s)}
const _wz18=wzStep;wzStep=function(i){const h=_wz18(i);if(i!==2)return h;const d=wz.d;
 const a=h.indexOf('<div><p class="lb2">תוכנית אימונים</p><div class="c4-opts">'),b=h.indexOf('</div>',h.indexOf('<b>אבנה אחר כך</b>',a));if(a<0||b<0)return h;
 const R=wzRank18(d),top=R[0],chip=(k,v,l)=>`<button class="chip sm${String(d[k]||({q18d:"3",q18p:"gym",q18l:"mid"})[k])===String(v)?" on":""}" data-act="wz18q" data-arg="${k}:${v}">${l}</button>`;
 const knee=/ברך|ברכיים|knee/.test(d.limits||"")&&top.ex.some(n=>/לאנג|קפיצ|בולגרי/.test(n));
 const card=x=>`<button class="z18-top${d.plan===x.id?" on":""}" data-act="wzSet" data-arg="plan:${esc(x.id)}" aria-pressed="${d.plan===x.id}"><span class="z18-rd" aria-hidden="true"></span><span class="z18-b"><span class="chip15 up">הכי מתאים · ${x.s}%</span><b>${esc(x.name)}</b><small>${esc(x.sub)}</small>${knee?`<small class="z18-w">⚠ יש בה תרגילים שעלולים להכביד על הברך, וכתבת מגבלה בברך. כדאי להחליף אחרי הבחירה.</small>`:""}</span></button>`;
 const rows=R.slice(1,4).map(x=>`<button class="z18-r${d.plan===x.id?" on":""}" data-act="wzSet" data-arg="plan:${esc(x.id)}" aria-pressed="${d.plan===x.id}"><span class="z18-rd" aria-hidden="true"></span><span class="z18-n"><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></span><span class="bar z18-bar"><i style="width:${x.s}%"></i></span><b class="z18-p">${x.s}%</b></button>`).join("");
 const ui=`<div><p class="lb2">תוכנית אימונים</p><div class="z18-q"><div><span>ימים בשבוע</span><div class="chips">${[2,3,4,5].map(n=>chip("q18d",n,n)).join("")}</div></div><div><span>איפה</span><div class="chips">${chip("q18p","gym","חדר כושר")}${chip("q18p","home","בית")}</div></div><div><span>ניסיון</span><div class="chips">${chip("q18l","new","מתחיל/ה")}${chip("q18l","mid","בינוני")}${chip("q18l","pro","מתקדם/ת")}</div></div></div>
 ${card(top)}<p class="s12 m40 mt12" style="font-weight:700">עוד תבניות שמתאימות</p><div class="z18-list">${rows}</div><div class="z18-or"><span class="s12 m40">או</span><button class="btn2 sm${!d.plan?" on":""}" data-act="wzSet" data-arg="plan:">${ic("clock")} לבנות אחרי פגישת ההיכרות</button></div>`;
 return h.slice(0,a)+ui+h.slice(b+6)};
A.wz18q=function(v){wzSync();const[k,x]=v.split(":");wz.d[k]=x;render()};
/* ================= v19: coach calendar — day / week / month, today in detail, meetings, optional Google Calendar ================= */
let cal19V="w",gTok19=null,gEv19=[],gErr19="";
const M19=()=>S.settings.meet19||(S.settings.meet19=[]);
const TY19={pt:"אימון אישי",vid:"שיחת וידאו",chk:"פגישת מעקב",new:"פגישת היכרות"};
const dI19=d=>{const x=new Date(d);return`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
const tStr19=d=>new Date(d).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit",hour12:false});
function evOn19(day){const k=dI19(day);return[...M19().filter(m=>dI19(m.start)===k).map(m=>({...m,src:"me"})),...gEv19.filter(e=>dI19(e.start)===k&&!M19().some(m=>m.gid&&m.gid===e.id)).map(e=>({...e,src:"g"}))].sort((a,b)=>a.start<b.start?-1:1)}
function mCard19(m,now){const end=new Date(new Date(m.start).getTime()+(m.dur||45)*6e4),past=end<now,cur=!past&&new Date(m.start)<=now,t=m.email&&trainees.find(x=>x.email===m.email);
 if(m.src==="g")return`<div class="m19 g${past?" past":""}"><time>${tStr19(m.start)}</time><div class="m19-c"><b>${esc(m.title||"אירוע")}</b><small>מ-Google</small></div></div>`;
 return`<div class="m19${past?" past":""}${cur?" now":""}"><time>${tStr19(m.start)}<small>${m.dur||45} דק׳</small></time><div class="m19-c card"><div class="m19-h">${t?`${crmav(t)}`:""}<div style="flex:1;min-width:0"><b>${esc(t?.name||m.title||"פגישה")}</b><small>${TY19[m.type]||"פגישה"}${m.where?" · "+esc(m.where):""}</small></div>
 ${t?`<button class="mini wa23" data-act="wa23" data-arg="${esc(m.id)}" aria-label="שליחת פרטי הפגישה בווצאפ">${IC.wa23?ic("wa23"):""} ווצאפ</button><button class="mini" data-act="go" data-arg="chat:${esc(t.email)}">${ic("msg")} צ׳אט</button><button class="mini dk19" data-act="go" data-arg="tr:${esc(t.email)}">הכרטיס</button>`:""}<button class="ib sm19" data-act="cal19Del" data-arg="${esc(m.id)}" aria-label="מחיקת הפגישה">${ic("xx")}</button></div></div></div>`}
V.calendar=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const now=new Date(),seg=`<div class="seg18" role="tablist" aria-label="תצוגה">${[["d","יום"],["w","שבוע"],["m","חודש"]].map(([k,l])=>`<button role="tab" aria-selected="${cal19V===k}" class="${cal19V===k?"on":""}" data-act="cal19V" data-arg="${k}">${l}</button>`).join("")}</div>`;
 const g=S.settings.gcal19||{},gChip=gTok19?`<span class="chip15 up">${ic("check")} Google מחובר</span>`:g.clientId?`<button class="btn2 c19-g" data-act="cal19Conn">חיבור ל-Google</button>`:"";
 const head=`${isDesk()?"":back("overview")}`+c4head("יומן",now.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"}),`<div class="c19-ha">${gChip}${seg}<button class="btn c19-add" data-act="cal19New">${ic("plus")} פגישה</button></div>`);
 let top="";
 if(cal19V==="w"){const ws=weekStart(),ds=[...Array(7)].map((_,i)=>{const d=new Date(ws);d.setDate(ws.getDate()+i);return d});
  top=`<div class="card c19-wk"><div class="c19-wh"><b>השבוע · ${ds[0].getDate()}–${ds[6].getDate()} ${ds[6].toLocaleDateString(LOC,{month:"long"})}</b><span class="s12 m40">${ds.reduce((a,d)=>a+evOn19(d).filter(e=>e.src==="me").length,0)} פגישות</span></div><div class="c19-days">${ds.map(d=>{const ev=evOn19(d),t=dI19(d)===dI19(now);return`<button class="c19-d${t?" t":""}" data-act="cal19Day" data-arg="${dI19(d)}" aria-label="${d.toLocaleDateString(LOC,{weekday:"long",day:"numeric"})}, ${ev.length} אירועים"><span><b>${DOW[d.getDay()]}׳ ${d.getDate()}</b><small>${ev.length||""}</small></span>${ev.slice(0,4).map(e=>`<i class="${e.src==="g"?"g":""}"></i>`).join("")}${ev.length?"":`<small class="m40">פנוי</small>`}</button>`}).join("")}</div></div>`}
 if(cal19V==="m"){const f=new Date(now.getFullYear(),now.getMonth(),1),n=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  top=`<div class="card c19-mo"><div class="c19-wh"><b>${now.toLocaleDateString(LOC,{month:"long",year:"numeric"})}</b><span class="s12 m40">${M19().filter(m=>new Date(m.start).getMonth()===now.getMonth()).length} פגישות החודש</span></div><div class="c19-grid">${DOW.map(x=>`<span class="c19-dw">${x}׳</span>`).join("")}${"<span></span>".repeat(f.getDay())}${[...Array(n)].map((_,i)=>{const d=new Date(now.getFullYear(),now.getMonth(),i+1),ev=evOn19(d),t=i+1===now.getDate(),past=d<new Date(now.getFullYear(),now.getMonth(),now.getDate());return`<button class="c19-md${t?" t":""}${past?" past":""}" data-act="cal19Day" data-arg="${dI19(d)}"><b>${i+1}</b><span>${ev.slice(0,4).map(e=>`<i class="${e.src==="g"?"g":""}"></i>`).join("")}</span></button>`}).join("")}</div><p class="s12 m40 mt8">כל נקודה היא פגישה. לחיצה על יום מוסיפה בו פגישה.</p></div>`}
 const today=evOn19(now),nowLine=`<div class="c19-now" aria-label="עכשיו"><b>${tStr19(now)}</b><i></i></div>`;let placed=false;
 const list=today.map(m=>{let h="";if(!placed&&new Date(m.start)>now){h+=nowLine;placed=true}return h+mCard19(m,now)}).join("")+(placed?"":today.length?nowLine:"");
 const gBox=!g.clientId?`<details class="card c19-gb"><summary><b>חיבור ל-Google Calendar</b><span class="s12 m40">אופציונלי · הפגישות ייכנסו גם ליומן שלך</span></summary><p class="s13 m40 mt8" style="line-height:1.6">כדי לחבר צריך פעם אחת ״Client ID״ מ-Google Cloud: יוצרים פרויקט, מפעילים Google Calendar API, ויוצרים OAuth Client מסוג Web עם הכתובת ${esc(location.origin)}. עד ש-Google מאשרת את האפליקציה, רק חשבונות שתוסיף כ״משתמשי בדיקה״ יוכלו להתחבר.</p><div class="row19 mt8"><input id="gc19" class="field sm" dir="ltr" placeholder="xxxx.apps.googleusercontent.com" aria-label="Client ID"><button class="btn2" data-act="cal19Cid">שמירה</button></div></details>`:gErr19?`<p class="s12 red mt8">${esc(gErr19)}</p>`:"";
 return head+top+`<div class="c19-today"><div class="c19-wh"><b>היום · ${now.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})}</b><span class="s12 m40">${today.filter(e=>e.src==="me").length} פגישות</span></div>${list||`<div class="card c19-empty"><p class="s13 m40">אין פגישות היום.</p><button class="btn2" data-act="cal19New">${ic("plus")} קביעת פגישה</button></div>`}</div>`+gBox};
function newMeet19Html(){const m=modal,opt=(k,v,l)=>`<button class="chip sm${m[k]===v?" on":""}" data-act="cal19Set" data-arg="${k}:${v}">${l}</button>`;
 return`<h3>פגישה חדשה</h3><label class="c4-f mt12"><span>מתאמן</span><select id="m19t" class="field sm"><option value="">בלי מתאמן · אירוע אישי</option>${trainees.map(t=>`<option value="${esc(t.email)}"${m.email===t.email?" selected":""}>${esc(t.name)}</option>`).join("")}</select></label>
 <div class="grid2 mt12"><label class="c4-f"><span>תאריך</span><input id="m19d" class="field sm" type="date" value="${m.date}"></label><label class="c4-f"><span>שעה</span><input id="m19h" class="field sm" type="time" value="${m.time}"></label></div>
 <p class="lb2 mt12">משך</p><div class="chips">${[30,45,60,90].map(x=>opt("dur",x,x+" דק׳")).join("")}</div>
 <p class="lb2 mt12">סוג</p><div class="chips">${Object.entries(TY19).map(([k,l])=>opt("type",k,l)).join("")}</div>
 <label class="c4-f mt12"><span>מקום או קישור · לא חובה</span><input id="m19w" class="field sm" value="${esc(m.where||"")}" placeholder="חדר כושר / קישור לשיחה"></label>
 <label class="c4-tg2 mt12"><input type="checkbox" id="m19s"${m.send?" checked":""}><span>לשלוח למתאמן בצ׳אט, עם קישור להוספה ליומן שלו</span></label><label class="c4-tg2 mt8"><input type="checkbox" id="m19wa"${m.wa?" checked":""}><span>לפתוח הודעת ווצאפ מוכנה עם פרטי השיחה</span></label>
 <button class="btn mt16" data-act="cal19Save">שמירת הפגישה</button><button class="ghost" data-act="close">ביטול</button>`}
function sync19(){const g=id=>document.getElementById(id);if(!modal||modal.t!=="m19")return;modal.email=g("m19t")?.value??modal.email;modal.date=g("m19d")?.value||modal.date;modal.time=g("m19h")?.value||modal.time;modal.where=g("m19w")?.value??modal.where;modal.send=!!g("m19s")?.checked}
const _rm19=renderModal;renderModal=function(){if(modal?.t!=="m19")return _rm19();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="פגישה חדשה">${newMeet19Html()}</div></div>`};
const gIso19=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,"");
function gcalLink19(m,t){const s=new Date(m.start),e=new Date(s.getTime()+(m.dur||45)*6e4);return"https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(`${TY19[m.type]||"פגישה"} עם ${user?.displayName||"המאמן"}`)+"&dates="+gIso19(s)+"/"+gIso19(e)+(m.where?"&location="+encodeURIComponent(m.where):"")}
function gLoad19(cb){if(window.google?.accounts?.oauth2)return cb();const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=cb;s.onerror=()=>{gErr19="לא הצלחנו לטעון את Google. בדוק את החיבור לאינטרנט.";render()};document.head.appendChild(s)}
async function gFetch19(){if(!gTok19)return;try{const ws=weekStart(),to=new Date(ws);to.setDate(to.getDate()+42);const r=await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${ws.toISOString()}&timeMax=${to.toISOString()}`,{headers:{Authorization:"Bearer "+gTok19}});
 if(!r.ok)throw new Error(r.status);const j=await r.json();gEv19=(j.items||[]).filter(e=>e.start?.dateTime).map(e=>({id:e.id,title:e.summary,start:e.start.dateTime,dur:Math.round((new Date(e.end.dateTime)-new Date(e.start.dateTime))/6e4)}));gErr19="";render()}catch(e){gErr19="החיבור ל-Google נכשל. נסה להתחבר שוב.";gTok19=null;render()}}
async function gInsert19(m,t){if(!gTok19)return;try{const s=new Date(m.start),e=new Date(s.getTime()+(m.dur||45)*6e4);const r=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events",{method:"POST",headers:{Authorization:"Bearer "+gTok19,"Content-Type":"application/json"},body:JSON.stringify({summary:`${TY19[m.type]||"פגישה"}${t?" · "+t.name:""}`,location:m.where||undefined,start:{dateTime:s.toISOString()},end:{dateTime:e.toISOString()}})});if(r.ok){const j=await r.json();m.gid=j.id;store.meta()}}catch(e){}}
Object.assign(A,{
 cal19V(k){cal19V=k;render()},
 cal19New(d){const n=new Date();n.setMinutes(n.getMinutes()<30?30:60,0,0);if(n.getMinutes()===0&&n.getHours()===new Date().getHours())n.setHours(n.getHours()+1);modal={t:"m19",email:"",date:typeof d==="string"&&d?d:dI19(new Date()),time:`${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}`,dur:45,type:"pt",where:"",send:true};renderModal()},
 cal19Day(d){A.cal19New(d)},
 cal19Set(v){sync19();const[k,x]=v.split(":");modal[k]=k==="dur"?+x:x;renderModal()},
 async cal19Save(){sync19();const m=modal;m.wa=!!document.getElementById("m19wa")?.checked;if(!m.date||!m.time){toast("צריך תאריך ושעה");return}const start=new Date(`${m.date}T${m.time}`);if(isNaN(start)){toast("התאריך לא תקין");return}
  const rec={id:uid(),email:m.email||"",start:start.toISOString(),dur:m.dur,type:m.type,where:(m.where||"").trim()},t=trainees.find(x=>x.email===rec.email);
  M19().push(rec);M19().sort((a,b)=>a.start<b.start?-1:1);const cut=Date.now()-60*864e5;S.settings.meet19=M19().filter(x=>new Date(x.start).getTime()>cut);store.meta();modal=null;renderModal();render();toast("הפגישה נשמרה");
  if(t&&m.wa)wa23(t,waTxt23(rec,t));
  gInsert19(rec,t);
  if(t&&m.send){const txt=`נקבעה לנו ${TY19[rec.type]} ב${start.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})} בשעה ${tStr19(start)}${rec.where?" · "+rec.where:""} 📅\nלהוספה ליומן שלך: ${gcalLink19(rec,t)}`;
   try{chatPrefill18(t.email,txt)}catch(e){}}},
 cal19Del(id){const m=M19().find(x=>x.id===id);if(!m)return;S.settings.meet19=M19().filter(x=>x.id!==id);store.meta();render();toast("הפגישה נמחקה");
  if(gTok19&&m.gid)fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(m.gid)}`,{method:"DELETE",headers:{Authorization:"Bearer "+gTok19}}).catch(()=>{})},
 cal19Cid(){const v=(document.getElementById("gc19")?.value||"").trim();if(!/\.apps\.googleusercontent\.com$/.test(v)){toast("זה לא נראה כמו Client ID של Google");return}S.settings.gcal19={clientId:v};store.meta();render();toast("נשמר. עכשיו לוחצים ״חיבור ל-Google״")},
 cal19Conn(){const cid=S.settings.gcal19?.clientId;if(!cid)return;gLoad19(()=>{try{google.accounts.oauth2.initTokenClient({client_id:cid,scope:"https://www.googleapis.com/auth/calendar.events",callback:r=>{if(r.access_token){gTok19=r.access_token;gFetch19();toast("Google Calendar מחובר")}else{gErr19="לא אישרת גישה ליומן.";render()}}}).requestAccessToken()}catch(e){gErr19="החיבור ל-Google נכשל.";render()}})}});
WIDE.push("calendar");
const _nav19=nav;nav=function(){let h=_nav19();if(role==="coach"&&isDesk())h=h.replace(/(<button class="[^"]*" data-act="go" data-arg="wins")/,`<button class="${view==="calendar"?"on":""}" data-act="go" data-arg="calendar"${view==="calendar"?' aria-current="page"':""}>${ic("cal")}<span>יומן</span></button>$1`);return h};
const _me19=V.me;V.me=function(){const h=_me19();if(role!=="coach"||isDesk())return h;const i=h.indexOf("</header>");const link=`<div class="c19-ml"><button class="card c19-mlb" data-act="go" data-arg="calendar">${ic("cal")}<b>יומן</b><span class="m40">${ic("left")}</span></button><button class="card c19-mlb" data-act="go" data-arg="wins">${ic("trophy")}<b>ניצחונות</b><span class="m40">${ic("left")}</span></button><button class="card c19-mlb" data-act="go" data-arg="payments">${ic("card")}<b>תשלומים</b><span class="m40">${ic("left")}</span></button></div>`;return i<0?link+h:h.slice(0,i+9)+link+h.slice(i+9)};
/* ================= v20a: automations — rules by category, who they apply to, drafts ready to send, recommendations ================= */
const AR20=[
 {id:"nut2",cat:"nut",h:"לא תיעד ארוחות יומיים",a:"תזכורת לתעד",rec:1,txt:t=>`היי ${fname(t.name)}, שמתי לב שלא תיעדת ארוחות כבר יומיים. מזכיר לתעד כדי שנוכל לעקוב אחרי ההתקדמות 🙏`},
 {id:"idle5",cat:"work",h:"לא התאמן 5 ימים",a:"הודעה חמה",rec:1,txt:t=>`היי ${fname(t.name)}, מה שלומך? לא ראיתי אימון כבר כמה ימים. הכל בסדר? אם משהו מסתבך בלו״ז, נמצא פתרון ביחד 💪`},
 {id:"pr",cat:"work",h:"שבר שיא",a:"פרגון",rec:1,txt:(t,x)=>`כל הכבוד ${fname(t.name)}! שיא חדש ב${x||"אימון"} 🔥`},
 {id:"payDue",cat:"pay",h:"יום לפני מועד תשלום",a:"תזכורת עדינה",rec:0,txt:t=>`היי ${fname(t.name)}, רק תזכורת שמחר מועד התשלום החודשי 🙏`},
 {id:"payLate",cat:"pay",h:"3 ימים באיחור",a:"תזכורת",rec:1,txt:t=>`היי ${fname(t.name)}, רק תזכורת קטנה על התשלום של ${MON18[new Date().getMonth()]} 🙏 תודה!`},
 {id:"planEnd",cat:"work",h:"3 ימים לפני סוף התוכנית",a:"הודעה על השלב הבא",rec:0,txt:t=>`היי ${fname(t.name)}, התוכנית הנוכחית נגמרת בעוד כמה ימים. אני מכין לך את השלב הבא. יש משהו שתרצה לשנות?`},
 {id:"meet",cat:"meet",h:"יום לפני פגישה",a:"תזכורת עם השעה",rec:1,txt:(t,x)=>`היי ${fname(t.name)}, מזכיר שמחר יש לנו פגישה ב-${x} 📅`}];
const CAT20={nut:["תזונה","food","#E11D2E"],work:["אימונים","dumb","#F4EDEE"],pay:["תשלומים","card","#B45309"],meet:["פגישות","cal","#2563EB"]};
const AU20=()=>{const a=S.settings.auto20||(S.settings.auto20={rules:{},done:{}});a.rules=a.rules||{};a.done=a.done||{};return a};
const on20=id=>!!AU20().rules[id]?.on;
function aud20(r){const x=AU20().rules[r.id]?.aud||{m:"all"};return t=>x.m==="all"||(x.m==="goal"&&(t.goal||trData(t)?.plan?.goal||"")===x.g)||(x.m==="sel"&&(x.e||[]).includes(t.email))}
function lastMeal20(d){const ds=(d?.meals||[]).filter(m=>(m.log||[]).some(l=>(l.items||[]).length)).map(m=>m.id).sort();return ds[ds.length-1]||null}
function drafts20(){const out=[],today=dayISO(),dn=AU20().done,now=new Date();
 AR20.filter(r=>on20(r.id)).forEach(r=>{const inA=aud20(r);trainees.filter(t=>t.traineeUid&&inA(t)).forEach(t=>{const d=trData(t);let hit=null;
  if(r.id==="nut2"){const lm=lastMeal20(d);if(d?.menu&&(!lm||daysBetween(lm,today)>=2))hit=lm||"none"}
  if(r.id==="idle5"){const w=d?.workouts?.[0];if(d?.plan&&(!w||daysBetween(dayISO(new Date(w.date)),today)>=5))hit=w?.date||"none"}
  if(r.id==="pr"){const p=prs18(d?.workouts||[],new Date(Date.now()-2*864e5));if(p.length){const x=p[p.length-1];hit=x.date+"|"+x.n;r._x=x.n}}
  if(r.id==="payDue"){const s=payState(t);if(s?.cls==="mid"&&s.days===1)hit=t.payment.paidUntil}
  if(r.id==="payLate"){const s=payState(t);if(s?.cls==="bad"&&s.days>=3)hit=t.payment.paidUntil}
  if(r.id==="planEnd"){const v=d?.plan?.validUntil;if(v){const l=daysBetween(today,v);if(l>=0&&l<=3)hit=v}}
  if(r.id==="meet"){const tm=new Date(now);tm.setDate(tm.getDate()+1);const m=M19().find(x=>x.email===t.email&&dI19(x.start)===dI19(tm));if(m){hit=m.id;r._x=tStr19(m.start)}}
  if(hit===null)return;const key=`${r.id}|${t.email}|${hit}`;if(dn[key])return;out.push({key,r,t,txt:r.txt(t,r._x)})})});return out}
let au20Open=null;
V.auto=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const D=drafts20(),A0=AU20(),audTxt=r=>{const x=A0.rules[r.id]?.aud||{m:"all"};return x.m==="all"?"כל המתאמנים":x.m==="goal"?`מטרה: ${({loss:"ירידה במשקל",tone:"חיטוב",mass:"מסה",fit:"כושר"})[x.g]||x.g}`:`${(x.e||[]).length} מתאמנים`};
 const tg=(on,id)=>`<button class="tg20${on?" on":""}" role="switch" aria-checked="${on}" data-act="au20Tog" data-arg="${id}" aria-label="הפעלה"><i></i></button>`;
 const cats=Object.entries(CAT20).map(([k,[n,ico,c]])=>{const L=AR20.filter(r=>r.cat===k);return`<div class="card c4-p a20-c"><div class="row" style="gap:10px"><span class="w18-i" style="color:${c};background:${c}14">${ic(ico)}</span><h3 style="flex:1">${n}</h3><span class="chip15">${L.filter(r=>on20(r.id)).length}/${L.length} פעילים</span></div>${L.map(r=>`<div class="a20-r"><div style="flex:1;min-width:0"><b>${r.h}</b><small>← ${r.a}</small></div><button class="pill20" data-act="au20Aud" data-arg="${r.id}">${audTxt(r)}</button>${tg(on20(r.id),r.id)}</div>`).join("")}</div>`}).join("");
 const recs=AR20.filter(r=>r.rec&&!on20(r.id));
 const recBox=recs.length?`<div class="card c4-p a20-rec"><div class="row"><span style="color:var(--red)">${ic("star")}</span><h3 style="flex:1;margin-inline-start:6px">מומלץ להפעיל</h3></div>${recs.map(r=>`<div class="a20-ri"><b>${r.h}</b><small>${r.a} · החוק יכין טיוטה, ואתה רק לוחץ שליחה</small><button class="btn2" data-act="au20Tog" data-arg="${r.id}">הפעלה</button></div>`).join("")}</div>`:"";
 const dr=D.length?`<div class="card c4-p a20-d"><div class="row"><h3 style="flex:1">מוכנות לשליחה</h3><span class="badge r">${D.length}</span></div>${D.map(x=>`<div class="a20-dr">${crmav(x.t)}<div style="flex:1;min-width:0"><b>${esc(x.t.name)} <span class="m40" style="font-weight:600">· ${x.r.h}</span></b><p>${esc(x.txt)}</p></div><div class="a20-db"><button class="btn" data-act="au20Send" data-arg="${esc(x.key)}">שליחה</button><button class="mini" data-act="au20Skip" data-arg="${esc(x.key)}">דילוג</button></div></div>`).join("")}</div>`:`<div class="card c4-p"><p class="s13 m40">אין כרגע טיוטות. כשחוק פעיל יתאים למתאמן, ההודעה תחכה לך כאן.</p></div>`;
 return`${isDesk()?"":back("me")}`+c4head("אוטומציות",`${AR20.filter(r=>on20(r.id)).length} חוקים פעילים`)+`<div class="mt16">${dr}</div><div class="a20-g mt12"><div class="a20-cats">${cats}</div>${recBox}</div><p class="note mt12">החוקים נבדקים בכל פעם שאתה פותח את האפליקציה. שום הודעה לא נשלחת בלי לחיצה שלך.</p>`};
function au20Modal(){const r=AR20.find(x=>x.id===modal.id),x=AU20().rules[r.id]?.aud||{m:"all"},m=modal.m||x.m,sel=new Set(modal.e||x.e||[]);
 return`<h3>למי · ${r.h}</h3><div class="seg18 mt12">${[["all","כל המתאמנים"],["goal","לפי מטרה"],["sel","מתאמנים נבחרים"]].map(([k,l])=>`<button class="${m===k?"on":""}" data-act="au20M" data-arg="${k}">${l}</button>`).join("")}</div>
 ${m==="goal"?`<div class="chips mt12">${[["loss","ירידה במשקל"],["tone","חיטוב"],["mass","מסה"],["fit","כושר"]].map(([k,l])=>`<button class="chip sm${(modal.g||x.g||"loss")===k?" on":""}" data-act="au20G" data-arg="${k}">${l}</button>`).join("")}</div>`:""}
 ${m==="sel"?`<div class="a20-pick mt12">${trainees.map(t=>`<label class="c4-tg2"><input type="checkbox" data-au20e="${esc(t.email)}"${sel.has(t.email)?" checked":""}><span>${esc(t.name)}</span></label>`).join("")}</div>`:""}
 <button class="btn mt16" data-act="au20AudSave">שמירה</button><button class="ghost" data-act="close">ביטול</button>`}
const _rm20=renderModal;renderModal=function(){if(modal?.t==="au20")return void(mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true">${au20Modal()}</div></div>`);if(modal?.t==="ck20")return void(mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="צ׳ק־אין שבועי">${ck20Html()}</div></div>`);if(modal?.t==="pal20")return pal20Render();return _rm20()};
const selE20=()=>[...document.querySelectorAll("[data-au20e]")].filter(i=>i.checked).map(i=>i.dataset.au20e);
Object.assign(A,{
 au20Tog(id){const r=AU20().rules;r[id]={...(r[id]||{}),on:!r[id]?.on};store.meta();render();toast(r[id].on?"החוק הופעל":"החוק כובה")},
 au20Aud(id){modal={t:"au20",id};renderModal()},
 au20M(m){if(modal.m==="sel"||(!modal.m&&(AU20().rules[modal.id]?.aud?.m==="sel")))modal.e=selE20();modal.m=m;renderModal()},
 au20G(g){modal.g=g;renderModal()},
 au20AudSave(){const r=AU20().rules,x=r[modal.id]?.aud||{m:"all"},m=modal.m||x.m;r[modal.id]={...(r[modal.id]||{}),aud:{m,g:modal.g||x.g||"loss",e:m==="sel"?selE20():(x.e||[])}};store.meta();modal=null;renderModal();render();toast("נשמר")},
 au20Send(k){const x=drafts20().find(d=>d.key===k);if(!x)return;AU20().done[k]=dayISO();store.meta();chatPrefill18(x.t.email,x.txt)},
 au20Skip(k){AU20().done[k]=dayISO();const dn=AU20().done,cut=dayISO(new Date(Date.now()-45*864e5));Object.keys(dn).forEach(q=>{if(dn[q]<cut)delete dn[q]});store.meta();render()}});
WIDE.push("auto");
/* ================= v20b: weekly check-in — the trainee answers on Fri/Sat, the coach sees it on the trainee page ================= */
const CK20=[["mood","איך הרגשת השבוע?",[[1,"לא משהו"],[2,""],[3,"בסדר"],[4,""],[5,"מעולה"]]],["sleep","כמה שעות ישנת בממוצע?",[[5,"5"],[6,"6"],[7,"7"],[8,"8+"]]],["hunger","איך היה הרעב?",[["low","נמוך"],["mid","בינוני"],["high","גבוה"]]]];
function ckThisWeek20(){const f=weekStart().getTime();return(S.messages||[]).find(m=>m.kind==="checkin"&&dayKey(m.date)>=f)}
function ck20Html(){const m=modal,st=m.step||0;
 if(st<CK20.length){const[k,q,opts]=CK20[st];return`<p class="s12 m40">צ׳ק־אין שבועי · שאלה ${st+1} מתוך 4</p><span class="bar mt8" style="display:block"><i style="width:${(st+1)*25}%"></i></span><h3 class="ck20-q">${q}</h3><div class="ck20-o">${opts.map(([v,l])=>`<button class="${m.a[k]==v?"on":""}" data-act="ck20A" data-arg="${k}:${v}"><b>${k==="mood"?v:l}</b>${k==="mood"&&l?`<small>${l}</small>`:""}</button>`).join("")}</div><button class="ghost" data-act="close">אחר כך</button>`}
 return`<p class="s12 m40">צ׳ק־אין שבועי · שאלה 4 מתוך 4</p><span class="bar mt8" style="display:block"><i style="width:100%"></i></span><h3 class="ck20-q">משהו שכדאי ש${esc(fname(coachName())||"המאמן")} ידע?</h3><textarea id="ck20t" class="field" rows="3" placeholder="לא חובה">${esc(m.a.note||"")}</textarea><button class="btn mt12" data-act="ck20Save">שליחה ל${esc(fname(coachName())||"מאמן")}</button><button class="ghost" data-act="close">אחר כך</button>`}
Object.assign(A,{
 ck20Open(){modal={t:"ck20",step:0,a:{}};renderModal()},
 ck20A(v){const[k,x]=v.split(":");modal.a[k]=isNaN(+x)?x:+x;modal.step++;renderModal()},
 ck20Save(){const a=modal.a;a.note=(document.getElementById("ck20t")?.value||"").trim();const hu={low:"נמוך",mid:"בינוני",high:"גבוה"}[a.hunger]||"—";
  const rec={id:uid(),date:new Date().toISOString(),kind:"checkin",ck:a,text:`צ׳ק־אין שבועי · הרגשה ${a.mood||"—"}/5 · שינה ${a.sleep||"—"} שעות · רעב ${hu}${a.note?" · ״"+a.note+"״":""}`};
  S.messages=S.messages||[];S.messages.unshift(rec);store.put("messages",rec);modal=null;renderModal();render();toast("תודה! הצ׳ק־אין נשלח")}});
const _vh20=V.home;V.home=function(){const h=_vh20(),d=new Date().getDay();if(role==="coach"||noPlan()||![5,6].includes(d)||ckThisWeek20())return h;
 const card=`<button class="card ck20-c" data-act="ck20Open"><span class="ck20-i">${ic("msg")}</span><span style="flex:1;text-align:start"><b>צ׳ק־אין שבועי · 2 דקות</b><small>4 שאלות קצרות ל${esc(fname(coachName())||"מאמן")}</small></span><span class="m40">${ic("left")}</span></button>`;
 let i=h.indexOf('<!--cards24-->');if(i<0)i=h.indexOf('<div class="h17-wk">');return i<0?h:h.slice(0,i)+card+h.slice(i)};
/* coach: check-in + photos on the trainee overview */
let ph20=null;
const _tOv20=tOv;tOv=function(t){let h=_tOv20(t);const ms=(tv.data.messages||[]).filter(m=>m.kind==="checkin").sort((a,b)=>a.date<b.date?1:-1);
 if(ms[0]){const c=ms[0].ck||{},hu={low:"נמוך",mid:"בינוני",high:"גבוה"}[c.hunger]||"—";const item=`<div class="w18"><span class="w18-i" style="color:#7C3AED;background:#7C3AED14">${ic("msg")}</span><div><b>צ׳ק־אין שבועי · ${ago(ms[0].date)}</b><small>הרגשה ${c.mood||"—"}/5 · שינה ${c.sleep||"—"} · רעב ${hu}${c.note?` · ״${esc(c.note)}״`:""}</small></div><button class="mini" data-act="ttab" data-arg="chat">תשובה</button></div>`;
  h=h.replace(/(<h3>על מה לשים לב<\/h3>)(<p class="s13 m40">הכל במסלול[^<]*<\/p>)?/,`$1${item}`)}
 const ps=(tv.data.photos||[]).filter(p=>p.src).sort((a,b)=>a.date<b.date?-1:1);
 if(ps.length){if(!ph20||ph20.em!==t.email)ph20={em:t.email,a:ps[0].id,b:ps[ps.length-1].id};const A1=ps.find(p=>p.id===ph20.a)||ps[0],B1=ps.find(p=>p.id===ph20.b)||ps[ps.length-1];
  const ws=tv.data.weights||[],kgAt=d=>{const w=ws.slice().sort((a,b)=>a.date<b.date?-1:1).filter(x=>x.date<=d).pop();return w?w.kg:null};
  const fig=(p,k)=>`<figure class="ph20-f"><img alt="תמונה מ-${hebDate(p.date)}" src="${esc(p.src)}" loading="lazy"><figcaption><b>${hebDate(p.date)}</b>${kgAt(p.date)!=null?`<span>${kgAt(p.date)} ק״ג</span>`:""}</figcaption></figure>`;
  const card=`<div class="card c4-p ph20"><div class="row"><h3 style="flex:1">תמונות התקדמות</h3><span class="s12 m40">${ps.length} תמונות</span></div><div class="ph20-g">${fig(A1)}${fig(B1)}</div><p class="s12 m40 mt8">בחירת תאריכים להשוואה:</p><div class="ph20-th">${ps.map(p=>`<button class="${p.id===ph20.a||p.id===ph20.b?"on":""}" data-act="ph20" data-arg="${esc(p.id)}" aria-label="${hebDate(p.date)}"><img alt="" src="${esc(p.src)}" loading="lazy"></button>`).join("")}</div></div>`;
  h=h.replace('<div class="c4-ovg mt12"><div class="stack">','<div class="c4-ovg mt12"><div class="stack">'+card)}
 return h};
A.ph20=function(id){if(!ph20)return;if(id===ph20.a||id===ph20.b)return;const ps=(tv.data.photos||[]).slice().sort((a,b)=>a.date<b.date?-1:1),ia=ps.findIndex(p=>p.id===ph20.a),ib=ps.findIndex(p=>p.id===ph20.b),ii=ps.findIndex(p=>p.id===id);
 if(Math.abs(ii-ia)<Math.abs(ii-ib))ph20.a=id;else ph20.b=id;if(ps.findIndex(p=>p.id===ph20.a)>ps.findIndex(p=>p.id===ph20.b))[ph20.a,ph20.b]=[ph20.b,ph20.a];render()};
/* ================= v20c: quick search (Ctrl+K) for the coach ================= */
let pal20={q:"",i:0};
function pal20Items(){const q=pal20.q.trim(),tr=trainees.filter(t=>!q||(t.name||"").includes(q)).slice(0,q?8:4).map(t=>({ic:"user",h:t.name,s:"פתיחת הכרטיס",go:()=>go("tr:"+t.email)}));
 const acts=[["plus","מתאמן חדש",()=>go("newtr")],["cal","פגישה חדשה",()=>{go("calendar");setTimeout(()=>A.cal19New(),60)}],["send","שליחה לכולם",()=>{go("messages");setTimeout(()=>A.bcOpen(),60)}],["card","תשלומים",()=>go("payments")],["zap","אוטומציות",()=>go("auto")],["trophy","ניצחונות",()=>go("wins")]].filter(a=>!q||a[1].includes(q)).map(([i,h,f])=>({ic:i,h,s:"פעולה",go:f}));
 if(q)tr.forEach(t=>{const em=trainees.find(x=>x.name===t.h)?.email;if(em)acts.push({ic:"msg",h:`הודעה ל${t.h}`,s:"צ׳אט",go:()=>go("chat:"+em)})});
 return[...tr,...acts]}
function pal20Render(){const L=pal20Items();pal20.i=Math.min(pal20.i,Math.max(0,L.length-1));
 mroot.innerHTML=`<div class="pal20-bg" data-act="close"></div><div class="pal20" role="dialog" aria-modal="true" aria-label="חיפוש מהיר"><div class="pal20-in">${ic("search")}<input id="pal20q" value="${esc(pal20.q)}" placeholder="חיפוש מתאמן או פעולה…" aria-label="חיפוש" autocomplete="off"><button type="button" data-act="close" aria-label="סגירת החיפוש"><kbd>Esc</kbd></button></div><div class="pal20-l" role="listbox">${L.map((x,i)=>`<button role="option" aria-selected="${i===pal20.i}" class="${i===pal20.i?"on":""}" data-act="pal20Go" data-arg="${i}">${ic(x.ic)}<b>${esc(x.h)}</b><small>${x.s}</small></button>`).join("")||`<p class="s13 m40" style="padding:14px 18px">לא נמצא</p>`}</div></div>`;
 const inp=document.getElementById("pal20q");inp.focus();
 inp.closest(".pal20").onkeydown=e=>{
  const close=e.currentTarget.querySelector('[data-act="close"]');
  if(e.key==="Tab"){e.preventDefault();(e.target===inp?close:inp).focus()}
  if(e.key==="Escape"&&e.target===close){modal=null;renderModal();document.querySelector(".pal20-b")?.focus()}
 };inp.setSelectionRange(inp.value.length,inp.value.length);
 inp.oninput=()=>{pal20.q=inp.value;pal20.i=0;pal20Render()};
 inp.onkeydown=e=>{if(e.isComposing)return;const n=pal20Items().length;if(e.key==="ArrowDown"){e.preventDefault();pal20.i=(pal20.i+1)%Math.max(1,n);pal20Render()}else if(e.key==="ArrowUp"){e.preventDefault();pal20.i=(pal20.i-1+n)%Math.max(1,n);pal20Render()}else if(e.key==="Enter"){e.preventDefault();if(n)A.pal20Go(pal20.i)}else if(e.key==="Escape"){e.preventDefault();modal=null;renderModal();document.querySelector(".pal20-b")?.focus()}}}
A.pal20Open=()=>{if(role!=="coach")return;pal20={q:"",i:0};modal={t:"pal20"};renderModal()};
A.pal20Go=i=>{const x=pal20Items()[+i];modal=null;renderModal();if(x)x.go()};
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&(e.key==="k"||e.key==="K"||e.key==="ל")&&role==="coach"&&!D83?.live){e.preventDefault();modal?.t==="pal20"?(modal=null,renderModal()):A.pal20Open()}});
const _nav20=nav;nav=function(){let h=_nav20();if(role==="coach"&&isDesk()){h=h.replace(/(<div class="dk-brand"><i><\/i>ProTrack<\/div>)/,`$1<button class="pal20-b" data-act="pal20Open" aria-label="חיפוש מהיר">${ic("search")}<span>חיפוש</span><kbd>Ctrl K</kbd></button>`);
 h=h.replace(/(<button class="[^"]*" data-act="go" data-arg="messages"[^]*?<\/button>)/,`$1<button class="${view==="auto"?"on":""}" data-act="go" data-arg="auto"${view==="auto"?' aria-current="page"':""}>${ic("zap")}<span>אוטומציות</span></button>`)}return h};
const _me20=V.me;V.me=function(){const h=_me20();if(role!=="coach"||isDesk())return h;return h.replace('<div class="c19-ml">',`<div class="c19-ml"><button class="card c19-mlb" data-act="go" data-arg="auto">${ic("zap")}<b>אוטומציות</b><span class="m40">${ic("left")}</span></button>`)};
/* ================= v21: round-3 fixes ================= */
/* 1. no more flashing: a sheet / search that redraws while open does not replay its opening animation */
let lastT21=null;const _rm21=renderModal;renderModal=function(){const t=modal?.t||null,same=!!t&&t===lastT21;mroot.classList.toggle("still21",same);const r=_rm21.apply(this,arguments);
 const s=mroot.querySelector(".sheet");if(s){s.classList.remove("op11","nm11");s.classList.add(same?"nm11":"op11")}lastT21=t;return r};
/* search: typing updates only the list, the window stays put */
pal20Render=function(){const L=pal20Items();pal20.i=Math.min(pal20.i,Math.max(0,L.length-1));
 const list=L.map((x,i)=>`<button id="pal-opt-${i}" role="option" tabindex="-1" aria-selected="${i===pal20.i}" class="${i===pal20.i?"on":""}" data-act="pal20Go" data-arg="${i}">${ic(x.ic)}<b>${esc(x.h)}</b><small>${x.s}</small></button>`).join("")||`<p class="s13 m40" style="padding:14px 18px">לא נמצא</p>`;
 const ex=mroot.querySelector(".pal20-l"),q=document.getElementById("pal20q");
 if(ex&&q){
  ex.innerHTML=list;
  if(L.length)q.setAttribute("aria-activedescendant","pal-opt-"+pal20.i);
  else q.removeAttribute("aria-activedescendant");
  ex.querySelector(".on")?.scrollIntoView({block:"nearest"});
  return
 }
 mroot.innerHTML=`<div class="pal20-bg" data-act="close"></div><div class="pal20" role="dialog" aria-modal="true" aria-label="חיפוש מהיר"><div class="pal20-in">${ic("search")}<input id="pal20q" role="combobox" aria-expanded="true" aria-controls="pal-results" ${L.length?'aria-activedescendant="pal-opt-'+pal20.i+'"':""} value="${esc(pal20.q)}" placeholder="חיפוש מתאמן או פעולה…" aria-label="חיפוש" autocomplete="off"><button type="button" data-act="close" aria-label="סגירת החיפוש"><kbd>Esc</kbd></button></div><div class="pal20-l" id="pal-results" role="listbox">${list}</div></div>`;
 const inp=document.getElementById("pal20q");inp.focus();
 inp.closest(".pal20").onkeydown=e=>{
  const close=e.currentTarget.querySelector('[data-act="close"]');
  if(e.key==="Tab"){e.preventDefault();(e.target===inp?close:inp).focus()}
  if(e.key==="Escape"&&e.target===close){modal=null;renderModal();document.querySelector(".pal20-b")?.focus()}
 };
 inp.oninput=()=>{pal20.q=inp.value;pal20.i=0;pal20Render()};
 inp.onkeydown=e=>{if(e.isComposing)return;const n=pal20Items().length;if(e.key==="ArrowDown"){e.preventDefault();pal20.i=(pal20.i+1)%Math.max(1,n);pal20Render()}else if(e.key==="ArrowUp"){e.preventDefault();pal20.i=(pal20.i-1+n)%Math.max(1,n);pal20Render()}else if(e.key==="Enter"){e.preventDefault();if(n)A.pal20Go(pal20.i)}else if(e.key==="Escape"){e.preventDefault();modal=null;renderModal();document.querySelector(".pal20-b")?.focus()}}};
/* new meeting: chips update in place, no redraw */
A.cal19Set=function(v){sync19();const[k,x]=v.split(":");modal[k]=k==="dur"?+x:x;document.querySelectorAll(`[data-act="cal19Set"][data-arg^="${k}:"]`).forEach(b=>b.classList.toggle("on",b.dataset.arg===v))};
/* 2. gallery filter in the coach chat tab: refresh only the gallery, the chat stays where it is */
A.c6Gf=function(k){chat.gf=k;const card=[...document.querySelectorAll(".c4-p")].find(c=>c.querySelector('[data-act="c6Gf"]'));if(!card){render();return}
 const tmp=document.createElement("div");tmp.innerHTML=galleryHtml();card.replaceWith(tmp.firstElementChild);loadMedia()};
/* 3. win cards in the chat: light, like the rest of the conversation */
/* (CSS only) */
/* 4. new trainee: several goals, commitment in months, no payment method */
const _wz21=wzStep;wzStep=function(i){let h=_wz21(i);const d=wz.d;
 if(i===1){const gs=d.goals||(d.goal?[d.goal]:[]),orig=wch("goal",GOALS,d.goal);h=h.replace(orig,`<div class="chips">${GOALS.map(([k,l])=>`<button class="chip${gs.includes(k)?" on":""}" data-act="wz21Goal" data-arg="${k}" aria-pressed="${gs.includes(k)}">${l}</button>`).join("")}</div><input type="hidden" id="wz_goal" value="${esc(gs[0]||"")}"><p class="s12 m40 mt4">אפשר לבחור כמה. הראשונה שבחרת קובעת את החישוב.</p>`)}
 if(i===3){h=h.replace(/<div class="c4-f"><span>אמצעי<\/span>[^]*?<input type="hidden" id="wz_method" value="[^"]*"><\/div>/,"");
  const cm=d.cmN||"",opts=[["","בלי התחייבות"],["4","4 חודשים"],["6","6 חודשים"],["8","8 חודשים"],["x","אחר"]],cur=["","4","6","8"].includes(cm)?cm:"x";
  h=h.replace(/<label class="c4-f"><span>התחייבות<\/span><input id="wz_commit"[^>]*><\/label>/,`<div class="c4-f"><span>התחייבות</span><div class="chips">${opts.map(([k,l])=>`<button class="chip sm${cur===k&&(k!=="x"||cm)?" on":""}" data-act="wz21Cm" data-arg="${k}">${l}</button>`).join("")}</div>${cur==="x"&&cm!==""?`<label class="z21-n"><input id="wz21cm" class="field sm" inputmode="numeric" value="${esc(cm==="x"?"":cm)}" placeholder="מספר"><span>חודשים</span></label>`:""}<input type="hidden" id="wz_commit" value="${esc(d.commit||"")}"></div>`)}
 return h};
Object.assign(A,{
 wz21Goal(k){wzSync();const d=wz.d,gs=(d.goals||(d.goal?[d.goal]:[])).slice(),i=gs.indexOf(k);i<0?gs.push(k):gs.splice(i,1);d.goals=gs;d.goal=gs[0]||"";render()},
 wz21Cm(k){wzSync();const d=wz.d;d.cmN=k;d.commit=k&&k!=="x"?`${k} חודשים`:"";render();if(k==="x")setTimeout(()=>document.getElementById("wz21cm")?.focus(),50)}});
IN.wz21cm=null;document.addEventListener("input",e=>{if(e.target.id==="wz21cm"&&wz){const n=parseInt(e.target.value)||"";wz.d.cmN=n?String(n):"x";wz.d.commit=n?`${n} חודשים`:"";const h=document.getElementById("wz_commit");if(h)h.value=wz.d.commit}});
const _wzSum21=wzSummary;wzSummary=function(i){const s=_wzSum21(i),d=wz.d;if(i===1&&(d.goals||[]).length>1){const nm=d.goals.map(k=>(GOALS.find(g=>g[0]===k)||[])[1]).filter(Boolean).join(" + ");return s.replace((GOALS.find(g=>g[0]===d.goal)||[])[1]||"@@",nm)}return s};
/* 5. messages: list + chat side by side, like WhatsApp Web (desktop) */
let msg21=null;
const _vm21=V.messages;V.messages=function(){if(!isDesk())return _vm21();if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const L=convos();if(!msg21||!L.some(r=>r.t.email===msg21))msg21=L[0]?.t.email||null;arg=msg21;const u=unreadTotal();
 const rows=L.map(r=>convoRow(r).replace(`data-act="go" data-arg="chat:${esc(r.t.email)}"`,`data-act="msg21" data-arg="${esc(r.t.email)}" aria-pressed="${r.t.email===msg21}"`).replace('class="c7-row',`class="c7-row${r.t.email===msg21?" sel21":""}`)).join("");
 const t=trainees.find(x=>x.email===msg21);if(t)chatStart(t);
 return c4head("הודעות",u?`${u} הודעות שלא נקראו`:"הכל נקרא",`<button class="btn c8-bc" data-act="bcOpen">${ic("send")} שליחה לכולם</button>`)+`<div class="m21 mt16"><div class="card m21-l">${rows||`<p class="s13 m40 p16">עוד אין מתאמנים מחוברים.</p>`}</div><div class="card m21-c c6-card">${t?chatBox({search:false}):`<p class="s13 m40 p16">בחר שיחה</p>`}</div></div>`};
A.msg21=function(em){if(msg21===em)return;msg21=em;chat.painted=false;render()};
/* 6. spring at the edges of every scrolling panel too (chat, sheets, lists), so everything moves the same way */
(function(){if(!matchMedia("(pointer:coarse)").matches)return;const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches,MAX=14;
 let el=null,y0=0,x=0,raf=0;const set=n=>{x=n;if(el)el.style.transform=Math.abs(n)<.05?"":`translate3d(0,${n.toFixed(2)}px,0)`};
 const scroller=n=>{while(n&&n!==document.body){if(n===app)return null;const s=getComputedStyle(n);if(/(auto|scroll)/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+2)return n;n=n.parentElement}return null};
 const rub=d=>Math.sign(d)*MAX*(1-1/(Math.abs(d)/110+1));
 function back(){cancelAnimationFrame(raf);let v=0,last=performance.now();const t0=el;const st=t=>{const dt=Math.min(.032,(t-last)/1000);last=t;v+=(-170*x-19*v)*dt;set(x+v*dt);if(Math.abs(x)<.05&&Math.abs(v)<.5){set(0);if(t0)t0.style.transform="";return}raf=requestAnimationFrame(st)};raf=requestAnimationFrame(st)}
 addEventListener("touchstart",e=>{if(RM())return;const s=scroller(e.target);if(!s){el=null;return}cancelAnimationFrame(raf);el=s;y0=e.touches[0].clientY},{passive:true});
 addEventListener("touchmove",e=>{if(!el)return;const d=e.touches[0].clientY-y0,top=el.scrollTop<=0,bot=el.scrollTop>=el.scrollHeight-el.clientHeight-1;
  if((d>0&&top)||(d<0&&bot))set(rub(d));else if(x)set(0)},{passive:true});
 addEventListener("touchend",()=>{if(el&&x)back()},{passive:true});})();
/* 7. progress photos: before / after on the trainee's progress page + a monthly reminder on Today */
let pp21=null;
const _vp21=V.progress;V.progress=function(){const h=_vp21(),ps=(S.photos||[]).slice().sort((a,b)=>a.date<b.date?-1:1),addB=`<label class="pp21-add">+ הוספת תמונה<input type="file" accept="image/*" id="photoIn" hidden></label>`;
 if(ps.length<2){const h0=h.replace(/<label[^>]*>\+ הוסף תמונה<input type="file" accept="image\/\*" id="photoIn" hidden><\/label>/,"");return h0+`<div class="card p16 mt16 pp21"><div class="row"><h3 style="flex:1">לפני ואחרי</h3>${addB}</div><div class="pp21-e">${ps[0]?`<img alt="" src="${esc(ps[0].src)}">`:`<span>${ic("img")}</span>`}<div><b>${ps.length?"עוד תמונה אחת ויש השוואה":"תמונה ראשונה"}</b><small>${ps.length?"צלמו שוב בעוד חודש, באותה תאורה ובאותה עמידה.":"מצלמים פעם בחודש, ורואים את השינוי שהמשקל לא מראה."} התמונות נשמרות רק לך ול${esc(fname(coachName())||"מאמן")}.</small></div></div></div>`}
 if(!pp21||!ps.some(p=>p.id===pp21.a)||!ps.some(p=>p.id===pp21.b))pp21={a:ps[0].id,b:ps[ps.length-1].id};const A1=ps.find(p=>p.id===pp21.a),B1=ps.find(p=>p.id===pp21.b);
 const kg=d=>{const w=S.weights.slice().sort((a,b)=>a.date<b.date?-1:1).filter(x=>x.date<=d).pop();return w?w.kg:null},dk=kg(B1.date)!=null&&kg(A1.date)!=null?Math.round((kg(B1.date)-kg(A1.date))*10)/10:null;
 const card=`<div class="card p16 mt16 pp21"><div class="row" style="gap:8px"><h3 style="flex:1">לפני ואחרי</h3>${addB}${dk!=null?`<span class="badge ${dk<=0?"":"r"}"><bdi>${dk>0?"+":""}${dk}</bdi> ק״ג</span>`:""}</div>
 <div class="pp21-c" id="pp21c" style="--p:50%"><img alt="לפני · ${hebDate(A1.date)}" src="${esc(A1.src)}"><img class="pp21-b" alt="אחרי · ${hebDate(B1.date)}" src="${esc(B1.src)}"><span class="pp21-l pp21-l1">לפני</span><span class="pp21-l pp21-l2">אחרי</span><i class="pp21-h"><span class="pp21-k" role="slider" tabindex="0" data-pp63 aria-label="גרירה להשוואה" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">${ic("chv63")}</span></i></div>
 <div class="row s12 m40 mt8"><span>אחרי · ${hebDate(B1.date)}</span><span>לפני · ${hebDate(A1.date)}</span></div>
 <div class="ph20-th mt8">${ps.map(p=>`<button class="${p.id===pp21.a||p.id===pp21.b?"on":""}" data-act="pp21" data-arg="${esc(p.id)}" aria-label="${hebDate(p.date)}"><img alt="" src="${esc(p.src)}"></button>`).join("")}</div></div>`;
 const k=h.indexOf('<div class="photos">');const s=k<0?-1:h.lastIndexOf('<div class="card',k);return s<0?h+card:h.slice(0,s)+card+h.slice(s)};
document.addEventListener("input",e=>{if(e.target.dataset?.pp21!==undefined){const c=document.getElementById("pp21c");if(c)c.style.setProperty("--p",e.target.value+"%")}});
A.pp21=function(id){const ps=(S.photos||[]).slice().sort((a,b)=>a.date<b.date?-1:1);if(id===pp21.a||id===pp21.b)return;const ii=ps.findIndex(p=>p.id===id),ia=ps.findIndex(p=>p.id===pp21.a),ib=ps.findIndex(p=>p.id===pp21.b);
 if(Math.abs(ii-ia)<Math.abs(ii-ib))pp21.a=id;else pp21.b=id;if(ps.findIndex(p=>p.id===pp21.a)>ps.findIndex(p=>p.id===pp21.b))[pp21.a,pp21.b]=[pp21.b,pp21.a];render()};
const _vh21=V.home;V.home=function(){const h=_vh21();if(role==="coach"||noPlan())return h;const last=(S.photos||[]).map(p=>p.date).sort().pop();
 if(last&&daysBetween(dayISO(new Date(last)),dayISO())<28)return h;
 const card=`<button class="card pp21-r" data-act="photo27"><span class="ck20-i" style="background:#2563EB14;color:#2563EB">${ic("img")}</span><span style="flex:1;text-align:start"><b>הגיע הזמן לתמונת התקדמות</b><small>${last?"עבר חודש מהתמונה הקודמת":"תמונה ראשונה, להשוואה בעוד חודש"} · נשמר רק לך ול${esc(fname(coachName())||"מאמן")}</small></span><span class="m40">${ic("left")}</span></button>`;
 let i=h.indexOf('<!--cards24-->');if(i<0)i=h.indexOf('<div class="h17-wk">');return i<0?h:h.slice(0,i)+card+h.slice(i)};
/* 8. weekly check-in: the coach chooses the questions; trainees get them */
const CKQ21=[["mood","איך הרגשת השבוע?","scale",1],["sleep","כמה שעות ישנת בממוצע?","sleep",1],["hunger","איך היה הרעב?","hunger",1],["kg","משקל בוקר","kg",0],["energy","רמת אנרגיה באימונים","scale",0],["note","משהו שכדאי שאדע?","text",1]];
const ckCfg21=()=>S.settings.ck21||{q:CKQ21.filter(x=>x[3]).map(x=>x[0]),day:5};
function ckCard21(){const c=ckCfg21();return`<div class="card c4-p ck21"><div class="row"><span class="w18-i" style="color:#7C3AED;background:#7C3AED14">${ic("msg")}</span><h3 style="flex:1;margin-inline-start:8px">צ׳ק־אין שבועי</h3><span class="s12 m40">נשלח כל ${["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"][c.day]}</span></div>
 ${CKQ21.map(([k,l,tp])=>`<div class="a20-r"><div style="flex:1"><b>${l}</b><small>${{scale:"סולם 1–5",sleep:"שעות",hunger:"נמוך / בינוני / גבוה",kg:"מספר",text:"טקסט חופשי"}[tp]}</small></div><button class="tg20${c.q.includes(k)?" on":""}" role="switch" aria-checked="${c.q.includes(k)}" data-act="ck21T" data-arg="${k}" aria-label="${l}"><i></i></button></div>`).join("")}
 <div class="row mt12" style="gap:8px;flex-wrap:wrap"><span class="s12 m40">יום שליחה:</span>${[0,4,5,6].map(d=>`<button class="chip sm${c.day===d?" on":""}" data-act="ck21D" data-arg="${d}">${WD7[d]}</button>`).join("")}<span style="flex:1"></span><button class="btn2 ck21-s" data-act="ck21Send">שמירה ושליחה למתאמנים</button></div></div>`}
Object.assign(A,{
 ck21T(k){const c={...ckCfg21()};c.q=c.q.includes(k)?c.q.filter(x=>x!==k):[...c.q,k];S.settings.ck21=c;store.meta();render()},
 ck21D(d){S.settings.ck21={...ckCfg21(),day:+d};store.meta();render()},
 async ck21Send(){const c=ckCfg21(),list=trainees.filter(t=>t.traineeUid);let n=0;for(const t of list){try{await store.sendToTrainee(t.traineeUid,"checkin",c);n++}catch(e){}}toast(`הצ׳ק־אין עודכן ל-${n} מתאמנים`)}});
const _va21=V.auto;V.auto=function(){const h=_va21();return h.replace('<p class="note mt12">',ckCard21()+'<p class="note mt12">')};
/* trainee side: the check-in follows the coach's questions and day */
CK20.length=0;
function ckQs21(){const c=S.coachCheckin||{q:["mood","sleep","hunger","note"]};return CKQ21.filter(x=>c.q.includes(x[0]))}
ck20Html=function(){const m=modal,qs=ckQs21(),st=m.step||0,n=qs.length;if(st>=n)return"";
 const[k,q,tp]=qs[st],head=`<p class="s12 m40">צ׳ק־אין שבועי · שאלה ${st+1} מתוך ${n}</p><span class="bar mt8" style="display:block"><i style="width:${(st+1)/n*100}%"></i></span><h3 class="ck20-q">${tp==="text"?`משהו שכדאי ש${esc(fname(coachName())||"המאמן")} ידע?`:q}</h3>`,skip=`<button class="ghost" data-act="close">אחר כך</button>`;
 if(tp==="scale")return head+`<div class="ck20-o">${[1,2,3,4,5].map(v=>`<button class="${m.a[k]==v?"on":""}" data-act="ck20A" data-arg="${k}:${v}"><b>${v}</b>${v===1?"<small>לא משהו</small>":v===5?"<small>מעולה</small>":""}</button>`).join("")}</div>`+skip;
 if(tp==="sleep")return head+`<div class="ck20-o">${[5,6,7,8].map(v=>`<button class="${m.a[k]==v?"on":""}" data-act="ck20A" data-arg="${k}:${v}"><b>${v===8?"8+":v}</b></button>`).join("")}</div>`+skip;
 if(tp==="hunger")return head+`<div class="ck20-o">${[["low","נמוך"],["mid","בינוני"],["high","גבוה"]].map(([v,l])=>`<button class="${m.a[k]==v?"on":""}" data-act="ck20A" data-arg="${k}:${v}"><b>${l}</b></button>`).join("")}</div>`+skip;
 if(tp==="kg")return head+`<input id="ck21kg" class="field mt16" type="number" inputmode="decimal" dir="ltr" value="${esc(m.a.kg||S.weights[0]?.kg||"")}" aria-label="משקל"><button class="btn mt12" data-act="ck21Next" data-arg="kg">הבא</button>`+skip;
 return head+`<textarea id="ck20t" class="field mt12" rows="3" placeholder="לא חובה">${esc(m.a.note||"")}</textarea><button class="btn mt12" data-act="ck20Save">שליחה ל${esc(fname(coachName())||"מאמן")}</button>`+skip};
A.ck21Next=function(k){const v=parseFloat(document.getElementById("ck21kg")?.value);if(v)modal.a.kg=v;modal.step++;modal.step>=ckQs21().length?A.ck20Save():renderModal()};
A.ck20A=function(v){const[k,x]=v.split(":");modal.a[k]=isNaN(+x)?x:+x;modal.step++;modal.step>=ckQs21().length?A.ck20Save():renderModal()};
const _ckS21=A.ck20Save;A.ck20Save=function(){const a=modal.a;if(document.getElementById("ck20t"))a.note=(document.getElementById("ck20t").value||"").trim();if(+a.kg){const wr={id:uid(),date:new Date().toISOString(),kg:+a.kg};S.weights.unshift(wr);store.put("weights",wr)}_ckS21()};
const _vh21b=V.home;V.home=function(){let h=_vh21b();if(role==="coach")return h;h=h.replace(/<button class="card ck20-c"[^]*?<\/button>/,"");const day=(S.coachCheckin?.day??5),d=new Date().getDay();
 if(noPlan()||(d!==day&&d!==(day+1)%7)||ckThisWeek20())return h;
 const card=`<button class="card ck20-c" data-act="ck20Open"><span class="ck20-i">${ic("msg")}</span><span style="flex:1;text-align:start"><b>צ׳ק־אין שבועי · 2 דקות</b><small>${ckQs21().length} שאלות קצרות ל${esc(fname(coachName())||"מאמן")}</small></span><span class="m40">${ic("left")}</span></button>`;
 let i=h.indexOf('<!--cards24-->');if(i<0)i=h.indexOf('<div class="h17-wk">');return i<0?h:h.slice(0,i)+card+h.slice(i)};
/* 9. Google Calendar: one button. The app carries one Client ID for everyone (set below once). */
const GCID21="275357962244-tnii7t0s3ltd52p2tqeet0v7obov1njl.apps.googleusercontent.com";
const _vc21=V.calendar;V.calendar=function(){if(GCID21&&S.settings.gcal19?.clientId!==GCID21){S.settings.gcal19={clientId:GCID21}}let h=_vc21();
 if(GCID21)h=h.replace(/<details class="card c19-gb">[^]*?<\/details>/,"");
 if(!gTok19&&S.settings.gcal19?.clientId)h=h.replace('<button class="btn2 c19-g" data-act="cal19Conn">חיבור ל-Google</button>',`<button class="btn2 c19-g g21" data-act="cal19Conn"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>חיבור ליומן Google</button>`);
 return h};
/* 10. automations: your own rules + edit any rule (trigger, number of days, message, who) */
const TRG21={meals:["תזונה","nut","לא תיעד ארוחות","ימים"],idle:["אימונים","work","לא התאמן","ימים"],pr:["אימונים","work","שבר שיא",""],plan:["אימונים","work","לפני סוף התוכנית","ימים"],payBefore:["תשלומים","pay","לפני מועד תשלום","ימים"],late:["תשלומים","pay","תשלום באיחור","ימים"],meet:["פגישות","meet","יום לפני פגישה",""]};
const BI21={nut2:["meals",2],idle5:["idle",5],pr:["pr",0],payDue:["payBefore",1],payLate:["late",3],planEnd:["plan",3],meet:["meet",0]};
function rules21(){const a=AU20(),ed=a.edit||{};const b=AR20.map(r=>{const e=ed[r.id]||{},[tr,n0]=BI21[r.id];return{id:r.id,trig:e.trig||tr,n:e.n??n0,txt:e.txt||null,h:e.h||(ed[r.id]?null:r.h),def:r,custom:false}});
 return[...b,...(a.custom||[]).map(c=>({...c,custom:true}))]}
const tName21=r=>{const[,,l,u]=TRG21[r.trig];return r.h||(u&&r.n?`${l} ${r.n} ${u}`:l)};
const fill21=(tx,t,x)=>tx.replace(/\{שם\}/g,fname(t.name)).replace(/\{פרט\}/g,x||"");
function hit21(r,t,today,now){const d=trData(t),n=+r.n||0;
 if(r.trig==="meals"){const lm=lastMeal20(d);return d?.menu&&(!lm||daysBetween(lm,today)>=Math.max(1,n))?[lm||"none"]:null}
 if(r.trig==="idle"){const w=d?.workouts?.[0];return d?.plan&&(!w||daysBetween(dayISO(new Date(w.date)),today)>=Math.max(1,n))?[w?.date||"none"]:null}
 if(r.trig==="pr"){const p=prs18(d?.workouts||[],new Date(Date.now()-2*864e5));if(!p.length)return null;const x=p[p.length-1];return[x.date+"|"+x.n,x.n]}
 if(r.trig==="payBefore"){const s=payState(t);return s&&s.cls!=="bad"&&s.days===Math.max(0,n)?[t.payment.paidUntil]:null}
 if(r.trig==="late"){const s=payState(t);return s?.cls==="bad"&&s.days>=Math.max(1,n)?[t.payment.paidUntil]:null}
 if(r.trig==="plan"){const v=d?.plan?.validUntil;if(!v)return null;const l=daysBetween(today,v);return l>=0&&l<=Math.max(0,n)?[v]:null}
 if(r.trig==="meet"){const tm=new Date(now);tm.setDate(tm.getDate()+1);const m=M19().find(x=>x.email===t.email&&dI19(x.start)===dI19(tm));return m?[m.id,tStr19(m.start)]:null}return null}
drafts20=function(){const out=[],today=dayISO(),dn=AU20().done,now=new Date();
 rules21().filter(r=>on20(r.id)).forEach(r=>{const inA=aud20(r);trainees.filter(t=>t.traineeUid&&inA(t)).forEach(t=>{const h=hit21(r,t,today,now);if(!h)return;const key=`${r.id}|${t.email}|${h[0]}`;if(dn[key])return;
  const txt=r.txt?fill21(r.txt,t,h[1]):r.def?r.def.txt(t,h[1]):fill21("",t);out.push({key,r:{h:tName21(r)},t,txt})})});return out};
V.auto=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 const D=drafts20(),A0=AU20(),R=rules21(),audTxt=r=>{const x=A0.rules[r.id]?.aud||{m:"all"};return x.m==="all"?"כל המתאמנים":x.m==="goal"?`מטרה: ${({loss:"ירידה במשקל",tone:"חיטוב",mass:"מסה",fit:"כושר"})[x.g]||x.g}`:`${(x.e||[]).length} מתאמנים`};
 const tg=(on,id)=>`<button class="tg20${on?" on":""}" role="switch" aria-checked="${on}" data-act="au20Tog" data-arg="${id}" aria-label="הפעלה"><i></i></button>`;
 const cats=Object.entries(CAT20).map(([k,[n,ico,c]])=>{const L=R.filter(r=>TRG21[r.trig][1]===k);return`<div class="card c4-p a20-c"><div class="row" style="gap:10px"><span class="w18-i" style="color:${c};background:${c}14">${ic(ico)}</span><h3 style="flex:1">${n}</h3><span class="chip15">${L.filter(r=>on20(r.id)).length}/${L.length} פעילים</span></div>${L.map(r=>`<div class="a20-r"><div style="flex:1;min-width:0"><b>${esc(tName21(r))}${r.custom?' <span class="chip15" style="font-size:10.5px">שלי</span>':""}</b><small>← ${esc(r.txt?r.txt.slice(0,44)+(r.txt.length>44?"…":""):r.def.a)}</small></div><button class="pill20" data-act="au20Aud" data-arg="${r.id}">${audTxt(r)}</button><button class="ib sm19" data-act="au21Ed" data-arg="${r.id}" aria-label="עריכת החוק">${ic("pen")}</button>${tg(on20(r.id),r.id)}</div>`).join("")||`<p class="s12 m40 mt8">אין חוקים.</p>`}</div>`}).join("");
 const recs=AR20.filter(r=>r.rec&&!on20(r.id));
 const recBox=recs.length?`<div class="card c4-p a20-rec"><div class="row"><span style="color:var(--red)">${ic("star")}</span><h3 style="flex:1;margin-inline-start:6px">מומלץ להפעיל</h3></div>${recs.map(r=>`<div class="a20-ri"><b>${r.h}</b><small>${r.a} · החוק יכין טיוטה, ואתה רק לוחץ שליחה</small><button class="btn2" data-act="au20Tog" data-arg="${r.id}">הפעלה</button></div>`).join("")}</div>`:"";
 const dr=D.length?`<div class="card c4-p a20-d"><div class="row"><h3 style="flex:1">מוכנות לשליחה</h3><span class="badge r">${D.length}</span></div>${D.map(x=>`<div class="a20-dr">${crmav(x.t)}<div style="flex:1;min-width:0"><b>${esc(x.t.name)} <span class="m40" style="font-weight:600">· ${esc(x.r.h)}</span></b><p>${esc(x.txt)}</p></div><div class="a20-db"><button class="btn" data-act="au20Send" data-arg="${esc(x.key)}">שליחה</button><button class="mini" data-act="au20Skip" data-arg="${esc(x.key)}">דילוג</button></div></div>`).join("")}</div>`:`<div class="card c4-p"><p class="s13 m40">אין כרגע טיוטות. כשחוק פעיל יתאים למתאמן, ההודעה תחכה לך כאן.</p></div>`;
 return`${isDesk()?"":back("me")}`+c4head("אוטומציות",`${R.filter(r=>on20(r.id)).length} חוקים פעילים`,`<button class="btn a21-new" data-act="au21Ed" data-arg="">${ic("plus")} חוק חדש</button>`)+`<div class="mt16">${dr}</div><div class="a20-g mt12"><div class="a20-cats">${cats}</div>${recBox}</div>${ckCard21()}<p class="note mt12">החוקים נבדקים בכל פעם שאתה פותח את האפליקציה. שום הודעה לא נשלחת בלי לחיצה שלך.</p>`};
A.au20Send=function(k){const x=drafts20().find(d=>d.key===k);if(!x)return;AU20().done[k]=dayISO();store.meta();chatPrefill18(x.t.email,x.txt)};
function ed21Html(){const m=modal,u=TRG21[m.trig][3];
 return`<h3>${m.id?"עריכת חוק":"חוק חדש"}</h3><label class="c4-f mt12"><span>שם החוק · לא חובה</span><input id="e21h" class="field sm" value="${esc(m.h||"")}" placeholder="${esc(tName21({trig:m.trig,n:m.n}))}"></label>
 <p class="lb2 mt12">כש…</p><div class="chips">${Object.entries(TRG21).map(([k,[,,l]])=>`<button class="chip sm${m.trig===k?" on":""}" aria-pressed="${m.trig===k}" data-act="e21Trig" data-arg="${k}"${m.builtin&&m.trig!==k?" disabled":""}>${l}</button>`).join("")}</div>
 ${u?`<label class="z21-n mt8"><input id="e21n" class="field sm" inputmode="numeric" value="${esc(m.n)}"><span>${u}</span></label>`:""}
 <p class="lb2 mt12">ההודעה שתוכן</p><textarea id="e21t" class="field" rows="4" placeholder="היי {שם}, …">${esc(m.txt||"")}</textarea><p class="s12 m40 mt4">{שם} מתחלף בשם המתאמן. {פרט} מתחלף בפרט כמו שם התרגיל או שעת הפגישה.</p>
 <div class="row mt16 rule-actions"><button class="btn" data-act="e21Save">שמירה</button><button class="btn2" data-act="close">ביטול</button></div>${m.id&&!m.builtin?`<button class="btn2 mt8 red" data-act="e21Del">מחיקת החוק</button>`:""}`}
const _rm21b=renderModal;renderModal=function(){if(modal?.t!=="e21")return _rm21b();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true">${ed21Html()}</div></div>`};
const e21sync=()=>{const g=id=>document.getElementById(id);if(g("e21h"))modal.h=g("e21h").value.trim();if(g("e21n"))modal.n=parseInt(g("e21n").value)||0;if(g("e21t"))modal.txt=g("e21t").value};
Object.assign(A,{
 au21Ed(id){if(!id){modal={t:"e21",id:"",trig:"meals",n:2,txt:"היי {שם}, ",h:"",builtin:false};renderModal();return}const r=rules21().find(x=>x.id===id);if(!r)return;
  const sample=r.def?r.def.txt({name:"{שם}"},"{פרט}").replace("{שם}","{שם}"):"";modal={t:"e21",id,trig:r.trig,n:r.n,txt:r.txt||sample,h:r.h||"",builtin:!r.custom};renderModal()},
 e21Trig(k){e21sync();modal.trig=k;renderModal()},
 e21Save(){e21sync();const m=modal,a=AU20();if(!m.txt.trim()){toast("צריך לכתוב הודעה");return}
  if(m.builtin){a.edit=a.edit||{};a.edit[m.id]={trig:m.trig,n:m.n,txt:m.txt,h:m.h}}
  else{a.custom=a.custom||[];if(m.id){const c=a.custom.find(x=>x.id===m.id);Object.assign(c,{trig:m.trig,n:m.n,txt:m.txt,h:m.h})}else{const id="c"+uid();a.custom.push({id,trig:m.trig,n:m.n,txt:m.txt,h:m.h});a.rules[id]={on:true}}}
  store.meta();modal=null;renderModal();render();toast("החוק נשמר")},
 e21Del(){const a=AU20();a.custom=(a.custom||[]).filter(x=>x.id!==modal.id);delete a.rules[modal.id];store.meta();modal=null;renderModal();render();toast("החוק נמחק")}});
/* 11. payments: clearing connection card + export dialog (period, file type, email) */
const _vpay21=V.payments;V.payments=function(){let h=_vpay21();if(!traineesLoaded)return h;
 h=h.replace('data-act="pay18Exp"','data-act="ex21Open"');
 const clr=`<div class="card c4-p cl21"><div class="row"><h3 style="flex:1">חיבור לחברת סליקה</h3><span class="chip15">${S.settings.clr21?"ממתין לחיבור":"לא מחובר"}</span></div><p class="s13 m40 mt4">המתאמן משלם בקישור, והתשלום נרשם כאן לבד, עם קבלה.</p>
 <div class="cl21-s">${[["שולחים קישור","מהאפליקציה, בצ׳אט או בווטסאפ"],["המתאמן משלם","אשראי, ביט, Apple Pay"],["נרשם לבד","הסטטוס מתעדכן ל״שולם״ וקבלה נוצרת"]].map(([a,b],i)=>`<div><span>${i+1}</span><b>${a}</b><small>${b}</small></div>`).join("")}</div>
 <div class="cl21-b"><span>${ic("link")}</span><span style="flex:1">למשל morning (חשבונית ירוקה) עם סליקה של grow: קישורי תשלום, הוראות קבע וקבלות אוטומטיות</span><button class="btn2" data-act="cl21">חיבור לספק סליקה</button></div></div>`;
 return h.replace('<div class="p18-g">',`${clr}<div class="p18-g">`)};
let ex21={p:"q",f:"xls",mail:false,from:"",to:""};
function ex21Html(){const e=ex21,addr=S.settings.cpa21||"",chip=(k,v,l)=>`<button class="${e[k]===v?"on":""}" data-act="ex21Set" data-arg="${k}:${v}">${l}</button>`;
 return`<h3>ייצוא לרואה חשבון</h3><p class="s12 m40 mt4">קובץ אחד עם כל התשלומים של התקופה</p>
 <p class="lb2 mt12">תקופה</p><div class="seg18">${chip("p","m","החודש")}${chip("p","q","רבעון")}${chip("p","y","שנה")}${chip("p","r","טווח")}</div>
 ${e.p==="r"?`<div class="grid2 mt8"><label class="c4-f"><span>מ-</span><input id="ex21a" class="field sm" type="date" value="${e.from}"></label><label class="c4-f"><span>עד</span><input id="ex21b" class="field sm" type="date" value="${e.to}"></label></div>`:""}
 <p class="lb2 mt12">סוג קובץ</p><div class="seg18">${chip("f","xls","Excel")}${chip("f","pdf","PDF")}${chip("f","csv","CSV")}</div>
 <label class="c4-tg2 mt12"><input type="checkbox" id="ex21m"${e.mail?" checked":""}><span>לשלוח במייל לרואה החשבון</span></label>
 <input id="ex21e" class="field sm mt8" dir="ltr" type="email" placeholder="cpa@example.co.il" value="${esc(addr)}" aria-label="המייל של רואה החשבון">
 <p class="s12 m40 mt4">נפתח המייל שלך עם סיכום מוכן. את הקובץ שירד מצרפים בלחיצה.</p>
 <button class="btn mt16" data-act="ex21Go">ייצוא · ${ex21Rows().length} תשלומים</button><button class="ghost" data-act="close">ביטול</button>`}
function ex21Range(){const n=new Date(),e=ex21;if(e.p==="m")return[new Date(n.getFullYear(),n.getMonth(),1),n];if(e.p==="q"){const q=Math.floor(n.getMonth()/3)*3;return[new Date(n.getFullYear(),q,1),n]}if(e.p==="y")return[new Date(n.getFullYear(),0,1),n];
 return[e.from?new Date(e.from):new Date(n.getFullYear(),0,1),e.to?new Date(e.to+"T23:59"):n]}
function ex21Rows(){const[a,b]=ex21Range();const r=[];trainees.forEach(t=>(t.payments||[]).forEach(x=>{const d=new Date(x.date);if(d>=a&&d<=b)r.push([dayISO(d),t.name||t.email,+x.amount||0])}));return r.sort((x,y)=>x[0]<y[0]?1:-1)}
const _rm21c=renderModal;renderModal=function(){if(modal?.t!=="ex21")return _rm21c();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="ייצוא לרואה חשבון">${ex21Html()}</div></div>`};
const ex21sync=()=>{const g=id=>document.getElementById(id);if(g("ex21a"))ex21.from=g("ex21a").value;if(g("ex21b"))ex21.to=g("ex21b").value;if(g("ex21m"))ex21.mail=g("ex21m").checked;if(g("ex21e"))S.settings.cpa21=g("ex21e").value.trim()};
Object.assign(A,{
 ex21Open(){modal={t:"ex21"};renderModal()},
 ex21Set(v){ex21sync();const[k,x]=v.split(":");ex21[k]=x;renderModal()},
 ex21Go(){ex21sync();store.meta();const rows=ex21Rows(),[a,b]=ex21Range(),tot=rows.reduce((s,r)=>s+r[2],0),nm=`ProTrack-תשלומים-${dayISO(a)}-${dayISO(b)}`;
  if(ex21.f==="pdf"){const w=open("","_blank");if(!w){toast("הדפדפן חסם חלון חדש");return}w.document.write(`<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><title>${nm}</title><style>body{font-family:system-ui,sans-serif;padding:32px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:right}th{background:rgba(255,255,255,.06)}</style></head><body><h2>דוח תשלומים · ${user?.displayName||""}</h2><p>${hebDate(a)} – ${hebDate(b)} · ${rows.length} תשלומים · סה״כ ₪${tot.toLocaleString("en-US")}</p><table><tr><th>תאריך</th><th>מתאמן</th><th>סכום (₪)</th></tr>${rows.map(r=>`<tr><td>${r[0]}</td><td>${esc(r[1])}</td><td>${r[2]}</td></tr>`).join("")}</table><script>onload=()=>print()<\/script></body></html>`);w.document.close()}
  else{const sep=ex21.f==="xls"?"\t":",",csv=(ex21.f==="xls"?"﻿":"﻿")+[["תאריך","מתאמן","סכום (₪)"],...rows].map(r=>r.map(c=>ex21.f==="xls"?String(c).replace(/\t/g," "):`"${String(c).replace(/"/g,'""')}"`).join(sep)).join("\r\n");
   const blob=new Blob([csv],{type:ex21.f==="xls"?"application/vnd.ms-excel;charset=utf-8":"text/csv;charset=utf-8"}),l=document.createElement("a");l.href=URL.createObjectURL(blob);l.download=nm+(ex21.f==="xls"?".xls":".csv");document.body.appendChild(l);l.click();setTimeout(()=>{URL.revokeObjectURL(l.href);l.remove()},500)}
  if(ex21.mail&&S.settings.cpa21)location.href=`mailto:${encodeURIComponent(S.settings.cpa21)}?subject=${encodeURIComponent("דוח תשלומים "+hebDate(a)+" – "+hebDate(b))}&body=${encodeURIComponent(`שלום,\nמצורף דוח התשלומים לתקופה ${hebDate(a)} – ${hebDate(b)}.\n${rows.length} תשלומים, סה״כ ₪${tot.toLocaleString("en-US")}.\n\nתודה,\n${user?.displayName||""}`)}`;
  modal=null;renderModal();toast(`יוצאו ${rows.length} תשלומים`)},
 cl21(){modal={t:"confirm4",k:"cl21",title:"חיבור לסליקה",body:"החיבור עובד דרך חשבון morning עם סליקה של grow. אחרי שתפתח שם חשבון ותקבל מפתח API, אחבר אותו כאן: התשלומים יירשמו לבד והקבלות ייווצרו אוטומטית. לפתוח עכשיו את האתר של morning?",ok:"לאתר של morning"};renderModal()}});
const _yes21=A.yes4;A.yes4=function(){if(modal?.k!=="cl21")return _yes21();modal=null;renderModal();open("https://www.greeninvoice.co.il/","_blank","noopener");S.settings.clr21=true;store.meta();render()};
/* ================= v22: new design — dial, charts with a time axis ================= */
function dial22(p,size,top,big,bot,label){const sm=size<=160,sw=sm?10:16,r=size/2-(sm?8:20),C=2*Math.PI*r,f=Math.max(0,Math.min(1,p||0)),a=-90+360*f,hx=size/2+r*Math.cos(a*Math.PI/180),hy=size/2+r*Math.sin(a*Math.PI/180),id="dg"+Math.random().toString(36).slice(2,7);
 const ticks=sm?"":Array.from({length:60},(_,t)=>{const A=t*6*Math.PI/180,r1=r-sw/2-6,r2=r1-(t%5?3:7);return`<line x1="${(size/2+r1*Math.cos(A)).toFixed(1)}" y1="${(size/2+r1*Math.sin(A)).toFixed(1)}" x2="${(size/2+r2*Math.cos(A)).toFixed(1)}" y2="${(size/2+r2*Math.sin(A)).toFixed(1)}" stroke="rgba(255,255,255,${t%5?.12:.3})" stroke-width="1.4"/>`}).join("");
 return`<div class="dl22" style="width:${size}px;height:${size}px" role="img" aria-label="${esc(label||`${top} ${big} ${bot}`)}"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8a1020"/><stop offset=".65" stop-color="#E11D2E"/><stop offset="1" stop-color="#ffb3bc"/></linearGradient></defs>
 <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="${sw}"/>${ticks}
 ${f>0?`<circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size/2} ${size/2})"/><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${sm?4:8}" fill="#fff"/>`:""}</svg>
 <div class="dl22-c">${top?`<small>${top}</small>`:""}<b class="num" style="font-size:${Math.round(size/(sm?4.4:5.6))}px">${big}</b>${bot?`<small>${bot}</small>`:""}</div></div>`}
/* line chart: newest on the left (right-to-left time), dates along the bottom */
lineChart=function(pts){if(pts.length<2)return`<p class="s13 m40" style="padding:24px 0;text-align:center">${pts.length?"צריך עוד מדידה אחת כדי לראות גרף.":"עוד אין מדידות."}</p>`;
 const W=320,H=110,vs=pts.map(p=>p.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=mx-mn||1,t0=new Date(pts[0].date).getTime(),t1=new Date(pts[pts.length-1].date).getTime(),tr=t1-t0||1;
 const X=d=>W-6-((new Date(d).getTime()-t0)/tr)*(W-12),xy=pts.map(p=>[X(p.date),H-12-((p.v-mn)/rg)*(H-34)]),ln=xy.map(p=>p.map(n=>n.toFixed(1)).join(",")).join(" ");
 const f=d=>new Date(d).toLocaleDateString(LOC,{day:"numeric",month:"numeric"}),N=Math.min(5,pts.length),ticks=Array.from({length:N},(_,i)=>t0+tr*i/(N-1||1));
 return`<svg viewBox="0 0 ${W} ${H+16}" class="mchart" role="img" aria-label="גרף התקדמות מ-${f(pts[0].date)} עד ${f(pts[pts.length-1].date)}"><defs><linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#E11D2E" stop-opacity=".22"/><stop offset="1" stop-color="#E11D2E" stop-opacity="0"/></linearGradient></defs>
 <g stroke="rgba(255,255,255,.07)">${[22,55,88].map(y=>`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`).join("")}</g><path d="M${xy[0][0]},${H} L${ln.replace(/ /g," L")} L${xy[xy.length-1][0]},${H}Z" fill="url(#mg)"/>
 <polyline points="${ln}" fill="none" stroke="#FF5A6A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${xy.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i===xy.length-1?4.5:2.5}" fill="${i===xy.length-1?"#fff":"#FF5A6A"}"/>`).join("")}
 <g font-size="10" fill="#9E8B8F" font-family="Heebo">${ticks.map((t,i)=>`<text x="${X(t).toFixed(1)}" y="${H+13}" text-anchor="${i===0?"end":i===N-1?"start":"middle"}"${i===N-1?' fill="#fff" font-weight="700"':""}>${f(t)}</text>`).join("")}</g></svg>`};
/* trainee nutrition: one big dial instead of two rings */
const _vm22=V.menu;V.menu=function(){const h=_vm22();const id=nutDay||dayISO(),r=dayRec(id),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0;
 const items=items28(r),hasP=items.some(i=>i.p!=null&&i.p!==""),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0)*10)/10,left=tg?Math.max(0,tg-eat):0;
 const card=`<div class="card d22-n" role="group" aria-label="קלוריות וחלבון">${tg?dial22(eat/tg,220,eat>tg?"מעל היעד":"נשארו",(eat>tg?eat-tg:left).toLocaleString("en-US"),`קל׳ · מתוך ${tg.toLocaleString("en-US")}`,`נאכלו ${eat} מתוך ${tg} קלוריות`):dial22(0,220,"נאכלו",eat.toLocaleString("en-US"),"קל׳")}
 ${dial22(ptg&&hasP?prot/ptg:0,220,"חלבון",hasP?prot:"—",ptg?`גרם · מתוך ${ptg}`:"גרם")}</div>`;
 return h.replace(/<div class="card r13-card"[\s\S]*?<\/span><\/div><\/div>/,card)};
/* v22: current set — big weight with a ruler, reps as circles */

stepBar9=function(){const c=cur9();if(!c)return"";const pv=prevOf9(c),w=+c.weight||0;
 const wpart=c.bodyweight?"":`<div class="w22"><div class="row value27" style="align-items:baseline;justify-content:center;gap:6px"><b id="st9w" class="num" dir="ltr">${w||"–"}</b><span class="s13 m40">ק״ג</span></div>
 <div class="w22-r"><button class="w22-b" data-act="st9" data-arg="w|-" aria-label="הורדת משקל">−</button>${wheel27("w","משקל בקילו")}<button class="w22-b" data-act="st9" data-arg="w|+" aria-label="הוספת משקל">+</button></div></div>`;
 return`<div class="card s22"><div class="row"><b class="s14">סט ${c.setNumber} מתוך ${c.setsCount}</b>${pv?`<span class="s12 m40">פעם קודמת ${pv}</span>`:""}</div>${wpart}
 ${wheel27("r","חזרות")}<p class="s12 m40" style="text-align:center;margin-top:6px">חזרות · יעד ${esc(c.repsLabel||"")}</p></div>`};

function val27(k){const c=cur9();return k==="w"?Number(c.weight)||0:parseInt(c.reps)||0}
function marks27(k,v){
 const w=k==="w",n=w?20:2;
 let html="";
 for(let d=-n;d<=n;d++){
  const a=v+d*(w?.5:1);
  if(a<0)continue;
  html+=`<span aria-hidden="true" class="${w?(a%2.5===0?"major":""):d===0?"chosen":""}" style="left:calc(50% - ${w?d*12+"px":d*20+"%"})">${w?"":a||"–"}</span>`;
 }
 return html
}
function wheel27(k,label){
 const v=val27(k);
 return `<div class="wheel27" role="slider" tabindex="0" data-wheel27="${k}" aria-label="${label}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${Math.max(999,v)}">${marks27(k,v)}</div>`
}
const syncBase27=sync9;
sync9=function(){
 syncBase27();if(!cur9())return;
 document.querySelectorAll("[data-wheel27]").forEach(el=>{
 const k=el.dataset.wheel27,v=val27(k);
 el.setAttribute("aria-valuenow",v);el.setAttribute("aria-valuemax",Math.max(999,v));el.innerHTML=marks27(k,v)
 })
};
function adjust27(el,delta,base){
 const k=el.dataset.wheel27;
 if(!cur9())return;
 const v=Math.max(0,Math.min(Math.max(999,base),Math.round((base+delta*(k==="w"?.5:1))*100)/100));
 if(v!==val27(k))IN[k](String(v))
}
document.addEventListener("pointerdown",e=>{
 const el=e.target.closest("[data-wheel27]");if(!el||!e.isPrimary||e.button!==0)return;
 const k=el.dataset.wheel27,base=val27(k),rect=el.getBoundingClientRect(),dx=k==="w"?12:rect.width/5;
 el.setPointerCapture(e.pointerId);
 let moved=false;
 el.onpointermove=p=>{if(p.pointerId!==e.pointerId)return;const x=p.clientX-e.clientX;if(Math.abs(x)>5)moved=true;if(moved)adjust27(el,Math.round(x/dx),base)};
 el.onpointerup=p=>{if(!moved&&p.pointerId===e.pointerId)adjust27(el,Math.round((rect.left+rect.width/2-p.clientX)/dx),base)};
 el.onlostpointercapture=()=>{el.onpointermove=el.onpointerup=null}
});
for(const type of ["keydown","wheel"])document.addEventListener(type,e=>{
 const el=e.target.closest("[data-wheel27]");if(!el||document.activeElement!==el||e.ctrlKey||e.metaKey)return;
 const d=type==="wheel"?-Math.sign(e.deltaY):({ArrowUp:1,ArrowLeft:1,ArrowDown:-1,ArrowRight:-1})[e.key];
 if(d){e.preventDefault();adjust27(el,d,val27(el.dataset.wheel27))}
},{passive:false});

/* ================= v22: nutrition — product search, barcode, recipes, "close the day" tip ================= */
/* --- meal rows know protein too --- */
const per22=r=>r.per!=null&&r.g?Math.round(r.per*(+r.g)/100):null;
const _mm22=mealModal;mealModal=function(){let h=_mm22();const m=modal;
 const res=m.res22||[],q=m.q22||"",st=m.st22||"";
 const list=res.length?`<div class="fs22-l">${res.map((x,i)=>`<button class="fs22-i" data-act="fs22Add" data-arg="${i}"><span class="fs22-t">${x.img?`<img alt="" src="${esc(x.img)}" loading="lazy">`:ic("food")}</span><span style="flex:1;min-width:0"><b>${esc(x.name)}</b><small>${x.brand?esc(x.brand)+" · ":""}ל-100 ג׳ · ${x.kcal} קל׳${x.p!=null?` · ${x.p} ג׳ חלבון`:""}</small></span><span class="fs22-p">${ic("plus")}</span></button>`).join("")}</div>`:st?`<p class="s12 m40 mt8">${st}</p>`:"";
 const top=`<div class="fs22"><div class="fs22-s"><button data-act="fs25Go" aria-label="חיפוש">${ic("search")}</button><input id="fs22q" value="${esc(q)}" placeholder="חיפוש מוצר או מאכל" autocomplete="off" aria-label="חיפוש מוצר"><button class="fs22-b" data-act="bc22" aria-label="סריקת ברקוד">${ic("scan22")}</button></div></div>${list}`;
 return h.replace('<div class="fr-h">',top+'<div class="fr-h">')};
IC.scan22='<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 9v6M10 9v6M13 9v6M17 9v6"/>';
const FOOD25="https://protrack-push.dvirphoto3.workers.dev/food";
document.addEventListener("input",e=>{if(e.target.id!=="fs22q"||modal?.t!=="meal")return;const q=e.target.value.trim();modal.q22=q;
 if(q.length<2){modal.res22=[];modal.st22="";paint22();return}
 const loc=FOODS.filter(f=>f[0].includes(q)).slice(0,6).map(f=>({name:f[0],kcal:f[1],p:f[2]??null,src:"local"}));modal.res22=loc;modal.st22=loc.length?"":"לחצו על זכוכית המגדלת או Enter לחיפוש";paint22()});
document.addEventListener("keydown",e=>{if(e.target.id==="fs22q"&&e.key==="Enter"&&!e.isComposing){e.preventDefault();A.fs25Go()}});
A.fs25Go=async function(){const q=(document.getElementById("fs22q")?.value||modal?.q22||"").trim();if(modal?.t!=="meal"||q.length<2)return;modal.q22=q;
 const loc=FOODS.filter(f=>f[0].includes(q)).slice(0,6).map(f=>({name:f[0],kcal:f[1],p:f[2]??null,src:"local"}));modal.res22=loc;modal.st22="מחפש בכל המאגרים…";paint22();
 try{const r=await fetch(`${FOOD25}/search?q=${encodeURIComponent(q)}`);const j=await r.json();if(modal?.t!=="meal"||modal.q22!==q)return;
  modal.res22=[...loc,...(j.items||[]).map(x=>({...x,p:x.p??x.protein??x.proteins_100g})).filter(x=>x.name&&x.kcal!=null)];modal.st22=modal.res22.length?"":"לא נמצא. אפשר להוסיף את המוצר בעצמך.";paint22()}
 catch(err){if(modal?.t==="meal"){modal.st22=loc.length?"":"אין חיבור למאגר כרגע. אפשר להוסיף ידנית.";paint22()}}};
function offItem22(p){const n=p.nutriments||{},kcal=n["energy-kcal_100g"]??(n.energy_100g?n.energy_100g/4.184:null);const name=(p.product_name_he||p.product_name||"").trim();if(!name||kcal==null)return null;
 return{name:name.slice(0,60),brand:(p.brands||"").split(",")[0].trim(),kcal:Math.round(kcal),p:n.proteins_100g!=null?Math.round(n.proteins_100g*10)/10:null,img:p.image_front_small_url||"",code:p.code,src:"off"}}
function paint22(){syncMeal();const f=document.activeElement?.id==="fs22q",pos=f?document.activeElement.selectionStart:0;renderModal();if(f){const i=document.getElementById("fs22q");if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(e){}}}}
A.fs22Add=function(i){syncMeal();const x=(modal.res22||[])[+i];if(!x)return;const row={name:x.name,g:"100",kcal:String(x.kcal),per:x.kcal,pp:x.p,manual:false};
 const e=modal.rows.findIndex(r=>!r.name.trim());if(e>=0)modal.rows[e]=row;else modal.rows.push(row);modal.res22=[];modal.q22="";modal.st22="";renderModal();
 const gs=document.querySelectorAll('[data-food="g"]');const g=gs[e>=0?e:gs.length-1];if(g){g.focus();g.select()}};
document.addEventListener("input",e=>{const t=e.target;if(modal?.t!=="meal"||t.dataset?.food!=="g")return;const r=modal.rows[+t.dataset.i];if(!r||r.per==null)return;r.g=t.value;r.kcal=String(per22(r)??"");const k=document.querySelector(`[data-food="k"][data-i="${t.dataset.i}"]`);if(k)k.value=r.kcal;const tot=modal.rows.reduce((a,x)=>a+(+x.kcal||0),0),te=document.getElementById("mealTot");if(te)te.textContent=tot+" קל׳"});
A.saveMeal=function(){syncMeal();const items=modal.rows.filter(r=>r.name.trim()).map(r=>{const it={name:r.name.trim().slice(0,60),g:+r.g||0,kcal:Math.round(+r.kcal||0)};const protein=protein28(r);if(protein!=null)it.p=protein;return it});
 if(!items.length){document.getElementById("mealErr").textContent="כתוב לפחות מוצר אחד.";return}
 const id=dayISO();let r=S.meals.find(x=>x.id===id);if(!r){r={id,date:new Date().toISOString(),checked:[]};S.meals.unshift(r)}
 const l={id:uid(),type:modal.type,time:new Date().toISOString(),items};r.log=[...(r.log||[]),l];store.put("meals",r);nutOpen=l.id;modal=null;renderModal();render();toast(MEAL_T[l.type]+" נשמרה")};
/* --- barcode: native BarcodeDetector when the phone has it, otherwise a small scanner library loaded on demand --- */
let bc22={stream:null,stop:null};
A.bc22=function(){syncMeal();const back={...modal};modal={t:"bc22",back,st:"פותח מצלמה…"};renderModal();startBc22()};
function bcHtml22(){const m=modal;return`<h3>סריקת ברקוד</h3><p class="s12 m40 mt4">מכוונים את הברקוד למסגרת</p><div class="bc22-v"><video id="bc22v" playsinline muted autoplay></video><i class="bc22-f"></i></div>
 ${m.prod?`<div class="card bc22-r"><b>${esc(m.prod.name)}</b><small>${m.prod.brand?esc(m.prod.brand)+" · ":""}ל-100 ג׳ · ${m.prod.kcal} קל׳${m.prod.p!=null?` · ${m.prod.p} ג׳ חלבון`:""}</small><button class="btn mt12" data-act="bc22Use">הוספה לארוחה</button></div>`:`<p class="s13 m40 mt12" aria-live="polite">${esc(m.st||"")}</p>`}
 ${m.code&&!m.prod?`<button class="btn mt8" data-act="np25FromBc">${ic("cam")} צילום טבלת הערכים והוספה</button>`:""}<button class="ghost" data-act="bc22Close">חזרה</button>`}
const _rm22=renderModal;renderModal=function(){if(modal?.t!=="bc22")return _rm22();const v=document.getElementById("bc22v"),keep=v&&v.srcObject;mroot.classList.add("still21");
 if(v&&keep){const box=mroot.querySelector(".sheet>div");const tmp=document.createElement("div");tmp.innerHTML=bcHtml22();const nv=tmp.querySelector("#bc22v");nv.replaceWith(v);box.innerHTML="";while(tmp.firstChild)box.appendChild(tmp.firstChild);return}
 mroot.classList.remove("still21");mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="סריקת ברקוד">${bcHtml22()}</div></div>`};
async function startBc22(){try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});bc22.stream=s;const v=document.getElementById("bc22v");if(!v){stopBc22();return}v.srcObject=s;await v.play().catch(()=>{});modal.st="מחפש ברקוד…";renderModal();
  const found=c=>{if(modal?.t!=="bc22"||modal.code)return;modal.code=c;modal.st="מחפש את המוצר…";try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}stopScan22();renderModal();lookup22(c)};
  if("BarcodeDetector" in window){const d=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e"]});let on=true;bc22.stop=()=>{on=false};const loop=async()=>{if(!on||modal?.t!=="bc22")return;try{const r=await d.detect(v);if(r[0]){found(r[0].rawValue);return}}catch(e){}requestAnimationFrame(loop)};loop()}
  else{const {BrowserMultiFormatReader}=await import("@zxing/browser");const rd=new BrowserMultiFormatReader();const ctl=await rd.decodeFromVideoElement(v,(res)=>{if(res)found(res.getText())});bc22.stop=()=>ctl.stop()}
 }catch(e){modal.st=e?.name==="NotAllowedError"?"אין הרשאה למצלמה. אפשר לאשר בהגדרות הדפדפן, או לחפש לפי שם.":"לא הצלחתי לפתוח את המצלמה. אפשר לחפש לפי שם.";renderModal()}}
function stopScan22(){try{bc22.stop&&bc22.stop()}catch(e){}bc22.stop=null}
function stopBc22(){stopScan22();try{bc22.stream&&bc22.stream.getTracks().forEach(t=>t.stop())}catch(e){}bc22.stream=null}
async function lookup22(code){try{const r=await fetch(`${FOOD25}/code/${encodeURIComponent(code)}`);const j=await r.json();
 if(modal?.t!=="bc22")return;const p=j.item&&j.item.name&&j.item.kcal!=null?j.item:null;if(p){modal.prod={...p,p:p.p??p.protein??p.proteins_100g}}else if(j.item&&j.item.name){modal.st=`נמצא: ${j.item.name}${j.item.brand?" · "+j.item.brand:""}. במאגר חסרים לו הערכים התזונתיים. צלם את טבלת הערכים, והמוצר יישמר לכולם עם הערכים.`;modal.miss=j.item}else{modal.st="המוצר לא נמצא במאגרים. אפשר לצלם את טבלת הערכים ולהוסיף אותו, והוא יישמר לכולם.";modal.miss=j.item||{code}}renderModal()}catch(e){if(modal?.t==="bc22"){modal.st="אין חיבור למאגר כרגע.";modal.miss={code};renderModal()}}}
Object.assign(A,{
 bc22Close(){stopBc22();const b=modal.back;modal=b;renderModal()},
 bc22Use(){const p=modal.prod,b=modal.back;stopBc22();modal=b;const row={name:p.name,g:"100",kcal:String(p.kcal),per:p.kcal,pp:p.p,manual:false};const e=modal.rows.findIndex(r=>!r.name.trim());if(e>=0)modal.rows[e]=row;else modal.rows.push(row);renderModal()},
 bc22Manual(){const b=modal.back;stopBc22();modal=b;renderModal();const n=[...document.querySelectorAll('[data-food="n"]')].find(x=>!x.value);n&&n.focus()}});
/* --- recipes: the coach writes them, trainees see them --- */
const RC22=()=>S.settings.recipes22||(S.settings.recipes22=[]);
const recipes22=()=>role==="coach"?RC22():(S.coachRecipes||[]);
function rcCard22(r){return`<button class="rc22" data-act="rc22Open" data-arg="${esc(r.id)}"><span class="rc22-i">${r.img?`<img alt="" src="${esc(r.img)}" loading="lazy">`:ic("food")}</span><span class="rc22-b"><b>${esc(r.name)}</b><small>${r.kcal||"–"} קל׳ · ${r.p||"–"} ג׳ חלבון${r.min?` · ${r.min} דק׳`:""}</small></span></button>`}
function rcView22(r){return`${r.img?`<img class="rc22-hero" alt="" src="${esc(r.img)}">`:""}<h3 style="font-size:21px">${esc(r.name)}</h3><p class="s12 m40 mt4">${r.min?`${r.min} דק׳ · `:""}${r.serv||1} מנות</p>
 <div class="grid2 mt12"><div class="card p16" style="text-align:center"><b class="num" style="font-size:22px">${r.kcal||"–"}</b><p class="s12 m40">קל׳ למנה</p></div><div class="card p16" style="text-align:center"><b class="num" style="font-size:22px">${r.p||"–"}</b><p class="s12 m40">ג׳ חלבון למנה</p></div></div>
 ${r.ing?`<h3 class="mt16">מצרכים</h3><div class="rc22-ing">${r.ing.split("\n").filter(Boolean).map(x=>`<div>${esc(x)}</div>`).join("")}</div>`:""}
 ${r.steps?`<h3 class="mt16">הכנה</h3>${r.steps.split("\n").filter(Boolean).map((x,i)=>`<p class="s14 mt8" style="line-height:1.6"><b>${i+1}.</b> ${esc(x)}</p>`).join("")}`:""}`}
const _rm22b=renderModal;renderModal=function(){const t=modal?.t;if(t!=="rc22"&&t!=="rc22e")return _rm22b();const m=modal,r=recipes22().find(x=>x.id===m.id)||{};
 if(t==="rc22"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="${esc(r.name||"מתכון")}">${rcView22(r)}${role==="coach"?`<button class="btn mt16" data-act="rc22Edit" data-arg="${esc(r.id)}">עריכה</button>`:`<button class="btn mt16" data-act="rc22Log" data-arg="${esc(r.id)}">${ic("plus")} הוספה ליומן של היום</button>`}<button class="ghost" data-act="close">סגירה</button></div></div>`;return}
 const e=m.r;mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="מתכון"><h3>${e.id?"עריכת מתכון":"מתכון חדש"}</h3>
 <label class="c4-f mt12"><span>שם</span><input id="rce_name" class="field sm" value="${esc(e.name||"")}" placeholder="למשל: פנקייק חלבון"></label>
 <label class="c4-f mt8"><span>קישור לתמונה · לא חובה</span><input id="rce_img" class="field sm" dir="ltr" value="${esc(e.img||"")}" placeholder="https://…"></label>
 <div class="grid2 mt8"><label class="c4-f"><span>קלוריות למנה</span><input id="rce_kcal" class="field sm" inputmode="numeric" value="${esc(e.kcal||"")}"></label><label class="c4-f"><span>חלבון למנה (ג׳)</span><input id="rce_p" class="field sm" inputmode="numeric" value="${esc(e.p||"")}"></label></div>
 <div class="grid2 mt8"><label class="c4-f"><span>זמן הכנה (דק׳)</span><input id="rce_min" class="field sm" inputmode="numeric" value="${esc(e.min||"")}"></label><label class="c4-f"><span>מנות</span><input id="rce_serv" class="field sm" inputmode="numeric" value="${esc(e.serv||1)}"></label></div>
 <label class="c4-f mt8"><span>מצרכים · שורה לכל מצרך</span><textarea id="rce_ing" class="field" rows="4" placeholder="ביצה · 1&#10;אבקת חלבון · 30 ג׳">${esc(e.ing||"")}</textarea></label>
 <label class="c4-f mt8"><span>הכנה · שורה לכל שלב</span><textarea id="rce_steps" class="field" rows="4">${esc(e.steps||"")}</textarea></label>
 <p id="rceErr" class="s12 red mt4" aria-live="polite"></p><button class="btn mt8" data-act="rc22Save">שמירה ושליחה למתאמנים</button>${e.id?`<button class="btn2 mt8 red" data-act="rc22Del">מחיקה</button>`:""}<button class="ghost" data-act="close">ביטול</button></div></div>`};
async function pushRecipes22(){const list=[...RC22(),{id:"_cfg",hide:S.settings.rcHide63||[]}],tr=trainees.filter(t=>t.traineeUid);for(const t of tr){try{await store.sendToTrainee(t.traineeUid,"recipes",{list})}catch(e){}}}
Object.assign(A,{
 rc22Open(id){modal={t:"rc22",id};renderModal()},
 rc22New(){modal={t:"rc22e",r:{}};renderModal()},
 rc22Edit(id){modal={t:"rc22e",r:{...RC22().find(x=>x.id===id)}};renderModal()},
 async rc22Save(){const g=k=>(document.getElementById("rce_"+k)?.value||"").trim(),r={...modal.r,name:g("name"),img:safeUrl(g("img"))||"",kcal:+g("kcal")||0,p:+g("p")||0,min:+g("min")||0,serv:+g("serv")||1,ing:g("ing"),steps:g("steps")};
  if(!r.name){document.getElementById("rceErr").textContent="צריך שם למתכון.";return}
  const L=RC22();if(r.id){const i=L.findIndex(x=>x.id===r.id);L[i]=r}else{r.id=uid();L.unshift(r)}store.meta();modal=null;renderModal();render();toast("המתכון נשמר");pushRecipes22()},
 async rc22Del(){S.settings.recipes22=RC22().filter(x=>x.id!==modal.r.id);store.meta();modal=null;renderModal();render();toast("המתכון נמחק");pushRecipes22()},
 rc22Log(id){const r=recipes22().find(x=>x.id===id);if(!r)return;logQuick22(r.name,r.kcal,r.p);modal=null;renderModal();render()}});
function logQuick22(name,kcal,p){const id=dayISO();let r=S.meals.find(x=>x.id===id);if(!r){r={id,date:new Date().toISOString(),checked:[]};S.meals.unshift(r)}
 const l={id:uid(),type:mealType(),time:new Date().toISOString(),items:[{name:String(name).slice(0,60),g:0,kcal:Math.round(+kcal||0),...(p!=null&&p!==""?{p:+p}:{})}]};r.log=[...(r.log||[]),l];store.put("meals",r);nutOpen=l.id;toast(`${MEAL_T[l.type]} נשמרה`)}
/* coach: recipes section on the menus page */
const _vms22=V.menus;if(_vms22)V.menus=function(){const h=_vms22();const L=RC22();
 return h+`<div class="card c4-p mt16 rc22-sec"><div class="row"><div><h3>מתכונים</h3><p class="s12 m40 mt4">המתאמנים רואים אותם בדף התפריט, ויכולים להוסיף מתכון ליומן בלחיצה</p></div><button class="btn rc22-new" data-act="rc22New">${ic("plus")} מתכון</button></div>
 ${L.length?`<div class="rc22-g mt12">${L.map(rcCard22).join("")}</div>`:`<p class="s13 m40 mt12">עוד אין מתכונים.</p>`}</div>`};
/* trainee: tip to close the day + recipes on the nutrition page */
function tip22(){const id=nutDay||dayISO();if(id!==dayISO())return"";const m=S.coachMenu,tg=+m?.kcal||0,ptg=+m?.protein||0;if(!tg)return"";const r=dayRec(id),eat=kcalOfRec(r),items=items28(r),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0)*10)/10;
 const left=tg-eat,pl=ptg?ptg-prot:0,h=new Date().getHours();if(h<11||left<150)return"";
 const types=new Set((r?.log||[]).map(l=>l.type)),cands=[];
 (m.meals||[]).forEach((x,i)=>{if(+x.kcal&&+x.kcal<=left*1.1)cands.push({name:x.name,sub:"מהתפריט של "+(fname(coachName())||"המאמן"),kcal:+x.kcal,p:+x.protein||null})});
 recipes22().forEach(x=>{if(+x.kcal&&+x.kcal<=left*1.1)cands.push({name:x.name,sub:"מתכון",kcal:+x.kcal,p:+x.p||null,rid:x.id})});
 const score=c=>{const k=c.kcal/left,pp=pl>0&&c.p?Math.min(1,c.p/pl):0;return -(Math.abs(1-k)*.6)+pp*.4};
 const top=cands.sort((a,b)=>score(b)-score(a)).slice(0,3),meals=Math.max(1,(m.meals||[]).length-types.size);
 return`<div class="card tip22"><div class="row" style="justify-content:flex-start"><span class="tip22-i">${ic("bulb22")}</span><div><b class="s15">נשארו ${left.toLocaleString("en-US")} קל׳${pl>0?` ו-${pl} ג׳ חלבון`:""}</b><p class="s12 m40 mt4">השעה ${new Date().toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit",hour12:false})} · ${h<20?`עוד ${meals} ארוחות היום`:"עוד ארוחה אחת"}</p></div></div>
 ${top.length?top.map((c,i)=>`<div class="tip22-r"><div style="flex:1;min-width:0"><b class="s14">${esc(c.name)}</b><small>${esc(c.sub)} · ${c.kcal} קל׳${c.p?` · ${c.p} ג׳ חלבון`:""}</small><span class="bar22"><i style="width:${Math.min(100,Math.round(c.kcal/left*100))}%;background:linear-gradient(90deg,#8a1020,#FF5A6A)"></i></span></div><button class="mini" data-act="tip22Add" data-arg="${i}">הוספה</button></div>`).join(""):`<p class="s13 m40 mt8">כדאי ארוחה של בערך ${Math.round(left/meals)} קל׳${pl>0?` עם ${Math.round(pl/meals)} ג׳ חלבון`:""}.</p>`}</div>`}
let tipC22=[];IC.bulb22='<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>';
A.tip22Add=function(i){const h=tip22(),m=S.coachMenu;const left=(+m?.kcal||0)-kcalOfRec(dayRec(dayISO()));
 const cands=[];(m.meals||[]).forEach(x=>{if(+x.kcal&&+x.kcal<=left*1.1)cands.push({name:x.name,kcal:+x.kcal,p:+x.protein||null})});recipes22().forEach(x=>{if(+x.kcal&&+x.kcal<=left*1.1)cands.push({name:x.name,kcal:+x.kcal,p:+x.p||null})});
 const pl=(+m?.protein||0)-Math.round(items28(dayRec(dayISO())).reduce((a,x)=>a+(+x.p||0),0));
 const score=c=>{const k=c.kcal/left,pp=pl>0&&c.p?Math.min(1,c.p/pl):0;return -(Math.abs(1-k)*.6)+pp*.4};const c=cands.sort((a,b)=>score(b)-score(a))[+i];if(!c)return;logQuick22(c.name,c.kcal,c.p);render()};
let nTab22="log";
const _vm22c=V.menu;V.menu=function(){let h=_vm22c();const L=recipes22();
 const seg=`<div class="seg22" role="tablist"><button role="tab" aria-selected="${nTab22==="log"}" class="${nTab22==="log"?"on":""}" data-act="nTab22" data-arg="log">יומן</button><button role="tab" aria-selected="${nTab22==="rc"}" class="${nTab22==="rc"?"on":""}" data-act="nTab22" data-arg="rc">מתכונים${L.length?` · ${L.length}`:""}</button></div>`;
 if(nTab22==="rc"){const i=h.indexOf('<div class="ds">');const head=i<0?"":h.slice(0,i);return head+seg+(L.length?`<div class="rc22-g mt12">${L.map(rcCard22).join("")}</div>`:`<div class="card empty mt12"><span class="ico">${ic("food")}</span><p class="s13 m40">${esc(fname(coachName())||"המאמן")} עוד לא הוסיף מתכונים.</p></div>`)}
 h=h.replace('<div class="ds">',seg+'<div class="ds">');const k=h.indexOf('<div class="sec"><h3>');return k<0?h:h.slice(0,k)+tip22()+h.slice(k)};
A.nTab22=function(t){nTab22=t;render()};
/* v23: WhatsApp with the meeting details */
IC.wa23='<path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.5c0 3.5 2.6 6.5 6 6.5l1.2-1.5-2-1-1 .9c-1-.4-2.2-1.6-2.6-2.6l.9-1-1-2z"/>';
const waNum23=p=>{let d=String(p||"").replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);if(d.startsWith("0"))d="972"+d.slice(1);return d.length>=11?d:""};
function waTxt23(rec,t){const st=new Date(rec.start);return`היי ${fname(t.name)} 👋\nנקבעה לנו ${TY19[rec.type]||"פגישה"}\n📅 ${st.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})} בשעה ${tStr19(st)}\n⏱️ ${rec.dur||45} דקות${rec.where?`\n📍 ${rec.where}`:""}\n\nלהוספה ליומן: ${gcalLink19(rec,t)}`}
function wa23(t,txt){const n=waNum23(t.phone);if(!n){toast("אין למתאמן מספר טלפון. אפשר להוסיף אותו בכרטיס שלו.");return}window.open(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`,"_blank","noopener")}
A.wa23=function(id){const m=M19().find(x=>x.id===id),t=m&&trainees.find(x=>x.email===m.email);if(!t)return;wa23(t,waTxt23(m,t))};
/* v24: workouts page opens with the week dial */
const _vw24=V.workouts;V.workouts=function(){const h=_vw24();if(noPlan()||wkOff!==0)return h;const sc=schedule(),ds=weekDates(0),plan=Object.keys(sc).length,done=Math.min(plan,ds.filter(d=>doneOn(d).length).length);
 const d=`<div class="wk24">${dial22(plan?done/plan:0,190,"השבוע",`${done}/${plan}`,"אימונים",`בוצעו ${done} מתוך ${plan} אימונים השבוע`)}</div>`;
 const i=h.indexOf('<div class="card p16 mt16">');return i<0?h:h.slice(0,i)+d+h.slice(i)};
/* ================= v25: new product — type it or photograph the nutrition table; saved for everyone ================= */
IC.cam='<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>';
function np25Html(){const m=modal;return`<h3>מוצר חדש</h3><p class="s12 m40 mt4">ערכים ל-100 גרם, כמו שכתוב בטבלה על האריזה. המוצר יישמר כך שכל המתאמנים ימצאו אותו.</p>
 <button class="btn mt12" data-act="np25Photo">${ic("cam")} צילום טבלת הערכים</button><input type="file" id="np25f" accept="image/*" capture="environment" hidden>
 ${m.ocr?`<p class="s12 m40 mt8" aria-live="polite">${esc(m.ocr)}</p>`:""}
 <label class="c4-f mt12"><span>שם המוצר</span><input id="np25n" class="field sm" value="${esc(m.name||"")}" placeholder="למשל: יוגורט חלבון תות"></label>
 <div class="grid2 mt8"><label class="c4-f"><span>קלוריות ל-100 ג׳</span><input id="np25k" class="field sm" inputmode="decimal" dir="ltr" value="${esc(m.kcal??"")}"></label><label class="c4-f"><span>חלבון ל-100 ג׳</span><input id="np25p" class="field sm" inputmode="decimal" dir="ltr" value="${esc(m.p??"")}"></label></div>
 <label class="c4-f mt8"><span>ברקוד · לא חובה</span><input id="np25c" class="field sm" inputmode="numeric" dir="ltr" value="${esc(m.code||"")}"></label>
 <p id="np25e" class="s12 red mt4" aria-live="polite"></p><button class="btn mt8" data-act="np25Save">שמירה והוספה לארוחה</button><button class="ghost" data-act="np25Back">חזרה</button>`}
const _rm25=renderModal;renderModal=function(){if(modal?.t!=="np25")return _rm25();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="מוצר חדש">${np25Html()}</div></div>`};
const np25Sync=()=>{const g=id=>document.getElementById(id);if(!g("np25n"))return;modal.name=g("np25n").value;modal.kcal=g("np25k").value;modal.p=g("np25p").value;modal.code=g("np25c").value};
/* reading numbers off a photo of the nutrition table (runs in the phone, no server) */
function parseLabel25(t){const L=t.replace(/,/g,".").split(/\n/).map(x=>x.trim()).filter(Boolean),out={};
 const nums=s=>(s.match(/\d+(?:\.\d+)?/g)||[]).map(Number);
 for(const l of L){
  if(out.kcal==null&&/(אנרגיה|קלורי|קק"?ל|kcal|energy)/i.test(l)){const m=l.match(/(\d+(?:\.\d+)?)\s*(?:קק"?ל|קלוריות|kcal)/i);
   if(m)out.kcal=+m[1];else{const clean=l.replace(/\d+(?:\.\d+)?\s*(?:kj|קי?לו\s*ג׳?ול)/gi,"");const n=nums(clean).find(x=>x<=950);if(n!=null)out.kcal=n}}
  if(out.p==null&&/(חלבו|protein)/i.test(l)){const n=nums(l).find(x=>x<=100);if(n!=null)out.p=n}}
 if(out.kcal==null){const kj=t.match(/(\d+(?:\.\d+)?)\s*kj/i);if(kj)out.kcal=Math.round(+kj[1]/4.184)}return out}
let tess25=null;
async function shrink25(file,max=1280){const url=URL.createObjectURL(file);try{const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
 const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.85)}finally{URL.revokeObjectURL(url)}}
function ocrDone25(r){np25Sync();if(r.kcal!=null)modal.kcal=r.kcal;if(r.p!=null)modal.p=r.p;if(r.name&&!(modal.name||"").trim())modal.name=r.name;
 modal.ocr=r.kcal!=null||r.p!=null?`זוהו: ${r.kcal!=null?r.kcal+" קלוריות":""}${r.kcal!=null&&r.p!=null?" · ":""}${r.p!=null?r.p+" ג׳ חלבון":""} ל-100 גרם. כדאי לבדוק מול האריזה.`:"לא הצלחתי לקרוא את המספרים. אפשר לצלם שוב מקרוב וישר, או להקליד.";renderModal()}
async function ocr25(file){modal.ocr="קורא את הטבלה…";renderModal();
 try{const image=await shrink25(file);const r=await fetch(`${FOOD25}/label`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await store.idToken()},body:JSON.stringify({image})});const j=await r.json();
  if(modal?.t!=="np25")return;if(j.ok&&(j.kcal!=null||j.p!=null)){ocrDone25(j);return}}catch(e){}
 /* backup: read it on the phone */
 try{if(modal?.t!=="np25")return;modal.ocr="קורא את הטבלה בטלפון…";renderModal();const {createWorker}=await import("tesseract.js");if(!tess25)tess25=await createWorker(["heb","eng"]);const {data}=await tess25.recognize(file);if(modal?.t!=="np25")return;ocrDone25(parseLabel25(data.text||""))}
 catch(e){if(modal?.t==="np25"){modal.ocr="לא הצלחתי לקרוא את התמונה. אפשר להקליד את הערכים.";renderModal()}}}
document.addEventListener("change",e=>{if(e.target.id!=="np25f")return;const f=e.target.files?.[0];e.target.value="";if(f&&modal?.t==="np25"){np25Sync();ocr25(f)}});
Object.assign(A,{
 np25Open(){syncMeal();const back={...modal};modal={t:"np25",back,name:(back.q22||"").trim()};renderModal()},
 np25FromBc(){const back=modal.back,miss=modal.miss||{code:modal.code};stopBc22();modal={t:"np25",back,code:miss.code||modal.code||"",name:miss.name||""};renderModal()},
 np25Photo(){document.getElementById("np25f")?.click()},
 np25Back(){np25Sync();modal=modal.back;renderModal()},
 async np25Save(){np25Sync();const m=modal,name=(m.name||"").trim(),kcal=parseFloat(m.kcal),p=m.p===""||m.p==null?null:parseFloat(m.p),err=document.getElementById("np25e");
  if(!name){err.textContent="צריך שם למוצר.";return}if(!(kcal>=0&&kcal<=950)){err.textContent="צריך קלוריות ל-100 גרם (בין 0 ל-950).";return}if(p!=null&&!(p>=0&&p<=100)){err.textContent="החלבון ל-100 גרם צריך להיות בין 0 ל-100.";return}
  store.idToken().then(t=>fetch(`${FOOD25}/add`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({name,kcal,p,code:m.code||""})})).catch(()=>{});
  const back=m.back;modal=back;const row={name,g:"100",kcal:String(Math.round(kcal)),per:kcal,pp:p,manual:false};const e=modal.rows.findIndex(r=>!r.name.trim());if(e>=0)modal.rows[e]=row;else modal.rows.push(row);renderModal();toast("המוצר נשמר ונוסף לארוחה")}});
const menuBase27=V.menu;
V.menu=function(){return menuBase27()+'<div style="height:76px"></div><button class="meal27" data-act="newMeal" aria-label="הוספת ארוחה או נשנוש להיום">'+ic("plus")+'</button>'};
const progressBase27=V.progress;
V.progress=function(){return progressBase27().replace(/<label[^>]*>\+ [^<]*<input[^>]*id="photoIn"[^>]*><\/label>/g,'<button class="pp21-add" data-act="photo27">+ הוספת תמונה</button>')};
A.photo27=()=>{modal={t:"photo27"};renderModal()};
A.confirm27=()=>{if(modal?.t==="photo27"&&modal.preview)saveProgressPhoto27(modal)};
const modalBase27=renderModal;
renderModal=function(){
 if(modal?.t!=="photo27")return modalBase27();
 const m=modal;
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="תמונת התקדמות"><h3>תמונת התקדמות</h3>
 <p class="s14 mt12">לאחר השמירה התמונה תהיה זמינה לך ולמאמן שלך.</p>
 ${m.preview?`<img class="preview27" alt="תצוגה מקדימה" src="${esc(m.preview)}"><button class="btn" data-act="confirm27">שמירה</button><button class="btn2 mt12" data-act="photo27">החלפת תמונה</button>`:
 '<button class="btn mt16" id="cam27">צילום עכשיו</button><input hidden type="file" accept="image/*" capture="user"><button class="btn2 mt12" id="gallery27">בחירה מהגלריה</button><input hidden type="file" accept="image/*">'}
 <button class="ghost" data-act="close">ביטול</button></div></div>`;
 mroot.querySelectorAll("#cam27,#gallery27").forEach(b=>{
 const input=b.nextElementSibling;
 b.onclick=()=>input.click();
 input.onchange=()=>{
 const f=input.files?.[0];if(!f)return;
 const r=new FileReader();
 r.onerror=()=>toast("לא ניתן לקרוא את התמונה");
 r.onload=()=>{if(modal!==m)return;const img=new Image();img.onerror=()=>toast("התמונה אינה נתמכת");img.onload=()=>{if(modal!==m)return;m.preview=r.result;m.file=f;renderModal()};img.src=r.result};
 r.readAsDataURL(f)
 }
 })
};

/* ================= v28: coach assistant — morning review (one row per task, small tabs, minimal tracking) + assistant settings (approved sketch 7 / 8) ================= */
const AS28D={mode:"twice",am:"07:00",pm:"19:30",days:[0,1,2,3,4,5],push:true,scan:{req:{on:true,h:12},msg:{on:true},idle:{on:true,d:5},nut:{on:true,d:3},prot:{on:true,d:3},plat:{on:true,w:3},pay:{on:true,d:3},plan:{on:true},wins:{on:true}}};
function as28(){const s=S.settings,a=s.asst28=s.asst28||{},d=AS28D;a.mode=a.mode||d.mode;a.am=a.am||d.am;a.pm=a.pm||d.pm;if(!Array.isArray(a.days))a.days=d.days.slice();if(a.push===undefined)a.push=d.push;a.scan=a.scan||{};for(const k in d.scan)a.scan[k]={...d.scan[k],...a.scan[k]};return a}
const CAT28={req:["בקשות","#E11D2E"],idle:["התמדה","#E11D2E"],nut:["תזונה","#F5B544"],pay:["תשלומים","#F5B544"],plan:["תוכנית","#B79CF5"],msg:["הודעות","#F4EDEE"],wins:["הצלחות","#4ADE80"]};
const SC28=[["req","בקשות שלא נענו","msg",["אחרי","h","שעות",1,72]],["idle","מתאמן לא התאמן","dumb",["אחרי","d","ימים",1,30]],["nut","לא מתעד ארוחות","food",["אחרי","d","ימים",1,14]],["prot","חסר חלבון","food",["ברצף של","d","ימים",1,14]],["plat","משקל תקוע","trend",["מעל","w","שבועות",1,12]],["pay","תשלום באיחור","card",["אחרי","d","ימים",0,30]],["plan","תוכנית שנגמרת","swap",null],["msg","הודעות שלא נקראו","msg",null],["wins","שיאים והצלחות","trophy",null]];
let tab28="all",sel28=null,usel28=false,done28=false,pend28=null;
const log28=()=>{const s=S.settings,td=dayISO();if(!s.attnLog28||s.attnLog28.day!==td)s.attnLog28={day:td,items:[]};return s.attnLog28};
function mark28(it){S.settings.attnDone=S.settings.attnDone||{};S.settings.attnDone[it.key]=Date.now();const L=log28();if(!L.items.some(x=>x.key===it.key))L.items.push({key:it.key,name:it.t.name,email:it.t.email,txt:it.txt,cat:it.cat});store.meta()}
function aitems28(){const a=as28().scan,out=[],dn=S.settings.attnDone||{},now=Date.now(),td=dayISO(),wk=Math.floor(now/(7*864e5));
 const add=o=>{if(!dn[o.key])out.push(o)};
 trainees.forEach(t=>{const d=trData(t),em=t.email,f=fname(t.name),ps=payState(t);
  if(a.pay.on){
   if(ps?.cls==="bad"&&ps.days>=a.pay.d)add({key:akey8(t,{kind:"pay"}),cat:"pay",t,lvl:"r",txt:"התשלום לא התקבל",age:`${ps.days} ימים`,why:[`התשלום החודשי לא התקבל כבר ${ps.days} ימים.`],tpl:`היי ${f}, רק תזכורת קטנה על התשלום של ${MON18[new Date().getMonth()]} 🙏 תודה!`,qa:{l:"שליחת תזכורת",i:"send"},alt:{l:"התקבל תשלום",act:"payQuick",arg:em}});
   else if(ps?.cls==="mid")add({key:`${em}|paymid|${t.payment.paidUntil}`,cat:"pay",t,lvl:"y",txt:"התשלום מתחדש בקרוב",age:ps.txt,why:["כדאי להזכיר מראש כדי שלא ייווצר חוב."],tpl:`היי ${f}, תזכורת קטנה: התשלום החודשי מתחדש ${ps.txt} 🙏`,qa:{l:"שליחת תזכורת",i:"send"}})}
  if(!d)return;
  const msgs=d.messages||[];
  if(a.req.on)msgs.filter(m=>m.kind==="req"&&now-new Date(m.date)<14*864e5).forEach(m=>{const menu=m.req?.type==="menu",late=now-new Date(m.date)>=a.req.h*36e5;
   add({key:"req|"+m.id,cat:"req",t,lvl:"r",late,when:m.date,txt:"בקשה: "+(m.req?.title||m.text||""),age:ago(m.date),quote:m.text||"",why:[late?`הבקשה ממתינה יותר מ-${a.req.h} שעות בלי מענה.`:"בקשה חדשה מהמתאמן."],go:(menu?"tr:":"bld:")+em,qa:{l:menu?"פתיחת התפריט":"עדכון תוכנית",i:menu?"food":"swap"}})});
  if(a.msg.on){const un=unreadOf(t);if(un){const lm=msgs.slice().sort((x,y)=>x.date<y.date?1:-1)[0];add({key:`${em}|msg|${lm?.date||""}`,cat:"msg",t,lvl:"y",when:lm?.date,txt:"הודעה חדשה",sub:lm?lastPreview(lm):"",quote:lm?lastPreview(lm):"",age:lm?ago(lm.date):"",why:[un>1?`${un} הודעות שלא נקראו.`:"הודעה שלא נקראה."],go:"chat:"+em,qa:{l:"תשובה בצ׳אט",i:"msg"}})}}
  const lw=(d.workouts||[])[0];
  if(a.idle.on&&lw){const idle=daysBetween(lw.date,new Date());if(idle>=a.idle.d)add({key:akey8(t,{kind:"idle"}),cat:"idle",t,lvl:idle>=7?"r":"y",txt:`לא התאמן ${idle} ימים`,age:`${idle} ימים`,why:[`האימון האחרון: ${hebDate(lw.date)}.`,`${weekCount(d.workouts||[])} אימונים השבוע.`],tpl:`היי ${f}, שמתי לב שלא התאמנת ${idle} ימים. הכל בסדר? אם השבוע עמוס, נתאים את האימונים.`,qa:{l:"שליחת הודעת בירור",i:"send"}})}
  const mls=d.meals||[];
  if(a.nut.on&&d.menu){const last=mls.filter(r=>(r.log||[]).length).map(r=>r.id).sort().pop(),days=last?daysBetween(last,td):null;
   if(days===null?t.traineeUid:days>=a.nut.d)add({key:`${em}|nut|${last||"none"}`,cat:"nut",t,lvl:days!==null&&days>=5?"r":"y",txt:days===null?"עוד לא תיעד ארוחות":`לא תיעד ארוחות ${days} ימים`,age:days===null?"":`${days} ימים`,why:["בלי תיעוד קשה לראות איפה אפשר לשפר."],tpl:`היי ${f}, שמתי לב שלא תיעדת ארוחות ${days===null?"עדיין":days+" ימים"}. אפשר לרשום רק קלוריות וחלבון, זה מספיק לי 🙏`,qa:{l:"שליחת תזכורת",i:"send"}})}
  const ptg=+d.menu?.protein||0;
  if(a.prot.on&&ptg){const N=a.prot.d,row=[];for(let i=1;i<=N;i++){const x=new Date();x.setDate(x.getDate()-i);const r=mls.find(y=>y.id===dayISO(x)),its=(r?.log||[]).flatMap(l=>l.items||[]).filter(y=>y.p!=null&&y.p!=="");if(!its.length)break;row.push(Math.round(its.reduce((s,y)=>s+(+y.p||0),0)))}
   if(row.length===N&&row.every(v=>v<ptg*.8)){const avg=Math.round(row.reduce((s,v)=>s+v,0)/N);add({key:`${em}|prot|${wk}`,cat:"nut",t,lvl:"y",txt:`חסר חלבון ${N} ימים ברצף`,age:`${N} ימים`,why:[`ממוצע ${avg} ג׳ ביום, מול יעד של ${ptg} ג׳.`],tpl:`היי ${f}, בימים האחרונים החלבון נמוך מהיעד (${ptg} ג׳). אפשר להוסיף מנה חלבונית לכל ארוחה.`,qa:{l:"שליחת טיפ חלבון",i:"send"}})}}
  const ws=d.weights||[];
  if(a.plat.on&&ws.length>1){const nw=ws[0],W=a.plat.w*7;if(daysBetween(nw.date,new Date())<=10&&ws.some(w=>daysBetween(w.date,nw.date)>=W)){const win=ws.filter(w=>daysBetween(w.date,nw.date)<=W).map(w=>+w.kg);
    if(Math.max(...win)-Math.min(...win)<=.6)add({key:`${em}|plat|${a.plat.w}|${wk}`,cat:"nut",t,lvl:"y",txt:`המשקל של ${f} תקוע`,age:`${a.plat.w} שבועות`,why:[`המשקל לא השתנה ${a.plat.w} שבועות (${nw.kg} ק״ג).`],go:"tr:"+em,qa:{l:"פתיחת המתאמן",i:"user"}})}}
  if(a.plan.on){const vu=d.plan?.validUntil;
   if(!d.plan)add({key:akey8(t,{kind:"plan"}),cat:"plan",t,lvl:"y",txt:"עוד אין תוכנית",age:"",why:["למתאמן עדיין אין תוכנית אימונים."],go:"bld:"+em,qa:{l:"בניית תוכנית",i:"swap"}});
   else if(vu){const x=daysBetween(td,vu);if(x<=3)add({key:akey8(t,{kind:"plan"}),cat:"plan",t,lvl:x<0?"r":"y",txt:x<0?"התוכנית הסתיימה":`התוכנית נגמרת בעוד ${x} ימים`,age:x<0?`${-x} ימים`:`${x} ימים`,why:["כדאי להכין את השלב הבא."],go:"bld:"+em,qa:{l:"עדכון תוכנית",i:"swap"}})}}});
 if(a.wins.on)wins16().forEach(x=>add({key:`${x.t.email}|win|${x.txt}|${x.date||""}`,cat:"wins",t:x.t,lvl:"g",when:x.date,txt:`${fname(x.t.name)}: ${x.txt}`,age:x.date?ago(x.date):"",why:["שווה לפרגן, זה משפר התמדה."],tpl:`כל הכבוד ${fname(x.t.name)}! ${x.txt} 💪`,qa:{l:"שליחת פרגון",i:"send"}}));
 const LV={r:0,y:1,g:2};return out.sort((x,y)=>LV[x.lvl]-LV[y.lvl]||(y.late?1:0)-(x.late?1:0)||((y.when||"")>(x.when||"")?1:-1))}
function nextCheck28(){const a=as28();if(a.mode==="manual")return"ידנית, רק כשלוחצים";const ts=(a.mode==="morning"?[a.am]:a.mode==="evening"?[a.pm]:[a.am,a.pm]).slice().sort(),now=new Date();
 for(let i=0;i<8;i++){const d=new Date(now);d.setDate(d.getDate()+i);if(!a.days.includes(d.getDay()))continue;for(const tm of ts){const[h,m]=tm.split(":").map(Number),x=new Date(d);x.setHours(h,m,0,0);if(x>now)return`${i===0?"היום":i===1?"מחר":"ביום "+DOW[x.getDay()]+"׳"} ${tm}`}}return"לא נקבעו ימים"}
function det28(it){const t=it.t,hasMsg=!!it.tpl;
 return`<div class="a28-d"><div class="a28-dh">${avatar(t,it.lvl==="r"?"r":"")}<div><b>${esc(it.txt)}</b><small>${esc(t.name)}${it.age?" · "+esc(it.age):""}</small></div></div>
 ${it.quote?`<blockquote class="a28-q">${esc(it.quote)}</blockquote>`:""}${(it.why||[]).map(w=>`<p class="a28-w">${esc(w)}</p>`).join("")}
 ${hasMsg?`<label class="a28-l">ההודעה (אפשר לערוך)<textarea id="a28Txt" class="field sm" rows="3">${esc(it.tpl)}</textarea></label>`:""}
 <div class="a28-act"><button class="btn" data-act="${hasMsg?"a28Chat":"a28Go"}" data-arg="${esc(it.key)}">${ic(it.qa.i)} ${esc(it.qa.l)}</button>${it.alt?`<button class="btn2" data-act="a28Alt" data-arg="${esc(it.key)}">${esc(it.alt.l)}</button>`:""}<button class="btn2" data-act="a28Done" data-arg="${esc(it.key)}">${ic("check")} ביצעתי</button></div>${hasMsg?`<p class="s12 m40 mt8">אחרי שליחת ההודעה בצ׳אט, המשימה מסומנת כבוצעה.</p>`:""}</div>`}
function card28(dk){const all=aitems28(),L=log28().items,tot=all.length+L.length,cnt=k=>all.filter(i=>i.cat===k).length;
 if(tab28!=="all"&&!cnt(tab28))tab28="all";const list=tab28==="all"?all:all.filter(i=>i.cat===tab28);
 if(dk&&(!usel28||!list.some(i=>i.key===sel28)))sel28=list[0]?.key||null;const cur=dk?list.find(i=>i.key===sel28):null;
 const tabs=`<div class="a28-tabs" role="tablist" aria-label="סינון לפי קטגוריה"><button role="tab" aria-selected="${tab28==="all"}" class="${tab28==="all"?"on":""}" data-act="a28Tab" data-arg="all">הכל<i>${all.length}</i></button>${Object.entries(CAT28).filter(([k])=>cnt(k)).map(([k,[n]])=>`<button role="tab" aria-selected="${tab28===k}" class="${tab28===k?"on":""}" data-act="a28Tab" data-arg="${k}">${n}<i>${cnt(k)}</i></button>`).join("")}</div>`;
 const rows=list.map(i=>`<button class="a28-r${dk&&i.key===sel28?" on":""}" data-act="a28Open" data-arg="${esc(i.key)}" aria-label="${esc(i.t.name)}: ${esc(i.txt)}">${avatar(i.t,i.lvl==="r"?"r":"")}<span class="a28-t"><b>${esc(i.txt)}</b><small${i.late?' class="late"':""}>${esc(i.t.name)}${i.late?" · לא נענתה":i.sub?" · "+esc(i.sub):""}</small></span>${i.age?`<time>${esc(i.age)}</time>`:""}<i class="a28-dot" style="background:${i.lvl==="r"?"#E11D2E":i.lvl==="y"?"#F5B544":"#4ADE80"}"></i><span class="a28-ch">${ic("left")}</span></button>`).join("");
 const dl=L.length?`<div class="a28-done"><button class="a28-dh2" data-act="a28More" aria-expanded="${done28}">${ic("check")}<span>בוצעו היום</span><b>${L.length}</b><span class="a28-ch">${ic(done28?"down":"left")}</span></button>${done28?L.map(x=>`<div class="a28-dr"><span>${esc(x.name)} · ${esc(x.txt)}</span><button class="mini" data-act="a28Undo" data-arg="${esc(x.key)}">ביטול</button></div>`).join(""):""}</div>`:"";
 const list2=`<div class="a28-l2">${rows||`<p class="s13 m40 p16">הכל במסלול. אין כרגע משהו שדורש טיפול.</p>`}${dl}</div>`;
 return`<div class="card c15-a a28"><div class="a28-top"><h3>דורש תשומת לב</h3><span class="a28-cnt">${tot?`בוצעו ${L.length} מתוך ${tot} היום`:""}</span><button class="a28-gear" data-act="go" data-arg="asst28" aria-label="הגדרות העוזר">${ic("dots")}</button></div>${tabs}
 ${dk?`<div class="a28-split">${list2}<div class="a28-pane">${cur?det28(cur):`<p class="s13 m40 p16">בחרו משימה מהרשימה.</p>`}</div></div>`:list2}
 <p class="a28-nx">הבדיקה הבאה: ${esc(nextCheck28())}</p></div>`}
attn15=card28;
const _rm28=renderModal;renderModal=function(){if(modal?.t!=="a28")return _rm28();const it=aitems28().find(x=>x.key===modal.key);if(!it){modal=null;return _rm28()}
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="פרטי המשימה">${det28(it)}<button class="ghost" data-act="close">סגירה</button></div></div>`};
const it28=k=>aitems28().find(x=>x.key===k);
Object.assign(A,{
 a28Tab(k){tab28=k;sel28=null;usel28=false;render()},
 a28Open(k){sel28=k;usel28=true;if(isDesk())render();else{modal={t:"a28",key:k};renderModal()}},
 a28More(){done28=!done28;render()},
 a28Done(k){const it=it28(k);if(!it)return;mark28(it);modal=null;sel28=null;usel28=false;render();toast("סומן כבוצע")},
 a28Undo(k){const s=S.settings;if(s.attnDone)delete s.attnDone[k];const L=log28();L.items=L.items.filter(x=>x.key!==k);store.meta();render()},
 a28Go(k){const it=it28(k);if(!it?.go)return;modal=null;go(it.go)},
 a28Alt(k){const it=it28(k);if(!it?.alt)return;modal=null;A[it.alt.act](it.alt.arg);mark28(it);toast("סומן כבוצע")},
 a28Chat(k){const it=it28(k);if(!it)return;const txt=(document.getElementById("a28Txt")?.value||it.tpl||"").trim();pend28={it};modal=null;chatPrefill18(it.t.email,txt)}});
const _c6s28=A.c6Send;A.c6Send=async function(){const txt=(document.getElementById("c6txt")?.value||"").trim(),p=pend28;const r=await _c6s28.apply(this,arguments);
 if(p&&txt&&role==="coach"&&curT()?.email===p.it.t.email){pend28=null;mark28(p.it);toast("נשלח, והמשימה סומנה כבוצעה")}return r};
/* --- settings: when to check and what to scan --- */
V.asst28=function(){const a=as28(),all=aitems28(),dk=isDesk();
 const MD=[["morning","כל בוקר","פעם ביום"],["twice","פעמיים ביום","בוקר וערב"],["evening","רק בערב","סיכום יום"],["manual","ידני בלבד","רק כשאני לוחץ ״בדוק עכשיו״"]];
 const opts=MD.map(([k,t,s])=>`<button class="a28-o${a.mode===k?" on":""}" role="radio" aria-checked="${a.mode===k}" data-act="a28Mode" data-arg="${k}"><i></i><span><b>${t}</b><small>${s}</small></span></button>`).join("");
 const tms=(a.mode==="evening"?[]:[["am","בדיקת בוקר"]]).concat(a.mode==="morning"?[]:[["pm","בדיקת ערב"]]);
 const when=a.mode==="manual"?"":`<div class="card a28-box">${tms.map(([k,l])=>`<label class="a28-tm"><span>${l}</span><input type="time" class="field sm" dir="ltr" data-in="a28t" data-k="${k}" value="${esc(a[k])}" aria-label="${l}"></label>`).join("")}<p class="s12 m40 mt12">ימים</p><div class="a28-days" role="group" aria-label="ימי בדיקה">${[0,1,2,3,4,5,6].map(i=>`<button class="${a.days.includes(i)?"on":""}" aria-pressed="${a.days.includes(i)}" data-act="a28Day" data-arg="${i}" aria-label="יום ${DOW[i]}׳">${DOW[i]}</button>`).join("")}</div></div>`;
 const sc=SC28.map(([k,n,i,cfg])=>{const on=a.scan[k].on;return`<div class="a28-sr${on?"":" off"}"><span class="a28-si">${ic(i)}</span><div class="a28-sn"><b>${n}</b>${cfg&&on?`<div class="a28-sl"><small>${cfg[0]}</small><span class="a28-st"><button data-act="a28Step" data-arg="${k}:${cfg[1]}:-1" aria-label="פחות"><svg class="i" viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><b>${a.scan[k][cfg[1]]} ${cfg[2]}</b><button data-act="a28Step" data-arg="${k}:${cfg[1]}:1" aria-label="יותר">${ic("plus")}</button></span></div>`:""}</div><button class="tgl${on?"":" off"}" role="switch" aria-checked="${on}" aria-label="${n}" data-act="a28Tg" data-arg="${k}"></button></div>`}).join("");
 const left=`<div class="card a28-box"><h3>מתי לבדוק</h3><div class="a28-os" role="radiogroup" aria-label="תדירות הבדיקה">${opts}</div></div>${when}`;
 const right=`<div class="card a28-box"><h3>מה לסרוק</h3><p class="s12 m40">העוזר בודק רק את מה שמסומן. התזונה נבדקת לפי קלוריות וחלבון.</p>${sc}</div>
 <div class="card a28-box"><div class="a28-sr"><div class="a28-sn"><b>התראה כשנמצא משהו דחוף</b><small>התראות לטלפון בשעות שבחרת יופעלו בשלב הבא</small></div><button class="tgl${a.push?"":" off"}" role="switch" aria-checked="${a.push}" aria-label="התראה על דברים דחופים" data-act="a28Push"></button></div></div>`;
 return`${dk?"":back("overview")}`+c4head("העוזר","מתי הוא בודק ומה הוא סורק",`<button class="btn2" data-act="a28Check">${ic("zap")} בדוק עכשיו</button>`)+`<p class="s13 m40 mt12">הבדיקה הבאה: ${esc(nextCheck28())} · כרגע נמצאו ${all.length} פריטים. הרשימה במסך הסקירה מתעדכנת בכל פתיחה של האפליקציה.</p><div class="${dk?"a28-g2":""}">${dk?`<div class="stack">${left}</div><div class="stack">${right}</div>`:left+right}</div>`};
WIDE.push("asst28");
IN.a28t=(v,el)=>{if(/^\d\d:\d\d$/.test(v)){as28()[el.dataset.k]=v;store.meta()}};
Object.assign(A,{
 a28Mode(k){as28().mode=k;store.meta();render()},
 a28Day(i){const a=as28(),n=+i;a.days=a.days.includes(n)?a.days.filter(x=>x!==n):a.days.concat(n).sort();store.meta();render()},
 a28Tg(k){const s=as28().scan[k];s.on=!s.on;store.meta();render()},
 a28Push(){const a=as28();a.push=!a.push;store.meta();render()},
 a28Step(v){const[k,f,d]=v.split(":"),c=SC28.find(x=>x[0]===k)[3],s=as28().scan[k];s[f]=Math.max(c[3],Math.min(c[4],(+s[f]||c[3])+(+d)));store.meta();render()},
 async a28Check(){toast("בודק…");await loadSummaries();toast(`נבדקו ${trainees.length} מתאמנים · נמצאו ${aitems28().length} פריטים`)}});
const _nav28=nav;nav=function(){const h=_nav28();return view==="asst28"?h.replace('<button class="" data-act="go" data-arg="overview">','<button class="on" data-act="go" data-arg="overview" aria-current="page">'):h};
const _me28=V.me;V.me=function(){const h=_me28();return role==="coach"?h+`<p class="gl">העוזר</p><div class="card"><button class="lr" data-act="go" data-arg="asst28"><span class="lr-i">${ic("zap")}</span><span>מתי לבדוק ומה לסרוק</span><span class="lr-v">${esc(({morning:"כל בוקר",twice:"פעמיים ביום",evening:"רק בערב",manual:"ידני"})[as28().mode])} <span class="m30">${ic("left")}</span></span></button></div>`:h};

/* ================= v29: "light" design · per-coach brand colour · overview widgets (auto order, sizes, hide/restore) · thinking assistant orb · rolling numbers · chart scrub ================= */
const BR29="#E11D2E",BR29P=["#E11D2E","#FF6A1A","#F2B705","#B7E33B","#2BD4A4","#2E9BFF","#7C5CFF","#FF4FA3","#F4F1EC"];
const RM29=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function okHex29(h){return /^#[0-9a-f]{6}$/i.test(String(h||""))}
function lum29(h){const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function rgba29(h,a){return`rgba(${parseInt(h.substr(1,2),16)},${parseInt(h.substr(3,2),16)},${parseInt(h.substr(5,2),16)},${a})`}
function brand29(){const h=role==="coach"?S.settings?.brand:S.coachBrand;return okHex29(h)?h:BR29}
/* every colour in the app follows one brand variable; the old CSS already reads --red */
function applyBrand29(){const h=brand29(),r=document.documentElement.style;
 r.setProperty("--red",h);r.setProperty("--red2",`color-mix(in oklab,${h} 88%,#000)`);r.setProperty("--redsoft",rgba29(h,.16));r.setProperty("--redline",rgba29(h,.35));r.setProperty("--brand",h);r.setProperty("--onbrand",lum29(h)>.45?"#111":"#fff");
 const m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#0b0204")}
/* charts and dials still print the original red as SVG attributes: point them at the brand */
function rebrandSvg29(root){if(brand29().toUpperCase()===BR29)return;
 root.querySelectorAll('[stroke="#E11D2E" i],[fill="#E11D2E" i],[stop-color="#E11D2E" i]').forEach(e=>{["stroke","fill","stop-color"].forEach(a=>{if((e.getAttribute(a)||"").toUpperCase()===BR29)e.style.setProperty(a,"var(--red)")})});
 root.querySelectorAll('[style*="E11D2E" i]').forEach(e=>{e.setAttribute("style",e.getAttribute("style").replace(/#E11D2E/gi,"var(--red)"))});
 root.querySelectorAll('stop[stop-color="#8a1020" i]').forEach(e=>e.style.setProperty("stop-color","color-mix(in oklab,var(--red) 55%,#000)"));
 root.querySelectorAll('[style*="225,29,46"]').forEach(e=>{e.setAttribute("style",e.getAttribute("style").replace(/rgba\(225,\s*29,\s*46,\s*([0-9.]+)\)/g,(m,x)=>`color-mix(in oklab,var(--red) ${Math.round(+x*100)}%,transparent)`))});
 root.querySelectorAll('stop[stop-color="#ffb3bc" i]').forEach(e=>e.style.setProperty("stop-color","color-mix(in oklab,var(--red) 35%,#fff)"))}

/* ---------- overview widgets ---------- */
const W29={
 attn:{t:"דורש תשומת לב",q:".c15-a",sizes:["m","l","w"],def:"w",score:()=>{try{return 100+items15().length}catch(e){return 100}}},
 inc:{t:"רווח החודש",q:".k15-row>.k15:nth-child(1)",sizes:["s","m"],def:"s",score:()=>50},
 act:{t:"מתאמנים פעילים",q:".k15-row>.k15:nth-child(2)",sizes:["s","m"],def:"s",score:()=>49},
 adh:{t:"עמידה ביעדים השבוע",q:".k15-row>.k15:nth-child(3)",sizes:["s","m"],def:"s",score:()=>48},
 year:{t:"לאורך השנה",q:".c15-c",sizes:["m","l","w"],def:"m",score:()=>40},
 wins:{t:"ניצחונות השבוע",q:".c15-w",sizes:["s","m","l"],def:"m",score:()=>30}};
const SZN29={s:"קטן",m:"בינוני",l:"גדול",w:"רחב"};
const SZI29={s:'<rect x="4" y="4" width="7" height="7" rx="1.5"/>',m:'<rect x="3" y="7" width="18" height="10" rx="1.5"/>',l:'<rect x="3" y="4" width="18" height="16" rx="1.5"/>',w:'<rect x="2" y="9" width="20" height="6" rx="1.5"/>'};
let edit29=false,think29Until=0,lastMetric29=null,rolled29=new Set();
function ov29(){S.settings.ov29=S.settings.ov29||{sizes:{},hidden:[]};const o=S.settings.ov29;o.sizes=o.sizes||{};o.hidden=o.hidden||[];return o}
function size29(id){const w=W29[id],s=ov29().sizes[id];return w.sizes.includes(s)?s:w.def}
function widgets29(){const app=document.getElementById("app"),wrap=app&&app.querySelector(".wrap.dk-wrap");if(!wrap||view!=="overview"||role!=="coach")return;
 const o=ov29(),grid=document.createElement("div");grid.className="w29g"+(edit29?" edit29":"");
 const found=Object.keys(W29).map(id=>({id,el:wrap.querySelector(W29[id].q),sc:W29[id].score()})).filter(x=>x.el);
 found.filter(x=>o.hidden.includes(x.id)).forEach(x=>x.el.remove());
 found.filter(x=>!o.hidden.includes(x.id)).sort((a,b)=>b.sc-a.sc).forEach(({id,el})=>{const s=size29(id);el.classList.add("w29");el.dataset.w29=id;el.dataset.s=s;
  const tb=document.createElement("div");tb.className="w29t";tb.setAttribute("role","group");tb.setAttribute("aria-label","גודל "+W29[id].t);
  tb.innerHTML=W29[id].sizes.map(z=>`<button data-act="w29Size" data-arg="${id}:${z}" aria-pressed="${z===s}" aria-label="${SZN29[z]}" title="${SZN29[z]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${SZI29[z]}</svg></button>`).join("")+`<button class="x29" data-act="w29Hide" data-arg="${id}" aria-label="הסתרת ${W29[id].t}" title="הסתרה מהלוח"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  el.appendChild(tb);grid.appendChild(el)});
 const row=wrap.querySelector(".k15-row"),g=wrap.querySelector(".c15-g");(row||g||wrap.lastChild).before(grid);[row,g].forEach(x=>x&&x.remove());
 const ha=wrap.querySelector(".c4-ha");if(ha&&!ha.querySelector(".w29-e"))ha.insertAdjacentHTML("afterbegin",`<button class="btn dk-add w29-e" data-act="w29Edit" aria-pressed="${edit29}">${edit29?"סיום עריכה":"התאמת גדלים"}</button>${o.hidden.length||Object.keys(o.sizes).length?`<button class="btn dk-add w29-e" data-act="w29Reset">סידור אוטומטי</button>`:""}`)}

/* ---------- the assistant orb: a sphere of dots; "thinks" (faster, breathing, scattered) while something changes ---------- */
const orbs29=new WeakSet();
function orb29(){const card=document.querySelector(".c15-a");if(!card||card.querySelector(".orb29"))return;
 const head=card.querySelector(".row")||card.firstElementChild;if(!head)return;
 const cv=document.createElement("canvas");cv.className="orb29";cv.width=144;cv.height=144;cv.setAttribute("aria-hidden","true");head.prepend(cv);run29(cv)}
function run29(cv){if(orbs29.has(cv))return;orbs29.add(cv);const c=cv.getContext("2d"),N=300,g=Math.PI*(3-Math.sqrt(5));
 const P=Array.from({length:N},(_,i)=>{const y=1-i/(N-1)*2,r=Math.sqrt(1-y*y),t=g*i;return{x:Math.cos(t)*r,y,z:Math.sin(t)*r,j:Math.random()*6.28}});
 let a=0,heat=0,last=performance.now();
 const frame=now=>{if(!document.body.contains(cv))return;const dt=Math.min(50,now-last);last=now;heat+=((now<think29Until?1:0)-heat)*Math.min(1,dt/240);
  a+=dt*(0.00018+heat*0.0016);const W=cv.width,H=cv.height,R=W*.36*(1+heat*.06*Math.sin(now/180)),b=brand29();c.clearRect(0,0,W,H);
  const sa=Math.sin(a),ca=Math.cos(a),st=Math.sin(.35),ct=Math.cos(.35);
  P.map(p=>{let x=p.x*ca-p.z*sa,z=p.x*sa+p.z*ca,y=p.y*ct-z*st;z=p.y*st+z*ct;const n=heat*.09*Math.sin(now/120+p.j);return{x:x*(1+n),y:y*(1+n),z}}).sort((m,n)=>m.z-n.z)
   .forEach(p=>{const d=(p.z+1)/2;c.globalAlpha=.12+d*.8;c.fillStyle=b;c.beginPath();c.arc(W/2+p.x*R,H/2+p.y*R,(.6+d*1.4)*(1+heat*.25),0,6.283);c.fill()});
  if(heat>.02){c.globalAlpha=heat*.5;c.strokeStyle=b;c.lineWidth=1.6;c.beginPath();const sw=(now/420)%(2*Math.PI);c.arc(W/2,H/2,R*1.15,sw,sw+1.2);c.stroke()}
  c.globalAlpha=1;if(!RM29)requestAnimationFrame(frame)};requestAnimationFrame(frame)}
function think29(ms=1400){think29Until=performance.now()+ms;document.querySelector(".c15-a")?.classList.add("think29");setTimeout(()=>document.querySelector(".c15-a")?.classList.remove("think29"),ms)}
["a28Check","a28Done","a28Undo","attnDone"].forEach(k=>{if(typeof A[k]==="function"){const f=A[k];A[k]=function(...x){think29();return f.apply(this,x)}}});

/* ---------- rolling numbers (once per value), chart scrub + redraw ---------- */
function roll29(){if(RM29)return;document.querySelectorAll(".k15-v").forEach(el=>{const txt=el.textContent,k=txt;if(rolled29.has(k))return;rolled29.add(k);
 const m=txt.match(/[\d,.]+/);if(!m)return;const to=parseFloat(m[0].replace(/,/g,""));if(!isFinite(to)||to<2)return;const pre=txt.slice(0,m.index),post=txt.slice(m.index+m[0].length),t0=performance.now();
 const step=t=>{const q=Math.min(1,(t-t0)/650),e=1-Math.pow(1-q,3);el.textContent=pre+Math.round(to*e).toLocaleString("en-US")+post;if(q<1)requestAnimationFrame(step);else el.textContent=txt};requestAnimationFrame(step)})}
function scrub29(){const card=document.querySelector(".c15-c"),svg=card&&card.querySelector("svg");if(!svg||svg.dataset.s29)return;svg.dataset.s29=1;
 const s=series15(ovMetric),vb=svg.viewBox.baseVal,W=480,n=s.length,X=i=>W-10-i*(W-20)/(n-1),fmt=v=>ovMetric==="rev"?"₪"+Math.round(v).toLocaleString("en-US"):String(v);
 card.style.position="relative";const tip=document.createElement("div");tip.className="tip29";tip.setAttribute("aria-live","polite");card.appendChild(tip);
 const pick=x=>{const r=svg.getBoundingClientRect(),vx=(x-r.left)/r.width*(vb.width||W);let i=Math.round((W-10-vx)/((W-20)/(n-1)));i=Math.max(0,Math.min(n-1,i));
  tip.textContent=`${s[i].l} · ${fmt(s[i].v)}`;const px=r.left-card.getBoundingClientRect().left+X(i)/(vb.width||W)*r.width;tip.style.left=Math.max(4,Math.min(card.clientWidth-tip.offsetWidth-4,px-tip.offsetWidth/2))+"px";tip.style.top=(r.top-card.getBoundingClientRect().top+6)+"px";tip.classList.add("on")};
 svg.addEventListener("pointermove",e=>pick(e.clientX));svg.addEventListener("pointerdown",e=>pick(e.clientX));svg.addEventListener("pointerleave",()=>tip.classList.remove("on"));
 if(lastMetric29!==null&&lastMetric29!==ovMetric&&!RM29)svg.classList.add("draw29");lastMetric29=ovMetric}

/* ---------- settings: hidden widgets + brand colour (shown at the top of Automations) ---------- */
function settings29(){const o=ov29(),cur=brand29();
 const hid=o.hidden.length?o.hidden.filter(id=>W29[id]).map(id=>`<div class="row" style="gap:10px;padding:8px 0;border-top:1px solid var(--line)"><b style="flex:1">${W29[id].t}</b><button class="mini" data-act="w29Show" data-arg="${id}">החזרה לסקירה</button></div>`).join(""):`<p class="s13 m40 mt8">כל הווידג׳טים מוצגים בסקירה. לחיצה על ✕ בפינת ווידג׳ט מסתירה אותו, והוא יופיע כאן.</p>`;
 return`<div class="card c4-p s29"><div class="row" style="gap:10px"><h3 style="flex:1">ווידג׳טים שהסתרת מהסקירה</h3>${o.hidden.length>1?`<button class="mini" data-act="w29Show" data-arg="all">החזרת הכל</button>`:""}</div>${hid}</div>
 <div class="card c4-p s29"><div class="row" style="gap:10px"><h3 style="flex:1">המיתוג שלך</h3></div><p class="s13 m40 mt4">הצבע שתבחר צובע את הלוח שלך ואת האפליקציה של כל המתאמנים שלך.</p>
 <div class="br29">${BR29P.map(c=>`<button data-act="br29" data-arg="${c}" style="background:${c}" aria-label="צבע ${c}" aria-pressed="${c.toUpperCase()===cur.toUpperCase()}"></button>`).join("")}<label class="br29c"><input type="color" id="br29c" value="${cur}" aria-label="צבע מותאם אישית"><span>צבע אחר</span></label></div></div>`}
const _auto29=V.auto;V.auto=function(){const h=_auto29.apply(this,arguments);if(!traineesLoaded)return h;return settings29()+h};

let pushT29=null;
function pushBrand29(c){clearTimeout(pushT29);pushT29=setTimeout(()=>{trainees.filter(t=>t.traineeUid).forEach(t=>store.sendToTrainee(t.traineeUid,"brand",{color:c}).catch(()=>{}))},800)}
Object.assign(A,{
 w29Size(a){const[id,z]=String(a).split(":");if(!W29[id])return;ov29().sizes[id]=z;store.meta();render()},
 w29Hide(id){if(!W29[id])return;const o=ov29();if(!o.hidden.includes(id))o.hidden.push(id);store.meta();render();toast(`״${W29[id].t}״ הוסר מהסקירה · אפשר להחזיר באוטומציות`)},
 w29Show(id){const o=ov29();o.hidden=id==="all"?[]:o.hidden.filter(h=>h!==id);store.meta();render();toast("הווידג׳ט חזר לסקירה")},
 w29Edit(){edit29=!edit29;render()},
 w29Reset(){const o=ov29();o.sizes={};o.hidden=[];store.meta();render();toast("הסקירה חזרה לסידור האוטומטי")},
 br29(c){if(!okHex29(c))return;S.settings.brand=c;store.meta();applyBrand29();render();pushBrand29(c)}});

const _r29=render;render=function(){applyBrand29();const r=_r29.apply(this,arguments);try{const app=document.getElementById("app");
 if(role==="coach"&&view==="overview"&&_dk){widgets29();orb29();roll29();scrub29()}
 if(app)rebrandSvg29(app);const bc=document.getElementById("br29c");if(bc&&!bc.dataset.b)bc.dataset.b=1,bc.addEventListener("change",e=>A.br29(e.target.value))}catch(e){console.error(e)}return r};

/* ================= v31: coach overview as in the approved sketch =================
   fixed top row (money · trainees · goals this month), the AI assistant under it, then the rest by priority.
   new widgets: messages, today in the calendar, payments, workouts by day. hold-to-send for "message to all". */
const mStart31=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(1);return d};
function adhMonth31(){const ms=mStart31(),now=new Date(),days=Math.max(1,Math.floor((now-ms)/864e5)+1),mk=dayISO().slice(0,7);
 let done=0,plan=0;const nut=[],wt=[];
 trainees.forEach(t=>{const d=trData(t);if(!d)return;
  done+=(d.workouts||[]).filter(w=>new Date(w.date)>=ms).length;plan+=plannedDays(d.plan)*days/7;
  if(d.menu){const ids=[...Array(days)].map((_,i)=>{const x=new Date(ms);x.setDate(ms.getDate()+i);return dayISO(x)});nut.push(ids.filter(id=>(d.meals||[]).some(r=>r.id===id&&(r.log||[]).length)).length/days)}
  if(t.traineeUid)wt.push((d.weights||[]).some(w=>String(w.date||"").slice(0,7)===mk)?1:0)});
 const pc=v=>v===null||!isFinite(v)?null:Math.min(100,Math.round(100*v)),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return{w:plan>=1?pc(done/plan):null,n:pc(av(nut)),k:pc(av(wt))}}
function adhCard31(){const a=adhMonth31(),rg=(v,c,n)=>`<div class="k15-r"><div class="k15-rc">${ring15((v||0)/100,c)}<b>${v===null?"—":v+"%"}</b></div><span>${n}</span></div>`;
 return`<div class="card k15 k31-adh"><span class="s13 m40">עמידה ביעדים החודש</span><div class="k15-rs">${rg(a.w,"#E11D2E","אימונים")}${rg(a.n,"#F4EDEE","תזונה")}${rg(a.k,"#9AA0AA","שקילות")}</div></div>`}
function msgCard31(){const L=trainees.map(t=>({t,n:unreadOf(t),m:(trData(t)?.messages||[]).filter(m=>m.from!=="coach").sort((a,b)=>a.date<b.date?-1:1)}))
  .filter(x=>x.n).map(x=>({...x,first:x.m.slice(-x.n)[0]})).sort((a,b)=>(a.first?.date||"")<(b.first?.date||"")?-1:1),tot=L.reduce((s,x)=>s+x.n,0);
 return`<div class="card w31 w31-msg"><div class="row"><h3 style="flex:1">הודעות</h3>${tot?`<span class="chip15 dn">${tot}</span>`:""}</div>
 ${tot?`<button class="w31-big" data-act="go" data-arg="messages"><b class="k15-v">${tot}</b><span class="s13 m40">בלי מענה</span></button>${L.slice(0,2).map(x=>`<button class="w31-r" data-act="go" data-arg="chat:${esc(x.t.email)}">${avatar(x.t,"r")}<span><b>${esc(x.t.name)}</b><small>${esc(lastPreview(x.m[x.m.length-1]))}</small></span>${x.first?`<time>${convoTime(x.first.date)}</time>`:""}</button>`).join("")}`
 :`<p class="s13 m40 mt8">כל ההודעות נענו.</p><button class="mini mt8" data-act="go" data-arg="messages">להודעות</button>`}</div>`}
function calCard31(){const now=new Date(),ev=evOn19(now),next=ev.filter(e=>new Date(e.start).getTime()+((+e.dur||0)*6e4)>=now.getTime());
 const row=e=>{const t=trainees.find(x=>x.email===e.email),tm=new Date(e.start).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"});
  return`<button class="w31-r" data-act="go" data-arg="calendar"><span class="w31-tm" dir="ltr">${tm}</span><span><b>${esc(e.src==="g"?(e.title||e.summary||"אירוע"):(TY19[e.type]||"פגישה"))}</b><small>${esc(t?t.name:(e.where||""))}</small></span></button>`};
 return`<div class="card w31 w31-cal"><div class="row"><h3 style="flex:1">היום ביומן</h3>${ev.length?`<span class="chip15 up">${ev.length}</span>`:""}</div>
 ${next.length?next.slice(0,2).map(row).join("")+(next.length>2?`<button class="r15-more" data-act="go" data-arg="calendar">ועוד ${next.length-2} ${ic("left")}</button>`:"")
  :`<p class="s13 m40 mt8">${ev.length?"כל הפגישות של היום מאחוריך.":"אין פגישות היום."}</p><button class="mini mt8" data-act="go" data-arg="calendar">ליומן</button>`}</div>`}
function payCard31(){const L=trainees.map(t=>({t,s:payState(t)})).filter(x=>x.s?.cls==="bad"),sum=L.reduce((a,x)=>a+(+x.t.payment?.amount||0),0);
 return`<div class="card w31 w31-pay"><div class="row"><h3 style="flex:1">תשלומים</h3>${L.length?`<span class="chip15 dn">${L.length}</span>`:""}</div>
 ${L.length?`<button class="w31-big" data-act="go" data-arg="payments"><b class="k15-v">${nis(sum)}</b><span class="s13 m40">באיחור</span></button>${L.slice(0,2).map(x=>`<button class="w31-r" data-act="go" data-arg="tr:${esc(x.t.email)}">${avatar(x.t,"r")}<span><b>${esc(x.t.name)}</b><small>${esc(x.s.txt||"")}</small></span></button>`).join("")}`
 :`<p class="s13 m40 mt8">אין תשלומים באיחור.</p><button class="mini mt8" data-act="go" data-arg="payments">לתשלומים</button>`}</div>`}
function wkdCard31(){const ws=weekStart(),c=[0,0,0,0,0,0,0];
 trainees.forEach(t=>(trData(t)?.workouts||[]).forEach(w=>{const d=new Date(w.date);if(d>=ws)c[d.getDay()]++}));
 const mx=Math.max(1,...c),td=new Date().getDay(),tot=c.reduce((a,b)=>a+b,0);
 return`<div class="card w31 w31-wkd"><div class="row"><h3 style="flex:1">אימונים לפי יום</h3><span class="s12 m40">${tot} השבוע</span></div>
 <div class="w31-bars" role="img" aria-label="אימונים השבוע לפי יום: ${c.map((n,i)=>DOW[i]+"׳ "+n).join(", ")}">${c.map((n,i)=>`<div class="w31-b${i===td?" t":""}${i>td?" f":""}"><span class="w31-bn">${n||""}</span><i style="height:${Math.round(8+88*n/mx)}%"></i><small>${DOW[i]}׳</small></div>`).join("")}</div></div>`}

/* the assistant card: sketch title, "check now", swipe a task left to mark it done (touch) */
let all31=false;
function cap31(h,dk){const lim=dk?6:4,parts=h.split('<button class="a28-r');if(parts.length-1<=lim)return h;
 const head=parts[0],rows=parts.slice(1),last=rows[rows.length-1],e=last.indexOf('</button>',last.indexOf('a28-ch'));
 const tail=last.slice(e+'</button>'.length);rows[rows.length-1]=last.slice(0,e+'</button>'.length);
 const keep=all31?rows:rows.slice(0,lim),btn=`<button class="r15-more" data-act="all31">${all31?"הצג פחות":`כל המשימות · ${rows.length} ${ic("left")}`}</button>`;
 return head+keep.map(r=>'<button class="a28-r'+r).join("")+btn+tail}
A.all31=function(){all31=!all31;render()};
const _card31=card28;card28=function(dk){return cap31(_card31(dk),dk).replace('<div class="a28-top"><h3>דורש תשומת לב</h3>',`<div class="a28-top"><h3>עוזר AI · המשימות להיום</h3>`)
 .replace('<button class="a28-gear"',`<button class="mini a31-chk" data-act="a28Check">בדיקה עכשיו</button><button class="a28-gear"`)
 .replace('<div class="a28-l2">',`<div class="a28-l2">${dk?"":`<p class="a31-hint">החליקו משימה שמאלה כדי לסמן ביצוע</p>`}`)};
attn15=card28;
Object.assign(W29,{
 inc:{...W29.inc,t:"הכנסה החודש",pin:1,score:()=>1003},
 act:{...W29.act,pin:1,score:()=>1002},
 adh:{t:"עמידה ביעדים החודש",q:".k31-adh",sizes:["s","m"],def:"s",pin:1,score:()=>1001},
 attn:{...W29.attn,t:"עוזר AI · המשימות להיום",sizes:["m","l","w"],def:"w",score:()=>900},
 msg:{t:"הודעות",q:".w31-msg",sizes:["s","m"],def:"s",score:()=>{const u=unreadTotal();return u?80+Math.min(9,u):22}},
 cal:{t:"היום ביומן",q:".w31-cal",sizes:["s","m"],def:"s",score:()=>evOn19(new Date()).length?78:18},
 pay:{t:"תשלומים",q:".w31-pay",sizes:["s","m"],def:"s",score:()=>trainees.some(t=>payState(t)?.cls==="bad")?76:16},
 year:{...W29.year,score:()=>40},
 wins:{...W29.wins,score:()=>30},
 wkd:{t:"אימונים לפי יום",q:".w31-wkd",sizes:["s","m"],def:"s",score:()=>24}});
const _ov31=V.overview;V.overview=function(){const h=_ov31.apply(this,arguments);if(!traineesLoaded||role!=="coach")return h;
 const act=trainees.filter(t=>t.traineeUid).length;
 let o=h.replace(/(<header class="c4-h"><div><p class="s13 m40">)([^<]*)(<\/p>)/,`$1$2 · ${act} מתאמנים פעילים$3`)
  .replace('<div class="c4-ha">',`<div class="c4-ha"><button class="btn2 dk-add b31" data-act="bcOpen">${ic("send")} הודעה לכולם</button>`);
 const k=o.indexOf('<div class="card k15"><span class="s13 m40">עמידה ביעדים השבוע</span>');
 if(k>=0){const e=o.indexOf('</div></div></div>',k);if(e>0)o=o.slice(0,k)+adhCard31()+o.slice(e+'</div></div></div>'.length)}
 return o+`<div class="w31-more">${msgCard31()}${calCard31()}${payCard31()}${wkdCard31()}</div>`};
widgets29=function(){const app=document.getElementById("app"),wrap=app&&app.querySelector(".wrap.dk-wrap");if(!wrap||view!=="overview"||role!=="coach")return;
 const o=ov29();o.hidden=o.hidden.filter(id=>W29[id]&&!W29[id].pin);const grid=document.createElement("div");grid.className="w29g"+(edit29?" edit29":"");
 const found=Object.keys(W29).map(id=>({id,el:wrap.querySelector(W29[id].q),sc:W29[id].score()})).filter(x=>x.el);
 found.filter(x=>o.hidden.includes(x.id)).forEach(x=>x.el.remove());
 found.filter(x=>!o.hidden.includes(x.id)).sort((a,b)=>b.sc-a.sc).forEach(({id,el})=>{const s=size29(id);el.classList.add("w29");el.dataset.w29=id;el.dataset.s=s;
  const tb=document.createElement("div");tb.className="w29t";tb.setAttribute("role","group");tb.setAttribute("aria-label","גודל "+W29[id].t);
  tb.innerHTML=W29[id].sizes.map(z=>`<button data-act="w29Size" data-arg="${id}:${z}" aria-pressed="${z===s}" aria-label="${SZN29[z]}" title="${SZN29[z]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${SZI29[z]}</svg></button>`).join("")+(W29[id].pin?"":`<button class="x29" data-act="w29Hide" data-arg="${id}" aria-label="הסתרת ${W29[id].t}" title="הסתרה מהלוח"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`);
  el.appendChild(tb);grid.appendChild(el)});
 const row=wrap.querySelector(".k15-row"),g=wrap.querySelector(".c15-g"),more=wrap.querySelector(".w31-more");(row||g||wrap.lastChild).before(grid);[row,g,more].forEach(x=>x&&x.remove());
 const ha=wrap.querySelector(".c4-ha");if(ha&&!ha.querySelector(".w29-e"))ha.insertAdjacentHTML("afterbegin",`<button class="btn dk-add w29-e" data-act="w29Edit" aria-pressed="${edit29}">${edit29?"סיום עריכה":"התאמת גדלים"}</button>${o.hidden.length||Object.keys(o.sizes).length?`<button class="btn dk-add w29-e" data-act="w29Reset">סידור אוטומטי</button>`:""}`)};

/* undo toast */
function undo31(txt,fn){let e=document.getElementById("undo31");if(!e){e=document.createElement("div");e.id="undo31";e.setAttribute("role","status");document.body.appendChild(e)}
 e.innerHTML=`<span>${esc(txt)}</span><button type="button">ביטול</button>`;e.classList.add("on");e.querySelector("button").onclick=()=>{e.classList.remove("on");fn()};
 clearTimeout(undo31.t);undo31.t=setTimeout(()=>e.classList.remove("on"),4500)}
const _done31=A.a28Done;A.a28Done=function(k){const r=_done31.apply(this,arguments);document.getElementById("toast")?.classList.remove("on");undo31("סומן כבוצע",()=>A.a28Undo(k));return r};
/* swipe a task row left (touch only) */
document.addEventListener("pointerdown",ev=>{const r=ev.target.closest(".a28-r");if(!r||(ev.pointerType!=="touch"&&!r.classList.contains("a31-r"))||ev.button>0)return;
 const x0=ev.clientX,y0=ev.clientY,key=r.dataset.arg;let dx=0,on=false,dead=false;
 const mv=e=>{if(e.pointerId!==ev.pointerId||dead)return;const ddx=e.clientX-x0,ddy=e.clientY-y0;
  if(!on){if(Math.abs(ddy)>10&&Math.abs(ddy)>Math.abs(ddx)){dead=true;return}if(Math.abs(ddx)<10)return;on=true;r.classList.add("sw31")}
  dx=Math.min(0,ddx);const W=r.offsetWidth;r.style.transform=`translateX(${dx>-W*.45?dx:-W*.45+(dx+W*.45)*.3}px)`;r.style.setProperty("--sw",Math.min(1,-dx/(W*.35)));r.parentElement.style.setProperty("--sw",Math.min(1,-dx/(W*.35)))};
 const up=e=>{if(e.pointerId!==ev.pointerId)return;removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);
  if(!on)return;const W=r.offsetWidth,ok=e.type==="pointerup"&&-dx>W*.3;r.addEventListener("click",x=>{x.stopPropagation();x.preventDefault()},{capture:true,once:true});
  if(ok&&!RM29){r.style.transition="transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s";r.style.transform=`translateX(${-W}px)`;r.style.opacity="0";setTimeout(()=>A.a28Done(key),200)}
  else if(ok)A.a28Done(key);else{r.style.transition="transform .3s cubic-bezier(.2,.8,.2,1)";r.style.transform="";setTimeout(()=>{r.style.transition="";r.classList.remove("sw31")},300)}};
 addEventListener("pointermove",mv,{passive:true});addEventListener("pointerup",up);addEventListener("pointercancel",up)});

/* hold to send: buttons marked data-hold fire only after a 1 s press (mouse/touch); keyboard still works */
let held31=null;
addEventListener("click",e=>{const b=e.target.closest("[data-hold]");if(!b)return;if(e.detail===0||held31===b){held31=null;return}e.stopImmediatePropagation();e.preventDefault();
 b.classList.add("nudge31");setTimeout(()=>b.classList.remove("nudge31"),400)},true);
document.addEventListener("pointerdown",ev=>{const b=ev.target.closest("[data-hold]");if(!b||ev.button>0)return;b.classList.add("hold31");
 const t=setTimeout(()=>{b.classList.remove("hold31");held31=b;try{navigator.vibrate?.(20)}catch(e){}b.click()},1000);
 const stop=()=>{clearTimeout(t);b.classList.remove("hold31");removeEventListener("pointerup",stop);removeEventListener("pointercancel",stop);b.removeEventListener("pointerleave",stop)};
 addEventListener("pointerup",stop);addEventListener("pointercancel",stop);b.addEventListener("pointerleave",stop)});
const _rm31=renderModal;renderModal=function(){const r=_rm31.apply(this,arguments);const b=mroot.querySelector('[data-act="broadcast"]');
 if(b&&!b.dataset.hold){b.dataset.hold="1";b.innerHTML=`<span class="hold31-f" aria-hidden="true"></span>${b.innerHTML.replace("שלח ל-","החזיקו לשליחה ל-")}`;b.setAttribute("aria-label",b.textContent.trim()+" (החזקה של שנייה)")}return r};

/* settings: the automations screen is "settings and automations" (brand colour + hidden widgets at its top) */
const _nav31=nav;nav=function(){return _nav31().replace("<span>אוטומציות</span>","<span>הגדרות ואוטומציות</span>")};
const _auto31=V.auto;V.auto=function(){let h=_auto31.apply(this,arguments).replace("<h1>אוטומציות</h1>","<h1>הגדרות ואוטומציות</h1>");if(!traineesLoaded)return h;
 const st=settings29();if(h.startsWith(st)){h=h.slice(st.length);const e=h.indexOf("</header>");
  const as=`<div class="card c4-p s29"><button class="lr" data-act="go" data-arg="asst28"><span class="lr-i">${ic("zap")}</span><span><b>העוזר</b><small class="s12 m40" style="display:block">מתי לבדוק ומה לבדוק</small></span><span class="lr-v">${esc(({morning:"כל בוקר",twice:"פעמיים ביום",evening:"רק בערב",manual:"ידני"})[as28().mode]||"")} <span class="m30">${ic("left")}</span></span></button></div>`;
  const blk=`<div class="s31">${as}${st}</div><h2 class="gl s31-h">אוטומציות</h2>`;h=e<0?blk+h:h.slice(0,e+9)+blk+h.slice(e+9)}return h};
const _me31=V.me;V.me=function(){const h=_me31();return role==="coach"?h.replace("<b>אוטומציות</b>","<b>הגדרות ואוטומציות</b>"):h};
A.w29Hide=function(id){if(!W29[id]||W29[id].pin)return;const o=ov29();if(!o.hidden.includes(id))o.hidden.push(id);store.meta();render();undo31(`״${W29[id].t}״ הוסר מהסקירה · אפשר להחזיר בהגדרות`,()=>A.w29Show(id))};

/* ================= v32: trainee profile as in the sketch (coach) =================
   quick actions, weight chart you can scrub, records, current plan, payment and documents; avatar flies from card to profile */
function wChart32(ws){const L=ws.slice(0,24).slice().reverse();if(L.length<2)return"";const W=480,H=120,mn=Math.min(...L.map(w=>+w.kg)),mx=Math.max(...L.map(w=>+w.kg)),pad=Math.max(.5,(mx-mn)*.15);
 const X=i=>10+i*(W-20)/(L.length-1),Y=v=>H-8-((v-(mn-pad))/((mx+pad)-(mn-pad)))*(H-16),pts=L.map((w,i)=>({x:X(i),y:Y(+w.kg)}));const c=curve15(pts),e=pts[pts.length-1];
 return`<div class="wc32" data-w32='${esc(JSON.stringify(L.map(w=>[hebDate(w.date),+w.kg])))}'><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="גרף משקל, ${L.length} מדידות"><defs><linearGradient id="g32" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E11D2E" stop-opacity=".22"/><stop offset="1" stop-color="#E11D2E" stop-opacity="0"/></linearGradient></defs><path d="${c} L${e.x},${H} L${pts[0].x},${H} Z" fill="url(#g32)"/><path d="${c}" fill="none" stroke="#E11D2E" stroke-width="2.5" stroke-linecap="round"/><circle class="wc32-d" cx="${e.x}" cy="${e.y}" r="5" fill="#fff" stroke="#E11D2E" stroke-width="2.5"/></svg><div class="tip29 wc32-t" aria-live="polite"></div><p class="s12 m40">גררו על הגרף כדי לראות כל מדידה</p></div>`}
function end32(h,a){const re=/<div\b|<\/div>/g;re.lastIndex=a;let d=0,m;while((m=re.exec(h))){d+=m[0]==="</div>"?-1:1;if(!d)return m.index+6}return -1}
function best32(ws){const b={};ws.forEach(w=>(w.exercises||[]).forEach(e=>(e.sets||[]).forEach(s=>{const v=+s.weight;if(s.bodyweight||!v)return;if(!b[e.name]||v>b[e.name].v)b[e.name]={n:e.name,v,date:w.date}})));
 return Object.values(b).sort((a,b)=>a.date<b.date?1:-1)}
const _tOv32=tOv;tOv=function(t){let h=_tOv32(t);const d=tv.data||{},ws=d.weights||[],p=d.plan;
 const acts=`<div class="a32"><button class="btn2" data-act="ttab" data-arg="chat">${ic("msg")} הודעה</button><button class="btn2" data-act="ttab" data-arg="plan">${ic("dumb")} תוכנית</button><button class="btn2" data-act="m32" data-arg="${esc(t.email)}">${ic("cal")} שיחת מעקב</button></div>`;
 const w1=ws[0],w0=ws.find(w=>dayKey(w.date)<weekStart().getTime());
 const wCard=`<div class="card c4-p"><h3>משקל</h3>${w1?`<div class="row" style="align-items:baseline;gap:8px;margin-top:4px"><b class="c15-big">${KILO(w1.kg)}</b>${w0&&w0!==w1?`<span class="chip15 ${w1.kg<=w0.kg?"up":"dn"}"><bdi>${w1.kg-w0.kg>0?"+":""}${Math.round((w1.kg-w0.kg)*10)/10}</bdi> השבוע</span>`:""}</div>`:""}${wChart32(ws)}${ws.slice(0,6).map(w=>`<div class="crm-kv"><span>${hebDate(w.date)}</span><b>${KILO(w.kg)}</b></div>`).join("")||`<p class="s13 m40">אין שקילות.</p>`}</div>`;
 {const a=h.indexOf('<div class="card c4-p"><h3>משקל</h3>');if(a>=0){const b=end32(h,a);if(b>a)h=h.slice(0,a)+wCard+h.slice(b)}}
 const bs=best32(d.workouts||[]).slice(0,3);
 const rec=`<div class="card c4-p"><h3>שיאים</h3>${bs.map(x=>`<div class="pr32"><span class="pr32-i">★</span><div><b>${esc(x.n)}</b><small>${ago(x.date)}</small></div><b class="pr32-v"><bdi>${x.v}</bdi> ק״ג</b></div>`).join("")||`<p class="s13 m40">עוד אין שיאים מתועדים.</p>`}</div>`;
 let plc=`<div class="card c4-p"><h3>תוכנית נוכחית</h3><p class="s13 m40 mt8">עוד אין תוכנית.</p><button class="mini mt8" data-act="ttab" data-arg="plan">בניית תוכנית</button></div>`;
 if(p&&p.cycle&&p.workouts){const st=p.created||p.updated,wk=st?Math.max(1,Math.ceil((Date.now()-new Date(st))/(7*864e5))):null,tot=p.validUntil&&st?Math.max(1,Math.round((new Date(p.validUntil)-new Date(st))/(7*864e5))):null;
  plc=`<div class="card c4-p"><div class="row"><h3 style="flex:1">תוכנית נוכחית</h3>${wk?`<span class="s12 m40">שבוע ${wk}${tot?` מתוך ${tot}`:""}</span>`:""}</div>${p.cycle.map(k=>p.workouts[k]).filter(Boolean).map(w=>`<button class="pl32" data-act="ttab" data-arg="plan"><span class="pl32-l">${esc(w.letter||"")}</span><span><b>אימון ${esc(w.letter||"")} · ${esc(w.name||"")}</b><small>${(w.exercises||[]).length} תרגילים</small></span></button>`).join("")}</div>`}
 const ps=payState(t),amt=+t.payment?.amount||0;docsBox(t);const dc=tdocs[t.email];
 const pay=`<div class="card c4-p"><h3>תשלום ומסמכים</h3><div class="crm-kv"><span>${amt?nis(amt)+" לחודש":"לא נקבע מחיר"}</span><b class="${ps?.cls==="bad"?"pay32-bad":ps?.cls==="ok"?"pay32-ok":""}">${esc(ps?.txt||"—")}</b></div>${dc&&!dc.err?`<div class="crm-kv"><span>מסמכים</span><b>${(dc.signs||[]).length}/${(dc.list||[]).length} נחתמו</b></div>`:""}<button class="mini mt8" data-act="ttab" data-arg="chat">לתשלום ולמסמכים</button></div>`;
 const k=h.indexOf('<div class="c4-ovg mt12">');if(k>=0)h=h.slice(0,k)+acts+h.slice(k);
 return h+`<div class="g32 mt12">${rec}${plc}${pay}</div>`};
A.m32=function(em){go("calendar");setTimeout(()=>{A.cal19New();if(modal&&modal.t==="m19"){modal.email=em;modal.type="chk";renderModal()}},60)};
/* weight chart scrub */
document.addEventListener("pointermove",e=>{const b=e.target.closest?.(".wc32 svg");if(!b)return;sc32(b,e.clientX)});
document.addEventListener("pointerdown",e=>{const b=e.target.closest?.(".wc32 svg");if(b)sc32(b,e.clientX)});
document.addEventListener("pointerout",e=>{const b=e.target.closest?.(".wc32 svg");if(b&&!b.contains(e.relatedTarget))b.parentElement.querySelector(".wc32-t")?.classList.remove("on")});
function sc32(svg,x){const box=svg.parentElement,L=JSON.parse(box.dataset.w32||"[]");if(L.length<2)return;const r=svg.getBoundingClientRect(),vx=(x-r.left)/r.width*480;
 const i=Math.max(0,Math.min(L.length-1,Math.round((vx-10)/((480-20)/(L.length-1))))),tip=box.querySelector(".wc32-t");tip.textContent=`${L[i][0]} · ${L[i][1]} ק״ג`;
 const px=r.left-box.getBoundingClientRect().left+(10+i*(460/(L.length-1)))/480*r.width;box.style.position="relative";tip.style.left=Math.max(4,Math.min(box.clientWidth-tip.offsetWidth-4,px-tip.offsetWidth/2))+"px";tip.style.top="0px";tip.classList.add("on")}
/* card → profile: the avatar travels (View Transitions where supported) */
const _go32=A.go;A.go=function(arg,el){if(typeof arg!=="string"||!arg.startsWith("tr:")||role!=="coach"||RM29||!document.startViewTransition||!el)return _go32.apply(this,arguments);
 const av=el.querySelector?.(".av")||el.closest?.(".card,.crm-row,button")?.querySelector(".av");if(!av)return _go32.apply(this,arguments);
 av.style.viewTransitionName="av32";const self=this,args=arguments;
 try{const vt=document.startViewTransition(()=>{av.style.viewTransitionName="";_go32.apply(self,args);const t=document.querySelector(".c4-h .av,.wrap .av");if(t)t.style.viewTransitionName="av32"});
  vt.finished.catch(()=>{}).finally(()=>document.querySelectorAll('[style*="av32"]').forEach(x=>x.style.viewTransitionName=""));vt.ready.catch(()=>{});vt.updateCallbackDone.catch(()=>{})}catch(e){av.style.viewTransitionName="";_go32.apply(this,arguments)}};

/* ================= v33: the AI assistant card exactly as in the sketch =================
   orb on the side, 4 tasks with a tag, swipe left to mark done, "check now" + "all tasks" (opens the full view with tabs). */
let full31=false;
const TAG31={r:["דחוף","u"],y:["היום","t"],g:["לפרגן","g"]};
function note31(){const l=as28().last31;if(l&&dayISO(new Date(l))===dayISO())return`נבדק היום ב־${new Date(l).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})}`;return`הבדיקה הבאה: ${nextCheck28()}`}
function compact31(dk){const all=aitems28(),top=all.slice(0,4);
 const rows=top.map(i=>{const[tg,tc]=TAG31[i.lvl]||TAG31.y;return`<div class="a31-sw"><div class="a31-bg" aria-hidden="true">${ic("check")} ביצעתי</div><button class="a28-r a31-r" data-act="a31Open" data-arg="${esc(i.key)}" aria-label="${esc(i.t.name)}: ${esc(i.txt)}">${avatar(i.t)}<span class="a31-t"><b>${esc(i.t.name)}</b><small>${esc(i.txt)}</small></span><span class="tag31 t31-${tc}">${tg}</span></button></div>`}).join("");
 return`<div class="card c15-a a28 a31"><div class="a31-h"><h3>עוזר AI · המשימות להיום</h3>${all.length?`<span class="cnt31">${all.length}</span>`:""}<button class="a28-gear" data-act="go" data-arg="asst28" aria-label="הגדרות העוזר">${ic("dots")}</button></div>
 <div class="a31-ai">${dk?`<div class="a31-orbw"><canvas class="orb29 a31-orb" width="380" height="380" aria-hidden="true"></canvas><span class="a31-st">${esc(note31())}</span></div>`:""}<div class="a31-col">
 ${top.length?`<p class="a31-hint">החליקו משימה שמאלה כדי לסמן ביצוע</p>`:""}<div class="a31-rows">${rows||`<p class="s13 m40 p16">הכל במסלול. אין כרגע משהו שדורש טיפול.</p>`}</div>
 <div class="a31-btns"><button class="btn a31-run" data-act="a28Check"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>בדיקה עכשיו</button><button class="btn2 a31-all" data-act="full31" data-arg="1">כל המשימות${all.length>4?` · ${all.length}`:""}</button></div>
 ${dk?"":`<p class="a31-st2">${esc(note31())}</p>`}</div></div></div>`}
const _card33=card28;card28=function(dk){if(!full31)return compact31(dk);
 return _card33(dk).replace('<button class="mini a31-chk"',`<button class="mini" data-act="full31" data-arg="0">תצוגה מקוצרת</button><button class="mini a31-chk"`)};
attn15=card28;
A.full31=function(v){full31=v==="1";all31=false;render()};
A.a31Open=function(k){modal={t:"a28",key:k};renderModal()};
const _chk33=A.a28Check;A.a28Check=async function(){const st=document.querySelector(".a31-st");if(st)st.textContent="בודק את המתאמנים…";
 const r=await _chk33.apply(this,arguments);as28().last31=new Date().toISOString();store.meta();render();return r};
/* the sketch's orb: 420 dots, a bit larger */
const orbs33=new WeakSet();
function run33(cv){if(orbs33.has(cv))return;orbs33.add(cv);const c=cv.getContext("2d"),N=420,g=Math.PI*(3-Math.sqrt(5));
 const P=Array.from({length:N},(_,i)=>{const y=1-i/(N-1)*2,r=Math.sqrt(1-y*y),t=g*i;return{x:Math.cos(t)*r,y,z:Math.sin(t)*r,j:Math.random()*6.28}});
 let a=0,heat=0,last=performance.now();
 const frame=now=>{if(!document.body.contains(cv))return;const dt=Math.min(50,now-last);last=now;heat+=((now<think29Until?1:0)-heat)*Math.min(1,dt/260);
  a+=dt*(0.00018+heat*0.0016);const W=cv.width,H=cv.height,R=W*.36*(1+heat*.06*Math.sin(now/180)),b=brand29();c.clearRect(0,0,W,H);
  const sa=Math.sin(a),ca=Math.cos(a),st=Math.sin(.35),ct=Math.cos(.35);
  P.map(p=>{let x=p.x*ca-p.z*sa,z=p.x*sa+p.z*ca,y=p.y*ct-z*st;z=p.y*st+z*ct;const n=heat*.09*Math.sin(now/120+p.j);return{x:x*(1+n),y:y*(1+n),z}}).sort((m,n)=>m.z-n.z)
   .forEach(p=>{const d=(p.z+1)/2;c.globalAlpha=.12+d*.8;c.fillStyle=b;c.beginPath();c.arc(W/2+p.x*R,H/2+p.y*R,(.9+d*1.9)*(1+heat*.25),0,6.283);c.fill()});
  c.globalAlpha=1;if(!RM29)requestAnimationFrame(frame)};requestAnimationFrame(frame)}
/* "needs attention" (sketch): trainees with an urgent problem, a short list beside the assistant */
function attnCard33(){const L=items15().filter(i=>i.cat==="idle"||i.cat==="plan"),seen=new Set(),U=L.filter(i=>!seen.has(i.t.email)&&seen.add(i.t.email));
 return`<div class="card w31 w33-at"><div class="row"><h3 style="flex:1">דורש תשומת לב</h3>${U.length?`<span class="cnt31">${U.length}</span>`:""}</div>
 ${U.slice(0,2).map(i=>`<button class="w31-r w33-r" data-act="go" data-arg="tr:${esc(i.t.email)}">${avatar(i.t)}<span><b>${esc(i.t.name)}</b><small>${esc(i.txt)}</small></span><span class="tag31 t31-${i.lvl==="r"?"u":"t"}">${i.lvl==="r"?"דחוף":"היום"}</span></button>`).join("")||`<p class="s13 m40 mt8">כל המתאמנים במסלול.</p>`}
 ${U.length>2?`<button class="r15-more" data-act="go" data-arg="trainees">ועוד ${U.length-2}</button>`:""}</div>`}
Object.assign(W29,{attn:{...W29.attn,def:"m"},at2:{t:"דורש תשומת לב",q:".w33-at",sizes:["s","m","l"],def:"m",score:()=>899}});
const _ov33=V.overview;V.overview=function(){const h=_ov33.apply(this,arguments);if(!traineesLoaded||role!=="coach")return h;
 return h.replace('<div class="w31-more">',`<div class="w31-more">${attnCard33()}`)};
const _r33=render;render=function(){const r=_r33.apply(this,arguments);try{document.querySelectorAll(".a31-orb").forEach(run33)}catch(e){console.error(e)}return r};

/* ================= v34: trainee home as in the sketch =================
   coach line, workout card full width, "left today" calories + protein, water cups you tap, streak flame that grows at milestones */
const MS34=[3,7,14,30,60];
function flame34(st){const tier=MS34.filter(m=>st>=m).length,hit=MS34.includes(st),k="fl34|"+dayISO();
 const pop=hit&&!sessionStorage.getItem(k);if(pop)try{sessionStorage.setItem(k,1)}catch(e){}
 return`<span class="pill24 r fl34${pop?" pop34":""}" style="--t:${tier}" aria-label="רצף של ${st} ימים"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.2-1.6 4.6-1.6 7.2 0 1.3.9 2.3 2 2.3 1.5 0 2.2-1.3 1.8-3.2C17 10 19 13 19 15.5A7 7 0 0 1 5 15.5C5 10.6 10.4 8.6 12 2z" fill="currentColor"/></svg>${st} ימים ברצף</span>`}
function nut34(){const r=dayRec(dayISO()),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0,items=(r?.log||[]).flatMap(l=>l.items||[]),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0));
 const left=tg-eat,f=tg?Math.min(1,eat/tg):0;
 return`<button class="card n34" data-act="go" data-arg="menu" aria-label="פתיחת התזונה"><div class="n34-h"><span class="s13 m40">${tg?(left>=0?"נשארו היום":"מעל היעד היום"):"נאכלו היום"}</span>${tg?`<span class="n34-of" dir="ltr">${eat.toLocaleString("en-US")} / ${tg.toLocaleString("en-US")}</span>`:""}</div>
 <div class="n34-v"><b class="k15-v">${(tg?Math.abs(left):eat).toLocaleString("en-US")}</b><span>קל׳</span></div>${tg?`<div class="n34-bar"><i style="width:${(f*100).toFixed(1)}%"></i></div>`:""}
 <p class="n34-p">${ptg?`חלבון <bdi>${prot} / ${ptg}</bdi> גר׳`:prot?`חלבון <bdi>${prot}</bdi> גר׳`:"לחיצה לתיעוד ארוחה"}</p></button>`}
function water34(){const h=H17(),wt=W17(),n=Math.max(4,Math.min(16,Math.round(wt/250))),on=Math.min(n,Math.floor((+h.w||0)/250));
 return`<div class="card wa34"><div class="n34-h"><h3>מים</h3><span class="n34-of" dir="ltr">${((+h.w||0)/1000).toFixed(2)} / ${(wt/1000).toFixed(wt%1000?2:1)} ל׳</span></div>
 <div class="wa34-c" role="group" aria-label="כוסות מים, כל כוס 250 מ״ל">${[...Array(n)].map((_,i)=>`<button class="wa34-g${i<on?" on":""}" data-act="wa34" data-arg="${i}" aria-pressed="${i<on}" aria-label="כוס ${i+1}"><i></i></button>`).join("")}</div></div>`}
function habits34(){const h=H17(),stt=ST17(),kg=S.weights.find(w=>isToday(w.date));
 const T=(act,name,val,p,lbl)=>`<button class="card h17-t${p>=1?" full":""}" data-act="${act}" aria-label="${lbl}"><i style="height:${Math.round(Math.min(1,p)*100)}%"></i><b dir="ltr">${val}</b><small>${name}</small></button>`;
 return`<div class="sec"><h3>הרגלים</h3><span class="s12 m40">לחיצה לעדכון</span></div><div class="h17-hs h34-hs">${T("hab17s","צעדים",h.s?h.s.toLocaleString("en-US"):"—",h.s/stt,`צעדים: ${h.s} מתוך ${stt}`)}${T("kgSheet","שקילה",kg?kg.kg:"—",kg?1:0,kg?`נשקלת היום: ${kg.kg}`:"רישום משקל")}</div>`}
const _home34=V.home;V.home=function(){let h=_home34.apply(this,arguments);if(role==="coach")return h;
 const st=streak(),cn=coachName();
 const g=h.indexOf('<div class="h24-g">');if(g>=0){const e=end32(h,g);if(e>g){const blk=h.slice(g,e).replace('<div class="h24-g">','<div class="h34-g">').replace(/<button class="card h17-n h24-n"[\s\S]*?<\/button>/,()=>nut34()+water34());h=h.slice(0,g)+blk+h.slice(e)}}
 const hb=habits17();if(h.includes(hb))h=h.replace(hb,habits34());
 h=h.replace(/<span class="pill24 r" aria-label="רצף[^"]*">[^<]*<\/span>/,st>1?flame34(st):"");
 return(cn?`<p class="h34-co">ProTrack · ${esc(cn)}</p>`:"")+h};
A.wa34=function(i){i=+i;const h=H17(),on=Math.floor((+h.w||0)/250);h.w=(i+1===on?i:i+1)*250;hab17Save();render()};

/* ================= v35: workout as in the sketch =================
   rest: "+15 שנ׳" and hold to skip; set check draws itself; new record burst in the brand colour; drag numbers sideways on touch only (desktop types) */
const _rest35=restHtml;restHtml=function(){return _rest35.apply(this,arguments)
 .replace(/<button class="btn2" data-act="rest30"[^>]*>\+30<\/button>/,`<button class="btn2" data-act="rest15p" aria-label="עוד 15 שניות"><bdi dir="ltr">+15</bdi> שנ׳</button>`)
 .replace(/<button class="btn" data-act="closeRest">דלג<\/button>/,`<button class="btn" data-act="closeRest" data-hold="1" aria-label="החזיקו לדילוג על המנוחה"><span class="hold31-f" aria-hidden="true"></span>החזיקו לדילוג</button>`)};
A.rest15p=function(){if(!modal||modal.t!=="rest")return;modal.end+=15000;modal.left+=15;modal.total+=15;restTick();try{push9At((modal.end-Date.now())/1000)}catch(e){}};
const _cel35=celebrate;celebrate=function(t){const r=_cel35.apply(this,arguments);const e=document.getElementById("pr");
 if(e){const cols=["var(--red)","color-mix(in oklab,var(--red) 55%,#fff)","#fff","color-mix(in oklab,var(--red) 70%,#000)"];e.querySelectorAll("s").forEach((s,i)=>{s.style.background=cols[i%4]});
  if(!e.querySelector(".pr35")){const tg=document.createElement("span");tg.className="pr35";tg.textContent="שיא חדש";e.appendChild(tg);setTimeout(()=>tg.remove(),1800)}}return r};
let draw35=false;const _ds35=A.doneSet;A.doneSet=function(){draw35=true;return _ds35.apply(this,arguments)};
const fine35=()=>typeof matchMedia==="function"&&matchMedia("(hover:hover) and (pointer:fine)").matches;
function type35(){if(!fine35()||view!=="session")return;const c=cur9();if(!c)return;
 [["w","st9w"],["r","st9r"]].forEach(([k,id])=>{const b=document.getElementById(id);if(!b||b.tagName==="INPUT")return;
  const i=document.createElement("input");i.id=id;i.className=b.className+" in35";i.type="number";i.inputMode=k==="w"?"decimal":"numeric";i.step=k==="w"?"0.5":"1";i.min="0";i.dir="ltr";i.value=b.textContent.trim()==="–"?"":b.textContent.trim();i.setAttribute("aria-label",k==="w"?"משקל בקילו":"חזרות");
  i.addEventListener("change",()=>{const x=cur9();if(!x)return;const v=parseFloat(i.value);if(isNaN(v)||v<0)return;if(k==="w")x.weight=Math.round(v*10)/10;else x.reps=Math.round(v);try{sync9()}catch(e){render()}});b.replaceWith(i)})}
const _sy35=sync9;sync9=function(){const r=_sy35.apply(this,arguments);const c=cur9();if(c)[["w",c.weight],["r",c.reps]].forEach(([k,v])=>{const i=document.getElementById("st9"+k);if(i&&i.tagName==="INPUT"&&document.activeElement!==i)i.value=v??""});return r};
const _r35=render;render=function(){const r=_r35.apply(this,arguments);try{type35()}catch(e){console.error(e)}if(draw35&&view==="session"){draw35=false;const L=document.querySelectorAll(".ws-set.done .chk.on");const c=L[L.length-1];if(c&&!RM29)c.classList.add("draw35")}return r};
/* drag sideways on the big set numbers (touch only); on a computer you type in the field */
document.addEventListener("pointerdown",ev=>{const v=ev.target.closest(".st9-v");if(!v||ev.pointerType!=="touch")return;const card=v.closest(".st9"),k=card?.querySelector("[data-act=st9]")?.dataset.arg?.split("|")[0];if(!k)return;
 let x0=ev.clientX,y0=ev.clientY,on=false;v.classList.add("drag35");
 const mv=e=>{if(e.pointerId!==ev.pointerId)return;const dx=e.clientX-x0;if(!on){if(Math.abs(e.clientY-y0)>12&&Math.abs(e.clientY-y0)>Math.abs(dx)){end();return}if(Math.abs(dx)<8)return;on=true}
  const st=k==="w"?14:20;while(Math.abs(e.clientX-x0)>=st){const d=e.clientX>x0?"+":"-";A.st9(k+"|"+d);x0+=d==="+"?st:-st}};
 const end=()=>{v.classList.remove("drag35");removeEventListener("pointermove",mv);removeEventListener("pointerup",end);removeEventListener("pointercancel",end)};
 addEventListener("pointermove",mv,{passive:true});addEventListener("pointerup",end);addEventListener("pointercancel",end)});

/* ================= v36: Israeli product database (16k products, per 100 g, calories + protein only) =================
   public/foods-il.json loads the first time someone searches or scans; searched here first, then the online service. */
let IL36=null,IL36p=null;
const n36=s=>String(s||"").toLowerCase().replace(/["'״׳`]/g,"").replace(/\s+/g," ").trim();
function il36(){if(IL36)return Promise.resolve(IL36);if(!IL36p)IL36p=fetch("./foods-il.json").then(r=>r.json()).then(j=>{IL36=j.items.map(x=>({n:x[0],b:x[1],c:x[2],k:x[3],p:x[4],s:n36(x[0]+" "+x[1])}));return IL36}).catch(e=>{IL36p=null;throw e});return IL36p}
function find36(q,lim=12){if(!IL36)return[];const t=n36(q).split(" ").filter(Boolean);if(!t.length)return[];const q0=n36(q);
 const hit=[];for(const x of IL36){if(t.every(w=>x.s.includes(w))){hit.push(x);if(hit.length>400)break}}
 const sc=x=>(n36(x.n).startsWith(q0)?0:x.s.startsWith(t[0])?1:2)*1000+x.n.length;
 return hit.sort((a,b)=>sc(a)-sc(b)).slice(0,lim).map(x=>({name:x.n.slice(0,60),brand:x.b,kcal:x.k,p:x.p,code:x.c,src:"il"}))}
function merge36(){if(modal?.t!=="meal")return;const q=(document.getElementById("fs22q")?.value||modal.q22||"").trim();if(q.length<2)return;
 const il=find36(q),cur=modal.res22||[],seen=new Set(cur.map(x=>x.code||x.name));const add=il.filter(x=>!seen.has(x.code||x.name));
 if(!add.length)return;const loc=cur.filter(x=>x.src==="local"),rest=cur.filter(x=>x.src!=="local");modal.res22=[...loc,...add,...rest];if(modal.res22.length)modal.st22="";paint22()}
document.addEventListener("input",e=>{if(e.target.id!=="fs22q"||modal?.t!=="meal")return;const q=e.target.value.trim();if(q.length<2)return;
 if(IL36)merge36();else il36().then(()=>{if((document.getElementById("fs22q")?.value||"").trim()===q)merge36()}).catch(()=>{})});
const _go36=A.fs25Go;A.fs25Go=async function(){const p=_go36.apply(this,arguments);try{await il36();merge36()}catch(e){}await p;merge36()};
const _lk36=lookup22;lookup22=async function(code){try{await il36()}catch(e){}const x=IL36&&IL36.find(f=>f.c&&f.c===String(code));
 if(x&&modal?.t==="bc22"){modal.prod={name:x.n.slice(0,60),brand:x.b,kcal:x.k,p:x.p,code:x.c,src:"il"};renderModal();return}return _lk36.apply(this,arguments)};
const _mm36=mealModal;mealModal=function(){const h=_mm36();return(modal?.res22||[]).some(x=>x.src==="il")?h.replace('<div class="fr-h">','<p class="src36">מקורות המאגר: Open Food Facts (ODbL), USDA FoodData Central, רמי לוי, שופרסל</p><div class="fr-h">'):h};

/* ================= v37: night review — Messages link on the coach phone "Me" page ================= */
const _me37=V.me;V.me=function(){const h=_me37();if(role!=="coach"||isDesk())return h;const n=unreadTotal();const b=`<button class="card c19-mlb" data-act="go" data-arg="messages">${ic("msg")}<b>הודעות</b>${n?`<span class="c37-n">${n}</span>`:""}<span class="m40">${ic("left")}</span></button>`;return h.replace('<div class="c19-ml">','<div class="c19-ml">'+b)};
/* ================= v38: meal sheet — one way in (search or barcode), picked products as a list ================= */
const _nm38=A.newMeal;A.newMeal=function(){_nm38();if(modal?.t==="meal"){modal.rows=[];renderModal()}};
const _mm38=mealModal;mealModal=function(){const h=_mm38(),m=modal,rows=m.rows.map((r,i)=>[r,i]).filter(([r])=>r.name.trim());
 const miss=!(m.res22||[]).length&&/לא נמצא|אין חיבור/.test(m.st22||"");
 const list=rows.length?`<div class="mi38-l">${rows.map(([r,i])=>{const p=protein28(r);return`<div class="mi38"><span class="mi38-b"><b>${esc(r.name)}</b><small><span id="k38_${i}">${+r.kcal||0}</span> קל׳ · <span id="p38_${i}">${p??"–"}</span> ג׳ חלבון</small></span><label class="mi38-g"><input class="field sm" type="number" min="0" inputmode="numeric" dir="ltr" data-food="g" data-i="${i}" value="${esc(r.g)}" aria-label="כמה גרם ${esc(r.name)}"><small>גרם</small></label><button class="ib mi38-x" data-act="rm38" data-arg="${i}" aria-label="הסרת ${esc(r.name)}">${ic("xx")}</button></div>`}).join("")}</div>`
  :`<p class="s12 m40 mt12 mi38-e">חפשו מוצר או סרקו ברקוד, והוא יופיע כאן.</p>`;
 return h.replace('<div class="chips mt12">','<div class="chips mt12 m5">').replace(/<div class="fr-h">[\s\S]*?<button class="addman mt8" data-act="mealRow">[\s\S]*?<\/button>/,(miss?`<button class="addman mt8" data-act="np25Open">${ic("plus")} הוספת מוצר חדש</button>`:"")+list)};
document.addEventListener("input",e=>{const t=e.target;if(modal?.t!=="meal"||t.dataset?.food!=="g")return;const i=+t.dataset.i,r=modal.rows[i];if(!r)return;
 const k=document.getElementById("k38_"+i),p=document.getElementById("p38_"+i);if(k)k.textContent=+r.kcal||0;if(p)p.textContent=protein28(r)??"–"});
A.rm38=function(i){syncMeal();modal.rows.splice(+i,1);renderModal()};
const _sm38=A.saveMeal;A.saveMeal=function(){syncMeal();if(!modal.rows.some(r=>r.name.trim())){const e=document.getElementById("mealErr");if(e)e.textContent="הוסיפו לפחות מוצר אחד מהחיפוש או מהברקוד.";return}_sm38()};

/* ================= v39: weekly summary, at-risk list, weight-up suggestion, busy-machine swap, desktop gaps ================= */
/* --- weekly summary (trainee): the week Sun–Sat that just ended, shown until first read --- */
function wk39(){const ds=weekDates(-1),a=dayKey(ds[0]),b=a+7*864e5,key=dayISO(ds[0]),inW=d=>{const k=dayKey(d);return k>=a&&k<b};
 const ws=S.workouts.filter(w=>inW(w.date)),planned=Object.keys(schedule()).length;
 const days=ds.map(d=>{const r=dayRec(dayISO(d));return{k:kcalOfRec(r),p:Math.round(items28(r).reduce((s,i)=>s+(+i.p||0),0)),has:!!(r?.log||[]).length}});
 const lg=days.filter(x=>x.has),tg=+S.coachMenu?.kcal||0,pt=+S.coachMenu?.protein||0;
 const avgK=lg.length?Math.round(lg.reduce((s,x)=>s+x.k,0)/lg.length):0,avgP=lg.length?Math.round(lg.reduce((s,x)=>s+x.p,0)/lg.length):0;
 const okDays=tg?lg.filter(x=>x.k>=tg*.9&&x.k<=tg*1.1).length:0;
 const sw=S.weights.slice().sort((x,y)=>x.date<y.date?-1:1),inWt=sw.some(w=>inW(w.date)),end=inWt?sw.filter(w=>dayKey(w.date)<b).pop():null,start=sw.filter(w=>dayKey(w.date)<a).pop()||null;
 const prs=prs18(S.workouts,ds[0]).filter(x=>dayKey(x.date)<b);let pr=null;
 if(prs.length){const x=prs.slice().sort((p,q)=>q.v-p.v)[0];let prior=0;S.workouts.forEach(w=>{if(dayKey(w.date)<a)(w.exercises||[]).forEach(e=>{if(e.name===x.n)(e.sets||[]).forEach(s=>{if(!s.bodyweight&&+s.weight>prior)prior=+s.weight})})});pr={n:x.n,v:x.v,d:prior?Math.round((x.v-prior)*10)/10:null}}
 return{key,ds,n:ws.length,planned,avgK,avgP,tg,pt,okDays,logged:lg.length,end,start,pr,has:!!(ws.length||lg.length||inWt)}}
const wkOpen39=()=>{if(role==="coach"||noPlan())return null;const w=wk39();return w.has&&(S.settings.wk39||{}).read!==w.key?w:null};
const _vh39=V.home;V.home=function(){const h=_vh39(),w=wkOpen39();if(!w)return h;
 const c=`<button class="ban39" data-act="wk39Open"><span class="ban39-i">${ic("trend")}</span><span class="ban39-t"><b>הסיכום השבועי שלך מוכן</b><small><bdi dir="ltr">${w.ds[0].getDate()}–${w.ds[6].getDate()}</bdi> ב${w.ds[6].toLocaleDateString(LOC,{month:"long"})}</small></span><span class="ban39-d" aria-hidden="true"></span></button>`;
 const i=h.indexOf("</header>");return i<0?c+h:h.slice(0,i+9)+c+h.slice(i+9)};
function wkHtml39(){const w=wk39(),f=v=>v.toLocaleString("en-US"),nm=firstName(),R=2*Math.PI*42,fr=w.planned?Math.min(1,w.n/w.planned):0;
 const dW=w.end&&w.start?Math.round((w.end.kg-w.start.kg)*10)/10:null,pl=`<bdi dir="ltr">${w.ds[0].getDate()}–${w.ds[6].getDate()}</bdi> ב`+w.ds[6].toLocaleDateString(LOC,{month:"long"});
 const nx=w.pt&&w.logged&&w.avgP<w.pt*.95?`להוסיף ${w.pt-w.avgP} ג׳ חלבון ביום כדי להגיע ליעד.`:w.planned&&w.n<w.planned?`להשלים את כל ${w.planned} האימונים בשבוע הבא.`:"להמשיך באותו קצב. אין מה לשנות.";
 const bar=p=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`;
 return`<div class="wk39-top"><span class="lbl39">הסיכום השבועי · ${pl}</span><h3>${w.planned&&w.n>=w.planned?"שבוע חזק":w.n?"שבוע טוב":"שבוע שקט"}${nm?", "+esc(nm):""}</h3>
 <div class="wk39-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--red)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${R}" stroke-dashoffset="${R*(1-fr)}"/></svg><div><b>${w.n}${w.planned?" מתוך "+w.planned:""}</b><small>אימונים שבוצעו השבוע</small></div></div></div>
 ${w.end?`<div class="card wk39-c"><div class="row"><span class="lbl39">משקל</span>${dW!==null&&dW!==0?`<span class="wk39-d ${dW<0?"dn":"up"}" dir="ltr">${dW<0?"↓":"↑"} ${Math.abs(dW)} ק״ג</span>`:""}</div><div class="wk39-big" dir="ltr">${w.end.kg} <small>ק״ג</small></div>${w.start?`<small class="m40 s12">שבוע שעבר ${w.start.kg}</small>`:""}</div>`:""}
 ${w.logged?`<div class="grid2 mt12"><div class="card wk39-c"><span class="lbl39">חלבון ממוצע</span><div class="wk39-big">${w.avgP}</div><small class="m40 s12">ג׳ ביום${w.pt?" · יעד "+w.pt:""}</small>${w.pt?bar(100*w.avgP/w.pt):""}</div><div class="card wk39-c"><span class="lbl39">קלוריות ממוצע</span><div class="wk39-big">${f(w.avgK)}</div><small class="m40 s12">ביום${w.tg?" · יעד "+f(w.tg):""}</small>${w.tg?bar(100*w.avgK/w.tg):""}</div></div>`:""}
 ${w.pr?`<div class="card wk39-c mt12 wk39-pr"><span class="wk39-ic">${ic("star")}</span><span style="flex:1"><span class="lbl39">שיא השבוע</span><b>${esc(w.pr.n)} · ${w.pr.v} ק״ג</b></span>${w.pr.d?`<span class="wk39-d up" dir="ltr">+${w.pr.d} ק״ג</span>`:""}</div>`:""}
 ${w.tg&&w.logged?`<div class="card wk39-c mt12"><div class="row"><span class="lbl39">עמידה ביעד הקלוריות</span><b>${w.okDays} מתוך ${w.logged}</b></div>${bar(100*w.okDays/w.logged)}<small class="m40 s12" style="display:block;margin-top:6px">ימים שבהם תיעדת ארוחות</small></div>`:""}
 <div class="card wk39-c mt12"><span class="lbl39">לשבוע הבא</span><p class="wk39-nx">${nx}</p></div>
 <button class="btn mt16" data-act="wk39Close">קראתי, סגירה</button><p class="s12 m40 mt8" style="text-align:center">אחרי הסגירה הסיכום ייעלם ממסך הבית.</p>`}
const _rm39=renderModal;renderModal=function(){if(modal?.t!=="wk39")return _rm39();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="הסיכום השבועי">${wkHtml39()}</div></div>`};
A.wk39Open=function(){const w=wkOpen39();if(!w)return;S.settings.wk39={read:w.key};store.meta();modal={t:"wk39"};renderModal()};
A.wk39Close=function(){modal=null;renderModal();render()};
/* --- coach: at-risk trainees --- */
function risk39(){const today=dayISO(),out=[],st=weekStart().getTime();
 trainees.filter(t=>t.traineeUid).forEach(t=>{const d=trData(t);if(!d||!d.plan)return;const pl=plannedDays(d.plan);if(!pl)return;const ws=d.workouts||[];if(!ws.length)return;
  const cnt=o=>{const a=st+o*7*864e5,b=a+7*864e5;return ws.filter(w=>{const k=dayKey(w.date);return k>=a&&k<b}).length},pc=[-3,-2,-1].map(o=>Math.min(100,Math.round(100*cnt(o)/pl)));
  const last=ws.reduce((m,w)=>w.date>m?w.date:m,ws[0].date),idle=daysBetween(dayISO(new Date(last)),today),r=[];let sc=0;
  if(idle>=7){r.push(`לא התאמן ${idle} ימים`);sc+=2}
  if(pc[0]>pc[1]&&pc[1]>pc[2]&&pc[2]<75){r.push(`עמידה באימונים יורדת: ${pc[0]}%, ${pc[1]}%, ${pc[2]}%`);sc+=2}
  if(!r.length)return;const v=d.plan.validUntil;if(v){const l=daysBetween(today,v);if(l>=0&&l<=21){r.push(`התוכנית נגמרת בעוד ${l} ימים`);sc++}}
  out.push({t,r,sc,idle})});
 return out.sort((a,b)=>b.sc-a.sc||b.idle-a.idle)}
function riskCard39(){const l=risk39();return`<div class="card c38-r"><div class="row"><h3 style="flex:1">מתאמנים בסיכון</h3>${l.length?`<span class="chip15 dn">${l.length}</span>`:""}</div>${l.slice(0,4).map(x=>`<div class="rk39"><button class="rk39-m" data-act="go" data-arg="tr:${esc(x.t.email)}"><b>${esc(x.t.name)}</b><small>${esc(x.r.join(" · "))}</small></button><button class="mini" data-act="rk39Msg" data-arg="${esc(x.t.email)}" aria-label="הודעה ל${esc(x.t.name)}">הודעה</button></div>`).join("")||`<p class="s12 m40 mt8">אף מתאמן לא נראה בסיכון כרגע.</p>`}${l.length>4?`<p class="s12 m40 mt8">ועוד ${l.length-4}</p>`:""}</div>`}
A.rk39Msg=function(em){const t=trainees.find(x=>x.email===em);go("chat:"+em);setTimeout(()=>{const i=document.getElementById("c6txt");if(i&&!i.value){i.value=`היי ${fname(t?.name||"")}, שמתי לב שהשבועות האחרונים היו פחות רגועים. הכל בסדר? אם צריך נתאים את התוכנית 💪`;i.focus();try{upd8()}catch(e){}}},350)};
/* --- trainee workout: suggest +2.5 kg, and a busy-machine swap that opens on the same muscle --- */
function ol39(name,label){if(S.coachPlan?.overload===false)return null;const m=/(\d+)\s*[-–]\s*(\d+)/.exec(label||"");if(!m)return null;const hi=+m[2];
 const h=S.workouts.slice().sort((a,b)=>a.date<b.date?1:-1).map(w=>(w.exercises||[]).find(e=>e.name===name)).filter(e=>e&&(e.sets||[]).length).slice(0,2);if(h.length<2)return null;
 for(const e of h)if(e.sets.some(s=>s.bodyweight||!(+s.weight>0)||+s.reps<hi))return null;
 const w=Math.max(...h[0].sets.map(s=>+s.weight));return w===Math.max(...h[1].sets.map(s=>+s.weight))?{w,to:Math.round((w+2.5)*10)/10}:null}
const _vs39=V.session;V.session=function(){let h=_vs39();if(!sess)return h;const c=sess.sets.find(s=>!s.done);if(!c)return h;
 const o=!c.bodyweight&&ol39(c.exerciseName,c.repsLabel);
 if(o&&+c.weight<o.to){const i=h.indexOf('<div class="ws-tags">');if(i>=0)h=h.slice(0,i)+`<div class="ol39"><span class="ol39-i">${ic("trend")}</span><span class="ol39-t"><b>הצעה: ${o.to} ק״ג</b><small>כל הסטים בטווח העליון פעמיים ברצף ב־${o.w} ק״ג</small></span><button class="mini" data-act="ol39Apply">החלה</button></div>`+h.slice(i)}
 return h};
A.ol39Apply=function(){const c=sess?.sets.find(s=>!s.done);if(!c)return;const o=ol39(c.exerciseName,c.repsLabel);if(!o)return;sess.sets.forEach(s=>{if(!s.done&&s.exerciseName===c.exerciseName)s.weight=o.to});render();toast("המשקל עודכן ל-"+o.to+" ק״ג")};
const _ex39=exSheet9;exSheet9=function(){return _ex39().replace(/(<div class="x9 now">[\s\S]*?עכשיו<\/small><\/div>)/,'$1<button class="mini" data-act="swapSess">מכשיר תפוס? החלפה</button>')};
const _sw39=A.swapSess;A.swapSess=function(){_sw39();const c=sess?.sets.find(s=>!s.done),e=c&&byName(c.exerciseName);if(e){pickCat=catOf(e);renderModal()}};
/* --- desktop overview: equal-height rows and no empty slot in the last row --- */
function fill39(){const g=document.querySelector(".w29g");if(!g||edit29)return;const it=[...g.children].filter(e=>e.classList.contains("w29"));if(!it.length)return;it.forEach(e=>e.style.gridColumn="");
 const tops=it.map(e=>Math.round(e.getBoundingClientRect().top)),max=Math.max(...tops),last=it.filter((e,i)=>Math.abs(tops[i]-max)<6),N={s:4,m:6,l:8,w:12},sum=last.reduce((s,e)=>s+(N[e.dataset.s]||4),0);
 if(sum<12){const e=last.reduce((a,b)=>a.getBoundingClientRect().left<b.getBoundingClientRect().left?a:b);e.style.gridColumn="span "+((N[e.dataset.s]||4)+12-sum)}}
/* --- brand colour: make sure every linked trainee (also ones added later) has the coach's colour --- */
function brandSync39(){if(role!=="coach"||!traineesLoaded)return;const c=S.settings?.brand;if(!okHex29(c))return;const ids=trainees.filter(t=>t.traineeUid).map(t=>t.traineeUid).sort(),sig=c+"|"+ids.join(",");
 if(!ids.length||S.settings.brandSent39===sig)return;S.settings.brandSent39=sig;store.meta();ids.forEach(u=>store.sendToTrainee(u,"brand",{color:c}).catch(()=>{}))}
/* --- banner size bar: hidden until the pointer nears the top edge of a banner, gone as soon as it leaves (like the macOS menu bar) --- */
function bar40(){document.querySelectorAll(".w29").forEach(w=>{const tb=w.querySelector(".w29t");if(!tb||tb.dataset.v40)return;const id=w.dataset.w29,W=W29[id];if(!W)return;tb.dataset.v40="1";
  tb.innerHTML=`<span class="ttl">${esc(W.t)}</span>`+W.sizes.map(z=>`<button data-act="w29Size" data-arg="${id}:${z}" aria-pressed="${z===w.dataset.s}">${SZN29[z]}</button>`).join("")+(W.pin?"":`<span class="sep"></span><button class="x29" data-act="w29Hide" data-arg="${id}">הסתרה</button>`)});
 document.querySelectorAll('.w29-e[data-act="w29Edit"]').forEach(b=>b.remove())}
let near40=null;
const offAll40=()=>{document.querySelectorAll(".w29t.on").forEach(t=>t.classList.remove("on"));near40=null};
document.addEventListener("pointermove",e=>{if(role!=="coach"||view!=="overview"||e.pointerType==="touch")return;const w=e.target.closest?e.target.closest(".w29"):null,id=w?.dataset.w29||null;
 if(!w||(near40&&near40!==id)){offAll40();if(!w)return}
 const tb=w.querySelector(".w29t");if(!tb)return;const y=e.clientY-w.getBoundingClientRect().top;
 if(y<46){tb.classList.add("on");near40=id}else if(near40===id&&y<=78){tb.classList.add("on")}else offAll40()});
document.documentElement.addEventListener("pointerleave",offAll40);
const _r39=render;render=function(){_r39();if(role==="coach"&&view==="overview"&&isDesk()){bar40();fill39()}try{brandSync39()}catch(e){}};
window.addEventListener("resize",()=>{if(role==="coach"&&view==="overview"&&isDesk())fill39()});

/* ================= v43: pull a sheet down by its handle to close it ================= */
{const CLOSERS='[data-act="close"],[data-act="closeRest"],[data-act="bc22Close"],[data-act="wk39Close"],[data-act="np25Back"]';
 const arm43=()=>document.querySelectorAll(".sheet>div:not([data-sh43])").forEach(p=>{p.dataset.sh43="1";p.insertAdjacentHTML("beforeend",'<span class="sh43" aria-hidden="true"></span>')});
 new MutationObserver(arm43).observe(document.body,{childList:true,subtree:true});
 let g=null;
 document.addEventListener("pointerdown",e=>{const h=e.target.closest&&e.target.closest(".sh43");if(!h)return;const p=h.parentElement;g={p,id:e.pointerId,y0:e.clientY,t0:performance.now(),y:e.clientY,t:performance.now(),dy:0,h};
  try{h.setPointerCapture(e.pointerId)}catch(x){}p.style.transition="none"});
 document.addEventListener("pointermove",e=>{if(!g||e.pointerId!==g.id)return;const dy=e.clientY-g.y0;g.dy=dy;g.v=(e.clientY-g.y)/Math.max(1,performance.now()-g.t);g.y=e.clientY;g.t=performance.now();
  g.p.style.transform=`translateY(${dy>0?dy:dy/5}px)`});
 const end=e=>{if(!g||e.pointerId!==g.id)return;const{p,dy,v}=g;g=null;const btn=p.querySelector(CLOSERS),go=btn&&(dy>110||(dy>40&&v>.6));
  p.style.transition="transform .24s cubic-bezier(.2,.8,.2,1)";
  if(go){p.style.transform="translateY(110%)";setTimeout(()=>{btn.click()},200)}else p.style.transform="";};
 document.addEventListener("pointerup",end);document.addEventListener("pointercancel",end)}

/* ================= v45: simpler overview (3 KPIs + assistant + calendar), income and adherence by period, water and nutrition as liquid banners ================= */
const OV45=()=>S.settings.ov45||(S.settings.ov45={inc:"m",adh:"m",cmp:true});
const PN45={w:"שבוע",m:"חודש",q:"רבעון",y:"שנה"},PV45={w:"מהשבוע הקודם",m:"מהחודש הקודם",q:"מהרבעון הקודם",y:"מהשנה הקודמת"},PC45={w:"לשבוע הקודם",m:"לחודש הקודם",q:"לרבעון הקודם",y:"לשנה הקודמת"};
function range45(k,off){const n=new Date(),Y=n.getFullYear(),M=n.getMonth();let a,b;
 if(k==="w"){a=new Date(n);a.setHours(0,0,0,0);a.setDate(a.getDate()-a.getDay()+7*off);b=new Date(a);b.setDate(b.getDate()+7)}
 else if(k==="m"){a=new Date(Y,M+off,1);b=new Date(Y,M+off+1,1)}
 else if(k==="q"){const q=Math.floor(M/3)*3+3*off;a=new Date(Y,q,1);b=new Date(Y,q+3,1)}
 else{a=new Date(Y+off,0,1);b=new Date(Y+off+1,0,1)}
 return{a,b}}
const lab45=(k,r)=>{const a=r.a;return k==="w"?`${a.getDate()}/${a.getMonth()+1}`:k==="m"?`${a.getMonth()+1}/${String(a.getFullYear()).slice(2)}`:k==="q"?`רבעון ${Math.floor(a.getMonth()/3)+1}`:String(a.getFullYear())};
function income45(r){const A=dayISO(r.a),B=dayISO(r.b);return trainees.reduce((s,t)=>s+(t.payments||[]).filter(p=>{const d=String(p.date||"").slice(0,10);return d>=A&&d<B}).reduce((a,p)=>a+(+p.amount||0),0),0)}
const tabs45=(act,k)=>`<div class="pt45" role="group" aria-label="תקופה">${Object.keys(PN45).map(x=>`<button data-act="${act}" data-arg="${x}" aria-pressed="${x===k}">${PN45[x]}</button>`).join("")}</div>`;
function chart45(ser,gid){const N=ser.length,W=300,H=70,mx=Math.max(1,...ser.map(x=>x.v)),X=i=>LANG==="en"?W-i*(W/(N-1)):i*(W/(N-1)),Y=v=>H-8-(v/mx)*(H-18);/* newest first: on the left in Hebrew, on the right in English, like the labels under it */
 const pts=ser.slice().reverse().map((x,i)=>[X(i),Y(x.v)]),line=pts.map((q,i)=>`${i?"L":"M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" ");
 return`<svg class="ch45" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="מגמה"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--red)" stop-opacity=".34"/><stop offset="1" stop-color="var(--red)" stop-opacity="0"/></linearGradient></defs><path d="${line} L${pts[pts.length-1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H}Z" fill="url(#${gid})"/><path d="${line}" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="k45-l"><span>${ser[0].l}</span><span>${ser[N-1].l}</span></div>`}
function incHtml45(){const k=OV45().inc,N={w:8,m:6,q:4,y:3}[k],ser=[];for(let i=-(N-1);i<=0;i++){const r=range45(k,i);ser.push({v:income45(r),l:lab45(k,r)})}
 const cur=ser[N-1].v,prev=ser[N-2].v,pct=prev?Math.round(100*(cur-prev)/prev):null,exp=k==="m"?trainees.reduce((a,t)=>a+(+t.payment?.amount||0),0):0;
 return`<div class="k45-h"><span class="s13 m40">רווח</span>${tabs45("inc45",k)}</div>
 <div class="k45-v"><b class="k15-v">${nis(cur)}</b>${pct!==null?`<span class="chip15 ${pct>=0?"up":"dn"}">${pct>=0?"+":"−"}${Math.abs(pct)}% ${PV45[k]}</span>`:`<span class="chip15">אין נתון להשוואה</span>`}</div>
 ${exp?`<span class="s12 m40">מתוך ${nis(exp)} צפוי</span>`:""}${chart45(ser,"ia45")}`}
const PJ45={w:"השבוע",m:"החודש",q:"ברבעון",y:"השנה"};
function actHtml45(){const k=OV45().act||"m",N={w:8,m:6,q:4,y:3}[k],all=trainees.length,lk=trainees.filter(t=>t.traineeUid).length,ser=[];
 for(let i=-(N-1);i<=0;i++){const r=range45(k,i);ser.push({v:trainees.filter(t=>!t.created||new Date(t.created)<r.b).length,l:lab45(k,r)})}
 const r0=range45(k,0),nw=trainees.filter(t=>t.created&&new Date(t.created)>=r0.a&&new Date(t.created)<r0.b).length;
 return`<div class="k45-h"><span class="s13 m40">מתאמנים פעילים</span>${tabs45("act45",k)}</div>
 <div class="k45-v"><b class="k15-v" dir="ltr">${lk}<small class="k45-of"> / ${all}</small></b><span class="chip15 ${nw?"up":""}">${nw?`+${nw} הצטרפו ${PJ45[k]}`:`אין הצטרפויות ${PJ45[k]}`}</span></div>
 <span class="s12 m40">${lk} מחוברים מתוך ${all} רשומים</span>${chart45(ser,"aa45")}`}
function adhRange45(r){const now=new Date(),end=r.b<now?r.b:now,days=Math.max(1,Math.ceil((end-r.a)/864e5)),weeks=days/7;let done=0,plan=0;const nut=[],wt=[];
 trainees.forEach(t=>{const d=trData(t);if(!d)return;done+=(d.workouts||[]).filter(w=>{const x=new Date(w.date);return x>=r.a&&x<r.b}).length;plan+=plannedDays(d.plan)*weeks;
  if(d.menu){const ids=new Set((d.meals||[]).filter(m=>(m.log||[]).length).map(m=>m.id));let c=0;for(let i=0;i<days;i++){const x=new Date(r.a);x.setDate(r.a.getDate()+i);if(ids.has(dayISO(x)))c++}nut.push(c/days)}
  if(t.traineeUid){const c=(d.weights||[]).filter(w=>{const x=new Date(w.date);return x>=r.a&&x<r.b}).length;wt.push(Math.min(1,c/Math.max(1,Math.ceil(weeks))))}});
 const pc=v=>v===null||!isFinite(v)?null:Math.min(100,Math.round(100*v)),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return{w:plan>=1?pc(done/plan):null,n:pc(av(nut)),k:pc(av(wt))}}
function adhHtml45(){const o=OV45(),k=o.adh,cur=adhRange45(range45(k,0)),prv=o.cmp?adhRange45(range45(k,-1)):null;
 const rg=(key,col,name)=>{const v=cur[key],d=prv&&v!==null&&prv[key]!==null?v-prv[key]:null;
  return`<div class="k15-r"><div class="k15-rc">${ring15((v||0)/100,col)}<b>${v===null?"—":v+"%"}</b></div><span>${name}</span>${prv?`<span class="chip15 ${d===null||d===0?"":d>0?"up":"dn"}">${d===null?"—":d===0?"ללא שינוי":(d>0?"+":"−")+Math.abs(d)+"%"}</span>`:""}</div>`};
 return`<div class="k45-h"><span class="s13 m40">עמידה ביעדים</span>${tabs45("adh45",k)}</div><div class="k15-rs">${rg("w","#E11D2E","אימונים")}${rg("n","#F4EDEE","תזונה")}${rg("k","#9AA0AA","שקילות")}</div><button class="k45-c" data-act="cmp45" aria-pressed="${o.cmp}">${o.cmp?"בהשוואה "+PC45[k]:"ללא השוואה · לחיצה להצגה"}</button>`}
Object.assign(A,{inc45(k){OV45().inc=k;store.meta();render()},act45(k){OV45().act=k;store.meta();render()},adh45(k){OV45().adh=k;store.meta();render()},cmp45(){const o=OV45();o.cmp=!o.cmp;store.meta();render()}});
Object.assign(W29.attn,{def:"l",sizes:["m","l","w"]});Object.assign(W29.cal,{def:"s",sizes:["s","m"],score:()=>800});
function swap45(el,html){const tb=el.querySelector(".w29t");el.innerHTML=html;if(tb)el.appendChild(tb);el.classList.add("k45");try{rebrandSvg29(el)}catch(e){}}
function post45(){const keep=new Set(["inc","act","adh","attn","cal"]);
 document.querySelectorAll("#app .w29").forEach(w=>{if(!keep.has(w.dataset.w29))w.remove()});
 if(!document.querySelector("#app .w29"))document.querySelectorAll("#app .c15-c,#app .c15-w,#app .c38-r,#app .w33-at,#app .w31-msg,#app .w31-pay,#app .w31-wkd").forEach(e=>e.remove());
 document.querySelectorAll("#app .c15-col,#app .w31-more,#app .c15-g").forEach(e=>{if(!e.children.length)e.remove()});
 const ks=[...document.querySelectorAll("#app .k15")],inc=document.querySelector('#app .w29[data-w29="inc"]')||ks.find(e=>!e.classList.contains("k24")&&!e.classList.contains("k31-adh")),adh=document.querySelector("#app .k31-adh");
 const act=document.querySelector('#app .w29[data-w29="act"]')||document.querySelector("#app .k24");
 if(inc)swap45(inc,incHtml45());if(act)swap45(act,actHtml45());if(adh)swap45(adh,adhHtml45())}
const _r45=render;render=function(){_r45();if(role==="coach"&&view==="overview"&&traineesLoaded){try{post45()}catch(e){console.error(e)}if(isDesk())fill39()}};
/* --- trainee: water as a banner that fills like water (soft light blue, not the brand colour) --- */
const fmtL45=ml=>((ml||0)/1000).toFixed(2).replace(/\.?0+$/,"")||"0";
const wave45="";
let wtrLast45=0,wtrMl45=0;
function wtr45(){const h=H17(),g=W17(),f=Math.min(1,h.w/g),from=wtrLast45,fromMl=wtrMl45;wtrLast45=f;wtrMl45=+h.w||0;
 return`<div class="wtr45" role="slider" tabindex="0" aria-label="מים" aria-valuemin="0" aria-valuemax="${g}" aria-valuenow="${h.w}" aria-valuetext="${fmtL45(h.w)} מתוך ${g/1000} ליטר"><div class="wtr45-f" data-e="${h.w?0:1}" style="--lv:${(f*100).toFixed(1)}%;--from:${(from*100).toFixed(1)}%">${wave45}</div><div class="wtr45-c"><div class="wtr45-t"><small>מים</small><b dir="ltr"><span class="wtr45-v" data-from="${fromMl}" data-to="${+h.w||0}">${fmtL45(fromMl)}</span><i> / ${g/1000} ליטר</i></b></div><div class="wtr45-b"><button class="wtr45-btn" data-act="wtr45" data-arg="-250" aria-label="הורדת 250 מ״ל">−</button><button class="wtr45-btn" data-act="wtr45" data-arg="250" aria-label="הוספת 250 מ״ל">+</button></div></div></div>`}
const _vh45=V.home;V.home=function(){const h=_vh45();return role==="coach"?h:repBal45(h,'<div class="card wa34"',wtr45())};
function countUp45(){document.querySelectorAll(".wtr45-v[data-to]").forEach(el=>{const a=+el.dataset.from,b=+el.dataset.to;el.removeAttribute("data-to");if(a===b){el.textContent=fmtL45(b);return}
 if(matchMedia("(prefers-reduced-motion:reduce)").matches){el.textContent=fmtL45(b);return}const t0=performance.now(),D=900;const step=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=fmtL45(Math.round((a+(b-a)*e)/10)*10);if(k<1)requestAnimationFrame(step);else el.textContent=fmtL45(b)};requestAnimationFrame(step)})}
const _rc45=render;render=function(){_rc45();try{countUp45()}catch(e){}};
A.wtr45=function(a){const h=H17();h.w=Math.max(0,Math.min(10000,(+h.w||0)+(+a)));hab17Save();render()};
document.addEventListener("keydown",e=>{const w=e.target.closest&&e.target.closest(".wtr45");if(!w||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();A.wtr45(e.key==="ArrowLeft"||e.key==="ArrowUp"?250:-250)});
/* --- trainee home: the nutrition card follows the new double-ring design --- */
const _n34=nut34;nut34=function(){const r=dayRec(dayISO()),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0,items=items28(r),hasP=items.some(i=>i.p!=null&&i.p!==""),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0)*10)/10,f=n=>n.toLocaleString("en-US");
 const f1=tg?Math.min(1,eat/tg):0,f2=ptg&&hasP?Math.min(1,prot/ptg):0,r1=50,r2=39,C1=2*Math.PI*r1,C2=2*Math.PI*r2,l1=C1*f1,l2=C2*f2,left=tg-eat;
 const ring=`<div class="nh45-r"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="nh45g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab,var(--red) 55%,#fff)"/><stop offset="1" style="stop-color:var(--red)"/></linearGradient></defs><circle class="tr" cx="60" cy="60" r="${r1}" stroke-width="7"/>${l1>0?`<circle class="pg" cx="60" cy="60" r="${r1}" stroke-width="7" stroke="url(#nh45g)" stroke-dasharray="${l1} ${C1}" style="--len:${l1}"/>`:""}<circle class="tr" cx="60" cy="60" r="${r2}" stroke-width="5"/>${l2>0?`<circle class="pg p" cx="60" cy="60" r="${r2}" stroke-width="5" stroke="rgba(247,242,243,.9)" stroke-dasharray="${l2} ${C2}" style="--len:${l2}"/>`:""}</svg><div class="nh45-c"><b dir="ltr">${tg?Math.round(f1*100)+"%":"—"}</b></div></div>`;
 const kl=tg?(left>=0?"נשארו":"מעל היעד"):"נאכלו",kv=tg?Math.abs(left):eat;
 const pd=ptg&&hasP&&prot>=ptg,pl=ptg?(pd?"הגעת ליעד":"נשארו"):"נאכלו",pv=ptg?(pd?0:Math.round((ptg-(hasP?prot:0))*10)/10):(hasP?prot:0);
 const blk=(c,name,lbl,v,unit)=>`<div class="nh45-b"><i class="${c}"></i><div><small>${name} · ${lbl}</small><div class="nh45-v"><b dir="ltr">${f(v)}</b><span>${unit}</span></div></div></div>`;
 return`<button class="card nh45" data-act="go" data-arg="menu" aria-label="פתיחת התזונה">${ring}<div class="nh45-t">${blk("k","קלוריות",kl,kv,"קל׳")}${blk("p","חלבון",pl,pv,LANG==="en"?"g":"ג׳")}</div></button>`};
/* --- trainee nutrition: half calories, half protein, both filling like liquid --- */
function repBal45(h,marker,html){const i=h.indexOf(marker);if(i<0)return h;let dpt=0,j=-1;const re=/<div\b|<\/div>/g;re.lastIndex=i;let m;while((m=re.exec(h))){if(m[0]==="</div>"){dpt--;if(dpt===0){j=m.index+6;break}}else dpt++}return j<0?h:h.slice(0,i)+html+h.slice(j)}
function nutB45(){const id=nutDay||dayISO(),r=dayRec(id),eat=kcalOfRec(r),tg=+S.coachMenu?.kcal||0,ptg=+S.coachMenu?.protein||0,items=items28(r),hasP=items.some(i=>i.p!=null&&i.p!==""),prot=Math.round(items.reduce((a,i)=>a+(+i.p||0),0)*10)/10,f=n=>n.toLocaleString("en-US");
 const r1=108,r2=86,C1=2*Math.PI*r1,C2=2*Math.PI*r2,l1=C1*Math.min(1,tg?eat/tg:0),l2=C2*Math.min(1,ptg&&hasP?prot/ptg:0);
 const kn=tg?(eat>tg?`מעל ב־${f(eat-tg)}`:`נשארו ${f(tg-eat)}`):"",pn=ptg&&hasP?(prot>=ptg?"הגעת ליעד":`נשארו ${Math.round((ptg-prot)*10)/10}`):"";
 return`<div class="card br45" role="group" aria-label="קלוריות וחלבון"><div class="br45-r"><svg viewBox="0 0 240 240" aria-hidden="true"><defs><linearGradient id="br45g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab,var(--red) 55%,#fff)"/><stop offset="1" style="stop-color:var(--red)"/></linearGradient></defs><circle class="tr" cx="120" cy="120" r="${r1}" stroke-width="12"/>${l1>0?`<circle class="pg" cx="120" cy="120" r="${r1}" stroke-width="12" stroke="url(#br45g)" stroke-dasharray="${l1} ${C1}" style="--len:${l1}"/>`:""}<circle class="tr" cx="120" cy="120" r="${r2}" stroke-width="8"/>${l2>0?`<circle class="pg p" cx="120" cy="120" r="${r2}" stroke-width="8" stroke="rgba(247,242,243,.9)" stroke-dasharray="${l2} ${C2}" style="--len:${l2}"/>`:""}</svg><div class="br45-c"><small>${tg?(eat>tg?"מעל היעד":"נשארו היום"):"נאכלו היום"}</small><b dir="ltr">${f(tg?Math.abs(tg-eat):eat)}</b><span>קלוריות</span></div></div>
 <div class="br45-t"><div><small><i class="k"></i>קלוריות</small><b dir="ltr">${f(eat)}</b><em dir="ltr">${tg?`מתוך ${f(tg)}`:"אין יעד"}</em>${kn?`<u>${kn}</u>`:""}</div><div><small><i class="p"></i>חלבון</small><b dir="ltr">${hasP?prot:"—"}</b><em dir="ltr">${ptg?`מתוך ${ptg} גרם`:"אין יעד"}</em>${pn?`<u>${pn}</u>`:""}</div></div></div>`}
const _vm45=V.menu;V.menu=function(){return repBal45(_vm45(),'<div class="card d22-n"',nutB45())};

/* ================= v63: recipe library (48 recipes, search + filter, likes) and the before/after photo slider ================= */
IC.fl63='<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>';
IC.st63='<path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>';
IC.chv63='<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>';
const CATN63={l:"ירידה במשקל",c:"חיטוב",b:"עלייה במסת שריר",r:"שיקום והחלמה"},CATO63="lcbr";
let RL63=null,rlLoad63=false,rcQ63="";
const MTN63={b:"ארוחות בוקר",l:"ארוחות צהריים",d:"ארוחות ערב",s:"נשנושים",w:"מתוקים ועוגיות"};
const rcF63={cat:"",meal:"",types:[],kosher:false,veg:false,vegan:false,gf:false,liked:false,sort:""};
function rlGet63(){if(RL63)return RL63;if(!rlLoad63){rlLoad63=true;import("./recipes-lib.js").then(m=>{loadDict("recipes").catch(()=>{});RL63=m.default;render();if(modal?.t==="rcl63"||modal?.t==="rcf63")renderModal()}).catch(()=>{rlLoad63=false})}return null}
const lk63=()=>S.settings.rcLike63||(S.settings.rcLike63={});
const hid63=()=>role==="coach"?(S.settings.rcHide63||[]):(((S.coachRecipes||[]).find(x=>x&&x.id==="_cfg")||{}).hide||[]);
const own63=()=>(recipes22()||[]).filter(x=>x&&x.id!=="_cfg");
function act63(){const f=rcF63;return(f.cat?1:0)+(f.meal?1:0)+f.types.length+(f.kosher?1:0)+(f.veg?1:0)+(f.vegan?1:0)+(f.gf?1:0)+(f.liked?1:0)+(f.sort?1:0)}
function rlList63(){const L=rlGet63();if(!L)return null;const q=rcQ63.trim(),f=rcF63,hide=hid63();
 let r=L.filter(x=>[...x.cat].some(c=>!hide.includes(c)));
 if(f.cat)r=r.filter(x=>x.cat.includes(f.cat));
 if(f.meal)r=r.filter(x=>x.mt===f.meal);
 if(f.types.length)r=r.filter(x=>f.types.some(t=>x.t.startsWith(t)));
 if(f.kosher)r=r.filter(x=>x.t.includes("כשר")&&!x.t.includes("לא כשר"));
 if(f.veg)r=r.filter(x=>/צמחוני|טבעוני/.test(x.t));
 if(f.vegan)r=r.filter(x=>x.t.includes("טבעוני"));
 if(f.gf)r=r.filter(x=>x.t.includes("ללא גלוטן"));
 if(f.liked)r=r.filter(x=>lk63()[x.i]);
 if(q)r=r.filter(x=>x.n.includes(q)||x.ing.some(g=>g.includes(q)));
 if(f.sort==="p")r=r.slice().sort((a,b)=>b.p-a.p);else if(f.sort==="k")r=r.slice().sort((a,b)=>a.k-b.k);
 return r}
const rlImg63=x=>`./recipes/r${x.i}.jpg`;
const rlEm63=x=>{const t=[x.mt?MTN63[x.mt]:"",x.t,x.ca?"ערכים מחושבים":""].filter(Boolean).join(" · ");return t?`<em>${esc(t)}</em>`:""};
function rlCard63(x){const l=lk63()[x.i];return`<button class="rl63${x.ni?" noimg":""}" data-act="rl63Open" data-arg="${x.i}">${x.ni?"":`<span class="rl63-i"><img alt="" loading="lazy" src="${rlImg63(x)}" data-eh="p">${l?`<i class="rl63-s" aria-label="אהבתי">${ic("st63")}</i>`:""}</span>`}<span class="rl63-b"><b>${esc(x.n)}</b><small>${x.k} קל׳ · ${x.p} ג׳ חלבון</small><small>${x.c} ג׳ פחמימות · ${x.f} ג׳ שומן</small>${rlEm63(x)}</span></button>`}
const FLAGS63={kosher:"כשר",veg:"צמחוני",vegan:"טבעוני",gf:"ללא גלוטן",liked:"אהבתי"};
function rlTags63(){const f=rcF63,t=[];if(f.cat)t.push(["cat",CATN63[f.cat]]);if(f.meal)t.push(["meal",MTN63[f.meal]]);f.types.forEach(x=>t.push(["type:"+x,x]));Object.keys(FLAGS63).forEach(k=>{if(f[k])t.push([k,FLAGS63[k]])});if(f.sort)t.push(["sort",f.sort==="p"?"הכי הרבה חלבון":"הכי פחות קלוריות"]);
 return t.length?`<div class="act63">${t.map(([k,n])=>`<button data-act="rcfx63" data-arg="${esc(k)}" aria-label="הסרת סינון ${esc(n)}">${esc(n)} ✕</button>`).join("")}</div>`:""}
function rlBody63(){const L=rlList63();if(!L)return`<p class="s13 m40 mt16">טוען מתכונים…</p>`;
 const q=rcQ63.trim(),filt=act63()>0,own=own63().filter(x=>!q||String(x.name||"").includes(q)),hide=hid63();
 let h=rlTags63();
 if(!q&&!filt){
  if(own.length)h+=`<div class="rl63-sec"><div class="row"><h3 style="flex:1">מהמאמן</h3><span class="s12 m40">${own.length} מתכונים</span></div><div class="rc22-g mt8">${own.map(rcCard22).join("")}</div></div>`;
  CATO63.split("").filter(c=>!hide.includes(c)).forEach(c=>{const items=L.filter(x=>x.cat.includes(c)&&!x.mt);if(items.length)h+=`<div class="rl63-sec"><div class="row"><h3 style="flex:1">${CATN63[c]}</h3><span class="s12 m40">${items.length} מתכונים</span></div><div class="rc22-g mt8">${items.map(rlCard63).join("")}</div></div>`});
  Object.keys(MTN63).forEach(m=>{const items=L.filter(x=>x.mt===m);if(items.length)h+=`<div class="rl63-sec"><div class="row"><h3 style="flex:1">חיטוב · ${MTN63[m]}</h3><span class="s12 m40">${items.length} מתכונים</span></div><div class="rc22-g mt8">${items.map(rlCard63).join("")}</div></div>`})}
 else{const n=L.length+(filt?0:own.length);
  h+=`<div class="row mt12"><span class="s12 m40">${n} מתכונים</span></div>`;
  if(!n)h+=`<div class="card empty mt12"><span class="ico">${ic("food")}</span><p class="s13 m40">לא נמצאו מתכונים. נסו חיפוש אחר או פחות סינונים.</p></div>`;
  else h+=`<div class="rc22-g mt8">${(filt?[]:own).map(rcCard22).join("")}${L.map(rlCard63).join("")}</div>`}
 return h}
function rlTop63(){const n=act63();return`<div class="sbar63"><label class="srch63">${ic("search")}<input id="rcq63" type="search" enterkeyhint="search" autocomplete="off" placeholder="חיפוש מתכון או מצרך" value="${esc(rcQ63)}" aria-label="חיפוש מתכון"></label><button class="fbi63" data-act="rcf63Open" aria-label="סינון${n?` · ${n} פעילים`:""}">${ic("fl63")}${n?`<i>${n}</i>`:""}</button></div><div id="rcres63">${rlBody63()}</div>`}
const _vm63=V.menu;V.menu=function(){let h=_vm63();if(nTab22!=="rc")return h;
 const k=h.search(/<div class="rc22-g mt12">|<div class="card empty mt12">/);if(k<0)return h;
 h=h.slice(0,k)+rlTop63();const tot=(RL63?RL63.length:98);
 return h.replace(/(data-arg="rc"[^>]*>)מתכונים(?: · \d+)?/,`$1מתכונים · ${own63().length+tot}`)};
document.addEventListener("input",e=>{if(e.target?.id==="rcq63"){rcQ63=e.target.value;const b=document.getElementById("rcres63");if(b)b.innerHTML=rlBody63()}});
function rlView63(x){const l=lk63()[x.i],ing=x.ing.map(g=>g[0]==="#"?`<h4 class="rl63-g">${esc(g.slice(1))}</h4>`:`<div>${esc(g)}</div>`).join("");
 const meta=[x.sv,x.tm&&"זמן הכנה: "+x.tm,x.df&&"דרגת קושי: "+x.df].filter(Boolean).join(" · ");
 return`${x.ni?"":`<img class="rc22-hero" alt="" src="${rlImg63(x)}" data-eh="s">`}<h3 style="font-size:21px">${esc(x.n)}</h3>${x.d?`<p class="s13 m55 mt4" style="line-height:1.6">${esc(x.d)}</p>`:""}
 <p class="s12 m40 mt8">${[[...x.cat].map(c=>CATN63[c]).join(" · "),x.mt?MTN63[x.mt]:"",x.t].filter(Boolean).map(esc).join(" · ")}</p>
 <div class="rl63-n mt12"><div><b class="num">${x.k}</b><small>קל׳</small></div><div><b class="num">${x.p}</b><small>חלבון</small></div><div><b class="num">${x.c}</b><small>פחמימות</small></div><div><b class="num">${x.f}</b><small>שומן</small></div></div><p class="s12 m40 mt4" style="text-align:center">${x.ca?"ערכים למנה אחת, מחושבים לפי כמויות המרכיבים (סטייה של כ־5%)":"ערכים למנה אחת"}</p>
 ${meta?`<p class="s12 m40 mt8">${esc(meta)}</p>`:""}
 <h3 class="mt16">מצרכים</h3><div class="rc22-ing">${ing}</div>
 <h3 class="mt16">אופן ההכנה</h3>${x.st.map((s,i)=>`<p class="s14 mt8" style="line-height:1.6">${x.st.length>1?`<b>${i+1}.</b> `:""}${esc(s)}</p>`).join("")}
 ${x.tp.length?`<div class="mt12">${x.tp.map(t=>`<p class="s13 m55 mt8" style="line-height:1.6">${esc(t)}</p>`).join("")}</div>`:""}
 ${role==="coach"?"":`<div class="rl63-like"><div><b>הכנת את המתכון?</b><small>סימון כוכב עוזר לנו להמליץ לך על מתכונים דומים</small></div><button class="rl63-star ${l?"on":""}" data-act="rl63Like" data-arg="${x.i}" aria-pressed="${!!l}" aria-label="אהבתי">${ic("st63")}</button></div>`}`}
const chip63=(on,act,arg,t)=>`<button class="ch63${on?" on":""}" aria-pressed="${on}" data-act="${act}" data-arg="${arg}">${t}</button>`;
const _rm63=renderModal;renderModal=function(){const t=modal?.t;if(t!=="rcl63"&&t!=="rcf63")return _rm63();
 if(t==="rcl63"){const x=(rlGet63()||[]).find(r=>r.i===modal.id);if(!x){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="מתכון"><p class="s13 m40">טוען…</p></div></div>`;return}
  mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="${esc(x.n)}">${rlView63(x)}${role==="coach"?"":`<button class="btn mt16" data-act="rl63Log" data-arg="${x.i}">${ic("plus")} הוספה ליומן של היום</button>`}<button class="ghost" data-act="close">סגירה</button></div></div>`;return}
 const f=rcF63,vis=CATO63.split("").filter(c=>!hid63().includes(c)),n=(rlList63()||[]).length;
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="סינון"><div class="row"><h3 style="flex:1">סינון</h3><button class="s12 red" data-act="rcfc63" style="min-height:36px">ניקוי הכל</button></div>
 <h4 class="rl63-g">קטגוריה</h4><div class="w63">${chip63(!f.cat,"rcfs63","cat:","הכל")}${vis.map(c=>chip63(f.cat===c,"rcfs63","cat:"+c,CATN63[c])).join("")}</div>
 <h4 class="rl63-g">סוג ארוחה</h4><div class="w63">${chip63(!f.meal,"rcfs63","meal:","הכל")}${Object.keys(MTN63).map(m=>chip63(f.meal===m,"rcfs63","meal:"+m,MTN63[m])).join("")}</div>
 <h4 class="rl63-g">כשרות ותזונה</h4><div class="w63">${chip63(f.kosher,"rcfs63","flag:kosher","כשר")}${["בשרי","חלבי","פרווה"].map(x=>chip63(f.types.includes(x),"rcfs63","type:"+x,x)).join("")}${chip63(f.veg,"rcfs63","flag:veg","צמחוני")}${chip63(f.vegan,"rcfs63","flag:vegan","טבעוני")}${chip63(f.gf,"rcfs63","flag:gf","ללא גלוטן")}</div>
 ${role==="coach"?"":`<h4 class="rl63-g">הכנתי ואהבתי</h4><div class="w63">${chip63(f.liked,"rcfs63","flag:liked","רק מתכונים שאהבתי")}</div>`}
 <h4 class="rl63-g">מיון</h4><div class="w63">${chip63(f.sort==="p","rcfs63","sort:p","חלבון, מהגבוה לנמוך")}${chip63(f.sort==="k","rcfs63","sort:k","קלוריות, מהנמוך לגבוה")}</div>
 <button class="btn mt16" data-act="rcfd63">הצגת ${n} מתכונים</button></div></div>`};
Object.assign(A,{
 rl63Open(id){modal={t:"rcl63",id:+id};renderModal()},
 rl63Like(id){const m=lk63();if(m[id])delete m[id];else m[id]=1;store.meta();renderModal();render()},
 rl63Log(id){const x=(RL63||[]).find(r=>r.i===+id);if(!x)return;logQuick22(x.n,x.k,x.p);modal=null;renderModal();render()},
 rcf63Open(){modal={t:"rcf63"};renderModal()},
 rcfd63(){modal=null;renderModal();render()},
 rcfc63(){Object.assign(rcF63,{cat:"",meal:"",types:[],kosher:false,veg:false,vegan:false,gf:false,liked:false,sort:""});renderModal()},
 rcfs63(a){const [k,v]=String(a).split(":"),f=rcF63;
  if(k==="cat")f.cat=v;else if(k==="meal")f.meal=v;else if(k==="sort")f.sort=f.sort===v?"":v;else if(k==="type")f.types=f.types.includes(v)?f.types.filter(x=>x!==v):[...f.types,v];else if(k==="flag")f[v]=!f[v];renderModal()},
 rcfx63(a){const f=rcF63,s=String(a);if(s==="cat")f.cat="";else if(s==="meal")f.meal="";else if(s==="sort")f.sort="";else if(s.startsWith("type:"))f.types=f.types.filter(x=>x!==s.slice(5));else f[s]=false;render()},
 rcHide63(c){const h=S.settings.rcHide63||(S.settings.rcHide63=[]);const i=h.indexOf(c);if(i<0)h.push(c);else h.splice(i,1);store.meta();render();pushRecipes22()}});
/* coach: which library categories the trainees see */
const _vms63=V.menus;if(_vms63)V.menus=function(){const h=_vms63(),hide=S.settings.rcHide63||[];
 const card=`<div class="card c4-p mt16"><h3>ספריית מתכונים</h3><p class="s12 m40 mt4">98 מתכונים עם ערכים והוראות הכנה. מכבים קטגוריה כדי להסתיר אותה מהמתאמנים שלך.</p>${CATO63.split("").map(c=>`<div class="row rl63-cr"><div style="flex:1"><b>${CATN63[c]}</b></div><button class="sw63${hide.includes(c)?"":" on"}" role="switch" aria-checked="${!hide.includes(c)}" aria-label="${CATN63[c]}" data-act="rcHide63" data-arg="${c}"><i></i></button></div>`).join("")}</div>`;
 const k=h.indexOf('<div class="card c4-p mt16 rc22-sec">');return k<0?h+card:h.slice(0,k)+card+h.slice(k)};
/* before / after slider on the progress page */
function pp63set(c,p){c.style.setProperty("--p",p+"%");const s=c.querySelector("[role=slider]");if(s)s.setAttribute("aria-valuenow",Math.round(p))}
function pp63at(c,x){const r=c.getBoundingClientRect();pp63set(c,Math.min(100,Math.max(0,(x-r.left)/r.width*100)))}
document.addEventListener("pointerdown",e=>{const c=e.target.closest?.("#pp21c");if(!c)return;try{c.setPointerCapture(e.pointerId)}catch(_){}pp63at(c,e.clientX)});
document.addEventListener("pointermove",e=>{const c=document.getElementById("pp21c");if(c&&c.hasPointerCapture&&c.hasPointerCapture(e.pointerId))pp63at(c,e.clientX)});
document.addEventListener("keydown",e=>{if(e.target?.dataset?.pp63===undefined)return;const c=document.getElementById("pp21c");if(!c)return;let p=parseFloat(c.style.getPropertyValue("--p"))||50;if(e.key==="ArrowLeft")p-=5;else if(e.key==="ArrowRight")p+=5;else return;e.preventDefault();pp63set(c,Math.min(100,Math.max(0,p)))});
/* ================= v64: Google Calendar stays connected (token renewed quietly, no manual reconnect) ================= */
let gExp19=0,gCl19=null,gTry19=0,gFail19=0;
const gOn19=()=>{try{return localStorage.getItem("pt_gcal19")==="1"}catch(e){return false}};
const gOk19=()=>!!gTok19&&Date.now()<gExp19;
function gGot19(r){if(r&&r.access_token){gTok19=r.access_token;gExp19=Date.now()+Math.max(60,(+r.expires_in||3600)-120)*1000;gFail19=0;try{localStorage.setItem("pt_gcal19","1")}catch(e){}gFetch19();return true}return false}
function gClient19(){const cid=S.settings.gcal19?.clientId;if(!cid)return null;if(!gCl19)gCl19=google.accounts.oauth2.initTokenClient({client_id:cid,scope:"https://www.googleapis.com/auth/calendar.events",hint:user?.email||undefined,callback:r=>{if(!gGot19(r)){gFail19++;if(!gOn19()){gErr19="לא אישרת גישה ליומן.";render()}}},error_callback:()=>{gFail19++}});return gCl19}
function gSilent19(){if(role!=="coach"||!gOn19()||gOk19()||!S.settings.gcal19?.clientId)return;if(Date.now()-gTry19<20000||gFail19>=3)return;gTry19=Date.now();
 gLoad19(()=>{try{gClient19().requestAccessToken({prompt:""})}catch(e){gFail19++}})}
A.cal19Conn=function(){if(!S.settings.gcal19?.clientId)return;gFail19=0;gLoad19(()=>{try{gClient19().requestAccessToken()}catch(e){gErr19="החיבור ל-Google נכשל.";render()}})};
setTimeout(gSilent19,3000);setInterval(()=>{if(document.visibilityState==="visible")gSilent19()},60000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){gFail19=0;gSilent19()}});
document.addEventListener("pointerdown",()=>gSilent19(),{capture:true,passive:true});
/* v66: a trainee accepts or declines a coach's invite; terms of use and privacy inside the app. */
const LEGAL66=[
["תנאי שימוש",[
"ProTrack היא כלי לניהול אימונים ותזונה בין מאמן למתאמן. היא אינה שירות רפואי ואינה תחליף לייעוץ של רופא או דיאטן.",
"לפני שינוי משמעותי באימון או בתזונה, ובמיוחד אם יש מצב רפואי, פנו לרופא. מפסיקים פעילות שגורמת לכאב או לסחרחורת.",
"התוכניות והתפריטים נקבעים על ידי המאמן. האחריות לתוכן שהמאמן שולח היא שלו.",
"ערכי התזונה מגיעים ממאגרים ציבוריים, מהקלדה ידנית או מחישוב, וייתכנו סטיות. ערכים מחושבים מסומנים ככאלה.",
"שומרים על הסיסמה, ולא נכנסים לחשבון של אחרים או לנתונים שלא שייכים לכם.",
"השירות בפיתוח ויכול להשתנות. אין בתנאים אלה כדי לגרוע מזכויות שמוקנות לכם בדין."]],
["מדיניות פרטיות",[
"מה נשמר: פרטי החשבון (שם, דוא״ל, ובכניסה עם Google גם תמונת הפרופיל), אימונים, ריצות, משקל, מדידות, ארוחות, תמונות התקדמות, הודעות ומסמכים שחתמתם עליהם.",
"איפה: ב-Firebase של Google (הזדהות, מסד נתונים ואחסון קבצים). העיבוד עשוי להתבצע גם מחוץ לישראל. הנתונים של כל משתמש מוגנים בכללי גישה, ורק הוא רואה אותם.",
"מי עוד רואה: מאמן רואה את הנתונים שלכם רק אחרי שאישרתם את ההזמנה שלו. אפשר להתנתק בעצמכם בהגדרות (״אני״), או לבקש מהמאמן להסיר אתכם.",
"מנהל ProTrack רואה את שמות המשתמשים, אם הם מאמנים או מתאמנים ולאיזה מאמן הם מחוברים, לצורך ניהול השירות. הוא לא רואה במסך הזה אימונים, משקל, תמונות או הודעות.",
"שירותים נוספים: התראת סיום מנוחה, מאגר המוצרים וקריאת תמונה של טבלת ערכים תזונתיים עוברים דרך שרת ב-Cloudflare. תמונת הטבלה נשלחת לקריאה ואינה נשמרת בשרת. חיפוש מוצרים ופריטי מזון נשלח גם ל-Open Food Facts ול-USDA. חיבור היומן של Google הוא אופציונלי ונשמר במכשיר שלכם.",
"צילום צלחת (רק אם אישרתם): התמונה והרמז שכתבתם נשלחים ל-OpenAI לזיהוי האוכל, ואם השירות לא זמין ל-Cloudflare. ProTrack לא שומרת את התמונה. ספק הזיהוי עשוי לשמור אותה לזמן מוגבל לפי התנאים שלו.",
"וואטסאפ (רק אם המאמן חיבר אותו ואתם אישרתם): מספר הטלפון וההודעות עם המאמן עוברים דרך WhatsApp של Meta ונשמרים בשרת של ProTrack ב-Cloudflare, כדי שהמאמן יראה אותם באפליקציה. אפשר להפסיק ב״אני״, וההודעות נמחקות מ-ProTrack.",
"עוזר ה-AI של המאמן: כדי לזהות מתאמן שצריך תשומת לב, נתוני אימון, משקל, קלוריות וחלבון והודעות אחרונות מהצ׳אט נשלחים לעיבוד ב-AI של Cloudflare. שם, דוא״ל וטלפון לא מצורפים, ושם פרטי שמופיע בהודעה מוחלף. השרת של ProTrack לא שומר את הנתונים האלה. ה-AI רק מציע למאמן, ולא שולח לכם הודעות בעצמו.",
"אין פרסום, אין כלי מעקב שיווקיים ואין מכירת מידע.",
"מחיקה: בהגדרות יש מחיקה של כל נתוני האימון. למחיקת החשבון עצמו או לעיון במידע, כתבו אלינו."]],
["יצירת קשר",["protrackil1@gmail.com. אל תשלחו סיסמאות או מידע רפואי בהודעה.","עדכון אחרון: 31 בדצמבר 2026."]]];
function legalHtml66(){return LEGAL66.map(([h,ps])=>`<h4 class="mt16">${esc(h)}</h4>`+ps.map(p=>`<p class="s13 m55 mt8" style="line-height:1.7">${esc(p)}</p>`).join("")).join("")}
Object.assign(A,{
 legal66(){modal={t:"legal66"};renderModal()},
 async inv66yes(){if(modal?.busy)return;modal.busy=true;renderModal();
  try{const nm=await store.acceptInvite();modal=null;renderModal();toast(`חובר למאמן: ${nm}`);
   const fc=await store.loadFromCoach().catch(()=>({}));S.coachPlan=fc.plan||null;S.coachMenu=fc.menu||null;S.coachChat=fc.chat||null;S.coachCheckin=fc.checkin||null;S.coachRecipes=fc.recipes?.list||null;myFace=fc.face||null;S.coachBrand=fc.brand?.color||null;S.coachAcct=fc.account||null;render()}
  catch(e){console.error(e);modal.busy=false;modal.err=e?.code==="permission-denied"?"כדי לאשר צריך כתובת דוא״ל מאומתת.":"האישור נכשל. בדוק את החיבור ונסה שוב.";renderModal()}},
 async inv66no(){if(modal?.busy)return;modal.busy=true;renderModal();
  try{await store.declineInvite();modal=null;renderModal();toast("ההזמנה נדחתה")}
  catch(e){console.error(e);modal.busy=false;modal.err="הדחייה נכשלה. נסה שוב.";renderModal()}}
});
const _lg66=V.login;V.login=function(){const h=_lg66();return h.replace(/<\/div>\s*$/,'<p style="text-align:center;margin:12px 0 0"><button type="button" class="auth-link" data-act="legal66">תנאי שימוש ופרטיות</button></p></div>')};
const _rm66=renderModal;renderModal=function(){const t=modal?.t;if(t!=="inv66"&&t!=="legal66")return _rm66();
 if(t==="legal66"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="תנאי שימוש ופרטיות"><h3>תנאי שימוש ופרטיות</h3><div style="max-height:62vh;overflow:auto;margin-top:4px">${legalHtml66()}</div><div class="stack mt20"><button class="btn" data-act="close">סגירה</button></div></div></div>`;return}
 const iv=modal.inv||{},nm=iv.coachName?esc(iv.coachName):"מאמן",em=iv.coachEmail?`<span dir="ltr" style="unicode-bidi:isolate;overflow-wrap:anywhere">${esc(iv.coachEmail)}</span>`:"";
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="בקשת חיבור ממאמן"><h3>${nm} מבקש להיות המאמן שלך</h3>
 ${em?`<p class="s13 m55 mt8">הבקשה נשלחה מהחשבון ${em}</p>`:`<p class="s13 mt8" style="color:var(--redt)">לא ניתן לאמת מי שלח את הבקשה.</p>`}
 <p class="s13 m40 mt12" style="line-height:1.7">אם תאשר, המאמן יראה את האימונים, הארוחות, המשקל, המדידות והתמונות שלך, ויוכל לשלוח לך תוכניות ותפריטים. אם אינך מכיר את השולח, דחה.</p>
 ${modal.err?`<p class="s13 mt12" style="color:var(--redt)" role="alert">${esc(modal.err)}</p>`:""}
 <div class="stack mt20"><button class="btn" data-act="inv66yes"${modal.busy?" disabled":""}>אשר חיבור</button><button class="btn2" data-act="inv66no"${modal.busy?" disabled":""}>דחה את ההזמנה</button><button class="ghost" data-act="close"${modal.busy?" disabled":""}>החלט אחר כך</button></div></div></div>`};
/* v67: only the last 90 days load on the trainee's phone; a card offers the full history. */
Object.assign(A,{async all67(){if(!S.windowed||A._all67)return;A._all67=true;toast("טוען את כל ההיסטוריה…");
 try{await store.loadOlder(S);toast("ההיסטוריה המלאה נטענה")}catch(e){console.error(e);toast("הטעינה נכשלה. נסה שוב")}A._all67=false;render()}});
const win67=()=>S.windowed&&store.cloud&&role!=="coach"?`<div class="mt16" style="text-align:center"><button class="btn2" style="width:auto;min-height:36px;padding:6px 16px;font-size:13px" data-act="all67">הצג את כל ההיסטוריה</button></div>`:"";
for(const k of ["progress","workouts"]){const _v=V[k];if(typeof _v==="function")V[k]=function(){const h=_v.apply(this,arguments);return typeof h==="string"?h+win67():h}}
/* v68: the trainee can disconnect from the coach. */
let coachLink67=null;
Object.assign(A,{leave67(){modal={t:"confirm4",k:"leave67",title:"להתנתק מהמאמן?",body:"המאמן יפסיק לראות את האימונים, הארוחות, המשקל והתמונות שלך. מה שהוא כבר שלח לך נשאר אצלך. אפשר לקבל הזמנה חדשה ממנו בהמשך.",ok:"כן, התנתק"};renderModal()}});
const _yes68=A.yes4;A.yes4=function(){if(modal?.k!=="leave67")return _yes68();modal=null;renderModal();
 (wm79.on?wapi79("/consent",{on:false}).catch(()=>{}):Promise.resolve()).then(()=>store.leaveCoach()).then(()=>{coachLink67=null;toast("התנתקת מהמאמן");render()}).catch(e=>{console.error(e);toast("הניתוק נכשל. בדוק את החיבור ונסה שוב")})};
const coachRow68=()=>coachLink67&&role!=="coach"?`<button class="lr" data-act="leave67"><span class="lr-i">${ic("out")}</span><span>התנתקות מהמאמן${coachLink67.coachName?" · "+esc(coachLink67.coachName):""}</span></button>`:"";
/* v69: no inline event handlers (the page now has a content security policy that forbids them). */
Object.assign(A,{reloadApp(){location.reload()},logoutApp(){document.dispatchEvent(new Event("pt-logout"))}});
document.addEventListener("error",e=>{const t=e.target;if(t?.tagName!=="IMG"||!t.dataset?.eh)return;(t.dataset.eh==="p"?t.parentNode:t).style.display="none"},true);
/* v70: "my plan" and "my payment" for the trainee. The coach sends a small account doc when a payment is saved. */
function pushAcct70(t){if(!t?.traineeUid)return;const p=t.payment||{};store.sendToTrainee(t.traineeUid,"account",{monthly:+p.amount||0,paidUntil:p.paidUntil||"",show:t.payShow!==false}).catch(e=>console.error(e))}
const _saveT70=saveT;saveT=async function(patch,msg){await _saveT70(patch,msg);if(patch&&("payment" in patch||"payShow" in patch))pushAcct70(curT())};
const dLbl70=d=>new Date(d).toLocaleDateString(LOC,{day:"numeric",month:"numeric",year:"numeric"});
function myTrack70(){
 const pl=S.coachPlan,ac=S.coachAcct,showPay=ac&&ac.show!==false&&+ac.monthly>0;
 if(!pl&&!showPay)return"";
 let h="";
 if(pl){
  const vu=pl.validUntil||"",left=vu?daysBetween(dayISO(),vu):null,st=pl.updated||pl.created||"";
  const total=st&&vu?Math.max(1,daysBetween(dayISO(new Date(st)),vu)):0,pct=total&&left!==null?Math.max(0,Math.min(100,Math.round(100*left/total))):null;
  const chip=left===null?"":left<0?`<span class="crm-tag bad">הסתיימה</span>`:left<=7?`<span class="crm-tag mid">עומדת להיגמר</span>`:`<span class="crm-tag ok">פעילה</span>`;
  h+=`<p class="gl">המסלול שלי</p><div class="card p16"><div class="row"><b>${esc(pl.label||"התוכנית שלי")}</b>${chip}</div>
  ${st?`<div class="row mt12"><span class="m55 s13">נשלחה בתאריך</span><b class="s14">${dLbl70(st)}</b></div>`:""}
  ${vu?`<div class="row mt12"><span class="m55 s13">תאריך סיום</span><b class="s14">${dLbl70(vu)}</b></div>`:""}
  ${left!==null?`<div class="row mt12"><span class="m55 s13">ימים שנותרו</span><b class="s14">${Math.max(0,left)}</b></div>`:""}
  ${pct!==null?`<div class="bar70" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`:""}
  ${left!==null&&left<=7?`<button class="btn mt12" data-act="renew70">בקש חידוש</button>`:""}</div>`}
 if(showPay){
  const pu=ac.paidUntil||"",d=pu?daysBetween(dayISO(),pu):null;
  const chip=d===null?"":d<0?`<span class="crm-tag bad">באיחור</span>`:`<span class="crm-tag ok">שולם</span>`;
  h+=`<p class="gl">התשלום שלי</p><div class="card p16"><div class="row"><b>₪${Math.round(+ac.monthly).toLocaleString(LOC)} <small class="m55" style="font-weight:400">/ חודש</small></b>${chip}</div>
  ${pu?`<div class="row mt12"><span class="m55 s13">שולם עד</span><b class="s14">${dLbl70(pu)}</b></div>`:""}
  ${d!==null&&d<0?`<button class="btn mt12" data-act="paid70">שילמתי</button>`:""}</div>`}
 return h}
function msg70(text,ctx,toastTxt){const rec={id:uid(),date:new Date().toISOString(),text,ctx,from:"trainee"};S.messages=S.messages||[];S.messages.unshift(rec);store.put("messages",rec);toast(toastTxt);render()}
Object.assign(A,{renew70(){msg70("אשמח לחידוש התוכנית שלי","חידוש תוכנית","הבקשה נשלחה למאמן")},paid70(){msg70(`שילמתי ${Math.round(+S.coachAcct?.monthly||0)} ₪`,"תשלום","עדכנו את המאמן")}});
const _me70=V.me;V.me=function(){const h=_me70.apply(this,arguments);return role==="coach"||typeof h!=="string"?h:h.replace('<p class="gl">חשבון</p>',myTrack70()+'<p class="gl">חשבון</p>')};
/* v71: language (Hebrew / English). The text layer itself lives in src/i18n.js. */
Object.assign(IC,{globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'});
Object.assign(A,{lang70(){modal={t:"lang70"};renderModal()},setLang70(l){setLang(l)}});
const langRow71=()=>`<p class="gl">שפה</p><div class="card"><button class="lr" data-act="lang70"><span class="lr-i">${ic("globe")}</span><span>שפת האפליקציה</span><span class="lr-v">${LANG==="en"?"English":"עברית"}</span></button></div>`;
const _rm71=renderModal;renderModal=function(){if(modal?.t!=="lang70")return _rm71();
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="בחירת שפה"><h3>בחירת שפה</h3><div class="stack mt16"><button class="${LANG==="he"?"btn":"btn2"}" data-act="setLang70" data-arg="he">עברית</button><button class="${LANG==="en"?"btn":"btn2"}" data-act="setLang70" data-arg="en">English</button></div><button class="ghost mt8" data-act="close">סגירה</button></div></div>`};
const _me71=V.me;V.me=function(){const h=_me71.apply(this,arguments);if(typeof h!=="string")return h;return role==="coach"?h+langRow71():h.replace('<p class="gl">חשבון</p>',langRow71()+'<p class="gl">חשבון</p>')};
const _lg71=V.login;V.login=function(){const h=_lg71();return h.replace(/<\/div>\s*$/,'<p style="text-align:center;margin:6px 0 0"><button type="button" class="auth-link" data-act="lang70" dir="ltr">עברית · English</button></p></div>')};
/* v73: phone notifications. Settings live in S.settings.notif; the phone's address and the choices are kept by the push service
   (worker), which also sends the reminders. The app only tells it "logged a meal today" / "weighed today", never what. */
Object.assign(IC,{bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'});
const nfDef70=()=>({on:false,plan:true,chat:true,breakfast:true,breakfastAt:"12:00",dinner:true,dinnerAt:"22:00",weigh:true,weighDays:[0,3],weighAt:"08:00",weekly:true,weeklyDay:0,weeklyAt:"08:00",shabbat:true,cap:true});
const nf70=()=>({...nfDef70(),...(S.settings.notif||{})});
const nfPrefs70=()=>{const n={...nf70()};delete n.on;return{...n,lang:LANG}};
const nfPost70=(path,body)=>{if(!store.cloud||!user?.uid)return Promise.resolve(null);return store.idToken().then(t=>t?fetch(PUSH9+"/n"+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify(body)}).then(r=>r.ok?r.json():null):null).catch(()=>null)};
const nfSupported70=()=>"Notification"in window&&"serviceWorker"in navigator&&"PushManager"in window;
const nfSubscribe70=async()=>{const sub=await push9Sub();if(!sub)return false;const r=await nfPost70("/sub",{sub,prefs:nfPrefs70(),role});return !!r};
let nfBooted70=false;
function nfBoot70(){if(nfBooted70||!nf70().on||!nfSupported70()||Notification.permission!=="granted")return;nfBooted70=true;nfSubscribe70()}
const nfSeen70={meal:"",weigh:""};
const mealTypes70=rec=>[...new Set((rec?.log||[]).map(x=>x?.type).filter(Boolean))];
store.hooks.put=(col,rec)=>{
 if(!store.cloud||!user?.uid)return;
 if(col==="messages"&&rec?.from==="trainee"&&role!=="coach")nfPost70("/notify",{trainee:user.uid,kind:"chat"});
 if(!nf70().on||role==="coach")return;
 const d=dayISO();
 if(col==="meals"&&rec?.id===d){const ty=mealTypes70(rec),key=d+ty.join("");if(ty.length&&nfSeen70.meal!==key){nfSeen70.meal=key;nfPost70("/seen",{meal:true,day:d,types:ty})}}
 if(col==="weights"&&nfSeen70.weigh!==d){nfSeen70.weigh=d;nfPost70("/seen",{weigh:true,day:d})}
};
store.hooks.sent=(uid,name)=>{if(name==="plan"||name==="menu"||name==="chat")nfPost70("/notify",{trainee:uid,kind:name})};
const DAYN70=["יום ראשון","יום שני","יום שלישי","יום רביעי","יום חמישי","יום שישי","יום שבת"];
Object.assign(A,{
 async nfOn70(){
  if(!nfSupported70()){toast("הדפדפן הזה לא תומך בהתראות");return}
  if(isIOS9()){toast("באייפון צריך קודם להוסיף את האפליקציה למסך הבית");return}
  let perm=Notification.permission;if(perm==="default")perm=await Notification.requestPermission();
  if(perm!=="granted"){toast("ההתראות חסומות בטלפון. אפשר לאשר אותן בהגדרות הדפדפן");return}
  S.settings.notif={...nf70(),on:true};store.meta();
  const ok=await nfSubscribe70();
  if(!ok){S.settings.notif={...nf70(),on:false};store.meta();toast("לא הצלחנו להפעיל התראות. נסה שוב");render();return}
  toast("ההתראות הופעלו");render()},
 nfOff70(){S.settings.notif={...nf70(),on:false};store.meta();nfPost70("/off",{});toast("ההתראות כובו");render()},
 nfMaster70(){nf70().on?A.nfOff70():A.nfOn70()},
 nfTg70(k){S.settings.notif={...nf70(),[k]:nf70()[k]===false};store.meta();nfPost70("/prefs",{prefs:nfPrefs70()});render()},
 nfSet70(k,v){const n={...nf70()};n[k]=k==="weeklyDay"?+v:v;S.settings.notif=n;store.meta();nfPost70("/prefs",{prefs:nfPrefs70()});render()},
 nfDay70(i){const n={...nf70()},a=new Set(n.weighDays||[0,3]);a.has(+i)?a.delete(+i):a.add(+i);n.weighDays=[...a].sort();S.settings.notif=n;store.meta();nfPost70("/prefs",{prefs:nfPrefs70()});render()},
 async nfTest70(){const r=await nfPost70("/test",{});toast(r?"שלחנו התראת ניסיון":"לא הצלחנו לשלוח. בדוק שההתראות פעילות")}
});
document.addEventListener("change",e=>{const t=e.target;if(t?.dataset?.nf70)A.nfSet70(t.dataset.nf70,t.value)});
const nfTg70=(k,n)=>`<span class="nfs70${n[k]===false?"":" on"}">${n[k]===false?"כבוי":"מופעל"}</span><span class="tgl${n[k]===false?" off":""}"></span>`;
const nfSel70=(k,v,opts)=>`<select class="field sm" style="width:auto;min-width:0;padding:6px 8px" data-nf70="${k}" aria-label="${esc(opts.find(o=>o[0]===v)?.[1]||"")}">${opts.map(o=>`<option value="${o[0]}"${o[0]===v?" selected":""}>${o[1]}</option>`).join("")}</select>`;
const nfTime70=(k,v,label)=>`<input class="field sm" type="time" dir="ltr" style="width:auto;min-width:0;padding:6px 8px" data-nf70="${k}" value="${esc(v)}" aria-label="${esc(label)}">`;
function nfCard70(){
 const n=nf70(),coach=role==="coach",ios=isIOS9();
 const row=(k,label,sub,extra="")=>`<div class="lr" style="gap:8px"><span style="flex:1">${label}${sub?`<small class="s12 m40" style="display:block;line-height:1.35">${sub}</small>`:""}</span>${extra}<button class="tglb70" data-act="nfTg70" data-arg="${k}" role="switch" aria-checked="${n[k]!==false}" aria-label="${esc(label)}">${nfTg70(k,n)}</button></div>`;
 let h=`<p class="gl">התראות</p><div class="card"><button class="lr" data-act="nfMaster70" role="switch" aria-checked="${n.on}"><span class="lr-i">${ic("bell")}</span><span style="flex:1">התראות במכשיר הזה</span><span class="nfs70${n.on?" on":""}">${n.on?"מופעל":"כבוי"}</span><span class="tgl${n.on?"":" off"}"></span></button></div>${n.on?"":`<button class="btn mt12" data-act="nfOn70">הפעל התראות</button>`}`;
 if(ios&&!n.on)h+=`<p class="s12 m40 mt8" style="line-height:1.6;padding:0 6px">באייפון: כדי לקבל התראות צריך קודם להוסיף את האפליקציה למסך הבית (שיתוף ← הוספה למסך הבית), ורק מגרסה 16.4 של iOS.</p>`;
 if(!n.on)return h;
 h+=`<p class="gl">${coach?"ממתאמנים":"מהמאמן"}</p><div class="card">${coach?row("chat","הודעה חדשה ממתאמן",""):row("plan","תוכנית או תפריט חדשים","")+row("chat","הודעה חדשה בצ׳אט","")}</div>`;
 if(!coach){
  const ctl=html=>`<div class="nfctl70">${html}</div>`;
  const rrow=(k,label,sub,controls)=>`<div class="nfrow70"><div class="lr" style="gap:8px;padding-bottom:6px"><span style="flex:1">${label}${sub?`<small class="s12 m40" style="display:block;line-height:1.35">${sub}</small>`:""}</span><button class="tglb70" data-act="nfTg70" data-arg="${k}" role="switch" aria-checked="${n[k]!==false}" aria-label="${esc(label)}">${nfTg70(k,n)}</button></div>${n[k]!==false?ctl(controls):""}</div>`;
  const days=(n.weighDays||[0,3]);
  h+=`<p class="gl">תזכורות</p><div class="card">${rrow("breakfast","ארוחת בוקר לא תועדה","תזכורת אם עד השעה שבחרת לא תועדה ארוחת בוקר",`<span class="m55 s12">עד השעה</span>${nfTime70("breakfastAt",n.breakfastAt,"שעה")}`)}${rrow("dinner","ארוחת ערב לא תועדה","תזכורת אם עד השעה שבחרת לא תועדה ארוחת ערב",`<span class="m55 s12">עד השעה</span>${nfTime70("dinnerAt",n.dinnerAt,"שעה")}`)}${rrow("weigh","להישקל","רק אם לא נשקלת באותו יום",`<span class="m55 s12">בשעה</span>${nfTime70("weighAt",n.weighAt,"שעה")}<span class="nfdays70">${[0,1,2,3,4,5,6].map(i=>`<button class="chip sm${days.includes(i)?" on":""}" data-act="nfDay70" data-arg="${i}" aria-pressed="${days.includes(i)}" aria-label="${DAYN70[i]}">${WD7[i]}</button>`).join("")}</span>`)}${rrow("weekly","תזכורת שבועית","בכל שבוע, ביום ובשעה שבחרת",`${nfSel70("weeklyDay",String(n.weeklyDay??0),DAYN70.map((d,i)=>[String(i),d]))}<span class="m55 s12">בשעה</span>${nfTime70("weeklyAt",n.weeklyAt,"שעה")}`)}</div>
 <p class="gl">שקט</p><div class="card">${row("shabbat","לא להפריע בשבת","משישי ב-16:00 עד מוצאי שבת")}${row("cap","עד 2 תזכורות ביום","")}</div>`;}
 else h+=`<p class="gl">שקט</p><div class="card">${row("shabbat","לא להפריע בשבת","משישי ב-16:00 עד מוצאי שבת")}</div>`;
 return h+`<button class="btn2 mt12" data-act="nfTest70">שלח התראת ניסיון</button><button class="btn2 mt8 nfoff70" data-act="nfOff70">כבה את כל ההתראות</button>`}
const _me73=V.me;V.me=function(){const h=_me73.apply(this,arguments);if(typeof h!=="string"||!store.cloud||!nfSupported70())return h;return role==="coach"?h.replace(/<p class="gl">שפה<\/p>/,nfCard70()+'<p class="gl">שפה</p>'):h.replace('<p class="gl">שפה</p>',nfCard70()+'<p class="gl">שפה</p>')};
/* ================= v74: result cards (wins filters, before/after card, brand, PNG download) ================= */
const tm74=e=>((S.settings.tmeta||(S.settings.tmeta={}))[e]||(S.settings.tmeta[e]={}));
const RS74={};let rsAt74=0,rsBusy74=false,wr74={cat:"big"},ce74=null;
function loadRes74(){if(rsBusy74||Date.now()-rsAt74<6e5)return;rsBusy74=true;
 Promise.all(trainees.filter(t=>t.traineeUid).map(t=>store.loadResult(t.traineeUid).then(r=>{RS74[t.email]=r}).catch(e=>console.error(e)))).finally(()=>{rsBusy74=false;rsAt74=Date.now();if(view==="wres")render()})}
function st74(t){const r=RS74[t.email];if(!r||!r.w0||!r.w1)return null;const d=+r.w1.kg-+r.w0.kg,wk=Math.max(1,Math.round((new Date(r.w1.date)-new Date(r.w0.date))/6048e5));return{d,pct:d/+r.w0.kg*100,wk,fast:Math.abs(d)/wk,w0:r.w0,w1:r.w1}}
const kg74=d=>`<bdi>${d>0?"+":"−"}${Math.abs(d).toFixed(1)}</bdi> ק״ג`;
const CAT74=[["big","הכי גדול"],["imp","הכי מרשים"],["fast","הכי מהר"],["built","הכי בנוי ★"],["toned","הכי חטוב ★"],["old","הכי מבוגר"],["young","הכי צעיר"]];
function rows74(c){const o=[];trainees.forEach(t=>{const s=st74(t),m=tm74(t.email);let v=null,txt="";
  if(c==="big"&&s){v=Math.abs(s.d);txt=`${kg74(s.d)} · ${s.wk} שבועות`}
  else if(c==="imp"&&s){v=Math.abs(s.pct);txt=`<bdi>${Math.abs(s.pct).toFixed(1)}%</bdi> ממשקל ההתחלה · ${kg74(s.d)}`}
  else if(c==="fast"&&s&&s.wk>=4){v=s.fast;txt=`<bdi>${s.fast.toFixed(2)}</bdi> ק״ג בשבוע · ${s.wk} שבועות`}
  else if(c==="built"||c==="toned"){const r=c==="built"?m.rb:m.rt;v=r||0;txt=r?`<span class="st74">${"★".repeat(r)}${"☆".repeat(5-r)}</span>`:"עוד לא דורג"}
  else if((c==="old"||c==="young")&&m.age){v=c==="old"?m.age:-m.age;txt=`גיל ${m.age}`}
  if(v!==null)o.push({t,v,txt})});
 return o.sort((a,b)=>b.v-a.v)}
V.wres=function(){if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 loadRes74();const c=wr74.cat,rs=rows74(c);
 const chips=`<div class="chips74" role="tablist" aria-label="קטגוריה">${CAT74.map(([k,l])=>`<button role="tab" aria-selected="${c===k}" class="${c===k?"on":""}" data-act="wcat74" data-arg="${k}">${l}</button>`).join("")}</div>`;
 const list=rs.length?rs.map((x,i)=>`<button class="w74" data-act="wcard74" data-arg="${esc(x.t.email)}"><b class="lb18-n${i?"":" top"}">${i+1}</b>${crmav(x.t)}<span class="w74-m"><b>${esc(x.t.name)}</b><small>${x.txt}</small></span><span class="m30">${ic("left")}</span></button>`).join(""):`<p class="s13 m40 mt16">${rsBusy74?"טוען תוצאות…":(c==="old"||c==="young")?"עוד לא הוזן גיל. אפשר להוסיף גיל בכרטיס של כל מתאמן, או בהזמנת מתאמן חדש.":"אין עדיין נתונים לקטגוריה הזו."}</p>`;
 return`${isDesk()?"":back("wins")}`+c4head("תוצאות לשיתוף","לפי כל תקופת המעקב",`<button class="btn2" data-act="go" data-arg="wins">ניצחונות</button>`)+`${chips}<div class="stack mt12">${list}</div><p class="s12 m40 mt16" style="line-height:1.6">לחיצה על מתאמן פותחת כרטיס לפני/אחרי להורדה. ״הכי בנוי״ ו״הכי חטוב״ הם דירוג שלך לפי התמונות, כי אי אפשר לחשב אותם ממספרים.</p>`};
A.wcat74=k=>{wr74.cat=k;render()};
WIDE.push("wres");
{const _w=V.wins;V.wins=function(){const h=_w();return h.replace('<div class="w18g mt16">',`<button class="card c4-p wl74" data-act="go" data-arg="wres">${ic("trophy")}<span style="flex:1"><b>תוצאות לשיתוף</b><small class="s12 m40" style="display:block">הכי גדול, מרשים, בנוי, חטוב, מהר, מבוגר וצעיר. כרטיס לפני/אחרי לאינסטגרם.</small></span><span class="m30">${ic("left")}</span></button><div class="w18g mt16">`)}}
/* card editor */
const C74D=[["k1","קלאסי"],["k2","מעוגל"],["k3","כותרת"],["k4","זוהר"],["k5","חץ"]];
const cardC74=()=>{const b=S.settings.cardBrand||{};return{c1:okHex29(b.c1)?b.c1:brand29(),c2:okHex29(b.c2)?b.c2:"#ffffff",logo:b.logo||null}};
function nm74(t){const n=(t.name||"").trim();if(ce74.nm==="none"||!n)return"";if(ce74.nm==="full")return n;return n.split(/\s+/).map(w=>w[0]).join(".")+"."}
function card74(){const t=trainees.find(x=>x.email===ce74.em);if(!t)return"";const r=RS74[ce74.em]||{},s=st74(t)||{},ph=ce74.ph||{},B=cardC74(),e=ce74;
 const wk=s.wk||"",d=s.d!=null?s.d:null,res=d!=null?`<bdi dir="ltr">${d>0?"+":"−"}${Math.abs(d).toFixed(1)}</bdi> ק״ג`:"",name=nm74(t),a=r.w1?.kg??"",b=r.w0?.kg??"";
 const P=(img,lab,kg)=>`<div class="ph c74-ph">${img?`<img alt="" src="${esc(img)}">`:`<span class="c74-np">אין תמונה</span>`}<em>${lab}</em><span class="kg">${kg!==""?`${kg}`:""}</span></div>`;
 const L=B.logo?`<img class="lg" alt="" src="${esc(B.logo)}">`:`<span class="lgph">${esc(e.biz||S.settings.cardBrand?.biz||"הלוגו שלך")}</span>`;
 const TT=e.title?`<div class="ttl">${esc(e.title)}</div>`:"";
 const who=name?`התהליך של ${esc(name)} · `:"",wks=wk?`${wk} שבועות`:"";
 const T={
 k1:()=>`<div class="ig k1"><div class="dots"></div>${L}${TT}<div class="lab"><span>אחרי</span><span>לפני</span></div><div class="two">${P(ph.src1,"אחרי",a)}${P(ph.src0,"לפני",b)}</div><div class="cap2"><b>${res}</b>${who}${wks}</div></div>`,
 k2:()=>`<div class="ig k2">${e.title?TT:`<h4>עם תוצאות <span>לא מתווכחים</span></h4>`}<div class="two">${P(ph.src1,"אחרי",a)}${P(ph.src0,"לפני",b)}</div><div class="ft2">${L}</div></div>`,
 k3:()=>`<div class="ig k3"><div class="bn">${L}<b>${esc(name)}</b></div><div class="two"><div class="col"><span class="tg">אחרי</span>${P(ph.src1,"",a)}<span class="rbn">משקל ${a} ק״ג</span></div><div class="col"><span class="tg">לפני</span>${P(ph.src0,"",b)}<span class="rbn">משקל ${b} ק״ג</span></div></div><div class="bot">${TT}${res} ${wks?`ב־${wks}`:""}</div></div>`,
 k4:()=>`<div class="ig k4">${L}${TT}<div class="lab"><span>אחרי</span><span>לפני</span></div><div class="two">${P(ph.src1,"",a)}${P(ph.src0,"",b)}</div><div class="pill">${wks||"התוצאה"}</div><small>${res}</small></div>`,
 k5:()=>`<div class="ig k5">${L}${TT}<div class="lab"><b>אחרי</b><b>לפני</b></div><div class="two">${P(ph.src1,"",a)}${P(ph.src0,"",b)}</div><div class="arr">←</div><div class="res5">${wks?`שינוי של ${wks} · `:""}${res}</div></div>`};
 const cl=(e.kg?"":" h-kg")+(e.tag?"":" h-tag")+(e.res?"":" h-res")+(e.lg?"":" h-lg");
 return`<div id="cardOut74" class="cardwrap ${e.size}${cl}" data-bg="${esc(e.bg)}" data-frame="${esc(e.fr)}" data-font="${esc(e.fo)}" style="--b1:${B.c1};--b2:${B.c2};width:${e.size==="sz9"?240:320}px" dir="rtl">${T[e.design]()}</div>`}
const sel74=(k,v,opts)=>`<select class="field sm" data-in="c74" data-k="${k}">${opts.map(([a,b])=>`<option value="${a}"${a===v?" selected":""}>${b}</option>`).join("")}</select>`;
V.wcard=function(){if(!ce74)return`<p class="s13 m40">בחר מתאמן.</p>`;const t=trainees.find(x=>x.email===ce74.em);if(!t)return back("wres");const e=ce74,B=cardC74(),m=tm74(t.email),s=st74(t);
 const chipRow=(k,items)=>`<div class="chips74">${items.map(([a,b])=>`<button class="${e[k]===a?"on":""}" data-act="c74set" data-arg="${k}|${a}">${b}</button>`).join("")}</div>`;
 const stars=(k)=>[1,2,3,4,5].map(i=>`<button class="star74${(m[k]||0)>=i?" on":""}" data-act="c74rate" data-arg="${k}|${i}" aria-label="${i}">★</button>`).join("");
 const warn=!s?`<p class="s12 red mt8">חסרות שתי מדידות משקל, לכן אין שורת תוצאה.</p>`:"";
 return`${isDesk()?"":back("wres")}`+c4head(esc(t.name),"כרטיס לפני/אחרי")+`<div class="w74g">
 <div><div id="cardArea74">${card74()}</div>${e.loading?`<p class="s12 m40 mt8">טוען תמונות…</p>`:!(e.ph&&(e.ph.src0||e.ph.src1))?`<p class="s12 m40 mt8">אין למתאמן תמונות התקדמות. הכרטיס יוצג בלי תמונות.</p>`:""}${warn}
 <button class="btn mt12" data-act="c74dl">הורדת התמונה (PNG)</button></div>
 <div class="stack">
 <div class="card p16"><p class="s13 m55">עיצוב</p>${chipRow("design",C74D)}<p class="s13 m55 mt12">גודל</p>${chipRow("size",[["sz4","פוסט 4:5"],["sz1","ריבוע 1:1"],["sz9","סטורי 9:16"]])}</div>
 <div class="card p16 stack"><p class="s13 m55">מראה</p>
  <label class="s12 m55">רקע${sel74("bg",e.bg,[["","לפי העיצוב"],["black","שחור"],["white","בהיר"],["grad","מדורג בצבע המותג"],["glow","הילה בצבע המותג"],["dots","נקודות"],["stripes","פסים אלכסוניים"]])}</label>
  <label class="s12 m55">מסגרת לתמונות${sel74("fr",e.fr,[["","לפי העיצוב"],["round","מעוגלת"],["sharp","חדה"],["thick","עבה בצבע המותג"],["glow","זוהרת"]])}</label>
  <label class="s12 m55">גופן${sel74("fo",e.fo,[["","רגיל"],["wide","עבה ורחב"],["serif","סריף"],["round","עגול"]])}</label>
  <label class="s12 m55">כותרת על הכרטיס<input class="field sm" data-in="c74" data-k="title" value="${esc(e.title)}" placeholder="למשל: התוצאות מדברות" maxlength="40"></label>
  <label class="s12 m55">שם המתאמן על הכרטיס${sel74("nm",e.nm,[["ini","ראשי תיבות"],["full","שם מלא"],["none","בלי שם"]])}</label>
  <div class="c74-tg">${[["kg","משקל על התמונות"],["tag","תוויות לפני/אחרי"],["res","שורת תוצאה"],["lg","לוגו"]].map(([k,l])=>`<label><input type="checkbox" data-in="c74" data-k="${k}"${e[k]?" checked":""}> ${l}</label>`).join("")}</div></div>
 <div class="card p16 stack"><p class="s13 m55">המותג שלי</p>
  <div class="row" style="gap:12px"><label class="s12 m55">צבע ראשי<input type="color" class="c74-col" data-in="c74b" data-k="c1" value="${B.c1}"></label><label class="s12 m55">צבע משני<input type="color" class="c74-col" data-in="c74b" data-k="c2" value="${B.c2}"></label></div>
  <label class="s12 m55">שם העסק (אם אין לוגו)<input class="field sm" data-in="c74" data-k="biz" value="${esc(e.biz||"")}" maxlength="24"></label>
  <label class="btn2 c74-up">${B.logo?"החלפת לוגו":"העלאת לוגו (PNG / JPG)"}<input type="file" id="logoIn74" accept="image/png,image/jpeg" hidden></label>${B.logo?`<button class="btn2" data-act="c74nologo">הסרת הלוגו</button>`:""}
  <p class="s12 m40">הלוגו והצבעים נשמרים ויופיעו בכל הכרטיסים.</p></div>
 <div class="card p16 stack"><p class="s13 m55">פרטי המתאמן (נשמרים אצלך בלבד)</p>
  <label class="s12 m55">גיל<input class="field sm" type="number" min="10" max="99" inputmode="numeric" data-in="c74age" value="${m.age||""}"></label>
  <div class="row s13"><span>דירוג ״הכי בנוי״</span><span class="stars74">${stars("rb")}</span></div>
  <div class="row s13"><span>דירוג ״הכי חטוב״</span><span class="stars74">${stars("rt")}</span></div></div>
 </div></div>`};
WIDE.push("wcard");
IN.c74=(v,el)=>{if(!ce74)return;const k=el.dataset.k;ce74[k]=el.type==="checkbox"?(el.checked?1:0):v;const a=document.getElementById("cardArea74");if(a)a.innerHTML=card74()};
IN.c74b=(v,el)=>{const b=S.settings.cardBrand||(S.settings.cardBrand={});b[el.dataset.k]=v;store.meta();const a=document.getElementById("cardArea74");if(a)a.innerHTML=card74()};
IN.c74age=v=>{const n=parseInt(v);tm74(ce74.em).age=n>=10&&n<=99?n:0;store.meta()};
A.wcard74=em=>{ce74={em,design:"k1",size:"sz4",bg:"",fr:"",fo:"",title:"",nm:"ini",kg:1,tag:1,res:1,lg:1,biz:"",ph:null,loading:true,...(S.settings.cardPref||{}),em};go("wcard");const t=trainees.find(x=>x.email===em);
 if(t?.traineeUid)store.loadResult(t.traineeUid,true).then(r=>{if(!ce74||ce74.em!==em)return;RS74[em]=r.w0&&r.w1?r:RS74[em]||r;ce74.ph={src0:r.p0?.src||"",src1:r.p1?.src||""};ce74.loading=false;if(view==="wcard")render()}).catch(()=>{if(ce74){ce74.loading=false;render()}});else{ce74.loading=false}};
A.c74set=a=>{const[k,v]=a.split("|");ce74[k]=v;S.settings.cardPref={...(S.settings.cardPref||{}),design:ce74.design,size:ce74.size};store.meta();render()};
A.c74rate=a=>{const[k,v]=a.split("|"),m=tm74(ce74.em);m[k]=m[k]===+v?0:+v;store.meta();render()};
A.c74nologo=()=>{(S.settings.cardBrand||(S.settings.cardBrand={})).logo=null;store.meta();render()};
document.addEventListener("change",e=>{if(e.target.id!=="logoIn74")return;const f=e.target.files[0];if(!f)return;const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{const s=Math.min(1,320/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);(S.settings.cardBrand||(S.settings.cardBrand={})).logo=c.toDataURL("image/png");store.meta();render()};im.onerror=()=>{URL.revokeObjectURL(u);toast("לא הצלחתי לקרוא את הקובץ")};im.src=u});
function inl74(src,dst){const cs=getComputedStyle(src);let s="";for(const p of cs)s+=`${p}:${cs.getPropertyValue(p)};`;dst.setAttribute("style",s);for(let i=0;i<src.children.length;i++)inl74(src.children[i],dst.children[i])}
async function png74(){const el=document.getElementById("cardOut74");if(!el)throw new Error("no card");const w=el.offsetWidth,h=el.offsetHeight,c=el.cloneNode(true);inl74(el,c);c.setAttribute("xmlns","http://www.w3.org/1999/xhtml");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(c)}</foreignObject></svg>`;
 const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)});
 const sc=1080/w,cv=document.createElement("canvas");cv.width=1080;cv.height=Math.round(h*sc);const x=cv.getContext("2d");x.scale(sc,sc);x.drawImage(im,0,0,w,h);
 return await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error("blob")),"image/png"))}
A.c74dl=async()=>{try{const b=await png74(),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=`protrack-${ce74.design}-${ce74.size.slice(2)}.png`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4e3);toast("התמונה ירדה")}catch(e){console.error(e);toast("לא הצלחתי ליצור את התמונה")}};
/* ================= v75: share a photo of the finished workout (photo + small sticker + "Built by ProTrack") ================= */
const WS75=[["a","סרגל"],["b","עיגול"],["c","צ׳יפים"],["d","זכוכית"],["e","מספר גדול"]];
function wdata75(){const s=sess,w=S.workouts.find(x=>x.id===s?.savedId),done=s.sets.filter(x=>x.done),vol=Math.round(done.reduce((a,x)=>a+(x.bodyweight?0:(+x.weight||0)*(+x.reps||0)),0)),mn=w?.duration_minutes||Math.max(1,Math.round((Date.now()-s.started)/6e4)),d=new Date(),dd=`${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()}`;
 return{n:S.workouts.length+(w?0:1),vol,mn,dd,ds:dd.slice(0,5)}}
function stk75(v,d){const n=d.n,k=d.vol.toLocaleString("en-US");
 const T={a:`<div class="vAt"><small>האימון ה־${n}</small></div><div class="vA"><div><b>${d.ds}</b><small>תאריך</small></div><div><b>${d.mn}</b><small>דקות</small></div><div><b>${k}</b><small>ק״ג</small></div></div>`,
 b:`<div class="vB"><div class="n"><span>${n}<small>אימון</small></span></div><div class="t"><b>האימון ה־${n}</b><span>${d.dd} · ${d.mn} דק׳ · ${k} ק״ג</span></div></div>`,
 c:`<div class="vC"><i><b>${d.mn}</b> דק׳</i><i><b>${k}</b> ק״ג</i><i>${d.ds}</i></div><div class="vCt">אימון ${n}</div>`,
 d:`<div class="vD"><small>האימון ה־${n}</small><b>${d.dd}</b><div class="r"><span><b>${d.mn}</b>דקות</span><span><b>${k}</b>ק״ג</span></div></div>`,
 e:`<div class="vE"><div class="big">${k}<small> ק״ג</small></div><div class="ln"></div><b>האימון ה־${n}</b><span>${d.mn} דק׳ · ${d.dd}</span></div>`};return T[v]}
function wcard75(){const w=modal.w75,d=w.d,c=cardC74?cardC74():{c1:brand29()};
 return`<div id="wOut75" class="cardwrap w75c ${w.size}" style="--b1:${c.c1};width:${w.size==="sz9"?240:300}px" dir="rtl"><div class="story">${w.photo?`<img class="w75-p" alt="" src="${esc(w.photo)}">`:""}${w.photo?"":`<div class="hint">בלי תמונה</div>`}<div class="shade"></div>${stk75(w.v,d)}<div class="ft">Built by <b>ProTrack</b></div></div></div>`}
function whtml75(){return`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="שיתוף סיכום האימון"><div class="w75-h"><b>שיתוף סיכום האימון</b><button class="mini" data-act="w75x">סגור</button></div><div id="w75Area" class="w75-a">${wcard75()}</div><div class="w75-sh"><button class="btn2" data-act="w75save"${modal.w75.saved?" disabled":""}>${modal.w75.saved?"נשמר ✓":"שמור"}</button><button class="btn" data-act="w75share">${ic("send")} שיתוף</button></div></div></div>`}
const _rm75=renderModal;renderModal=function(){if(modal?.t==="w75"){mroot.innerHTML=whtml75();return}return _rm75()};
{const _s9=sumHtml9;sumHtml9=function(){return _s9().replace('<div class="s9-go">',`<div class="s9-go"><button class="ghost" data-act="w75open" style="margin-bottom:8px">${ic("send")} צילום סיכום לשיתוף</button>`)}}
A.w75open=()=>{if(!sess)return;const d=wdata75(),prev=modal,inp=document.createElement("input");inp.type="file";inp.accept="image/*";inp.setAttribute("capture","environment");inp.style.display="none";document.body.appendChild(inp);
 inp.onchange=()=>{const f=inp.files[0];inp.remove();if(!f)return;const im=new Image(),u=URL.createObjectURL(f);
  im.onload=()=>{const k=Math.min(1,1080/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);let q=.86,raw=c.toDataURL("image/jpeg",q);while(raw.length>700000&&q>.4){q-=.1;raw=c.toDataURL("image/jpeg",q)}modal={t:"w75",w75:{d,v:"e",size:"sz9",photo:raw,wid:sess.savedId||null,saved:false},prev};renderModal()};
  im.onerror=()=>{URL.revokeObjectURL(u);toast("לא הצלחתי לקרוא את התמונה")};im.src=u};
 inp.addEventListener("cancel",()=>inp.remove());inp.click()};
A.w75save=async()=>{const w=modal?.w75;if(!w||w.saved||w.saving)return;w.saving=true;const owner=S;try{const rec=await store.addPhoto(w.photo,uid(),{workoutId:w.wid,kind:"workout"});if(S!==owner)return;S.photos=[rec,...(S.photos||[]).filter(p=>p.id!==rec.id)];w.saved=true;w.saving=false;if(modal?.t==="w75")renderModal();toast("נשמר בתמונות המעקב")}catch(e){console.error(e);w.saving=false;toast("לא הצלחתי לשמור את התמונה")}};
A.w75x=()=>{const p=modal?.prev;modal=p||null;renderModal()};
async function png75(){const el=document.getElementById("wOut75");if(!el)throw new Error("no card");const w=el.offsetWidth,h=el.offsetHeight,c=el.cloneNode(true);inl74(el,c);c.setAttribute("xmlns","http://www.w3.org/1999/xhtml");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(c)}</foreignObject></svg>`;
 const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)});
 const sc=1080/w,cv=document.createElement("canvas");cv.width=1080;cv.height=Math.round(h*sc);const x=cv.getContext("2d");x.scale(sc,sc);x.drawImage(im,0,0,w,h);
 return await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error("blob")),"image/png"))}
A.w75dl=async()=>{try{const b=await png75(),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download="protrack-workout.png";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4e3);toast("התמונה נשמרה")}catch(e){console.error(e);toast("לא הצלחתי ליצור את התמונה")}};
A.w75share=async()=>{try{const b=await png75(),f=new File([b],"protrack-workout.png",{type:"image/png"});
 if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:"Built by ProTrack"});return}
 await A.w75dl();toast("השיתוף לא נתמך במכשיר הזה, התמונה נשמרה")}catch(e){if(e&&e.name==="AbortError")return;console.error(e);toast("לא הצלחתי לשתף")}};
/* ================= v76: exercise library (10,129 exercises, loaded only when opened) ================= */
const XL76={rows:null,loading:false,err:false,q:"",m:"",t:"",e:"",l:"",shown:60};
const XM76={"ארבע ראשי":"רגליים","ליבה":"בטן","גוף מלא":"כל הגוף","גב עליון":"גב","אלכסוניים":"בטן","רחב גבי":"גב","המסטרינג":"ירך אחורית","גב תחתון":"גב","מרחיקים":"רגליים","מקרבים":"רגליים","כופפי ירך":"רגליים","טרפזים":"גב"};
const xobj76=r=>({name:r[0],en:r[1],muscles:XM76[r[2]]||r[2],equip:r[3],home:r[4]!=="חדר כושר",sets:3,reps:10,repsLabel:"8-12",weight:r[3]==="משקל גוף"?"bw":0,rest:90,restLabel:"90 שנ׳",guide:"",img:"",tips:r[8]?[r[8]]:[],video:"https://www.youtube.com/watch?v="+r[6],base:false,ext:true});
let pickN76=100;const xcat76=r=>catOf({muscles:XM76[r[2]]||r[2]});
A.pickMore76=()=>{pickN76+=100;const el=document.getElementById("pickList");if(el)el.innerHTML=pickList(pickQ)};
function xlFind76(n){const r=XL76.rows&&XL76.rows.find(x=>x[0]===n);return r?xobj76(r):null}
function xlSearch76(q,keep,max){if(!XL76.rows||!q)return[];const k=xn76(q).split(" ").filter(Boolean),o=[];for(const r of XL76.rows){if(k.every(w=>r.k.includes(w))){const e=xobj76(r);if(keep(e)){o.push(e);if(o.length>=max)break}}}return o}
const xn76=s=>String(s).toLowerCase().replace(/[֑-ׇ'"׳״\-]/g,"").replace(/\s+/g," ");
function xload76(){if(XL76.rows||XL76.loading)return;XL76.loading=true;XL76.err=false;
 fetch("./exercise-library.json").then(r=>{if(!r.ok)throw new Error("http");return r.json()}).then(a=>{a.forEach(r=>r.k=xn76(r[0]+" "+r[1]));XL76.rows=a;XL76.loading=false;if(view==="exlib")render();const ll=document.getElementById("libList");if(ll)ll.innerHTML=libList();if(modal?.t==="picker"){const pl=document.getElementById("pickList");if(pl)pl.innerHTML=pickList(pickQ)}}).catch(e=>{console.error(e);XL76.loading=false;XL76.err=true;if(view==="exlib")render();if(modal?.t==="picker"){const pl=document.getElementById("pickList");if(pl)pl.innerHTML=pickList(pickQ)}})}
function xhits76(){const q=xn76(XL76.q.trim()),w=q?q.split(" "):[];let h=XL76.rows.filter(r=>(!XL76.m||r[2]===XL76.m)&&(!XL76.t||r[4]===XL76.t)&&(!XL76.e||r[3]===XL76.e)&&(!XL76.l||r[5]===XL76.l)&&w.every(x=>r.k.includes(x)));
 if(q){const sc=r=>(xn76(r[0]).startsWith(q)||xn76(r[1]).startsWith(q)?0:1000)+r[0].length;h.sort((a,b)=>sc(a)-sc(b))}return h}
const xcard76=r=>`<article class="card xl76-c"><h3>${esc(r[0])}</h3><div class="xl76-en" dir="ltr">${esc(r[1])}</div><div class="xl76-t"><span class="on">${esc(r[2])}</span><span>${esc(r[3])}</span><span>${esc(r[4])}</span>${r[5]?`<span>${esc(r[5])}</span>`:""}</div>${r[8]?`<p class="s13 m55" style="line-height:1.55">${esc(r[8])}</p>`:""}<div class="xl76-v"><a class="chip sm xl76-a on" href="https://www.youtube.com/watch?v=${esc(r[6])}" target="_blank" rel="noopener">${ic("play")}סרטון הדרכה</a>${r[7]?`<a class="chip sm xl76-a" href="https://www.youtube.com/watch?v=${esc(r[7])}" target="_blank" rel="noopener">סרטון נוסף</a>`:""}</div></article>`;
function xlist76(){const h=xhits76();return{n:h.length,html:h.slice(0,XL76.shown).map(xcard76).join(""),more:h.length>XL76.shown}}
function xopts76(k,all){const c={};XL76.rows.forEach(r=>{if(r[k])c[r[k]]=(c[r[k]]||0)+1});return`<option value="">${all}</option>`+Object.keys(c).sort((a,b)=>c[b]-c[a]).map(v=>`<option value="${esc(v)}">${esc(v)} (${c[v]})</option>`).join("")}
V.exlib=function(){xload76();const hd=`${isDesk()?"":back("me")}`+c4head("מאגר תרגילים","חדר כושר, משקל גוף ואימון ביתי");
 if(XL76.err)return hd+`<div class="card p16 mt16"><p class="s13 m55">טעינת המאגר נכשלה. בדוק חיבור לאינטרנט.</p><button class="btn2 mt12" data-act="xl76retry">נסה שוב</button></div>`;
 if(!XL76.rows)return hd+`<p class="s13 m40 mt16">טוען את המאגר…</p>`;
 const ms={};XL76.rows.forEach(r=>ms[r[2]]=(ms[r[2]]||0)+1);const mk=Object.keys(ms).sort((a,b)=>ms[b]-ms[a]),L=xlist76();
 const chips=`<div class="chips xl76-ch mt12" role="group" aria-label="קבוצת שרירים"><button class="chip sm${XL76.m?"":" on"}" data-act="xl76m" data-arg="">הכול</button>${mk.map(k=>`<button class="chip sm${XL76.m===k?" on":""}" data-act="xl76m" data-arg="${esc(k)}">${esc(k)}</button>`).join("")}</div>`;
 const sel=(k,all,key)=>`<select class="field sm" data-in="xl76" data-k="${key}" aria-label="${all}">${xopts76(k,all).replace(`value="${esc(XL76[key])}"`,`value="${esc(XL76[key])}" selected`)}</select>`;
 return hd+`<input class="field sm mt16" type="search" id="xl76q" data-in="xl76" data-k="q" value="${esc(XL76.q)}" placeholder="חיפוש תרגיל, בעברית או באנגלית" aria-label="חיפוש תרגיל">${chips}<div class="xl76-f">${sel(4,"כל סוגי האימון","t")}${sel(3,"כל הציוד","e")}${sel(5,"כל הרמות","l")}</div>
 <p class="s13 m55 mt8"><b id="xl76n">${L.n.toLocaleString("en-US")}</b> תרגילים</p><div id="xl76l" class="xl76-g">${L.html}</div><button class="btn2 mt16" id="xl76more" data-act="xl76more"${L.more?"":" hidden"}>עוד תרגילים</button>
 <p class="s12 m40 mt16" style="line-height:1.6">הנתונים נאספו ממאגרי תרגילים פתוחים. הקישורים לסרטונים נלקחו מהמאגרים המקוריים, ולא כל סרטון נצפה ונבדק אישית.</p>`};
WIDE.push("exlib");
function xrefresh76(){const L=xlist76(),l=document.getElementById("xl76l");if(!l)return;l.innerHTML=L.html;document.getElementById("xl76n").textContent=L.n.toLocaleString("en-US");document.getElementById("xl76more").hidden=!L.more}
IN.xl76=(v,el)=>{XL76[el.dataset.k]=v;XL76.shown=60;xrefresh76()};
A.xl76m=m=>{XL76.m=m;XL76.shown=60;render()};
A.xl76more=()=>{XL76.shown+=60;xrefresh76()};
A.xl76retry=()=>{XL76.err=false;render()};
/* ================= v77: tidy "Me" page (one row per setting, details on their own screen) + trainee card beside the chat ================= */
Object.assign(IC,{brush77:'<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><circle cx="8" cy="10" r=".8"/><circle cx="12" cy="7.500" r=".8"/><circle cx="16" cy="10" r=".8"/>',doc77:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',down77:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',spark77:'<path d="M12 4l1.800 5.200L19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z"/>',shield77:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'});
const mrow77=(i,t,v,act,arg,red)=>`<button class="lr" data-act="${act}"${arg?` data-arg="${arg}"`:""}${red?' style="color:var(--red2)"':""}><span class="lr-i"${red?' style="color:var(--red2)"':""}>${ic(i)}</span><span>${t}</span><span class="lr-v">${v||""}${red?"":`<span class="m30">${ic("left")}</span>`}</span></button>`;
const mgrp77=(t,rows)=>{const r=rows.filter(Boolean);return r.length?`<p class="gl">${t}</p><div class="card">${r.join("")}</div>`:""};
const nfOk77=()=>store.cloud&&nfSupported70();
const app77=()=>mgrp77("אפליקציה",[nfOk77()?role==="coach"?mrow77("bell","התראות",nf70().on?"מופעל":"כבוי","go","meNotif"):`<button class="lr" data-act="nfMaster70" role="switch" aria-checked="${!!nf70().on}"><span class="lr-i">${ic("bell")}</span><span>התראות</span><span class="tgl${nf70().on?"":" off"}"></span></button>`:"",mrow77("globe","שפה",LANG==="en"?"English":"עברית","lang70"),standalone()||(!deferredInstall&&seen81()==="done")?"":mrow77("down77","התקנת האפליקציה","","inst77")]);
const ver77=()=>`<p class="note mt24" data-act="ver80" style="text-align:center">ProTrack · גרסה ${APP_VERSION}</p>`;
function meCoach77(){const nm=user?.displayName||user?.email||"מאמן",n=unreadTotal(),av=!!S.settings.avail?.on,mode=({morning:"כל בוקר",twice:"פעמיים ביום",evening:"רק בערב",manual:"ידני"})[as28().mode]||"";
 const tile=(i,t,to,b)=>`<button class="card" data-act="go" data-arg="${to}">${ic(i)}<span>${t}</span>${b?`<i>${b}</i>`:""}</button>`;
 return`<div class="me77"><div class="me-h">${avatar(nm)}<b>${esc(nm)}</b><small>חשבון מאמן</small></div>
 ${isDesk()?"":`<div class="q77">${tile("msg","הודעות","messages",n)}${tile("cal","יומן","calendar")}${tile("card","תשלומים","payments")}${tile("trophy","ניצחונות","wins")}</div>`}
 ${mgrp77("העסק שלי",[mrow77("brush77","המיתוג שלי","","go","meBrand"),mrow77("doc77","מסמכים לחתימה",docLib?.length||"","go","meDocs"),mrow77("clock","שעות זמינות",av?"מופעל":"כבוי","go","meHours")])}
 ${mgrp77("אוטומציה",[mrow77("zap","אוטומציות","","go","auto"),mrow77("spark77","העוזר",mode,"go","asst28")])}
 ${app77()}
 ${mgrp77("חשבון",[mrow77("shield77","תנאי שימוש ופרטיות","","legal66"),mrow77("out","התנתקות","","logout","",1)])}${ver77()}</div>`}
function meTrainee77(){const uname=store.usernameOf(user?.email),nm=user?.displayName||uname||"?",cf=coachName().split(" ")[0],ph=S.coachPlan?.coachPhone,rs=S.settings.rest_seconds||90,vib=S.settings.vibrate!==false;
 return`<div class="me77"><div class="me-h">${face86({self:1,name:nm})}<b>${esc(nm)}</b><small dir="ltr">${esc(uname||user?.email||"")}</small>
 <div class="me-c"><button class="mini" data-act="msgCoach">${ic("msg")} הודעה ל${esc(cf)}</button>${ph?`<a class="mini" href="https://wa.me/${waNum23(ph)}" target="_blank" rel="noopener">${ic("phone")} וואטסאפ</a>`:""}</div></div>
 ${myTrack70()}
 ${mgrp77("אימון",[mrow77("clock","מנוחה בין סטים",`${rs} שנ׳`,"restSheet"),`<button class="lr" data-act="tglVib" role="switch" aria-checked="${vib}"><span class="lr-i">${ic("vib")}</span><span>רטט בסוף המנוחה</span><span class="tgl${vib?"":" off"}"></span></button>`])}
 ${app77()}
 ${mgrp77("חשבון",[store.cloud?mrow77("padlock","שינוי סיסמה","","pwSheet"):"",coachRow68(),mrow77("shield77","תנאי שימוש ופרטיות","","legal66"),mrow77("out","התנתקות","","logout","",1)])}${ver77()}</div>`}
V.me=function(){return role==="coach"?meCoach77():meTrainee77()};
const sub77=(t,h)=>`<div class="me77 s77">${back("me")}<h1>${t}</h1>${h}</div>`;
V.meNotif=()=>sub77("התראות",nfOk77()?nfCard70().replace('<p class="gl">התראות</p>','<div class="mt16"></div>'):"");
V.meDocs=()=>sub77("מסמכים לחתימה",docLib===null?(loadDocLib(),'<p class="s13 m40 mt16">טוען…</p>'):libCard());
V.meHours=()=>sub77("שעות זמינות",availCard());
V.meBrand=()=>{const h=settings29();return sub77("המיתוג שלי",`<div class="mt16">${h.slice(h.lastIndexOf('<div class="card c4-p s29">'))}</div>`)};
A.inst77=()=>{if(deferredInstall){modal=null;renderModal();return A.install()}modal={t:"inst77"};renderModal()};
/* trainee card beside the chat (coach) */
const TD77={};
function first77(t){if(!t?.traineeUid||TD77[t.email])return TD77[t.email]||null;TD77[t.email]={};store.loadResult(t.traineeUid).then(r=>{TD77[t.email]=r||{};if(view==="messages"||modal?.t==="tc77")view==="messages"&&!modal?render():renderModal()}).catch(()=>{});return null}
function info77(t){const d=trData(t)||{},r=first77(t)||{},ws=(d.weights||[]).slice().sort((a,b)=>a.date<b.date?1:-1),kg=ws[0]?.kg??r.w1?.kg??null,kg0=r.w0?.kg??null,rec=(d.meals||[]).find(x=>x.id===dayISO()),pl=d.plan,lw=(d.workouts||[]).slice().sort((a,b)=>a.date<b.date?1:-1)[0];
 return{kg,dl:kg!==null&&kg0!==null&&r.w1?+kg-+kg0:null,wk:d.workouts?weekCount(d.workouts):null,of:pl?.cycle?.length||0,kcal:Math.round(kcalOfRec(rec)),prot:Math.round(items28(rec).reduce((a,i)=>a+(+i.p||0),0)),pl,lw,menu:d.menu}}
function card77(t){const i=info77(t),p=payState(t),age=tm74(t.email).age,goal=tagGoal(t)||t.goal||"",c=(l,v)=>`<div>${l}<b>${v}</b></div>`,l=(k,v)=>v?`<div class="l77"><span>${k}</span><b>${v}</b></div>`:"";
 return`<div class="tc77-h">${avatar(t,"r")}<h3>${esc(t.name)}</h3></div>
 <div class="k77">${c("משקל",i.kg??"—")}${c("שינוי",i.dl===null?"—":`<bdi dir="ltr">${i.dl>0?"+":i.dl<0?"−":""}${Math.abs(i.dl).toFixed(1)}</bdi>`)}${c("אימונים השבוע",i.wk===null?"—":`<bdi dir="ltr">${i.wk}${i.of?"/"+i.of:""}</bdi>`)}${c("גיל",age||"—")}${c("קלוריות היום",i.kcal.toLocaleString("en-US"))}${c("חלבון היום",i.prot)}</div>
 <div>${l("מטרה",esc(goal))}${l("תוכנית",esc(i.pl?.label||""))}${l("בתוקף עד",i.pl?.validUntil?dLbl70(i.pl.validUntil):"")}${l("אימון אחרון",i.lw?`${ago(i.lw.date)} · ${esc(i.lw.program_name||"")}`:"")}${l("תשלום",p?p.txt:"")}${t.notes?`<div class="l77 n"><span>הערות שלי</span><p>${esc(t.notes)}</p></div>`:""}</div>
 <button class="btn2" data-act="full77" data-arg="${esc(t.email)}">כרטיס מלא</button>`}
A.full77=em=>{modal=null;renderModal();go("tr:"+em)};
A.tc77=em=>{modal={t:"tc77",em};renderModal()};
const _rm77=renderModal;renderModal=function(){
 if(modal?.t==="tc77"){const t=trainees.find(x=>x.email===modal.em);mroot.innerHTML=t?`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="פרטי המתאמן"><div class="tc77">${card77(t)}</div><button class="ghost mt8" data-act="close">סגירה</button></div></div>`:"";return}
 if(modal?.t==="inst77")return inst81();
 return _rm77()};
const _cb77=chatBox;chatBox=function(o={}){const h=_cb77.apply(this,arguments);if(role!=="coach")return h;const t=trainees.find(x=>x.email===(view==="messages"?msg21:arg));if(!t)return h;const i=info77(t);
 return h.replace('<div class="c6-th"',`<button class="st77" data-act="tc77" data-arg="${esc(t.email)}" aria-label="פרטי ${esc(t.name)}"><span>משקל<b>${i.kg??"—"}</b></span><span>אימונים<b><bdi dir="ltr">${i.wk===null?"—":i.wk+(i.of?"/"+i.of:"")}</bdi></b></span><span>חלבון היום<b>${i.prot}</b></span>${ic("left")}</button><div class="c6-th"`)};
const _vm77=V.messages;V.messages=function(){const h=_vm77.apply(this,arguments);if(!isDesk())return h;const t=trainees.find(x=>x.email===msg21);if(!t)return h;return h.replace(/<\/div>\s*$/,`<aside class="card tc77 m77" aria-label="פרטי המתאמן">${card77(t)}</aside></div>`).replace('<div class="m21 mt16">','<div class="m21 m21-3 mt16">')};
/* ================= v78: photo of the plate -> foods, grams, calories and protein. The trainee checks and approves. ================= */
IC.cam78='<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>';
const PSZ78=[["s","קטנה",.7],["m","בינונית",1],["l","גדולה",1.4]];
const pk78=r=>Math.round((+r.kcal||0)*(+r.g||0)/100),pp78=r=>r.p==null?null:Math.round((+r.p||0)*(+r.g||0)/100);
const _mm78=mealModal;mealModal=function(){return _mm78.apply(this,arguments).replace('<button class="fs22-b" data-act="bc22"',`<button class="fs22-b cam78" data-act="plate78" aria-label="צילום הצלחת">${ic("cam78")}</button><button class="fs22-b" data-act="bc22"`)};
function plateHtml78(){const m=modal,top=(t,b,a)=>`<div class="row"><h3 style="flex:1">${t}</h3><button class="mini" data-act="${a}">${b}</button></div>`;
 if(m.stage==="ask")return`${top("צילום הצלחת","ביטול","plBack78")}<p class="s14 m55 mt12" style="line-height:1.7">התמונה נשלחת ל-OpenAI לזיהוי האוכל. ProTrack לא שומרת אותה.</p><label class="ck78 mt16"><input type="checkbox" id="pl78ok"><span>אני בן 18 ומעלה, או בן 13 ומעלה עם אישור הורה</span></label><p id="pl78e" class="s12 red mt8" aria-live="polite"></p><button class="btn mt8" data-act="plOk78">אישור וצילום</button>`;
 if(m.stage==="shot"||m.stage==="load")return`${top(m.stage==="load"?"מזהה את הצלחת…":"הצלחת שלי",m.stage==="load"?"ביטול":"צילום אחר",m.stage==="load"?"plBack78":"plShoot78")}<div class="ph78${m.stage==="load"?" on":""}"><img src="${esc(m.img)}" alt="התמונה שצולמה"></div>${m.stage==="load"?"":`<input id="pl78h" class="field sm mt12" maxlength="160" value="${esc(m.hint||"")}" placeholder="מה יש בצלחת? (לא חובה)" aria-label="מה יש בצלחת"><button class="btn mt12" data-act="plGo78">זיהוי</button><button class="ghost" data-act="plBack78">ביטול</button>`}`;
 if(m.stage==="err")return`${top("לא הצלחתי לזהות","סגירה","plBack78")}<p class="s14 m55 mt12" style="line-height:1.7">${esc(m.err)}</p><button class="btn mt16" data-act="plShoot78">צילום חדש</button><button class="btn2 mt8" data-act="plBack78">הזנה ידנית</button>`;
 if(m.stage==="edit"){const r=m.draft,f=(k,l,v,t)=>`<label class="auth-l mt8">${l}<input class="field sm" data-pl78="${k}" value="${esc(v??"")}"${t?"":' inputmode="decimal" dir="ltr"'}></label>`;
  return`${top(m.ix==null?"פריט חדש":"עריכת פריט","ביטול","plList78")}${f("name","שם",r.name,1)}${f("g","כמה אכלתי (גרם)",r.g)}${f("kcal","קלוריות ל-100 גרם",r.kcal)}${f("p","חלבון ל-100 גרם",r.p)}<div class="card p16 mt12"><div class="row s13"><span class="m40">סה״כ מחושב</span><b id="pl78t">${pk78(r)} קל׳ · ${pp78(r)??0} ג׳ חלבון</b></div></div><p id="pl78e" class="s12 red mt8" aria-live="polite"></p><button class="btn mt8" data-act="plSave78">שמירה</button>${m.ix==null?"":'<button class="btn2 danger mt8" data-act="plDel78">מחיקת הפריט</button>'}`}
 const k=m.items.reduce((a,r)=>a+pk78(r),0),p=m.items.reduce((a,r)=>a+(pp78(r)||0),0);
 return`${top("מה זיהיתי","צילום חדש","plShoot78")}<div class="stack mt12">${m.items.map((r,i)=>`<div class="pick${r.sure?"":" un78"}"><div class="row" style="gap:8px"><p class="s14" style="flex:1;min-width:0">${esc(r.name)}</p>${r.sure?"":'<span class="bd78">לבדיקה</span>'}<button class="mini" data-act="plEdit78" data-arg="${i}" aria-label="עריכת ${esc(r.name)}">עריכה</button></div><div class="g78"><div>גרם<b>${r.g}</b></div><div>קלוריות<b>${pk78(r)}</b></div><div>חלבון<b>${pp78(r)??"—"}</b></div></div><div class="chips mt8" role="group" aria-label="גודל המנה">${PSZ78.map(([z,l])=>`<button class="chip sm${r.sz===z?" on":""}" data-act="plSz78" data-arg="${i}:${z}" aria-pressed="${r.sz===z}">${l}</button>`).join("")}</div></div>`).join("")}</div>
 <button class="addman mt12" data-act="plNew78">${ic("plus")} פריט שחסר</button><div class="card p16 mt12"><div class="row s13"><span class="m40">סה״כ</span><b>${k} קל׳ · ${p} ג׳ חלבון</b></div></div><button class="btn mt12" data-act="plAdd78"${m.items.length?"":" disabled"}>אישור והוספה לארוחה</button><button class="ghost" data-act="plBack78">ביטול</button>`}
const _rm78=renderModal;renderModal=function(){if(modal?.t!=="plate")return _rm78();mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="צילום הצלחת">${plateHtml78()}</div></div>`};
function shoot78(){const i=document.createElement("input");i.type="file";i.accept="image/*";i.setAttribute("capture","environment");i.style.display="none";document.body.appendChild(i);
 i.onchange=async()=>{const f=i.files?.[0];i.remove();if(!f||modal?.t!=="plate")return;try{modal.img=await shrink25(f,1024);modal.stage="shot"}catch(e){modal.stage="err";modal.err="לא הצלחתי לפתוח את התמונה."}renderModal()};i.addEventListener("cancel",()=>{i.remove();if(modal?.t==="plate"&&!modal.img&&!modal.items)A.plBack78()});i.click()}
const plDraft78=()=>{const d=modal.draft;document.querySelectorAll("[data-pl78]").forEach(e=>{d[e.dataset.pl78]=e.dataset.pl78==="name"?e.value:e.value.replace(",",".").trim()})};
document.addEventListener("input",e=>{if(!e.target.dataset?.pl78||modal?.stage!=="edit")return;plDraft78();const t=document.getElementById("pl78t");if(t)t.textContent=`${pk78(modal.draft)} קל׳ · ${pp78(modal.draft)??0} ג׳ חלבון`});
Object.assign(A,{
 plate78(){syncMeal();const ok=!!S.settings.plateOk;modal={t:"plate",stage:ok?"wait":"ask",back:{...modal}};if(ok){shoot78();return}renderModal()},
 plOk78(){if(!document.getElementById("pl78ok")?.checked){document.getElementById("pl78e").textContent="צריך לאשר כדי להמשיך.";return}S.settings.plateOk=new Date().toISOString();store.meta();shoot78()},
 plShoot78(){shoot78()},
 plBack78(){modal=modal.back;renderModal()},
 plList78(){modal.stage="list";modal.draft=null;renderModal()},
 async plGo78(){const m=modal;m.hint=(document.getElementById("pl78h")?.value||"").trim();m.stage="load";renderModal();const bad=t=>{if(modal!==m)return;m.stage="err";m.err=t;renderModal()};
  try{const r=await fetch(`${FOOD25}/plate`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await store.idToken()},body:JSON.stringify({image:m.img,hint:m.hint})}),j=await r.json().catch(()=>({}));if(modal!==m)return;
   if(r.status===429)return bad(j.error==="daily limit"?"הגעת ל-10 צילומים היום. אפשר להזין את הארוחה ידנית.":"יש עומס כרגע. נסו שוב בעוד כמה דקות.");
   if(!r.ok||!j.ok)return bad("הזיהוי לא זמין כרגע. נסו שוב או הזינו ידנית.");
   if(!j.items?.length)return bad("לא מצאתי אוכל בתמונה. נסו לצלם מלמעלה, באור טוב.");
   m.items=j.items.map(x=>({name:String(x.name),g:+x.g,g0:+x.g,kcal:+x.kcal,p:x.p==null?null:+x.p,sure:!!x.sure,sz:"m"}));m.stage="list";renderModal()}
  catch(e){bad("אין חיבור כרגע. נסו שוב או הזינו ידנית.")}},
 plSz78(a){const[i,z]=a.split(":"),r=modal.items[+i];r.sz=z;r.g=Math.max(1,Math.round(r.g0*PSZ78.find(x=>x[0]===z)[2]));renderModal()},
 plEdit78(i){modal.ix=+i;modal.draft={...modal.items[+i]};modal.stage="edit";renderModal()},
 plNew78(){modal.ix=null;modal.draft={name:"",g:"100",kcal:"",p:""};modal.stage="edit";renderModal()},
 plDel78(){modal.items.splice(modal.ix,1);A.plList78()},
 plSave78(){plDraft78();const d=modal.draft,n=String(d.name||"").trim(),g=parseFloat(d.g),k=parseFloat(d.kcal),p=d.p===""||d.p==null?null:parseFloat(d.p),e=t=>{document.getElementById("pl78e").textContent=t};
  if(!n)return e("צריך שם.");if(!(g>0&&g<=3000))return e("הכמות צריכה להיות בין 1 ל-3000 גרם.");if(!(k>=0&&k<=950))return e("קלוריות ל-100 גרם: בין 0 ל-950.");if(p!=null&&!(p>=0&&p<=100))return e("חלבון ל-100 גרם: בין 0 ל-100.");
  const r={name:n.slice(0,60),g:Math.round(g),g0:Math.round(g),kcal:k,p,sure:true,sz:"m"};if(modal.ix==null)modal.items.push(r);else modal.items[modal.ix]=r;A.plList78()},
 plAdd78(){const b=modal.back,rows=modal.items.map(r=>({name:r.name,g:String(r.g),kcal:String(pk78(r)),per:r.kcal,pp:r.p,manual:false}));b.rows=[...b.rows.filter(r=>r.name.trim()),...rows];b.res22=[];b.q22="";b.st22="";modal=b;renderModal();toast("נוסף. נשאר לשמור את הארוחה")}
});
/* ================= v79: WhatsApp Business for the coach. Hidden until the service is set up; the in-app chat always keeps working. ================= */
const WA79=FOOD25.replace(/\/food$/,"/wa");
IC.wa79='<path d="M4 20l1.300-4A8 8 0 1 1 8 18.800z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .8a5 5 0 0 1-1.800-1.800l.8-1-1-2z"/>';
let wa79={at:0,ready:false},wm79={at:0},wt79={},wch79={},waPoll79=0;
async function wapi79(p,b={}){const r=await fetch(WA79+p,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await store.idToken()},body:JSON.stringify(b)});return r.json()}
async function waLoad79(force){if(!store.cloud||role!=="coach"||(!force&&Date.now()-wa79.at<60e3))return;const was=JSON.stringify([wa79.ready,wa79.connected,wa79.state,wa79.agreed]);wa79.at=Date.now();try{const j=await wapi79("/status");wa79={...j,at:Date.now()};if(JSON.stringify([j.ready,j.connected,j.state,j.agreed])!==was&&!modal&&["me","meWa","messages","ctrainee"].includes(view))render()}catch(e){}}
async function waMine79(force){if(!store.cloud||role==="coach"||(!force&&Date.now()-wm79.at<300e3))return;const was=JSON.stringify([wm79.connected,wm79.on]);wm79.at=Date.now();try{const j=await wapi79("/mine");wm79={...j,at:Date.now()};if(JSON.stringify([j.connected,j.on])!==was&&view==="me"&&!modal)render()}catch(e){}}
const waOn79=()=>wa79.ready&&wa79.connected&&wa79.state==="ok";
/* settings */
V.meWa=()=>{waLoad79();const c=wa79.connected,lost=c&&wa79.state!=="ok",when=c&&wa79.exp?Math.ceil((wa79.exp-Date.now())/864e5):0;
 return sub77("וואטסאפ עסקי",`<div class="card p16 mt16"><div class="row" style="gap:12px"><span class="wi79">${ic("wa79")}</span><b style="flex:1;font-weight:500">${esc(wa79.name||"WhatsApp Business")}</b><span class="wb79${c&&!lost?"":" off"}">${!c?"לא מחובר":lost?"החיבור נותק":"מחובר"}</span></div>
 ${c?`<div class="mt12"><div class="l77"><span>מספר</span><b dir="ltr">${esc(wa79.phone||"")}</b></div><div class="l77"><span>מתאמנים שאישרו</span><b>${(wa79.agreed||[]).length} מתוך ${trainees.length}</b></div></div>`:""}
 ${when?`<p class="s13 red mt12">ההרשאה של Meta תפוג בעוד ${when} ימים. אפשר לחדש עכשיו.</p>`:""}
 ${!c||lost||when?`<button class="btn mt16" data-act="waGo79">${c?"חיבור מחדש":"התחברות עם Meta"}</button>`:""}${c?`<button class="btn2 mt8" data-act="waOff79">ניתוק</button>`:""}<p id="wa79e" class="s13 m55 mt12" role="status"></p></div>`)};
const _mc79=meCoach77;meCoach77=function(){waLoad79();const h=_mc79.apply(this,arguments);if(!wa79.ready)return h;return h.replace('<button class="lr" data-act="go" data-arg="meDocs">',mrow77("wa79","וואטסאפ עסקי",!wa79.connected?"לא מחובר":wa79.state==="ok"?"מחובר":"נותק","go","meWa")+'<button class="lr" data-act="go" data-arg="meDocs">')};
const _mt79=meTrainee77;meTrainee77=function(){waMine79();const h=_mt79.apply(this,arguments);if(!wm79.ready||!(wm79.connected||wm79.on))return h;return h.replace('<p class="gl">אפליקציה</p>',mgrp77("המאמן",[mrow77("wa79","הודעות בוואטסאפ",wm79.on?"מופעל":"כבוי","waAsk79")])+'<p class="gl">אפליקציה</p>')};
/* chat in WhatsApp */
const tk79=m=>m.me?`<span class="c6-tk${m.st==="read"?" rd":""}" aria-label="${({sent:"נשלח",delivered:"נמסר",read:"נקרא",failed:"לא נשלח"})[m.st]||""}">${m.st==="failed"?"!":m.st==="sent"?"✓":"✓✓"}</span>`:"";
function wth79(t){const s=wt79[t.email];if(!s)return`<p class="s13 m40" style="text-align:center;margin:auto">טוען…</p>`;const L=[...s.m.values()].sort((a,b)=>a.at-b.at);if(!L.length)return`<p class="s13 m40" style="text-align:center;margin:auto">עוד אין הודעות בוואטסאפ.</p>`;let d="";
 return L.map(m=>{const x=new Date(m.at),k=x.toDateString(),sep=k!==d?`<div class="c6-sep">${k===new Date().toDateString()?"היום":x.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"numeric"})}</div>`:"";d=k;return sep+`<div class="c6-b${m.me?" me":""}"><p>${esc(m.body)}</p><small>${x.toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})} ${tk79(m)}</small></div>`}).join("")}
const TPL79=[["week",n=>`היי ${n}, איך עבר השבוע? אשמח לעדכון קצר.`],["plan",n=>`היי ${n}, התוכנית שלך ב-ProTrack עודכנה.`],["weigh",n=>`היי ${n}, תזכורת לשקילה השבועית שלך.`]];
function wfoot79(t){const s=wt79[t.email],n=fname(t.name);if(!s)return"";if(s.agreed===false)return`<div class="wf79"><p class="s14 m55">${esc(n)} עוד לא אישר/ה הודעות בוואטסאפ.</p><button class="btn2 mt12" data-act="waInv79" data-arg="${esc(t.email)}">בקשת אישור בצ׳אט</button></div>`;
 if(!(s.openUntil>Date.now()))return`<div class="wf79"><p class="s13 m55">עברו 24 שעות מההודעה האחרונה של ${esc(n)}. אפשר לשלוח תבנית:</p><div class="stack mt8">${TPL79.map(([k,f])=>`<button class="pick" data-act="waTpl79" data-arg="${k}"><p class="s14">${esc(f(n))}</p></button>`).join("")}</div></div>`;
 return`<div class="c8-in"><div class="c8-pill"><input id="wa79i" placeholder="הודעה בוואטסאפ" aria-label="הודעה בוואטסאפ" maxlength="4000" enterkeyhint="send" autocomplete="off" style="padding-inline-start:16px"></div><button class="c8-mb" data-act="waSend79" aria-label="שליחה">${ic("send")}</button></div>`}
const wcur79=()=>trainees.find(x=>x.email===(view==="messages"?msg21:arg));
const _cb79=chatBox;chatBox=function(){const h=_cb79.apply(this,arguments);if(role!=="coach")return h;waLoad79();const t=wcur79();if(!t?.traineeUid||!waOn79())return h;
 const i=h.indexOf('<div class="c6-th"');if(i<0)return h;const on=(wch79[t.email]||((wa79.agreed||[]).includes(t.traineeUid)?"wa":"app"))==="wa";
 const tabs=`<div class="wc79" role="group" aria-label="איפה לכתוב"><button class="chip sm${on?" on":""}" data-act="waCh79" data-arg="wa" aria-pressed="${on}">וואטסאפ</button><button class="chip sm${on?"":" on"}" data-act="waCh79" data-arg="app" aria-pressed="${!on}">צ׳אט באפליקציה</button></div>`;
 if(!on)return h.slice(0,i)+tabs+h.slice(i);waPull79(t);setTimeout(()=>{const e=document.getElementById("wa79t");if(e)e.scrollTop=1e9});
 return h.slice(0,i)+tabs+`<div class="c6-th" id="wa79t" role="log" aria-live="polite">${wth79(t)}</div><div id="wa79f">${wfoot79(t)}</div></div>`};
async function waPull79(t){const s=wt79[t.email];if(s?.busy)return;if(s)s.busy=true;try{const j=await wapi79("/thread",{trainee:t.traineeUid,after:s?.seq||0});const n=wt79[t.email]=wt79[t.email]||{m:new Map(),seq:0};n.busy=false;const ch=!s||j.msgs?.length||n.agreed!==j.agreed||(n.openUntil>Date.now())!==(j.openUntil>Date.now());(j.msgs||[]).forEach(m=>n.m.set(m.id,m));n.seq=j.seq||n.seq;n.agreed=j.agreed;n.openUntil=j.openUntil||0;n.at=Date.now();
  if(j.state&&j.state!=="ok"&&wa79.state==="ok"){wa79.state=j.state;render();return}if(ch)waPaint79(t)}catch(e){if(wt79[t.email])wt79[t.email].busy=false}}
function waPaint79(t){if(wcur79()?.email!==t.email)return;const e=document.getElementById("wa79t"),f=document.getElementById("wa79f");if(!e)return;const end=e.scrollHeight-e.scrollTop-e.clientHeight<80;e.innerHTML=wth79(t);if(end)e.scrollTop=1e9;const i=document.getElementById("wa79i");if(f&&!(i&&wt79[t.email]?.openUntil>Date.now()))f.innerHTML=wfoot79(t)}
setInterval(()=>{if(document.hidden||!document.getElementById("wa79t"))return;const t=wcur79();if(t)waPull79(t)},5000);
async function waOut79(t,b){const e={"window closed":"עברו 24 שעות. אפשר לשלוח תבנית.","template waiting":"Meta עוד לא אישרה את התבנית. בדרך כלל זה לוקח זמן קצר.","not connected":"החיבור לוואטסאפ נותק. מתחברים שוב ב״אני״.","no consent":"המתאמן עוד לא אישר הודעות בוואטסאפ."};
 try{const j=await wapi79("/send",{trainee:t.traineeUid,name:fname(t.name),id:uid(),...b});if(j.ok){if(wt79[t.email])wt79[t.email].busy=false;await waPull79(t);const x=document.getElementById("wa79t");if(x)x.scrollTop=1e9;return true}toast(e[j.error]||"ההודעה לא נשלחה. נסו שוב.");if(j.error==="not connected")waLoad79(true);if(j.error==="window closed"&&wt79[t.email]){wt79[t.email].openUntil=0;const f=document.getElementById("wa79f");if(f)f.innerHTML=wfoot79(t)}}catch(x){toast("אין חיבור. ההודעה לא נשלחה.")}return false}
Object.assign(A,{
 waCh79(k){const t=wcur79();if(!t)return;wch79[t.email]=k;chat.painted=false;render()},
 async waSend79(){const t=wcur79(),i=document.getElementById("wa79i"),v=(i?.value||"").trim();if(!t||!v||i.disabled)return;i.disabled=true;const ok=await waOut79(t,{text:v});const n=document.getElementById("wa79i");if(n){n.disabled=false;if(ok)n.value="";n.focus()}},
 async waTpl79(k){const t=wcur79();if(!t||waPoll79===-1)return;waPoll79=-1;if(await waOut79(t,{tpl:k}))toast("נשלח בוואטסאפ");waPoll79=0},
 waInv79(em){wch79[em]="app";chatPrefill18(em,"אפשר לדבר גם בוואטסאפ. כדי לאשר: ״אני״ ואז ״הודעות בוואטסאפ״.")},
 async waGo79(){const w=window.open("about:blank","_blank"),m=t=>{const e=document.getElementById("wa79e");if(e)e.textContent=t};m("פותח…");try{const j=await wapi79("/start");if(!j.url)throw 0;if(w)w.location.href=j.url;else location.href=j.url;m("משלימים את החיבור בחלון שנפתח.");clearInterval(waPoll79);let n=0;waPoll79=setInterval(async()=>{if(++n>100||view!=="meWa"){clearInterval(waPoll79);waPoll79=0;return}await waLoad79(true);if(waOn79()){clearInterval(waPoll79);waPoll79=0;toast("וואטסאפ מחובר")}},4000)}catch(e){w?.close();m("לא הצלחתי לפתוח את החיבור. נסו שוב.")}},
 waOff79(){modal={t:"wa79off"};renderModal()},
 async waOffY79(){modal=null;renderModal();try{await wapi79("/off")}catch(e){}wt79={};await waLoad79(true);render()},
 waAsk79(){modal={t:"wa79ask"};renderModal()},
 async waSet79(on){const p=document.getElementById("wa79p")?.value||"",e=document.getElementById("wa79pe");if(on==="1"&&p.replace(/\D/g,"").length<9){e.textContent="צריך מספר טלפון מלא.";return}try{const j=await wapi79("/consent",{on:on==="1",phone:p});if(j.error)throw 0;modal=null;renderModal();toast(on==="1"?"אושר":"הופסק");await waMine79(true);render()}catch(x){if(e)e.textContent="לא נשמר. נסו שוב."}}
});
document.addEventListener("keydown",e=>{if(e.target.id==="wa79i"&&e.key==="Enter"&&!e.isComposing){e.preventDefault();A.waSend79()}});
const _rm79=renderModal;renderModal=function(){const w=h=>{mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="וואטסאפ">${h}</div></div>`};
 if(modal?.t==="wa79off")return w(`<h3>לנתק את וואטסאפ?</h3><p class="s14 m55 mt8" style="line-height:1.7">הצ׳אט באפליקציה ימשיך לעבוד.</p><button class="btn2 danger mt16" data-act="waOffY79">ניתוק</button><button class="ghost mt8" data-act="close">ביטול</button>`);
 if(modal?.t==="wa79ask")return w(`<h3>הודעות מהמאמן בוואטסאפ</h3><p class="s14 m55 mt8" style="line-height:1.7">ההודעות עוברות דרך WhatsApp של Meta ונשמרות גם ב-ProTrack. הפסקה מוחקת אותן מ-ProTrack.</p><label class="auth-l mt12">מספר הטלפון שלי בוואטסאפ<input id="wa79p" class="field sm" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" value="${wm79.phone?"+"+esc(wm79.phone):""}"></label><p id="wa79pe" class="s12 red mt8" aria-live="polite"></p><button class="btn mt8" data-act="waSet79" data-arg="1">${wm79.on?"שמירה":"אישור"}</button>${wm79.on?'<button class="btn2 mt8" data-act="waSet79" data-arg="0">הפסקת ההודעות בוואטסאפ</button>':""}<button class="ghost mt8" data-act="close">סגירה</button>`);
 return _rm79()};
/* ================= v80: owner numbers. The worker answers only the owner's account; everybody else gets 404 and never sees the row. ================= */
const ST80=PUSH9+"/stats";
IC.stat80='<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>';
let st80={at:0,uid:""},st80k="m";
async function stLoad80(force){const me=user?.uid;if(!store.cloud||role!=="coach"||!me)return;if(st80.uid!==me)st80={at:0,uid:me};if(st80.busy||(!force&&Date.now()-st80.at<(st80.d?6e5:6e4)))return;st80.busy=true;
 try{const r=await fetch(ST80,{method:"POST",headers:{Authorization:"Bearer "+await store.idToken()}});if(user?.uid!==me)return;const j=r.ok?await r.json():null;st80={at:Date.now(),uid:me,d:j?.owner?j:null}}
 catch(e){if(st80.uid===me)st80={...st80,at:Date.now(),err:true,busy:false}}
 if(user?.uid===me&&["me","stats80"].includes(view)&&!modal&&(st80.d||view==="stats80"))render()}
const own80=()=>!!st80.d?.owner&&st80.uid===user?.uid&&role==="coach";
const _mc80=meCoach77;meCoach77=function(){stLoad80();const h=_mc80.apply(this,arguments);return own80()?h.replace('<p class="gl">העסק שלי</p>',`<div class="st80-own">${mgrp77("ניהול ProTrack",[mrow77("stat80","נתונים","רק אתה רואה","go","stats80")])}</div><p class="gl">העסק שלי</p>`):h};
const lab80=(k,f)=>{const[y,m,d]=f.split("-").map(Number);return k==="w"?`${d}/${m}`:k==="m"?`${m}/${String(y).slice(2)}`:String(y)};
V.stats80=()=>{if(!own80())return V.me();stLoad80();const d=st80.d;
 if(d.error)return sub77("נתונים",`<div class="card p16 mt16"><p class="s14" style="line-height:1.7">${d.error==="setup"?"עוד לא הוגדר מפתח הקריאה, ולכן אין עדיין מה לספור.":"לא הצלחנו לספור כרגע. אפשר לנסות שוב בעוד דקה."}</p><button class="btn2 mt12" data-act="st80re">ניסיון חוזר</button></div>`);
 const k=st80k,ser=d.series[k].map(x=>({v:x.v,l:lab80(k,x.from)})),J={w:"השבוע",m:"החודש",y:"השנה"},n=d.joined[k],o=k==="m"?"w":"m",at=new Date(d.at),pc=v=>d.total?v/d.total:0;
 const when=at.toDateString()===new Date().toDateString()?`עודכן היום ב-${at.toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})}`:`עודכן ב-${at.toLocaleDateString(LOC,{day:"numeric",month:"numeric"})}`;
 const row=(c,v,t,s,to)=>to&&v?`<button class="st80-r" data-act="nm80" data-arg="${to}"><i class="${c}"></i><span>${t}<small>${s}</small></span><b>${v}</b><span class="m30">${ic("left")}</span></button>`:`<div class="st80-r"><i class="${c}"></i><span>${t}<small>${s}</small></span><b>${v}</b></div>`;
 const ring=(v,c,t)=>`<div><div class="st80-g"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/>${v?`<circle class="${c}" cx="32" cy="32" r="26" stroke-dasharray="${(163.4*pc(v)).toFixed(1)} 163.4" transform="rotate(-90 32 32)"/>`:""}</svg><b>${v}</b></div><span>${t}</span><small>מתוך ${d.total}</small></div>`;
 return sub77("נתונים",`<p class="s13 m40 mt4">כל ProTrack במבט אחד · ${when}</p>${d.stale?'<p class="s13 red mt4">העדכון של היום לא הצליח. אלה המספרים האחרונים שיש.</p>':""}
 <div class="card k15 k45 mt16"><div class="k45-h"><span class="s13 m40">נרשמו בסך הכול</span><div class="pt45" role="group" aria-label="תקופה">${["w","m","y"].map(x=>`<button data-act="st80per" data-arg="${x}" aria-pressed="${x===k}">${PN45[x]}</button>`).join("")}</div></div>
 <div class="k45-v"><b class="k15-v">${d.total}</b><span class="chip15 ${n?"up":""}">${n?`<bdi>+${n}</bdi> <span>${J[k]}</span>`:`אין הצטרפויות ${J[k]}`}</span></div>
 <span class="s12 m40">הצטרפו ${J[o]}: ${d.joined[o]}</span>${chart45(ser,"st80a")}</div>
 <div class="card st80-c"><p class="s13 m40">מי נרשם</p>${d.total?`<div class="st80-b" aria-hidden="true">${[["a",d.trainees],["b",d.coaches],["c",d.other]].filter(x=>x[1]).map(([c,v])=>`<i class="${c}" style="flex:${v}"></i>`).join("")}</div>`:""}
 ${row("a",d.trainees,"מתאמנים","מחוברים למאמן","t")}${row("b",d.coaches,"מאמנים","חשבון במצב מאמן","c")}${row("c",d.other,"עוד בלי תפקיד","לא מאמנים ולא מחוברים למאמן")}</div>
 <div class="card st80-c"><p class="s13 m40">פתחו את האפליקציה (בקירוב)</p><div class="st80-gs">${ring(d.active7,"a","ב-7 ימים")}${ring(d.active30,"b","ב-30 ימים")}</div></div>
 <p class="s12 m40 st80-n">מוצגים מספרים ושמות בלבד, בלי פרטים אישיים אחרים.${d.excluded?`<br><span>חשבונות בדיקה שלא נספרים: ${d.excluded}</span>`:""}</p>`)};
Object.assign(A,{st80per(k){st80k=k;render()},st80re(){st80.at=0;stLoad80(true)}});
/* Names of coaches and trainees, for the owner only. Kept in memory for this visit, never saved on the device. */
let nm80={at:0,uid:""},nv80={k:"c",i:null};
async function nmLoad80(force){const me=user?.uid;if(!own80())return;if(nm80.uid!==me)nm80={at:0,uid:me};if(nm80.busy||(!force&&Date.now()-nm80.at<3e5))return;const m=nm80;m.busy=true;m.err=false;
 try{const r=await fetch(ST80+"/names",{method:"POST",headers:{Authorization:"Bearer "+await store.idToken()}});const j=r.ok?await r.json():null;if(j?.groups)m.g=j.groups;else m.err=true}catch(e){m.err=true}
 m.busy=false;m.at=Date.now();if(nm80===m&&view==="names80"&&!modal)render()}
const nT80=n=>n===1?"מתאמן אחד":n?`${n} מתאמנים`:"בלי מתאמנים",nN80=n=>n||"ללא שם";
V.names80=()=>{if(!own80())return V.me();nmLoad80();const{k,i}=nv80,g=nm80.uid===user?.uid?nm80.g:null,one=k==="c"&&i!=null&&g?.[i];
 const page=(t,h)=>`<div class="me77 s77">${one?`<button class="back" data-act="nm80" data-arg="c">${ic("right")} חזור</button>`:back("stats80")}<h1>${t}</h1>${h}</div>`,T=k==="c"?"מאמנים":"מתאמנים";
 if(!g)return page(T,nm80.err?`<div class="card p16 mt16"><p class="s14" style="line-height:1.7">לא הצלחנו לטעון את השמות. אפשר לנסות שוב.</p><button class="btn2 mt12" data-act="nm80re">ניסיון חוזר</button></div>`:'<p class="s13 m40 mt16">טוען…</p>');
 const li=(n,v,to)=>{const h=`${avatar(nN80(n))}<span class="nm80-n">${esc(nN80(n))}</span>${v?`<span class="lr-v">${v}${to!=null?`<span class="m30">${ic("left")}</span>`:""}</span>`:""}`;return to!=null?`<button class="lr" data-nm80="${esc(nN80(n))}" data-act="nm80" data-arg="c:${to}">${h}</button>`:`<div class="lr" data-nm80="${esc(nN80(n))}">${h}</div>`};
 const srch=`<label class="srch63 nm80-s">${ic("search")}<input id="nm80q" type="search" enterkeyhint="search" autocomplete="off" placeholder="חיפוש לפי שם" aria-label="חיפוש לפי שם"></label><p id="nm80e" class="s13 m40 mt16" role="status" hidden>לא נמצא שם כזה.</p>`;
 const foot='<p class="s12 m40 st80-n">בלי אימייל, טלפון, משקל, אימונים או תמונות.</p>';
 if(one)return page(esc(nN80(one.n)),`<p class="s13 m40 mt4">${nT80(one.t.length)}</p>${one.t.length?`${srch}<div class="card">${one.t.map(n=>li(n)).join("")}</div>`:""}${foot}`);
 if(k==="c"){const L=g.map((x,ix)=>[x,ix]).filter(([x])=>x.c);return page(T,`<p class="s13 m40 mt4">${L.length===1?"מאמן אחד":`${L.length} מאמנים`} · רק שמות</p>${srch}<div class="card">${L.map(([x,ix])=>li(x.n,nT80(x.t.length),ix)).join("")}</div>${foot}`)}
 const L=g.filter(x=>x.t.length),n=L.reduce((a,x)=>a+x.t.length,0);
 return page(T,`<p class="s13 m40 mt4">${nT80(n)} · רק שמות</p>${srch}${L.map(x=>`<section data-ng80><p class="gl"><span>המאמן:</span> <span>${esc(nN80(x.n))}</span>${x.c?"":" <span>(כבר לא במצב מאמן)</span>"}</p><div class="card">${x.t.map(y=>li(y)).join("")}</div></section>`).join("")}${foot}`)};
Object.assign(A,{nm80(a){const[k,i]=a.split(":");nv80={k,i:i==null?null:+i};go("names80")},nm80re(){nmLoad80(true);render()}});
document.addEventListener("input",e=>{if(e.target?.id!=="nm80q")return;const q=e.target.value.trim().toLowerCase();let any=false;
 document.querySelectorAll("[data-nm80]").forEach(x=>{const on=!q||x.dataset.nm80.toLowerCase().includes(q);x.hidden=!on;any=any||on});
 document.querySelectorAll("[data-ng80]").forEach(x=>{x.hidden=!x.querySelector("[data-nm80]:not([hidden])")});
 document.querySelectorAll(".me77 .card").forEach(x=>{x.hidden=!x.querySelector("[data-nm80]:not([hidden])")});document.getElementById("nm80e").hidden=any});
/* Account check: five quick taps on the version line show the id of the signed-in account and what the numbers service answered it. */
let vt80=[];
Object.assign(A,{ver80(){const n=Date.now();vt80=[...vt80.filter(t=>n-t<3000),n];if(vt80.length<5)return;vt80=[];modal={t:"chk80",s:"בודק…"};renderModal();A.chk80()},
 async chk80(){const m=modal;let s;try{const r=await fetch(ST80,{method:"POST",headers:{Authorization:"Bearer "+await store.idToken()}});const j=r.ok?await r.json():null;s=j?.owner?(j.error?"מזוהה, הספירה נכשלה":"מזוהה"):r.status===404?"לא מזוהה (404)":`שגיאת שרת (${r.status})`;if(j?.owner)st80={at:Date.now(),uid:user?.uid,d:j}}catch(e){s="אין חיבור לשירות"}if(modal===m){m.s=s;renderModal()}},
 async cp80(){try{await navigator.clipboard.writeText(user?.uid||"");toast("הועתק")}catch(e){toast("לא הצלחנו להעתיק")}}});
const _rm80=renderModal;renderModal=function(){if(modal?.t!=="chk80")return _rm80();
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="בדיקת חשבון"><h3>בדיקת חשבון</h3><p class="s13 m40 mt12">מזהה החשבון המחובר</p><p class="s14 mt4" dir="ltr" style="text-align:start;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all">${esc(user?.uid||"—")}</p><p class="s13 m40 mt12">תשובת השירות</p><p class="s14 mt4" role="status">${modal.s}</p><button class="btn mt16" data-act="cp80">העתקת המזהה</button><button class="ghost mt8" data-act="close">סגירה</button></div></div>`};
/* ================= v82: muscle map. The coach sees and corrects the muscles of every exercise; the trainee sees them before and during the workout =================
   What the coach changed is kept in S.settings.mus82 = {exercise name: [region ids]}, never inside the exercise. A sent plan carries mus = the same kind of list
   for its own exercises, so the trainee's phone does not need the big library. The mapping is illustrative (exercise name + library category), not a medical one. */
const musRow82=n=>XL76.rows?.find(r=>r[0]===n),musAuto82=(n,cat)=>{const r=musRow82(n),x=extInfo(n);return musclesOf(n,r?.[2]||x?.muscles||cat||(S.custom||[]).find(e=>e.name===n)?.muscles||"",r?.[1]||x?.en||(S.custom||[]).find(e=>e.name===n)?.en||"")};
const musOf82=(n,cat)=>(role==="coach"?S.settings.mus82?.[n]:S.coachPlan?.mus?.[n])||musAuto82(n,cat);
const musMap82=(l,c="",pick)=>`<muscle-map class="${c}" lang="${LANG}"${pick?" pick":""} selected-ids="${l.join()}"></muscle-map>`,musNames82=l=>Muscles.names(l,LANG).join(", ");
const _send82=sendPlanTo;sendPlanTo=function(t,plan,tplId){const mus={};Object.values(plan?.workouts||{}).forEach(w=>(w.exercises||[]).forEach(e=>{if(e.name)mus[e.name]=musOf82(e.name,e.muscles)}));return _send82(t,{...plan,mus},tplId)};
/* coach: the figure beside the plan. It follows the row being edited, without drawing the page again */
let musSel82=null;
const musEx82=()=>{const l=ped?.plan?curEx()?.exercises||[]:[];return l.includes(musSel82)?musSel82:null};
function musBox82(){const l=curEx().exercises,e=musEx82(),ids=e?musOf82(e.name,e.muscles):[...new Set(l.flatMap(x=>musOf82(x.name,x.muscles)))];
 return`<b class="s14">${e?esc(e.name):"השרירים באימון"}</b>${musMap82(ids)}${e?`<p class="s13 m55 mm-n">${ids.length?musNames82(ids):"אין לתרגיל הזה שרירים במאגר"}</p><button class="btn2" data-act="mus82">${ids.length?"שינוי השרירים":"בחירת שרירים"}</button>`:l.length?"":`<p class="s13 m40">השרירים יסומנו כאן אחרי שמוסיפים תרגיל.</p>`}`}
function musDraw82(){const b=document.getElementById("mus82");if(!b||!ped?.plan)return;const e=musEx82(),l=curEx().exercises,m=b.querySelector("muscle-map"),ids=e?musOf82(e.name,e.muscles):[...new Set(l.flatMap(x=>musOf82(x.name,x.muscles)))];
 m?.setAttribute("selected-ids",ids.join());const t=document.createElement("div");t.innerHTML=musBox82();const nm=t.querySelector("muscle-map");if(m&&nm)nm.replaceWith(m);b.replaceChildren(...t.childNodes);
 document.querySelectorAll(".c4-exl>.c4-ex").forEach((r,i)=>r.classList.toggle("mm-on",!!e&&l[i]===e))}
const _wBody82=wBody;wBody=function(full){const h=_wBody82(full);if(!XL76.rows&&!XL76.loading&&!XL76.err&&curEx().exercises.some(e=>!extInfo(e.name)&&!S.settings.mus82?.[e.name]))xload76();
 return full?h:h.replace('<div class="c4-exl','<div id="mus82" class="mm-b">'+musBox82()+'</div><div class="c4-exl')};
const _tPlan82=tPlan;tPlan=function(t){return _tPlan82(t).replace('<aside class="c4-lib">',()=>'<aside class="c4-lib"><div id="mus82" class="mm-b">'+musBox82()+"</div>")};
const _plans82=V.plans;V.plans=function(){const h=_plans82.apply(this,arguments);return!ped?.plan||h.includes('id="mus82"')?h:h.replace('<aside class="c4-lib">',()=>'<aside class="c4-lib"><div id="mus82" class="mm-b">'+musBox82()+"</div>")};
const musPick82=e=>{if(musSel82===e)return;musSel82=e;musDraw82()};
const musAt82=el=>{const r=el.closest?.(".c4-exl>.c4-ex");return r&&ped?.plan?curEx()?.exercises[[...r.parentElement.children].indexOf(r)]:null};
document.addEventListener("focusin",e=>{const x=musAt82(e.target);if(x)musPick82(x)});
document.addEventListener("click",e=>{if(!document.getElementById("mus82")||modal)return;const x=musAt82(e.target);if(x)musPick82(x);else if(musSel82&&e.target.isConnected&&!e.target.closest("#mus82,.sheet"))musPick82(null)});
/* coach: choosing the muscles of one exercise, on the figure or by name */
const MG82=[["חזה","chest serratus"],["כתפיים","front-delt side-delt rear-delt"],["ידיים","biceps triceps forearms"],["בטן","abs obliques"],["גב","traps upper-back lats lower-back"],["ארבע ראשי","rectus-femoris outer-quad inner-quad"],["ירך","hamstrings adductors"],["ישבן","glutes glute-med"],["שוקיים","calves soleus shins"]].map(([n,r])=>[n,r.split(" ")]);
function musSet82(l){const{name,cat}=modal,o={...(S.settings.mus82||{})},a=musAuto82(name,cat);
 if(l&&(l.length!==a.length||l.some(i=>!a.includes(i))))o[name]=l;else delete o[name];S.settings.mus82=o;store.meta();musSheet82();musDraw82()}
function musSheet82(){const r=mroot.querySelector(".mm-d");if(!r)return;const l=musOf82(modal.name,modal.cat);r.querySelector("muscle-map").setAttribute("selected-ids",l.join());
 r.querySelectorAll('[data-act="musT82"]').forEach(b=>{const on=b.dataset.arg?l.includes(b.dataset.arg):false;b.classList.toggle("on",on);if(b.dataset.arg)b.setAttribute("aria-pressed",on);else b.disabled=!l.length});
 r.querySelectorAll('[data-act="musG82"]').forEach(b=>b.setAttribute("aria-pressed",MG82[b.dataset.arg][1].every(i=>l.includes(i))));
 r.querySelector('[data-act="musA82"]').hidden=!S.settings.mus82?.[modal.name]}
const _rm82=renderModal;renderModal=function(){if(modal?.t!=="mus82")return _rm82();const nm=modal.name,l=musOf82(nm,modal.cat);
 mroot.innerHTML=`<div class="sheet mm-sh"><div role="dialog" aria-modal="true" aria-label="השרירים בתרגיל"><h3>${esc(nm)}</h3><div class="mm-d"><div class="mm-f">${musMap82(l,"",1)}</div><div class="mm-g">${MG82.map(([n,r],i)=>`<div class="mm-l"><button data-act="musG82" data-arg="${i}" aria-pressed="false">${n}</button><div class="chips">${r.map(id=>`<button class="chip sm" data-act="musT82" data-arg="${id}" aria-pressed="false">${esc(Muscles.by[id][LANG])}</button>`).join("")}</div></div>`).join("")}</div>
 <div class="mm-e"><button class="btn2" data-act="musT82" data-arg="">ניקוי</button><button class="btn2" data-act="musA82">חזרה לברירת המחדל</button><button class="btn2" data-act="musP82">שמירת תמונה</button><button class="btn" data-act="close">סיום</button></div></div></div></div>`;musSheet82()};
Object.assign(A,{mus82(){const e=musEx82();if(!e)return;pedSync();modal={t:"mus82",name:e.name,cat:e.muscles||""};renderModal()},
 musT82(i){const l=musOf82(modal.name,modal.cat);musSet82(!i?[]:l.includes(i)?l.filter(x=>x!==i):[...l,i])},
 musG82(g){const r=MG82[g][1],l=musOf82(modal.name,modal.cat);musSet82(r.every(i=>l.includes(i))?l.filter(i=>!r.includes(i)):[...new Set([...l,...r])])},
 musA82(){musSet82(null)},
 async musP82(){const n=modal.name;try{const u=URL.createObjectURL(await Muscles.png(musOf82(n,modal.cat))),a=document.createElement("a");a.href=u;a.download=n.replace(/[\\/:*?"<>|]/g," ")+".png";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}catch(e){toast("התמונה לא נשמרה. אפשר לנסות שוב.")}}});
document.addEventListener("muscle-toggle",e=>{if(modal?.t==="mus82")A.musT82(e.detail.id)});
/* trainee: the whole workout before it starts, a small figure beside the exercise during it, a large one with the names in the exercise sheet */
const _detail82=V.detail;V.detail=function(){const h=_detail82.apply(this,arguments),l=[...new Set((prog(arg)?.exercises||[]).flatMap(e=>musOf82(e.name,e.muscles)))];return l.length?h.replace('<div class="stack mt16">',()=>musMap82(l,"mm-w")+'<div class="stack mt16">'):h};
const _sess82=V.session;V.session=function(){const h=_sess82.apply(this,arguments),c=sess?.sets.find(s=>!s.done);if(!c)return h;const l=musOf82(c.exerciseName,c.muscles);if(!l.length)return h;
 return h.replace(/<div class="card ws-card">(<h2>[\s\S]*?<\/h2>)(<div class="ws-tags">[\s\S]*?<\/div>)/,(_,a,b)=>`<div class="card ws-card"><div class="mm-h"><div>${a}${b}</div><button class="mm-s" data-act="info" data-arg="${esc(c.exerciseName)}" aria-label="השרירים בתרגיל: ${esc(musNames82(l))}">${musMap82(l)}</button></div>`)};
const _info82=infoHtml;infoHtml=function(n){const h=_info82(n),l=musOf82(n,byName(n)?.muscles);if(!l.length)return h;const m=`<div class="mm-i">${musMap82(l)}<p>${esc(musNames82(l))}</p></div>`,k=h.indexOf('<div class="grid2');return k<0?h+m:h.slice(0,k)+m+h.slice(k)};

/* ================= v83: the coach's desktop. The screens live in src/desk (a shadow root: their styles and the phone's never touch); this block is the only bridge.
   Views the new desktop doesn't draw itself (exercise library, WhatsApp, notifications, result card...) are the app's own pages, shown in the same frame through a slot. ================= */
/* opening hours: a range list per day. "08:00-20:00" strings, because Firestore has no lists inside lists. days/from/to stay filled for older phones */
const hr83=a=>a?.hr?.length===7?a.hr.map(d=>({on:!!d.on,r:(d.r||[]).map(x=>x.split("-"))})):[...Array(7)].map((_,i)=>({on:(a?.days||[0,1,2,3,4]).includes(i),r:[[a?.from||"08:00",a?.to||"20:00"]]}));
const _av83=availNow;availNow=function(a){if(!a?.on||!a.hr)return _av83(a);const H=hr83(a).map(d=>d.on?d.r.filter(r=>r[0]<r[1]).sort((x,y)=>x[0]<y[0]?-1:1):[]),n=new Date(),t=n.toTimeString().slice(0,5);if(H[n.getDay()].some(r=>t>=r[0]&&t<r[1]))return null;
 for(let i=0;i<8;i++){const d=(n.getDay()+i)%7,r=H[d].find(r=>i||r[0]>t);if(r)return i===0?`היום ב-${r[0]}`:i===1?`מחר ב-${r[0]}`:`ביום ${DOW[d]}׳ ב-${r[0]}`}return"בקרוב"};
/* weekly check-in: the coach's own questions, beside the six ready ones. q (the ready ones that are on) stays for older phones */
const CKT83={mood:"scale",sleep:"num",hunger:"pick",kg:"num",energy:"scale",note:"text"},HU83={low:"נמוך",mid:"בינוני",high:"גבוה"};
const ckq83=()=>{const c=ckCfg21();return{day:c.day,qs:(c.qs||CKQ21.map(([k,l])=>({id:k,q:l,t:CKT83[k],on:c.q.includes(k),o:k==="hunger"?"נמוך, בינוני, גבוה":""}))).map(q=>({...q}))}};
const _ckQs83=ckQs21;ckQs21=function(){const c=S.coachCheckin;return c?.qs?c.qs.filter(q=>q.on&&q.q).map(q=>{const b=CKQ21.find(x=>x[0]===q.id);return b&&b[1]===q.q&&CKT83[q.id]===q.t?b:[q.id,q.q,"c83",1,q]}):_ckQs83()};
const _ckH83=ck20Html;ck20Html=function(){const m=modal,qs=ckQs21(),st=m.step||0,x=qs[st];if(x?.[2]!=="c83"){const h=_ckH83();return st<qs.length-1?h.replace('data-act="ck20Save">',`data-act="ck83N" data-arg="note">`):h}
 const[k,q,,,o]=x,b=(v,l)=>`<button class="${m.a[k]==v?"on":""}" data-act="ck83A" data-arg="${esc(k+":"+v)}"><b>${esc(l)}</b></button>`,last=st===qs.length-1;
 return`<p class="s12 m40">צ׳ק־אין שבועי · שאלה ${st+1} מתוך ${qs.length}</p><span class="bar mt8" style="display:block"><i style="width:${(st+1)/qs.length*100}%"></i></span><h3 class="ck20-q">${esc(q)}</h3>${o.t==="scale"?`<div class="ck20-o">${[1,2,3,4,5].map(v=>b(v,v)).join("")}</div>`:o.t==="yes"?`<div class="ck20-o">${b("כן","כן")}${b("לא","לא")}</div>`:o.t==="pick"?`<div class="ck20-o">${String(o.o||"").split(",").map(s=>s.trim()).filter(Boolean).map(s=>b(s,s)).join("")}</div>`:o.t==="num"?`<input id="ck83i" class="field mt16" type="number" inputmode="decimal" dir="ltr" value="${esc(m.a[k]??"")}" aria-label="${esc(q)}">`:`<textarea id="ck83i" class="field mt12" rows="3" placeholder="לא חובה" aria-label="${esc(q)}">${esc(m.a[k]||"")}</textarea>`}${["num","text"].includes(o.t)||o.t==="pick"&&!String(o.o||"").trim()?`<button class="btn mt12" data-act="ck83N" data-arg="${esc(k)}">${last?"שליחה":"הבא"}</button>`:""}<button class="ghost" data-act="close">אחר כך</button>`};
const ckNx83=()=>{modal.step++;modal.step>=ckQs21().length?A.ck20Save():renderModal()};
Object.assign(A,{ck83A(v){const i=v.indexOf(":"),x=v.slice(i+1);modal.a[v.slice(0,i)]=x!==""&&!isNaN(+x)?+x:x;ckNx83()},ck83N(k){const e=document.getElementById(k==="note"&&document.getElementById("ck20t")?"ck20t":"ck83i"),v=(e?.value||"").trim();if(v)modal.a[k]=e.type==="number"?+v:v;ckNx83()}});
const ckRow83=(c,a)=>c.filter(q=>a[q.id]!=null&&a[q.id]!=="").map(q=>[q.q,(q.id==="hunger"&&HU83[a.hunger])||(q.t==="scale"?`${a[q.id]} מתוך 5`:a[q.id])]);
const _ckS83=A.ck20Save;A.ck20Save=function(){const a={...modal.a},c=S.coachCheckin?.qs,n0=S.messages?.length||0;if(!c)return _ckS83.apply(this,arguments);const keep=a.note;const r=_ckS83.apply(this,arguments),m=S.messages?.[0];if(m?.kind==="checkin"&&S.messages.length>n0){if(keep&&!m.ck.note)m.ck.note=keep;m.text="צ׳ק־אין שבועי · "+ckRow83(c,m.ck).map(x=>x.join(" ")).join(" · ");store.put("messages",m)}return r};
/* an automation aimed at a goal follows the goal chosen in the trainee's card */
const _aud83=aud20;aud20=function(r){const f=_aud83(r),x=AU20().rules[r.id]?.aud;return x?.m==="goal"?t=>t.goalKey===x.g||f(t):f};
/* a menu changed for one person says so */
const _mo83=menuOut;menuOut=function(m,id){return{..._mo83(m,id),...(m.custom!=null?{custom:!!m.custom}:{})}};
const full83=new WeakSet;let D83=null,H83=null,C83=null,last83="";const once83={};
const later83=(k,f,ms=700)=>{clearTimeout(once83[k]?.t);once83[k]={f,t:setTimeout(()=>{delete once83[k];f()},ms)}};
addEventListener("pagehide",()=>Object.keys(once83).forEach(k=>{const o=once83[k];clearTimeout(o.t);delete once83[k];o.f()}));
const meta83=()=>later83("meta",()=>store.meta());
const VW83={overview:"overview",trainees:"trainees",ctrainee:"trainee",plans:"plans",menus:"menus",calendar:"calendar",wins:"wins",payments:"payments",messages:"messages",newtr:"newtr",me:"prefs",auto:"prefs",meBrand:"prefs",meDocs:"prefs",meHours:"prefs"},ST83={auto:"אוטומציות",meBrand:"מיתוג",meDocs:"מסמכים לחתימה",meHours:"שעות זמינות"},TB83={plan:"תוכנית",menu:"תזונה",nut:"תזונה",pay:"תשלום",info:"פרטים",details:"פרטים"};
const exMemo={k:"",l:[]},own83=()=>S.settings.cardBrand||(S.settings.cardBrand={});
const X83={LANG,LOC,MEAS,GOALS,TY:TY19,foods:FOODS,
 trainees:()=>trainees,data:t=>trData(t)||null,ready:()=>traineesLoaded&&(trainees.length>0||X83.loaded),loaded:false,payState,goalLbl,face:t=>faceOf(t),weekCount,plannedDays:p=>p?.cycle?new Set(p.cycle.flatMap(k=>p.workouts[k]?.days||[])).size||p.cycle.length:0,dayISO,daysBetween,dayKey,weekStart,
 /* the lists load a light version; a trainee's page needs the rest: measures, photos, all weigh-ins */
 full:t=>{const d=trData(t);if(!d||full83.has(d)||!t.traineeUid)return;full83.add(d);store.loadTraineeData(t.traineeUid).then(x=>{for(const k of["workouts","weights","meals","runs","measures","photos"])if(x[k])d[k]=x[k];render()}).catch(e=>{console.error(e)})},
 tasks:()=>aitems28(),nextCheck:()=>nextCheck28(),mark:mark28,unmark:k=>{if(S.settings.attnDone)delete S.settings.attnDone[k];const L=log28();L.items=L.items.filter(x=>x.key!==k);store.meta()},think:()=>{force87=true;return loadSummaries()},
 evOn:evOn19,gOn:()=>!!gTok19,google:()=>S.settings.gcal19?.clientId?A.cal19Conn():toast("החיבור ל-Google עוד לא הוגדר"),
 docs:t=>{if(!tdocs[t.email]){tdocs[t.email]={list:[],signs:[],wait:1};store.docsOfTrainee(t.traineeUid).then(r=>{tdocs[t.email]=r;render()}).catch(e=>{console.error(e);tdocs[t.email]={list:[],signs:[],err:1};render()})}return tdocs[t.email]},
 greet:()=>{const h=new Date().getHours(),n=firstName();return`${h<5?"לילה טוב":h<12?"בוקר טוב":h<17?"צהריים טובים":h<21?"ערב טוב":"לילה טוב"}${n?`, ${esc(n)}`:""}`},todayStr,best:best32,prs:prs18,
 checkin:t=>{const m=(trData(t)?.messages||[]).filter(m=>m.kind==="checkin"&&m.ck).sort((a,b)=>a.date<b.date?1:-1)[0];if(!m)return null;const a=ckRow83(ckq83().qs,m.ck);return a.length?{date:m.date,a}:null},
 volume:ws=>ws.reduce((s,w)=>s+(w.exercises||[]).reduce((a,e)=>a+(e.sets||[]).reduce((b,x)=>b+(x.bodyweight?0:(+x.weight||0)*(+x.reps||0)),0),0),0),mealName:k=>MEAL_T[k]||"ארוחה",waNum:waNum23,uname:t=>t.username||store.usernameOf(t.email)||"",
 unread:unreadTotal,me:()=>user?.displayName||store.usernameOf(user?.email)||"מאמן",uid:()=>user?.uid||"",modal:()=>!!modal||!!mroot.firstChild,err:errTxt,meta:()=>store.meta(),newId:uid,convos,preview:lastPreview,when:convoTime,
 read:t=>{const ms=(trData(t)?.messages||[]).slice().sort((a,b)=>a.date<b.date?1:-1);if(!ms[0]||unreadOf(t)>4||t.msgRead&&ms[0].date<=t.msgRead)return;t.msgRead=ms[0].date;store.updateTrainee(t.email,{msgRead:t.msgRead}).catch(()=>{})},
 send:(t,text)=>X83.push(t,{text}),ask:(t,p)=>X83.push(t,{kind:"pay",...p}),
 push:async(t,o)=>{const m={id:uid(),date:new Date().toISOString(),...o};try{await chatSend(t,m)}catch(e){const c=trData(t)?.chat;if(c?.msgs)c.msgs=c.msgs.filter(x=>x.id!==m.id);throw e}if(chat.who===t.email&&chat.st&&!(chat.st.cm||[]).some(x=>x.id===m.id)){chat.st.cm=[...(chat.st.cm||[]),m];paint()}return m},
 unsend:async(t,m)=>{const d=trData(t),msgs=(d?.chat?.msgs||[]).filter(x=>x.id!==m.id);await store.sendToTrainee(t.traineeUid,"chat",{msgs});if(d)d.chat={msgs,updated:new Date().toISOString()};if(chat.who===t.email&&chat.st){chat.st.cm=(chat.st.cm||[]).filter(x=>x.id!==m.id);paint()}},
 paid:async t=>{const old={payment:t.payment,payments:t.payments||[]},base=t.payment?.paidUntil>dayISO()?new Date(t.payment.paidUntil):new Date();base.setMonth(base.getMonth()+1);const patch={payment:{...t.payment,paidUntil:dayISO(base)},payments:[...old.payments,{date:new Date().toISOString(),amount:+t.payment.amount}]};Object.assign(t,patch);
  try{await store.updateTrainee(t.email,patch)}catch(e){Object.assign(t,old);throw e}pushAcct70(t);return async()=>{Object.assign(t,old);await store.updateTrainee(t.email,old);pushAcct70(t)}},
 update:async(em,p,acct)=>{await store.updateTrainee(em,p);const t=trainees.find(x=>x.email===em);if(t&&(acct||"payShow"in p))pushAcct70(t)},
 remove:async t=>{await store.removeTrainee(t.email);trainees=trainees.filter(x=>x.email!==t.email);delete tsum[t.email];if(tv.email===t.email)tv={email:null,status:null}},
 meetAdd:(r,t)=>{const rec={id:uid(),where:"",...r};S.settings.meet19=[...M19(),rec].filter(x=>new Date(x.start)>Date.now()-60*864e5).sort((a,b)=>a.start<b.start?-1:1);store.meta();gInsert19(rec,t);return rec.id},
 meetDel:id=>{const m=M19().find(x=>x.id===id);if(!m)return null;S.settings.meet19=M19().filter(x=>x.id!==id);store.meta();if(gTok19&&m.gid)g83(m.gid,"DELETE");return()=>{const r={...m};delete r.gid;S.settings.meet19=[...M19(),r].sort((a,b)=>a.start<b.start?-1:1);store.meta();gInsert19(r,trainees.find(x=>x.email===r.email))}},
 meetMove:(id,start)=>{const m=M19().find(x=>x.id===id);if(!m)return;m.start=start;M19().sort((a,b)=>a.start<b.start?-1:1);store.meta();if(gTok19&&m.gid)g83(m.gid,"PATCH",{start:{dateTime:start},end:{dateTime:new Date(+new Date(start)+(m.dur||45)*6e4).toISOString()}})},
 docAdd:t=>{arg=t.email;A.docAdd()},docView:(t,id)=>{arg=t.email;A.docView(id)},docSigned:(t,id)=>{arg=t.email;A.docSigned(id)},csv:()=>A.ex21Open(),legacy:v=>go(v),
 at:(v,em)=>{view=Object.keys(VW83).find(k=>VW83[k]===v)||"overview";arg=em||null;if(v==="messages"){if(em)msg21=em}else if(chat.who&&chat.who!=="me")chatStop();app.innerHTML=""},
 /* plans and menus */
 cat:e=>catOf(e),mus:musOf82,musAuto:musAuto82,musIs:n=>!!S.settings.mus82?.[n],musSet:(n,l)=>{const o={...(S.settings.mus82||{})};if(l)o[n]=l;else delete o[n];S.settings.mus82=o;store.meta()},
 exs:()=>{const k=[EXT.length,S.custom?.length||0].join();if(exMemo.k!==k){exMemo.k=k;exMemo.l=allEx()}return exMemo.l},exFind:(q,keep,max)=>{xload76();return xlSearch76(q,keep,max)},
 exRec:e=>({name:e.name,muscles:e.muscles||catOf(e),sets:e.sets||3,reps:e.reps||10,repsLabel:e.repsLabel||"8-12",rest:e.rest??90,restLabel:e.restLabel||"",weight:e.weight==="bw"||(e.home&&!e.weight)?"bw":(typeof e.weight==="number"?e.weight:0),guide:safeUrl(e.guide||e.video||"")||"",note:""}),
 exUse:e=>{if(!e.ext)return;const{ext,k,...rec}=e;S.custom=S.custom||[];if(!S.custom.some(x=>x.name===rec.name)){S.custom.push(rec);store.meta()}},
 exNew:(name,muscles)=>{const e={name,muscles,home:false,sets:3,reps:10,repsLabel:"8-12",weight:0,rest:90,restLabel:"90 שנ׳",guide:"",custom:true};S.custom=[...(S.custom||[]),e];store.meta();return e},
 prot:protein28,normMenu,tplPlans:()=>S.tplPlans||(S.tplPlans=[]),tplMenus:()=>S.tplMenus||(S.tplMenus=[]),setTpl:(P,l)=>{S[P?"tplPlans":"tplMenus"]=l;meta83()},genPlan,sendWork:(t,P,d,id)=>P?sendPlanTo(t,d,id):sendMenuTo(t,d,id),
 recs:all=>{const h=hid63();return[...own63().map(r=>({i:r.id,n:r.name||"",k:+r.kcal||0,p:+r.p||0})),...(rlGet63()||[]).map(r=>({i:r.i,n:r.n,k:r.k,p:r.p,off:[...r.cat].every(c=>h.includes(c))})).filter(r=>all||!r.off)]},recsReady:()=>!!rlGet63(),
 recImg:i=>{const o=own63().find(r=>r.id===i);if(o)return o.img||"";const r=(RL63||[]).find(r=>String(r.i)===String(i));return r&&!r.ni?rlImg63(r):""},recCats:()=>[...CATO63].map(c=>[c,CATN63[c],!hid63().includes(c)]),recCat:c=>A.rcHide63(c),recNew:()=>A.rc22New(),recOpen:i=>own63().some(r=>r.id===i)?A.rc22Open(i):A.rl63Open(i),
 /* settings */
 rules:()=>rules21().map(r=>{const u=AU20().rules[r.id]||{},a=u.aud||{};return{id:r.id,t:r.trig,n:+r.n||0,x:r.txt??(r.def?r.def.txt({name:"{שם}"},"{פרט}"):""),on:!!u.on,m:a.m||"all",g:a.g||"loss",e:a.e||[],own:r.custom?1:0}}),
 ruleSave:r=>{const a=AU20();a.rules[r.id]={...(a.rules[r.id]||{}),on:!!r.on,aud:{m:r.m,g:r.g,e:r.e}};const v={trig:r.t,n:r.n,txt:r.x};if(r.own){a.custom=a.custom||[];const c=a.custom.find(x=>x.id===r.id);c?Object.assign(c,v,{h:null}):a.custom.push({id:r.id,h:null,...v})}else{const o=X83.rules().find(x=>x.id===r.id);if(o.x!==r.x||o.n!==r.n)a.edit={...(a.edit||{}),[r.id]:{...v,h:null}}}meta83()},
 ruleDel:r=>{const a=AU20(),c=a.custom,u=a.rules[r.id];a.custom=(c||[]).filter(x=>x.id!==r.id);delete a.rules[r.id];meta83();return()=>{a.custom=c;a.rules[r.id]=u;meta83()}},
 drafts:()=>drafts20().map(d=>({key:d.key,t:d.t,h:d.r.h,txt:d.txt})),draftDone:(k,o)=>{const d=AU20().done;if(o)d[k]=dayISO();else delete d[k];meta83()},
 ckGet:ckq83,ckSet:c=>{S.settings.ck21={...ckCfg21(),day:c.day,qs:c.qs.map(q=>({id:q.id,q:q.q,t:q.t,on:!!q.on,o:q.o||""})),q:c.qs.filter(q=>q.on&&CKT83[q.id]).map(q=>q.id)};meta83()},ckSend:async()=>{const c={...ckCfg21(),qs:ckq83().qs};let n=0;for(const t of trainees.filter(t=>t.traineeUid))try{await store.sendToTrainee(t.traineeUid,"checkin",c);n++}catch(e){console.error(e)}return n},
 hours:()=>{const a=S.settings.avail||{};return{on:!!a.on,msg:a.msg||"",hr:hr83(a)}},hoursSet:h=>{const d=h.hr.map((x,i)=>x.on?i:-1).filter(i=>i>=0),r=h.hr.filter(x=>x.on).flatMap(x=>x.r);S.settings.avail={on:h.on,msg:h.msg.trim(),hr:h.hr.map(x=>({on:!!x.on,r:x.r.map(y=>y.join("-"))})),days:d,from:r.map(x=>x[0]).sort()[0]||"08:00",to:r.map(x=>x[1]).sort().pop()||"20:00"};meta83();later83("avail",pushAvail,1200)},
 brandSet:c=>{if(!okHex29(c))return;S.settings.brand=c;applyBrand29();meta83();later83("brand",()=>pushBrand29(c),900)},biz:()=>own83().biz||"",bizSet:v=>{own83().biz=v;meta83()},logo:()=>own83().logo||"",logoDel:()=>{const b=own83(),l=b.logo;b.logo=null;store.meta();return()=>{b.logo=l;store.meta()}},
 logoPick:async()=>{const f=await pickFile2("image/png,image/jpeg");if(!f)return;const im=new Image(),u=URL.createObjectURL(f);try{im.src=u;await im.decode();const s=Math.min(1,320/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);own83().logo=c.toDataURL("image/png");store.meta()}finally{URL.revokeObjectURL(u)}},
 install:()=>A.inst77(),legal:()=>A.legal66(),logout:()=>A.logout(),setLang:l=>A.setLang70(l),waOn:()=>{waLoad79();return!!wa79.ready},waTxt:()=>wa79.connected?"מחובר":"לא מחובר",nfOn:()=>!!nfOk77(),nfTxt:()=>nf70().on?"מופעל":"כבוי",own:()=>{stLoad80();return own80()},
 lib:()=>{if(docLib===null&&!once83.lib){once83.lib={t:0,f(){}};loadDocLib().finally(()=>delete once83.lib)}return docLib},libView:i=>A.libView(i),libDel:i=>A.libDel(i),libUp:()=>uploadDoc(),
 userTaken:u=>trainees.some(t=>(t.username||store.usernameOf(t.email))===u),wzMsg:d=>{const w0=wz;wz={d:{...d,msg:""}};try{return wzMsg()}finally{wz=w0}},
 wzCreate:async(d,send)=>{const e=document.createElement("p");e.id="wzErr";e.hidden=true;document.body.append(e);wz=wzNew();Object.assign(wz.d,d);wz.step=4;const me=wz;try{await A.wzCreate(send?"send":"none");return me.done||{err:e.textContent}}finally{e.remove();wz=null}},
 /* the thread of the open conversation is the app's live chat, in a slot. it is rebuilt only when the conversation changes or its own parts do; what is being typed stays */
 after:s=>{if(s.v!=="messages"){if(last83){last83="";C83.innerHTML=""}return}const t=s.chat!=null&&D83?.cur();if(!t){C83.innerHTML="";last83="";return}msg21=arg=t.email;if(chat.who!==t.email){chat.painted=false;chatStart(t)}
  const h=chatBox({search:false});if(h===last83&&C83.firstChild)return;const i=document.getElementById("c6txt"),same=C83.dataset.e===t.email,v=same?i?.value:"",f=same&&document.activeElement===i,p=i?.selectionStart;last83=h;C83.dataset.e=t.email;C83.innerHTML=h;const n=document.getElementById("c6txt");if(n&&v){n.value=v;upd8()}if(n&&f){n.focus({preventScroll:true});try{n.setSelectionRange(p,p)}catch(e){}}chat.painted=false;paint()}};
const _pt83=paint;paint=function(){const r=_pt83.apply(this,arguments);if(D83?.live&&D83.S.v==="messages")later83("list",()=>D83.live&&D83.draw(),80);return r};
const g83=(id,method,body)=>fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`,{method,headers:{Authorization:"Bearer "+gTok19,"Content-Type":"application/json"},body:body&&JSON.stringify(body)}).catch(()=>{});
const _ls83=loadSummaries;loadSummaries=async function(){X83.loaded=true;return _ls83.apply(this,arguments)};
/* choosing on the desktop never redraws the page: while it is shown, every render() of the app only updates it in place */
/* the desktop's code is a file of its own, so phones never download it. if it can't be fetched, the previous desktop screens stay */
let mk83=null,bad83=false;const get83=()=>get83.p||(get83.p=import("./desk/desk.js").then(m=>{mk83=m.createDesk;render()}).catch(e=>{console.error(e);bad83=true;render()}));if(isDesk())get83();
const _r83=render;render=function(){const on=role==="coach"&&isDesk()&&!bad83&&!NONAV.has(view)&&view!=="tlink";
 if(on&&!mk83){get83();return}
 if(!on){if(H83&&app.parentNode===H83){H83.before(app);app.removeAttribute("slot");C83.innerHTML="";last83="";D83.live=false;H83.style.display="none"}return _r83.apply(this,arguments)}
 _dk=true;document.body.classList.add("desk","c4");if(!traineesLoaded)loadTrainees();
 if(!D83){H83=document.createElement("div");H83.id="desk83";C83=document.createElement("div");C83.slot="chat";C83.className="chat83";app.before(H83);H83.append(C83);D83=mk83(H83,X83);watchRoot(D83.root)}
 if(app.parentNode!==H83){app.innerHTML="";app.slot="app";H83.append(app);H83.style.display=""}
 const first=!D83.live;D83.live=true;applyBrand29();if(D83.S.b!==brand29())D83.brand(brand29());let v=VW83[view],a=arg;
 if(!v){_r83.apply(this,arguments);D83.open(first||D83.S.v!=="legacy");return}app.innerHTML="";
 if(view==="ctrainee"&&ttab==="chat"){ttab="ov";v="messages";msg21=a}if(v==="messages")a=msg21;
 if(ST83[view]){D83.S.set=ST83[view];view="me"}const i=a?D83.index(a):null,s=D83.S;
 if(s.v!==v||v==="trainee"&&s.tr!==i||v==="messages"&&i!=null&&s.chat!==i){D83.go(v+(i!=null&&["trainee","messages"].includes(v)?"-"+i:""),v!=="newtr");if(v==="trainee"&&TB83[ttab]){s.tt=TB83[ttab];ttab="ov";D83.draw()}else if(v==="trainee"&&i==null)D83.go("trainees")}else D83.draw();renderModal()};

/* ===== v86: a profile photo for every trainee. The trainee adds it on "אני", or the coach from the trainee's page; both see it everywhere ===== */
/* one small picture per trainee, kept on the coach's device and asked for again only after half a day, so lists cost no extra reads */
const face86=t=>!t.self&&!t.traineeUid?avatar(t):`<button type="button" class="fc86" data-face="${t.self?"me":esc(t.email)}" aria-label="תמונת פרופיל">${avatar(t)}<span class="fc86-c">${ic("cam86")}</span></button>`;
IC.cam86='<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';
const keep86=()=>{try{localStorage.setItem("pt_faces",JSON.stringify({u:user?.uid,f:FACES}))}catch(e){}};
async function faces86(){const me=user?.uid;if(role!=="coach"||!me)return;
 if(!faces86.read){faces86.read=1;try{const j=JSON.parse(localStorage.getItem("pt_faces")||"null");if(j?.u===me)Object.assign(FACES,j.f)}catch(e){}}
 const old=trainees.filter(t=>t.traineeUid&&!(Date.now()-(FACES[t.traineeUid]?.at||0)<432e5));if(!old.length)return;
 await Promise.all(old.map(async t=>{try{const f=await store.loadFace(t.traineeUid);if(user?.uid===me)FACES[t.traineeUid]={src:okFace(f?.src),at:Date.now()}}catch(e){}}));if(user?.uid!==me)return;keep86();if(!modal)render()}
const _ls86=loadSummaries;loadSummaries=async function(){const r=await _ls86.apply(this,arguments);faces86();return r};
async function save86(who,src){const t=who==="me"?null:trainees.find(x=>x.email===who),old=t?FACES[t.traineeUid]:myFace,put=v=>{if(t){FACES[t.traineeUid]=v;keep86()}else myFace=v;render()};
 put({src,at:Date.now()});try{await store.saveFace(t?t.traineeUid:null,src);toast(src?"התמונה נשמרה":"התמונה הוסרה")}catch(e){console.error(e);put(old);toast("לא הצלחנו לשמור את התמונה. נסו שוב")}}
{let box=null,who="",back=null;
 const shut=()=>{box?.remove();box=null;back?.focus?.({preventScroll:true});back=null},pick=(l,cam)=>`<label class="btn2">${l}<input type="file" accept="image/*"${cam?` capture="${cam}"`:""} hidden></label>`;
 function open(w,b){shut();who=w;back=b;const has=faceOf(w==="me"?{self:1}:trainees.find(x=>x.email===w));box=document.createElement("div");box.className="f86";box.innerHTML=`<div class="f86-s" tabindex="-1" role="dialog" aria-modal="true" aria-label="תמונת פרופיל">${matchMedia("(pointer:coarse)").matches?pick("צילום",w==="me"?"user":"environment")+pick("בחירה מהגלריה"):pick(has?"החלפת התמונה":"בחירת תמונה")}${has?'<button class="btn2" data-f="rm">הסרת התמונה</button>':""}<button class="ghost" data-f="x">ביטול</button></div>`;document.body.append(box);
  box.onclick=e=>{const f=e.target.dataset.f;if(e.target===box||f==="x")shut();else if(f==="rm"){save86(who,"");shut()}};
  box.querySelectorAll("input").forEach(i=>i.onchange=()=>{const f=i.files[0];if(f)crop(f)});box.firstChild.focus({preventScroll:true})}
 function crop(file){const url=URL.createObjectURL(file),im=new Image();im.draggable=false;im.onerror=()=>{URL.revokeObjectURL(url);shut();toast("אי אפשר לפתוח את הקובץ הזה")};
  im.onload=()=>{if(!box)return;box.classList.add("cr");box.innerHTML='<div class="f86-t"></div><div class="f86-z"><input type="range" min="1" max="4" step="0.01" value="1" aria-label="הגדלה"></div><div class="f86-b"><button class="btn2" data-f="x">ביטול</button><button class="btn" data-f="ok">שמירה</button></div>';
   const st=box.querySelector(".f86-t"),z=box.querySelector("input"),W=im.naturalWidth,H=im.naturalHeight,R=Math.min(innerWidth*.76,310),base=R/Math.min(W,H);let x=0,y=0,k=1,pd=0;const P=new Map;st.append(im);
   const put=()=>{const w=W*base*k,h=H*base*k;x=Math.max((R-w)/2,Math.min((w-R)/2,x));y=Math.max((R-h)/2,Math.min((h-R)/2,y));im.style.cssText=`width:${w}px;height:${h}px;transform:translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`},zoom=n=>{n=Math.min(4,Math.max(1,n));x*=n/k;y*=n/k;k=n;z.value=k;put()};put();
   z.oninput=()=>zoom(+z.value);st.onwheel=e=>{e.preventDefault();zoom(k*(1-e.deltaY/600))};st.onpointerdown=e=>{st.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);pd=0};st.onpointerup=st.onpointercancel=e=>{P.delete(e.pointerId);pd=0};
   st.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1){x+=e.clientX-o[0];y+=e.clientY-o[1];put()}else{const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)zoom(k*d/pd);pd=d}};
   box.querySelector('[data-f="ok"]').onclick=e=>{e.stopPropagation();const s=base*k,w=R/s,c=document.createElement("canvas");c.width=c.height=320;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,320,320);g.drawImage(im,W/2-x/s-w/2,H/2-y/s-w/2,w,w,0,0,320,320);const src=c.toDataURL("image/jpeg",.82);URL.revokeObjectURL(url);save86(who,src);shut()}};
  im.src=url}
 document.addEventListener("click",e=>{const b=e.composedPath().find(x=>x.dataset?.face);if(b){e.preventDefault();open(b.dataset.face,b)}});
 document.addEventListener("keydown",e=>{if(box&&e.key==="Escape"){e.stopPropagation();shut()}},true)}

/* ===== v87: the assistant is connected to AI. The rules keep finding the facts; the AI reads them together with the chat and says who is slipping, why, and what to write ===== */
/* per trainee, on the coach's device: what the AI said, and the facts it was said about, so the same facts are never sent twice */
let force87=false,busy87=null,last87=0;
const act87=d=>[(d.workouts||[])[0]?.date,(d.weights||[])[0]?.date,...(d.meals||[]).map(m=>m.id),...(d.messages||[]).map(m=>m.date),...(d.chat?.msgs||[]).map(m=>m.date)].filter(Boolean).sort().pop()||"";
function facts87(t,d){const a=as28().scan,ago=x=>Math.max(0,daysBetween(dayISO(new Date(x)),dayISO())),per=(ds,n)=>{const w=Array(n).fill(0);ds.forEach(x=>{const i=Math.floor(ago(x)/7);if(i<n)w[i]++});return w},o={goal:goalLbl(t.goalKey)||t.goal||""};
 const names=[t.name,user?.displayName].flatMap(n=>(n||"").split(/\s+/)).filter(n=>n.length>1),hide=x=>names.reduce((s,n)=>s.split(n).join("***"),String(x)).replace(/\S+@\S+|https?:\S+|\+?\d[\d\s-]{7,}\d/g,"***");
 if(a.idle.on){const w=d.workouts||[];if(w.length){o.idle=ago(w[0].date);o.weeks=per(w.map(x=>x.date),4)}if(d.plan)o.planned=X83.plannedDays(d.plan)}
 if(a.nut.on||a.prot.on){const L=(d.meals||[]).filter(m=>(m.log||[]).length).sort((x,y)=>x.id<y.id?1:-1),av=k=>{const v=L.filter(m=>ago(m.id)<7&&ago(m.id)>0).map(m=>m.log.flatMap(l=>l.items||[]).reduce((s,i)=>s+(+i[k]||0),0)).filter(Boolean);return v.length?Math.round(v.reduce((x,y)=>x+y,0)/v.length):undefined};
  if(L.length){o.foodIdle=ago(L[0].id);o.foodWeeks=per(L.map(m=>m.id),4);o.prot=av("p");o.kcal=av("kcal")}if(d.menu){o.protGoal=+d.menu.protein||undefined;o.kcalGoal=+d.menu.kcal||undefined}}
 if(a.plat.on){const w=(d.weights||[]).slice(0,6);if(w.length){o.kg=w.map(x=>+x.kg);o.kgDays=w.map(x=>ago(x.date))}}
 if(a.msg.on||a.req.on){const c=[...(d.messages||[]).map(m=>({...m,by:"t"})),...(d.chat?.msgs||[]).map(m=>({...m,by:"c"}))].filter(m=>typeof m.text==="string"&&m.text.trim()&&ago(m.date)<=30).sort((x,y)=>x.date<y.date?-1:1).slice(-6);if(c.length)o.chat=c.map(m=>({by:m.by,d:ago(m.date),text:hide(m.text).slice(0,240)}))}
 return o}
const keep87=()=>{try{localStorage.setItem("pt_ai",JSON.stringify({u:user?.uid,d:AI87}))}catch(e){}};
/* 1: checked, 0: nothing new to check, -1: the AI did not answer */
async function ai87(force){const me=user?.uid;if(role!=="coach"||!me||!store.cloud)return 0;if(busy87)return busy87;
 if(!ai87.read){ai87.read=1;try{const j=JSON.parse(localStorage.getItem("pt_ai")||"null");if(j?.u===me)Object.assign(AI87,j.d)}catch(e){}}
 const Q=trainees.filter(t=>t.traineeUid&&trData(t)).map(t=>{const d=trData(t),f=facts87(t,d);return{t,f,a:act87(d),h:LANG+JSON.stringify(f)}}).filter(x=>{const o=AI87[x.t.traineeUid];return Object.keys(x.f).length>1&&(!o||o.h!==x.h&&(force||o.a!==x.a&&Date.now()-o.at>36e5||Date.now()-o.at>144e5))});
 if(!Q.length)return 0;
 return busy87=(async()=>{let ok=0,bad=0;const G=[];for(let i=0;i<Q.length;i+=5)G.push(Q.slice(i,i+5));
  const one=async g=>{try{const r=await fetch(PUSH9+"/ai/watch",{method:"POST",signal:AbortSignal.timeout(4e4),headers:{"Content-Type":"application/json",Authorization:"Bearer "+await store.idToken()},body:JSON.stringify({lang:LANG,trainees:g.map(x=>x.f)})});if(!r.ok)throw new Error("ai "+r.status);const j=await r.json();if(user?.uid!==me)return;
    g.forEach((x,i)=>{const v=j.items?.[i];if(!v)return;ok++;AI87[x.t.traineeUid]={h:x.h,a:x.a,at:Date.now(),slip:v.slip===true,why:String(v.why||"").slice(0,140),msg:String(v.msg||"").slice(0,320)}})}catch(e){bad++;console.warn(e.message)}};
  for(let i=0;i<G.length&&!bad;i+=3)await Promise.all(G.slice(i,i+3).map(one));
  if(user?.uid!==me)return 0;for(const k in AI87)if(!trainees.some(t=>t.traineeUid===k))delete AI87[k];keep87();return ok?1:-1})().finally(()=>{busy87=null})}
const _ls87=loadSummaries;loadSummaries=async function(){const f=force87;force87=false;last87=Date.now();const r=await _ls87.apply(this,arguments);
 if(f){if(await ai87(true)<0)setTimeout(()=>toast("ה-AI לא זמין כרגע. מוצגת הבדיקה הרגילה."),900)}
 else if(role==="coach"&&as28().mode!=="manual")ai87().then(n=>{if(n>0&&!modal)render()});return r};
const _chk87=A.a28Check;A.a28Check=function(){force87=true;return _chk87.apply(this,arguments)};
/* what the AI said joins the task that is already there, or becomes a task of its own. It is dropped as soon as the trainee does something new */
const _ait87=aitems28;aitems28=function(){const L=_ait87(),dn=S.settings.attnDone||{},wk=Math.floor(Date.now()/6048e5);
 trainees.forEach(t=>{const o=AI87[t.traineeUid],d=o?.slip&&trData(t);if(!d||Date.now()-o.at>1296e5||act87(d)!==o.a)return;const tpl=(LANG==="en"?"Hi ":"היי ")+fname(t.name)+", "+o.msg,it=L.find(x=>x.t.email===t.email&&["idle","nut"].includes(x.cat)&&x.tpl);
  if(it){it.why=[o.why,...it.why];it.tpl=tpl;it.ai=o.why;return}
  const key=`${t.email}|ai|${wk}`;if(!dn[key]){const i=L.findIndex(x=>x.lvl==="g"),n={key,cat:"idle",t,lvl:"y",txt:o.why,age:"",why:[],tpl,ai:o.why,qa:{l:"שליחת הודעה",i:"send"}};L.splice(i<0?L.length:i,0,n)}});return L};
/* the chosen check hours, while the app is open */
setInterval(()=>{if(role!=="coach"||!last87||document.hidden||modal||/INPUT|TEXTAREA/.test(document.activeElement?.tagName||""))return;const a=as28(),n=new Date();if(a.mode==="manual"||!a.days.includes(n.getDay()))return;
 if((a.mode==="morning"?[a.am]:a.mode==="evening"?[a.pm]:[a.am,a.pm]).some(x=>{const[h,m]=x.split(":").map(Number),z=new Date(n);z.setHours(h,m,0,0);return z<=n&&z>last87}))loadSummaries()},3e5);

/* ===== v84: the phone's new-trainee page is the same form as on the desktop ===== */
let F84=null,bad84=false;const get84=()=>get84.p||(get84.p=import("./desk/phone.js").then(m=>{F84=m.phoneForm({app,X:X83,ic,esc,toast,go:v=>go(v),render:()=>render(),here:()=>view==="newtr"&&!isDesk()&&!bad84,index:em=>trainees.findIndex(t=>t.email===em),open:i=>go("tr:"+trainees[i].email)});loadDict("desk").catch(()=>{});render()}).catch(e=>{console.error(e);bad84=true;render()}));
const _nt84=V.newtr;V.newtr=function(){if(isDesk()||bad84)return _nt84();if(!F84){get84();return`<div class="nt84"></div>`}return`<div class="nt84">${F84.newtr()}</div>`};
const _go84=go;go=function(to){if(to==="newtr")F84?.fresh();return _go84.apply(this,arguments)};

/* ===== v85: a new coach gets a personal link. It opens the install page (h/), and the app then starts on opening an account ===== */
let H85=null,hi85=false;
{let h=null,seen="";try{h=localStorage.getItem("pt_h");seen=localStorage.getItem("pt_in85")||""}catch(e){}
 const q=new URLSearchParams(location.search),url=q.has("h")&&(!seen||!IOS85())?(q.get("h")||"-"):null;
 if(!q.get("t")&&(url||h))H85={code:url||h,name:decName(url||h)};if(H85){authMode="up";authWho="coach"}}
function IOS85(){return /iphone|ipad|ipod|macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1}
/* signed in: the invite did its work, and from now on this device opens on the usual login */
function used85(){try{localStorage.removeItem("pt_h");localStorage.setItem("pt_in85","1")}catch(e){}if(new URLSearchParams(location.search).has("h"))clearTLink();H85=null;authMode="in"}
/* an account that already exists keeps its role: with Google, only the very first sign-in opens a coach account */
function newCoach85(u){const n=newCoach;newCoach=false;return n==="g"?!!u.metadata&&u.metadata.creationTime===u.metadata.lastSignInTime:n}
const LG85='<svg class="lg85" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="lg85" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#fff"/><stop offset=".55" style="stop-color:color-mix(in oklab,var(--red) 58%,#fff)"/><stop offset="1" style="stop-color:var(--red)"/></linearGradient></defs><path d="M40 94V30H62A21 21 0 1 1 57.63 71.54" pathLength="100" stroke="url(#lg85)"/></svg>';
const _login85=V.login;V.login=function(){if(!H85||authMode!=="up")return _login85();
 return`<div class="h85"><form class="auth-form" data-form="emailUp" novalidate><div class="h85-l"><img src="icons/icon-192.png" alt="">ProTrack</div><h1>פותחים חשבון</h1><p>החודש הראשון חינם</p>
 <label>שם מלא<input id="lName" autocomplete="name" placeholder="השם שלך" value="${esc(H85.name)}"></label>
 <label>אימייל<input id="lEmail" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" dir="ltr" placeholder="name@example.com"></label>
 <label>סיסמה<input id="lPw" type="password" autocomplete="new-password" dir="ltr" placeholder="לפחות 6 תווים"></label>
 <p id="lErr" class="h85-e" aria-live="polite"></p><button class="btn" type="submit">כניסה למערכת</button><button class="h85-g" type="button" data-act="google85">המשך עם Google</button><button class="h85-k" type="button" data-act="authMode" data-arg="in">כבר יש לי חשבון</button></form></div>`};
NONAV.add("hi85");
V.hi85=function(){const n=(user?.displayName||"").trim().split(/\s+/)[0];
 return`<div class="h85 dn">${LG85}<h1>${n?esc(n)+", ":""}הכול מוכן</h1><p>מוסיפים מתאמן ראשון, ורואים איך המערכת עובדת.</p><button class="btn" data-act="go" data-arg="newtr">הוספת המתאמן הראשון</button><button class="h85-k" data-act="go" data-arg="overview">קודם לראות את המערכת</button></div>`};
A.google85=()=>{newCoach="g";store.signInGoogle().catch(e=>{newCoach=false;authErr(e)})};
/* the owner's side: a first name, and the message goes out on WhatsApp. The link moves to the app's own address by itself once that address answers */
let n85="",base85=CAP?APPURL():new URL("./",location.href).href.replace(/[?#].*/,"");const OWN85="https://app.protrackil.co.il/";
const url85=()=>base85+"h/"+(encName(n85)?"?"+encName(n85):""),wa85=()=>"https://wa.me/?text="+encodeURIComponent(inviteText(n85.trim())+"\n"+url85());
function probe85(){if(probe85.on||base85===OWN85||store.DEMO)return;probe85.on=1;const i=new Image();i.onload=()=>{base85=OWN85;IN.inv85(n85)};i.src=OWN85+"icons/icon-192.png?"+dayISO()}
V.invite85=()=>{if(!own80())return V.me();probe85();return sub77("הזמנת מאמן",`<div class="inv85"><label>שם פרטי<input data-in="inv85" maxlength="20" autocomplete="off" value="${esc(n85)}"></label><p class="inv85-t"><span id="tx85">${esc(inviteText(n85.trim()))}</span>\n<bdi id="ur85" dir="ltr">${esc(url85())}</bdi></p><a class="btn" id="wa85" href="${esc(wa85())}" target="_blank" rel="noopener">שליחה בוואטסאפ</a></div>`)};
IN.inv85=v=>{n85=v;const $=i=>document.getElementById(i);if(!$("tx85"))return;$("tx85").textContent=inviteText(n85.trim());$("ur85").textContent=url85();$("wa85").href=wa85()};
const _mc85=meCoach77;meCoach77=function(){const h=_mc85.apply(this,arguments),i=h.indexOf('data-arg="stats80"');if(i<0)return h;const j=h.lastIndexOf("<button",i);return h.slice(0,j)+mrow77("send","הזמנת מאמן","","go","invite85")+h.slice(j)};

/* ================= v88: steps straight from the phone =================
   Only in the phone app: one approval, and the day's steps arrive by themselves every time the app is open.
   Only the daily number is read and kept (users/{uid}/health/steps); the linked coach can read it and nobody else.
   iPhone: Apple Health. Android: the phone's own step sensor (android/.../StepsPlugin.java), no other app and no Google account.
   In a browser nothing changes: a website cannot read the phone's steps, so the number is typed by hand as before. */
document.documentElement.classList.toggle("cap",CAP);
const k88=()=>"pt_steps88_"+(user?.uid||"local");
let m88={k:null,d:null},busy88=false,pick88=null,ask88=false;
const st88=()=>{const k=k88();if(m88.k!==k){let d=null;try{d=JSON.parse(localStorage.getItem(k))}catch(e){}m88={k,d:d||{on:false,asked:false,days:{},t:0,w:0}}}return m88.d};
const keep88=()=>{try{localStorage.setItem(k88(),JSON.stringify(st88()))}catch(e){}};
const own88=()=>CAP&&!!user&&role!=="coach"&&!store.DEMO;
const AND88=CAP&&window.Capacitor.getPlatform?.()==="android";
let p88=null;
const health88=()=>import("@capgo/capacitor-health").then(m=>({H:m.Health}));
/* wrapped in an object: a plugin returned straight from a promise is mistaken for a promise itself */
const steps88=()=>p88?Promise.resolve(p88):import("@capacitor/core").then(m=>p88={P:m.registerPlugin("Steps")});
/* both phones answer the same way: {"2027-01-01":6420}. null = access was taken back */
async function read88(s){
 if(AND88){const{P}=await steps88(),r=await P.read();if(!r.allowed)return null;
  /* the phone keeps ten days and counts from the moment of connecting, so a day already known never goes down */
  const d={...s.days},from=dayISO(new Date(Date.now()-13*864e5));
  Object.entries(r.days||{}).forEach(([k,v])=>{d[k]=Math.max(d[k]||0,v)});Object.keys(d).forEach(k=>{if(k<from)delete d[k]});return d}
 const{H}=await health88(),from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-13);
 const r=await H.queryAggregated({dataType:"steps",startDate:from.toISOString(),endDate:new Date().toISOString(),bucket:"day",aggregation:"sum"}),d={};
 (r.samples||[]).forEach(x=>{const v=Math.round(+x.value||0);if(v>0)d[dayISO(new Date(x.startDate))]=v});return d;
}
async function sync88(first){
 const s=st88(),k=k88();if(!own88()||!s.on||busy88)return;busy88=true;
 try{
  const days=await read88(s);
  if(k!==k88()||!st88().on)return;
  const shut=!!s.no;s.no=!days;if(!days){keep88();if(!shut&&view==="steps88"&&!modal)render();return}
  const was=JSON.stringify(s.days),now=JSON.stringify(days);
  /* a locked phone or a taken-back approval answers with nothing: keep what we already have */
  if(Object.keys(days).length){s.days=days;s.t=Date.now();const v=days[dayISO()],h=H17();
   /* on the day of connecting, a number typed earlier may be higher than what was counted since */
   if(v)h.s=AND88&&s.d0===dayISO()?Math.max(h.s||0,v):v}
  /* the coach's copy: at most one write every ten minutes; what was held back goes out on the next read */
  if(was!==now)s.due=true;
  if(Object.keys(days).length&&(first||(s.due&&Date.now()-s.w>6e5))){s.w=Date.now();s.due=false;store.stepsSave({days,t:new Date().toISOString()})}
  keep88();if((was!==now||shut)&&["home","steps88"].includes(view)&&!modal&&!sess)render();
 }catch(e){console.error("steps",e)}finally{busy88=false}
}
async function connect88(){
 const b=document.getElementById("s88go");if(b)b.disabled=true;
 /* if the phone never answers, the button comes back */
 setTimeout(()=>{if(b?.isConnected)b.disabled=false},12e3);
 try{
  if(AND88){const{P}=await steps88(),r=await P.connect();
   if(r.state==="update"){toast("צריך לעדכן את שירותי Google Play בטלפון");if(b)b.disabled=false;return}
   if(r.state!=="on"){modal={t:"st88",no:true};renderModal();return}
   const s=st88();s.d0=dayISO();s.on=true;s.no=false;s.asked=true;keep88();modal=null;renderModal();await sync88(true);pick88=null;go("steps88");return}
  const{H}=await health88(),av=await H.isAvailable();
  if(!av.available){toast("בטלפון הזה אין גישה לצעדים");if(b)b.disabled=false;return}
  await H.requestAuthorization({read:["steps"]});
  const s=st88();s.on=true;s.asked=true;keep88();modal=null;renderModal();await sync88(true);
  pick88=null;go("steps88");
 }catch(e){console.error(e);if(b)b.disabled=false;toast("החיבור לא הושלם. אפשר לנסות שוב")}
}
const ago88=t=>{const m=Math.floor((Date.now()-t)/6e4);return m<1?"עכשיו":m<60?`לפני ${m} דק׳`:new Date(t).toLocaleString(LOC,{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})};
const DN88=["יום ראשון","יום שני","יום שלישי","יום רביעי","יום חמישי","יום שישי","שבת"],DS88=["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"];
/* seven bars, Sunday to Saturday. A day with no data is a thin line, never a zero */
const bars88=(days,goal,pick,act)=>{const w=weekDates(),t=dayISO(),top=Math.max(goal,...w.map(d=>days[dayISO(d)]||0));
 return`<div class="st88-b">${w.map((d,i)=>{const k=dayISO(d),v=days[k];return`<button type="button" data-act="${act}" data-arg="${k}" ${k>t?"disabled":""} class="${k===t?"now ":""}${k===pick?"pk ":""}${v?"":"no"}" aria-pressed="${k===pick}" aria-label="${DN88[i]}: ${v?v.toLocaleString("en-US")+" צעדים":"אין נתונים"}"><i style="height:${v?Math.max(6,Math.round(v/top*100)):0}%"></i><span>${DS88[i]}</span></button>`}).join("")}</div>`};
NONAV.add("steps88");
V.steps88=function(){const s=st88(),t=dayISO(),k=pick88||t,v=s.days[k],goal=ST17(),nm=k===t?"היום":DN88[new Date(k+"T12:00").getDay()];
 return`<div class="st88"><header><button class="ib" data-act="go" data-arg="home" aria-label="חזרה">${ic("right")}</button><h1>צעדים</h1></header>
 <p class="st88-n" dir="ltr">${v?v.toLocaleString("en-US"):"—"}</p><p class="st88-s">${v?`${nm} · מתוך ${goal.toLocaleString("en-US")}`:`${nm} · לא התקבלו נתונים`}</p>
 <div class="st88-g"><i style="width:${v?Math.min(100,v/goal*100):0}%"></i></div>${bars88(s.days,goal,k,"day88")}
 ${s.no?`<p class="st88-h">הגישה לצעדים כבויה. <button class="lk88" data-act="set88">פתיחת ההגדרות</button></p>`:Object.keys(s.days).length?"":AND88?`<p class="st88-h">הספירה התחילה עכשיו. המספר יופיע אחרי כמה דקות הליכה.</p>`:`<p class="st88-h">לא התקבלו צעדים מהטלפון. אם לא אישרת גישה: הגדרות, בריאות, גישה לנתונים ומכשירים, ProTrack, ומדליקים ״צעדים״.</p>`}
 <div class="st88-r"><div><span>עודכן</span><span>${s.t?ago88(s.t):"עוד לא"}</span></div><div><span>מגיע מ־</span><span>${AND88?"חיישן הצעדים בטלפון":"אפליקציית הבריאות בטלפון"}</span></div><button data-act="off88">ניתוק</button></div></div>`};
Object.assign(A,{
 day88(k){pick88=k;render()},
 go88(){connect88()},
 async set88(){const{P}=await steps88();P.settings()},
 later88(){const s=st88();s.asked=true;keep88();modal=null;renderModal()},
 hand88(){const s=st88();s.asked=true;keep88();modal={t:"hab17",k:"s"};renderModal()},
 off88(){modal={t:"off88"};renderModal()},
 offgo88(del){const s=st88();s.on=false;s.asked=true;
  if(del){s.days={};s.t=s.w=0;const h=S.settings.hab17||{};Object.values(h).forEach(x=>{x.s=0});hab17Save();store.stepsDelete()}
  if(AND88)steps88().then(({P})=>P.disconnect()).catch(e=>console.error("steps",e));
  keep88();modal=null;renderModal();go("home");toast(del?"הצעדים נותקו ונמחקו":"הצעדים נותקו")}
});
const _hs88=A.hab17s;A.hab17s=function(){if(!own88())return _hs88();if(st88().on){pick88=null;go("steps88");sync88();return}modal={t:"st88"};renderModal()};
const _rm88=renderModal;renderModal=function(){
 if(modal?.t==="st88"){const cn=esc((coachName()||"").split(" ")[0]||"המאמן");
  mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="מעקב צעדים אוטומטי"><h3>מעקב צעדים אוטומטי</h3>${modal.no?`<p class="s14 mt8" style="line-height:1.6">הגישה לצעדים לא אושרה. בהגדרות: הרשאות, פעילות גופנית, ומאשרים.</p>`:`<p class="s14 mt8" style="line-height:1.6">${AND88?"הטלפון סופר לבד מרגע החיבור. מאשרים פעם אחת, והמספר מתעדכן לבד.":"הטלפון כבר סופר. מאשרים פעם אחת, ומאז המספר מתעדכן לבד."}</p><p class="s14 mt8" style="line-height:1.6">${AND88?"בחלון הבא מאשרים ל־ProTrack גישה לפעילות הגופנית.":"בחלון הבא מדליקים ״צעדים״ ולוחצים ״אישור״."}</p>`}<p class="s14 m55 mt8" style="line-height:1.6">${cn} רואה רק את מספר הצעדים בכל יום. אפשר לנתק ולמחוק בכל רגע.</p>${modal.no?`<button class="btn mt16" data-act="set88">פתיחת ההגדרות</button><button id="s88go" class="ghost" data-act="go88">אישרתי, לחבר</button>`:`<button id="s88go" class="btn mt16" data-act="go88">המשך</button>`}<button class="ghost" data-act="hand88">להקליד ידנית</button><button class="ghost" data-act="later88">לא עכשיו</button></div></div>`;return}
 if(modal?.t==="off88"){mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="ניתוק צעדים"><h3>לנתק את הצעדים?</h3><p class="s14 m55 mt8" style="line-height:1.6">הצעדים יפסיקו להתעדכן, והמאמן לא יראה ימים חדשים.</p><button class="btn mt16" data-act="offgo88">ניתוק</button><button class="ghost" data-act="offgo88" data-arg="1">ניתוק ומחיקת כל הצעדים</button><button class="ghost" data-act="close">ביטול</button></div></div>`;return}
 return _rm88()};
/* the tile on the home screen says what a tap does */
const _vh88=V.home;V.home=function(){const h=_vh88();return own88()&&!st88().on&&!H17().s?h.replace(/(data-act="hab17s"[^]*?<small>)צעדים/,"$1מעקב צעדים אוטומטי"):h};
/* opens by itself once, on the first quiet moment at home; then reads again on every return to the app */
if(CAP){setInterval(()=>{if(!own88()||document.hidden)return;const s=st88();
  if(s.on){if(Date.now()-(s.t||0)>3e5)sync88();return}
  if(!s.asked&&!ask88&&view==="home"&&!modal&&!sess){ask88=true;modal={t:"st88"};renderModal()}},1500);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync88()})}
/* coach: a card on the trainee's page, only when the trainee's phone is connected */
let cp88=null;
function card88(){const x=tv.data?.steps;if(!x?.days||!Object.keys(x.days).length)return"";const w=weekDates().map(d=>dayISO(d)).filter(k=>x.days[k]),goal=+tv.data.menu?.steps||8000,i=cp88?new Date(cp88+"T12:00").getDay():0,v=cp88?x.days[cp88]:w.length?Math.round(w.reduce((a,k)=>a+x.days[k],0)/w.length):0;
 return`<div class="card c4-p st88-c"><h3>צעדים</h3><p class="st88-t"><b dir="ltr">${v?v.toLocaleString("en-US"):"—"}</b><span>${cp88?(v?`צעדים · ${DN88[i]}`:`${DN88[i]} · לא התקבלו נתונים`):`צעדים ביום בממוצע · היעד ${goal.toLocaleString("en-US")}`}</span></p>${bars88(x.days,goal,cp88,"cday88")}<p class="s12 m40 mt8">${x.t?`התקבל מהטלפון ${ago88(Date.parse(x.t))}`:""}</p></div>`}
A.cday88=k=>{cp88=cp88===k?null:k;render()};
const _tOv88=tOv;tOv=function(t){const h=_tOv88(t),c=card88();if(!c)return h;const a='<div class="stack"><div class="card c4-p"><h3>משקל</h3>',i=h.indexOf(a);return i<0?h+c:h.slice(0,i)+a.slice(0,19)+c+h.slice(i+19)};
const _ot88=openTrainee;openTrainee=function(){cp88=null;return _ot88.apply(this,arguments)};

store.bind(()=>S,e=>toast(e?.message==="storage-full"?"האחסון במכשיר מלא, חלק מהנתונים לא נשמרו":"השמירה נכשלה. בדוק את החיבור לאינטרנט"));

/* ---------- trainee link from the welcome message: ?t=username opens the trainee login ---------- */
const TLINK=(new URLSearchParams(location.search).get("t")||"").trim().toLowerCase().replace(/[^a-z0-9._-]/g,"");
const clearTLink=()=>{try{history.replaceState(null,"",location.pathname+location.hash)}catch{}};
if(TLINK)authWho="trainee";
const _login6=V.login;V.login=function(){const h=_login6();return TLINK&&authWho==="trainee"&&authMode!=="up"?h.replace('id="lEmail"',`id="lEmail" value="${esc(TLINK)}"`):h};
NONAV.add("tlink");
V.tlink=function(){const me=user?.displayName||user?.email||"";return`<div class="auth"><div class="auth-logo" dir="ltr"><i></i>ProTrack</div><h1 class="auth-h">הקישור הזה מיועד ל-${esc(TLINK)}</h1>
 <p class="auth-sub">במכשיר הזה מחובר עכשיו ${esc(me)}. כדי להיכנס כמתאמן, צריך קודם להתנתק.</p>
 <button class="btn mt16" data-act="tlinkOut">התנתקות וכניסה כמתאמן</button><button class="btn2 mt8" data-act="tlinkStay">להמשיך כ${esc(me)}</button></div>`};
Object.assign(A,{tlinkOut(){store.logout()},tlinkStay(){clearTLink();view=role==="coach"?"overview":(pendDocs().length?"sign":"home");render()}});
const SPLASH=document.querySelector(".spl")?.outerHTML||"";const T0=Date.now();if(SPLASH)app.innerHTML=SPLASH;
store.init(async u=>{await I18N_READY;
 if(!u){myFace=null;for(const k in FACES)delete FACES[k];for(const k in AI87)delete AI87[k];try{localStorage.removeItem("pt_faces");localStorage.removeItem("pt_ai")}catch(e){}user=null;S=empty();sess=null;modal=null;if(TLINK)authWho="trainee";view="login";render();setTimeout(()=>{if(TLINK)document.getElementById("lPw")?.focus()},50);return}
 user=u;if(SPLASH&&!app.querySelector(".spl"))app.innerHTML=SPLASH;
 const within=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(Object.assign(new Error("timeout"),{code:"timeout"})),ms))]);
 try{S=await within(store.load(),15000)}catch(e){console.error(e);
  const why=e?.code==="timeout"?"החיבור למסד הנתונים לא הגיב.":e?.code==="permission-denied"?"אין הרשאה לקרוא את הנתונים.":"טעינת הנתונים נכשלה"+(e?.code?" ("+e.code+")":"")+".";
  app.innerHTML=`<div class="wrap"><h1>לא הצלחנו לטעון את הנתונים</h1><p class="s14 m55 mt12" style="line-height:1.7">${why} בדרך כלל זה אומר שב-Firebase עוד לא נוצר Firestore Database, או שהחוקים שלו לא פורסמו.</p><button class="btn mt24" data-act="reloadApp">נסה שוב</button><button class="ghost mt8" data-act="logoutApp">התנתקות</button></div>`;
  return}
 if(newCoach85(u)){hi85=!!H85;await within(store.setRole("coach"),8000).catch(()=>{});S.settings.onboarded=true}
 role=await within(store.roleOf(),8000).catch(()=>"athlete");
 const cs67=role==="coach"?null:await within(store.coachState(),8000).catch(()=>null);const inv66=cs67?.pending||null;coachLink67=cs67?.linked||null;
loadExt();
 if(role!=="coach"){const fc=await within(store.loadFromCoach(),8000).catch(()=>({}));S.coachPlan=fc.plan||null;S.coachMenu=fc.menu||null;S.coachChat=fc.chat||null;S.coachCheckin=fc.checkin||null;S.coachRecipes=fc.recipes?.list||null;myFace=fc.face||null;S.coachBrand=fc.brand?.color||null;S.coachAcct=fc.account||null;S.myDocs=await within(store.myDocs(),8000).catch(()=>null);if(fc.plan&&S.settings.coachPlanAt!==fc.plan.updated){S.settings.coachPlanAt=fc.plan.updated;S.settings.cycle_index=0}}
 const fresh=!S.settings.onboarded&&!S.plan&&!S.profile&&!S.coachPlan&&!S.workouts.length&&!S.runs.length&&!store.usernameOf(user?.email);
 await new Promise(r=>setTimeout(r,Math.max(0,1300-(Date.now()-T0))));
 if(TLINK&&store.usernameOf(user?.email)!==TLINK){view="tlink";render();return}if(TLINK)clearTLink();
 used85();view=role==="coach"?(hi85?"hi85":"overview"):(pendDocs().length?"sign":"home");hi85=false;if(role!=="coach")chatStart(null);render();resumeCheck9();nfBoot70();
 if(inv66){modal={t:"inv66",inv:inv66};renderModal()}
}).catch(e=>{console.error(e);app.innerHTML=`<div class="wrap"><p class="s14">לא הצלחנו להתחבר ל-Firebase. בדוק את ההגדרות ב-firebase-config.js.</p></div>`});

/* v81: install message. Opens by itself once, on the first entry ever on this device; later it is under "אני" > "אפליקציה". */
const IK81="pt_inst81",UA81=navigator.userAgent;
function seen81(){try{return localStorage.getItem(IK81)||""}catch(e){return"1"}}
const mark81=v=>{try{localStorage.setItem(IK81,v)}catch(e){}};
const IOS81=/iphone|ipad|ipod/i.test(UA81)||(/macintosh/i.test(UA81)&&navigator.maxTouchPoints>1),AND81=/android/i.test(UA81),INAPP81=/instagram|fban|fbav|fb_iab|tiktok|musical_ly/i.test(UA81),MACSAF81=!IOS81&&/macintosh/i.test(UA81)&&/safari/i.test(UA81)&&!/chrome|chromium|edg|firefox|opr/i.test(UA81);
Object.assign(IC,{share81:'<path d="M12 15V3.5M8.2 7 12 3.2 15.8 7M7.5 10.5H6A1.5 1.5 0 0 0 4.5 12v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5"/>',add81:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',menu81:'<path d="M12 5.5v.01M12 12v.01M12 18.500v.01" stroke-width="3"/>',web81:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>'});
function steps81(){const add=["add81","בוחרים \"הוסף למסך הבית\""];
 if(IOS81)return[...(INAPP81?[["web81","פותחים את הקישור ב-Safari"]]:[]),["share81","לוחצים על שיתוף","לא רואים אותו? לוחצים קודם על ⋯"],add];
 if(AND81)return[...(INAPP81?[["web81","פותחים את הקישור ב-Chrome"]]:[]),["menu81","לוחצים על ⋮ בדפדפן"],add];
 if(MACSAF81)return[["menu81","פותחים את תפריט \"קובץ\" למעלה"],["add81","בוחרים הוספה ל-Dock"]];
 return[["web81","פותחים את האתר ב-Chrome או ב-Edge"],["down77","לוחצים על סמל ההתקנה בשורת הכתובת"]]}
function inst81(){const go=!!deferredInstall,k=go?"go":"steps";if(mroot.querySelector(`[data-i81="${k}"]`))return;const t=IOS81||AND81?"ProTrack במסך הבית":"ProTrack במחשב";
 mroot.innerHTML=`<div class="sheet"><div role="dialog" aria-modal="true" aria-label="התקנת האפליקציה" tabindex="-1" class="i81" data-i81="${k}"><img src="icons/icon-192.png" alt="" width="92" height="92"><h3>${t}</h3>${go?`<button class="btn" data-act="inst77">התקנה</button>`:`<div class="card">${steps81().map(([i,x,n])=>`<div class="i81-s"><span>${ic(i)}</span><p>${x}${n?`<small>${n}</small>`:""}</p></div>`).join("")}</div><button class="btn" data-act="close">הבנתי</button>`}</div></div>`;
 mroot.querySelector(".i81").focus({preventScroll:true})}
const close81=()=>{modal=null;renderModal()};
mroot.addEventListener("click",e=>{if(modal?.t==="inst77"&&e.target.classList.contains("sheet"))close81()});
addEventListener("keydown",e=>{if(e.key==="Escape"&&modal?.t==="inst77")close81()});
{let y0=null,d=0;const box=()=>modal?.t==="inst77"?mroot.querySelector(".i81"):null;
 mroot.addEventListener("touchstart",e=>{const b=box();y0=b&&b.scrollTop<1&&e.target.closest(".i81")?e.touches[0].clientY:null;d=0},{passive:true});
 mroot.addEventListener("touchmove",e=>{const b=box();if(y0===null||!b)return;d=Math.max(0,e.touches[0].clientY-y0);b.style.transform=d?`translateY(${d}px)`:""},{passive:true});
 const end=()=>{const b=box();if(y0===null||!b)return;y0=null;if(d>70)close81();else b.style.transform=""};mroot.addEventListener("touchend",end);mroot.addEventListener("touchcancel",end)}
addEventListener("appinstalled",()=>{deferredInstall=null;mark81("done");if(modal?.t==="inst77")close81();if(view==="me")render()});
addEventListener("beforeinstallprompt",()=>{if(seen81()==="done")mark81("1")});
/* Chrome sends its install event late (sometimes after half a minute); on Android without it, the steps are shown instead */
if(!store.DEMO&&!standalone()&&!seen81()){let at=0;const iv=setInterval(()=>{
 if(seen81()){clearInterval(iv);return}
 if(!user||modal||sess||document.hidden||!["home","overview"].includes(view)||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||""))return;
 at=at||Date.now();const w=Date.now()-at;if(w<1200)return;
 if(!(deferredInstall||(!INAPP81&&(IOS81||MACSAF81||(AND81&&w>4e4)))))return;
 clearInterval(iv);mark81("1");modal={t:"inst77"};renderModal()},600)}

document.addEventListener("pt-logout",()=>store.logout());
if("serviceWorker" in navigator&&import.meta.env.PROD)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

addEventListener("resize",()=>{if(_dk!==null&&isDesk()!==_dk)render()});

/* Coach exercise sorting: stable viewport overlay and live layout. */
document.addEventListener("pointerdown",ev=>{
 const handle=ev.target.closest("[data-pe-drag]");if(!handle||ev.button!==0||!ped?.plan)return;
 const card=handle.closest(".c4-ex"),list=card?.parentElement;if(!list)return;
 const rows=Array.from(list.children).filter(x=>x.matches(".c4-ex")),from=rows.indexOf(card);if(from<0)return;
 ev.preventDefault();pedSync();const rect=card.getBoundingClientRect(),offset=ev.clientY-rect.top,initialY=ev.clientY;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches,others=rows.filter(x=>x!==card);
 let to=from,ghost=null,placeholder=null,oldDisplay=card.style.display,done=false;
 function lift(){
  placeholder=document.createElement("div");placeholder.style.cssText="height:"+rect.height+"px;min-height:"+rect.height+"px;box-sizing:border-box;border:1px dashed #a54b60;border-radius:18px;grid-column:1/-1";
  card.before(placeholder);ghost=card.cloneNode(true);ghost.querySelectorAll("[id]").forEach(x=>x.removeAttribute("id"));ghost.setAttribute("aria-hidden","true");ghost.inert=true;
  ghost.style.cssText+=";position:fixed!important;margin:0!important;top:"+rect.top+"px;left:"+rect.left+"px;width:"+rect.width+"px;height:"+rect.height+"px;box-sizing:border-box;z-index:2147483646;pointer-events:none;background:#39252b;box-shadow:0 14px 32px #0008;outline:1px solid #e11d2e;transition:none;transform:none;";
  document.body.appendChild(ghost);card.style.display="none";
 }
 function move(e){if(done||e.pointerId!==ev.pointerId)return;if(!ghost){if(Math.abs(e.clientY-initialY)<5)return;lift();}
  const top=e.clientY-offset;ghost.style.top=top+"px";const center=top+rect.height/2;
  const before=new Map(others.map(x=>[x,x.getBoundingClientRect().top]));
  others.forEach(x=>x.getAnimations().forEach(a=>{if(a.id==="pe-sort")a.cancel()}));
  let target=to;
  if(to<others.length){const r=others[to].getBoundingClientRect();if(center>r.top+r.height/2+4)target=to+1;}
  if(target===to&&to>0){const r=others[to-1].getBoundingClientRect();if(center<r.top+r.height/2-4)target=to-1;}
  if(target===to)return;
  to=target;if(others[to])list.insertBefore(placeholder,others[to]);else list.append(placeholder);
  if(!reduced)others.forEach(x=>{const dy=before.get(x)-x.getBoundingClientRect().top;if(Math.abs(dy)>1){const a=x.animate([{transform:"translateY("+dy+"px)"},{transform:"translateY(0)"}],{duration:220,easing:"cubic-bezier(.2,.8,.2,1)"});a.id="pe-sort";}});
 }
 function finish(e){if(done||e.pointerId!==ev.pointerId)return;done=true;window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",finish);window.removeEventListener("pointercancel",finish);if(!ghost)return;
  const commit=e.type==="pointerup",dest=commit?placeholder.getBoundingClientRect():rect;
  function settle(){ghost.remove();placeholder.remove();card.style.display=oldDisplay;if(commit&&to!==from){const l=curEx().exercises,opened=l[ped.open];l.splice(to,0,l.splice(from,1)[0]);ped.open=opened?l.indexOf(opened):null;}render();}
  if(reduced){settle();return;}const a=ghost.animate([{top:ghost.style.top},{top:dest.top+"px"}],{duration:180,easing:"cubic-bezier(.2,.8,.2,1)",fill:"forwards"});a.onfinish=settle;a.oncancel=settle;
 }
 window.addEventListener("pointermove",move);window.addEventListener("pointerup",finish);window.addEventListener("pointercancel",finish);
});
document.addEventListener("keydown",e=>{const h=e.target.closest("[data-pe-drag]");if(!h||!["ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();pedSync();const l=curEx().exercises,i=+h.dataset.peDrag,j=i+(e.key==="ArrowUp"?-1:1);if(j<0||j>=l.length)return;const opened=l[ped.open];l.splice(j,0,l.splice(i,1)[0]);ped.open=opened?l.indexOf(opened):null;render();document.querySelector('[data-pe-drag="'+j+'"]')?.focus();});
