const toggle = document.querySelector('.toggle');
const nav = document.querySelector('nav');
function menu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
toggle.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    toggle.focus();
  }
});

const stories = [
  ['session','אימון פעיל עם טיימר, סטים, משקל וחזרות'],
  ['menu','יומן התזונה של המתאמן','מהתפריט ליומן האישי','מתאימים תפריט למתאמן ועוקבים אחרי דיווחי הארוחות שלו.','מתעדים ארוחות ורואים כמה קלוריות וחלבון נצברו במהלך היום.'],
  ['progress','מסך ההתקדמות של המתאמן','מה השתנה מאז שהתחלנו?','בודקים את רצף האימונים, המשקל וההיקפים לאורך זמן לקראת שיחת המעקב.','מעדכנים מדידות ורואים את היסטוריית האימונים והשיאים האישיים.'],
];
const fields = document.querySelectorAll('.story h3,.story p');
stories[0].push(...Array.from(fields, el => el.textContent));
const tabs = document.querySelectorAll('.choices button');
const photo = document.querySelector('.preview img');
tabs.forEach((tab,i) => tab.onclick = () => {
  tabs.forEach(el => el.setAttribute('aria-pressed', String(tab === el)));
  const [file, alt, ...copy] = stories[i];
  fields.forEach((field,j) => field.textContent = copy[j]);
  photo.src = 'img/' + file + '.webp';
  photo.alt = alt;
});
const motionSwitch=document.getElementById('motionSwitch');
let motionGroup;
function applyMotion(calm){
 document.documentElement.classList.toggle('calm',calm);
 motionSwitch?.setAttribute('aria-pressed',String(calm));
 if(motionSwitch) motionSwitch.textContent=calm?'הפחתת תנועה פעילה':'הפחתת תנועה';
 motionGroup?.revert();
 if(!calm&&window.gsap&&window.ScrollTrigger){
   motionGroup=gsap.matchMedia();startScenes();startFeatures();
 }
 window.dispatchEvent(new Event('pt-motion'));
}
function startScenes(){
// Native sticky positioning preserves anchor links and normal scroll direction.
if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ignoreMobileResize:true});
  const media = motionGroup;
  media.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.timeline({scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}})
      .to('.laptop',{scale:1.06,yPercent:-5,ease:'none'},0)
      .to('.phone',{scale:1.13,yPercent:-22,rotation:1,ease:'none'},0);
  });
  media.add('(prefers-reduced-motion: no-preference) and (min-height: 540px) and (min-width: 320px)', () => {
    const tour = document.querySelector('#tour');
    const pages = tour.querySelectorAll('article');
    const images = tour.querySelectorAll('img');
    const steps = tour.querySelectorAll('i');
    const trace = tour.querySelector('.trace');
    tour.classList.add('playing');
    const length = trace.getTotalLength();
    const film = gsap.timeline({
      defaults:{ease:'power1.inOut'},
      scrollTrigger:{trigger:tour,start:'top top',end:()=>'+='+(tour.offsetHeight-tour.querySelector('.scene').offsetHeight),scrub:true}
    });
    film.fromTo(trace,{strokeDasharray:length,strokeDashoffset:length},
      {strokeDashoffset:0,duration:3,ease:'none'},0);
    steps.forEach((step,i) => {
      film.fromTo(step,{scaleX:0},{scaleX:1,duration:1,ease:'none'},i);
      if (!i) return;
      film.to(pages[i-1],{opacity:0,y:-8,duration:.24},i-.12)
        .from(pages[i],{opacity:0,y:8,duration:.24},i-.12)
        .from(images[i],{opacity:0,duration:.24},i-.12);
    });
    return () => tour.classList.remove('playing');
  });
}

// Fallback for browsers without native scroll timelines.
if (window.gsap && window.ScrollTrigger && !CSS.supports('animation-timeline: scroll()')) {
  motionGroup.add('(prefers-reduced-motion: no-preference)', () => {
    const track = gsap.timeline({
      defaults:{ease:'none'},
      scrollTrigger:{start:0,end:'max',scrub:true,invalidateOnRefresh:true}
    });
    track.to('.flow svg',{yPercent:-46},0)
      .to('.distance',{scaleY:1},0)
      .to('.beacon',{y:()=>document.querySelector('.rail').offsetHeight},0);
    track.to('.tints',{opacity:1,duration:.14},0)
      .to('.tints',{opacity:0,duration:.15},.16)
      .to('.dusk',{opacity:1,duration:.14},.18)
      .to('.dusk',{opacity:0,duration:.16},.34);
    let height = document.body.offsetHeight;
    const size = new ResizeObserver(() => {
      if (height === document.body.offsetHeight) return;
      height = document.body.offsetHeight;
      ScrollTrigger.refresh(true);
    });
    size.observe(document.body);
    return () => size.disconnect();
  });
}

}
// Text only. Keep links, icons, event handlers and live workout data intact.
async function loadCopy() {
  const items = new Map();
  const regions = ['header','.hero','#tour',null,'.journey','#demo','#start','#faq','#signup','footer','#coach','#trainees','#assistant','#abilities'];
  const names = ['ניווט','פתיחה','סיור','','יום עבודה','הדגמות','צעדים','שאלות','הרשמה','תחתית','יתרונות','מתאמנים','עוזר אישי','יכולות'];
  regions.forEach((selector,index) => {
    if (!selector) return; // Preserve existing editor keys.
    const region = document.querySelector(selector);
    const nodes = region.querySelectorAll('h1,h2,h3,p,b,a,summary,li,small,.label,button,label,.readout span');
    nodes.forEach(el => {
      if (el.matches('.toggle,.brand,.preview,.story h3,.story p')) return;
      const multiline = el.querySelector('br');
      const targets = multiline ? [el] : Array.from(el.childNodes).filter(n => n.nodeType === 3 && n.data.trim());
      targets.forEach(target => {
        const original = multiline ? Array.from(el.childNodes,n=>n.nodeName==='BR'?'\n':n.textContent).join('') : target.data.trim();
        const hash = Array.from(original).reduce((h,c)=>Math.imul(31,h)+c.codePointAt(0)|0,0);
        const base = index + '-' + el.localName + '-' + (hash>>>0);
        let key = base;
        for (let i=2;items.has(key);i++) key = base + '-' + i;
        items.set(key,{el, original, group:names[index], apply(value) {
          if (multiline) {
            el.replaceChildren();
            value.split('\n').forEach((line,i)=>{
              if (i) el.append(document.createElement('br'));
              el.append(line);
            });
          } else target.data = value;
        }});
      });
    });
  });
  stories.forEach((story,i)=>fields.forEach((el,j)=>{
    items.set(story[0] + '-' + j,{el,original:story[j+2],group:tabs[i].textContent,tab:tabs[i],
      apply(value) {
        story[j+2] = value;
        if (tabs[i].getAttribute('aria-pressed')==='true') el.textContent = value;
      }});
  }));
  const response = await fetch('copy.json',{cache:'no-store'});
  if (!response.ok) throw Error('copy.json');
  const saved = await response.json();
  for (const [key,item] of items) {
    if (typeof saved[key] === 'string') item.apply(saved[key]);
  }
  if (new URLSearchParams(location.search).has('edit') && response.headers.has('X-Editor')) {
    const editor = await import('/_editor.js');
    editor.start(items,saved,response.headers.get('X-Editor'));
  }
}
loadCopy().catch(error=>console.warn('ProTrack copy',error));
function startFeatures(){
 motionGroup.add('(prefers-reduced-motion: no-preference)',()=>{
 const line=gsap.fromTo('.featureTrack',{xPercent:-25,x:0},{xPercent:0,x:0,duration:30,ease:'none',repeat:-1});
 ScrollTrigger.create({start:0,end:'max',onUpdate:s=>{

 gsap.to(line,{timeScale:Math.min(7,1+Math.abs(s.getVelocity())/250),duration:.2,overwrite:true,onComplete:()=>gsap.to(line,{timeScale:1,duration:1.4,ease:'power2.out',overwrite:true})})
 }});
 for(const el of document.querySelectorAll('.reasons article,.whyHead h2,#trainees h2,.sampleBox,.start li,.aiHero>div:first-child')){
 gsap.from(el,{y:24,opacity:.12,duration:.62,ease:'power2.out',clearProps:'opacity,transform',scrollTrigger:{trigger:el,start:'top 94%',once:true}})
 }
 });
}

applyMotion(false);
