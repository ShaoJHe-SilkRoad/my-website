/* Drug cards: the screens. Shared by the public page and the locked one, so it holds no drug facts.
   Facts come from drugs.js (window.DRUG_CARDS), search from search.js, and the Y-site pairs, where there are any, from ysite.js. */
{
const DATA=window.DRUG_CARDS,D=DATA.drugs,Q=DATA.quick,Y=window.YSITE,find=window.DrugSearch(DATA),$=i=>document.getElementById(i),q=$('q'),clr=$('clr'),msg=$('msg'),out=$('out'),dock=$('dock');
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const id=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const ul=a=>a&&a.length?'<ul>'+a.map(x=>'<li>'+num(x)+'</li>').join('')+'</ul>':'';
/* cards without a quick entry are drawn from their study fields */
const quick=d=>Q[d.n]||{u:d.p,m:[],l:d.ln?'Peripheral: '+d.ln[0]+' Central: '+d.ln[1]:'',n:d.ln&&d.ln[2]?d.ln[2].replace(/\.$/,''):'',r:(d.ti?d.ti.split(' · '):d.dz||[]).map(x=>['',x]),c:d.mo,w:d.se,f:d.an};
const at=()=>location.hash.slice(1),inY=()=>!!Y&&at()==='ysite';

/* this device only: the last drugs opened */
let recent=[];try{recent=JSON.parse(localStorage.getItem('dc-recent'))||[]}catch(e){}
const seen=d=>{recent=[d.n,...recent.filter(n=>n!==d.n)].slice(0,6);try{localStorage.setItem('dc-recent',JSON.stringify(recent))}catch(e){}};

/* a number never parts from its unit at the end of a line */
const num=t=>esc(t).replace(/(\d%?) (?=(?:mcg|mg|g|kg|mL|L|mmol|mEq|units?|h|min|sec|s|days?|weeks?|months?|IU|mm|cm|cmH2O|J)\b)/g,'$1\u00a0').replace(/(\d)–(?=\d)/g,'$1\u2060–\u2060').replace(/(\d[\d.,]*\u00a0(?:mg|mcg|g|units|mmol)\/[\d.,]*) (?=\w)/g,'$1\u00a0');
/* the card */
function card(d){const k=quick(d),fl=d.fl,g=k.g||[];
  const runs=!k.r.length?'':'<div class="dose'+(g.length?'':' last')+'">'+(k.r.some(x=>x[0])?'<dl style="margin:0">'+k.r.map(x=>'<div><dt>'+num(x[0])+'</dt><dd>'+num(x[1])+'</dd></div>').join('')+'</dl>':ul(k.r.map(x=>x[1])))+'</div>';
  const body=x=>'<div class="b">'+(g.length<3?'<h3>'+num(x[0])+'</h3>':'')+x[1].map(t=>'<p>'+num(t)+'</p>').join('')+(x[2]?'<small>Pump: '+num(x[2])+'</small>':'')+'</div>';
  /* three or more uses: open only the one you are giving, so two doses are never side by side */
  const uses=!g.length?'':'<div class="ind last">'+(g.length<3?g.map(x=>'<div class="one">'+body(x)+'</div>').join(''):'<p class="pick">Tap the one that fits your patient</p>'+g.map(x=>'<details name="use"><summary>'+num(x[0])+'</summary>'+body(x)+'</details>').join(''))+'</div>';
  const bad=[d.h?'High alert':'',...(k.al||[]),k.dc?'Independent double check: '+k.dc:''].filter(Boolean);
  return '<article class="c"><div class="hd"><h1>'+num(d.n)+'</h1>'+(d.b?'<p class="br">'+num(d.b)+'</p>':'')+'<p class="use">'+num(k.u)+'</p>'
  +(bad.length?'<p class="al">'+bad.map(b=>'<span>'+num(b)+'</span>').join('')+'</p>':'')+(k.pm?'<p class="pm"><b>Pump:</b> '+num(k.pm)+'</p>':'')+'</div>'
  +(k.x&&k.x.length?'<div class="stop">'+ul(k.x)+'</div>':'')
  +'<section class="s" style="--k:var(--prep)"><h2>Prep and give</h2>'+ul(k.m)+(k.l?'<p class="ln"><b>Line:</b> '+num(k.l)+'</p>':'')
  +(fl||yHas.has(d.n)?'<div class="fl"><b>Y-site:</b>'+(fl?['NS','D5W','LR']:[]).map(f=>'<span class="'+(fl[f]===null?'':fl[f]?'y':'x')+'">'+f+(fl[f]===null?' not listed':fl[f]?' ✓':' ✕')+'</span>').join('')+(yHas.has(d.n)?'<button data-ystart="'+esc(d.n)+'">Check a drug</button>':'')+'</div>':'')
  +(k.n?'<p class="ln"><b>Never with:</b> '+num(k.n)+'</p>':'')+runs+uses+'</section>'
  +'<section class="s" style="--k:var(--ok)"><h2>Check after</h2>'+ul(k.c)+(k.w&&k.w.length?'<p class="ln"><b>Trouble:</b> '+k.w.map(esc).join(' · ')+'</p>':'')+(k.f?'<p class="ln"><b>Antidote or fix:</b> '+num(k.f)+'</p>':'')+(d.x?'<button class="go" data-go="antiemetics">Compare nausea drugs</button>':'')+'</section>'
  +'<p class="src">'+(d.src?'<b>Hospital policy:</b> '+num(d.src):DATA.general?'General standard. Follow your hospital’s policy.':'<b>General standard.</b> No hospital monograph loaded: check policy.')+'</p></article>'}

/* the list */
const GROUPS=[['BP',['Vasopressor','Inotrope','BP lowering']],['Rhythm',['Heart rhythm']],['Sedation and pain',['Sedation & analgesia','Paralytic']],['Neuro and psych',['Neuro','Psych']],['Electrolytes and fluids',['Electrolyte IV','Metabolic & nutrition']],['Infection',['Anti-infective']],['Clots',['Anticoagulant','Thrombolytic']],['Nausea and GI',['GI & antiemetic']]];
const inGroup=c=>(GROUPS.find(g=>g[1].includes(c))||['Other'])[0],AZ=[...D].sort((a,b)=>a.n.localeCompare(b.n));
let group='';
const tile=(d,use)=>'<button class="t" data-go="'+id(d.n)+'">'+esc(d.n)+(use?'<span>'+esc((d.b?d.b+' · ':'')+quick(d).u)+'</span>':d.b?'<span>'+esc(d.b)+'</span>':'')+'</button>';
const chips=()=>'<div class="chips" role="group" aria-label="Show">'+['',...GROUPS.map(g=>g[0]),'Other'].filter(g=>!g||D.some(d=>inGroup(d.c)===g)).map(g=>'<button data-group="'+esc(g)+'" aria-pressed="'+(g===group)+'">'+(g?esc(g):'All A–Z')+'</button>').join('')+'</div>';
const nausea='<button class="t" data-go="antiemetics">Nausea: which drug?<span>3 compared</span></button>';
const list=()=>AZ.filter(d=>!group||inGroup(d.c)===group).map(d=>tile(d)).join('')+(!group||group==='Nausea and GI'?nausea:'');
function home(){const r=recent.map(n=>D.find(d=>d.n===n)).filter(Boolean);
  return (r.length?'<h2 class="g">Recent</h2><div class="tiles">'+r.map(d=>tile(d)).join('')+'</div><h2 class="g">All drugs</h2>':'')+chips()+'<div class="tiles" id="all">'+list()+'</div><p class="foot">'+(DATA.general?'Nursing study reference, not medical advice. Adult doses, general standard. Your hospital’s policy, order set and pump library come first.':'Adult doses. Hospital policy, order set and pump library come first.')+(location.pathname.startsWith('/drug-cards/')?' <a href="/">shaotinghe.com</a>':'')+'</p>'}

/* nausea drugs side by side */
const A=[['Metoclopramide','Slow stomach, feeding intolerance','Restlessness, EPS','Past tardive dyskinesia, bowel obstruction, epilepsy, Parkinson’s',DATA.anti[0],DATA.anti[1]],['Ondansetron (Zofran)',...DATA.ond||['Chemo, post-op, general','Long QT, constipation, headache','Long QT, low K or Mg','4–8 mg IV/PO q8h (general standard)','Correct K and Mg, ECG']],['Dimenhydrinate (Gravol)',...DATA.gravol]];
const AH=['Best for','Main risk','Avoid','Dose','Fix'];
const anti=()=>'<article class="c cmp"><div class="hd"><h1>Nausea: which drug?</h1></div>'+A.map(a=>'<section class="s"><h2>'+esc(a[0])+'</h2><dl>'+a.slice(1).map((x,i)=>'<dt>'+AH[i]+'</dt><dd>'+esc(x)+'</dd>').join('')+'</dl></section>').join('')+'</article>';

/* Y-site check: pick two or more and every pair is judged; the search box filters the picker. A pair with no source is unknown, never compatible. */
let yHas=new Set,yFind,picks=[];
if(Y){const fluid=Y.fluids.map(n=>({n,b:'',names:Y.fluidAka[n]})),extra=Y.extras.map(e=>({n:e[0],b:e[1],names:e[2]})),more=[...fluid,...extra];
  const items=[...D.filter(d=>Y.drugs.includes(d.n)),...more.map(x=>({n:x.n,b:x.b,c:'',cl:'',p:'',an:'',se:[],te:[],mo:[]}))];
  yHas=new Set(items.map(d=>d.n));
  yFind=window.DrugSearch({drugs:items,aka:Object.assign({},DATA.aka,Object.fromEntries(more.map(x=>[x.n,{names:x.names}]))),missing:[...DATA.missing.filter(m=>!m.names.some(n=>/^(insulin|valproate)$/i.test(n)||extra.some(x=>x.n.toLowerCase()===n.toLowerCase()))),{n:'Lantus or NovoRapid insulin',names:['Lantus','Novorapid','glargine','aspart']}]})}
const VD={n:'✕ Do not run together',u:'? Unknown: do not run together',d:'? Sources disagree: do not run together',p:'! Call pharmacy first',c:'! Compatible only within this limit',y:'✓ Listed as compatible'};
const pick=n=>'<button class="t" data-pick="'+esc(n)+'" aria-pressed="'+picks.includes(n)+'">'+esc(n)+'</button>';
function yview(){const s=q.value.trim();clr.hidden=!s;let names=null,note='';
  if(s){const r=yFind(s),ok=r.kind==='name'||r.kind==='typo';names=ok&&!r.missing?r.hits.map(h=>h.d.n):[];
    if(r.missing)note='<b>'+esc(r.missing.n)+' isn’t in this checker.</b> Ask pharmacy.';else if(!ok)note='“'+esc(s)+'” isn’t in this checker. Ask pharmacy.';else if(r.kind==='typo')note='Closest spelling to “'+esc(s)+'”. <b>Check the name.</b>'}
  say(note);
  const grid=a=>'<div class="tiles">'+a.map(pick).join('')+'</div>',chosen=picks.length?'<div class="picked">'+picks.map(n=>'<button data-pick="'+esc(n)+'" aria-label="Remove '+esc(n)+'">'+esc(n)+'</button>').join('')+'</div>':'';
  out.innerHTML='<div class="y">'+(s?grid(names)+(chosen?'<h2 class="g">Picked</h2>'+chosen:''):'<h1>Can these run together?</h1>'+chosen
   +(picks.length<2?'<p class="hint">'+(picks.length?'Add one more drug or fluid.':'Pick two or more drugs or fluids.')+'</p>':'<div role="status">'+Y.check(picks).map(r=>'<section class="pr '+r.v+'"><p class="vd">'+VD[r.v]+'</p><h2>'+esc(r.a)+' + '+esc(r.b)+'</h2>'+(r.t?'<p>'+esc(r.t)+'</p>':'')+(r.s?'<small>'+esc(r.s)+'</small>':'')+'</section>').join('')+'</div><button class="go" data-yclear>Start over</button>')
   +'<h2 class="g">Drugs</h2>'+grid([...Y.drugs].sort((a,b)=>a.localeCompare(b)))+'<h2 class="g">IV fluids</h2>'+grid(Y.fluids)+'<h2 class="g">Other drugs (no card)</h2>'+grid(Y.extras.map(e=>e[0])))
   +'<p class="foot">'+esc(Y.note)+'</p></div>'}

/* search */
let last='',homeY=0;
const say=h=>{msg.innerHTML=h||'';msg.hidden=!h};
const toTop=()=>{const y=$('top').getBoundingClientRect().top+scrollY;if(scrollY>y)scrollTo(0,y)};
const tabs=()=>{const now=inY()?'ysite':!at()&&!q.value.trim()?'':null;for(const b of dock.querySelectorAll('[data-tab]'))if(b.dataset.tab===now)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')};
function search(){
  if(inY()){yview();return}
  const s=q.value.trim();clr.hidden=!s&&!at();
  if(!s){out.innerHTML=home();say('');return}
  const r=find(s);if(s.length<2&&!r.missing&&r.kind!=='name'){out.innerHTML=home();say('');return}
  const w='“'+esc(s)+'”',hits=r.hits.map(h=>h.d);let rows=hits,note='';
  if(r.missing){rows=r.also.map(h=>h.d);const known=r.missing.href?' See <a href="#antiemetics">nausea drugs</a>.':'';
    note=(r.missTypo?w+' looks like <b>'+esc(r.missing.n)+'</b>. ':'')+'<b>No card for '+esc(r.missing.n)+'.</b>'+((r.maybe||[]).length?' Nor for '+r.maybe.map(m=>esc(m.n)).join(', ')+'.':'')+known+(rows.length?' It is mentioned on:':'')}
  else if(!hits.length)note=s.length<2?'':'Nothing for '+w+'. Try a brand name or its use.';
  else if(r.kind==='typo')note='Closest spelling to '+w+'. <b>Check the name.</b>'+((r.maybe||[]).length?' Or '+r.maybe.map(m=>'<b>'+esc(m.n)+'</b>').join(' or ')+' (no card)?':'');
  else if(r.kind==='mention')note='Mentioned on:';
  else if(r.kind==='name'&&(r.guess||(r.beside||[]).length))note='Starts with '+w+', or is spelled close to it. <b>Check the name.</b>'+((r.beside||[]).length?' No card for '+r.beside.slice(0,4).map(m=>'<b>'+esc(m.n)+'</b>').join(', ')+'.':'');
  else if((r.maybe||[]).length)note='Also matches '+w+', but no card: '+r.maybe.map(m=>'<b>'+esc(m.n)+'</b>').join(', ')+'.';
  say(note);
  if(!r.missing&&hits.length===1&&r.kind!=='mention'&&r.kind!=='typo'&&!r.guess&&!(r.beside||[]).length&&!(r.kind==='name'&&(r.maybe||[]).length)){out.innerHTML=card(hits[0]);return hits[0]}
  if(s.length<2&&!rows.length)out.innerHTML=home();
  else out.innerHTML='<div class="rows">'+rows.map(d=>tile(d,1)).join('')+'</div>';
}
function route(){q.placeholder=inY()?'Add a drug':'Search drugs';const h=at();
  if(inY()){q.value='';yview();toTop()}
  else{const d=D.find(x=>id(x.n)===h);
    if(d||h==='antiemetics'){q.value=d?d.n:'';clr.hidden=false;say('');if(d)seen(d);out.innerHTML=d?card(d):anti();toTop()}
    else{q.value=last;search();if(homeY)scrollTo(0,homeY);homeY=0}}
  tabs()}
const go=h=>{q.blur();if(h){if(!at())homeY=scrollY;if(at()===h)route();else location.hash=h}
  else{q.value=last='';homeY=0;if(at())try{history.pushState(null,'',location.pathname+location.search)}catch(e){location.hash=''}route();toTop()}};

q.addEventListener('input',()=>{if(inY()){yview();toTop();return}last=q.value;if(at()){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}search();tabs();toTop()});
q.addEventListener('focus',()=>{if(q.value)q.select()});
/* leaving the box on a card that typing opened counts as having used it */
q.addEventListener('blur',()=>{if(at()||!q.value.trim())return;const h=out.querySelector('.c h1'),d=h&&D.find(x=>x.n===h.textContent);if(d)seen(d)});
q.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q.blur();if(inY())return;const f=out.querySelectorAll('.rows .t'),r=find(q.value);if(f.length===1&&r.kind!=='mention'&&r.kind!=='typo'&&!r.guess&&!r.missing)f[0].click();toTop()}if(e.key==='Escape')go('')});
/* scrolling the result puts the keyboard away */
document.addEventListener('touchmove',()=>{if(document.activeElement===q)q.blur()},{passive:true});
clr.addEventListener('mousedown',e=>e.preventDefault());clr.addEventListener('click',()=>{if(inY()){q.value='';yview()}else go('');q.focus()});
dock.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;go(b.dataset.tab);scrollTo(0,0)});
out.addEventListener('click',e=>{const p=e.target.closest('[data-pick]'),st=e.target.closest('[data-ystart]'),gr=e.target.closest('[data-group]');
  if(gr){group=gr.dataset.group;for(const b of out.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',b===gr);$('all').innerHTML=list();return}
  if(p){const n=p.dataset.pick;picks=picks.includes(n)?picks.filter(x=>x!==n):[...picks,n];q.value='';q.blur();yview();toTop();return}
  if(st){picks=[st.dataset.ystart];go('ysite');return}if(e.target.closest('[data-yclear]')){picks=[];yview();toTop();return}
  const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
addEventListener('hashchange',route);
document.addEventListener('keydown',e=>{if(e.key==='/'&&e.target!==q&&!e.ctrlKey&&!e.metaKey){e.preventDefault();q.focus()}});
route();

/* weak or no signal: sw.js keeps the last copy; say so when that is what is on screen */
const off=$('off'),net=()=>{off.hidden=navigator.onLine&&!window.DC_SAVED};addEventListener('online',net);addEventListener('offline',net);net();
if(location.pathname.startsWith('/drug-cards/')&&'serviceWorker'in navigator)navigator.serviceWorker.register('/drug-cards/sw.js').catch(()=>{});
/* phone keyboard: Safari lays it over the page and slides the page up, so lift the bar by what is covered and keep the results in view.
   Measured only while typing, because iOS 26 can report leftovers after the keyboard closes. */
const V=window.visualViewport,root=document.documentElement,kb=()=>{const on=document.activeElement===q;root.classList.toggle('typing',on);
  const use=on&&V&&V.scale<1.05,gap=use?innerHeight-V.height-V.offsetTop:0;
  root.style.setProperty('--kb',(gap>80?Math.round(gap):0)+'px');root.style.setProperty('--vt',(use?Math.max(0,Math.round(V.offsetTop)):0)+'px')};
q.addEventListener('focus',kb);q.addEventListener('blur',kb);if(V){V.addEventListener('resize',kb);V.addEventListener('scroll',kb)}
}
