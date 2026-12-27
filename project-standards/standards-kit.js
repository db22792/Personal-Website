/* Daksh Project Standards Kit v1 (27 Dec 2026) — dependency-free.
   Adds where applicable: Ctrl+K palette, first-visit tour, hidden advanced
   options, draft autosave/restore, deep links, tooltips, bulk select bar,
   locale date/money, expiring signed screen link, device-only hash-chained
   audit trail. Never touches passwords/PIN/OTP fields or app data keys. */
(function(){
"use strict";
if(window.__dakshStandardsKit)return;window.__dakshStandardsKit=1;
var cs=document.currentScript,APP=(cs&&cs.dataset&&cs.dataset.app)||location.hostname;
var K="ds-kit:"+APP+":",RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(K+k);if(v===null)localStorage.removeItem(K+k);else localStorage.setItem(K+k,v)}catch(e){}}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
/* ---------- locale date/money ---------- */
var LOCALES={"en-IN":{cur:"INR",label:"India · ₹ · en-IN"},"hi-IN":{cur:"INR",label:"भारत · ₹ · hi-IN"},"en-GB":{cur:"GBP",label:"UK · £ · en-GB"},"en-US":{cur:"USD",label:"USA · $ · en-US"},"de-DE":{cur:"EUR",label:"Germany · € · de-DE"}};
var locale=ls("locale")||"en-IN";if(!LOCALES[locale])locale="en-IN";
window.DSFormat={
 money:function(n){try{return new Intl.NumberFormat(locale,{style:"currency",currency:LOCALES[locale].cur,maximumFractionDigits:2}).format(n)}catch(e){return "₹"+n}},
 date:function(d){try{return new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",year:"numeric"}).format(new Date(d))}catch(e){return String(d)}},
 locale:function(){return locale}};
function applyLocale(){document.querySelectorAll("[data-ds-money]").forEach(function(n){var v=parseFloat(n.dataset.dsMoney);if(!isNaN(v))n.textContent=DSFormat.money(v)});
 document.querySelectorAll("[data-ds-date]").forEach(function(n){if(n.dataset.dsDate)n.textContent=DSFormat.date(n.dataset.dsDate)})}
/* ---------- device-only tamper-evident audit trail ---------- */
function audit(action){try{var log=JSON.parse(ls("audit")||"[]"),prev=log.length?log[log.length-1].h:"0";
 var entry={t:new Date().toISOString(),a:String(action).slice(0,80),p:prev};var s=JSON.stringify(entry),h=0;
 for(var i=0;i<s.length;i++){h=((h<<5)-h+s.charCodeAt(i))|0}entry.h=(h>>>0).toString(16);
 log.push(entry);if(log.length>200)log=log.slice(-200);ls("audit",JSON.stringify(log))}catch(e){}}
window.DSAudit=audit;
/* ---------- expiring signed link (device key, screen link only) ---------- */
function sign(exp){var key=ls("linkkey");if(!key){key=Math.random().toString(36).slice(2)+Date.now().toString(36);ls("linkkey",key)}
 var s=key+"|"+location.pathname+"|"+exp,h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return(h>>>0).toString(16)}
function expiringLink(mins){var exp=Date.now()+mins*60000,u=new URL(location.href);
 u.searchParams.set("ds_exp",String(exp));u.searchParams.set("ds_sig",sign(exp));return u.toString()}
/* ---------- styles ---------- */
var css=".ds-kit{font-family:inherit}.ds-pill{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;background:#fff8ec;color:#2b2118;border:2px solid #2b2118;border-radius:999px;padding:7px 13px;font-size:13px;font-weight:700;box-shadow:3px 3px 0 #2b2118;cursor:pointer}.ds-pill:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #2b2118}"
+".ds-ov{position:fixed;inset:0;z-index:2147483001;background:rgba(30,18,40,.45);display:flex;align-items:flex-start;justify-content:center;padding:8vh 14px 14px}"
+".ds-card{background:#fff8ec;color:#2b2118;border:2px solid #2b2118;border-radius:16px;box-shadow:5px 5px 0 #2b2118;width:min(560px,100%);max-height:78vh;overflow:auto;padding:16px}"
+".ds-card h2{margin:0 0 6px;font-size:19px}.ds-card p{margin:4px 0 10px;font-size:14px;line-height:1.45}"
+".ds-in{width:100%;box-sizing:border-box;padding:11px 13px;border:2px solid #2b2118;border-radius:11px;font-size:16px;background:#fff;color:#2b2118}"
+".ds-item{display:block;width:100%;text-align:left;background:#fff;border:1.5px solid #e3d5bd;border-radius:11px;padding:10px 12px;margin-top:8px;font-size:14.5px;font-weight:600;color:#2b2118;cursor:pointer}"
+".ds-item:hover,.ds-item:focus{border-color:#7b2d5b;outline:none}.ds-btn{background:#7b2d5b;color:#fff;border:2px solid #2b2118;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer;font-size:14px}"
+".ds-btn2{background:#fff;color:#2b2118;border:2px solid #2b2118;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer;font-size:14px}"
+".ds-row{display:flex;gap:9px;flex-wrap:wrap;margin-top:12px;align-items:center}.ds-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(64px + env(safe-area-inset-bottom));z-index:2147483002;background:#2b2118;color:#fff8ec;padding:9px 16px;border-radius:999px;font-size:13.5px;font-weight:600;max-width:92vw;text-align:center}"
+".ds-tour{position:fixed;left:12px;right:12px;bottom:calc(58px + env(safe-area-inset-bottom));z-index:2147483000;margin:0 auto;max-width:520px}"
+".ds-bulk{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(58px + env(safe-area-inset-bottom));z-index:2147483000;background:#2b2118;color:#fff8ec;border-radius:999px;padding:7px 8px 7px 16px;display:flex;gap:8px;align-items:center;font-size:13.5px;font-weight:600}"
+".ds-bulk button{background:#fff8ec;color:#2b2118;border:0;border-radius:999px;padding:6px 12px;font-weight:700;cursor:pointer}"
+"@media(prefers-color-scheme:dark){.ds-card,.ds-pill{background:#241a2e;color:#f5ecdd;border-color:#f5ecdd;box-shadow:4px 4px 0 rgba(0,0,0,.55)}.ds-item,.ds-in,.ds-btn2{background:#2e2138;color:#f5ecdd}}"
+(RM?"":".ds-ov,.ds-tour{animation:dsin .18s ease}@keyframes dsin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}");
var st=el("style");st.textContent=css;document.head.appendChild(st);
function toast(msg){var t=el("div","ds-toast ds-kit",msg);document.body.appendChild(t);setTimeout(function(){t.remove()},3200)}
/* ---------- deep links + palette targets ---------- */
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)}
function targets(){var out=[],seen={};
 document.querySelectorAll("section[id],main[id],[data-screen][id],h1[id],h2[id],nav a[href^='#'],a[href^='#']").forEach(function(n){
  var id=n.id||(n.getAttribute("href")||"").slice(1);if(!id||seen[id])return;
  var label=(n.getAttribute("aria-label")||n.textContent||id).trim().replace(/\s+/g," ").slice(0,70);
  if(label.length<2)return;seen[id]=1;out.push({id:id,label:label})});
 document.querySelectorAll("section,article").forEach(function(n){if(n.id||out.length>60)return;
  var h=n.querySelector("h1,h2,h3");if(!h)return;var id="ds-"+slug(h.textContent);if(!id||seen[id])return;
  n.id=id;seen[id]=1;out.push({id:id,label:h.textContent.trim().slice(0,70)})});
 return out}
function goTo(id){var n=document.getElementById(id);if(!n)return false;
 history.replaceState(null,"","#"+id);n.scrollIntoView({behavior:RM?"auto":"smooth",block:"start"});
 if(!n.hasAttribute("tabindex"))n.setAttribute("tabindex","-1");return true}
/* ---------- command palette (Ctrl+K) ---------- */
var ov=null;
function closeOv(){if(ov){ov.remove();ov=null}}
function openPalette(){closeOv();ov=el("div","ds-ov ds-kit");var card=el("div","ds-card");
 card.setAttribute("role","dialog");card.setAttribute("aria-label","Command palette");
 card.appendChild(el("h2",null,"Quick jump · Ctrl+K"));
 var input=el("input","ds-in");input.type="search";input.placeholder="Search screens & actions…";input.setAttribute("aria-label","Search screens and actions");
 var list=el("div");card.appendChild(input);card.appendChild(list);ov.appendChild(card);document.body.appendChild(ov);
 var items=targets().map(function(t){return{label:t.label,run:function(){goTo(t.id)}}});
 items.push({label:"Advanced options (locale, drafts, audit log)",run:openAdvanced});
 items.push({label:"Replay onboarding tour",run:function(){ls("tour",null);showTour()}});
 items.push({label:"Copy expiring link to this screen (15 min)",run:copyExpiring});
 function render(q){list.innerHTML="";var shown=0;
  items.forEach(function(it){if(q&&it.label.toLowerCase().indexOf(q.toLowerCase())<0)return;if(shown>=30)return;shown++;
   var b=el("button","ds-item",it.label);b.onclick=function(){closeOv();it.run()};list.appendChild(b)});
  if(!shown)list.appendChild(el("p",null,"Kuch nahi mila — try another word."))}
 render("");input.addEventListener("input",function(){render(input.value.trim())});
 input.addEventListener("keydown",function(e){if(e.key==="Enter"){var f=list.querySelector(".ds-item");if(f)f.click()}});
 ov.addEventListener("click",function(e){if(e.target===ov)closeOv()});input.focus();audit("palette-open")}
function copyExpiring(){var link=expiringLink(15);audit("expiring-link-created");
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(function(){toast("Expiring link copied · 15 min valid")},function(){toast(link)});
 else toast(link)}
/* ---------- advanced options (hidden until opened) ---------- */
function openAdvanced(){closeOv();ov=el("div","ds-ov ds-kit");var card=el("div","ds-card");
 card.setAttribute("role","dialog");card.setAttribute("aria-label","Advanced options");
 card.appendChild(el("h2",null,"Advanced options"));
 card.appendChild(el("p",null,"Dates & money by country:"));
 var sel=el("select","ds-in");Object.keys(LOCALES).forEach(function(k){var o=el("option",null,LOCALES[k].label);o.value=k;if(k===locale)o.selected=true;sel.appendChild(o)});
 sel.onchange=function(){locale=sel.value;ls("locale",locale);applyLocale();toast(DSFormat.money(1234.5)+" · "+DSFormat.date(Date.now()));audit("locale:"+locale)};
 card.appendChild(sel);
 var row=el("div","ds-row");
 var b1=el("button","ds-btn2","Clear saved drafts");b1.onclick=function(){clearDrafts();toast("Drafts cleared")};
 var b2=el("button","ds-btn2","Copy expiring link (15 min)");b2.onclick=copyExpiring;
 var b3=el("button","ds-btn","Done");b3.onclick=closeOv;row.appendChild(b1);row.appendChild(b2);row.appendChild(b3);card.appendChild(row);
 var log=[];try{log=JSON.parse(ls("audit")||"[]")}catch(e){}
 card.appendChild(el("p",null,"Audit trail (this device only, tamper-evident hash chain): "+log.length+" entries"));
 var pre=el("pre");pre.style.cssText="font-size:11px;white-space:pre-wrap;max-height:150px;overflow:auto";
 pre.textContent=log.slice(-8).map(function(e){return e.t.slice(0,19)+" · "+e.a+" · #"+e.h}).join("\n")||"No entries yet.";
 card.appendChild(pre);ov.appendChild(card);document.body.appendChild(ov);
 ov.addEventListener("click",function(e){if(e.target===ov)closeOv()});audit("advanced-open")}
/* ---------- onboarding tour (skippable, first visit) ---------- */
function showTour(){if(ls("tour")==="done")return;
 var steps=[["Welcome! 👋","Ye app ready hai. Neeche wala Quick jump button ya Ctrl+K dabao — kisi bhi screen par seedha pahuncho."],
 ["Drafts auto-save hote hain","Form bharte hue page band ho jaye toh bhi draft isi device par save rehta hai, wapas kholne par mil jayega."],
 ["Advanced options chhupa hai","Ctrl+K → Advanced options mein country ke hisaab se date/money, drafts aur audit log milenge."]];
 var i=0,box=el("div","ds-card ds-tour ds-kit");box.setAttribute("role","dialog");box.setAttribute("aria-label","Onboarding tour");
 function draw(){box.innerHTML="";box.appendChild(el("h2",null,steps[i][0]));box.appendChild(el("p",null,steps[i][1]));
  var row=el("div","ds-row");var skip=el("button","ds-btn2","Skip tour");
  skip.onclick=function(){ls("tour","done");box.remove();audit("tour-skipped")};
  var next=el("button","ds-btn",i<steps.length-1?"Next ("+(i+1)+"/"+steps.length+")":"Start karo");
  next.onclick=function(){i++;if(i>=steps.length){ls("tour","done");box.remove();audit("tour-done")}else draw()};
  row.appendChild(skip);row.appendChild(next);box.appendChild(row)}
 draw();document.body.appendChild(box)}
/* ---------- draft autosave/restore (never password/PIN/OTP) ---------- */
function fieldKey(f){var id=f.id||f.name;if(!id)return null;
 if(/pass|pin|otp|secret|token|aadhaar|card|cvv/i.test(id))return null;
 if(f.type==="password"||f.type==="hidden"||f.type==="file"||f.type==="search")return null;
 return "draft:"+location.pathname+"#"+id}
var restored=0;
function initDrafts(){document.querySelectorAll("input,textarea,select").forEach(function(f){
 var k=fieldKey(f);if(!k)return;var saved=ls(k);
 if(saved!=null&&saved!==""&&!f.value){if(f.type==="checkbox")f.checked=saved==="1";else f.value=saved;
  f.dispatchEvent(new Event("input",{bubbles:true}));restored++}
 var timer=null;f.addEventListener("input",function(){clearTimeout(timer);timer=setTimeout(function(){
  ls(k,f.type==="checkbox"?(f.checked?"1":""):f.value)},350)});
 f.addEventListener("change",function(){ls(k,f.type==="checkbox"?(f.checked?"1":""):f.value)})});
 if(restored)toast("Draft restored · "+restored+" field"+(restored>1?"s":""))}
function clearDrafts(){try{Object.keys(localStorage).forEach(function(k){if(k.indexOf(K+"draft:")===0)localStorage.removeItem(k)})}catch(e){}audit("drafts-cleared")}
/* ---------- tooltips ---------- */
function initTooltips(){document.querySelectorAll("button,a,[role='button']").forEach(function(n){
 if(n.title)return;var label=(n.getAttribute("aria-label")||n.textContent||"").trim().replace(/\s+/g," ");
 if(label&&label.length<=60)n.title=label;
 if(!n.getAttribute("aria-label")&&label.length<=2&&n.title)n.setAttribute("aria-label",n.title)})}
/* ---------- bulk actions (only where real checkboxes exist) ---------- */
function initBulk(){var bar=null;
 document.addEventListener("change",function(e){if(!e.target||e.target.type!=="checkbox")return;
  var boxes=[].slice.call(document.querySelectorAll("input[type='checkbox']")).filter(function(b){return b.offsetParent!==null});
  var checked=boxes.filter(function(b){return b.checked});
  if(checked.length<2){if(bar){bar.remove();bar=null}return}
  if(!bar){bar=el("div","ds-bulk ds-kit");document.body.appendChild(bar)}
  bar.innerHTML="";bar.appendChild(el("span",null,checked.length+" selected"));
  var all=el("button",null,"Select all");all.onclick=function(){boxes.forEach(function(b){if(!b.checked){b.checked=true;b.dispatchEvent(new Event("change",{bubbles:true}))}});audit("bulk-select-all")};
  var none=el("button",null,"Clear");none.onclick=function(){boxes.forEach(function(b){if(b.checked){b.checked=false;b.dispatchEvent(new Event("change",{bubbles:true}))}});audit("bulk-clear")};
  bar.appendChild(all);bar.appendChild(none)})}
/* ---------- audit admin-ish clicks + boot ---------- */
document.addEventListener("click",function(e){var n=e.target.closest?e.target.closest("button,a"):null;if(!n)return;
 var t=(n.textContent||"").trim();if(/\b(admin|delete|remove|pin)\b/i.test(t))audit("click:"+t.slice(0,40))},true);
document.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==="k"){e.preventDefault();openPalette()}
 if(e.key==="Escape")closeOv()});
function boot(){var pill=el("button","ds-pill ds-kit","⌕ Quick jump · Ctrl+K");
 pill.title="Open command palette (Ctrl+K)";pill.setAttribute("aria-label","Open command palette");
 pill.onclick=openPalette;document.body.appendChild(pill);
 initDrafts();initTooltips();initBulk();applyLocale();
 var q=new URLSearchParams(location.search);
 if(q.get("ds_exp")){var exp=+q.get("ds_exp");
  if(Date.now()>exp)toast("Ye link expire ho gaya hai.");
  else if(q.get("ds_sig")!==sign(exp))toast("Link verify nahi hua — normal screen khul rahi hai.")}
 if(location.hash.length>1){var id=decodeURIComponent(location.hash.slice(1));
  setTimeout(function(){goTo(id)},350)}
 setTimeout(showTour,900)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
