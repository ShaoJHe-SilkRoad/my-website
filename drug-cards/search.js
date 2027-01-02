/* Typo-tolerant drug search. No dependencies; runs in the page and in Node (scripts/check-drug-search.cjs).
   DrugSearch(data)(query) -> {hits:[{d,score,kind,why}], also:[{d}], missing, kind}
   kind: name (exact or start of a name/brand), typo (close spelling), about (description), mention (word on the card). */
(function(root){
const STOP=new Set('a an and are as at be by can do does drug drugs for from give given i in is it its like looks me med medication medicine meds my of on or pill pills some something stuff that the thing this to use used using what whats when which with fuck wtf patient pt'.split(' '));
/* everyday words -> words the cards use */
const SYN={puke:['vomiting','nausea'],puking:['vomiting','nausea'],throw:['vomiting'],barf:['vomiting'],sick:['nausea'],queasy:['nausea'],poop:['diarrhea','stool','constipation'],diarrhoea:['diarrhea'],runs:['diarrhea'],bp:['pressure','hypotension'],pressor:['vasopressor'],seizures:['seizure'],convulsion:['seizure'],epilepsy:['seizure','anticonvulsant'],epileptic:['seizure','anticonvulsant'],sugar:['glucose','antidiabetic'],diabetic:['antidiabetic','diabetes'],clot:['clots','anticoagulant'],clots:['anticoagulant'],heartburn:['gerd'],reflux:['gerd'],ulcer:['ulcers','gerd'],sleepy:['sedation','sedative'],sleep:['insomnia','sedative','sedation'],knock:['sedative'],calm:['sedative','anxiety'],anxious:['anxiety'],depressed:['depression','antidepressant'],sad:['depression','antidepressant'],hungry:['appetite'],painkiller:['analgesic','pain'],narcotic:['opioid'],opiate:['opioid'],opioids:['opioid'],benzos:['benzo','benzodiazepine'],antinausea:['antiemetic'],shaky:['tremor'],kidney:['kidney','renal'],slow:['slow','bradycardia'],arrest:['arrest'],reversal:['antidote'],reverse:['antidote'],eyedrop:['eye'],eyedrops:['eye'],lytes:['electrolyte'],electrolytes:['electrolyte'],vit:['vitamin'],tylenol:['tylenol','acetaminophen'],apap:['apap','acetaminophen'],paracetamol:['acetaminophen']};
const CJK=/[\u3400-\u9fff]/;
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'').replace(/([a-z0-9])\+/g,'$1 ').replace(/[^a-z0-9.%\u3400-\u9fff]+/g,' ').replace(/\.(?!\d)/g,' ').trim();
const words=s=>norm(s).split(/\s+/).filter(Boolean);
/* how it sounds: fentanil = fentanyl, kepra = keppra, zofran = sofran */
const sound=s=>s.replace(/ph/g,'f').replace(/ck|qu|q|c(?![eiyh])|x/g,'k').replace(/c(?=[eiy])|z/g,'s').replace(/y/g,'i').replace(/th/g,'t').replace(/(.)\1+/g,'$1').replace(/[aeiou]+/g,'a').replace(/h/g,'');
function dist(a,b,max){ /* edit distance; swapped neighbours count once */
  if(Math.abs(a.length-b.length)>max)return max+1;
  let p2=null,p=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const c=[i];let lo=i;
    for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v;if(v<lo)lo=v}
    if(lo>max)return max+1;p2=p;p=c}
  return p[b.length]}
const room=n=>n<4?0:n<6?1:n<9?2:3;
/* 1 exact … 0 none; second value is true when it only matched by spelling */
function near(q,t,fuzzy){
  if(q===t)return[1,false];
  if(q.length>=2&&t.startsWith(q))return[.8+.15*q.length/t.length,false];
  if(!fuzzy||q.length<4||/\d/.test(q))return[0,false];
  const m=room(Math.min(q.length,t.length)),d=dist(q,t,m);
  if(d<=m&&(q[0]===t[0]||d===1||sound(q)[0]===sound(t)[0]))return[.8-.1*d,true];
  if(q.length>=5&&t.length>=4&&sound(q)===sound(t))return[.62,true];
  if(q.length>=5&&t.length>q.length+1){const k=room(q.length)>1?Math.min(2,room(q.length)-1):1;
    if(q[0]===t[0]&&dist(q,t.slice(0,q.length),k)<=k)return[.5,true]}
  return[0,false]}

function DrugSearch(data){
  const docs=data.drugs.map(d=>{const aka=data.aka[d.n]||{};
    return{d,names:[d.n,...String(d.b).split(/[,()]| \+ /),...(aka.names||[])].map(norm).filter(x=>x&&!/^[\d.%]+$/.test(x)),
      about:[...(aka.about||[]),d.c,d.cl].map(norm),
      body:norm([d.p,d.an,d.ti||'',d.k||'',...(d.ln||[]),...(d.dz||[]),...(d.gi||[]),...(d.xs||[]),JSON.stringify((data.quick||{})[d.n]||'').replace(/"[a-z]+":/g,' '),...d.se,...d.te,...d.mo].join(' '))}});
  const gone=(data.missing||[]).map(m=>({m,names:m.names.map(norm)}));
  for(const x of docs){x.nw=[...new Set(x.names.flatMap(n=>n.split(' ')))];x.aw=[...new Set(x.about.flatMap(n=>n.split(' ')))].filter(w=>!STOP.has(w));x.bw=new Set(x.body.split(' '))}
  const vocab=[...new Set(docs.flatMap(x=>[...x.aw,...x.bw]))].filter(w=>w.length>4);
  const byName=(q,toks,x)=>{ /* whole query against whole names, then word by word */
    let best=[0,false],label='';const flat=q.replace(/ /g,'');
    for(const n of x.names){for(const[a,b]of[[q,n],[flat,n.replace(/ /g,'')]]){const r=near(a,b,true);if(r[0]>best[0]){best=r;label=n}}}
    if(toks.length>1||x.nw){const ws=x.nw||[...new Set(x.names.flatMap(n=>n.split(' ')))];let sum=0,ty=false,all=true;
      for(const t of toks){let b=[0,false];for(const w of ws){const r=near(t,w,true);if(r[0]>b[0])b=r}if(!b[0]){all=false;break}sum+=b[0];ty=ty||b[1]}
      if(all&&toks.length&&sum/toks.length*.97>best[0]){best=[sum/toks.length*.97,ty];label=''}}
    return{s:best[0],typo:best[1],label}};
  return function(raw){
    const q=norm(raw).replace(/\b(cant|cannot|no|not|unable to) (poop|poo|stool)\b|\bconstipated\b/g,'constipation'),none={hits:[],also:[],missing:null,kind:'none'};if(!q)return none;
    if(CJK.test(q)){const k=q.replace(/\s/g,''),hits=[];
      for(const x of docs){let s=0;for(const[list,w]of[[x.names,1],[x.about,.7]])for(const a of list)if(CJK.test(a)){const b=a.replace(/\s/g,'');if(b===k)s=Math.max(s,w);else if(k.length>1&&b.includes(k)||b.length>1&&k.includes(b))s=Math.max(s,w*.85)}
        if(s)hits.push({d:x.d,score:s,kind:s>.7?'name':'about',why:''})}
      hits.sort((a,b)=>b.score-a.score);
      /* a whole name wins: 肾上腺素 (epinephrine) is inside 去甲肾上腺素 (norepinephrine) but is a different drug */
      const whole=hits.filter(h=>h.score===1),g=gone.find(g=>g.names.some(a=>a.replace(/\s/g,'')===k));
      if(whole.length)return{hits:whole,also:[],missing:null,kind:'name'};if(g)return{...none,missing:g.m};
      return{hits,also:[],missing:null,kind:hits[0]?hits[0].kind:'none'}}
    const all=q.split(' ');let toks=all.filter(w=>!STOP.has(w));if(!toks.length||docs.some(x=>x.names.includes(q)||x.about.includes(q)))toks=all;
    const key=toks.join(' ');
    const named=docs.map(x=>({x,...byName(key,toks,x)}));
    let miss=null,ms=0,mt=false;const gs=gone.map(g=>({m:g.m,...byName(key,toks,g)}));
    /* the first four to six letters with one slip in them (dopm, benzr, valiu): offer every drug that starts that way, unless it is a word the cards use */
    const known=SYN[key]||docs.some(x=>x.bw.has(key)||x.aw.some(w=>w.startsWith(key)));
    const short=toks.length===1&&/^[a-z]{4,6}$/.test(key)&&!known&&![...named,...gs].some(n=>n.s>=.45&&!n.typo);
    if(short){const stub=ws=>ws.some(w=>w.length>=key.length&&[-1,0,1].some(k=>dist(key,w.slice(0,key.length+k),1)<=1));
      for(const n of named)if(n.s<.5&&stub(n.x.nw)){n.s=n.x.nw.some(w=>w[0]===key[0]&&stub([w]))?.5:.46;n.typo=true;n.label=''}
      for(const g of gs)if(g.s<.5&&stub(g.m.names.flatMap(n=>norm(n).split(' ')))){g.s=.46;g.typo=true}}
    let top=Math.max(...named.map(n=>n.s));for(const r of gs)if(r.s>ms){ms=r.s;miss=r.m;mt=r.typo}
    const best=Math.max(ms,top),others=pick=>gs.filter(r=>r.typo&&r.s>=.45&&r.s>=best-(short?.35:.16)&&r.m!==pick).sort((a,b)=>b.s-a.s).slice(0,2).map(r=>r.m);
    /* several drugs share these first letters: list the cards and name the ones without a card, never open one outright */
    const real=named.some(n=>!n.typo&&n.s>=.8),also2=real&&(top<.99&&ms<.99||top>=.99&&ms>=.99)?gs.filter(r=>!r.typo&&r.s>=(top>=.99?.99:.8)).sort((a,b)=>b.s-a.s).slice(0,3).map(r=>r.m):[];
    if(ms<=top&&(real||mt)||ms<.46||short&&mt&&top>=.45||(!mt&&ms<.99&&real)||ms<.99&&docs.some(x=>x.about.includes(key))||mt&&(SYN[key]||docs.some(x=>x.aw.includes(key))))miss=null;
    const kin=miss&&!mt&&ms<.99?gs.filter(r=>r.m!==miss&&!r.typo&&r.s>=.8).sort((a,b)=>b.s-a.s).slice(0,4).map(r=>r.m):[];
    if(miss)top=0;
    /* description search: every word looks for its best home on each card */
    const fix={};const opts=t=>{if(fix[t])return fix[t];const o=[[t,1]];for(const y of SYN[t]||[])o.push([y,.95]);
      if(t.length>4&&!vocab.some(v=>v.startsWith(t))&&!SYN[t]){let b=null,bd=3;for(const v of vocab){const m=Math.min(2,room(t.length)),d=dist(t,v,m);if(d<=m&&d<bd){bd=d;b=v}}if(b)o.push([b,.8])}
      return fix[t]=o};
    const hit=(t,x)=>{let s=0;for(const[w,k]of opts(t)){
        for(const a of x.nw)if(w===a||w.length>3&&a.startsWith(w))s=Math.max(s,3*k);
        for(const a of x.aw)if(w===a||w.length>3&&a.startsWith(w))s=Math.max(s,2.2*k);
        if(x.bw.has(w))s=Math.max(s,k);else if(w.length>3)for(const a of x.bw)if(a.startsWith(w)){s=Math.max(s,.9*k);break}}
      return s};
    const rare={};for(const t of toks){const n=docs.filter(x=>hit(t,x)>0).length;rare[t]=n?Math.log(1+docs.length/n):0}
    const desc=docs.map(x=>{let s=0,n=0,phrase=0;for(const t of toks){const h=hit(t,x);if(h){n++;s+=h*rare[t]}}
      for(const a of x.about)if(key.length>3&&(a===key||(' '+a+' ').includes(' '+key+' ')))phrase=1;
      return{x,n,phrase,s:s*(n/toks.length)+phrase*4,strong:toks.some(t=>hit(t,x)>=2)}}).filter(r=>r.n).sort((a,b)=>b.phrase-a.phrase||b.s-a.s);
    /* a word a card is filed under beats a near miss on a name: "benzo" is not a misspelt benztropine */
    /* same for "sulfa" (not the middle of magnesium sulfate) and for abbreviations such as PE */
    const lead1=named.filter(n=>n.s===top),filed=!miss&&docs.some(x=>x.about.includes(key))&&!docs.some(x=>x.names.includes(key)||x.nw.includes(key))&&(lead1.every(n=>n.typo)||key.length<4||!lead1.some(n=>n.x.names.some(a=>a.startsWith(key))));
    if(top>=.45&&!filed){
      const typo=named.filter(n=>n.s===top)[0].typo,cut=typo?(short?.45:top-.12):Math.min(.8,top-.02);
      const own=n=>norm(n.x.d.n).startsWith(key)?1:0;
      const hits=named.filter(n=>n.s>=cut&&(typo||!n.typo)).sort((a,b)=>b.s-a.s||own(b)-own(a)).map(n=>({d:n.x.d,score:n.s,kind:n.typo?'typo':'name',why:n.label&&norm(n.x.d.n)!==n.label?n.label:''}));
      /* a listed misspelling of the drug's own name is still a misspelling */
      const slip=!typo&&hits.length===1&&lead1[0].label===key&&lead1[0].label!==norm(hits[0].d.n)&&Math.abs(key.length-norm(hits[0].d.n).length)<3&&near(key,norm(hits[0].d.n),true)[1];
      /* only the first letters typed, and one card fits: also offer the drugs one slip away, so that no card opens on a guess */
      const stem=hits.length===1&&key!==norm(hits[0].d.n)&&norm(hits[0].d.n).startsWith(key);
      const beside=[];if(!typo&&!slip&&hits.length===1&&(top<.97||stem)&&toks.length===1&&/^[a-z]{4,}$/.test(key)){
        const close=ws=>ws.some(w=>w[0]===key[0]&&w.length>=key.length-1&&[-1,0,1].some(k=>dist(key,w.slice(0,key.length+k),1)<=1));
        for(const n of named)if(n.x.d!==hits[0].d&&close(n.x.nw))hits.push({d:n.x.d,score:.5,kind:'typo',why:''});
        for(const g of gone)if(close(g.names.flatMap(n=>n.split(' '))))beside.push(g.m)}
      const set=new Set(hits.map(h=>h.d));
      const also=typo?[]:desc.filter(r=>r.n===toks.length&&!set.has(r.x.d)).map(r=>({d:r.x.d}));
      return{hits,also,missing:null,kind:slip?'typo':hits[0].kind,guess:hits.some(h=>h.kind==='typo'),beside,maybe:typo?others(null):also2}}
    if(!desc.length)return{...none,missing:miss,missTypo:mt,maybe:mt?others(miss):kin};
    const most=desc[0].n,lead=desc[0].s,strong=desc[0].strong;
    /* a phrase of several words that a card is filed under wins outright: "slow heart rate" must not also offer drugs for a fast one */
    const exact=(toks.length>1||filed)&&desc[0].phrase;
    const hits=desc.filter(r=>r.n===most&&(!exact||r.phrase)&&r.s>=lead*(toks.length>1?.5:.2)).map(r=>({d:r.x.d,score:r.s,kind:r.strong||r.phrase?'about':'mention',why:''}));
    return miss?{hits:[],also:hits.filter(()=>!mt).map(h=>({d:h.d})),missing:miss,missTypo:mt,maybe:mt?others(miss):kin,kind:'none'}:{hits,also:[],missing:null,kind:strong||desc[0].phrase?'about':'mention',guess:!desc[0].phrase&&toks.some(t=>opts(t).some(o=>o[1]===.8)),partial:most<toks.length}}}
if(typeof module!=='undefined'&&module.exports)module.exports=DrugSearch;else root.DrugSearch=DrugSearch;
})(typeof window!=='undefined'?window:globalThis);
