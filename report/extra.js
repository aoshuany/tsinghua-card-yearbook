const shortDate=d=>d.slice(0,2)+'.'+d.slice(2);
const slipLink=(s,d)=>d?more(s,`receiptDialog('${d}')`):'';
function miniRows(rows){return rows.filter(Boolean).map(r=>`<button class="record tinyrow" onclick="receiptDialog('${r.d}')"><span>${shortDate(r.d)}　${r.t}</span><b>${r.n}</b><strong>${cash(r.v)}</strong>${icon('next')}</button>`).join('')}
const extraPrice=v=>yuan(v).replace(/\.00$/,'')+' 元';
const extraClock=r=>r.h*3600+(+r.t.slice(3,5))*60+(+r.t.slice(-2));
const extraTime=r=>Date.UTC(2026,r.m-1,+r.d.slice(-2))/1000+extraClock(r);
function extraSpan(seconds){
 const parts=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
 return parts.map((x,i)=>x?x+[' 天',' 小时',' 分',' 秒'][i]:'').filter(Boolean).join(' ')||'0 秒'
}
function extraMedian(values){
 if(!values.length)return null;
 const a=[...values].sort((a,b)=>a-b),mid=Math.floor(a.length/2);
 return a.length%2?a[mid]:(a[mid-1]+a[mid])/2
}
function extraTop(a,score){return a.reduce((best,r)=>!best||score(r)>score(best)?r:best,null)}
function extraCounts(values){
 const map=new Map();
 for(const v of values)map.set(v,(map.get(v)||0)+1);
 return [...map].sort((a,b)=>b[1]-a[1])
}
const extraSorted=[...all].sort((a,b)=>b.v-a.v);
const large=extraSorted.filter(r=>r.v>=3000);
function champ(){
 const top=extraSorted[0],ties=top?extraSorted.filter(r=>r.v===top.v).length:0;
 const after=top?all.slice(top.i,top.i+2):[];
 const tale=after.length?`紧接着${after.length===2?'的两笔':'的一笔'}，${after.map(r=>`${r.n} ${extraPrice(r.v)}`).join('，')}。`+(after.length===2&&after.every(r=>r.v<100)?`两笔合起来只有 ${extraPrice(sum(after))}。`:''):'它也是这份账单的最后一笔消费。';
 const copy=top?`<h2>单笔冠军，<br><em>${top.n} ${extraPrice(top.v)}</em></h2>
 <p>${china(top.d)} ${top.t.slice(0,5)}，${day(top.d).length===1?'这天的校园卡只响了一声。':`当天第 ${day(top.d).indexOf(top)+1} 笔消费，写下了今年的最高纪录。`}</p>
 <p>${ties>1?`有 <strong>${ties} 笔</strong>并列第一，这是最早的一笔。`:tale}</p>
 <div class="actions">${more('查看单笔榜','bigList()')}${slipLink('翻开当天小票',top.d)}</div>`:'<h2>冠军席，<br><em>虚位以待。</em></h2><p>这份账单里还没有消费。</p>';
 const podium=[1,0,2].filter(i=>extraSorted[i]).map(i=>{
  const r=extraSorted[i],rank=extraSorted.findIndex(x=>x.v===r.v)+1;
  return `<button class="rank${i}" onclick="receiptDialog('${r.d}')"><small>NO. ${pad(rank)}</small><b style="overflow-wrap:anywhere;max-width:100%">${r.n}</b><strong>${cash(r.v)}</strong><span>${shortDate(r.d)}</span></button>`
 }).join('');
 return panel(copy,`<div class="podium">${shape(4,'awardcat')}<div class="prizes" style="justify-content:center">${podium}</div></div>`,'champ')
}
function bigList(){
 const a=large.length?large:extraSorted.slice(0,10),top=a[0],after=top?all.slice(top.i,top.i+2):[];
 const frequent=extraCounts(a.map(r=>r.n))[0];
 showInfo(large.length?'单笔 30 元及以上':'单笔消费榜',`<div class="notes"><p>${a.length} 笔，共 <strong>${cash(sum(a))}</strong>。${frequent?.[1]>1?`其中 ${frequent[1]} 笔来自${frequent[0]}。`:''}</p>${miniRows(a)}${after.length?`<h4>紧跟冠军的小票</h4>${miniRows(after)}`:''}</div>`)
}
const hotWater=DormWater.collect(ledger.rest),waterRows=hotWater.charges,waterSet=new Set(waterRows),otherRows=ledger.rest.filter(r=>!waterSet.has(r));
function nightPairs(){
 const pairs=new Map(),recent=new Map();
 for(const r of all){
  if(ledger.match.has(r))recent.set(r.d,r);
  if(!waterSet.has(r)||r.h<21||pairs.has(r.d))continue;
  const meal=recent.get(r.d);
  if(meal&&extraClock(r)-extraClock(meal)<=7200)pairs.set(r.d,[meal,r,Math.round((extraClock(r)-extraClock(meal))/60)])
 }
 return [...pairs.values()]
}
const waterPairs=nightPairs();
function bath(){
 const a=waterRows,days=count(a),peak=hotWater.peak,late=hotWater.hours[peak],avg=a.length?Math.round(sum(a)/a.length):0;
 const common=extraCounts(waterPairs.map(([meal])=>meal.n))[0];
 const p=waterPairs.length?`有 <strong>${waterPairs.length} 个晚上</strong>，九点后刷热水，往前翻两小时还能找到饭钱。${common[1]>1?`其中 ${common[1]} 晚，最近一笔花在${common[0]}。`:''}`:`${late.length} 笔扣款落在 ${peak} 点这一小时。`;
 const copy=a.length?`<h2>洗澡热水<br>花了 <em id="waterCost">${yuan(sum(a))} 元</em></h2>
 <p>${days} 天，<strong>${a.length} 笔</strong>，平均每笔 <strong>${yuan(avg)} 元</strong>。</p><p>${p}</p>
 <div class="actions">${more('热水月账单','waterMonths()')}${more(waterPairs.length?'晚饭之后':'热水小票','waterNotes()')}</div>`:
 `<h2>这一页，<br><em>留给热水。</em></h2><p>账单里没找到以宿舍楼名记下的扣款。别的支付方式，校园卡可听不见。</p>`;
 const badge=a.length?`<strong>${pad(peak)}:00 – ${pad(peak)}:59</strong><span>扣款最密集的一小时　${late.length} 笔　${cash(sum(late))}</span>`:'<span>暂无宿舍楼扣款</span>';
 return panel(copy,`<div class="waterpane"><div class="bathpic">${shape(5)}<i></i><i></i><i></i><div id="waterNight">${badge}</div></div></div>`,'water')
}
function waterNotes(){
 const star=extraTop(waterPairs,([f,r])=>extraClock(f)-extraClock(r));
 const top=extraTop(waterRows,r=>r.v);
 const story=star?`<h4>饭钱和热水，隔得最近的一晚</h4><p>${china(star[0].d)} ${star[0].t.slice(0,5)}，在${star[0].n}刷了 ${extraPrice(star[0].v)}。${extraSpan(extraClock(star[1])-extraClock(star[0]))} 后，${star[1].n}扣了 ${extraPrice(star[1].v)}。</p>
 ${waterPairs.map(([f,r])=>`<button class="record" onclick="receiptDialog('${r.d}')"><b>${china(r.d)}</b><span>${f.t.slice(0,5)} → ${r.t.slice(0,5)}</span><strong>${cash(r.v)}</strong>${icon('next')}</button>`).join('')}`:'';
 const shortest=waterRows.slice(1).map((r,i)=>[waterRows[i],r,extraClock(r)-extraClock(waterRows[i])]).filter(([x,y,d])=>x.d===y.d&&d>=0&&d<60).sort((a,b)=>a[2]-b[2])[0];
 const shortStory=shortest?`<h4>连着两声，只隔了 ${shortest[2]} 秒</h4>${miniRows(shortest.slice(0,2))}`:'';
 showInfo(star?'晚饭之后':'热水小票',`<div class="notes">${story}${shortStory}${top?`<h4>热水单笔冠军</h4>${miniRows([top])}`:'暂无宿舍楼扣款。'}</div>`)
}
function waterMonths(){
 const m=hotWater.months,v=m.map(sum),most=Math.max(...v),best=v.indexOf(most)+1;
 showInfo('洗澡热水月账单',`<div class="notes"><p>${waterRows.length} 笔，共 <strong>${cash(sum(waterRows))}</strong>。${waterRows.length?`${best} 月最高，花了 ${yuan(most)} 元。`:''}</p>
 <div class="waterlist">${m.map((g,i)=>`<button onclick="waterDetail(${i+1})" ${g.length?'':'disabled'}><b>${i+1} 月</b><span><i style="width:${v[i]*100/(most||1)}%"></i></span><span>${g.length} 笔</span><strong>${cash(v[i])}</strong></button>`).join('')}</div>
 <h4>宿舍楼明细</h4>${[...hotWater.buildings].map(([n,a])=>`<div class="record"><b>${n}</b><span>${a.length} 笔</span><strong>${cash(sum(a))}</strong></div>`).join('')}<p class="sub">合并所有识别出的宿舍楼扣款。每笔对应一次扣费，实际洗浴次数可能不同。</p></div>`)
}
function waterDetail(m){const a=hotWater.months[m-1]||[];showInfo(m+' 月的洗澡热水',`<div class="notes"><h4>${a.length} 笔　${cash(sum(a))}</h4>${miniRows(a)}${more('回到月账单','waterMonths()','list')}</div>`)}
const extraKnown=all.filter(r=>Number.isFinite(r.b)),extraLow=extraTop(extraKnown,r=>-r.b),extraHigh=extraTop(extraKnown,r=>r.b);
const extraLoads=recharges.filter(r=>Number.isFinite(r.b)).map(r=>({...r,prior:r.b-r.v}));
const extraRescue=extraLow?recharges.find(r=>r.s>extraLow.s):null;
const extraLinked=extraRescue&&extraRescue.b!=null&&extraRescue.b-extraRescue.v===extraLow.b&&(!all[extraLow.i]||all[extraLow.i].s>extraRescue.s);
const extraBalances=(()=>{
 if(extraLow){
  const low=['最低余额',extraLow,extraLow.n+'扣款后',extraLow.b];
  if(extraLinked)return [['充值前',...low.slice(1)],['充值后',extraRescue,'充值后',extraRescue.b]];
  if(extraHigh.b>extraLow.b)return [low,['最高余额',extraHigh,extraHigh.n+'扣款后',extraHigh.b]];
  return [low]
 }
 if(extraLoads.length){const r=extraTop(extraLoads,r=>-r.prior);return [['充值前',r,'充值前',r.prior],['充值后',r,'充值后',r.b]]}
 return []
})();
function balancePage(){
 const n=recharges.length,left=extraLoads.filter(r=>r.prior<1000).length;
 const same=n>1&&recharges.every(r=>r.v===recharges[0].v);
 const title=extraLow?`最低的一刻，<br>卡里还有<em>${extraPrice(extraLow.b)}</em>。`:n?`卡里充进了<br><em>${extraPrice(sum(recharges))}</em>。`:'余额曲线，<br><em>暂时留白。</em>';
 const lowStory=extraLow?`<p>${china(extraLow.d)} ${extraLow.t.slice(0,5)}，${extraLow.n}扣掉 ${extraPrice(extraLow.v)}，留下了记录里最低的消费后余额。${extraLinked?`${extraRescue.d===extraLow.d?'当天':china(extraRescue.d)}你又充了 <strong>${extraPrice(extraRescue.v)}</strong>。`:''}</p>`:'<p>这份账单里，没有可以比较的消费后余额。</p>';
 const loads=n?`充值 ${n} 次，${same?`每次都是 ${extraPrice(recharges[0].v)}`:`合计 ${extraPrice(sum(recharges))}`}。${extraLoads.length?`${extraLoads.length!==n?`有余额的 ${extraLoads.length} 次中，`:''}<strong>${left} 次</strong>充值前不足 10 元。`:''}`:'账单里没有充值记录。';
 const toggle=extraBalances.length>1;
 return panel(`<h2>${title}</h2>${lowStory}<p>${loads}</p>${n?more(extraLoads.length?'剩多少钱时会充值？':'翻开充值记录','balanceStory()'):''}`,
 `<div class="balance"><button class="piggy" ${toggle?'onclick="balanceAt(1-beforeAfter)" aria-label="切换余额"':'disabled'}>${shape(6)}<div id="balanceValue"></div></button><div id="balanceTabs"></div></div>`,'funds')
}
let beforeAfter=0;
function balanceAt(i=0){
 beforeAfter=extraBalances[i]?i:0;
 const state=extraBalances[beforeAfter];
 $('#balanceValue').innerHTML=state?`<span>${china(state[1].d)}　${state[1].t.slice(0,5)}　${state[2]}</span><strong>${cash(state[3])}</strong>`:`<span>${recharges.length?'累计充值':'暂无余额信息'}</span><strong>${recharges.length?cash(sum(recharges)):'—'}</strong>`;
 $('#balanceTabs').innerHTML=extraBalances.length>1?chips(extraBalances.map(s=>s[0]),beforeAfter,'balanceAt'):'';
 if(beforeAfter){if(bgm)sound.chime(2);burst(.72,.5,22)}
}
function balanceStory(){
 const n=extraLoads.length,mid=extraMedian(extraLoads.map(r=>r.prior)),rich=extraTop(extraLoads,r=>r.prior);
 const bins=[['不到 1 元',-Infinity,100],['1 元到不足 5 元',100,500],['5 元到不足 10 元',500,1000],['10 元到不足 20 元',1000,2000],['20 元及以上',2000,Infinity]];
 const story=n?`<p>有 ${n} 次能从充值后余额倒推出充值前余额，中位数${Number.isInteger(mid)?'是':'约为'} <strong>${yuan(Math.round(mid))} 元</strong>。</p>
 <div class="rows">${bins.map(([s,l,h])=>{const c=extraLoads.filter(r=>r.prior>=l&&r.prior<h).length;return `<div><span>${s}</span><b>${c} 次</b><strong>${(100*c/n).toFixed(1)}%</strong></div>`}).join('')}</div>
 <h4>充值前余额最高的一回</h4><p>${china(rich.d)}，卡里还有 ${extraPrice(rich.prior)}，你又充了 ${extraPrice(rich.v)}。</p>`:'';
 showInfo('你习惯什么时候充值？',`<div class="notes">${story}<h4>${recharges.length} 次充值　${cash(sum(recharges))}</h4>${recharges.map(r=>`<div class="record"><b>${china(r.d)}</b><span>${r.t}</span><strong>+${cash(r.v)}</strong></div>`).join('')}</div>`)
}
const extraCoinPool=food.some(r=>r.v<100)?food:all;
const extraCoinCut=extraCoinPool.length?Math.floor(extraSorted.at(-1).v/100)+1:1;
const extraCoins=extraCoinPool.filter(r=>r.v<extraCoinCut*100);
const extraLimit=Math.max(2,Math.floor((extraSorted[0]?.v||0)/100)+1);
const extraDefault=Math.min(extraLimit,Math.max(5,extraCoinCut));
function smallMoney(){
 const a=extraCoins,mid=extraMedian(all.map(r=>r.v));
 const scope=extraCoinPool===food?'餐饮消费':'消费',amount=sum(a);
 const tale=a.length>1&&amount===mid?`全加起来，恰好等于 <strong>${all.length} 笔消费的中位数</strong>。`:all.length>1?`所有消费的单笔中位数${Number.isInteger(mid)?'是':'约为'} <strong>${extraPrice(Math.round(mid))}</strong>。`:'';
 return panel(`<h2><em>${a.length} 笔</em>${extraCoinCut===1?'零钱':'小票'}，<br>合计 <em>${extraPrice(amount)}</em>。</h2>
 <p>${a.length?`低于 ${extraCoinCut} 元的${scope}，分布在 ${count(a)} 天里。${tale}`:'这份账单里还没有消费。'}</p>
 <p>拖一拖滑块，看看多少张小票能凑出一半的花费。</p>${a.length?more(`拆开这 ${a.length} 笔消费`,'coins()'):''}`,
 `<div class="board smallboard"><div id="changeRead"></div><div class="slider"><label for="limit">单笔低于 <b id="coinLimit">${extraDefault} 元</b></label><input id="limit" type="range" min="1" max="${extraLimit}" value="${extraDefault}" step="1" oninput="amountShow(+this.value)"><div><span>1 元</span><span>${extraLimit} 元</span></div></div><div class="hint">比较全部消费中的笔数与金额</div></div>`,'change')
}
function amountShow(k=extraDefault){
 k=Math.min(extraLimit,Math.max(1,k));
 let a=all.filter(r=>r.v<k*100);$('#coinLimit').textContent=k+' 元';$('#limit').value=k;
 $('#changeRead').innerHTML=`<div class="readline"><strong>${a.length} 笔</strong><span>共 ${cash(sum(a))}</span></div>${[['笔数占比',a.length/(all.length||1)],['金额占比',sum(a)/(total||1)]].map(([s,f])=>`<div class="meter"><div>${s}<strong>${(100*f).toFixed(1)}%</strong></div><i><b style="width:${f*100}%"></b></i></div>`).join('')}`
}
function coins(){
 const a=extraCoins,counts=extraCounts(a.map(r=>r.v));
 showInfo(`低于 ${extraCoinCut} 元的${extraCoinPool===food?'餐饮':''}消费`,`<div class="notes"><p>${counts.slice(0,5).map(([v,n])=>`${n} 笔 ${extraPrice(v)}`).join('、')}${counts.length>5?'等':''}。共 ${counts.length} 种金额，合计 ${extraPrice(sum(a))}。</p>${miniRows(a)}</div>`)
}
const labels=[...'一二三四五六日'].map(s=>'周'+s);
const weeks=labels.map(s=>{let a=(food.length?food:all).filter(r=>weekday(r.d)===s);return {a,names:[...new Set(a.map(r=>r.n))]}});
const extraWeek=weeks.indexOf(extraTop(weeks,w=>w.names.length));
function weekSong(){
 const w=weeks[extraWeek],pool=food.length?food:all,allNames=[...new Set(pool.map(r=>r.n))];
 const missing=allNames.filter(n=>!w.names.includes(n)),topic=food.length?'餐饮':'';
 const missed=missing.length===1?pool.filter(r=>r.n===missing[0]):[];
 const trail=missed.length?`少的那家是<strong>${missing[0]}</strong>，${missed.length} 笔记录落在${[...new Set(missed.map(r=>weekday(r.d)))].join('、')}。`:'';
 const s=labels[extraWeek],n=w.names.length;
 const least=extraTop(weeks.filter(g=>g.names.length),g=>-g.names.length);
 const finale=least&&least.names.length<n?`<p>到了${labels[weeks.indexOf(least)]}，${count(least.a)} 天里，出现了 <strong>${least.names.length} 个</strong>地点。</p>`:'';
 return panel(`<h2>只看<em>${s}</em>，<br>${!n?'还没刷卡。':!missing.length?'就集齐了。':missing.length===1?'差一个就集齐了。':`去了 ${n} 个地方。`}</h2>
 <p>${count(w.a)} 个有${topic}消费的${s}，集齐了 ${allNames.length} 个${topic}地点中的 <strong>${n} 个</strong>。${trail}</p>
 ${finale}${more('一周七天，哪天花得最多？','weekMoney()')}`,
 `<div class="board weekBoard"><div id="weekRead"></div><div class="weekdayBars">${weeks.map(({names},i)=>`<button onclick="weekAt(${i})"><span style="height:${names.length/Math.max(1,allNames.length)*100}%"><b>${names.length}</b></span><small>${labels[i]}</small></button>`).join('')}</div><div class="hint">点选星期，看看你刷过哪几家</div></div>`,'week')
}
function weekAt(i=extraWeek){
 let {a,names}=weeks[i]||weeks[extraWeek];
 $('#weekRead').innerHTML=`<div class="readline"><strong>${labels[i]}　${names.length} 个</strong><span>${count(a)} 天　${a.length} 笔</span></div><p style="overflow-wrap:anywhere">${names.join('、')||'这一天还没有记录'}</p>`;
 document.querySelectorAll('.weekdayBars button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
function weekMoney(){
 const groups=labels.map(s=>{const a=all.filter(r=>weekday(r.d)===s),d=count(a);return {s,a,d,v:sum(a),avg:d?Math.round(sum(a)/d):null}});
 const active=groups.filter(g=>g.d),best=extraTop(active,g=>g.v),high=extraTop(active,g=>g.avg);
 const same=active.filter(g=>g.avg===best?.avg),tie=same.length>1;
 const avg=tie?`按有消费的天数算，${same.map(g=>g.s).join('和')}日均都是 <strong>${extraPrice(best.avg)}</strong>。`:high?`只看有消费的日子，${high.s}日均最高，达到 <strong>${extraPrice(high.avg)}</strong>。`:'';
 showInfo(tie?'日均花费，打了个平手':'一周消费排行榜',`<div class="notes"><p>${best?`算上所有消费，${best.s}总额最高。${avg}`:'暂无消费。'}</p>
 <div class="weektable"><div><span>星期</span><span>天数</span><span>笔数</span><span>总额</span><span>日均</span></div>${groups.map(g=>`<div style="color:${g===best||(tie&&same.includes(g))?'var(--gold)':'inherit'}"><b>${g.s}</b><span>${g.d}</span><span>${g.a.length}</span><span>${yuan(g.v)}</span><span>${g.d?yuan(g.avg):'—'}</span></div>`).join('')}</div><p class="sub">金额单位为元，日均四舍五入到分。</p></div>`)
}
const foodDays=days.map(d=>[d,[...new Set(day(d).filter(r=>ledger.match.has(r)).map(r=>r.n))]]).filter(([d,list])=>list.length);
const pairings=(()=>{
 const groups=new Map();
 for(const [d,names] of foodDays){
  const sorted=[...names].sort();
  sorted.forEach((a,i)=>sorted.slice(i+1).forEach(b=>{
   const key=JSON.stringify([a,b]);
   if(!groups.has(key))groups.set(key,{a,b,ds:[]});
   groups.get(key).ds.push(d)
  }))
 }
 return [...groups.values()].sort((x,y)=>y.ds.length-x.ds.length)
})();
function duos(){
 const pair=pairings[0],multi=foodDays.filter(([,g])=>g.length>1).length;
 let copy=food.length?`<h2>每天，<br><em>只选一家。</em></h2><p>这 ${foodDays.length} 个有餐饮记录的日子里，每天都只出现一个餐饮地点。</p>${slipLink('翻开第一天',foodDays[0][0])}`:'<h2>饭搭子，<br><em>等你开饭。</em></h2><p>暂时没有可配对的餐饮记录。</p>';
 if(pair){
  const {a,b,ds}=pair,first=foodDays.filter(([,g])=>g.includes(a)&&g.includes(b)&&g.indexOf(a)<g.indexOf(b)).length;
  const order=first&&first!==ds.length?`${first} 天是${a}先，${ds.length-first} 天是${b}先。`:`${first?a:b}${ds.length>1?'每次都':''}先出场。`;
  copy=`<h2>谁和<em>${b}</em><br>最有默契？</h2><p><strong>${a}</strong>和${b}有 <strong>${ds.length} 天</strong>同时出现在账单里。${order}</p>
  <p>${foodDays.length} 个有餐饮消费的日子里，有 <strong>${multi} 天</strong>刷过至少两个地方。</p>
  ${more('查看全部搭档','duoList()')}`
 }
 return panel(copy,`<div class="duoBoard">${shape(7,'friends')}<div>${pairings.slice(0,3).map(pairLine).join('')}</div></div>`,'duos')
}
function pairLine(x,i){return `<button class="record" onclick="duoDetail(${i})"><span>${x.a} <em>×</em> ${x.b}</span><b>${x.ds.length} 天</b>${icon('next')}</button>`}
function duoList(){
 showInfo('同一天出现的食堂搭档',`<div class="notes"><p>同一天出现的饭搭子，一共 <strong>${pairings.length} 对</strong>组合。</p>${pairings.map(pairLine).join('')}</div>`)
}
function duoDetail(i){
 const x=pairings[i];if(!x)return duoList();
 showInfo(x.a+' × '+x.b,`<div class="notes"><p>一共 ${x.ds.length} 天。点日期，翻开当天的小票。</p>${x.ds.map(d=>{let s=foodDays.find(q=>q[0]===d)[1].filter(n=>n===x.a||n===x.b);return `<button class="record" onclick="receiptDialog('${d}')"><span>${china(d)}</span><b>${s.join(' → ')}</b>${icon('next')}</button>`}).join('')}${more('全部搭档','duoList()','list')}</div>`)
}
const halvesInfo=[food.filter(r=>r.m<=6),food.filter(r=>r.m>6)];
const extraRank=a=>extraCounts(a.map(r=>r.n));
const extraHalfRanks=halvesInfo.map(extraRank);
const extraQuarterRanks=range(4).map(q=>extraRank(food.filter(r=>Math.floor((r.m-1)/3)===q)));
function halves(){
 const [a,b]=extraHalfRanks;
 let heading='餐饮榜，<br><em>等你开饭。</em>',story='还没找到可以上榜的餐饮地点。',tail='';
 if(a.length&&b.length){
  const changed=a[0][0]!==b[0][0],runner=!changed&&a[1]&&b[1]&&a[1][0]!==b[1][0]&&[a,b].every(g=>g[0][1]>g[1][1]&&g[1][1]!==g[2]?.[1]);
  const i=runner?1:0,rank=runner?'第二':'第一',both=a[0][0]===b[0][0];
  const show=(g)=>`${g[i][0]}以 <strong>${g[i][1]} 笔</strong>${g[i][1]===g[i+1]?.[1]?'并列':''}排${rank}`;
  heading=runner?`亚军换人了，<br><em>${b[i][0]}</em>上场。`:both?`两个半年的<br>榜首都有<em>${a[0][0]}</em>。`:'上半年和下半年，<br><em>谁排第一？</em>';
  story=`上半年，${show(a)}。下半年，${show(b)}。`;
  const q=extraQuarterRanks.findIndex(g=>g.length>1&&g[0][1]===g[1][1]);
  if(q>=0){const g=extraQuarterRanks[q];tail=`${q*3+1} 至 ${q*3+3} 月，${g[0][0]}和${g[1][0]}各 <strong>${g[0][1]} 笔</strong>，并列第一。`}
  else if(runner)tail=`榜首始终有${a[0][0]}的位置。`
 }else if(food.length){
  const g=a.length?a:b;
  heading=`<em>${g[0][0]}</em><br>冲上榜首。`;
  story=`餐饮记录集中在${a.length?'上':'下'}半年，${g[0][0]}以 <strong>${g[0][1]} 笔</strong>${g[0][1]===g[1]?.[1]?'并列':''}排在第一。`
 }
 return panel(`<h2>${heading}</h2><p>${story}</p>${tail?`<p>${tail}</p>`:''}${food.length?more('看四个季度的前三名','quarters()'):''}`,`<div class="board" id="compare"></div>`,'halves')
}
function halvesShow(i=0){
 const active=[...new Set([...extraHalfRanks.flatMap(g=>g.slice(0,2).map(([n])=>n)),...extraRank(food).map(([n])=>n)])].slice(0,4);
 const pairs=active.map(n=>halvesInfo.map(a=>a.filter(r=>r.n===n)));
 const vals=pairs.map(p=>p.map((g,j)=>[g.length,sum(g),100*g.length/(halvesInfo[j].length||1)][i])),top=Math.max(1,...vals.flat());
 const hint=food.length?`上半年 ${halvesInfo[0].length} 笔 · 下半年 ${halvesInfo[1].length} 笔 · 末笔餐饮 ${china(food.at(-1).d)}`:'暂无餐饮记录';
 $('#compare').innerHTML=chips(['餐饮笔数','消费金额','笔数占比'],i,'halvesShow')+`<div class="vshead"><span>1 至 6 月</span><span>7 至 12 月</span></div>${vals.map(([a,b],j)=>`<div class="vsline"><button onclick="placeDetail(${places.indexOf(active[j])})"><span>${fmt(a,0)}</span><b>${active[j]}</b><strong>${fmt(b,1)}</strong></button><div><i style="width:${a/top*50}%"></i><i style="width:${b/top*50}%"></i></div></div>`).join('')}<div class="hint">${hint}</div>`;
 function fmt(v,j){return [v+' 笔',cash(v),halvesInfo[j].length?v.toFixed(1)+'%':'—'][i]}
}
function quarters(){
 showInfo('四季食堂榜',`<div class="notes"><p>按餐饮笔数排出每季前三名，同样的笔数并列。</p>${extraQuarterRanks.map((ranks,q)=>{
  const cut=ranks[2]?.[1]||1;
  return `<h4>${q*3+1} 至 ${q*3+3} 月</h4>${ranks.filter(x=>x[1]>=cut).map(([n,c])=>`<button class="record" onclick="placeDetail(${places.indexOf(n)})"><b>${ranks.findIndex(x=>x[1]===c)+1}　${n}</b><span>${c} 笔</span>${icon('next')}</button>`).join('')||'<p>没有餐饮记录</p>'}`
 }).join('')}</div>`)
}
function attendance(name){
 const winner=nameRank.find(r=>r.n===name)||extraTop([...nameRank].sort((a,b)=>b.freq-a.freq),r=>new Set(r.a.map(x=>x.m)).size);
 if(!winner)return showInfo('食堂出勤表','<p>暂无餐饮记录。</p>');
 const n=winner.n,g=months.map(a=>a.filter(r=>r.n===n)),peak=extraTop(g,a=>a.length),active=g.filter(a=>a.length).length;
 showInfo(n+'的 12 个月',`<div class="notes"><p>${active===12?`从一月到十二月，月月都有${n}。`:`有 ${active} 个月的账单里出现了${n}。`}消费最频繁的是 ${g.indexOf(peak)+1} 月，共 ${peak.length} 笔。</p>${g.map((a,i)=>`<div class="record"><b>${i+1} 月</b><span>${count(a)} 天</span><span>${a.length} 笔</span><strong>${cash(sum(a))}</strong></div>`).join('')}</div>`)
}
function extraAdjacent(a,test=()=>true){
 let best=null;
 for(let j=1;j<a.length;j++){
  const x=a[j-1],y=a[j];
  if(!test(x,y))continue;
  const gap=extraTime(y)-extraTime(x);
  if(!best||gap<best.gap)best={x,y,gap}
 }
 return best
}
const extraSprint=(()=>{
 const pairs=[];let j=0;
 for(const x of recharges){
  while(j<all.length&&all[j].s<=x.s)j++;
  const y=all[j];
  if(y)pairs.push({x,y,gap:extraTime(y)-extraTime(x)})
 }
 return pairs
})();
const extraRuns=[
 [extraTop(extraSprint,p=>-p.gap),'充值再刷','从充值到下一笔消费'],
 [extraAdjacent(all),'连续两笔','相邻两笔消费间隔最短'],
 [extraAdjacent(food,(x,y)=>x.n!==y.n),'换家食堂','相邻餐饮换地点最快']
].filter(([p])=>p);
const races=extraRuns.map(([{x,y,gap},label,title])=>[
 extraSpan(gap),x.d===y.d?china(x.d):shortDate(x.d)+' → '+shortDate(y.d),x.t,(x.n||'充值')+' '+extraPrice(x.v),y.t,y.n+' '+extraPrice(y.v),y.d,title
]);
function speed(){
 let copy=all.length?`<h2>这里只有<br><em>一声“嘀”。</em></h2><p>${china(all[0].d)} ${all[0].t}，${all[0].n}留下了这笔 ${extraPrice(all[0].v)} 的消费。</p>`:'<h2>秒表，<br><em>等你按下。</em></h2><p>暂时没有消费可计时。</p>';
 if(races.length){
  const [{x,y,gap}]=extraRuns[0],reloaded=extraSprint.length>0,quick=extraSprint.filter(p=>p.gap<60).length;
  const title=reloaded?'充值到消费':'两声“嘀”之间';
  const prior=reloaded&&Number.isFinite(x.b)?`余额 ${extraPrice(x.b-x.v)}，`:'';
  const first=reloaded?`充进 ${extraPrice(x.v)}`:`在${x.n}刷了 ${extraPrice(x.v)}`;
  const countStory=quick?`有 <strong>${quick} 次</strong>，充值还不到一分钟，校园卡又响了一声“嘀”。`:races.length>1?'再点一下，看看别的速度纪录。':'';
  copy=`<h2>${title}，<br>最快 <em>${extraSpan(gap)}</em>。</h2><p>${china(x.d)} ${x.t.slice(0,5)}，${prior}${first}。${x.d===y.d?'下一笔':china(y.d)}在${y.n}，花了 ${extraPrice(y.v)}。</p>${countStory?`<p>${countStory}</p>`:''}`
 }
 return panel(copy,`<div class="board" id="race"></div>`,'speed')
}
function speedAt(i=0){
 if(!races.length){$('#race').innerHTML=`<div class="speedread">再有一笔，就能开始计时。</div>${miniRows(all)}`;return}
 if(!races[i])i=0;
 let [v,d,t1,x,t2,y,k,title]=races[i];
 const start=extraRuns[i][0].x;
 const links=start.d!==k&&start.n?slipLink('前一张小票',start.d)+slipLink('后一张小票',k):slipLink('查看当天的消费',k);
 $('#race').innerHTML=chips(extraRuns.map(a=>a[1]),i,'speedAt')+`<div class="speedread"><div>${d}　${title}</div><strong${v.length>10?' style="font-size:1.9em"':''}>${v}</strong><div class="tape"><i></i></div><div class="twoTimes"><span><b>${t1}</b>${x}</span><span><b>${t2}</b>${y}</span></div></div>${links}`
}
// Keep the actual row references, since two different taps can share a timestamp.
const extraClues=(()=>{
 const clues=[];
 const add=(v,h,p,rows)=>clues.push([v,h,p,rows.map(r=>r.s),rows]);
 const triple=all.find(r=>r.h===+r.t.slice(3,5)&&r.h*100===r.v);
 if(triple){
  const a=day(triple.d);
  add(triple.t.slice(0,5),`${triple.n}的三个 ${triple.h}`,`${china(triple.d)}，${triple.h} 点 ${triple.h} 分，正好扣了 ${extraPrice(triple.v)}。这是当天 ${a.length} 笔消费里的第 ${a.indexOf(triple)+1} 笔。`,[triple])
 }
 const same=new Map();
 for(const r of all){
  const k=JSON.stringify([r.d.slice(-2),r.t.slice(0,5),r.n,r.v]);
  const p=same.get(k);
  if(p&&p.d!==r.d){
   add(r.t.slice(0,5),`两张小票，都在 ${+r.d.slice(-2)} 号`,`${china(p.d)}和${china(r.d)}，同一分钟，同一个地点，连 ${extraPrice(r.v)} 的金额都对上了。`,[p,r]);break
  }
  same.set(k,r)
 }
 const waterClock=[...waterRows].sort((a,b)=>extraClock(a)-extraClock(b));
 let near=null;
 for(let j=1;j<waterClock.length;j++){
  const a=waterClock[j-1],b=waterClock[j],gap=extraClock(b)-extraClock(a);
  if(a.d!==b.d&&gap<60&&(!near||gap<near.gap))near={a,b,gap}
 }
 if(near){
  const [x,y]=[near.a,near.b].sort((a,b)=>a.s.localeCompare(b.s));
  const span=Math.round((extraTime(y)-extraTime(x))/86400);
  add(x.t.slice(0,5),`相隔 ${span} 天，${near.gap?`只差 ${near.gap} 秒`:'同一秒'}`,`${china(x.d)}和${china(y.d)}，两笔热水扣款的时刻${near.gap?`只差 ${near.gap} 秒`:'完全相同'}。`,[x,y])
 }
 const cross=extraAdjacent(food,(x,y)=>x.d!==y.d);
 if(cross){
  const {x,y,gap}=cross;
  add(`${pad(x.h)} → ${pad(y.h)}`,'隔天再见，最快的一回',`${china(x.d)}在${x.n}，下一笔餐饮是${china(y.d)}的${y.n}。相隔 ${extraSpan(gap)}，是跨日相邻餐饮中最短的间隔。`,[x,y])
 }
 if(clues.length<4&&all.length){
  const [v,n]=extraCounts(all.map(r=>r.v))[0];
  if(n>1)add(cash(v),'最熟悉的金额',`有 ${n} 张小票写着这个金额。第一次和最后一次出现，分别落在下面这两张小票上。`,[all.find(r=>r.v===v),all.filter(r=>r.v===v).at(-1)])
 }
 if(clues.length<4&&all.length>1){
  const early=extraTop(all,r=>-extraClock(r)),late=extraTop(all,extraClock);
  if(early!==late)add(early.t.slice(0,5),'把小票按钟点摊开',`一天的表盘上，最早一笔来自${early.n}，最晚一笔来自${late.n}。`,[early,late])
 }
 if(clues.length<4&&all.length){
  const r=all[0];
  if(!clues.length||all.length>1)add(r.t.slice(0,5),'账单的第一声',`${china(r.d)}，${weekday(r.d)}。这份账单的故事从${r.n}的一笔 ${extraPrice(r.v)} 开始。`,[r])
 }
 if(!clues.length)add('—','空白小票','账单里还没有消费，暂时没有可以破译的暗号。',[]);
 return clues
})();
const riddles=extraClues;
function secret(){
 const [v,h,p,s,rows]=riddles[0],r=rows[0],next=riddles[1];
 const title=r?`<em>${v}</em><br>${h}。`:'藏在小票里的<br><em>小巧合。</em>';
 const body=r&&r.h===+r.t.slice(3,5)&&r.h*100===r.v?`${china(r.d)}，${weekday(r.d)}。当时间里的两个数字碰了头，你猜这笔消费会是多少？`:r?`${china(r.d)}的这张小票，记下了${r.n}的一声“嘀”。`:p;
 return panel(`<h2>${title}</h2><p>${body}</p>${next?`<p>下一条线索是「${next[1]}」。翻一翻，看看小票里还藏着什么。</p>`:''}`,
 `<div class="board" id="secrets"></div>`,'secret')
}
function secretAt(i=0){
 const n=riddles.length;
 i=((i%n)+n)%n;
 const [v,h,p,s,rows]=riddles[i];
 $('#secrets').innerHTML=`<div class="counterNav">${arrow('secretAt('+(i+n-1)%n+')',true,'上一条巧合',n===1)}<b>隐藏曲目　${pad(i+1)} / ${pad(n)}</b>${arrow('secretAt('+(i+1)%n+')',false,'下一条巧合',n===1)}</div><div class="secretBody"><strong>${v}</strong><h3>${h}</h3><p>${p}</p>${miniRows(rows)}</div>`
}
