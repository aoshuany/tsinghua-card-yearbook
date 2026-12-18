// Dates in the ledger are local campus dates. Use UTC for arithmetic only.
const storyFirst=all[0], storyLast=all.at(-1);
const storyDot=d=>d.slice(0,2)+'.'+d.slice(2);
const storyRange=storyFirst.d===storyLast.d?'2026.'+storyDot(storyFirst.d):'2026.'+storyDot(storyFirst.d)+' — 2026.'+storyDot(storyLast.d);
const storyDayNo=d=>Date.UTC(2026,+d.slice(0,2)-1,+d.slice(2))/86400000;
const storyShift=(d,n)=>new Date((storyDayNo(d)+n)*86400000).toISOString().slice(5,10).replace('-','');
const storySeconds=r=>r.h*3600+Number(r.t.slice(3,5))*60+Number(r.t.slice(-2));
const storySpan=(a,b)=>a===b?china(a):china(a)+'至'+china(b);
const storyTime=r=>r.t.slice(0,5);
const storyRate=(n,base)=>base?100*n/base:0;
const storyPct=n=>n>0&&n<0.05?'＜0.1':n<100&&n>=99.95?'＞99.9':n.toFixed(1);
const storyCash=v=>yuan(v).replace(/\.00$/,'')+' 元';
const storyShort=(s,max=8)=>[...s].length<=max?s:[...s].slice(0,max-1).join('')+'…';
function storyGroup(rows,getKey){
 const out=new Map();
 for(const r of rows){
  const key=getKey(r);
  if(!out.has(key))out.set(key,[]);
  out.get(key).push(r)
 }
 return out
}
function storyMost(rows,getKey){
 return [...storyGroup(rows,getKey)].sort((a,b)=>b[1].length-a[1].length)
}
function storySpot(rows){
 const groups=storyMost(rows,realPlace);
 if(!groups.length)return '';
 const [name,records]=groups[0],ties=groups.filter(([,a])=>a.length===records.length).length;
 if(ties===groups.length&&ties>1)return `${ties} 个地点，各 ${records.length} 笔`;
 return `${storyShort(name,11)}${ties>1?'等 '+ties+' 个地点并列第一，各':'最多，'}${records.length} 笔`
}
const storyDaily=storyGroup(all,r=>r.d);
const storyLog=days.map(d=>{
 const rows=storyDaily.get(d);
 return {d,rows,v:sum(rows),places:new Set(rows.map(realPlace)).size}
});
const storyMax=(rows,get)=>rows.reduce((a,b)=>get(b)>get(a)?b:a);
const storyHigh=storyMax(all,r=>r.v);
const storyRich=storyMax(storyLog,r=>r.v);
const storyBusy=storyMax(storyLog,r=>r.rows.length);
const storyRoam=storyMax(storyLog,r=>r.places);
const storyFood=food.length>0;
const storyScope=storyFood?food:all;
const storyFoodWord=storyFood?'餐饮':'消费';
const storySorted=storyMost(storyScope,realPlace);
const storyWeek=storyMost(all,r=>weekday(r.d));
const storySilent=ledger.rest;
const storyRateFood=storyRate(meals,total);
const storyDates=storySpan(storyFirst.d,storyLast.d);

if(!storyFood){
 titles[2]='消费的去向';
 titles[3]='常去的地方';
 titles[4]='刷卡时钟';
 titles[5]='早安与晚安'
}
function method(){
 const latest=recharges.at(-1),topUp=sum(recharges),same=latest&&recharges.every(r=>r.v===latest.v);
 const rechargeText=latest?`<h4>${recharges.length} 次充值，共 ${storyCash(topUp)}</h4><p>${same&&recharges.length>1?'每次都是 '+storyCash(latest.v)+'。':''}最近一次充值在 ${china(latest.d)} ${latest.t}，到账 <strong>${storyCash(latest.v)}</strong>。</p>`:'<h4>充值记录</h4><p>这份账单里没有充值记录。</p>';
 showInfo('我的年度账单',`<div class="notes">
 <h4>${storyDates}</h4><p>${days.length} 天，${all.length} 笔消费，合计 <strong>${cash(total)}</strong>。</p>
 <div class="rows">${[...ledger.byKind,['洗澡热水',waterRows],['其他消费',otherRows]].filter(([,a])=>a.length).map(([kind,a])=>`<div><b>${kind}</b><span>${a.length} 笔</span><strong>${cash(sum(a))}</strong></div>`).join('')}</div>
 ${rechargeText}
 ${more('翻开消费金额总榜','go(lastTrack)')}<br>${more('校方资料','sources()','info')}</div>`)
}
function setBgm(on){
 if(on){try{bgm=!!sound.start()}catch{bgm=false}if(!bgm)tell('当前浏览器无法播放配乐，可以继续翻页')}
 else{sound.stop();bgm=false}
 $('#audio').setAttribute('aria-pressed',String(bgm));$('#audioText').textContent=bgm?'音乐开':'音乐关';$('#audio').setAttribute('aria-label',bgm?'关闭音乐':'开启音乐')
}
function toggleMusic(){musicChoice=true;stopMelody();setBgm(!bgm)}
function start(i=1){if(!musicChoice)setBgm(true);go(i)}
function navHtml(){
 return pos===0?`<div class="coverfoot"><span class="storyDates">${storyFirst.d===storyLast.d?storyRange:`2026.${storyDot(storyFirst.d)} <i></i> ${storyDot(storyLast.d)}`}</span><span class="openReminder">手机请用浏览器打开 HTML<small>微信文件预览可能无法播放动画或互动</small></span><button onclick="go(1)"><span class="wideStart">直接翻阅</span><span class="phoneStart">上滑翻页</span>${icon('next')}</button></div>`:
 `<div class="player"><button class="track" onclick="directory()">${shape(sleeves[pos])}<span>${titles[pos]}</span></button>
 <div class="seek"><b>${pad(pos)}</b><div>${titles.slice(1).map((s,i)=>`<button title="${pad(i+1)} ${s}" aria-label="跳到${s}" class="${i+1<pos?'past':i+1===pos?'now':''}" onclick="go(${i+1})"></button>`).join('')}</div>${lastTrack}</div>
 <div class="arrows">${arrow('go(pos-1)',true,'上一页')}<button class="round forward" onclick="go(${pos===lastTrack?0:pos+1})" aria-label="${pos===lastTrack?'回到封面':'下一页'}">${icon(pos===lastTrack?'replay':'next')}</button></div>
 <button class="swipeTip ${pos===lastTrack?'goBack':''}" onclick="go(${pos===lastTrack?pos-1:pos+1})">${icon('next')}${pos===lastTrack?'下滑返回':'上滑翻页'}</button></div>`
}
function cover(){
 return `<div class="coverart" role="img" aria-label="戴耳机的橘猫在二校门前抱着一碗面，身后是唱片般的落日"></div>
 <section class="intro">
 <div class="edition">${glyph}<b>2026</b> ${eq()}</div>
 <h1><span>清华园<span class="comma">，</span></span><span>开饭啦<span class="bang">！</span></span>
 <svg viewBox="0 0 360 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 26Q126 -3 328 5Q370 10 326 10Q153 9 8 29Z" fill="currentColor"/><path d="M90 24Q177 14 250 16" fill="none" stroke="currentColor" stroke-width="2"/></svg>
 </h1>
 <p>这一年，你的校园卡响了 <strong>${all.length}</strong> 声「嘀」。</p>
 <div class="launch">${pill('播放我的年度专辑','start()','play','start')}</div>
 </section>`
}
function sleeve(i,label,fn){
 return `<button class="album" onclick="${fn}" aria-label="${label}"><span class="disc"><i></i></span>${shape(i,'jacket')}<span class="sleevecap">${icon('replay')} ${label}</span>${glyph}</button>`
}
let jacket=1;
function flipAlbum(){jacket=(jacket+1)%4;$('.jacket').className='quad q'+jacket+' jacket'; if(bgm)sound.chime(jacket)}
function overview(){
 const [whole,fraction]=yuan(total).split('.');
 const story=all.length===1?`${china(storyFirst.d)} ${storyTime(storyFirst)}，这声“嘀”来自 <strong>${storyShort(storyFirst.n,14)}</strong>。`:days.length===1?`${china(storyFirst.d)}，你在 <strong>${venueOrder.length} 个地点</strong> 留下了 <strong>${all.length} 笔</strong> 消费。`:`从 ${china(storyFirst.d)}的${storyShort(storyFirst.n)}，到 ${china(storyLast.d)}的${storyShort(storyLast.n)}，你在 <strong>${venueOrder.length} 个地点</strong> 留下了 <strong>${all.length} 笔</strong> 消费。`;
 const metrics=all.length===1?'一张小票，收好这一天的回忆。':`平均每笔 ${yuan(Math.round(total/all.length))} 元${days.length>1?'，有消费的日子平均花 '+yuan(Math.round(total/days.length))+' 元':''}。`;
 return panel(`<h2>你和校园卡的<br><em>${days.length} 天</em></h2>
 <p>${story}</p>
 <div class="total"${whole.length>6?' style="font-size:min(8vw,7vh,68px)"':''}><span>¥</span>${whole}<small>.${fraction}</small></div>
 <p class="sub">${metrics}</p>${more('查看账单与充值','method()','info')}`,sleeve(jacket,'换张封面','flipAlbum()'),'summary')
}
function share(){
 const left=sum(storySilent),p=storyRateFood;
 const heading=!storyFood?'校园卡的<br><em>另一面</em>。':!storySilent.length?'每一笔，<br>都和<em>吃</em>有关。':`每花 100 元，<br>${p<.5||p>=99.5?'有':'约有'} <em>${p<.5?'不到 1':p>=99.5?'近 100':Math.round(p)} 元</em><br>花在吃上。`;
 const line=storyFood?`<strong>${food.length} 笔</strong>餐饮消费，分布在 <strong>${nameRank.length} 个地点</strong>，共 <strong>${yuan(meals)} 元</strong>。${nameRank.length>1?'听见一句“还是老样子吗”，你会先想到哪儿？':'这一年的饭点，都指向了同一个名字。'}`:`这份记录里没有识别到餐饮消费。其他 <strong>${all.length} 笔</strong>，记下了你在 <strong>${venueOrder.length} 个地点</strong> 的日常。`;
 const link=!storyFood?'看看这笔钱去了哪儿':left?`剩下的 ${storyCash(left)} 呢？`:'回味这些饭点';
 return panel(`<h2>${heading}</h2><p>${line}</p>${more(link,'remainder()')}`,
 `<button class="pie" onclick="remainder()" aria-label="${link}" style="background:conic-gradient(var(--gold) 0 ${p}%,#ff897d ${p}% 100%)"><div class="piehole">${shape(0)}<span><strong>${storyPct(p)}<small>%</small></strong>餐饮金额占比</span></div>${glyph}</button>`,'share')
}
function remainder(){
 if(!storySilent.length){allPlaces();return}
 const top=storyMax(storySilent,r=>r.v),late=storyMax(storySilent,storySeconds);
 const group=[...storyGroup(storySilent,realPlace)].map(([n,a])=>({n,a,v:sum(a)})).sort((a,b)=>b.v-a.v);
 const card=(label,r)=>`<h4>${label}</h4><button class="record" onclick="receiptDialog('${r.d}')"><span>${china(r.d)} ${r.t}</span><b>${r.n}</b><span>${cash(r.v)}</span>${icon('next')}</button>`;
 showInfo(storyFood?'饭钱之外':'消费足迹',`<div class="notes"><div class="rows">${group.map(({n,a,v})=>`<div><strong>${n}</strong><span>${a.length} 笔</span><b>${cash(v)}</b></div>`).join('')}<div><b>合计</b><span>${storySilent.length} 笔</span><b>${cash(sum(storySilent))}</b></div></div>${card('这里面花得最多的一笔',top)}${late===top?'':card('时钟走得最晚的一笔',late)}</div>`)
}
let lastPick=-1;
function pickFood(){
 const pool=nameRank.length>1?nameRank.filter(r=>r.i!==lastPick):nameRank;
 if(!pool.length){
  const choices=CampusDining.halls.filter((_,i)=>i!==lastPick);
  const n=choices[Math.floor(Math.random()*choices.length)];lastPick=CampusDining.halls.indexOf(n);
  showInfo('下一顿，橘猫请你抽签',`<div class="lottery">${shape(3,'dj')}<p>从清华食堂里随机挑一家</p><h2>${n}</h2><p>把下一顿，留给一次初遇。</p><div class="actions">${pill('再抽一次','pickFood()','shuffle')}${more('食堂在哪里',"stampDetail('"+n+"')")}</div></div>`);
  if(bgm)sound.chime(lastPick);return
 }
 const r=pool[Math.floor(Math.random()*pool.length)];
 lastPick=r.i;
 showInfo('下一顿，橘猫请你抽签',`<div class="lottery">${shape(3,'dj')}<p>今天的开饭地点是</p><h2>${r.n}</h2><p>今年有 ${r.days} 天，你在这里刷过卡。<br>最近一次是 ${china(r.a.at(-1).d)}。</p><div class="actions">${pool.length===1&&nameRank.length===1?'':pill('再抽一次','pickFood()','shuffle')}${more('回味一下','placeDetail('+r.i+')')}</div></div>`);
 if(bgm)sound.chime(r.i)
}
let order=0;
const storyRanking=storyFood?nameRank:venueOrder.map(({n,a,v,days})=>({n,a,i:a[0].p,amt:v,days,freq:a.length}));
const ranks=(by=order)=>[...storyRanking].sort((a,b)=>b[['freq','amt','days'][by]]-a[['freq','amt','days'][by]]||b.amt-a.amt);
function ranking(){
 const a=ranks(0),r=a[0];
 const exclusive=[...storyGroup(storyScope,x=>x.d).values()].filter(rows=>rows.every(x=>x.n===r.n)).length;
 const tied=a.filter(x=>x.freq===r.freq).length;
 const lead=tied>1?`它和另外 ${tied-1} 个地点并列第一。`:a.length>2&&r.freq>a[1].freq+a[2].freq?`比第二名和第三名加起来还多 <strong>${r.freq-a[1].freq-a[2].freq} 笔</strong>。`:a.length>1?`比第二名${storyShort(a[1].n)}多了 <strong>${r.freq-a[1].freq} 笔</strong>。`:`这里记下了你的全部${storyFoodWord}足迹。`;
 const desc=r.freq===1?`<strong>${china(r.a[0].d)} ${storyTime(r.a[0])}</strong>，在这里留下了 ${storyCash(r.amt)} 的回忆。`:`这一年，有 <strong>${r.days} 天</strong> 你来过这里。${exclusive?`其中 <strong>${exclusive} 天</strong>，${storyFoodWord}记录里只有这一个名字。`:'每次来的那天，还会在别处刷卡。'}`;
 return panel(`<h2>${r.freq>1?'单曲循环':'第一印象'}<br><em>${storyShort(r.n,9)}</em></h2><p>你在这里刷了 <strong>${r.freq} 笔</strong>。${lead}</p><p>${desc}</p><div class="actions">${more('查看'+storyFoodWord+'明细','allPlaces()')}${more('下一顿吃哪家','pickFood()','shuffle')}</div>`,`<div class="board" id="board"></div>`)
}
function rankBy(i){order=i;const key=['freq','amt','days'][i];let a=ranks();$('#board').innerHTML=chips(['按笔数','按金额','按天数'],order,'rankBy')+`<div class="ranking">${a.slice(0,5).map((r,j)=>`<button onclick="placeDetail(${r.i})"><i>${pad(j+1)}</i><span>${r.n}</span><b>${[r.freq+' 笔',cash(r.amt),r.days+' 天'][i]}</b><div><u style="width:${r[key]/Math.max(1,a[0][key])*100}%"></u></div></button>`).join('')}</div><div class="hint">点地点名，翻一翻那里的回忆</div>`}
function allPlaces(){
 showInfo(storyFoodWord+'足迹',`<div class="places"><div><span>地点</span><span>笔数</span><span>天数</span><span>消费金额</span></div>${ranks().map(r=>`<button onclick="placeDetail(${r.i})"><b>${r.n}</b><span>${r.freq}</span><span>${r.days}</span><span>${cash(r.amt)}</span></button>`).join('')}</div>`)
}
function placeDetail(i){
 const r=storyRanking.find(x=>x.i===i),a=r.a,b=a[0],e=a.at(-1),max=a.reduce((a,b)=>a.v>b.v?a:b);
 showInfo(r.n,`<div class="notes">${shape(0,'strip')}<h4>${r.days} 天，${r.freq} 笔，${cash(r.amt)}</h4><p>平均每笔 ${yuan(Math.round(r.amt/r.freq))} 元，占${storyFoodWord}支出的 ${storyPct(storyRate(r.amt,sum(storyScope)))}%。</p>${crossLink(r.n)}
 ${(r.freq===1?[['唯一一笔',b]]:[['第一笔',b],['最后一笔',e],['单笔最高',max]]).map(([s,x])=>`<button class="record" onclick="receiptDialog('${x.d}')"><b>${s}</b><span>${china(x.d)} ${x.t.slice(0,5)}</span><span>${cash(x.v)}</span>${icon('next')}</button>`).join('')}${more('全部'+storyFoodWord+'地点','allPlaces()','list')}</div>`)
}
const storyPeakHour=storyMax(range(24),i=>hourData[i].length);
const storyMinute=storyMost(all,storyTime)[0];
let focusHour=storyPeakHour;
function clockPage(){
 const hour=pad(storyPeakHour),peak=hourData[storyPeakHour], [minute,a]=storyMinute;
 const ties=hourData.filter(x=>x.length===peak.length).length;
 const minuteText=a.length>1?`把范围缩到一分钟，<strong>${minute}</strong> 在 ${count(a)} 个日子里响了 <strong>${a.length} 声</strong>。`:`精确到分钟，每笔消费都有自己的时刻。第一声“嘀”在 <strong>${storyTime(storyFirst)}</strong>。`;
 return panel(`<h2>最忙的一小时<br><em>${hour}:00 – ${hour}:59</em></h2><p>这个钟头，校园卡响了 <strong>${peak.length} 次</strong>。${ties>1?`共有 ${ties} 个时段并列第一。`:''}</p><p>${minuteText}</p>${more(storyFood?'看看饭点最爱去哪儿':'看看不同时段的去处','mealTimes()')}`,
 `<div class="board"><div id="hourRead"></div><div class="bars hours">${hourData.map((a,i)=>`<button onclick="clockAt(${i})" aria-label="${i}点，${a.length}笔"><i style="--h:${a.length/peak.length*100}%"></i><small>${i%3===0?pad(i):''}</small></button>`).join('')}</div><div class="hint">点选任一小时，查看那时的消费</div></div>`,'clocks')
}
function clockAt(i){
 focusHour=i;document.querySelectorAll('.hours button').forEach((b,j)=>b.classList.toggle('active',j===i));
 const a=hourData[i];
 $('#hourRead').innerHTML=`<div class="readline"><strong>${pad(i)}:00</strong><span>${a.length} 笔　${cash(sum(a))}</span></div><p>${a.length?storySpot(a)+'。':'这个小时，校园卡一声也没响。'}</p>`
}
function mealTimes(){
 showInfo(storyFood?'换个饭点，换家食堂':'把一天分成五段',`<div class="notes"><p>把 ${storyScope.length} 笔${storyFoodWord}记录按时段分开，看看每个时段谁的笔数最多。并列时显示最早出现的一家。</p>${[[0,11,'早上'],[11,14,'中午'],[14,17,'下午'],[17,21,'傍晚'],[21,24,'夜里']].map(([a,b,n])=>{
 const g=storyScope.filter(r=>r.h>=a&&r.h<b),[winner,rows]=storyMost(g,realPlace)[0]||['没有记录',[]];
 return `<div class="record"><span>${n}<small>${pad(a)}–${pad(b-1)} 时</small></span><b>${winner}</b><span>${g.length?rows.length+' / '+g.length+' 笔':'—'}</span></div>`}).join('')}</div>`)
}
const storyLate=storyScope.filter(r=>r.h>=21),storyNight=storyScope.filter(r=>r.h>=22);
const storyExtremes=[storyMax(storyScope,storySeconds),storyMax(storyScope,r=>-storySeconds(r))];
const storyTwilightLabels=['最晚一笔','最早一笔'].map(s=>s+storyFoodWord);
let night=0;
function nightPage(){
 const [last,first]=storyExtremes,tail=storyNight.length?storyNight:storyLate;
 const [name,rows]=storyMost(tail,realPlace)[0]||['',[]];
 const heading=tail.length?`晚上${storyNight.length?'十':'九'}点后，<br>${rows.length===tail.length?'只见':'又见'}<em>${storyShort(name)}</em>。`:`最后一声，<br>在 <em>${storyTime(last)}</em>。`;
 const desc=tail.length?`21 点起共有 <strong>${storyLate.length} 笔</strong>${storyFoodWord}记录，分布在 ${count(storyLate)} 个夜晚。${storyNight.length?`其中 <strong>${count(storyNight)} 晚，${storyNight.length} 笔</strong>，是在晚上十点以后。`:''}`:`所有${storyFoodWord}记录都在晚上九点前。最晚的一笔是 ${china(last.d)} 在${storyShort(last.n)}花的 <strong>${storyCash(last.v)}</strong>。`;
 const note=tail.length?`从 ${storyNight.length?22:21} 点到午夜，${rows.length===tail.length?'每一笔都来自':'有 <strong>'+rows.length+' 笔</strong> 来自'}${storyShort(name)}。`:(first===last?'这一声，既是开场，也是收尾。':`最早的一笔则在 <strong>${first.t}</strong>。那天是 ${china(first.d)}，${weekday(first.d)}。`);
 return panel(`<h2>${heading}</h2><p>${desc}</p><p>${note}</p>`,`<div class="nocturne"><div id="twilight"></div>${chips(storyTwilightLabels,night,'twilight')}</div>`,'night')
}
function twilight(i){
 night=i;const r=storyExtremes[i];
 $('#twilight').innerHTML=`<button class="photo" onclick="receiptDialog('${r.d}')">${shape(i?1:2)}<span>${china(r.d)}　${storyShort(r.n,11)}　${cash(r.v)}<strong>${r.t} ${icon('next')}</strong></span></button>`;
 $('.nocturne .chips').outerHTML=chips(storyTwilightLabels,i,'twilight')
}
const storyPeakMonth=storyMax(range(12),i=>monthTotals[i]);
let chosenMonth=storyPeakMonth;
function monthly(){
 const m=storyPeakMonth+1,peak=monthTotals[storyPeakMonth],a=months[storyPeakMonth];
 const tie=monthTotals.filter(v=>v===peak).length;
 const note=tie>1?`有 ${tie} 个月并列最高。`:peak>=100000&&monthTotals.filter(v=>v>=100000).length===1?'只有这个月，消费达到千元。':`占全部支出的 ${storyPct(storyRate(peak,total))}%。`;
 return panel(`<h2>${m} 月，音量<br>开到<em>最大</em>。</h2>
 <p>${count(a)} 天，${a.length} 笔，花了 <strong>${yuan(peak)} 元</strong>。${note}</p>
 <p>把 12 个月的金额排成一段旋律。花得越多，音调越高。听听 ${m} 月那一声。</p>
 <div id="playmel"></div>`,
 `<div class="board"><div id="monthRead"></div><div class="bars months">${monthTotals.map((v,i)=>`<button aria-label="${i+1}月，${cash(v)}" onclick="pickMonth(${i})"><i style="--h:${storyRate(v,peak)}%"></i><small>${i+1}</small></button>`).join('')}</div>
 <div class="hint">点一个月份，听听它的声音</div></div>`,'month')
}
function updateMel(){if($('#playmel'))$('#playmel').innerHTML=pill(solo?'暂停旋律':'听听这一年','playMelody()',solo?'stop':'note')}
function stopMelody(){
 clearTimeout(melodyTimer);if(solo){solo=false;sound.solo(false);updateMel()}
}
function monthAt(i,play=false){
 chosenMonth=i;document.querySelectorAll('.months button').forEach((b,j)=>b.classList.toggle('active',i===j));
const a=months[i],dining=a.filter(r=>ledger.match.has(r));
 const note=!a.length?'这个月，校园卡按下了暂停键。':`${count(a)} 天，${a.length} 笔。${dining.length?'餐饮里，':''}${storySpot(dining.length?dining:a)}。`;
 $('#monthRead').innerHTML=`<div class="readline"><strong>${i+1}月</strong><span>${cash(sum(a))}</span></div><p>${note}</p>`;
 if(play){let pitch=[...monthTotals].sort((a,b)=>a-b).indexOf(monthTotals[i]);if(!sound.note(pitch)){stopMelody();tell('当前浏览器不支持音频播放')}}
}
function pickMonth(i){stopMelody();monthAt(i,true)}
function playMelody(){
 if(solo){stopMelody();return}
 solo=true;sound.solo(true);updateMel();let i=0;
 function beat(){if(i<12){monthAt(i++,true);if(solo)melodyTimer=setTimeout(beat,485)}else{stopMelody()}}beat()
}
// Only intervals bracketed by actual transactions count as silent days.
function storyIntervals(){
 let start=0,run=1,from=0,gap=0,after=0;
 for(let i=1;i<days.length;i++){
  const skipped=storyDayNo(days[i])-storyDayNo(days[i-1])-1;
  if(skipped>gap){gap=skipped;after=i-1}
  if(skipped>0)start=i;
  if(i-start+1>run){run=i-start+1;from=start}
 }
 const first=days[from],last=days[from+run-1];
 return {first,last,run,gap,rows:all.filter(r=>r.d>=first&&r.d<=last),
  gapFrom:gap?storyShift(days[after],1):null,gapTo:gap?storyShift(days[after+1],-1):null}
}
const storyRun=storyIntervals();
const storyCalDefault=storyRun.run>1?+storyRun.first.slice(0,2):storyRich.rows[0].m;
let calMonth=storyCalDefault;
function calendar(){
 const {first,last,run,gap,rows,gapFrom,gapTo}=storyRun;
 const title=run>1?`连续 <em>${run} 天</em><br>一天都没落下。`:`点亮了<br><em>${days.length} 天</em>。`;
 const detail=run>1?`${storySpan(first,last)}，校园卡每天都上场。<strong>${rows.length} 笔</strong>消费，一共 <strong>${yuan(sum(rows))} 元</strong>。`:`${china(storyRich.d)} 是最亮的一格，${storyRich.rows.length} 笔共 <strong>${storyCash(storyRich.v)}</strong>。`;
 const quiet=gap?`两次刷卡之间，最长的休止符有 <strong>${gap} 天</strong>。${storySpan(gapFrom,gapTo)}，卡上没有一笔消费。`:`点一点亮起的日期，就能找回那天的小票。`;
 const m=gap?+gapFrom.slice(0,2):storyRich.rows[0].m;
 return panel(`<h2>${title}</h2><p>${detail}</p><p>${quiet}</p>
 ${gap?more('翻到 '+m+' 月','calendarAt('+m+')'):more('重读 '+china(storyRich.d)+' 的小票',"receiptDialog('"+storyRich.d+"')")}`,`<div class="cal board" id="cal"></div>`,'calendar')
}
function calendarAt(m){
 calMonth=m;let lead=(new Date(2026,m-1,1).getDay()+6)%7,len=new Date(2026,m,0).getDate(),a=months[m-1];
 $('#cal').innerHTML=`<div class="calhead">${arrow('calendarAt('+(m-1)+')',true,'上个月',m===1)}<b>${m} 月 <span>${count(a)} 个消费日</span></b>${arrow('calendarAt('+(m+1)+')',false,'下个月',m===12)}</div>
 <div class="grid">${[...'一二三四五六日'].map(s=>'<span>'+s+'</span>').join('')}${'<i></i>'.repeat(lead)}${range(len).map(j=>{
const d=pad(m)+pad(j+1),rows=storyDaily.get(d),v=rows?sum(rows):0;
 const level=rows?Math.max(1,Math.ceil(4*v/Math.max(storyRich.v,1))):0;
 return `<button class="lv${level}" ${rows?'onclick="receiptDialog(\''+d+'\')"':'disabled'} title="${china(d)} ${rows?cash(v):'无消费记录'}">${j+1}</button>`
 }).join('')}</div>
 <div class="key"><span>少</span>${range(4).map(i=>`<i class="lv${i+1}"></i>`).join('')}<span>多</span>　点亮色日期看小票</div>`
}
function receipt(d){
 let a=day(d);return `<div class="ticket"><div class="tickettitle">${icon('brand')}<b>清华园消费小票</b></div><div class="ticketdate">2026.${d.slice(0,2)}.${d.slice(2)}　${weekday(d)}<span>${a.length} 笔</span></div>
 <div class="items">${a.map(r=>`<div><span>${r.t}</span><b>${realPlace(r)}</b><span>${yuan(r.v)}</span></div>`).join('')}</div>
 <div class="due"><b>合计</b><strong>${cash(sum(a))}</strong></div><div class="barcode"></div></div>`
}
function receiptDialog(d){showInfo(china(d)+'的消费',`<div class="single">${receipt(d)}</div>`)}
const storyLow=storyMax(all,r=>-r.v);
const storyFeatured=new Map();
function storyPick(d,label,title,desc){
 if(!storyFeatured.has(d))storyFeatured.set(d,{label,title,desc})
}
function storySelectTickets(){
 if(days.length===1){
  storyPick(storyFirst.d,'这一天的小票',`<em>${china(storyFirst.d)}</em><br>${weekday(storyFirst.d)}的小票`,all.length===1?`${storyFirst.t}，在${storyShort(storyFirst.n)}花了 <strong>${storyCash(storyFirst.v)}</strong>。还记得那天在忙什么吗？`:`这一天从${storyShort(storyFirst.n)}开始，一共 ${all.length} 笔，花了 ${storyCash(total)}。`);
  return
 }
 const {d,rows,places,v}=storyRich;
 const tail=rows.at(-1),top=storyMax(rows,r=>r.v);
 const route=places>1?`从${storyShort(rows[0].n)}开场，在${storyShort(tail.n)}收尾。`:`这一天的所有消费都来自${storyShort(top.n)}。`;
 const rare=v>10000&&storyLog.filter(r=>r.v>10000).length===1?'只有这一天的支出破了百。':'';
 storyPick(d,'单日消费最高',`最高的一天，<br>打卡 <em>${places} 处</em>。`,`${china(d)}，${route}${rows.length} 笔合计 <strong>${storyCash(v)}</strong>。${rare}`);
 const b=storyBusy,final=b.rows.at(-1),prev=b.rows.at(-2);
 if(prev){
  const diff=storySeconds(final)-storySeconds(prev);
  storyPick(b.d,'一天刷卡最多',`最忙的一天，<br>一共 <em>${b.rows.length} 笔</em>。`,`${china(b.d)}，从 ${storyTime(b.rows[0])} 到 ${storyTime(final)}，在 ${b.places} 处花了 <strong>${storyCash(b.v)}</strong>。${diff>0&&diff<60?`最后两声“嘀”，只隔了 <strong>${diff} 秒</strong>。`:''}`)
 }
 if(storyFood&&storySilent.length){
  const x=storyMax(storySilent,r=>r.v),other=storyDaily.get(x.d).filter(r=>ledger.match.has(r));
  storyPick(x.d,'饭钱之外的一笔',`饭钱之外，<br><em>${storyCash(x.v)}</em>。`,`${china(x.d)} ${storyTime(x)}，消费地点写着${storyShort(x.n,16)}。${other.length?`当天还有 ${other.length} 笔餐饮消费，共 ${storyCash(sum(other))}。`:''}`)
 }
 const high=storyHigh,low=storyLow;
 if(high.v>low.v){
  const a=storyDaily.get(high.d);
  storyPick(high.d,'单笔最高',`单笔最高，<br><em>${storyShort(high.n)}</em>。`,`${china(high.d)} ${high.t}，这一笔是 <strong>${storyCash(high.v)}</strong>。${a.length===1?'那天只刷了这一次卡。':`占当天消费的 ${storyPct(storyRate(high.v,sum(a)))}%。`}`);
  const before=all[low.i-2];
  storyPick(low.d,'最小的一笔',`最轻的一声，<br><em>${low.v<100?low.v+' 分钱':storyCash(low.v)}</em>。`,`${china(low.d)} ${low.t}，${storyShort(low.n,14)}扣了 <strong>${storyCash(low.v)}</strong>。${before?`上一笔是${storyShort(before.n)}的 ${storyCash(before.v)}。`:''}`)
 }
 storyPick(storyFirst.d,'第一笔消费',`第一声，<br><em>${storyShort(storyFirst.n)}</em>。`,`${china(storyFirst.d)}，${weekday(storyFirst.d)}。${storyTime(storyFirst)}，这份账单从 <strong>${storyCash(storyFirst.v)}</strong>开始。`);
 const refill=recharges.find(r=>r.s>storyLast.s&&r.d===storyLast.d);
 storyPick(storyLast.d,'最后一笔消费',`最后一笔，<br><em>${storyShort(storyLast.n)}</em>。`,`${china(storyLast.d)} ${storyTime(storyLast)}，校园卡响了最后一声，<strong>${storyCash(storyLast.v)}</strong>。${refill?`当天 ${storyTime(refill)}，还有一笔 ${storyCash(refill.v)}的充值。`:''}`)
}
storySelectTickets();
const featured=[...storyFeatured.keys()];
let ticketDate=featured[0];
function tickets(){
 return panel(`<div id="ticketIntro"></div>
 <div class="actions">${pill(days.length>1?'随机抽一天':'放大小票','drawTicket()','shuffle')}${more('精选小票','pickTicket()','list')}</div>`,`<div id="ticketSlot"></div>`,'tickets')
}
function setTicket(d){
 if(!storyDaily.has(d))d=featured[0];
 ticketDate=d;
 const rows=storyDaily.get(d),a=rows[0],b=rows.at(-1),n=new Set(rows.map(realPlace)).size;
 const copy=storyFeatured.get(d);
 const title=copy?.title||`<em>${china(d)}</em><br>${weekday(d)}的小票`;
 const desc=copy?.desc||(rows.length===1?`这一天，只有 ${a.t} 在${storyShort(a.n)}的一笔消费，${storyCash(a.v)}。还记得这天在忙什么吗？`:`从 ${storyTime(a)} 到 ${storyTime(b)}，共 ${rows.length} 笔消费，合计 <strong>${storyCash(sum(rows))}</strong>。${n===1?'这一天的记录，都来自'+storyShort(a.n)+'。':'这张小票上有 '+n+' 个地点。'}`);
 $('#ticketIntro').innerHTML=`<h2>${title}</h2><p>${desc}</p>`;$('#ticketSlot').innerHTML=receipt(d)
}
function drawTicket(){
 if(days.length===1){receiptDialog(ticketDate);return}
 const d=days[(days.indexOf(ticketDate)+1+Math.floor(Math.random()*(days.length-1)))%days.length];
 setTicket(d);if(bgm)sound.chime(+d)
}
function pickTicket(){
 showInfo('精选小票',`<div class="catalog">${featured.map(d=>`<button onclick="closeDialog();setTicket('${d}')"><span>${d.slice(0,2)}/${d.slice(2)}</span>${storyFeatured.get(d).label}${icon('next')}</button>`).join('')}</div>`)
}

// A repeated timestamp must occur on different dates. Keep one example per second.
function storyPairs(){
 const exact=[];
 for(const group of storyGroup(all,r=>r.t).values()){
  if(group.length<2||count(group)<2)continue;
  let pair=[group[0],group.at(-1)];
  for(const a of storyGroup(group,r=>r.v).values()){
   if(a[0].d!==a.at(-1).d){pair=[a[0],a.at(-1)];break}
  }
  exact.push(pair)
 }
 return exact.sort((a,b)=>Number(b[0].v===b[1].v)-Number(a[0].v===a[1].v))
}
function storyNearby(){
 if(all.length===1)return [[storyFirst]];
 // The closest clock times from different dates are neighbours in time-of-day order.
 const order=[...all].sort((a,b)=>storySeconds(a)-storySeconds(b)),pairs=[];
 for(let i=1;i<order.length;i++){
  const a=order[i-1],b=order[i];
  if(days.length===1||a.d!==b.d)pairs.push([a,b])
 }
 return pairs.sort((a,b)=>(storySeconds(a[1])-storySeconds(a[0]))-(storySeconds(b[1])-storySeconds(b[0]))).slice(0,6)
}
const collisions=storyPairs(),storyPairList=collisions.length?collisions:storyNearby();
let matchIndex=0;
if(!collisions.length)titles[9]=all.length===1?'定格这一秒':'最接近的时刻';
function coincidence(){
 const [a,b]=storyPairList[0],matches=collisions.length,n=storyPairList.length;
 let heading,desc,tip;
 if(!b){
  heading='记住<br><em>这一秒</em>。';desc=`${china(a.d)}，${weekday(a.d)}。那天在${storyShort(a.n)}，你刷了 <strong>${storyCash(a.v)}</strong>。`;tip='点开下方的小票，重听那一声“嘀”。'
 }else if(matches){
  const sameAmount=collisions.filter(([x,y])=>x.v===y.v).length;
  heading=`相隔 <em>${storyDayNo(b.d)-storyDayNo(a.d)} 天</em>，<br>连秒都没差。`;
  desc=`${china(a.d)}和${china(b.d)}，你在同一时刻刷了卡。${a.v===b.v?`两次都花了 <strong>${storyCash(a.v)}</strong>。`:a.n===b.n?`两次都在${storyShort(a.n)}。`:''}`;
  tip=`把日期遮住，账单里共有 <strong>${matches} 个</strong>精确到秒的时刻，在不同日子重现。${sameAmount?`其中 ${sameAmount} 个时刻连金额都相同。`:''}`
 }else{
  const t=storySeconds(b)-storySeconds(a);
  const gap=t<60?t+' 秒':t<3600?Math.floor(t/60)+' 分 '+t%60+' 秒':Math.floor(t/3600)+' 时 '+Math.floor(t%3600/60)+' 分';
  heading=t?`时钟只差<br><em>${gap}</em>。`:'两笔消费，<br><em>同一秒</em>。';
  desc=a.d===b.d?`${china(a.d)}，${a.t} 和 ${b.t}，两笔消费在这一天挨得最近。`:`把日期遮住，${china(a.d)} 的 <strong>${a.t}</strong> 和 ${china(b.d)} 的 <strong>${b.t}</strong> 离得最近。`;
  tip=`两笔消费合起来，花了 ${storyCash(a.v+b.v)}。`
 }
 return panel(`<h2>${heading}</h2><p>${desc}</p><p>${tip}</p>`,
 `<div class="timebox"><div id="pair"></div><div class="pairnav">${n>1?arrow('showPair(matchIndex-1)',true):''}<span id="pairId"></span>${n>1?arrow('showPair(matchIndex+1)'):''}</div></div>`,'time')
}
function showPair(i){
 const n=storyPairList.length;
 matchIndex=(i%n+n)%n;const a=storyPairList[matchIndex];
 $('#pair').innerHTML=`<div class="flips">${a[0].t.split(':').map(s=>'<b>'+s+'</b>').join('<i>:</i>')}</div>${a.map((r,j)=>`<button class="record" onclick="receiptDialog('${r.d}')">${shape(j?2:1)}<span>${china(r.d)}${!collisions.length&&a.length>1?'<small>'+r.t+'</small>':''}</span><b>${storyShort(r.n,10)}</b><span>${cash(r.v)}</span>${icon('next')}</button>`).join('')}`;
 $('#pairId').textContent=n===1?'点记录，看当天的小票':(collisions.length?'巧合 ':'回放 ')+(matchIndex+1)+' / '+n
}
// Deterministic distractors keep the answer key stable when the report is reopened.
function storyQuestions(){
 const out=[],seed=all.length+storyFirst.v+days.length;
 function add(prompt,correct,other,why){
  const opts=[...new Set(other)].filter(x=>x!==correct).slice(0,2);
  if(opts.length!==2)throw Error('Missing answer choices');
  const idx=(seed+out.length+Math.floor(out.length/3))%3;
  opts.splice(idx,0,correct);
  out.push([prompt,opts,idx,why])
 }
 const countQ=(text,k,unit,why,limit=Infinity)=>{
  const n=Math.max(1,Math.round(k/6)),fmt=v=>v+' '+unit;
  const opts=[k-n,k+n,k+2*n,k-2*n,k-1,k+1,k-2,k+2].filter(v=>v>=0&&v<=limit);
  add(text,fmt(k),opts.map(fmt),why)
 };
 const amounts=storyMost(all,r=>r.v),[v,rows]=amounts[0];
 const unique=rows.length>1&&rows.length>(amounts[1]?.[1].length||0);
 const value=unique?v:storyFirst.v;
 const alt=amounts.map(([v])=>v).concat([value+100,value+50,value+200]);
 add(unique?'哪一个金额，在账单里出现最多？':'账单上的第一笔消费，花了多少？',storyCash(value),alt.map(storyCash),unique?`它出现了 ${rows.length} 次，分布在 ${count(rows)} 天。`:`${china(storyFirst.d)}，你在${storyShort(storyFirst.n)}花了 ${storyCash(value)}。`);
 const max=storyHigh,names=[...new Set(all.map(realPlace))];
 if(names.length>=3){
  add('首次刷出全年单笔最高金额，在哪里？',max.n,names.filter(n=>n!==max.n),`${china(max.d)} ${storyTime(max)}，${storyShort(max.n)}，${storyCash(max.v)}。`)
 }else{
  add('最大的一笔消费，发生在几点？',pad(max.h)+' 时',[pad((max.h+5)%24)+' 时',pad((max.h+19)%24)+' 时'],`${china(max.d)} ${max.t}，${storyShort(max.n)}，${storyCash(max.v)}。`)
 }
 const [w,weekRows]=storyWeek[0],uniqueWeek=weekRows.length>(storyWeek[1]?.[1].length||0);
 const correctDay=uniqueWeek?w:weekday(storyLast.d);
 add(uniqueWeek?'一周七天里，哪天刷卡笔数最多？':'最后一笔消费，是星期几？',correctDay,[...'一二三四五六日'].map(s=>'周'+s),uniqueWeek?`${w}有 ${weekRows.length} 笔，合计 ${storyCash(sum(weekRows))}。`:`最后一笔在 ${china(storyLast.d)}，${correctDay}。`);
 if(recharges.length){
  const [money,times]=storyMost(recharges,r=>r.v)[0];
  countQ(`有几次充值，金额是 ${storyCash(money)}？`,times.length,'次',`共充值 ${recharges.length} 次，合计 ${storyCash(sum(recharges))}。`)
 }else countQ('账单里记下了几个消费地点？',venueOrder.length,'个',`第一处是${storyShort(storyFirst.n)}，最后一处是${storyShort(storyLast.n)}。`);
 if(storyRun.gap)countQ('两次消费之间，最长空了几整天？',storyRun.gap,'天',`${storySpan(storyRun.gapFrom,storyRun.gapTo)}，校园卡放了个假。`,365);
 else countQ('有几天留下了消费记录？',days.length,'天',`从 ${china(storyFirst.d)} 起，点亮了 ${days.length} 格日历。`,365);
 const mostMonths=storySorted.map(([name,a])=>({name,n:new Set(a.map(r=>r.m)).size})).sort((a,b)=>b.n-a.n);
 const frequent=mostMonths[0],alternatives=mostMonths.filter(o=>o.n<frequent.n);
 if(alternatives.length>=2)add('下面三个地点里，谁出现的月份最多？',frequent.name,alternatives.map(o=>o.name),`有 ${frequent.n} 个月，你在${storyShort(frequent.name)}刷过卡。`);
 else countQ('点亮了多少枚清华食堂印章？',ledger.halls.hit.length,'枚',`食堂集章进度是 ${hallScore}。`,ledger.halls.total);
 const m=storyPeakMonth+1;
 add(monthTotals.filter(v=>v===monthTotals[m-1]).length>1?'最早达到最高月消费额的是几月？':'哪个月的消费金额最高？',m+' 月',[(m+2)%12+1+' 月',(m+8)%12+1+' 月'],`${m} 月共有 ${months[m-1].length} 笔，合计 ${storyCash(monthTotals[m-1])}。`);
 if(collisions.length)countQ('有几个时刻，在不同日子精确到秒地重现？',collisions.length,'个',`比如 ${collisions[0][0].t}，就出现在不同日期的小票上。`);
 else countQ('一天里，校园卡最多响过几声？',storyBusy.rows.length,'声',`${china(storyBusy.d)}，${storyBusy.rows.length} 笔，合计 ${storyCash(storyBusy.v)}。`);
 return out
}
const questions=storyQuestions();
let qi=0,answers=[];
function quiz(){
 return panel(`<h2>这张卡，<br>你有多<em>了解</em>？</h2><p>${questions.length} 道题，看看哪一声“嘀”让你印象最深。</p><div class="quizart">${shape(3)}<span>已答对 <b id="score"></b> 题</span></div>`,`<div id="quizbox" class="board"></div>`,'quiz')
}
function drawQuiz(){
 let score=answers.filter((n,i)=>n===questions[i][2]).length;$('#score').textContent=score;
 const box=$('#quizbox');if(qi===questions.length){box.innerHTML=`<div class="endq"><div class="total">${score}<small> / ${questions.length}</small></div><h3>${score===questions.length?'满分！连细节都记得。':score>=5?'这张卡，你挺熟。':'再翻一遍，找找线索。'}</h3>${pill('再猜一次','restartQuiz()','replay')}</div>`;return}
 let [q,opts,right,why]=questions[qi],finished=answers.length>qi;
 box.innerHTML=`<div class="qno">QUESTION　${pad(qi+1)} / ${pad(questions.length)}</div><h3>${q}</h3><div class="options">${opts.map((s,i)=>`<button onclick="answer(${i})" ${finished?'disabled':''} class="${finished?i===right?'yes':i===answers[qi]?'wrong':'':''}"><small>${'ABC'[i]}</small>${s}<span>${finished?(i===right?'✓':i===answers[qi]?'×':''):''}</span></button>`).join('')}</div>${finished?`<p class="why"><strong>${answers[qi]===right?'答对了！':'答案是 '+opts[right]+'。'}</strong> ${why}</p>${more(qi===questions.length-1?'查看成绩':'下一题','qi++;drawQuiz()')}`:''}`
}
function answer(i){if(qi!==answers.length)return;answers.push(i);drawQuiz();if(i===questions[qi][2]){burst(.72,.5,26);if(bgm)sound.chime(qi)}}
function restartQuiz(){qi=0;answers=[];drawQuiz()}
function storyMilestones(n){
 if(n<=7)return range(n).map(i=>i+1);
 let step=1;
 for(let decade=1;decade<=n;decade*=10){
  const match=[1,2,5,10].map(k=>k*decade).find(k=>Math.floor((n-1)/k)<=5);
  if(match){step=match;break}
 }
 return [1,...range(Math.floor((n-1)/step)).map(i=>step*(i+1)),n]
}
const marks=storyMilestones(all.length);
const storyDefaultMark=marks.length<=2?marks.length-1:marks.length-2;
let mark=storyDefaultMark;
titles[11]='第 '+marks[storyDefaultMark]+' 声回响';
function echo(){
 const a=storyFirst,b=all[marks[storyDefaultMark]-1],sameSite=a.n===b.n,sameValue=a.v===b.v;
 const dates=a===b?`${china(a.d)}，${a.t}。`:`${china(a.d)} ${a.t}。<br>${china(b.d)} ${b.t}。`;
 const caption=a===b?`在${storyShort(a.n)}花了 ${storyCash(a.v)}。这一声值得单独收藏。`:sameSite&&sameValue?`<strong>同一个${storyShort(a.n)}，同样的 ${storyCash(a.v)}。</strong><br>还记得两次买的是不是一样的东西？`:sameSite?`还是熟悉的<strong>${storyShort(a.n)}</strong>，从 ${storyCash(a.v)} 到 ${storyCash(b.v)}。`:sameValue?`地点换了，金额还是熟悉的 <strong>${storyCash(a.v)}</strong>。`:`从${storyShort(a.n)}的 ${storyCash(a.v)}，到${storyShort(b.n)}的 ${storyCash(b.v)}。`;
 return panel(`<h2>${a===b?'定格在<br><em>第一笔</em>。':`从第 1 笔<br>到第 <em>${b.i} 笔</em>`}</h2><p>${dates}</p><p>${caption}</p>`,
 `<div class="mile"><div id="memory"></div><div id="marks"></div></div>`,'echo')
}
function showMark(i){
 mark=Math.max(0,Math.min(i,marks.length-1));
 const r=all[marks[mark]-1];
 $('#memory').innerHTML=`<button class="polaroid" onclick="receiptDialog('${r.d}')">${shape([0,1,2,0,1,0,1][mark])}<span>第 ${r.i} 笔　 /　 ${china(r.d)}　${storyTime(r)}</span><b>${storyShort(r.n,11)}　${cash(r.v)} ${icon('next')}</b></button>`;
 $('#marks').innerHTML=chips(marks,mark,'showMark')
}
function storyPosters(){
 const [name,rows]=storySorted[0],times=rows.length,months=new Set(rows.map(r=>r.m)).size;
 const [nightName,late]=storyMost(storyNight,realPlace)[0]||['',[]];
 const early=storyScope.filter(r=>r.h>=5&&r.h<8);
 const main=late.length?[storyShort(nightName,5)+'的夜猫子',`晚上十点起，有 ${late.length} 笔${storyFoodWord}记录来自${storyShort(nightName)}。`]:
  early.length?['清华园早起派',`清晨五点到八点前，收下 ${early.length} 声“嘀”。`]:
  times>1?[storyShort(name,5)+'的常客',`${count(rows)} 天，${times} 笔。又见面啦，${storyShort(name)}。`]:
  ['清华园漫游者',`${china(storyFirst.d)}，在${storyShort(storyFirst.n)}写下第一笔。`];
 const [week,a]=storyWeek[0];
 const [lateRow,earlyRow]=storyExtremes;
 return [
  main,
  [months===12?storyShort(name,5)+'全勤生':'校园时光收藏家',months===12?`从一月到十二月，每个月都来过${storyShort(name)}。`:`有 ${months} 个月，我在${storyShort(name)}留下了足迹。`],
  ledger.halls.hit.length?['清华园集章达人',`我的食堂足迹，点亮了 ${ledger.halls.total} 家中的 ${ledger.halls.hit.length} 家。`]:['第一枚章等你来',`还有 ${ledger.halls.total} 枚食堂印章，等我去点亮。`],
  [storyFood?'饭点音乐制作人':'校园音乐制作人',`把 ${all.length} 声“嘀”，谱成一首清华园的歌。`],
  [week+'校园探险家',`光是${week}，就打卡过 ${new Set(a.map(realPlace)).size} 个地方。`],
  ['清华园慢生活家',`今年有 ${days.length} 天，校园卡陪我逛清华园。`],
  collisions.length?['时光同步选手',`不同的日子里，又见 ${collisions[0][0].t}。`]:
   ['时光摄影师',`${china(earlyRow.d)} ${earlyRow.t}，定格最早的${storyFoodWord}记录。`],
  storyRoam.places>1?['一日漫游家',`${china(storyRoam.d)}，一天打卡 ${storyRoam.places} 个地点。`]:
   ['这一秒的主角',`${china(lateRow.d)} ${lateRow.t}，最晚的${storyFoodWord}记录来自${storyShort(lateRow.n,6)}。`]
 ]
}
const posterWords=storyPosters();
function finale(){
 const [title,caption]=posterWords[0];
 return panel(`<h2>你是<br><em>${title}</em>。</h2><p>${caption}挑一张喜欢的插画，收好这一年的回忆。</p>
 <div class="actions">${pill('保存海报','savePoster()','download')}${more('看金额总榜','go(lastTrack)')}</div>
 <label class="check"><input type="checkbox" onchange="posterMoney=this.checked;paintPoster()" ${posterMoney?'checked':''}>在海报上显示消费总额</label>`,`<div class="posterbox"><button onclick="cyclePoster()" class="poster" aria-label="切换海报称号和插画"><canvas width="1080" height="1536" id="poster"></canvas></button><button onclick="cyclePoster()" class="swap">${icon('replay')} 换个称号　<span id="version"></span></button></div>`,'finale')
}
function cyclePoster(){posterDesign=(posterDesign+1)%posterWords.length;paintPoster()}
function paintPoster(){
 const canvas=$('#poster');const src=posterDesign<4?atlas:bonusAtlas;if(!canvas||!src.naturalWidth)return;
 $('#version').textContent=(posterDesign+1)+' / '+posterWords.length;const c=canvas.getContext('2d'),i=[2,0,1,3,0,1,2,3][posterDesign],s=src.naturalWidth/2,h=src.naturalHeight/2;
 const gold='#ffcf64',paper='#fff4d9',purple=['#482446','#27284e','#141534','#34153f'][i];
 c.fillStyle=purple;c.fillRect(0,0,1080,1536);
 c.drawImage(src,i%2*s+2,Math.floor(i/2)*h+2,s-4,h-4,0,0,1080,1080);
 let g=c.createLinearGradient(0,660,0,1078);g.addColorStop(0,purple+'00');g.addColorStop(1,purple);c.fillStyle=g;c.fillRect(0,660,1080,420);
 function txt(str,x,y,size,color=paper,weight=600,center=false,maxWidth=980){
 c.fillStyle=color;c.font=weight+' '+size+'px "Arial","Microsoft YaHei","PingFang SC",sans-serif';c.textAlign=center?'center':'left';c.fillText(str,x,y,maxWidth)}
 c.fillStyle=purple;c.beginPath();c.roundRect(44,44,530,78,39);c.fill();txt('2026    清华大学校园卡年度报告',309,96,32,paper,700,true);
 const [title,caption]=posterWords[posterDesign];txt(title,540,1048,100,gold,900,true);txt(caption,540,1132,Math.min(39,Math.floor(990/caption.length)),paper,500,true);
 c.fillStyle=paper+'64';c.fillRect(73,1205,934,2);
 [[String(days.length),'消费天数'],[String(all.length),'消费笔数'],posterMoney?[cash(total),'消费总额']:[hallScore,'食堂足迹']].forEach(([v,t],j)=>{let x=[202,523,posterMoney?842:865][j];txt(v,x,1325,v.length>4?61:84,gold,800,true,310);txt(t,x,1387,34,paper,500,true)});
 txt(storyRange,540,1480,30,paper,500,true)
}
atlas.addEventListener('load',paintPoster);bonusAtlas.addEventListener('load',paintPoster);
function savePoster(){
 const c=$('#poster');if(!(posterDesign<4?atlas:bonusAtlas).naturalWidth){tell('插画加载中，请稍后重试');return}
 const url=c.toDataURL('image/png');let a=document.createElement('a');a.href=url;a.download='清华园开饭啦-年度海报-'+(posterDesign+1)+'.png';document.body.append(a);a.click();a.remove();
 showInfo('年度海报',`<p class="sub">已发起下载。若浏览器没有保存，请长按或右键下方图片保存。</p><img id="saved" alt="年度海报预览">`);$('#saved').src=url
}
function storyReset(){
 qi=0;answers=[];matchIndex=0;ticketDate=featured[0];mark=storyDefaultMark;
 calMonth=storyCalDefault;chosenMonth=storyPeakMonth;focusHour=storyPeakHour;
 night=0;order=0;jacket=1;posterMoney=false;posterDesign=0;lastPick=-1
}
