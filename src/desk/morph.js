// redraw in place: only what changed is touched, so nothing on the screen reloads, jumps or loses focus
export const morph=(()=>{
const first=x=>(x.getAttribute("class")||"").split(/\s+/).find(c=>c&&!["on","open","go","fin"].includes(c))||"";
const same=(a,b)=>a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&(a.nodeType!==1||a.id===b.id&&(a.nodeName==="BUTTON"||first(a)===first(b))&&(a.getAttribute("data-k")===b.getAttribute("data-k"))&&(a.type===b.type||a.nodeName!=="INPUT"));
const patch=(a,b)=>{
 if(a.nodeType!==1){if(a.data!==b.data)a.data=b.data;return}
 for(const{name:n,value:v}of[...b.attributes])if(a.getAttribute(n)!==v)a.setAttribute(n,v);
 for(const{name:n}of[...a.attributes])if(!b.hasAttribute(n))a.removeAttribute(n);
 if(a.nodeName==="TEXTAREA"){if(a.value!==b.value)a.value=b.value;return}
 kids(a,b);
 if(a.nodeName==="SELECT"&&a.value!==b.value)a.value=b.value;
 if(a.nodeName==="INPUT"&&a.type!=="file"){const v=b.getAttribute("value")??"";if(a.value!==v){const f=a===a.getRootNode().activeElement,s=a.selectionStart;a.value=v;if(f)try{a.setSelectionRange(s,s)}catch(e){}}}
};
const kids=(a,b)=>{let x=a.firstChild;for(const y of[...b.childNodes]){
 if(x&&!same(x,y)&&y.nodeType===1){let z=x.nextSibling;while(z&&!same(z,y))z=z.nextSibling;if(z)while(x!==z){const n=x.nextSibling;x.remove();x=n}}
 if(x&&same(x,y)){patch(x,y);x=x.nextSibling}else a.insertBefore(y,x)}
 while(x){const n=x.nextSibling;x.remove();x=n}};
return(el,html)=>{const t=document.createElement("template");t.innerHTML=html;kids(el,t.content)}})();
