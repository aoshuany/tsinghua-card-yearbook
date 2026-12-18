const $=s=>document.querySelector(s), page=$('#page'), dock=$('#controls'), modal=$('#dialog');
const icon=(x,cls='')=>`<svg aria-hidden="true" class="icon ${cls}"><use href="#i-${x}"/></svg>`;
const art=document.createElement('style');art.textContent='.coverart{background-image:url("'+HERO+'")}.quad{background-image:url("'+QUAD+'")}'; art.textContent+='.quad.q4,.quad.q5,.quad.q6,.quad.q7{background-image:url("'+EXTRA+'")}';document.head.append(art);const bonusAtlas=new Image();bonusAtlas.src=EXTRA;
const atlas=new Image();atlas.src=QUAD;
const range=n=>Array.from({length:n},(_,i)=>i), pad=n=>String(n).padStart(2,'0'), yuan=n=>(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const cash=n=>'¥'+yuan(n), sum=a=>a.reduce((s,r)=>s+r.v,0), count=a=>new Set(a.map(r=>r.d)).size;
const china=d=>+d.slice(0,2)+'月'+ +d.slice(2,4)+'日', weekday=d=>'周'+'日一二三四五六'[new Date(2026,+d.slice(0,2)-1,+d.slice(2,4)).getDay()];
const all=raw.map(([s,p,v,b],i)=>({s,b,i:i+1,p,v,n:places[p],d:s.slice(0,4),m:+s.slice(0,2),h:+s.slice(4,6),t:s.slice(4).match(/../g).join(':')}));
const recharges=chargeRows.map(([s,v,b])=>({s,v,b,d:s.slice(0,4),m:+s.slice(0,2),h:+s.slice(4,6),t:s.slice(4).match(/../g).join(':')}));
const CampusDining=(()=>{
 const students='紫荆园 桃李园 清芬园 听涛园 融园 丁香园 闻馨园 双清园'.split(' ');
 const faculty='观畴园 教师餐厅 芝兰园 澜园 寓园 荷园 家园 北园 南园'.split(' ');

 const halls=[...students,...faculty];
 // Directory entries and card activity are kept separate. A site is a roll-up, never proof of a specific vendor.
 const shops=[
  ['清青快餐','清芬园','地下一层'],['清青休闲','桃李园','地下一层'],
  ['清青永和','观畴园','一层北侧'],['清青小火锅','芝兰园','二层南侧'],
  ['清青披萨','紫荆园','地下一层'],['清青咖啡','观畴园','一层南侧'],
  ['清青牛拉','听涛园','二层']
 ];
 const directory=new Map(), labels=new Map();
 const key=x=>String(x??'').normalize('NFKC').replace(/\s+/g,'');
 function put(name,kind,site,floor='',brand='',aliases=[]){
  const v=Object.freeze({name,kind,site,floor,brand});
  directory.set(name,v);
  for(const label of [name,...aliases]){
   const k=key(label);
   if(labels.has(k)&&labels.get(k)!==v)throw Error('Duplicate dining label');
   labels.set(k,v)
  }
 }
 for(const name of halls){
  let [site,floor]=name==='教师餐厅'?['清芬园','三层']:name==='闻馨园'?['观畴园','一层西南角']:[name,''];
  put(name,students.includes(name)?'学生食堂':'教工餐厅',site,floor,'',name.endsWith('园')?[name+'食堂',name+'餐厅']:[])
 }
 for(const [name,site,floor] of shops){
  const variants=[name,name.replace(/^清青/,'清清')];
  if(name==='清青披萨')variants.push('清青比萨','清清比萨');
  const extras=variants.flatMap(x=>[x,x+'餐厅',x+'窗口',site+x,site+floor+x]);
  if(name==='清青快餐')extras.push('清青快餐厅');
  if(name==='清青咖啡')extras.push('清青咖啡厅');
  put(name,'特色餐厅',site,floor,'清青',extras)
 }
 put('玉树园','特色餐厅','玉树园','','',['玉树园餐厅']);
 put('熙春园餐厅','特色餐厅','熙春园餐厅','','',['熙春园']);
 put('面包坊','特色餐厅',null,'','',['水木麦原']);
 put('甲所餐厅','餐厅','甲所餐厅','','',['甲所']);
 const find=name=>labels.get(key(name));
 function identify(row,counters){
  const location=find(row.n);
  // Counter IDs are local to the merchant. Only a supplied, verified name or per-merchant lookup can refine it.
  const code=key(row.windowId), mapped=code?counters?.get(key(row.n))?.get(code):null;
  const counter=find(row.windowName), assigned=find(mapped);
  if(counter&&assigned&&counter!==assigned)return location;
  const exact=counter||assigned;
  if(!exact||location?.brand)return location;
  if(!location || location===exact || (location.name===location.site && location.site===exact.site))return exact;
  return location
 }
 function group(map,k,row){
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(row)
 }
 function ranked(groups){
  return [...groups].map(([n,a])=>({n,a,v:a.reduce((v,r)=>v+r.v,0),days:new Set(a.map(x=>x.d)).size})).sort((a,b)=>b.v-a.v)
 }
 function index(records,counters){
  const byName=new Map(),withQing=new Map(),byRaw=new Map(),byKind=new Map(),match=new Map(),food=[],rest=[],brands=new Map();
  for(const r of records){
   if(r.n==='在线充值')continue;
   group(byRaw,r.n,r);
   const v=identify(r,counters);
   if(!v){rest.push(r); continue}
   match.set(r,v);food.push(r);
   group(byName,v.name,r);group(byKind,v.kind,r);
   group(withQing,v.brand==='清青'?v.site:v.name,r);
   if(v.brand)group(brands,v.name,r)
  }
  const progress=(list,groupMap)=>({hit:list.filter(n=>groupMap.has(n)),left:list.filter(n=>!groupMap.has(n)),total:list.length});
  return {food,rest,match,byRaw,withQing,byName,byKind,brands,rawRank:ranked(byRaw),groupedRank:ranked(withQing),diningRank:ranked(byName),
   students:progress(students,byName),faculty:progress(faculty,byName),halls:progress(halls,byName)}
 }
 return Object.freeze({students,faculty,halls,find,index})
})();

// Exact dormitory records are counted in full. Preserve raw building names on the location chart.
const DormWater=(()=>{
 const key=s=>String(s??'').normalize('NFKC').replace(/[\s·（）()]/g,'').replace(/^清华大学/,'');
 const block=/^(?:(?:第)?(?:[0-9]{1,3}|[一二三四五六七八九十百]+)(?:号|#)?(?:楼[南北东西]楼?|[南北东西]?楼|[南北东西]?栋|[南北东西]座|号|#)|[南北东西]楼|[A-Fa-f]座|楼宇)$/;
 const areas=['西区','南区','紫荆','双清','红杉'];
 function belongs(label,verifiedNames){
  const name=key(label);
  if(!name)return false;
  if(verifiedNames?.has(name))return true;
  if(/(教学|办公|实验|图书|餐厅|商店|超市|打印|洗衣|空调|电费|水电|饮水|开水|门禁|物业|快递|体育|食堂|家属|教工|公寓费|房费|住宿费|充值)/.test(name))return false;
  const base=name.replace(/(?:楼内|公共)?(?:淋浴热水|洗澡热水|淋浴|洗浴|浴室热水|热水|水控)(?:费|机)?$/,'');
  const zone=areas.find(k=>base.startsWith(k));
  const tail=zone?base.slice(zone.length):base;
  const marked=/^(?:学生公寓|学生宿舍|公寓|宿舍|本科生公寓|研究生公寓)/.test(tail);
  if(!zone&&!marked&&!/^[\u4e00-\u9fa5]{1,8}学生(?:公寓|宿舍)/.test(base))return false;
  const suffix=tail.replace(/^(?:[\u4e00-\u9fa5]{0,8}学生公寓|[\u4e00-\u9fa5]{0,8}学生宿舍|本科生公寓|研究生公寓|公寓|宿舍)/,'').replace(/^(?:区|楼)(?=\d)/,'');
  if(!suffix)return marked||base!==name||/学生(?:公寓|宿舍)$/.test(base);
  return block.test(suffix)||/^(?:第)?\d{1,3}(?:号|#)?[南北东西]?$/.test(suffix)
 }
 function collect(rows,verifiedNames){
  const charges=rows.filter(r=>belongs(r.n,verifiedNames));
  const buildings=new Map(),months=Array.from({length:12},()=>[]),hours=Array.from({length:24},()=>[]);
  for(const r of charges){
   if(!buildings.has(r.n))buildings.set(r.n,[]);
   buildings.get(r.n).push(r);
   months[r.m-1]?.push(r);hours[r.h]?.push(r)
  }
  const peak=hours.reduce((best,a,h)=>a.length>hours[best].length?h:best,0);
  return {charges,buildings,months,hours,peak}
 }
 return {belongs,collect}
})();
const ledger=CampusDining.index(all), food=ledger.food, days=[...new Set(all.map(r=>r.d))], day=d=>all.filter(r=>r.d===d), total=sum(all), meals=sum(food);
const venueOrder=ledger.rawRank, realPlace=r=>r.n;
const foodNames=[...new Set(food.map(r=>r.n))].sort();
const nameRank=foodNames.map(n=>{const a=ledger.byRaw.get(n);return {n,i:places.indexOf(n),amt:sum(a),freq:a.length,days:count(a),a}});
const hallScore=ledger.halls.hit.length+'/'+ledger.halls.total;
const months=range(12).map(i=>all.filter(r=>r.m===i+1)), monthTotals=months.map(sum), hourData=range(24).map(i=>all.filter(r=>r.h===i));

const titles=['专辑封面','这一年的账单','钱都吃去哪儿了','餐饮排行榜','饭点时钟','深夜食堂','十二个月的旋律','刷卡日历','时光小票机','同一秒的巧合','记忆挑战','里程碑','我的年度海报'];
const colors=['#353081','#64429c','#ad475b','#96366b','#284696','#195572','#703b99','#4355a1','#ab5345','#4e3a9c','#9a3765','#435097','#613792'];
const sleeves=[0,1,0,0,1,2,3,1,0,2,3,1,3];
let pos=0,bgm=false,musicChoice=false,noticeTimer,melodyTimer,solo=false,posterDesign=0,posterMoney=false;
const shape=(i,cls='')=>`<div class="quad q${i} ${cls}" aria-hidden="true"></div>`;
const glyph=`<svg class="spark" viewBox="0 0 50 50" aria-hidden="true"><path fill="currentColor" d="M25 0C27 19 30 23 50 25C30 27 27 31 25 50C23 31 20 27 0 25C20 23 23 19 25 0"/></svg>`;
const more=(label,fn,ic='next')=>`<button class="link" onclick="${fn}">${label}${icon(ic)}</button>`;
const pill=(label,fn,ic='play',cls='')=>`<button class="pill ${cls}" onclick="${fn}">${icon(ic)}${label}</button>`;
const arrow=(fn,prev=false,label=prev?'上一个':'下一个',disabled=false)=>`<button class="round ${prev?'prev':''}" aria-label="${label}" onclick="${fn}" ${disabled?'disabled':''}>${icon('next')}</button>`;
const eq=()=>`<span class="miniEq" aria-hidden="true">${[9,16,9,21,11,6,14,17,8].map(y=>`<i style="height:${y}px"></i>`).join('')}</span>`;
const chips=(items,current,fn)=>`<div class="chips">${items.map((s,i)=>`<button aria-pressed="${i===current}" onclick="${fn}(${i})">${s}</button>`).join('')}</div>`;
function panel(copy,visual,cls=''){
 return `<section class="scene ${cls}" aria-label="${titles[pos]}"><div class="left"><div class="kicker">${eq()}<span>TRACK ${pad(pos)}</span>${titles[pos]}</div>${copy}</div><div class="right">${visual}</div></section>`
}
function showInfo(title,html){
 $('#dialogTitle').textContent=title;$('#dcontent').innerHTML=html;if(!modal.open)modal.showModal();$('#dcontent').scrollTop=0;
}
function closeDialog(){modal.close()}
modal.onclick=e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog()}};
function tell(msg){clearTimeout(noticeTimer);$('#status').textContent=msg;$('#status').classList.add('shown');noticeTimer=setTimeout(()=>$('#status').classList.remove('shown'),2200)}
function directory(){showInfo('专辑目录',`<div class="catalog longlist">${titles.map((t,i)=>`<button onclick="go(${i})" class="${pos===i?'selected':''}"><span>${pad(i)}</span>${t}${pos===i?eq():icon('next')}</button>`).join('')}</div><div class="bonusbar">${more('年度账单','method()','info')}${more('下一顿吃哪家','pickFood()','shuffle')}</div>`)}
