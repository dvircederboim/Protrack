(()=>{
const host=document.getElementById('peopleDemo'),root=host.attachShadow({mode:'open'});
root.append(host.querySelector('template').content.cloneNode(true));
const extra=document.createElement('style');
extra.textContent=':focus-visible{outline:3px solid #ffb6be!important;outline-offset:2px!important;box-shadow:0 0 0 3px #180309!important}button{min-height:32px}';
root.append(extra);
const cards=[...root.querySelectorAll('.c4-tc')],details=root.querySelector('#details');
let person=0, period='w';
function pick(id,range,focus){
 person=id;period=range;
 cards.forEach((c,i)=>c.setAttribute('aria-pressed',String(i===id)));
 root.querySelector('h2').textContent=cards[id].querySelector('.c4-tch b').textContent;
 details.replaceChildren(root.getElementById('t'+id+range).content.cloneNode(true));
 if(focus)details.querySelector('[aria-selected=true]').focus({preventScroll:true});
 if(!document.documentElement.classList.contains("calm")&&!matchMedia('(prefers-reduced-motion: reduce)').matches)details.animate([{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:260});
}
cards.forEach((c,i)=>c.onclick=()=>pick(i,period));
details.onclick=e=>{const tab=e.target.closest('[role=tab]');if(tab)pick(person,tab.dataset.arg,true)};
details.onkeydown=e=>{if(!e.target.closest('[role=tab]')||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();pick(person,'wmp'[('wmp'.indexOf(period)+(e.key==='ArrowLeft'?1:2))%3],true)};
pick(0,'w');

})();