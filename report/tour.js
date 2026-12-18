// One pass through the ledger. Only food purchases participate in this track.
const priceGroups=new Map();
for(const r of food){
 if(!priceGroups.has(r.v))priceGroups.set(r.v,{v:r.v,a:[],locations:new Map()});
 const o=priceGroups.get(r.v);o.a.push(r);o.locations.set(r.n,(o.locations.get(r.n)||0)+1);
}
const priceWalk=[...priceGroups.values()].map(o=>({...o,stops:[...o.locations.keys()]}))
 .sort((a,b)=>b.stops.length-a.stops.length||b.a.length-a.a.length||b.v-a.v);
const priceLabel=priceWalk.length?String(priceWalk[0].v/100):'';
function tour(){
 const {a,stops,locations}=priceWalk[0],first=a[0],last=a.at(-1);
 const tail=a.length>1?`第一站是${first.n}，收官场在${last.n}。`:'今年就留下了这一张票根。';
 return panel(`<h2>最会串门的，<br>是 <em>${priceLabel} 元</em>。</h2>
 <p>餐饮账单里有 <strong>${priceWalk.length} 种</strong>金额。${priceLabel} 元这一档，走过 <strong>${stops.length} 个</strong>餐饮地点。</p>
 <p>${count(a)} 天，${a.length} 笔，共 ${yuan(sum(a))} 元。${tail}</p>
 <div class="actions">${more('对比其他票价','priceMatch()','list')}${more('翻看 '+a.length+' 笔','priceDetails(0)')}</div>`,
 `<div class="gig"><div class="gigTitle">${shape(3)}<div><span>TSINGHUA　/　2026</span><b>${priceLabel} 元巡演</b><small>${shortDate(first.d)}　—　${shortDate(last.d)}</small></div></div>
 <div class="gigStops">${stops.slice(0,10).map((n,j)=>`<button onclick="priceDetails(0,'${n}')"><span>${pad(j+1)}</span><b>${n}</b><i>× ${locations.get(n)}</i></button>`).join('')}</div>
 <div class="perforate"></div><div class="gigTail"><b>¥${priceLabel}</b><span>清华园 · 年度巡演<br>${stops.length} 站通票　/　点站名回放</span><i></i></div></div>`,'field tourScene')
}
function priceMatch(){
 showInfo('最会串门的金额',`<div class="notes"><h4>按去过的餐饮地点数排名</h4><p>同一金额在同一地点出现多次，只算一站。点金额可以回看当天的小票。</p>
 ${priceWalk.map((o,i)=>`<button class="record" onclick="priceDetails(${i})"><b>${cash(o.v)}</b><strong>${o.stops.length} 站</strong><span>${o.a.length} 笔</span>${icon('next')}</button>`).join('')}</div>`)
}
function priceDetails(i,n=''){
 let {v,a}=priceWalk[i];if(n)a=a.filter(r=>r.n===n);
 showInfo((n?n+' · ':'')+cash(v),`<div class="notes"><h4>${count(a)} 天　${a.length} 笔　${cash(sum(a))}</h4>${miniRows(a)}${more('对比其他票价','priceMatch()','list')}</div>`)
}

