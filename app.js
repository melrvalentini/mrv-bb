/* Brandbucket: clients and orders, on Supabase (tables bb_clients, bb_orders). */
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

let CL=[],OR=[],CMAP=new Map(),OMAP=new Map(),AGG=new Map();
let TAB=localStorage.getItem('bb.tab')||'orders',Q='',SORT={orders:{k:'order_no',d:-1},clients:{k:'client_no',d:-1}},LIMIT=300;
let CUTOFF=+(localStorage.getItem('bb.cutoff')||2297);
let EMAIL='',LOADED=false,LASTLOAD=0;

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
 if(!quiet)status('Loading…');
 try{const[c,o]=await Promise.all([fetchAll('bb_clients','client_no'),fetchAll('bb_orders','order_no')]);CL=c;OR=o;index();LOADED=true;LASTLOAD=Date.now();status('');render();refreshPanel()}
 catch(e){status('Could not load: '+(e.message||e),true)}
}
function index(){
 CMAP=new Map(CL.map(c=>[c.id,c]));OMAP=new Map(OR.map(o=>[o.id,o]));AGG=new Map();
 for(const c of CL)AGG.set(c.id,{orders:[],rem:0,remE:0,paid:0,profit:0,since:0,sinceE:0});
 for(const o of OR)for(const cid of [o.client_id,o.client2_id]){if(!cid)continue;const a=AGG.get(cid);if(!a)continue;
  a.orders.push(o);a.rem+=+o.remain_egp||0;a.remE+=+o.remain_eur||0;a.paid+=+o.paid_eur||0;a.profit+=+o.profit_eur||0;if(o.order_no>=CUTOFF){a.since+=+o.remain_egp||0;a.sinceE+=+o.remain_eur||0}}
 for(const a of AGG.values())a.orders.sort((x,y)=>y.order_no-x.order_no);
}
const agg=id=>AGG.get(id)||{orders:[],rem:0,remE:0,paid:0,profit:0,since:0,sinceE:0};
const cname=id=>{const c=CMAP.get(id);return c?(c.name||'(no name)'):''};
const clientsOf=o=>[o.client_id,o.client2_id].filter(Boolean);
const apx=o=>(+o.sold_egp>0&&o.profit_eur!=null)?Math.round(+o.profit_eur*APX_RATE/+o.sold_egp*100)+'%':'';
const desc=o=>{const a=[o.color,o.brand,o.item].filter(x=>x&&String(x).trim()).map(x=>String(x).trim()).join(' ');const n=clientsOf(o).map(cname).join(', ');return (a+(n?' for '+n:'')).trim()};
const odate=o=>o.date_should_be||o.created_on;

/* ---------- list views ---------- */
const OCOLS=[
 ['order_no','Order #',o=>esc(o.order_no),'n'],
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
 ['since',`Remain EGP from #${CUTOFF}`,c=>{const v=agg(c.id).since;return v?`<span class="due">${egp(v)}</span>`:'EG£ 0'},'n'],
 ['sinceE',`Remain € from #${CUTOFF}`,c=>{const v=agg(c.id).sinceE;return v?`<span class="due">${eur0(v)}</span>`:'€0'},'n'],
 ['other_contacts','Other contacts',c=>esc(c.other_contacts)],
 ['items','Items link',c=>agg(c.id).orders.slice(0,6).map(o=>`<span class="chip c">${o.order_no}</span>`).join('')+(agg(c.id).orders.length>6?'…':'')],
 ['rem','Remaining from items TOTAL',c=>{const v=agg(c.id).rem;return v?`<span class="due">${egp(v)}</span>`:'EG£ 0'},'n'],
 ['paid','Total paid',c=>eur0(agg(c.id).paid),'n'],
 ['profit','Total profit',c=>eur0(agg(c.id).profit),'n'],
 ['field12','Field 12',c=>esc(c.field12)]
];
function sortVal(r,k){
 if(TAB==='orders'){if(k==='client')return low(clientsOf(r).map(cname).join(','));if(k==='apx')return +(apx(r).replace('%',''))||-1e9;if(k==='date')return odate(r)||'';if(k==='description')return low(desc(r))}
 else{if(['since','sinceE','rem','paid','profit'].includes(k))return agg(r.id)[k];if(k==='items')return agg(r.id).orders.length}
 const v=r[k];if(v==null||v==='')return null;return typeof v==='string'?low(v):(typeof v==='boolean'?+v:+v);
}
function rows(){
 const q=Q.trim().toLowerCase(),qd=digits(Q),hash=q.match(/^#(\d+)$/);
 let rs=TAB==='orders'?OR:CL;
 if(q){
  if(TAB==='orders')rs=rs.filter(o=>hash?String(o.order_no)===hash[1]:(String(o.order_no).includes(q)||low(desc(o)).includes(q)||low(o.notes).includes(q)||low(o.pickup).includes(q)||clientsOf(o).some(id=>{const c=CMAP.get(id);return c&&(low(c.handle).includes(q)||(qd.length>=4&&digits(c.phone).includes(qd))||('#'+c.client_no)===q)})));
  else rs=rs.filter(c=>hash?String(c.client_no)===hash[1]:(low(c.name).includes(q)||low(c.handle).includes(q)||low(c.address).includes(q)||low(c.other_contacts).includes(q)||(qd.length>=4&&digits(c.phone).includes(qd))));
 }
 const s=SORT[TAB];
 return rs.slice().sort((a,b)=>{const x=sortVal(a,s.k),y=sortVal(b,s.k);if(x===y)return 0;if(x==null)return 1;if(y==null)return -1;return(x<y?-1:1)*s.d});
}
function render(){
 if(!LOADED)return;
 $('t_orders').classList.toggle('on',TAB==='orders');$('t_clients').classList.toggle('on',TAB==='clients');
 $('newb').textContent=TAB==='orders'?'+ New order':'+ New client';
 const rs=rows(),cols=TAB==='orders'?OCOLS:CCOLS(),s=SORT[TAB],shown=rs.slice(0,LIMIT);
 $('cnt').textContent=`${rs.length} ${TAB==='orders'?'order':'client'}${rs.length===1?'':'s'}${Q?' found':''}`;
 const more=rs.length>LIMIT?`<button class="btn more" data-more="1">Show ${Math.min(300,rs.length-LIMIT)} more</button>`:'';
 $('gw').innerHTML=`<table class="grid"><thead><tr>${cols.map((c,i)=>`<th data-sort="${c[0]}" class="${c[3]||''} ${i===0?'first':''}">${esc(c[1])}${s.k===c[0]?`<span class="ar">${s.d>0?'↑':'↓'}</span>`:''}</th>`).join('')}</tr></thead><tbody>${shown.map(r=>`<tr data-open="${r.id}">${cols.map((c,i)=>`<td class="${c[3]||''} ${i===0?'first':''}">${c[2](r)}</td>`).join('')}</tr>`).join('')}</tbody></table>${more}`;
 $('lw').innerHTML=shown.map(r=>TAB==='orders'?orderCard(r):clientCard(r)).join('')+more;
}
function orderCard(o){
 const rem=+o.remain_egp?`<div class="due">${egp(o.remain_egp)}</div>`:'',remE=+o.remain_eur?`<div class="due">${eur(o.remain_eur)}</div>`:'';
 const what=[o.color,o.brand,o.item].filter(Boolean).join(' ');
 return `<div class="card" data-open="${o.id}"><div class="m"><div class="t">#${o.order_no} · ${esc(what||'No item')}</div><div class="s">${esc(clientsOf(o).map(cname).join(', ')||'No client')} · ${dfmt(odate(o))}</div></div><div class="r">${egp(o.sold_egp)}${rem}${remE}</div></div>`;
}
function clientCard(c){
 const a=agg(c.id);
 return `<div class="card" data-open="${c.id}"><div class="m"><div class="t">${esc(c.name||'(no name)')} <span class="idn">#${c.client_no}</span></div><div class="s">${esc([c.phone,c.handle].filter(Boolean).join(' · ')||'No phone')} · ${a.orders.length} order${a.orders.length===1?'':'s'}</div></div><div class="r">${a.rem?`<div class="due">${egp(a.rem)}</div>`:''}${a.remE?`<div class="due">${eur0(a.remE)}</div>`:''}</div></div>`;
}
document.querySelector('main').addEventListener('click',e=>{
 const th=e.target.closest('[data-sort]');if(th){const k=th.dataset.sort,s=SORT[TAB];if(s.k===k)s.d=-s.d;else{s.k=k;s.d=1}render();return}
 if(e.target.closest('[data-more]')){LIMIT+=300;render();return}
 const r=e.target.closest('[data-open]');if(r){STACK=[];openRec(TAB==='orders'?'o':'c',r.dataset.open)}
});
function setTab(t){TAB=t;localStorage.setItem('bb.tab',t);LIMIT=300;$('q').value='';Q='';render();$('gw').scrollTop=0;window.scrollTo(0,0)}
$('t_orders').onclick=()=>setTab('orders');$('t_clients').onclick=()=>setTab('clients');
let qT;$('q').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{Q=e.target.value;LIMIT=300;render()},120)});

/* ---------- record panel ---------- */
let CUR=null,STACK=[];
function openRec(kind,id,push){
 if(push&&CUR)STACK.push(CUR);
 CUR={kind,id};$('panel').classList.add('on');$('veil').classList.add('on');drawPanel();$('panel').querySelector('.pbody').scrollTop=0;
}
function closePanel(){const a=document.activeElement;if(a&&a.blur)a.blur();setTimeout(()=>{CUR=null;STACK=[];$('panel').classList.remove('on');$('veil').classList.remove('on');$('panel').innerHTML=''},0)}
function back(){const a=document.activeElement;if(a&&a.blur)a.blur();setTimeout(()=>{CUR=STACK.pop()||null;if(CUR)drawPanel();else closePanel()},0)}
function refreshPanel(){if(!CUR)return;const ok=CUR.kind==='o'?OMAP.has(CUR.id):CMAP.has(CUR.id);if(!ok){closePanel();return}const a=document.activeElement;if(a&&$('panel').contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;const st=$('panel').querySelector('.pbody');const y=st?st.scrollTop:0;drawPanel();const nb=$('panel').querySelector('.pbody');if(nb)nb.scrollTop=y}
$('veil').onclick=closePanel;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('menu').classList.contains('on'))closeMenu();else if(CUR)closePanel()}});

const fld=(label,inner,cls)=>`<div class="fld ${cls||''}"><label>${esc(label)}</label>${inner}</div>`;
const inp=(f,v,type,extra)=>`<input data-f="${f}" type="${type||'text'}" value="${esc(v==null?'':v)}" ${extra||''}>`;
const numInp=(f,v)=>inp(f,v,'number','inputmode="decimal" step="any"');
const area=(f,v)=>`<textarea data-f="${f}" rows="3">${esc(v||'')}</textarea>`;
function datalist(id,key){const vs=[...new Set(OR.map(o=>(o[key]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));return `<datalist id="${id}">${vs.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`}

function drawPanel(){
 const P=$('panel');if(!CUR){P.innerHTML='';return}
 const backB=STACK.length?`<button class="ico" id="p_back" aria-label="Back">‹</button>`:'';
 if(CUR.kind==='o'){
  const o=OMAP.get(CUR.id);if(!o){closePanel();return}
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">Order ${esc(o.order_no)}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   ${fld('Order number',inp('order_no',o.order_no,'number','inputmode="numeric"'))}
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
  <div class="pfoot"><button class="btn warn" id="p_del">Delete order</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }else{
  const c=CMAP.get(CUR.id);if(!c){closePanel();return}const a=agg(c.id);const ph=digits(c.phone);
  P.innerHTML=`<div class="phead">${backB}<div class="ttl">${esc(c.name||'(no name)')}</div><span class="status" id="psave"></span><button class="ico" id="p_close" aria-label="Close">✕</button></div>
  <div class="pbody">
   <div class="note" style="margin-bottom:10px">Client #${c.client_no}</div>
   <div class="sum">
    <div><div class="k">Remain EGP from #${CUTOFF}</div><div class="v ${a.since?'due':''}">${egp(a.since)}</div></div>
    <div><div class="k">Remain € from #${CUTOFF}</div><div class="v ${a.sinceE?'due':''}">${eur0(a.sinceE)}</div></div>
    <div><div class="k">Total paid</div><div class="v">${eur0(a.paid)}</div></div>
    <div><div class="k">Total profit</div><div class="v">${eur0(a.profit)}</div></div>
   </div>
   ${fld('Name',inp('name',c.name))}
   ${fld('@',inp('handle',c.handle,'text','autocapitalize="off" autocomplete="off"'))}
   ${fld('Address',area('address',c.address))}
   ${fld('Phone #',`<div class="withbtn">${inp('phone',c.phone,'tel')}${ph?`<a href="sms:${esc(ph)}" aria-label="Message">✉</a><a href="tel:${esc(ph)}" aria-label="Call">✆</a>`:''}</div>`)}
   ${fld('Other contacts',area('other_contacts',c.other_contacts))}
   <div class="fld"><div class="lb">Items link (${a.orders.length})</div><div class="orders">${a.orders.map(o=>`<div class="o" data-oo="${o.id}"><span><b>#${o.order_no}</b> ${esc([o.color,o.brand,o.item].filter(Boolean).join(' '))}</span><span>${+o.remain_egp?`<span class="due">${egp(o.remain_egp)}</span>`:(+o.remain_eur?`<span class="due">${eur(o.remain_eur)}</span>`:egp(o.sold_egp))}</span></div>`).join('')||'<div class="note">No orders yet.</div>'}</div><button class="lnk" id="neworder">+ New order for this client</button></div>
   <div class="row2">${fld('Remaining from items TOTAL',`<div class="ro">${egp(a.rem)}</div>`)}${fld('Remain € TOTAL',`<div class="ro">${eur0(a.remE)}</div>`)}</div>
   ${fld('Field 12',inp('field12',c.field12))}
  </div>
  <div class="pfoot"><button class="btn warn" id="p_del">Delete client</button><span class="sp"></span><button class="btn" id="p_done">Done</button></div>`;
 }
}
let PICK2=null;
function clientSlot(o,key){
 const id=o[key];
 if(id){const c=CMAP.get(id);const a=agg(id);
  return `<div class="linkcard"><div class="m" data-oc="${id}"><div class="t">${esc(c?c.name||'(no name)':'Missing client')} <span class="idn">#${c?c.client_no:''}</span></div><div class="note">${esc(c&&c.phone||'')}</div><div class="minis"><div class="mini">Total paid<b>${eur0(a.paid)}</b></div><div class="mini">Total profit<b>${eur0(a.profit)}</b></div><div class="mini">Remain from #${CUTOFF}<b>${egp(a.since)}</b></div></div></div><button class="ico" data-unlink="${key}" aria-label="Remove client">✕</button></div>`}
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
 if(error){if(ps){ps.textContent='Not saved';ps.classList.add('err')}toast(/duplicate key|unique/i.test(error.message)?'That order number is already used.':'Not saved: '+error.message,4000);drawPanel();return null}
 if(table==='bb_orders'){const i=OR.findIndex(x=>x.id===id);if(i>=0)OR[i]=data}else{const i=CL.findIndex(x=>x.id===id);if(i>=0)CL[i]=data}
 index();render();if(ps){ps.textContent='Saved';setTimeout(()=>{const p=$('psave');if(p&&p.textContent==='Saved')p.textContent=''},1500)}
 return data;
}
function readVal(el){
 const f=el.dataset.f;
 if(el.type==='checkbox')return el.checked;
 let v=el.value;
 if(el.type==='number'){v=v.trim();if(v==='')return null;const n=Number(v);return isFinite(n)?(f==='order_no'?Math.round(n):n):undefined}
 if(el.type==='date')return v||null;
 v=v.replace(/\s+$/,'');return v===''?null:v;
}
$('panel').addEventListener('change',async e=>{
 const el=e.target.closest('[data-f]');if(!el||!CUR)return;
 const f=el.dataset.f;let v=readVal(el);if(v===undefined){toast('That is not a number.');return}
 const table=CUR.kind==='o'?'bb_orders':'bb_clients',rec=(CUR.kind==='o'?OMAP:CMAP).get(CUR.id);if(!rec)return;
 if(f==='name'&&v==null)v='';
 if(f==='order_no'&&v==null){toast('An order needs a number.');el.value=rec.order_no;return}
 if(f==='created_on'&&v==null){toast('An order needs a date.');el.value=rec.created_on;return}
 if(rec[f]===v||(rec[f]!=null&&v!=null&&String(rec[f])===String(v)))return;
 const d=await saveField(table,CUR.id,{[f]:v});
 if(d&&CUR&&CUR.kind==='o'){const a=$('apx'),ds=$('desc');if(a)a.textContent=apx(d)||'—';if(ds)ds.textContent=desc(d)||'—';if(f==='order_no')$('panel').querySelector('.ttl').textContent='Order '+d.order_no}
 if(d&&CUR&&CUR.kind==='c'&&f==='name')$('panel').querySelector('.ttl').textContent=d.name||'(no name)';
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
 if(t.closest('#add2')){PICK2=CUR.id;drawPanel();const i=$('panel').querySelector('[data-pick="client2_id"]');if(i)i.focus();return}
 const ul=t.closest('[data-unlink]');if(ul){const key=ul.dataset.unlink;const o=OMAP.get(CUR.id);const patch={[key]:null};if(key==='client_id'&&o.client2_id){patch.client_id=o.client2_id;patch.client2_id=null}await saveField('bb_orders',CUR.id,patch);drawPanel();return}
 const oc=t.closest('[data-oc]');if(oc){openRec('c',oc.dataset.oc,true);return}
 const oo=t.closest('[data-oo]');if(oo){openRec('o',oo.dataset.oo,true);return}
 if(t.closest('#neworder')){const o=await createOrder(CUR.id);if(o)openRec('o',o.id,true);return}
 if(t.closest('#p_del')){
  if(CUR.kind==='o'){const o=OMAP.get(CUR.id);if(!confirm(`Delete order ${o.order_no}? This can't be undone.`))return;
   const{error}=await sb.from('bb_orders').delete().eq('id',o.id);if(error){toast('Not deleted: '+error.message,4000);return}OR=OR.filter(x=>x.id!==o.id)}
  else{const c=CMAP.get(CUR.id),n=agg(c.id).orders.length;if(!confirm(`Delete ${c.name||'this client'}?${n?` Their ${n} order${n>1?'s':''} will stay, with no client.`:''} This can't be undone.`))return;
   const{error}=await sb.from('bb_clients').delete().eq('id',c.id);if(error){toast('Not deleted: '+error.message,4000);return}CL=CL.filter(x=>x.id!==c.id);for(const o of OR){if(o.client_id===c.id){o.client_id=o.client2_id;o.client2_id=null}if(o.client2_id===c.id)o.client2_id=null}}
  index();render();toast('Deleted');if(STACK.length)back();else closePanel();return}
});
document.addEventListener('focusout',e=>{const p=e.target.closest&&e.target.closest('[data-pick]');if(p)setTimeout(()=>{const b=p.nextElementSibling;if(b)b.hidden=true},150)});

async function createOrder(clientId){
 const next=Math.max(0,...OR.map(o=>o.order_no))+1;
 const{data,error}=await sb.from('bb_orders').insert({order_no:next,created_on:todayISO(),client_id:clientId||null}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 OR.push(data);index();render();return data;
}
async function createClient(name){
 const{data,error}=await sb.from('bb_clients').insert({name:name||''}).select().single();
 if(error){toast('Not created: '+error.message,4000);return null}
 CL.push(data);index();render();return data;
}
$('newb').onclick=async()=>{STACK=[];if(TAB==='orders'){const o=await createOrder(null);if(o){openRec('o',o.id);const i=$('panel').querySelector('[data-f="brand"]');if(i)i.focus()}}else{const c=await createClient('');if(c){openRec('c',c.id);const i=$('panel').querySelector('[data-f="name"]');if(i)i.focus()}}};

/* ---------- menu ---------- */
function openMenu(){
 const empty=LOADED&&!CL.length&&!OR.length;
 $('menu').innerHTML=`<div class="info">Signed in as ${esc(EMAIL)}</div>
 <button id="m_refresh">Refresh</button>
 <button id="m_cutoff">Count client "Remain" from order #${CUTOFF}…</button>
 ${empty?'<button id="m_import">Import data file…</button>':''}
 <button id="m_out">Sign out</button>`;
 $('menu').classList.add('on');
}
function closeMenu(){$('menu').classList.remove('on')}
$('menub').onclick=e=>{e.stopPropagation();$('menu').classList.contains('on')?closeMenu():openMenu()};
document.addEventListener('click',e=>{if($('menu').classList.contains('on')&&!e.target.closest('#menu')&&!e.target.closest('#menub'))closeMenu()});
$('menu').addEventListener('click',async e=>{
 const id=e.target.id;closeMenu();
 if(id==='m_refresh')load();
 if(id==='m_cutoff'){const v=prompt('Count the client "Remain from" amounts from which order number?',CUTOFF);if(v&&+v>0){CUTOFF=Math.round(+v);localStorage.setItem('bb.cutoff',CUTOFF);index();render();refreshPanel()}}
 if(id==='m_import')importFile();
 if(id==='m_out'){closePanel();await sb.auth.signOut({scope:'local'});EMAIL='';LOADED=false;CL=[];OR=[];showLogin()}
});

/* one-time import of the merged Airtable data (only offered while both tables are empty) */
function importFile(){
 const f=document.createElement('input');f.type='file';f.accept='.json,application/json';
 f.onchange=async()=>{
  const file=f.files[0];if(!file)return;let d;
  try{d=JSON.parse(await file.text())}catch(e){toast('That file is not readable.');return}
  if(!d||!Array.isArray(d.c)||!Array.isArray(d.o)){toast('That is not the Brandbucket data file.');return}
  if(!confirm(`Import ${d.c.length} clients and ${d.o.length} orders?`))return;
  try{
   status('Importing clients…');
   for(let i=0;i<d.c.length;i+=200){const part=d.c.slice(i,i+200).map(x=>({client_no:x[0],name:x[1]||'',handle:x[2],address:x[3],phone:x[4],other_contacts:x[5],field12:x[6]}));
    const{error}=await sb.from('bb_clients').insert(part);if(error)throw error;status(`Importing clients… ${Math.min(i+200,d.c.length)}/${d.c.length}`)}
   const cs=await fetchAll('bb_clients','client_no');const byNo=new Map(cs.map(c=>[c.client_no,c.id]));
   for(let i=0;i<d.o.length;i+=200){const part=d.o.slice(i,i+200).map(x=>({order_no:x[0],brand:x[1],item:x[2],color:x[3],client_id:x[4]?byNo.get(x[4]):null,client2_id:x[5]?byNo.get(x[5]):null,deposit_egp:x[6],deposit_date:x[7],paid_eur:x[8],sold_egp:x[9],profit_eur:x[10],remain_egp:x[11],remain_eur:x[12],tf_eur:x[13],pickup:x[14],shipped:!!x[15],notes:x[16],created_on:x[17],date_should_be:x[18]}));
    const{error}=await sb.from('bb_orders').insert(part);if(error)throw error;status(`Importing orders… ${Math.min(i+200,d.o.length)}/${d.o.length}`)}
   status('');toast('Import finished');load();
  }catch(e){status('Import stopped: '+(e.message||e),true)}
 };
 f.click();
}

/* ---------- sign-in ---------- */
let RECOVERY=false;
function showLogin(msg,mode){
 document.body.classList.add('out');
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
