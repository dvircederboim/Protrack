(async()=>{
 const nodes=[...document.querySelectorAll('main section,main article,main h1,main h2,main h3,main p,main img')];
 const operations=await fetch('published.json',{cache:'no-store'}).then(r=>r.json()).catch(()=>[]);
 function apply({id,type,value}){
  const el=nodes[id];if(!el)return;
  if(type==='text')el.textContent=value;
  if(type==='color'&&/^#[a-f0-9]{6}$/i.test(value))el.style.color=value;
  if(type==='image'&&el.matches('img')&&/^data:image\/(png|jpeg|webp);base64,/.test(value))el.src=value;
  if(type==='hide')el.hidden=true;
  if(type==='move'&&nodes[value]?.parentNode===el.parentNode)el.parentNode.insertBefore(el,nodes[value]);
 }
 operations.forEach(apply);
 if(location.hash!=='#admin')return;
 const token=prompt('אסימון GitHub עם הרשאת Contents ל־Protrack בלבד');
 if(!token)return;
 const api='https://api.github.com/repos/dvircederboim/Protrack';
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const repo=await fetch(api,{headers}).then(r=>r.json());
 if(!repo.permissions?.admin){alert('נדרשת הרשאת מנהל');return}
 const panel=document.createElement('aside');panel.dir='rtl';panel.style='position:fixed;bottom:0;inset-inline:0;z-index:99999;background:#27131b;color:white;padding:12px;display:flex;gap:8px;flex-wrap:wrap';
 document.body.append(panel);let selected,drag,changes=[];
 const draft='protrack-owner-draft';const saved=JSON.parse(localStorage.getItem(draft)||'null');
 
 const inverses=[];function remember(op){const el=nodes[op.id];if(!el)return;const oldText=[...el.childNodes],oldStyle=el.style.color,oldSrc=el.getAttribute('src'),hidden=el.hidden,parent=el.parentNode,next=el.nextSibling; inverses.push(()=>{if(op.type==='text')el.replaceChildren(...oldText);if(op.type==='color')el.style.color=oldStyle;if(op.type==='image')el.setAttribute('src',oldSrc);if(op.type==='hide')el.hidden=hidden;if(op.type==='move')parent.insertBefore(el,next)});apply(op)}
 function add(type,value){if(selected==null)return;const op={id:selected,type,value};changes.push(op);remember(op)}
 if(saved&&confirm('לטעון טיוטה?')){changes=saved;changes.forEach(remember)}
 for(const [id,el] of nodes.entries()){
  el.draggable=true;
  el.onclick=e=>{e.stopPropagation();e.preventDefault();if(nodes[selected])nodes[selected].style.outline='';selected=id;el.style.outline='2px dashed coral'};
  el.ondragstart=e=>{e.stopPropagation();drag=id};
  el.ondragover=e=>e.preventDefault();
  el.ondrop=e=>{e.preventDefault();e.stopPropagation();if(nodes[drag]?.parentNode===el.parentNode){selected=drag;add('move',id)}};
 }
 function button(title,action){const b=document.createElement('button');b.textContent=title;b.onclick=action;panel.append(b)}
 button('טקסט',()=>{const v=prompt('טקסט חדש',nodes[selected]?.textContent||'');if(v!==null)add('text',v)});
 const color=document.createElement('input');color.type='color';color.title='צבע טקסט';color.onchange=()=>add('color',color.value);panel.append(color);
 button('תמונה',()=>{if(!nodes[selected]?.matches('img'))return alert('בחרו תמונה בדף');const f=document.createElement('input');f.type='file';f.accept='image/png,image/jpeg,image/webp';f.onchange=()=>{const file=f.files[0];if(!file||file.size>300000)return alert('עד 300KB לתמונה');const r=new FileReader();r.onload=()=>add('image',r.result);r.readAsDataURL(file)};f.click()});
 button('מחיקה',()=>add('hide'));button('שמירת טיוטה',()=>{localStorage.setItem(draft,JSON.stringify(changes));alert('נשמר במכשיר')});
 button('ביטול פעולה',()=>{if(inverses.length){inverses.pop()();changes.pop()}});
 const path=api+'/contents/landing/published.json';
 const initial=await fetch(path,{headers}).then(r=>r.json());
 button('פרסום',async()=>{if(!initial.sha)return alert('נדרש מיזוג התיקייה לענף הראשי');const data=JSON.stringify([...operations,...changes]);const bytes=new TextEncoder().encode(data);const content=btoa(Array.from(bytes,c=>String.fromCharCode(c)).join(''));const r=await fetch(path,{method:'PUT',headers,body:JSON.stringify({message:'Update landing content',sha:initial.sha,content})});if(r.ok){localStorage.removeItem(draft);alert('פורסם ל־GitHub');location.hash='';location.reload()}else alert('הפרסום נכשל. שמרו טיוטה ורעננו')});
})()
