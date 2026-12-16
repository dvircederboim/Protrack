(()=>{
 if(new URLSearchParams(location.search).get('feedback')!=='1')return;
 const key='protrack-landing-feedback-1',ui=document.createElement('aside');
 ui.id='ptFeedback';
 ui.innerHTML=`<style>
 #ptFeedback{position:relative;z-index:2147483600;font:16px/1.45 Heebo,Arial,sans-serif;color:#fff;direction:rtl}
 #ptFeedback *{box-sizing:border-box;letter-spacing:0}
 #ptFeedback .controls{display:flex;align-items:center;gap:6px;border-radius:32px;padding:6px;background:#2c151e;border:1px solid #b97380;box-shadow:0 5px 30px #0009;position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:97vw}
 #ptFeedback button{font:700 15px Heebo,Arial,sans-serif;min-height:44px;padding:7px 15px;border-radius:26px;background:#492733;color:white;cursor:pointer;border:0}
 #ptFeedback .primary{background:#ffe4e9;color:#280810}
 #ptFeedback dialog{background:#231018;color:white;border:1px solid #79404e;padding:20px;border-radius:22px;width:min(94vw,490px);max-height:85dvh;margin:auto;overscroll-behavior:contain}
 #ptFeedback dialog::backdrop{background:#08000499}
 #ptFeedback h3{font-size:23px;margin:0}
 #ptFeedback p{margin:8px 0 16px;font-size:15px;color:#efd4dc}
 #ptFeedback textarea{font:16px/1.5 Heebo,Arial,sans-serif;display:block;resize:vertical;width:100%;min-height:120px;margin:12px 0;border:1px solid #9d6674;background:#12090d;color:white;border-radius:12px;padding:12px}
 #ptFeedback .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
 #ptFeedback .item{border-top:1px solid #754453;padding:12px 0;overflow-wrap:anywhere;white-space:pre-wrap}
 #ptFeedback .item div{margin:8px 0}
 #ptFeedback .tip{position:fixed;bottom:calc(86px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:93vw;background:#381824;border:1px solid #87505f;font-size:14px;border-radius:16px;padding:8px 14px;text-align:center;pointer-events:none}
 #ptFeedback .marker{position:fixed;pointer-events:none;width:22px;height:22px;background:#e11535;box-shadow:0 0 0 3px white;border-radius:50%;transform:translate(-50%,-50%)}
 #ptFeedback [hidden]{display:none!important}
 body.ptPicking main,body.ptPicking header,body.ptPicking footer{cursor:crosshair}
 @media(max-width:380px){#ptFeedback button{font-size:14px;padding:7px 10px}}
 </style>
 <div class="controls"><button class="primary" id="ptPick"></button><button id="ptAll"></button><button id="ptHide" aria-label="הסתרת סרגל ההערות">×</button></div>
 <div class="tip" role="status"></div><div class="marker" hidden></div>
 <dialog aria-label="דגשים לדף הנחיתה"><form id="ptForm">
 <h3>מה לשנות כאן?</h3><p id="ptWhere"></p><p>ההערה תישמר במכשיר הזה עד למחיקה. אין להזין מידע אישי או רפואי.</p><textarea required maxlength="3000" aria-label="הערה" placeholder="כתבו את הדגש שלכם כאן"></textarea>
 <div class="row"><button class="primary" type="submit">שמירת הערה</button><button type="button" class="cancel">ביטול</button></div></form>
 <div id="ptList"><h3>הדגשים שלי</h3><p>ההערות נשמרות בדפדפן הזה בלבד. אל תכתבו מידע אישי או רפואי. העתיקו אותן לצ׳אט או הורידו את הקובץ וצרפו אותו לשיחה.</p>
 <div class="row"><button id="ptCopy" class="primary">העתקה לצ׳אט</button><button id="ptFile">הורדת קובץ</button><button class="cancel">סגירה</button></div>
 <p role="status" id="ptStatus"></p><div id="ptItems"></div></div></dialog>`;
 document.body.append(ui);
 const $=s=>ui.querySelector(s),bar=$('.controls'),dialog=$('dialog'),form=$('form'),field=$('textarea'),tip=$('.tip'),marker=$('.marker');
 let notes=[],picking=false,index=-1,point,timer;
 try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))notes=saved.filter(n=>n&&typeof n.note==="string")}catch{}
 function hint(text){clearTimeout(timer);tip.textContent=text;tip.hidden=!text;if(text)timer=setTimeout(()=>tip.hidden=true,4600)}
 function toggle(on){picking=on;document.body.classList.toggle('ptPicking',on);$('#ptPick').textContent=on?'ביטול סימון':'סימון הערה';$('#ptAll').textContent='הערות ('+notes.length+')';hint(on?'לחצו על מקום בדף כדי להוסיף הערה':'')}
 function persist(){try{notes.length?localStorage.setItem(key,JSON.stringify(notes)):localStorage.removeItem(key);return true}catch{return false}}
 function edit(i,data){
  index=i;point=data;form.hidden=false;$('#ptList').hidden=true;$('#ptWhere').textContent=point.section+' · '+point.label;field.value=data.note||'';
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;field.focus();
 }
 $('#ptPick').onclick=()=>toggle(!picking);
 $('#ptHide').onclick=()=>{toggle(false);bar.hidden=true};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)toggle(false)});
 window.addEventListener('click',e=>{
  if(!picking||ui.contains(e.target)||dialog.open)return;
  e.preventDefault();e.stopImmediatePropagation();
  const path=e.composedPath().filter(el=>el instanceof Element),target=path[0],box=target.getBoundingClientRect();
  const section=path.find(el=>el.matches('header,footer,main>section,.features'));
  const sectionName=section?.id||section?.classList[0]||section?.localName||'page';
  const names={tour:'סיור',hero:'פתיחה',dashboard:'מסך המאמן',coach:'יתרונות',trainees:'מתאמנים',features:'הפס הנע',assistant:'עוזר אישי',abilities:'יכולות העוזר',demo:'הדגמה',start:'איך זה עובד',signup:'הרשמה',faq:'שאלות נפוצות'};
  const label=path.map(el=>el.getAttribute('alt')||el.getAttribute('aria-label')||el.innerText?.trim()).find(Boolean)||target.tagName;
  const root=document.getElementById('peopleDemo')?.shadowRoot;
  const context=sectionName==='trainees'?[root?.querySelector('h2')?.textContent,root?.querySelector('[aria-selected=true]')?.textContent].join(' · '):sectionName==='demo'?document.querySelector('.choices [aria-pressed=true]')?.textContent:'';
  toggle(false);marker.hidden=false;marker.style.left=e.clientX+'px';marker.style.top=e.clientY+'px';
  edit(-1,{section:names[sectionName]||sectionName,anchor:sectionName,label:label.replace(/\s+/g,' ').slice(0,105),context,element:target.localName+'.'+Array.from(target.classList).join('.'),viewport:[innerWidth,innerHeight],scrollY:Math.round(scrollY),positionPercent:[Math.round((e.clientX-box.left)*100/(box.width||1)),Math.round((e.clientY-box.top)*100/(box.height||1))]});
 },true);
 form.onsubmit=e=>{e.preventDefault();if(!field.value.trim())return;notes[index<0?notes.length:index]={...point,note:field.value.trim()};const ok=persist();dialog.close();toggle(false);hint(ok?'ההערה נשמרה. לשיתוף פתחו את רשימת ההערות.':'השמירה זמנית בלבד. הורידו קובץ לפני סגירת הדף.')};
 dialog.onclose=()=>marker.hidden=true;
 ui.querySelectorAll('.cancel').forEach(b=>b.onclick=()=>dialog.close());
 function list(){
  toggle(false);form.hidden=true;$('#ptList').hidden=false;$('#ptItems').replaceChildren();$('#ptStatus').textContent=notes.length?'':'לחצו על ״סימון הערה״ ואז על האזור שתרצו לשנות.';
  $('#ptCopy').disabled=$('#ptFile').disabled=!notes.length;
  notes.forEach((n,i)=>{
   const row=document.createElement('div');row.className='item';
   const title=document.createElement('b');title.textContent=(i+1)+'. '+n.section+' · '+n.label;
   const txt=document.createElement('div');txt.textContent=n.note;
   const change=document.createElement('button');change.textContent='עריכה';change.onclick=()=>edit(i,n);
   const remove=document.createElement('button');remove.textContent='מחיקה';remove.onclick=()=>{if(remove.textContent==='מחיקה'){remove.textContent='אישור מחיקה';return}notes.splice(i,1);persist();list()};
   row.append(title,txt,change,' ',remove);$('#ptItems').append(row);
  });if(!dialog.open)dialog.showModal()
 }
 $('#ptAll').onclick=list;
 $('#ptFile').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({site:location.origin,notes},null,2)],{type:'application/json'}));a.download='ProTrack-landing-feedback.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
 $('#ptCopy').onclick=async()=>{const text=notes.map((n,i)=>[i+1+'. '+n.section,n.context,n.label,n.viewport.join('×'),n.note].filter(Boolean).join(' · ')).join('\n');try{await navigator.clipboard.writeText(text);$('#ptStatus').textContent='הועתק. אפשר להדביק בצ׳אט.'}catch{$('#ptStatus').textContent='הדפדפן חסם העתקה. אפשר להוריד את הקובץ ולצרף לצ׳אט.'}};
 toggle(false);hint('בחרו ״סימון הערה״ ואז לחצו על כל מקום בדף');
})();
