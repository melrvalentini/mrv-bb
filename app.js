/* Brandbucket: items, clients, storage and batches, on Supabase (tables bb_orders, bb_clients, bb_storage, bb_batches). */
'use strict';
const CFG={url:'https://tawsbbdlmzkigeusooiz.supabase.co',key:'sb_publishable_G62USD8x2PigApioMKbbTQ_nqYrnucH'};
const sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'bb.auth'}});
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AR={'٠':0,'١':1,'٢':2,'٣':3,'٤':4,'٥':5,'٦':6,'٧':7,'٨':8,'٩':9};
const digits=s=>String(s||'').replace(/[٠-٩]/g,d=>AR[d]).replace(/\D/g,'');
const low=s=>String(s||'').toLowerCase();
const nf0=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const nf2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const egp=v=>v==null||v===''?'':'EG£ '+nf0.format(+v);
const eur=v=>v==null||v===''?'':'€'+nf2.format(+v);
const eur0=v=>'€'+nf0.format(+v||0);
const dfmt=d=>{if(!d)return'';const[y,m,dd]=d.split('-');return `${+dd}/${+m}/${y}`};
const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const APX_RATE=18; // Airtable formula: Apx profit = Profit / (Sold / 18)

let CL=[],OR=[],BT=[],ST=[],SMAP=new Map(),CMAP=new Map(),OMAP=new Map(),BMAP=new Map(),AGG=new Map(),OB=new Map(),BSTAT=new Map(),NEWC=new Set();
let TAB=localStorage.getItem('bb.tab')||'items';if(TAB==='orders')TAB='items';if(!['items','clients','storage','batches'].includes(TAB))TAB='items';
let Q='',SORT={items:{k:'pos',d:-1},clients:{k:'client_no',d:-1},storage:{k:'created_at',d:-1}},LIMIT=300;
let SBRAND=localStorage.getItem('bb.sbrand')||'all'; // storage brand filter: 'all', '~none' or a brand
let BSEL=localStorage.getItem('bb.batch')||''; // '' = newest batch, 'all', 'early' (before the first batch) or a batch id
let EMAIL='',LOADED=false,LASTLOAD=0,LERR='';

function toast(m,ms){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),ms||2600)}
function status(m,err){const s=$('st');s.textContent=m||'';s.classList.toggle('err',!!err)}

/* ---------- data ---------- */
async function fetchAll(table,order){
 let out=[],from=0;const step=1000;
 for(;;){const{data,error}=await sb.from(table).select('*').order(order).range(from,from+step-1);
  if(error)throw error;out=out.concat(data);if(data.length<step)break;from+=step}
 return out;
}
async function load(quiet){
 if(LERR){LERR='';render()}
 if(!quiet)status('Loading…');
 try{const[c,o,b,st]=await Promise.all([fetchAll('bb_clients','client_no'),fetchAll('bb_orders','order_no'),fetchAll('bb_batches','start_order_no'),fetchAll('bb_storage','created_at')]);CL=c;OR=o;BT=b;ST=st;index();LOADED=true;LASTLOAD=Date.now();status('');render();refreshPanel()}
 catch(e){status('Could not load: '+(e.message||e),true);if(!LOADED){LERR=navigator.onLine?'Could not load.':'You are offline.';render()}}
}
/* batches: a batch holds its first item and every newer item, up to the item before the next batch starts */
const batchOf=no=>{let b=null;for(const x of BT){if(x.start_order_no<=no)b=x;else break}return b};
const newestBatch=()=>BT.length?BT[BT.length-1]:null;
function selKey(){if(BSEL==='all'||BSEL==='early')return BSEL;if(BSEL&&BMAP.has(BSEL))return BSEL;const n=newestBatch();return n?n.id:'all'}
const inSel=o=>{const k=selKey();if(k==='all')return true;const b=OB.get(o.id);return k==='early'?!b:(b&&b.id===k)};
const selName=()=>{const k=selKey();return k==='all'?'all batches':k==='early'?'Earlier':BMAP.get(k).name};
const endOf=b=>{const i=BT.indexOf(b);return i>=0&&i<BT.length-1?BT[i+1].start_order_no-1:null};
function index(){
 BT.sort((a,b)=>a.start_order_no-b.start_order_no);SMAP=new Map(ST.map(x=>[x.id,x]));
 CMAP=new Map(CL.map(c=>[c.id,c]));OMAP=new Map(OR.map(o=>[o.id,o]));BMAP=new Map(BT.map(b=>[b.id,b]));AGG=new Map();OB=new Map();BSTAT=new Map();
 const st=k=>{if(!BSTAT.has(k))BSTAT.set(k,{n:0,sold:0,profit:0,rem:0,remE:0,first:null,last:null,d1:null,d2:null});return BSTAT.get(k)};
 for(const o of OR){const b=batchOf(o.order_no);OB.set(o.id,b);for(const k of ['all',b?b.id:'early']){const s=st(k);s.n++;s.sold+=+o.sold_egp||0;s.profit+=+o.profit_eur||0;s.rem+=+o.remain_egp||0;s.remE+=+o.remain_eur||0;
  if(s.first==null||o.order_no<s.first)s.first=o.order_no;if(s.last==null||o.order_no>s.last)s.last=o.order_no;const d=o.created_on;if(d){if(!s.d1||d<s.d1)s.d1=d;if(!s.d2||d>s.d2)s.d2=d}}}
 for(const c of CL)AGG.set(c.id,{orders:[],rem:0,remE:0,paid:0,profit:0,since:0,sinceE:0,inb:0});
 for(const o of OR){const sel=inSel(o);for(const cid of [o.client_id,o.client2_id]){if(!cid)continue;const a=AGG.get(cid);if(!a)continue;
  a.orders.push(o);a.rem+=+o.remain_egp||0;a.remE+=+o.remain_eur||0;a.paid+=+o.paid_eur||0;a.profit+=+o.profit_eur||0;if(sel){a.inb++;a.since+=+o.remain_egp||0;a.sinceE+=+o.remain_eur||0}}}
 for(const a of AGG.values())a.orders.sort((x,y)=>y.order_no-x.order_no);
}
const bstat=k=>BSTAT.get(k)||{n:0,sold:0,profit:0,rem:0,remE:0,first:null,last:null,d1:null,d2:null};
const agg=id=>AGG.get(id)||{orders:[],rem:0,remE:0,paid:0,profit:0,since:0,sinceE:0,inb:0};
const cname=id=>{const c=CMAP.get(id);return c?(c.name||'(no name)'):''};
const clientsOf=o=>[o.client_id,o.client2_id].filter(Boolean);
const apx=o=>(+o.sold_egp>0&&o.profit_eur!=null)?Math.round(+o.profit_eur*APX_RATE/+o.sold_egp*100)+'%':'';
const desc=o=>{const a=[o.color,o.brand,o.item].filter(x=>x&&String(x).trim()).map(x=>String(x).trim()).join(' ');const n=clientsOf(o).map(cname).join(', ');return (a+(n?' for '+n:'')).trim()};
const odate=o=>o.date_should_be||o.created_on;

/* ---------- list views ---------- */
const posOf=o=>o.pos==null?+o.order_no:+o.pos;
const MANUAL=()=>TAB==='items'&&SORT.items.k==='pos';
const bname=o=>{const b=OB.get(o.id);return b?b.name:'Earlier'};
const OCOLS=[
 ['order_no','Item #',o=>esc(o.order_no),'n'],
 ['batch','Batch',o=>esc(bname(o))],
 ['brand','Brand',o=>o.brand?`<span class="chip">${esc(o.brand)}</span>`:''],
 ['item','Item',o=>esc(o.item)],
 ['color','Color',o=>o.color?`<span class="chip c">${esc(o.color)}</span>`:''],
 ['client','Client',o=>clientsOf(o).map(id=>`${esc(cname(id))} <span class="idn">#${CMAP.get(id)?CMAP.get(id).client_no:''}</span>`).join(', ')],
 ['deposit_egp','Deposit',o=>egp(o.deposit_egp),'n'],
 ['deposit_date','Date deposit',o=>dfmt(o.deposit_date)],
 ['paid_eur','Paid',o=>eur(o.paid_eur),'n'],
 ['sold_egp','Sold',o=>egp(o.sold_egp),'n'],
 ['profit_eur','Profit',o=>eur(o.profit_eur),'n'],
 ['apx','Apx profit',o=>apx(o),'n'],
 ['remain_egp','Remain EGP',o=>o.remain_egp?`<span class="due">${egp(o.remain_egp)}</span>`:'','n'],
 ['remain_eur','Remain €',o=>o.remain_eur?`<span class="due">${eur(o.remain_eur)}</span>`:'','n'],
 ['pickup','Pickup/shipping',o=>esc(o.pickup)],
 ['shipped','Shipped',o=>o.shipped?'✓':''],
 ['tf_eur','TF',o=>eur(o.tf_eur),'n'],
 ['notes','Notes',o=>esc(o.notes)],
 ['date','Date',o=>dfmt(odate(o))],
 ['description','Description',o=>esc(desc(o))]
];
const CCOLS=()=>[
 ['client_no','Client #',c=>'#'+c.client_no,'n'],
 ['name','Name',c=>esc(c.name)],
 ['handle','@',c=>esc(c.handle)],
 ['address','Address',c=>esc(c.address)],
 ['phone','Phone',c=>esc(c.phone)],
 ['since',`Remain EGP · ${selName()}`,c=>{const v=agg(c.id).since;return v?`<span class="due">${egp(v)}</span>`:'EG£ 0'},'n'],
 ['sinceE',`Remain € · ${selName()}`,c=>{const v=agg(c.id).sinceE;return v?`<span class="due">${eur0(v)}</span>`:'€0'},'n'],
 ['other_contacts','Other contacts',c=>esc(c.other_contacts)],
 ['items','Items',c=>agg(c.id).orders.slice(0,6).map(o=>`<span class="chip c">${o.order_no}</span>`).join('')+(agg(c.id).orders.length>6?'…':'')],
 ['rem','Remaining from items TOTAL',c=>{const v=agg(c.id).rem;return v?`<span class="due">${egp(v)}</span>`:'EG£ 0'},'n'],
 ['paid','Total paid',c=>eur0(agg(c.id).paid),'n'],
 ['profit','Total profit',c=>eur0(agg(c.id).profit),'n'],
 ['field12','Field 12',c=>esc(c.field12)]
];
/* storage: its own list, not linked to items or clients */
const sTotal=x=>(+x.qty||0)*(+x.paid_eur||0);
const sName=x=>[x.brand,x.kind].filter(v=>v&&String(v).trim()).join(' ')||'Storage';
const bkey=b=>(b||'').trim()?(b||'').trim():'~none';
const inSBrand=x=>SBRAND==='all'||bkey(x.brand).toLowerCase()===SBRAND.toLowerCase();
const SCOLS=[
 ['brand','Brand',x=>x.brand?`<span class="chip">${esc(x.brand)}</span>`:''],
 ['kind','Type',x=>esc(x.kind)],
 ['qty','In storage',x=>esc(x.qty),'n'],
 ['paid_eur','Paid for one',x=>eur(x.paid_eur),'n'],
 ['total','Total paid',x=>x.paid_eur!=null?eur(sTotal(x)):'','n'],
 ['notes','Note',x=>esc(x.notes)],
 ['location','Location',x=>esc(x.location)],
 ['created_at','Added',x=>dfmt((x.created_at||'').slice(0,10))]
];
function sortVal(r,k){
 if(TAB==='storage'){if(k==='total')return r.paid_eur==null?null:sTotal(r)}
 if(TAB==='items'){if(k==='pos')return posOf(r);if(k==='batch'){const b=OB.get(r.id);return b?b.start_order_no:0}if(k==='client')return low(clientsOf(r).map(cname).join(','));if(k==='apx')return +(apx(r).replace('%',''))||-1e9;if(k==='date')return odate(r)||'';if(k==='description')return low(desc(r))}
 else{if(['since','sinceE','rem','paid','profit'].includes(k))return agg(r.id)[k];if(k==='items')return agg(r.id).orders.length}
 const v=r[k];if(v==null||v==='')return null;return typeof v==='string'?low(v):(typeof v==='boolean'?+v:+v);
}
function rows(){
 const q=Q.trim().toLowerCase(),qd=digits(Q),hash=q.match(/^#(\d+)$/);
 if(TAB==='storage'){let rs=ST.filter(inSBrand);if(q)rs=rs.filter(x=>low(x.brand).includes(q)||low(x.kind).includes(q)||low(x.notes).includes(q)||low(x.location).includes(q));const s=SORT.storage;
  return rs.slice().sort((a,b)=>{const x=sortVal(a,s.k),y=sortVal(b,s.k);if(x===y)return String(b.created_at).localeCompare(String(a.created_at));if(x==null)return 1;if(y==null)return -1;return(x<y?-1:1)*s.d})}
 let rs=TAB==='items'?OR.filter(inSel):CL.filter(c=>selKey()==='all'||agg(c.id).inb>0||NEWC.has(c.id));
 if(q){
  if(TAB==='items')rs=rs.filter(o=>hash?String(o.order_no)===hash[1]:(String(o.order_no).includes(q)||low(desc(o)).includes(q)||low(o.notes).includes(q)||low(o.pickup).includes(q)||clientsOf(o).some(id=>{const c=CMAP.get(id);return c&&(low(c.handle).includes(q)||(qd.length>=4&&digits(c.phone).includes(qd))||('#'+c.client_no)===q)})));
  else rs=rs.filter(c=>hash?String(c.client_no)===hash[1]:(low(c.name).includes(q)||low(c.handle).includes(q)||low(c.address).includes(q)||low(c.other_contacts).includes(q)||(qd.length>=4&&digits(c.phone).includes(qd))));
 }
 const s=SORT[TAB];
 return rs.slice().sort((a,b)=>{const x=sortVal(a,s.k),y=sortVal(b,s.k);if(x===y)return TAB==='items'?b.order_no-a.order_no:0;if(x==null)return 1;if(y==null)return -1;return(x<y?-1:1)*s.d});
}
function chips(){
 if(TAB==='storage'){const m=new Map();for(const x of ST){const k=bkey(x.brand),kl=k.toLowerCase();if(!m.has(kl))m.set(kl,{k,n:0});m.get(kl).n+=+x.qty||0}
  const pieces=ST.reduce((t,x)=>t+(+x.qty||0),0),on=k=>SBRAND.toLowerCase()===k.toLowerCase();
  const c=(k,label,n)=>`<button class="bchip" data-sbrand="${esc(k)}" aria-pressed="${on(k)}">${esc(label)} <span>${n}</span></button>`;
  return c('all','All',pieces)+[...m.values()].filter(v=>v.k!=='~none').sort((a,b)=>a.k.localeCompare(b.k)).map(v=>c(v.k,v.k,v.n)).join('')+(m.has('~none')?c('~none','No brand',m.get('~none').n):'')}
 const k=selKey(),c=(id,label,n)=>`<button class="bchip" data-bsel="${id}" aria-pressed="${k===id}">${esc(label)} <span>${n}</span></button>`;
 let h=c('all','All',bstat('all').n);
 for(const b of BT.slice().reverse())h+=c(b.id,b.name,bstat(b.id).n);
 if(bstat('early').n)h+=c('early','Earlier',bstat('early').n);
 return h;
}
/* grey shapes, only until the first load is in (or a message if it failed) */
function skeleton(){
 const bar=(w,h)=>`<span class="sk" style="width:${w}${h?`;height:${h}px`:''}"></span>`,pc=(i,a,b)=>a+(i*37)%b+'%';
 if(LERR){const m=`<div class="note" style="padding:14px"><p>${esc(LERR)}</p><button class="btn" data-retry="1">Try again</button></div>`;
  $('bchips').innerHTML='';$('cnt').innerHTML='';$('gw').innerHTML=$('lw').innerHTML=TAB==='batches'?'':m;$('bw').innerHTML=TAB==='batches'?m:'';return}
 $('bchips').innerHTML=`<div class="skel" style="display:flex;gap:8px" aria-hidden="true">${[74,92,86,96,84].map(w=>`<span class="sk pill" style="width:${w}px"></span>`).join('')}</div>`;
 $('cnt').innerHTML=`<span class="skel" role="status" aria-label="Loading">${bar('170px')}</span>`;
 const cards=`<div class="skel" aria-hidden="true">${Array.from({length:10},(_,i)=>`<div class="card skr"><div class="m">${bar(pc(i,42,36))}<br><span class="sk" style="width:${pc(i,24,26)};height:10px;margin-top:9px"></span></div>${bar('64px')}</div>`).join('')}</div>`;
 if(TAB==='batches'){$('gw').innerHTML=$('lw').innerHTML='';$('bw').innerHTML=cards;return}
 const cols=TAB==='items'?OCOLS:TAB==='storage'?SCOLS:CCOLS();
 $('gw').innerHTML=`<table class="grid" aria-hidden="true"><thead><tr>${cols.map((c,i)=>`<th class="${c[3]||''} ${i===0?'first':''}">${esc(c[1])}</th>`).join('')}</tr></thead><tbody class="skel">${Array.from({length:16},(_,r)=>`<tr class="skr">${cols.map((c,i)=>`<td class="${c[3]||''}">${bar(36+(r*23+i*31)%44+'px')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 $('lw').innerHTML=cards;$('bw').innerHTML='';
}
function render(){
 for(const t of ['items','clients','storage','batches'])for(const el of document.querySelectorAll(`[data-tab="${t}"]`)){el.classList.toggle('on',TAB===t);el.setAttribute('aria-selected',TAB===t)}
 document.body.dataset.tab=TAB;
 $('newb').textContent=TAB==='items'?'+ New item':TAB==='clients'?'+ New client':TAB==='storage'?'+ Add to storage':'+ New batch';
 $('newb').disabled=!LOADED;$('main').setAttribute('aria-busy',!LOADED&&!LERR);
 if(!LOADED){skeleton();return}
 $('bchips').innerHTML=chips();
 if(TAB==='batches'){renderBatches();return}
 if(TAB==='storage'){renderStorage();return}
 const rs=rows(),cols=TAB==='items'?OCOLS:CCOLS(),s=SORT[TAB],shown=rs.slice(0,LIMIT);
 const where=selKey()==='all'?'':` in ${selName()}`;
 const prof=TAB==='items'&&selKey()!=='all'?` - ${eur0(rs.reduce((t,o)=>t+(+o.profit_eur||0),0))} profit`:'';
 $('cnt').innerHTML=`${rs.length} ${TAB==='items'?'item':'client'}${rs.length===1?'':'s'}${Q?' found':''}${esc(where)}${esc(prof)}${Q&&selKey()!=='all'?` · <button class="lnk" data-bsel="all">Search all batches</button>`:''}${TAB==='items'&&!MANUAL()?` · <button class="lnk2" data-manual="1">Back to your order</button>`:''}`;
 const more=rs.length>LIMIT?`<button class="btn more" data-more="1">Show ${Math.min(300,rs.length-LIMIT)} more</button>`:'';
 $('gw').innerHTML=`<table class="grid"><thead><tr>${cols.map((c,i)=>`<th data-sort="${c[0]}" class="${c[3]||''} ${i===0?'first':''}">${esc(c[1])}${s.k===c[0]?`<span class="ar">${s.d>0?'↑':'↓'}</span>`:''}</th>`).join('')}</tr></thead><tbody>${shown.map(r=>`<tr data-open="${r.id}">${cols.map((c,i)=>`<td class="${c[3]||''} ${i===0?'first':''}">${c[2](r)}</td>`).join('')}</tr>`).join('')}</tbody></table>${more}`;
 $('lw').innerHTML=shown.map(r=>TAB==='items'?orderCard(r):clientCard(r)).join('')+more;
}
function renderStorage(){
 const rs=rows(),s=SORT.storage,shown=rs.slice(0,LIMIT),pieces=rs.reduce((t,x)=>t+(+x.qty||0),0),paid=rs.reduce((t,x)=>t+sTotal(x),0);
 const where=SBRAND==='all'?'':SBRAND==='~none'?' with no brand':' in '+SBRAND;
 $('cnt').textContent=`${pieces} piece${pieces===1?'':'s'} in storage${where}${Q?' found':''} - ${eur0(paid)} paid`;
 const more=rs.length>LIMIT?`<button class="btn more" data-more="1">Show ${Math.min(300,rs.length-LIMIT)} more</button>`:'';
 $('gw').innerHTML=`<table class="grid"><thead><tr>${SCOLS.map((c,i)=>`<th data-sort="${c[0]}" class="${c[3]||''} ${i===0?'first':''}">${esc(c[1])}${s.k===c[0]?`<span class="ar">${s.d>0?'↑':'↓'}</span>`:''}</th>`).join('')}</tr></thead><tbody>${shown.map(r=>`<tr data-open="${r.id}">${SCOLS.map((c,i)=>`<td class="${c[3]||''} ${i===0?'first':''}">${c[2](r)}</td>`).join('')}</tr>`).join('')}</tbody></table>${rs.length?'':'<div class="note" style="padding:14px">Nothing in storage yet. Tap + Add to storage.</div>'}${more}`;
 $('lw').innerHTML=shown.map(storageCard).join('')+(rs.length?'':'<div class="note" style="padding:14px">Nothing in storage yet. Tap + Add to storage.</div>')+more;
}
function storageCard(x){
 return `<div class="card" data-open="${x.id}"><div class="m"><div class="t">${esc(sName(x))}</div><div class="s">${esc(x.notes||'No note')}</div>${x.location?`<div class="s">Location: ${esc(x.location)}</div>`:''}</div><div class="r"><b>×${esc(x.qty)}</b>${x.paid_eur!=null?`<div class="note">${eur(sTotal(x))}</div>`:''}</div></div>`;
}
function renderBatches(){
 $('cnt').textContent=`${BT.length} batch${BT.length===1?'':'es'} · a batch starts at its first item and ends at the item before the next batch`;
 const list=BT.slice().reverse().map(b=>[b.id,b.name,b.start_order_no,endOf(b)]);
 if(bstat('early').n)list.push(['early','Earlier',bstat('early').first,BT.length?BT[0].start_order_no-1:null]);
 const h=list.map(([id,name,a,z])=>{const s=bstat(id);return `<div class="card" ${id==='early'?'data-bshow="early"':`data-bopen="${id}"`}><div class="m"><div class="t">${esc(name)} <span class="idn">#${a} to ${z==null?'now':'#'+z}</span></div><div class="s">${s.n} item${s.n===1?'':'s'}${s.d1?` · ${dfmt(s.d1)} to ${dfmt(s.d2)}`:''}</div></div><div class="r">${egp(s.sold)||'EG£ 0'}<div class="note">Profit ${eur0(s.profit)}</div>${s.rem?`<div class="due">${egp(s.rem)}</div>`:''}</div></div>`}).join('')||'<div class="note" style="padding:14px">No batches yet.</div>';
 $('gw').innerHTML='';$('lw').innerHTML='';$('bw').innerHTML=h;
}
function orderCard(o){
 const rem=+o.remain_egp?`<div class="due">${egp(o.remain_egp)}</div>`:'',remE=+o.remain_eur?`<div class="due">${eur(o.remain_eur)}</div>`:'';
 const what=[o.color,o.brand,o.item].filter(Boolean).join(' ');
 return `<div class="card" data-open="${o.id}"><div class="m"><div class="t">#${o.order_no} · ${esc(what||'No item')}</div><div class="s">${esc(clientsOf(o).map(cname).join(', ')||'No client')} · ${dfmt(odate(o))}</div></div><div class="r">${egp(o.sold_egp)}${rem}${remE}</div></div>`;
}
function clientCard(c){
 const a=agg(c.id);
 return `<div class="card" data-open="${c.id}"><div class="m"><div class="t">${esc(c.name||'(no name)')} <span class="idn">#${c.client_no}</span></div><div class="s">${esc([c.phone,c.handle].filter(Boolean).join(' · ')||'No phone')} · ${a.orders.length} item${a.orders.length===1?'':'s'}</div></div><div class="r">${a.since?`<div class="due">${egp(a.since)}</div>`:''}${a.sinceE?`<div class="due">${eur0(a.sinceE)}</div>`:''}</div></div>`;
}
document.querySelector('main').addEventListener('click',e=>{
 const th=e.target.closest('[data-sort]');if(th){const k=th.dataset.sort,s=SORT[TAB];if(s.k===k)s.d=-s.d;else{s.k=k;s.d=1}render();return}
 if(e.target.closest('[data-manual]')){SORT.items={k:'pos',d:-1};render();return}
 if(e.target.closest('[data-retry]')){load();return}
 if(e.target.closest('[data-more]')){LIMIT+=300;render();return}
 const bo=e.target.closest('[data-bopen]');if(bo){STACK=[];openRec('b',bo.dataset.bopen);return}
 const bs=e.target.closest('[data-bshow]');if(bs){setBatch(bs.dataset.bshow);setTab('items');return}
 const r=e.target.closest('[data-open]');if(r){STACK=[];openRec(TAB==='items'?'o':TAB==='storage'?'s':'c',r.dataset.open)}
});
function setBatch(k){BSEL=k;localStorage.setItem('bb.batch',k);LIMIT=300;index();render();refreshPanel();$('gw').scrollTop=0;$('main').scrollTop=0}
document.addEventListener('click',e=>{const c=e.target.closest('[data-bsel]');if(c)setBatch(c.dataset.bsel)});
document.addEventListener('click',e=>{const c=e.target.closest('[data-sbrand]');if(c){SBRAND=c.dataset.sbrand;localStorage.setItem('bb.sbrand',SBRAND);LIMIT=300;render();$('gw').scrollTop=0;$('main').scrollTop=0}});
function setTab(t){TAB=t;localStorage.setItem('bb.tab',t);LIMIT=300;$('q').value='';Q='';$('bw').innerHTML='';render();$('gw').scrollTop=0;$('main').scrollTop=0;window.scrollTo(0,0)}
for(const el of document.querySelectorAll('[data-tab]'))el.addEventListener('click',()=>setTab(el.dataset.tab));
let qT;$('q').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{Q=e.target.value;LIMIT=300;render()},120)});

/* ---------- record panel ---------- */
let CUR=null,STACK=[];
function openRec(kind,id,push){
 if(push&&CUR)STACK.push(CUR);
 CUR={kind,id};$('panel').classList.add('on');$('veil').classList.add('on');drawPanel();$('panel').querySelector('.pbody').scrollTop=0;
}
function closePanel(){const a=document.activeElement;if(a&&a.blur)a.blur();setTimeout(()=>{CUR=null;STACK=[];$('panel').classList.remove('on');$('veil').classList.remove('on');$('panel').innerHTML=''},0)}
function back(){const a=document.activeElement;if(a&&a.blur)a.blur();setTimeout(()=>{CUR=STACK.pop()||null;if(CUR)drawPanel();else closePanel()},0)}
function refreshPanel(){if(!CUR)return;const ok=(CUR.kind==='o'?OMAP:CUR.kind==='b'?BMAP:CUR.kind==='s'?SMAP:CMAP).has(CUR.id);if(!ok){closePanel();return}const a=document.activeElement;if(a&&$('panel').contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;const st=$('panel').querySelector('.pbody');const y=st?st.scrollTop:0;drawPanel();const nb=$('panel').querySelector('.pbody');if(nb)nb.scrollTop=y}
$('veil').onclick=closePanel;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&CUR)closePanel()});

const fld=(label,inner,cls)=>`<div class="fld ${cls||''}"><label>${esc(label)}</label>${inner}</div>`;
const inp=(f,v,type,extra)=>`<input data-f="${f}" type="${type||'text'}" value="${esc(v==null?'':v)}" ${extra||''}>`;
const numInp=(f,v)=>inp(f,v,'number','inputmode="decimal" step="any"');
const area=(f,v)=>`<textarea data-f="${f}" rows="3">${esc(v||'')}</textarea>`;
function sdatalist(id,okey,skey){const m=new Map();for(const v of [...ST.map(x=>x[skey]),...OR.map(o=>o[okey])]){const t=(v||'').trim();if(t&&!m.has(t.toLowerCase()))m.set(t.toLowerCase(),t)}return `<datalist id="${id}">${[...m.values()].sort((a,b)=>a.localeCompare(b)).map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`}
function datalist(id,key){const vs=[...new Set(OR.map(o=>(o[key]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));return `<datalist id="${id}">${vs.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`}

function drawPanel(){
 const P=$('panel');if(!CUR){P.innerHTML='';return}
 const backB=STACK.length?`<button class="ico" id="p_back" aria-label="Back">‹</button>`:'';
 if(CUR.kind==='o'){
  const o=OMAP.get(CUR.id);if(!o){closePanel();return}
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">Item ${esc(o.order_no)}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   <div class="row2">${fld('Item number',inp('order_no',o.order_no,'number','inputmode="numeric"'))}${fld('Batch',`<div class="ro" id="obatch">${esc(bname(o))}</div>`)}</div>
   ${fld('Brand',inp('brand',o.brand,'text','list="dl_brand" autocomplete="off"'))}
   ${fld('Item',inp('item',o.item))}
   ${fld('Color',inp('color',o.color,'text','list="dl_color" autocomplete="off"'))}
   <div class="fld"><div class="lb">Client</div>${clientSlot(o,'client_id')}${o.client_id?(o.client2_id?clientSlot(o,'client2_id'):(PICK2===o.id?clientSlot(o,'client2_id'):`<button class="lnk" id="add2">+ Add another client</button>`)):''}</div>
   <div class="row2">${fld('Deposit (EGP)',numInp('deposit_egp',o.deposit_egp))}${fld('Date deposit',inp('deposit_date',o.deposit_date,'date'))}</div>
   <div class="row2">${fld('Paid (€)',numInp('paid_eur',o.paid_eur))}${fld('Sold (EGP)',numInp('sold_egp',o.sold_egp))}</div>
   <div class="row2">${fld('Profit (€)',numInp('profit_eur',o.profit_eur))}${fld('Apx profit',`<div class="ro" id="apx">${apx(o)||'—'}</div>`)}</div>
   <div class="row2">${fld('Remain EGP',numInp('remain_egp',o.remain_egp))}${fld('Remain €',numInp('remain_eur',o.remain_eur))}</div>
   ${fld('Pickup/shipping',inp('pickup',o.pickup,'text','list="dl_pickup" autocomplete="off"'))}
   <div class="fld"><label class="cb"><input type="checkbox" data-f="shipped" ${o.shipped?'checked':''}> Shipped</label></div>
   ${fld('Notes',area('notes',o.notes))}
   ${fld('TF (€)',numInp('tf_eur',o.tf_eur))}
   ${fld('Description',`<div class="ro" id="desc">${esc(desc(o))||'—'}</div>`)}
   <div class="row2">${fld('Created on',inp('created_on',o.created_on,'date'))}${fld('Date should be',inp('date_should_be',o.date_should_be,'date'))}</div>
   ${datalist('dl_brand','brand')}${datalist('dl_color','color')}${datalist('dl_pickup','pickup')}
  </div>
  <div class="pfoot"><button class="btn warn" id="p_del" data-hold="Delete item" data-holdnote="This can't be undone.">Delete item</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }else if(CUR.kind==='s'){
  const x=SMAP.get(CUR.id);if(!x){closePanel();return}
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">${esc(sName(x))}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   ${fld('Brand',inp('brand',x.brand,'text','list="dl_sbrand" autocomplete="off"'))}
   ${fld('Type',inp('kind',x.kind,'text','list="dl_skind" autocomplete="off" placeholder="Bag, Shoes, Scarf…"'))}
   <div class="fld"><label>In storage</label><div class="qty"><button class="btn" data-qty="-1" aria-label="One less">−</button>${inp('qty',x.qty,'number','inputmode="numeric" min="0"')}<button class="btn" data-qty="1" aria-label="One more">+</button></div></div>
   <div class="row2">${fld('Paid for one (€)',numInp('paid_eur',x.paid_eur))}${fld('Total paid',`<div class="ro" id="stot">${x.paid_eur!=null?eur(sTotal(x)):'—'}</div>`)}</div>
   ${fld('Note',area('notes',x.notes))}
   ${fld('Location',inp('location',x.location,'text','list="dl_sloc" autocomplete="off" placeholder="Where it is kept"'))}
   <p class="note">Added ${dfmt((x.created_at||'').slice(0,10))}. Storage is not linked to items or clients.</p>
   ${sdatalist('dl_sbrand','brand','brand')}${sdatalist('dl_skind','item','kind')}${sdatalist('dl_sloc','~','location')}
  </div>
  <div class="pfoot"><button class="btn warn" id="p_del" data-hold="Delete from storage" data-holdnote="This can't be undone.">Delete from storage</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }else if(CUR.kind==='b'){
  const b=BMAP.get(CUR.id);if(!b){closePanel();return}const s=bstat(b.id),z=endOf(b);
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">Batch ${esc(b.name)}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   ${fld('Name',inp('name',b.name,'text','autocapitalize="characters" autocomplete="off"'))}
   ${fld('First item #',inp('start_order_no',b.start_order_no,'number','inputmode="numeric"'))}
   <p class="note">Ends ${z==null?'with the newest item, until you start a new batch':`at item #${z}, the item before the next batch`}.</p>
   <div class="sum">
    <div><div class="k">Items</div><div class="v">${s.n}</div></div>
    <div><div class="k">Sold</div><div class="v">${egp(s.sold)||'EG£ 0'}</div></div>
    <div><div class="k">Profit</div><div class="v">${eur0(s.profit)}</div></div>
    <div><div class="k">Remain</div><div class="v ${s.rem?'due':''}">${egp(s.rem)||'EG£ 0'}${s.remE?' · '+eur0(s.remE):''}</div></div>
   </div>
   ${s.d1?`<p class="note">Items created ${dfmt(s.d1)} to ${dfmt(s.d2)}.</p>`:''}
   <button class="btn" data-bshow="${b.id}">Show its items</button>
  </div>
  <div class="pfoot"><button class="btn warn" id="p_del" data-hold="Delete batch" data-holdnote="Its items stay and join ${esc(BT.indexOf(b)>0?BT[BT.indexOf(b)-1].name:'Earlier')}.">Delete batch</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }else{
  const c=CMAP.get(CUR.id);if(!c){closePanel();return}const a=agg(c.id);const ph=digits(c.phone);
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">${esc(c.name||'(no name)')}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   <div class="note" style="margin-bottom:10px">Client #${c.client_no}</div>
   <div class="sum">
    <div><div class="k">Remain EGP · ${esc(selName())}</div><div class="v ${a.since?'due':''}">${egp(a.since)||'EG£ 0'}</div></div>
    <div><div class="k">Remain € · ${esc(selName())}</div><div class="v ${a.sinceE?'due':''}">${eur0(a.sinceE)}</div></div>
    <div><div class="k">Total paid</div><div class="v">${eur0(a.paid)}</div></div>
    <div><div class="k">Total profit</div><div class="v">${eur0(a.profit)}</div></div>
   </div>
   ${fld('Name',inp('name',c.name))}
   ${fld('@',inp('handle',c.handle,'text','autocapitalize="off" autocomplete="off"'))}
   ${fld('Address',area('address',c.address))}
   ${fld('Phone #',`<div class="withbtn">${inp('phone',c.phone,'tel')}${ph?`<a href="sms:${esc(ph)}" aria-label="Message">✉</a><a href="tel:${esc(ph)}" aria-label="Call">✆</a>`:''}</div>`)}
   ${fld('Other contacts',area('other_contacts',c.other_contacts))}
   <div class="fld"><div class="lb">Items (${a.orders.length})</div><div class="orders">${a.orders.map(o=>`<div class="o" data-oo="${o.id}"><span><b>#${o.order_no}</b> <span class="idn">${esc(bname(o))}</span> ${esc([o.color,o.brand,o.item].filter(Boolean).join(' '))}</span><span>${+o.remain_egp?`<span class="due">${egp(o.remain_egp)}</span>`:(+o.remain_eur?`<span class="due">${eur(o.remain_eur)}</span>`:egp(o.sold_egp))}</span></div>`).join('')||'<div class="note">No items yet.</div>'}</div><button class="lnk" id="neworder">+ New item for this client</button></div>
   <div class="row2">${fld('Remaining from items TOTAL',`<div class="ro">${egp(a.rem)}</div>`)}${fld('Remain € TOTAL',`<div class="ro">${eur0(a.remE)}</div>`)}</div>
   ${fld('Field 12',inp('field12',c.field12))}
  </div>
  <div class="pfoot"><button class="btn warn" id="p_del" data-hold="Delete client" data-holdnote="${a.orders.length?`The ${a.orders.length} item${a.orders.length>1?'s':''} will stay, with no client. `:''}This can't be undone.">Delete client</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }
}
let PICK2=null;
function clientSlot(o,key){
 const id=o[key];
 if(id){const c=CMAP.get(id);const a=agg(id);
  return `<div class="linkcard"><div class="m" data-oc="${id}"><div class="t">${esc(c?c.name||'(no name)':'Missing client')} <span class="idn">#${c?c.client_no:''}</span></div><div class="note">${esc(c&&c.phone||'')}</div><div class="minis"><div class="mini">Total paid<b>${eur0(a.paid)}</b></div><div class="mini">Total profit<b>${eur0(a.profit)}</b></div><div class="mini">Remain · ${esc(selName())}<b>${egp(a.since)||'EG£ 0'}</b></div></div></div><button class="ico" data-unlink="${key}" aria-label="Remove client">✕</button></div>`}
 return `<div class="pick"><input data-pick="${key}" placeholder="Search a client by name, phone, @ or #" autocomplete="off"><div class="res" hidden></div></div>`;
}
function pickResults(q){
 q=q.trim().toLowerCase();const qd=digits(q),h=q.match(/^#(\d+)$/);if(!q)return[];
 return CL.filter(c=>h?String(c.client_no)===h[1]:(low(c.name).includes(q)||low(c.handle).includes(q)||(qd.length>=4&&digits(c.phone).includes(qd)))).slice(0,30);
}

/* save one field */
async function saveField(table,id,patch){
 const ps=$('psave');if(ps){ps.textContent='Saving…';ps.classList.remove('err')}
 const{data,error}=await sb.from(table).update(patch).eq('id',id).select().single();
 if(error){if(ps){ps.textContent='Not saved';ps.classList.add('err')}toast(/duplicate key|unique/i.test(error.message)?(table==='bb_batches'?('start_order_no' in patch?'Another batch already starts at that item.':'Another batch has that name.'):'That item number is already used.'):'Not saved: '+error.message,4000);drawPanel();return null}
 const arr=table==='bb_orders'?OR:table==='bb_batches'?BT:table==='bb_storage'?ST:CL;const i=arr.findIndex(x=>x.id===id);if(i>=0)arr[i]=data;
 index();render();if(ps){ps.textContent='Saved';setTimeout(()=>{const p=$('psave');if(p&&p.textContent==='Saved')p.textContent=''},1500)}
 return data;
}
function readVal(el){
 const f=el.dataset.f;
 if(el.type==='checkbox')return el.checked;
 let v=el.value;
 if(el.type==='number'){v=v.trim();if(v==='')return null;const n=Number(v);return isFinite(n)?(f==='order_no'||f==='qty'?Math.round(n):n):undefined}
 if(el.type==='date')return v||null;
 v=v.replace(/\s+$/,'');return v===''?null:v;
}
$('panel').addEventListener('change',async e=>{
 const el=e.target.closest('[data-f]');if(!el||!CUR)return;
 const f=el.dataset.f;let v=readVal(el);if(v===undefined){toast('That is not a number.');return}
 const table=CUR.kind==='o'?'bb_orders':CUR.kind==='b'?'bb_batches':CUR.kind==='s'?'bb_storage':'bb_clients',rec=(CUR.kind==='o'?OMAP:CUR.kind==='b'?BMAP:CUR.kind==='s'?SMAP:CMAP).get(CUR.id);if(!rec)return;
 if(CUR.kind==='s'&&f==='qty'){if(v==null)v=0;if(v<0){toast('That can\'t be below 0.');el.value=rec.qty;return}el.value=v}
 if(CUR.kind==='b'){if(f==='name'){v=(v||'').trim().toUpperCase();if(!v){toast('A batch needs a name.');el.value=rec.name;return}el.value=v}
  if(f==='start_order_no'&&(v==null||v<1)){toast('A batch needs its first item number.');el.value=rec.start_order_no;return}}
 else if(f==='name'&&v==null)v='';
 if(f==='order_no'&&v==null){toast('An item needs a number.');el.value=rec.order_no;return}
 if(f==='created_on'&&v==null){toast('An item needs a date.');el.value=rec.created_on;return}
 if(rec[f]===v||(rec[f]!=null&&v!=null&&String(rec[f])===String(v)))return;
 const d=await saveField(table,CUR.id,{[f]:v});
 if(d&&CUR&&CUR.kind==='o'){const a=$('apx'),ds=$('desc'),ob=$('obatch');if(a)a.textContent=apx(d)||'—';if(ds)ds.textContent=desc(d)||'—';if(ob)ob.textContent=bname(d);if(f==='order_no')$('panel').querySelector('.ttl').textContent='Item '+d.order_no}
 if(d&&CUR&&CUR.kind==='c'&&f==='name')$('panel').querySelector('.ttl').textContent=d.name||'(no name)';
 if(d&&CUR&&CUR.kind==='b')drawPanel();
 if(d&&CUR&&CUR.kind==='s'){const t=$('stot');if(t)t.textContent=d.paid_eur!=null?eur(sTotal(d)):'—';$('panel').querySelector('.ttl').textContent=sName(d)}
});
$('panel').addEventListener('input',e=>{
 const p=e.target.closest('[data-pick]');if(!p)return;const box=p.nextElementSibling;const rs=pickResults(p.value);
 box.hidden=!p.value.trim();
 box.innerHTML=rs.map((c,i)=>`<div data-choose="${c.id}" class="${i===0?'hi':''}"><b>${esc(c.name||'(no name)')}</b> <span class="idn">#${c.client_no}</span><div class="note">${esc([c.phone,c.handle].filter(Boolean).join(' · '))}</div></div>`).join('')+`<div data-newc="1"><b>+ New client “${esc(p.value.trim())}”</b></div>`;
});
$('panel').addEventListener('keydown',e=>{const p=e.target.closest('[data-pick]');if(p&&e.key==='Enter'){e.preventDefault();const h=p.nextElementSibling.querySelector('.hi');if(h)h.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))}});
$('panel').addEventListener('mousedown',async e=>{
 const ch=e.target.closest('[data-choose],[data-newc]');if(!ch)return;e.preventDefault();
 const p=ch.closest('.pick').querySelector('[data-pick]'),key=p.dataset.pick;
 let cid=ch.dataset.choose;
 if(ch.dataset.newc){const c=await createClient(p.value.trim());if(!c)return;cid=c.id}
 if(key==='client2_id')PICK2=null;
 await saveField('bb_orders',CUR.id,{[key]:cid});drawPanel();
});
$('panel').addEventListener('click',async e=>{
 const t=e.target;
 if(t.closest('#p_close')||t.closest('#p_done')){closePanel();return}
 if(t.closest('#p_back')){back();return}
 const bs=t.closest('[data-bshow]');if(bs){const k=bs.dataset.bshow;closePanel();setBatch(k);setTab('items');return}
 if(t.closest('#add2')){PICK2=CUR.id;drawPanel();const i=$('panel').querySelector('[data-pick="client2_id"]');if(i)i.focus();return}
 const ul=t.closest('[data-unlink]');if(ul){const key=ul.dataset.unlink;const o=OMAP.get(CUR.id);const patch={[key]:null};if(key==='client_id'&&o.client2_id){patch.client_id=o.client2_id;patch.client2_id=null}await saveField('bb_orders',CUR.id,patch);drawPanel();return}
 const oc=t.closest('[data-oc]');if(oc){openRec('c',oc.dataset.oc,true);return}
 const oo=t.closest('[data-oo]');if(oo){openRec('o',oo.dataset.oo,true);return}
 const qb=t.closest('[data-qty]');if(qb&&CUR&&CUR.kind==='s'){const x=SMAP.get(CUR.id),n=Math.max(0,(+x.qty||0)+(+qb.dataset.qty));if(n===x.qty)return;const i=$('panel').querySelector('[data-f="qty"]');if(i)i.value=n;const d=await saveField('bb_storage',CUR.id,{qty:n});if(d){const tt=$('stot');if(tt)tt.textContent=d.paid_eur!=null?eur(sTotal(d)):'—'}return}
 if(t.closest('#neworder')){const o=await createOrder(CUR.id);if(o)openRec('o',o.id,true);return}
 const db=t.closest('#p_del');if(db){
  // the button only gets here after a full press and hold
  const no=error=>{db.disabled=false;toast('Not deleted: '+error.message,4000)};db.disabled=true;
  if(CUR.kind==='o'){const o=OMAP.get(CUR.id);
   const{error}=await sb.from('bb_orders').delete().eq('id',o.id);if(error){no(error);return}OR=OR.filter(x=>x.id!==o.id)}
  else if(CUR.kind==='s'){const x=SMAP.get(CUR.id);
   const{error}=await sb.from('bb_storage').delete().eq('id',x.id);if(error){no(error);return}ST=ST.filter(y=>y.id!==x.id)}
  else if(CUR.kind==='b'){const b=BMAP.get(CUR.id);
   const{error}=await sb.from('bb_batches').delete().eq('id',b.id);if(error){no(error);return}BT=BT.filter(x=>x.id!==b.id)}
  else{const c=CMAP.get(CUR.id);
   const{error}=await sb.from('bb_clients').delete().eq('id',c.id);if(error){no(error);return}CL=CL.filter(x=>x.id!==c.id);NEWC.delete(c.id);for(const o of OR){if(o.client_id===c.id){o.client_id=o.client2_id;o.client2_id=null}if(o.client2_id===c.id)o.client2_id=null}}
  index();render();toast('Deleted');if(STACK.length)back();else closePanel();return}
});
document.addEventListener('focusout',e=>{const p=e.target.closest&&e.target.closest('[data-pick]');if(p)setTimeout(()=>{const b=p.nextElementSibling;if(b)b.hidden=true},150)});

async function createOrder(clientId){
 const next=Math.max(0,...OR.map(o=>o.order_no))+1;
 const top=Math.max(0,...OR.map(posOf))+1;
 const{data,error}=await sb.from('bb_orders').insert({order_no:next,pos:top,created_on:todayISO(),client_id:clientId||null}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 OR.push(data);index();if(selKey()!=='all'&&!inSel(data)){const b=OB.get(data.id);setBatch(b?b.id:'early')}else render();return data;
}
async function createClient(name){
 const{data,error}=await sb.from('bb_clients').insert({name:name||''}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 CL.push(data);NEWC.add(data.id);index();render();return data;
}
async function createStorage(){
 const brand=SBRAND!=='all'&&SBRAND!=='~none'?SBRAND:null;
 const{data,error}=await sb.from('bb_storage').insert({brand,qty:1}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 ST.push(data);index();render();return data;
}
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
async function createBatch(){
 const next=Math.max(0,...OR.map(o=>o.order_no))+1,d=new Date();
 let name=MON[d.getMonth()]+String(d.getFullYear()).slice(2),i=2;const base=name;while(BT.some(b=>b.name===name))name=base+'-'+(i++);
 let start=next;while(BT.some(b=>b.start_order_no===start))start++;
 const{data,error}=await sb.from('bb_batches').insert({name,start_order_no:start}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 BT.push(data);index();render();return data;
}
$('newb').onclick=async()=>{STACK=[];if(TAB==='storage'){const x=await createStorage();if(x){openRec('s',x.id);const i=$('panel').querySelector(x.brand?'[data-f="kind"]':'[data-f="brand"]');if(i)i.focus()}return}if(TAB==='batches'){const b=await createBatch();if(b){openRec('b',b.id);const i=$('panel').querySelector('[data-f="start_order_no"]');if(i)i.focus()}return}if(TAB==='items'){const o=await createOrder(null);if(o){openRec('o',o.id);const i=$('panel').querySelector('[data-f="brand"]');if(i)i.focus()}}else{const c=await createClient('');if(c){openRec('c',c.id);const i=$('panel').querySelector('[data-f="name"]');if(i)i.focus()}}};

/* ---------- press and hold to delete ----------
   Any button with data-hold="its label" fills with red while it is pressed (finger, mouse, Enter or Space)
   and only then gets its click. Letting go early, sliding off or scrolling cancels it. data-holdnote adds a line to the tip. */
(()=>{
 const MS=900;let H=null,go=false,eat=false,eatKey='',tipT=0;
 const tip=document.createElement('div');tip.id='holdtip';tip.setAttribute('role','status');document.body.appendChild(tip);
 const btn=e=>e.target&&e.target.closest?e.target.closest('button[data-hold]'):null;
 const hush=()=>{clearTimeout(tipT);tip.classList.remove('on')};
 function say(el,msg,ms){
  tip.textContent=msg;tip.classList.add('on');const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';tip.style.top=(r.top-h-12>8?r.top-h-12:r.bottom+12)+'px';
  clearTimeout(tipT);if(ms)tipT=setTimeout(hush,ms)}
 const paint=(el,p)=>{el.style.setProperty('--hold',p);tip.style.setProperty('--hold',p)};
 function start(el,by){
  H={el,by,t0:performance.now()};el.classList.add('holding');document.body.classList.add('holdon');paint(el,0);
  say(el,'Keep holding to delete'+(el.dataset.holdnote?'. '+el.dataset.holdnote:''));requestAnimationFrame(step)}
 function stop(){if(!H)return;const el=H.el;H=null;el.classList.remove('holding');document.body.classList.remove('holdon');paint(el,0);hush()}
 // on a busy device the last frame can be late: go by the time held
 function release(){if(H.el.isConnected&&!H.el.disabled&&performance.now()-H.t0>=MS){done();return}const el=H.el;stop();say(el,'Press and hold to delete',1800)}
 function step(){
  if(!H)return;if(!H.el.isConnected||H.el.disabled){stop();return}
  const p=Math.min(1,(performance.now()-H.t0)/MS);paint(H.el,p);if(p<1)requestAnimationFrame(step);else done()}
 function done(){
  const{el,by}=H;stop();if(typeof by==='string')eatKey=by;else eat=true;
  try{if(navigator.vibrate)navigator.vibrate(12)}catch(_){}
  go=true;try{el.click()}finally{go=false}}
 const on=(t,f)=>window.addEventListener(t,f,true);
 on('pointerdown',e=>{eat=false;const el=btn(e);if(!el||el.disabled||H||e.button>0||e.isPrimary===false)return;start(el,e.pointerId)});
 on('pointermove',e=>{if(!H||e.pointerId!==H.by)return;const r=H.el.getBoundingClientRect(),s=14;if(e.clientX<r.left-s||e.clientX>r.right+s||e.clientY<r.top-s||e.clientY>r.bottom+s)stop()});
 on('pointerup',e=>{if(H&&e.pointerId===H.by)release();if(eat)setTimeout(()=>{eat=false},400)});
 on('pointercancel',e=>{if(H&&e.pointerId===H.by)stop()});
 on('keydown',e=>{
  if(eatKey&&e.repeat&&e.key===eatKey){e.preventDefault();e.stopPropagation();return}
  if(H&&e.key==='Escape'){stop();e.stopPropagation();return}
  const el=btn(e);if(!el||(e.key!=='Enter'&&e.key!==' '))return;
  e.preventDefault();e.stopPropagation();if(!H&&!e.repeat&&!el.disabled)start(el,e.key)});
 on('keyup',e=>{if(H&&H.by===e.key){e.preventDefault();release()}if(e.key===eatKey)eatKey=''});
 // a plain click never deletes, and letting go after a delete never presses what is now underneath
 on('click',e=>{if(go)return;const el=btn(e);if(!eat&&!el)return;e.preventDefault();e.stopImmediatePropagation();if(eat)eat=false;else if(!tip.classList.contains('on'))say(el,'Press and hold to delete',1800)});
 on('contextmenu',e=>{if(H||btn(e))e.preventDefault()});
 window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
})();

/* ---------- refresh ---------- */
$('refb').onclick=async()=>{const b=$('refb');b.classList.add('spin');b.disabled=true;await load();b.classList.remove('spin');b.disabled=false};

/* ---------- sign-in ---------- */
let RECOVERY=false;
function showLogin(msg,mode){
 document.body.classList.add('out');document.body.classList.remove('boot');
 mode=mode||(RECOVERY?'newpw':'signin');
 const em=localStorage.getItem('bb.email')||'';
 let body='';
 if(mode==='signin')body=`<form id="lf"><div class="fld"><label for="le">Email</label><input id="le" type="email" autocomplete="username" required value="${esc(em)}"></div><div class="fld"><label for="lp">Password</label><input id="lp" type="password" autocomplete="current-password" required></div><button class="btn pri">Sign in</button></form><p><button class="lnk" id="lforgot">First time, or forgot your password?</button></p>`;
 if(mode==='forgot')body=`<p class="note">I'll email you a link to set your password.</p><form id="lff"><div class="fld"><label for="le2">Email</label><input id="le2" type="email" autocomplete="email" required value="${esc(em)}"></div><button class="btn pri">Send link</button></form><p><button class="lnk" id="lbackin">Back to sign in</button></p>`;
 if(mode==='newpw')body=`<p class="note">Choose a new password.</p><form id="lfn"><div class="fld"><label for="lnp">New password</label><input id="lnp" type="password" autocomplete="new-password" minlength="8" required></div><button class="btn pri">Save password</button></form>`;
 if(mode==='refused')body=`<p>Access refused. Ask your admin for access.</p><button class="btn" id="lout">Sign out</button>`;
 $('login').innerHTML=`<div class="login"><img class="lg" src="icons/logo.png" alt=""><h1>Brandbucket</h1>${body}<div class="lerr" id="lerr" role="alert">${esc(msg||'')}</div></div>`;
}
const lerr=m=>{const e=$('lerr');if(e)e.textContent=m};
$('login').addEventListener('submit',async e=>{
 e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
 if(e.target.id==='lf'){const email=$('le').value.trim(),pw=$('lp').value;localStorage.setItem('bb.email',email);
  const{data,error}=await sb.auth.signInWithPassword({email,password:pw});b.disabled=false;
  if(error){lerr(/invalid/i.test(error.message)?'Wrong email or password.':error.message);return}signedIn(data.session)}
 if(e.target.id==='lff'){const email=$('le2').value.trim();localStorage.setItem('bb.email',email);
  const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});b.disabled=false;
  lerr(error?error.message:'Check your email for the link, then open it on this device.')}
 if(e.target.id==='lfn'){const{error}=await sb.auth.updateUser({password:$('lnp').value});b.disabled=false;
  if(error){lerr(error.message);return}RECOVERY=false;toast('Password saved');const{data}=await sb.auth.getSession();if(data.session)signedIn(data.session)}
});
$('login').addEventListener('click',async e=>{
 if(e.target.id==='lforgot')showLogin('','forgot');
 if(e.target.id==='lbackin')showLogin('','signin');
 if(e.target.id==='lout'){await sb.auth.signOut({scope:'local'});showLogin()}
});
async function signedIn(s){
 if(RECOVERY){showLogin('','newpw');return}
 EMAIL=s.user.email||'';
 if(location.hash.includes('access_token'))history.replaceState(null,'',location.pathname);
 if(!LOADED){$('login').innerHTML='';document.body.classList.remove('out');render()}
 const{data,error}=await sb.rpc('bb_is_member');
 if(error){showLogin('Could not check access: '+error.message);return}
 if(!data){showLogin('','refused');return}
 $('login').innerHTML='';document.body.classList.remove('out');render();load();
}
async function boot(){
 if(/type=recovery/.test(location.hash))RECOVERY=true;
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==='PASSWORD_RECOVERY'){RECOVERY=true;setTimeout(()=>showLogin('','newpw'),0)}});
 const{data}=await sb.auth.getSession();
 if(data&&data.session)signedIn(data.session);else showLogin();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&LOADED&&Date.now()-LASTLOAD>60000)load(true)});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
boot();

/* ---------- drag and drop to reorder items (shared order, saved in bb_orders.pos) ----------
   Phone: press and hold an item, then drag. Computer: press and move the mouse. A short tap or click still opens it. */
let DRAG=null,PEND=null,NOCLICK=0;const HOLD=350;
const itemRow=t=>MANUAL()&&t.closest?t.closest('#gw tbody tr[data-open],#lw .card[data-open]'):null;
document.addEventListener('pointerdown',e=>{
 if(DRAG||e.button>0)return;const row=itemRow(e.target);if(!row)return;
 PEND={row,x:e.clientX||0,y:e.clientY||0,pid:e.pointerId,touch:e.pointerType!=='mouse',t:null};
 if(PEND.touch)PEND.t=setTimeout(()=>{if(PEND)startDrag()},HOLD);
});
function cancelPend(){if(PEND){clearTimeout(PEND.t);PEND=null}}
function startDrag(){
 const p=PEND;PEND=null;clearTimeout(p.t);
 const row=p.row,phone=row.classList.contains('card');
 DRAG={id:row.dataset.open,row,box:row.parentElement,scroller:phone?$('main'):$('gw'),y:p.y,moved:false,timer:null,pid:p.pid};
 try{row.setPointerCapture(p.pid)}catch(_){}
 row.classList.add('dragging');document.body.classList.add('dragon');
 try{if(navigator.vibrate)navigator.vibrate(10)}catch(_){}
 try{window.getSelection().removeAllRanges()}catch(_){}
 DRAG.timer=setInterval(autoScroll,16);
}
function autoScroll(){if(!DRAG)return;const r=DRAG.scroller.getBoundingClientRect(),y=DRAG.y,edge=60;let d=0;
 if(y<r.top+edge)d=-Math.ceil((r.top+edge-y)/4);else if(y>r.bottom-edge)d=Math.ceil((y-(r.bottom-edge))/4);
 if(d){DRAG.scroller.scrollTop+=d;place()}}
function place(){
 const sibs=[...DRAG.box.querySelectorAll(':scope > [data-open]')].filter(x=>x!==DRAG.row);
 let before=null;for(const x of sibs){const r=x.getBoundingClientRect();if(DRAG.y<r.top+r.height/2){before=x;break}}
 if(before!==DRAG.row.nextElementSibling||(!before&&DRAG.row!==sibs[sibs.length-1]&&DRAG.row.nextElementSibling)){
  if(before)DRAG.box.insertBefore(DRAG.row,before);else{const last=sibs[sibs.length-1];last.after(DRAG.row)}DRAG.moved=true}
}
document.addEventListener('pointermove',e=>{
 if(PEND&&e.pointerId===PEND.pid){const dist=Math.hypot((e.clientX||0)-PEND.x,(e.clientY||0)-PEND.y);
  if(PEND.touch){if(dist>8)cancelPend()}else if(dist>5){PEND.y=e.clientY;startDrag()}}
 if(!DRAG||e.pointerId!==DRAG.pid)return;e.preventDefault();DRAG.y=e.clientY;place()},{passive:false});
// while an item is held on a phone, the page must not scroll or show its long-press menu
document.addEventListener('touchmove',e=>{if(DRAG)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(DRAG||PEND)e.preventDefault()});
// a press that became a drag must not also open the item
document.addEventListener('click',e=>{if(Date.now()<NOCLICK){e.stopPropagation();e.preventDefault()}},true);
async function endDrag(e){
 if(PEND&&(!e||e.pointerId===PEND.pid))cancelPend();
 if(!DRAG||(e&&e.pointerId!==DRAG.pid))return;const D=DRAG;DRAG=null;clearInterval(D.timer);NOCLICK=Date.now()+500;
 D.row.classList.remove('dragging');document.body.classList.remove('dragon');
 if(!D.moved)return;
 const o=OMAP.get(D.id);if(!o)return;
 // neighbours in the full shared order (all items, newest-on-top), skipping the moved item
 const all=OR.filter(x=>x.id!==o.id).sort((a,b)=>posOf(b)-posOf(a)||b.order_no-a.order_no);
 const nxt=D.row.nextElementSibling&&D.row.nextElementSibling.dataset.open?OMAP.get(D.row.nextElementSibling.dataset.open):null;
 const prv=D.row.previousElementSibling&&D.row.previousElementSibling.dataset.open?OMAP.get(D.row.previousElementSibling.dataset.open):null;
 let above,below;
 if(nxt){below=nxt;const i=all.indexOf(nxt);above=i>0?all[i-1]:null;if(prv&&above!==prv&&posOf(prv)>posOf(nxt))above=prv}
 else if(prv){above=prv;const i=all.indexOf(prv);below=i<all.length-1?all[i+1]:null}
 else return;
 let p=above&&below?(posOf(above)+posOf(below))/2:above?posOf(above)-1:posOf(below)+1;
 if(above&&below&&!(p<posOf(above)&&p>posOf(below))){ // no room left between them: spread every item out again
  const ord=all.slice();const k=below?ord.indexOf(below):ord.length;ord.splice(k,0,o);const n=ord.length;
  const ups=ord.map((x,i)=>({id:x.id,pos:n-i})).filter(u=>posOf(OMAP.get(u.id))!==u.pos);
  for(const u of ups){const x=OMAP.get(u.id);x.pos=u.pos}
  render();status('Saving order…');
  for(let i=0;i<ups.length;i+=50)await Promise.all(ups.slice(i,i+50).map(u=>sb.from('bb_orders').update({pos:u.pos}).eq('id',u.id)));
  status('');return}
 const old=o.pos;o.pos=p;render();
 const{error}=await sb.from('bb_orders').update({pos:p}).eq('id',o.id);
 if(error){o.pos=old;render();toast('Order not saved: '+error.message,4000)}
}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
