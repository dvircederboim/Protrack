const tasks=document.querySelectorAll('.agenda details');
tasks.forEach(task=>task.addEventListener('toggle',()=>{
 if(task.open)tasks.forEach(other=>{if(other!==task)other.open=false});
}));
if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window){
 const reveal=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
 if(isIntersecting&&!document.documentElement.classList.contains("calm")){target.animate([{opacity:.2,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:500,easing:'ease-out'});reveal.unobserve(target)}
 }));
 document.querySelectorAll('.agenda').forEach(el=>reveal.observe(el));
}

(()=>{
 const list=document.querySelector('.aiList');
 if(!list)return;
 const cards=[...list.querySelectorAll('article')], motion=matchMedia('(prefers-reduced-motion: reduce)');
 const make=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n};
 const svg=make('svg',{'aria-hidden':true,width:'100%',height:'100%'});
 list.prepend(svg);
 let links=[],frame=0;
 function layout(){
  svg.replaceChildren(); links=[];
  cards.slice(1).forEach((b,i)=>{
   const a=cards[i],sign=i%2?1:-1;
   const x=a.offsetLeft+a.offsetWidth*(.5+sign*.16),y=a.offsetTop+a.offsetHeight+7;
   const u=b.offsetLeft+b.offsetWidth*(.5-sign*.16),v=b.offsetTop-9,m=(v+y)/2;
   const d='M'+x+' '+y+' C'+x+' '+(m+15)+' '+u+' '+(m-15)+' '+u+' '+v;
   const tip='M'+(u-6)+' '+(v-7)+'l6 7 6 -7';
   const beam=make('path',{d,class:'spark',pathLength:1,'stroke-dasharray':1});
   const head=make('path',{d:tip});
   svg.append(make('path',{d}),beam,head);
   links.push({beam,head,start:y,end:v});
  });
  update()
 }
 function update(){
  frame=0;
  const y=innerHeight*.51-list.getBoundingClientRect().top;
  list.classList.toggle('guided',!(motion.matches||document.documentElement.classList.contains("calm")));
  let active=0;
  links.forEach(({beam,head,start,end},i)=>{
   const f=(motion.matches||document.documentElement.classList.contains("calm"))?0:Math.max(0,Math.min(1,(y-start+52)/(end-start+52)));
   beam.style.strokeDashoffset=1-f;
   head.classList.toggle('spark',f>=.98);
   if(y>=end-2)active=i+1;
  });
  cards.forEach((c,i)=>c.classList.toggle('lit',active===i));
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 for(const c of cards){
  c.addEventListener('pointermove',e=>{
   const r=c.getBoundingClientRect();
   c.style.setProperty('--x',e.clientX-r.left+'px');c.style.setProperty('--y',e.clientY-r.top+'px')
  },{passive:true});
  c.addEventListener('pointerleave',()=>{c.style.removeProperty('--x');c.style.removeProperty('--y')});
 }
 const observer=new IntersectionObserver(([e])=>{
  if(e.isIntersecting){schedule();window.addEventListener('scroll',schedule,{passive:true})}
  else window.removeEventListener('scroll',schedule)
 });
 observer.observe(list);new ResizeObserver(layout).observe(list);
 window.addEventListener('pt-motion',schedule);motion.addEventListener('change',schedule);window.addEventListener('resize',schedule);layout()
})();
if(location.hash==='#abilities')window.addEventListener('load',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
 if(location.hash==='#abilities'&&scrollY<2)document.getElementById('abilities')?.scrollIntoView({behavior:'instant'})
})));
