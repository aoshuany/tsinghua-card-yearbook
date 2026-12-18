const {halls}=CampusDining,
 here=(n,includeQing=false)=>(includeQing?ledger.withQing:ledger.byName).get(CampusDining.find(n)?.name)||[],
 oldNames={'清芬园':'七食堂','听涛园':'十食堂','丁香园':'十四食堂','观畴园':'万人食堂','荷园':'一员工','寓园':'二员工'},
 landmarks={'闻馨园':'观畴园一层西南角','教师餐厅':'清芬园三层','家园':'清华附小南侧','北园':'西北小区西北角','融园':'五道口金融学院院内','熙春园餐厅':'工字厅西侧','甲所餐厅':'甲所餐厅','双清园':'双清公寓附近','紫荆园':'紫荆学生公寓区','桃李园':'紫荆学生公寓区','听涛园':'学堂路与至善路交汇处','观畴园':'西大操场北侧','芝兰园':'紫荆公寓东北侧','南园':'南楼小区南四楼西侧','澜园':'照澜院商业区','荷园':'荷花池畔','玉树园':'紫荆公寓 18 号楼与 19 号楼之间','寓园':'西区家属区'},
 guideType=n=>CampusDining.find(n)?.kind||'';
function crossLink(n){
 const info=CampusDining.find(n);if(hotWater.buildings.has(n))return '<div class="branchLine"><span>洗澡热水</span></div>';
 if(!info)return '';
 const details=[info.kind,info.floor?info.site+info.floor:''].filter(Boolean);
 return `<div class="branchLine"><span>${details.join(' · ')}</span></div>`
}
function albumStamps(){
 const {hit,left,total}=ledger.halls;
 const ordered=hit.slice().sort((l,r)=>here(l)[0].i-here(r)[0].i),seq=[...ordered,...left];
 const first=ordered[0],last=ordered.at(-1);
 const opening=first?`<p>${china(here(first)[0].d)}，<strong>${first}</strong>盖下第一枚章。${hit.length>1?`<br>${china(here(last)[0].d)}，在<strong>${last}</strong>收下第 ${hit.length} 枚。`:''}</p>`:'';
 const from=first&&here(first)[0].d;
 const startDay=from?Date.UTC(2026,+from.slice(0,2)-1,+from.slice(2)):0;
 const early=ordered.filter(n=>{const d=here(n)[0].d;return Date.UTC(2026,+d.slice(0,2)-1,+d.slice(2))-startDay<5*86400000});
 const start=early.length>=2?`<p>从第一笔食堂消费算起，短短五天就去了 <strong>${early.length} 家</strong>食堂。</p>`:'';
 const book=`<div class="board" id="stampArt"><div class="stampBook pagesheet"><div class="stampHead">我的食堂护照<b>2026</b></div>
 <div class="imprints">${seq.map((n,i)=>{const r=here(n)[0];return `<button class="${r?'inked':'vacant'}" style="--tilt:${[-4,2,4,-3,-1,3][i%6]}deg" onclick="stampDetail('${n}')"><b>${n}</b><small>${r?shortDate(r.d):'待点亮'}</small></button>`}).join('')}</div>
 <div class="printTip">${glyph} 点亮的印章里，藏着第一张小票</div></div></div>`;
 return panel(`<h2>清华食堂<br>已解锁 <em>${hit.length} / ${total}</em></h2>${opening}${start}
 <div class="actions">${more('猜猜食堂旧称','oldNamesQuiz()','shuffle')}${food.length?more('食堂出勤表','attendance()'):''}</div>`,book,'atlasPage field');
}
function stampDetail(n,includeQing=false){
 const a=here(n,includeQing),r=a[0],old=oldNames[n],detail=includeQing?[...new Set(a.map(x=>ledger.match.get(x).name))]:[];
 const desc=detail.length>1||detail.length===1&&detail[0]!==n?`<p>${detail.map(label=>label+' '+cash(sum(here(label)))).join('　·　')}</p>`:'';
 showInfo(n+(includeQing&&desc?' · 含清青':guideType(n)?' · '+guideType(n):''),`<div class="notes">${old?`<h4>也有人叫它「${old}」</h4>`:''}${r?
 `<p>${china(r.d)} ${r.t}，这里的第一笔是 <strong>${cash(r.v)}</strong>。全年 ${count(a)} 天，${a.length} 笔，共 ${cash(sum(a))}。</p>${desc||crossLink(n)}<div class="single">${receipt(r.d)}</div>`:
 `<h4>待点亮</h4><p>${landmarks[n]||n}</p>`}</div>`)
}
function oldNamesQuiz(j=0,correct=0){
 const keys=Object.keys(oldNames),oldThree=keys.slice(0,3).flatMap(n=>here(n)),orders=[[2,0,1],[1,4,0],[3,0,2],[4,3,1],[5,3,4],[5,2,4]];
 if(j>=keys.length){showInfo('清华食堂小考',`<div class="notes"><h4>答对了 ${correct} / ${keys.length} 题</h4><p>「七食堂」「十食堂」「十四食堂」这三个老名字加起来，在你的账单里一共响了 <strong>${oldThree.length} 声</strong>，花掉 ${yuan(sum(oldThree))} 元。</p>${keys.map(n=>`<div class="record"><span>${oldNames[n]}</span><b>${n}</b><strong>${here(n).length} 笔</strong></div>`).join('')}${more('再猜一轮','oldNamesQuiz()','replay')}</div>`);return}
 let n=keys[j];showInfo('老清华的叫法　'+(j+1)+' / 6',`<div class="notes"><h4>「${oldNames[n]}」是哪家食堂？</h4>${orders[j].map(k=>`<button class="record guess" onclick="guessOld(${j},${correct},${k})">${keys[k]}${icon('next')}</button>`).join('')}<div id="guessReply" aria-live="polite"></div></div>`)
}
function guessOld(j,c,k){
 let n=Object.keys(oldNames)[j];document.querySelectorAll('.guess').forEach(b=>{b.disabled=true;if(b.textContent.trim()===n)b.style.color='var(--gold)'});
 $('#guessReply').innerHTML=`<p>${j===k?'猜对了！':'答案是 '+n+'。'}你在${n}留下了 ${here(n).length} 笔，共 ${cash(sum(here(n)))}。</p>${more(j===5?'交卷':'下一题','oldNamesQuiz('+(j+1)+','+(c+Number(j===k))+')')}`;
}
const officialLinks=[
 ['清华新闻网 · 清华园的十七个食堂','https://www.tsinghua.edu.cn/info/1179/105737.htm'],
 ['饮食服务中心 · 中心概况','https://www.tsinghua.edu.cn/ysfwzx/'],
 ['学生食堂名录','https://www.tsinghua.edu.cn/ysfwzx/info/1004/1007.htm'],
 ['教工餐厅名录','https://www.tsinghua.edu.cn/ysfwzx/info/1004/1008.htm'],
 ['特色餐厅及清青门店','https://www.tsinghua.edu.cn/ysfwzx/info/1004/1009.htm'],
 ['学生社区管理服务中心 · 公寓洗浴','https://www.tsinghua.edu.cn/xssqglfwzx/info/1043/1176.htm'],
 ['南区、紫荆、双清及红杉公寓','https://www.tsinghua.edu.cn/xssqglfwzx/info/1043/1174.htm'],
 ['清华新闻网 · 西区宿舍','https://www.tsinghua.edu.cn/info/1685/100959.htm']
];
function sources(){
 showInfo('校方资料',`<div class="notes">${officialLinks.map(([title,url])=>`<a class="citePage" href="${url}" target="_blank" rel="noreferrer noopener">${title} ↗</a>`).join('')}</div>`)
}
const siteRank=ledger.groupedRank.map(x=>({...x,amt:x.v})),unmerged=ledger.diningRank.map(x=>({...x,amt:x.v}));
const sameRoof=siteRank.map(site=>{
 const tenants=[...new Set(site.a.map(r=>ledger.match.get(r).name))];
 if(tenants.length<2)return null;
 const byDay=new Map();
 for(const r of site.a){if(!byDay.has(r.d))byDay.set(r.d,[]);byDay.get(r.d).push(r)}
 const who=r=>ledger.match.get(r).name;
 const sec=r=>r.h*3600+(+r.t.slice(3,5))*60+(+r.t.slice(-2));
 const multi=[...byDay].filter(([,list])=>new Set(list.map(who)).size>1);
 const hop=multi.flatMap(([,list])=>list.slice(1).map((r,i)=>({a:list[i],b:r,gap:sec(r)-sec(list[i])}))).filter(x=>who(x.a)!==who(x.b)).sort((x,y)=>x.gap-y.gap)[0];
 return {site,tenants,hop,multi}
}).find(Boolean);
function oneRoof(){
 const {site,tenants,hop,multi}=sameRoof,j=siteRank.indexOf(site),prev=siteRank[j-1],diff=prev&&prev.amt-site.amt;
 const gap=hop?`${Math.floor(hop.gap/60)} 分 ${hop.gap%60} 秒`:'';
 const heading=prev&&diff?`差 <em>${yuan(diff)} 元</em>，<br>就追平${prev.n}。`:`同一栋楼，<br><em>${tenants.length} 个名字</em>。`;
 const oldPos=unmerged.findIndex(o=>o.n===site.n);
 const others=tenants.filter(n=>n!==site.n).map(n=>{const x=CampusDining.find(n);return (x?.floor?x.floor+'的':'')+n});
 const owner=oldPos>=0?`${site.n}原本排第 ${oldPos+1}。加上${others.join('和')}，合计`:`${tenants.join('和')}同在${site.n}，合起来花了`;
 const specialPair=tenants.length===2&&tenants.includes('清青快餐')&&tenants.includes('清芬园');
 const duo=hop?`<p>有 <strong>${multi.length} 天</strong>，${specialPair?'楼上楼下都刷了卡':'在这里刷过不止一家'}。${china(hop.a.d)}，从${ledger.match.get(hop.a).name}到${ledger.match.get(hop.b).name}，只隔了 <strong>${gap}</strong>。</p>`:'';
 return panel(`<h2>${heading}</h2><p>${owner} <strong>${yuan(site.amt)} 元</strong>，在餐饮金额榜排第 ${j+1}。</p>
 ${duo}<div class="actions">${multi.length?more('一起打卡的 '+multi.length+' 天','roofDays()'):''}${hop?slipLink(china(hop.a.d)+'的小票',hop.a.d):''}</div>`,
 `<div class="board roofRanks" id="roofBoth">${roofBars(1)}</div>`,'field roofScene')
}
function roofBars(i){
 const {site,tenants}=sameRoof,arr=i?siteRank:unmerged;
 const show=a=>new Set(a.map(r=>ledger.match.get(r).name)).size>1;
 return chips(['清青单列','清青并入食堂'],i,'roofChange')+`<div class="roofRow roofHead"><span>排名</span><span>餐饮地点</span><span>笔数</span><span>总金额</span></div>${arr.slice(0,6).map(({n,a,amt},j)=>`<button class="roofRow ${(i?n===site.n:tenants.includes(n))?'litRoof':''}" onclick="stampDetail('${n}',${i})"><i>${pad(j+1)}</i><b>${n}${i&&show(a)?' · 含清青':''}</b><span>${a.length}</span><b>${cash(amt)}</b><u style="width:${amt/arr[0].amt*100}%"></u></button>`).join('')}<div class="hint">${i?`${site.n}这一站　${count(site.a)} 天　${site.a.length} 笔　${cash(site.amt)}`:tenants.map(n=>n+' '+cash(sum(here(n)))).join('　＋　')}</div>`
}
function roofChange(i){$('#roofBoth').innerHTML=roofBars(i)}
function roofDays(){
 showInfo('同楼的 '+sameRoof.multi.length+' 天',`<div class="notes">${sameRoof.multi.map(([d,a])=>`<h4>${china(d)}　${cash(sum(a))}</h4>${miniRows(a)}`).join('')}</div>`)
}
