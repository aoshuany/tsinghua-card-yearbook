function finalRank(){
 return `<section class="scene hitlist" aria-label="消费金额总榜"><div class="chartTop"><div><div class="kicker">${eq()}<span>TRACK ${pad(pos)}</span> 2026 年度榜单</div><h2>消费金额<em>总榜</em></h2></div>
 <div class="chartStat"><b>${cash(total)}</b><span>${venueOrder.length} 个地点　·　${all.length} 笔消费　·　前${Math.min(3,venueOrder.length)}名占 ${(sum(venueOrder.slice(0,3))/total*100).toFixed(1)}%</span></div></div>
 <div class="chartPlaces" style="--rankRows:${Math.ceil(venueOrder.length/2)};--rankCount:${venueOrder.length}">${venueOrder.map(({n,a,v},i)=>`<button onclick="venueHistory(${i})"><i>${pad(i+1)}</i><b>${n}</b><span>${a.length} 笔</span><strong>${cash(v)}</strong>${icon('next')}<u style="width:${v/venueOrder[0].v*100}%"></u></button>`).join('')}</div>
 <div class="chartBase"><span>点一个地方，翻看那里的每一笔。</span>${more('重播专辑','go(0)','replay')}</div></section>`
}

function venueHistory(i){
 let {n,a,v}=venueOrder[i],share=v/total*100;
 showInfo(pad(i+1)+'　'+n,`<div class="notes"><h4>${count(a)} 天，${a.length} 笔，共 ${cash(v)}</h4><p>平均每笔 ${cash(Math.round(v/a.length))}，占全部消费的 ${share<.01?'不到 0.01':share.toFixed(2)}%。</p>${crossLink(n)}<p>点一笔消费，回放当天的小票。</p>${miniRows(a.map(r=>({...r,n})))}</div>`)
}
const bonus=[
 ['单笔消费冠军','#a14256',4,champ],
 ...waterRows.length?[[ '洗澡热水','#156683',5,bath]]:[],
 ['余额惊险一刻','#9c4666',6,balancePage,()=>balanceAt(0)],
 ['零钱的分量','#384b92',6,smallMoney,()=>amountShow()],
 ...food.length?[[ '一周吃哪家','#6d3b9a',1,weekSong,()=>weekAt()]]:[],
 ...pairings.length?[[ '食堂也有饭搭子','#804370',7,duos]]:[],
 ...food.length?[[ '食堂排位赛','#554496',4,halves,()=>halvesShow(0)]]:[],
 ['食堂集章册','#326766',1,albumStamps],
 ...sameRoof?[[ '楼上楼下','#207468',1,oneRoof]]:[],
 ['刷卡速度赛','#4f3b92',3,speed,()=>speedAt(0)],
 ['账单里的暗号','#893d70',2,secret,()=>secretAt(0)],
 ...priceWalk.length?[[priceLabel+'元巡演','#705394',3,tour]]:[]
];
titles.push('消费金额总榜');colors.push('#52408c');sleeves.push(4);
const lastTrack=13+bonus.length;
[titles,colors,sleeves].forEach((a,i)=>a.splice(10,0,...bonus.map(x=>x[i])));
