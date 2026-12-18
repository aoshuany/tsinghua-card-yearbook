const drawer=[cover,overview,share,ranking,clockPage,nightPage,monthly,calendar,tickets,coincidence,...bonus.map(o=>o[3]),quiz,echo,finale,finalRank];
function go(i){
 if(i<0||i>=drawer.length)return;stopMelody();if(modal.open)closeDialog();if(!i)storyReset();
 const old=pos;pos=i;document.body.classList.toggle('cover',!i);document.body.dataset.scene=i;document.documentElement.style.setProperty('--glow',colors[i]);document.documentElement.style.setProperty('--dir',i>=old?'1':'-1');
 page.innerHTML=drawer[i]();dock.innerHTML=navHtml();
 switch(i){
 case 3:rankBy(order);break;case 4:clockAt(focusHour);break;case 5:twilight(night);break;case 6:monthAt(chosenMonth);updateMel();break;
 case 7:calendarAt(calMonth);break;case 8:setTicket(ticketDate);break;case 9:showPair(matchIndex);break;case lastTrack-3:drawQuiz();break;case lastTrack-2:showMark(mark);break;
 case lastTrack-1:paintPoster();burst(.72,.34,70);break}
 if(i>=10&&i<lastTrack-3)bonus[i-10][4]?.();page.scrollTop=0;$('#live').textContent=pad(i)+' '+titles[i];if(bgm&&i!==old)sound.chime(i)
}
const quiet=matchMedia('(prefers-reduced-motion: reduce)'), cv=$('#dust'),pen=cv.getContext('2d');
let motes=[],sparks=[],width,height,lastDraw=0;
function sizeDust(){
 let scale=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;cv.width=width*scale;cv.height=height*scale;pen.setTransform(scale,0,0,scale,0,0);
 motes=range(Math.min(90,Math.ceil(width*height/16000))).map(()=>[Math.random()*width,Math.random()*height,.6+Math.random()*1.45,Math.random()*10])
}
function burst(x,y,n){
 if(quiet.matches)return;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=Math.random()*6+1;sparks.push([x*width,y*height,Math.cos(a)*v,Math.sin(a)*v-2,1,['#ffce61','#ff9076','#c59cff','#fff9e2'][i%4]])}
}
function dust(t){
 requestAnimationFrame(dust);if(t-lastDraw<33)return;lastDraw=t;
 pen.clearRect(0,0,width,height);if(quiet.matches||document.hidden)return;
 pen.fillStyle='#ffe298';for(let p of motes){
 p[1]-=.12*p[2];if(p[1]<0)p[1]=height;
 pen.globalAlpha=(.32+Math.sin(t*.0016+p[3])*.29)*(pos?.65:1);pen.beginPath();pen.arc(p[0]+Math.sin(p[1]*.006+p[3])*15,p[1],p[2],0,Math.PI*2);pen.fill()}
 for(let p of sparks){pen.globalAlpha=Math.max(0,p[4]);pen.fillStyle=p[5];pen.save();pen.translate(p[0],p[1]);pen.rotate(p[4]*9);pen.fillRect(-3,-4,6,8);pen.restore();p[0]+=p[2];p[1]+=p[3];p[3]+=.16;p[4]-=.018}
 sparks=sparks.filter(p=>p[4]>0);pen.globalAlpha=1
}
addEventListener('resize',sizeDust);sizeDust();requestAnimationFrame(dust);
document.addEventListener('keydown',e=>{
 if(e.target.matches('input[type=range],select'))return;if(modal.open||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 if((e.code==='Space'||e.key==='Enter')&&e.target.closest('button,input,a'))return;
 let d=['ArrowDown','ArrowRight','PageDown',' ','Enter'].includes(e.key)?1:['ArrowUp','ArrowLeft','PageUp'].includes(e.key)?-1:0;
 if(d){e.preventDefault();if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(canScroll(d)){page.scrollBy({top:d*page.clientHeight*.7,behavior:'smooth'});return}}go(pos+d)}
 if(e.key==='Home')go(0);if(e.key==='End')go(lastTrack)
});
function canScroll(d){return d>0?page.scrollTop+page.clientHeight<page.scrollHeight-3:page.scrollTop>3}
let lastWheel=0,acc=0,turn=0;
addEventListener('wheel',e=>{
 if(e.ctrlKey||modal.open||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 let t=performance.now(),v=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?innerHeight:1),gap=t-lastWheel;lastWheel=t;
 if(canScroll(v)){turn=t-220;acc=0;return}
 if(gap>170||v*acc<0)acc=0;if(t-turn<500||gap<100&&Math.abs(v)<12&&t-turn<1150)return;
 acc+=v;if(Math.abs(acc)>40){go(pos+Math.sign(acc));turn=t;acc=0}
},{passive:true});
let touch;
page.addEventListener('touchstart',e=>{
 const p=e.touches[0];touch=e.touches.length!==1||e.target.closest('input,select,.slider')?null:[p.clientX,p.clientY,canScroll(-1),canScroll(1),pos]
},{passive:true});
page.addEventListener('touchend',e=>{
 if(!touch||e.touches.length||modal.open||touch[4]!==pos)return;
 const p=e.changedTouches[0],x=touch[0]-p.clientX,y=touch[1]-p.clientY;
 if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y)*1.3)go(pos+Math.sign(x));
 else if(Math.abs(y)>67&&Math.abs(y)>Math.abs(x)*1.3&&!touch[y>0?3:2])go(pos+Math.sign(y));
 touch=null
},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMelody();if(bgm)sound.stop()}else if(bgm)sound.start()});
go(0);
