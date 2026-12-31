// X deletes the row you are on, the way Enter confirms. By key position, so it works in Hebrew too. Every delete can be undone.
export function xkey({root,on,$,$$,ov}){let byMouse=1,moved=0,mx=-1,my=-1;
on("pointermove",e=>{if(e.clientX!==mx||e.clientY!==my){mx=e.clientX;my=e.clientY;byMouse=moved=1}},true);
on("pointerdown",()=>{byMouse=1;moved=0},true);
const Q="[data-x-del]",row=n=>n?.closest?.(Q);
// in a number cell X means delete; in free text it is just a letter, unless the whole value is selected in a set/reps/rest cell
const cell=t=>t.matches(".ce,.gm input,.tm")&&(t.inputMode==="numeric"||t.inputMode==="decimal"||t.type==="time"||t.selectionEnd-t.selectionStart>=t.value.length);
// a chosen row: arrows move the choice, Escape lets go
on("keydown",e=>{const t=e.target;if(!t.matches?.(Q+"[tabindex]"))return;const u=e.key==="ArrowUp";if(e.key==="Escape"){e.stopImmediatePropagation();t.blur();return root.dispatchEvent(new Event("letgo"))}if(!u&&e.key!=="ArrowDown")return;e.preventDefault();e.stopImmediatePropagation();const l=[...root.querySelectorAll(Q+"[tabindex]")];l[l.indexOf(t)+(u?-1:1)]?.focus()},true);
on("keydown",e=>{
 if(e.code!=="KeyX"&&!["Shift","Control","Alt","Meta"].includes(e.key))byMouse=moved=0;
 if(e.code!=="KeyX"||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.repeat||e.isComposing)return;
 const t=e.target,typing=t.matches("input:not([type=checkbox]),textarea,select,[contenteditable]");
 // right after adding a row the caret is still in the empty add field: once the mouse is moved onto a row, X means that row
 const on=typing&&t.value===""&&!row(t)&&moved?row(root.elementFromPoint(mx,my)):null;
 if(typing&&!on&&!cell(t))return;
 if(root.querySelector("#dlg:not([hidden]),#sh.on,#pal:not([hidden]),#mnl:not([hidden])"))return;
 const r=on||(typing||t.matches(Q))?on||row(t):byMouse?row(root.elementFromPoint(mx,my)):row(t);
 if(!r)return;
 e.preventDefault();e.stopImmediatePropagation();
 const[k,...a]=r.dataset.xDel.split("|"),same=()=>[...root.querySelectorAll(Q)].filter(x=>x.dataset.xDel.split("|")[1]===a[0]),i=same().indexOf(r),f=r.contains(t),at=f?[...r.querySelectorAll("input,button")].indexOf(t):-1;
 const b=document.createElement("button");b.hidden=true;b.setAttribute("data-"+k,a.join("|"));$("#app").append(b);b.click();b.remove();
 if(!f)return;const l=same(),n=l[Math.min(i,l.length-1)],o=n&&(t===r||n.matches("button")?n:n.querySelectorAll("input,button")[Math.max(0,at)]||n.querySelector("input,button"));o?.focus({preventScroll:true});o?.scrollIntoView({block:"nearest"});
},true)}
