import "./style.css";
import * as store from "./store.js";
import { empty } from "./store.js";
import { buildPlan, splitLabel, scheme } from "./plan.js";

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
const IC={check:'<path d="M20 6 9 17l-5-5"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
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
let authMode="in",newCoach=false;let view="home",arg=null,sess=null,modal=null,runType="easy",restTimer=null;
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
 <button hidden class="btn2" style="width:52px;flex:none" data-act="guideEdit" data-arg="${esc(n)}" aria-label="${mine?"החלף קישור לסרטון":"הוסף קישור לסרטון"}"><svg class="i" viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div>
 <button class="ghost mt8" data-act="close">סגור</button>`}

const V={
home(){const p=prog(CY()[S.settings.cycle_index%CY().length]);
 return`<p class="s13 m40">${new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</p>
 <h1>מה בתוכנית היום?</h1>${coachHome()}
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
 s.innerHTML=`<line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" stroke="#E4E4E7"/>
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
 if(m.t==="picker")h=`${m.ctx==="builder"?`<h3>הוספת תרגיל</h3><p class="s12 m40 mt4">בוחרים קבוצת שריר, או מחפשים לפי שם</p>`:`<h3>בחר תרגיל חלופי</h3><p class="s12 m40 mt4">במקום: ${esc(m.exclude)}${m.ctx==="detail"?" · יישמר בתוכנית":" · לאימון הזה בלבד"}</p>`}
 <input class="field sm mt12" placeholder="חיפוש לפי שם או שריר…" data-in="pq" value="${esc(pickQ)}"><div class="chips mt12" id="pickCats">${catChips()}</div><button class="addman mt12" data-act="manual">＋ תרגיל חדש למאגר</button><div class="mt12" id="pickList">${pickList(pickQ)}</div><button class="btn2 mt12" data-act="close">ביטול</button>`;
 if(m.t==="custom")h=`<button class="back" data-act="backPick">${ic("right")} חזרה לרשימה</button><h3>תרגיל חדש</h3><p class="s12 m40 mt4">${m.ctx==="builder"?"יישמר במאגר התרגילים שלך ויתווסף לאימון":"יתווסף לספרייה ויחליף את: "+esc(m.exclude)}</p>
 <div class="stack mt16"><label><span class="lb2">שם התרגיל</span><input id="cName" class="field sm" placeholder="למשל: לחיצת רגליים"></label>
 <label><span class="lb2">קבוצת שריר</span><select id="cMus" class="field sm">${CATS.map(c=>`<option>${c}</option>`).join("")}</select></label>
 <div class="grid3"><label><span class="lb">סטים</span><input id="cSets" class="field" type="number" inputmode="numeric" dir="ltr" value="3"></label>
 <label><span class="lb">חזרות</span><input id="cReps" class="field" placeholder="10-12" dir="ltr" value="10-12"></label>
 <label><span class="lb">משקל (ק״ג)</span><input id="cW" class="field" type="number" inputmode="decimal" dir="ltr" placeholder="0"></label></div>
 <label class="tog"><input type="checkbox" id="cBw"><span>תרגיל במשקל גוף</span></label><label class="tog"><input type="checkbox" id="cHome"><span>אפשר לעשות בלי חדר כושר</span></label>
 <label><span class="lb2">קישור הדרכה (לא חובה)</span><input id="cUrl" class="field sm" placeholder="https://youtube.com/..." dir="ltr"></label></div>
 <p id="cErr" class="s12 red mt12"></p><div class="stack mt12"><button class="btn" data-act="saveCustom">${m.ctx==="builder"?"הוסף לאימון":"הוסף והחלף"}</button><button class="btn2" data-act="close">ביטול</button></div>`;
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
async function loadSummaries(){await Promise.all(trainees.filter(t=>t.traineeUid).map(async t=>{try{tsum[t.email]={data:await store.loadTraineeData(t.traineeUid)}}catch(e){console.error(e);tsum[t.email]={err:1}}}));if(["trainees","overview","payments","ctrainee"].includes(view))render()}
const incomeMonth=()=>{const m=dayISO().slice(0,7);return trainees.reduce((s,t)=>s+(t.payments||[]).filter(p=>p.date.slice(0,7)===m).reduce((a,p)=>a+(+p.amount||0),0),0)};

let _dk=null;const isDesk=()=>role==="coach"&&matchMedia("(min-width:1024px)").matches;
function deskTrainees(){
 const p=t=>payState(t),debt=trainees.filter(t=>p(t)?.cls==="bad").reduce((a,t)=>a+(+t.payment?.amount||0),0);
 const wk=trainees.reduce((a,t)=>a+(tsum[t.email]?.data?weekCount(tsum[t.email].data.workouts):0),0);
 const editing=arg&&(ttab==="plan"||ttab==="menu");
 const rows=trainees.map(t=>{const s=tsum[t.email],st=p(t),al=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1))[0],pl=s?.data?.plan;
  const wkTxt=!t.traineeUid?"ממתין":s?.data?(pl?`${weekCount(s.data.workouts)}/${pl.cycle.length}`:`${weekCount(s.data.workouts)}`):"…";
  return`<tr class="${arg===t.email?"on":""}" data-act="go" data-arg="tr:${esc(t.email)}" tabindex="0"><td><span class="dk-who"><span class="crm-av sm">${esc((t.name||"?").trim()[0]||"?")}</span><span><b>${esc(t.name)}</b><small dir="ltr">${esc(t.username||store.usernameOf(t.email)||"")}</small></span></span></td>
  ${editing?"":`<td class="num">${wkTxt}</td><td>${pl?.validUntil?new Date(pl.validUntil).toLocaleDateString("he-IL"):pl?"ללא תאריך":"<span class='m30'>אין תוכנית</span>"}</td><td>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:"<span class='m30'>—</span>"}</td>`}
  <td>${al?`<span class="dk-al ${al.lvl}"><i></i>${editing?"":esc(al.txt)}</span>`:""}</td></tr>`}).join("");
 const panel=arg?`<aside class="dk-panel">${V.ctrainee()}</aside>`:`<aside class="dk-panel dk-empty"><p class="s15">בחר מתאמן מהרשימה</p><p class="s13 m40 mt8">כאן ייפתח הכרטיס שלו: סקירה, תוכנית, תפריט ותשלום.</p></aside>`;
 return`<header class="dk-head"><div><p class="s13 m40">${new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</p><h1>המתאמנים שלי</h1></div><button class="btn dk-add" data-act="newTrainee">+ מתאמן חדש</button></header>
 <div class="dk-kpis">${tile(trainees.length,"מתאמנים")}${tile(`<bdi>₪${incomeMonth().toLocaleString("en-US")}</bdi>`,"הכנסה החודש")}${tile(`<bdi>₪${debt.toLocaleString("en-US")}</bdi>`,"חובות פתוחים")}${tile(wk,"אימונים השבוע")}</div>
 <div class="dk-split${editing?" wide":""}"><section class="dk-list"><table class="dk-table"><thead><tr><th>מתאמן</th>${editing?"":"<th>השבוע</th><th>תוכנית עד</th><th>תשלום</th>"}<th>${editing?"":"דורש תשומת לב"}</th></tr></thead><tbody>${rows||`<tr><td colspan="5" class="m40">עוד אין מתאמנים</td></tr>`}</tbody></table></section>${panel}</div>`}
V.trainees=function(){
 if(isDesk()&&traineesLoaded&&(store.cloud||DESK_TEST))return deskTrainees();
 if(!traineesLoaded){loadTrainees();return`<p class="s13 m40">טוען…</p>`}
 if(!store.cloud)return`<h1>מתאמנים</h1><p class="s13 m40 mt16" style="line-height:1.6">מצב מאמן דורש חיבור ל-Firebase.</p>`;
 const al=trainees.map(t=>{const a=alertsFor(t).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));return a.length?{...a[0],more:a.length-1,t}:null}).filter(Boolean).sort((x,y)=>(x.lvl==="r"?0:1)-(y.lvl==="r"?0:1));
 return`<p class="s13 m40">${new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</p><h1>המתאמנים שלי</h1>
 <div class="grid2 mt16">${tile(trainees.length,"מתאמנים")}${tile(`<bdi>₪${incomeMonth().toLocaleString("en-US")}</bdi>`,"הכנסה החודש")}</div>
 ${al.length?`<p class="s12 m30 mt24 mb12">דורש תשומת לב · ${al.length}</p>${al.map(a=>`<button class="crm-al ${a.lvl==="y"?"y":""}" data-act="go" data-arg="tr:${esc(a.t.email)}"><span class="crm-dot"></span><span style="flex:1;text-align:start"><b class="s14" style="display:block">${esc(a.t.name)}</b><span class="s12 m40">${esc(a.txt)}${a.more?` · ועוד ${a.more}`:""}</span></span></button>`).join("")}`:""}
 <p class="s12 m30 mt24 mb12">${trainees.length?"כל המתאמנים":"עוד אין מתאמנים"}</p>
 <div class="stack">${trainees.map(t=>{const s=tsum[t.email],p=payState(t);const sub=!t.traineeUid?"ממתין לחיבור":s?.data?(s.data.plan?`${weekCount(s.data.workouts)}/${s.data.plan.cycle.length} אימונים השבוע`:`${weekCount(s.data.workouts)} אימונים השבוע`):"טוען…";
  return`<button class="card crm-tr" data-act="go" data-arg="tr:${esc(t.email)}"><span class="crm-av">${esc((t.name||"?").trim()[0]||"?")}</span><span style="flex:1;min-width:0;text-align:start"><b class="s15" style="display:block">${esc(t.name)}</b><span class="s12 m40">${esc(sub)}</span></span>${p?`<span class="crm-tag ${p.cls}">${p.txt}</span>`:""}</button>`}).join("")}</div>
 <button class="btn mt16" data-act="newTrainee">הוסף מתאמן</button>`};

const genPw=()=>{const a="abcdefghjkmnpqrstuvwxyz23456789";let s="";const r=crypto.getRandomValues(new Uint32Array(8));for(const x of r)s+=a[x%a.length];return s};
function newTraineeModal(){const n=newTr||{};return`<h3>מתאמן חדש</h3><p class="s12 m40 mt4" style="line-height:1.6">תיצור לו שם משתמש וסיסמה, והוא נכנס איתם לאפליקציה. אין צורך במייל.</p>
 <div class="stack mt16"><label class="auth-l">שם מלא<input id="nName" class="field sm" value="${esc(n.name||"")}" placeholder="למשל: דנה כהן"></label>
 <label class="auth-l">טלפון<input id="nPhone" class="field sm" type="tel" dir="ltr" value="${esc(n.phone||"")}" placeholder="050-0000000"></label>
 <label class="auth-l">שם משתמש<input id="nUser" class="field sm" dir="ltr" autocapitalize="none" spellcheck="false" value="${esc(n.username||"")}" placeholder="dana.cohen"></label>
 <label class="auth-l">סיסמה<span class="auth-pw"><input id="nPw" class="field sm" dir="ltr" value="${esc(n.password||genPw())}"><button type="button" class="auth-eye" data-act="genPw" aria-label="סיסמה חדשה">${ic("swap")}</button></span></label></div>
 <p id="nErr" class="s12 red mt8" style="min-height:18px" aria-live="polite"></p>
 <button class="btn mt8" data-act="issueTrainee">צור חשבון למתאמן</button><button class="ghost mt8" data-act="close">ביטול</button>`}
function credsModal(){const c=modal.creds,msg=`היי ${c.name}, פתחתי לך חשבון ב-ProTrack:\n${location.origin+location.pathname}\nשם משתמש: ${c.username}\nסיסמה: ${c.password}`;
 return`<h3>החשבון מוכן</h3><p class="s13 m40 mt4">שלח למתאמן את הפרטים. הסיסמה מוצגת עכשיו בלבד.</p>
 <div class="card p16 mt16"><div class="crm-kv"><span>שם משתמש</span><b dir="ltr">${esc(c.username)}</b></div><div class="crm-kv"><span>סיסמה</span><b dir="ltr">${esc(c.password)}</b></div></div>
 <a class="btn mt16" href="https://wa.me/${esc((c.phone||"").replace(/\D/g,"").replace(/^0/,"972"))}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה בוואטסאפ</a>
 <button class="btn2 mt8" data-act="copyCreds">העתקת הפרטים</button><button class="ghost mt8" data-act="close">סגור</button>`}

V.ctrainee=function(){
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const uname=t.username||store.usernameOf(t.email);
 const head=`${isDesk()?"":back("trainees")}<p class="s12 red">מתאמן${t.created?` · מאז ${new Date(t.created).toLocaleDateString("he-IL",{month:"long",year:"numeric"})}`:""}</p><h1>${esc(t.name)}</h1><p class="s13 m40 mt4" dir="ltr" style="text-align:right">${esc(uname||t.email)}${t.phone?" · "+esc(t.phone):""}</p>`;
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
 <p class="s12 m30 mt16 mb8">יעד יומי</p><div class="crm-mac">${[["kcal","קלוריות"],["protein","חלבון (גר׳)"],["carbs","פחמימות (גר׳)"],["fat","שומן (גר׳)"]].map(([k,l])=>`<label><input id="mt_${k}" class="crm-num" inputmode="numeric" value="${m[k]||""}" placeholder="0"><span>${l}</span></label>`).join("")}</div>
 ${m.meals.map((x,i)=>`<div class="card p16 mt12"><div style="display:flex;gap:8px;align-items:center"><input id="mn${i}" class="field sm" style="flex:1" value="${esc(x.name)}" aria-label="שם הארוחה"><input id="mk${i}" class="crm-num" inputmode="numeric" value="${x.kcal||""}" placeholder="קל׳" aria-label="קלוריות"><button class="crm-x" data-act="mDel" data-arg="${i}" aria-label="הסר ארוחה">×</button></div>
  <textarea id="mi${i}" class="field sm crm-ta mt8" placeholder="מה בארוחה, שורה לכל מאכל. למשל: חזה עוף · 150 גר׳">${esc(x.items||"")}</textarea></div>`).join("")}
 <button class="btn2 mt12" data-act="mAdd">+ הוסף ארוחה</button>
 <p class="note mt12">התפריט הוא הנחיה כללית ואינו מחליף ייעוץ של דיאטן/ית קליני/ת.</p>
 <button class="btn mt16" data-act="sendMenu">שלח למתאמן</button>`}

function crmPay(t){const p=t.payment||{},st=payState(t);
 return`<div class="card p16 mt16"><div class="crm-kv"><span>סטטוס</span>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:`<span class="m40">לא הוגדר</span>`}</div><div class="crm-kv"><span>שולם עד</span><b>${p.paidUntil?new Date(p.paidUntil).toLocaleDateString("he-IL"):"—"}</b></div></div>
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
const todayStr=()=>new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"});
const avatar=(n,c="")=>`<span class="av ${c}">${esc(((n||"?").trim()[0])||"?")}</span>`;
const hdr=(title,sub,right="",left="")=>`<header class="hd">${left}<div class="hd-t"><p class="hd-s">${sub}</p><h1>${title}</h1></div>${right}</header>`;
const coachName=()=>S.coachPlan?.coachName||S.coachMenu?.coachName||"המאמן שלך";
const nis=v=>`<bdi>₪${(Math.round(+v||0)).toLocaleString("en-US")}</bdi>`;
const ago=v=>{const d=daysBetween(dayISO(new Date(v)),dayISO());return d<=0?new Date(v).toLocaleTimeString("he-IL",{hour:"2-digit",minute:"2-digit"}):d===1?"אתמול":d<7?`לפני ${d} ימים`:hebDate(v)};

/* the plan's own exercises win (sets, reps, note, guide), overrides only for self-made plans */
prog=function(k){const p=PG()[k]||PG()[CY()[0]];const ov=S.coachPlan?{}:(S.overrides[p.key]||{});
 return{...p,exercises:p.exercises.map((e,i)=>ov[i]&&byName(ov[i])?{...byName(ov[i]),orig:e.name}:e)}};

/* ---------- navigation: two separate apps ---------- */
nav=function(){const coach=role==="coach";
 const t=coach?[["overview","סקירה","grid"],["trainees","מתאמנים","users"],["payments","תשלומים","card"],["me","אני","user"]]
  :[["home","בית","home"],["workouts","אימונים","dumb"],["menu","תפריט","food"],["progress","התקדמות","trend"],["me","אני","user"]];
 const act={detail:"workouts",run:"home",ctrainee:"trainees",builder:"trainees"}[view]||view;
 const unread=coach?unreadTotal():0;
 return`<nav>${isDesk()?`<div class="dk-brand"><i></i>ProTrack</div>`:""}<div class="g" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k,l,i])=>`<button class="${act===k?"on":""}" data-act="go" data-arg="${k}"${act===k?' aria-current="page"':""}>${ic(i)}<span>${l}</span>${k==="trainees"&&unread?`<span class="badge">${unread}</span>`:""}</button>`).join("")}</div>${isDesk()?`<div class="dk-me">${avatar(user?.displayName||"מ","r")}<span><b>${esc(user?.displayName||"מאמן")}</b><small>חשבון מאמן</small></span></div>`:""}</nav>`};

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
 +(pl?.validUntil?`<p class="s12 m40 mt8">בתוקף עד ${new Date(pl.validUntil).toLocaleDateString("he-IL")}</p>`:"")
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
 ${m&&(m.protein||m.carbs||m.fat)?`<div class="mac"><div><b>${m.protein||0} גר׳</b><span>חלבון ביום</span></div><div><b>${m.carbs||0} גר׳</b><span>פחמימות ביום</span></div><div><b>${m.fat||0} גר׳</b><span>שומן ביום</span></div></div>`:""}</div>`;
 h+=m?.meals?.length?`<div class="sec"><h3>הארוחות של היום</h3><span class="s12 m40">${(r?.checked||[]).length}/${m.meals.length}</span></div><div class="card">${mealRows()}</div>`
  :`<div class="card empty mt16"><span class="ico">${ic("food")}</span><h3>עוד אין תפריט</h3><p class="s13 m40 mt4">המאמן שלך ישלח תפריט, והוא יופיע כאן.</p></div>`;
 h+=`<div class="sec"><h3>אכלתי משהו נוסף</h3></div><div class="card p16">${ex.map((x,i)=>`<div class="row" style="padding:4px 0"><span class="s14">${esc(x.name)}</span><span style="display:flex;align-items:center;gap:6px"><span class="s13 m40">${x.kcal} קל׳</span><button class="x" data-act="delFood" data-arg="${i}" aria-label="הסר">×</button></span></div>`).join("")}
 <div class="addfood"><input id="fName" class="field sm" placeholder="מה אכלת?"><input id="fKcal" class="field sm" style="width:84px;flex:none;text-align:center" type="number" inputmode="numeric" placeholder="קל׳" dir="ltr"><button class="btn" data-act="addFood">הוסף</button></div></div>`;
 const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return dayISO(d)});
 const kOf=id=>{const x=S.meals.find(y=>y.id===id);if(!x)return 0;return(m?.meals||[]).reduce((s,mm,i)=>s+((x.checked||[]).includes(i)?+mm.kcal||0:0),0)+(x.extra||[]).reduce((s,e)=>s+(+e.kcal||0),0)};
 const mx=Math.max(tg,...days.map(kOf),1);
 h+=`<div class="sec"><h3>7 הימים האחרונים</h3></div><div class="card p16"><div class="days7">${days.map(d=>{const k=kOf(d);return`<div><i title="${k} קל׳"><s class="${tg&&k>=tg*.9&&k<=tg*1.1?"ok":""}" style="height:${k/mx*100}%"></s></i><span>${["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"][new Date(d).getDay()]}</span></div>`}).join("")}</div><p class="note mt12">אדום: יום שעמדת בו ביעד הקלוריות (פחות או יותר 10%).</p></div>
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
 <div class="ro-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="#E4E4E7" stroke-width="5"/><circle id="restArc" cx="50" cy="50" r="45" fill="none" stroke="#E11D2E" stroke-width="5" stroke-linecap="round" stroke-dasharray="${RING}" stroke-dashoffset="${RING*(1-m.left/m.total)}"/></svg>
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
 return{n:al.length,html:al.slice(0,limit||99).map(a=>`<button class="crm-al ${a.lvl==="r"?"r":""}" data-act="go" data-arg="${a.kind==="plan"?"bld:":"tr:"}${esc(a.t.email)}">${avatar(a.t.name,a.lvl==="r"?"r":"")}<span style="min-width:0"><b>${esc(a.t.name)}</b><small>${esc(a.txt)}${a.more?` · ועוד ${a.more}`:""}</small></span><span class="act">${ACT_LBL[a.kind]||"פתח"}</span></button>`).join("")}}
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
 <div class="bx">${days.filter((_,i)=>i%Math.ceil(N/5)===0||i===N-1).map(t=>`<span>${new Date(t).toLocaleDateString("he-IL",{day:"numeric",month:"numeric"})}</span>`).join("")}</div></div>`;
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
 <div class="sec"><h3>לפי מתאמן</h3></div><div class="card">${order.map(t=>{const st=payState(t),p=t.payment||{};return`<div class="crm-tr"><span class="crm-av ${st?.cls==="bad"?"":""}">${esc((t.name||"?").trim()[0])}</span><button style="flex:1;min-width:0;text-align:start" data-act="go" data-arg="tr:${esc(t.email)}"><b>${esc(t.name)}</b><small>${p.amount?nis(p.amount)+" לחודש":"לא הוגדר מחיר"}${p.paidUntil?` · שולם עד ${new Date(p.paidUntil).toLocaleDateString("he-IL")}`:""}</small></button>${st?`<span class="crm-tag ${st.cls}">${st.txt}</span>`:""}<button class="mini" data-act="payQuick" data-arg="${esc(t.email)}">התקבל</button></div>`}).join("")||`<p class="s13 m40 p16">עוד אין מתאמנים.</p>`}</div>
 <p class="note mt12">"התקבל" רושם תשלום בגובה המחיר החודשי ומאריך את "שולם עד" בחודש.</p>`};

/* ---------- coach: trainee card ---------- */
V.ctrainee=function(){
 const t=trainees.find(x=>x.email===arg)||{name:arg,email:arg};
 if(tv.email!==arg){openTrainee(arg);return`<p class="s13 m40">טוען…</p>`}
 const uname=t.username||store.usernameOf(t.email);
 const wa=t.phone?`<a class="ib" href="https://wa.me/${esc(t.phone.replace(/\D/g,"").replace(/^0/,"972"))}" target="_blank" rel="noopener" aria-label="וואטסאפ">${ic("msg")}</a>`:"";
 const head=`${isDesk()?"":back("trainees")}<div class="hd">${avatar(t.name,"")}<div class="hd-t"><p class="hd-s">מתאמן${t.created?` · מאז ${new Date(t.created).toLocaleDateString("he-IL",{month:"long",year:"numeric"})}`:""}</p><h1>${esc(t.name)}</h1></div>${wa}</div><p class="s12 m40 mt4" dir="ltr" style="text-align:right">${esc(uname||t.email)}${t.phone?" · "+esc(t.phone):""}</p>`;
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
 return`<div class="row mt16"><p class="s12 m40">נשלחה ${p.updated?hebDate(p.updated):""}${p.validUntil?` · בתוקף עד ${new Date(p.validUntil).toLocaleDateString("he-IL")}`:""}</p>${vu!==null&&vu<=3?`<span class="badge r">${vu<0?"הסתיימה":`נגמרת בעוד ${vu} ימים`}</span>`:""}</div>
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
  store.updateTrainee(em,patch).then(()=>toast("התשלום נרשם")).catch(e=>{console.error(e);toast("השמירה נכשלה")})},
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
const hhmm=v=>new Date(v).toLocaleTimeString("he-IL",{hour:"2-digit",minute:"2-digit",hour12:false});
const estMin=p=>Math.max(20,Math.round((totalSets(p)*2.6+6)/5)*5);
const KILO=v=>`<bdi>${v}</bdi> קילו`;

/* ---------- nutrition data ---------- */
const MEAL_T={b:"ארוחת בוקר",m:"ביניים",l:"צהריים",d:"ערב",s:"נשנוש"};
const MEAL_ORDER=["b","m","l","d","s"];
// Approximate kcal per 100 g, until the coach's own food list arrives.
const FOODS=[["חזה עוף צלוי",165],["טונה במים",116],["סלמון",208],["ביצה",143],["חלבון ביצה",52],["קוטג׳",98],["יוגורט טבעי",61],["חלב 3%",60],
 ["אורז לבן מבושל",130],["אורז מלא מבושל",123],["פסטה מבושלת",158],["תפוח אדמה אפוי",93],["בטטה אפויה",90],["שיבולת שועל",389],["גרנולה",471],["לחם מלא",247],["פיתה",275],
 ["חומוס מבושל",164],["עדשים מבושלות",116],["בננה",89],["תפוח",52],["תמרים",282],["שקדים",579],["אגוזי מלך",654],["חמאת בוטנים",588],["טחינה גולמית",595],["שמן זית",884],
 ["אבוקדו",160],["עגבנייה",18],["מלפפון",15],["גזר",41]];
const foodOf=n=>{const x=FOODS.find(f=>f[0]===(n||"").trim());return x?x[1]:null};
function dayRec(id){return S.meals.find(x=>x.id===id)||null}
function kcalOfRec(r){if(!r)return 0;const m=S.coachMenu;return(r.log||[]).reduce((a,l)=>a+l.items.reduce((b,i)=>b+(+i.kcal||0),0),0)+(m?.meals||[]).reduce((a,x,i)=>a+((r.checked||[]).includes(i)?+x.kcal||0:0),0)+(r.extra||[]).reduce((a,x)=>a+(+x.kcal||0),0)}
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
 const sc=schedule(),ds=weekDates(wkOff),plan=Object.keys(sc).length,done=ds.filter(d=>doneOn(d).length).length,f=d=>d.toLocaleDateString("he-IL",{day:"numeric",month:"long"});
 const lbl=wkOff===0?"השבוע":wkOff===-1?"שבוע שעבר":wkOff===1?"שבוע הבא":"";
 const rows=ds.map((d,i)=>{const w=doneOn(d),r=runsOn(d),k=sc[i],t=isToday(d),past=dayKey(d)<dayKey(new Date());
  const day=`<div class="wkr-d"><small>${DOW[i]}׳</small><b>${d.getDate()}</b></div>`;
  if(w.length||r.length){const x=w[0];return`<div class="wkr done">${day}<div class="wkr-b"><b>${x?esc(x.program_name):"ריצה"}</b><small>בוצע · ${x?`${x.duration_minutes||0} דק׳`:`${r[0].km||""} ק״מ`}${w.length+r.length>1?` · ועוד ${w.length+r.length-1}`:""}</small></div><span class="okc">${ic("check2")}</span></div>`}
  if(k===undefined)return`<div class="wkr rest">${day}<div class="wkr-b"><b>מנוחה</b></div></div>`;
  const p=prog(k);
  if(t)return`<div class="wkr today">${day}<div class="wkr-b"><b>אימון ${p.letter} · ${esc(p.name)}</b><small>${p.exercises.length} תרגילים · כ-${estMin(p)} דק׳</small></div><button class="tl-go" data-act="start" data-arg="${k}">${ic("tri")} התחל</button></div>`;
  return`<button class="wkr${past?" miss":""}" data-act="go" data-arg="detail:${k}">${day}<div class="wkr-b"><b>אימון ${p.letter} · ${esc(p.name)}</b><small>${past?"לא בוצע":`${p.exercises.length} תרגילים · כ-${estMin(p)} דק׳`}</small></div><span class="m30">${ic("left")}</span></button>`}).join("");
 return hdr("האימונים שלי",S.coachPlan?`התוכנית מ${esc(coachName())}`:"התוכנית שלך")+`<div class="card p16 mt16"><div class="row"><div><p class="s12 m40" style="font-weight:700">${lbl?lbl+" · ":""}${f(ds[0])} – ${f(ds[6])}</p><b class="s15" style="display:block;margin-top:2px">${Math.min(done,plan)} מתוך ${plan} אימונים</b></div><div style="display:flex;gap:6px"><button class="ib" data-act="wk" data-arg="-1" aria-label="שבוע קודם"${wkOff<=-8?" disabled":""}>${ic("right")}</button><button class="ib" data-act="wk" data-arg="1" aria-label="שבוע הבא"${wkOff>=2?" disabled":""}>${ic("left")}</button></div></div><div class="bar"><i style="width:${plan?Math.min(100,done/plan*100):0}%"></i></div></div>
 <div class="card mt12" style="padding:0">${rows}</div><p class="note mt12" style="text-align:center">את הימים קבע המאמן. אפשר להתאמן ביום אחר, והסבב ממשיך מאיפה שעצרת.</p>`};

/* ---------- trainee: nutrition (log what you ate) ---------- */
V.menu=function(){
 const ds=weekDates(),id=nutDay||dayISO(),r=dayRec(id),tg=+S.coachMenu?.kcal||0,eat=kcalOfRec(r),log=(r?.log||[]).slice().sort((a,b)=>a.time<b.time?-1:1);
 if(nutOpen===null&&log.length)nutOpen=log[log.length-1].id;
 const strip=ds.map(d=>{const di=dayISO(d),k=kcalOfRec(dayRec(di)),ok=tg&&k>=tg*.9&&k<=tg*1.1,fut=dayKey(d)>dayKey(new Date());
  return`<button class="ds-d${di===id?" t":""}${ok?" ok":k?" mid":""}" data-act="nutDay" data-arg="${di}"${fut?" disabled":""} aria-pressed="${di===id}"><small>${DOW[d.getDay()]}׳</small><b>${d.getDate()}</b><i></i></button>`}).join("");
 const meals=log.map(l=>{const k=l.items.reduce((a,i)=>a+(+i.kcal||0),0),op=nutOpen===l.id;
  return`<div class="card mc"><button class="mc-h" data-act="nutOpen" data-arg="${l.id}" aria-expanded="${op}"><b>${esc(MEAL_T[l.type]||"ארוחה")}</b><small>${hhmm(l.time)} · ${k} קל׳</small><span class="m30" style="margin-inline-start:auto;${op?"transform:rotate(180deg)":""}">${ic("chev")}</span></button>
  ${op?`${l.items.map(i=>`<div class="mc-i">${esc(i.name)}<span class="m40 s12">${i.g?i.g+" גר׳":""}</span><span class="mc-k">${i.kcal}</span></div>`).join("")}<div class="mc-f"><button class="mini" data-act="delMeal" data-arg="${l.id}">מחיקה</button></div>`:""}</div>`}).join("");
 const legacy=(r?.checked||[]).length||(r?.extra||[]).length?`<p class="note mt8">כולל ${kcalOfRec({checked:r.checked,extra:r.extra})} קל׳ שנרשמו בגרסה הקודמת.</p>`:"";
 return hdr("התזונה שלי",new Date(id).toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"}))+`<div class="ds">${strip}</div>
 <div class="card strip"><b>${eat.toLocaleString("en-US")}</b><div class="bar" style="margin:0;flex:1"><i style="width:${tg?Math.min(100,eat/tg*100):0}%"></i></div><span class="s12 m40" style="font-weight:700">${tg?tg.toLocaleString("en-US")+" קל׳":"קל׳"}</span></div>
 <div class="sec"><h3>${id===dayISO()?"מה אכלתי היום":"מה אכלתי"}</h3><span class="s12 m40">${log.length} ארוחות</span></div>${meals||`<div class="card empty"><span class="ico">${ic("food")}</span><p class="s13 m40">עוד לא נרשמו ארוחות${id===dayISO()?" היום":""}.</p></div>`}${legacy}
 ${id===dayISO()?`<button class="btn mt12" data-act="newMeal">${ic("plus")} ארוחה חדשה</button>`:""}
 <p class="note mt16">הקלוריות מחושבות לפי ערכים משוערים ל-100 גרם. אפשר לתקן ידנית.</p>`};
function mealType(){const h=new Date().getHours();return h<10?"b":h<12?"m":h<16?"l":h<21?"d":"s"}
function mealModal(){const m=modal,tot=m.rows.reduce((a,r)=>a+(+r.kcal||0),0);
 return`<h3>ארוחה חדשה</h3><p class="s12 m40 mt4">איזו ארוחה אכלת?</p><div class="chips mt12">${MEAL_ORDER.map(k=>`<button class="chip${m.type===k?" on":""}" data-act="mealType" data-arg="${k}">${MEAL_T[k].replace("ארוחת ","")}</button>`).join("")}</div>
 <div class="fr-h"><span>מה אכלת</span><span>כמה גרם</span><span>קל׳</span></div>
 ${m.rows.map((r,i)=>`<div class="fr"><input class="field sm" list="foodList" data-food="n" data-i="${i}" value="${esc(r.name)}" placeholder="למשל: חזה עוף צלוי" aria-label="מוצר ${i+1}"><input class="field sm" type="number" inputmode="numeric" dir="ltr" data-food="g" data-i="${i}" value="${esc(r.g)}" placeholder="גרם" aria-label="גרמים"><input class="field sm" type="number" inputmode="numeric" dir="ltr" data-food="k" data-i="${i}" value="${esc(r.kcal)}" placeholder="—" aria-label="קלוריות"></div>`).join("")}
 <datalist id="foodList">${FOODS.map(f=>`<option value="${esc(f[0])}">${f[1]} קל׳ ל-100 גר׳</option>`).join("")}</datalist>
 <button class="addman mt8" data-act="mealRow">${ic("plus")} עוד מוצר</button>
 <div class="row mt12" style="border-top:1px solid var(--line);padding-top:12px"><span class="s13 m40">סה״כ בארוחה</span><b class="s15" id="mealTot">${tot} קל׳</b></div><p id="mealErr" class="s12 red mt4" aria-live="polite"></p>
 <button class="btn mt8" data-act="saveMeal">שמור ${esc(MEAL_T[m.type])}</button><button class="ghost" data-act="close">ביטול</button>`}
function syncMeal(){document.querySelectorAll("[data-food]").forEach(e=>{const r=modal.rows[+e.dataset.i];if(!r)return;const k=e.dataset.food;if(k==="n")r.name=e.value;if(k==="g")r.g=e.value;if(k==="k"){r.kcal=e.value;r.manual=true}})}
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset||!t.dataset.food||modal?.t!=="meal")return;syncMeal();const i=+t.dataset.i,r=modal.rows[i];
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
  <div class="card p16"><p class="s12 m40" style="font-weight:700">אימונים החודש</p><div class="pg-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#ECECEE" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="#E11D2E" stroke-width="10" stroke-linecap="round" stroke-dasharray="${R}" stroke-dashoffset="${R*(1-rp)}"/></svg><div><b>${mw}</b><small>מתוך ${target}</small></div></div></div></div>`;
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
 const f=d=>new Date(d).toLocaleDateString("he-IL",{day:"numeric",month:"numeric"});
 return`<svg viewBox="0 0 ${W} ${H+14}" class="mchart" role="img" aria-label="גרף התקדמות"><defs><linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#E11D2E" stop-opacity=".18"/><stop offset="1" stop-color="#E11D2E" stop-opacity="0"/></linearGradient></defs>
 <g stroke="#ECECEE">${[22,55,88].map(y=>`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`).join("")}</g><path d="M${xy[0][0]},${H} L${ln.replace(/ /g," L")} L${xy[xy.length-1][0]},${H}Z" fill="url(#mg)"/>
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
 ${S.coachPlan?`<p class="gl">המאמן</p><div class="card"><div class="lr">${avatar(cn,"r")}<span>${esc(cn)}</span><span class="lr-v">${vu?"תוכנית עד "+new Date(vu).toLocaleDateString("he-IL",{day:"numeric",month:"numeric"}):""}</span></div></div>`:""}
 <p class="gl">אימון</p><div class="card"><button class="lr" data-act="restSheet"><span class="lr-i">${ic("clock")}</span><span>מנוחה בין סטים</span><span class="lr-v">${rs} שנ׳ ${ch}</span></button>
 <button class="lr" data-act="tglVib" role="switch" aria-checked="${S.settings.vibrate!==false}"><span class="lr-i">${ic("vib")}</span><span>רטט בסוף המנוחה</span><span class="tgl${S.settings.vibrate!==false?"":" off"}"></span></button></div>
 <p class="gl">חשבון</p><div class="card">${store.cloud?`<button class="lr" data-act="pwSheet"><span class="lr-i">${ic("padlock")}</span><span>שינוי סיסמה</span><span class="lr-v">${ch}</span></button>`:""}<button class="lr" data-act="logout" style="color:var(--red2)"><span class="lr-i" style="color:var(--red2)">${ic("out")}</span><span>התנתקות</span></button></div>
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


store.bind(()=>S,e=>toast(e?.message==="storage-full"?"האחסון במכשיר מלא, חלק מהנתונים לא נשמרו":"השמירה נכשלה. בדוק את החיבור לאינטרנט"));
app.innerHTML=`<div class="wrap"><p class="s13 m40" style="padding-top:40vh;text-align:center">טוען…</p></div>`;
store.init(async u=>{
 if(!u){user=null;S=empty();sess=null;modal=null;view="login";render();return}
 user=u;app.innerHTML=`<div class="wrap"><p class="s13 m40">טוען את הנתונים שלך…</p></div>`;
 const within=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(Object.assign(new Error("timeout"),{code:"timeout"})),ms))]);
 try{S=await within(store.load(),15000)}catch(e){console.error(e);
  const why=e?.code==="timeout"?"החיבור למסד הנתונים לא הגיב.":e?.code==="permission-denied"?"אין הרשאה לקרוא את הנתונים.":"טעינת הנתונים נכשלה"+(e?.code?" ("+e.code+")":"")+".";
  app.innerHTML=`<div class="wrap"><h1>לא הצלחנו לטעון את הנתונים</h1><p class="s14 m55 mt12" style="line-height:1.7">${why} בדרך כלל זה אומר שב-Firebase עוד לא נוצר Firestore Database, או שהחוקים שלו לא פורסמו.</p><button class="btn mt24" onclick="location.reload()">נסה שוב</button><button class="ghost mt8" onclick="document.dispatchEvent(new Event('pt-logout'))">התנתקות</button></div>`;
  return}
 if(newCoach){newCoach=false;await within(store.setRole("coach"),8000).catch(()=>{});S.settings.onboarded=true}
 role=await within(store.roleOf(),8000).catch(()=>"athlete");
 const coachName=await within(store.claimInvite(),8000).catch(()=>null);
 if(coachName)setTimeout(()=>toast(`חובר למאמן: ${coachName}`),600);
loadExt();
 if(role!=="coach"){const fc=await within(store.loadFromCoach(),8000).catch(()=>({}));S.coachPlan=fc.plan||null;S.coachMenu=fc.menu||null;if(fc.plan&&S.settings.coachPlanAt!==fc.plan.updated){S.settings.coachPlanAt=fc.plan.updated;S.settings.cycle_index=0}}
 const fresh=!S.settings.onboarded&&!S.plan&&!S.profile&&!S.coachPlan&&!S.workouts.length&&!S.runs.length&&!store.usernameOf(user?.email);
 view=role==="coach"?"overview":"home";render();
}).catch(e=>{console.error(e);app.innerHTML=`<div class="wrap"><p class="s14">לא הצלחנו להתחבר ל-Firebase. בדוק את ההגדרות ב-firebase-config.js.</p></div>`});

document.addEventListener("pt-logout",()=>store.logout());
if("serviceWorker" in navigator&&import.meta.env.PROD)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

addEventListener("resize",()=>{if(_dk!==null&&isDesk()!==_dk)render()});
