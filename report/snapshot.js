// The static HTML notice also works in a previewer that never runs JavaScript.
function finishOpening(){
  const guide=$('#openGuide');
  const dismiss=()=>guide.remove();
  if(/MicroMessenger/i.test(navigator.userAgent)){
    const next=$('#continueReading');
    next.hidden=false;
    next.onclick=dismiss;
  }else dismiss();
}

// The photo is rendered from a copy of this chapter, never the surrounding
// document, raw ledger, other chapters, dialogs or navigation controls.
const chapterPhotos=(()=>{
  const jpegCache=new Map();
  const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  function decoded(src){
    return new Promise((resolve,reject)=>{
      const image=new Image();
      const timer=setTimeout(()=>reject(Error('image timeout')),12000);
      image.onload=()=>{clearTimeout(timer);resolve(image)};
      image.onerror=()=>{clearTimeout(timer);reject(Error('image unavailable'))};
      image.src=src;
    })
  }

  async function artFor(name,src){
    if(jpegCache.has(name))return jpegCache.get(name);
    const img=await decoded(src), cv=document.createElement('canvas');
    const scale=Math.min(1,(name==='hero'?1920:1400)/img.naturalWidth);
    cv.width=Math.round(scale*img.naturalWidth);cv.height=Math.round(scale*img.naturalHeight);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    const pixels=cv.toDataURL('image/jpeg',.94);
    cv.width=cv.height=1;
    jpegCache.set(name,pixels);
    return pixels
  }

  // Resolve responsive rules at the intended layout width before scaling to
  // print resolution. This keeps a 1080px PNG in the phone layout on desktop.
  function freezeCSS(win,w,h){
    function render(rules){
      return Array.from(rules,r=>{
        if(r.type===CSSRule.MEDIA_RULE)return win.matchMedia(r.conditionText).matches?render(r.cssRules):'';
        if(r.type!==CSSRule.STYLE_RULE)return '';
        return r.cssText
          .replaceAll(':root','.photoSheet').replace(/\bhtml\b/g,'.photoSheet')
          .replace(/\bbody\b/g,'.photoBody')
          .replace(/(-?(?:\d*\.)?\d+)d?v([wh])\b/g,(_,val,axis)=>Number(val)*(axis==='w'?w:h)/100+'px')
      }).join('\n')
    }
    return render($('#reportStyle').sheet.cssRules)
  }

  const cssEnd=`
    .photoSheet,.photoBody{display:block;position:relative;width:100%;height:100%;overflow:hidden;margin:0}
    .photoSheet,.photoSheet *,.photoSheet *:before,.photoSheet *:after{
      animation:none!important;transition:none!important;backdrop-filter:none!important;pointer-events:none!important}
    .photoBody #wash:after{display:none}
    .photoBody #page{inset:auto;top:0;left:0;position:relative;width:100%;height:auto;overflow:visible;transform-origin:center top}
    .photoBody.cover #page{height:100%;overflow:hidden}
    .photoBody .scene{min-height:0!important}
    .photoBody .left,.photoBody .right,.photoBody .scene{opacity:1;transform:none}
    .photoBody .poster img{width:100%;border-radius:6px;display:block}
    .photoBody .photoHeading{position:absolute;z-index:5;inset:0 6% auto;height:var(--ph);display:flex;align-items:center;
      gap:.65em;font-size:var(--ps);letter-spacing:.05em;font-weight:600;color:#fff7e4}
    .photoHeading .icon{width:1.75em;height:1.75em;color:#ffd269}
    .photoHeading span{margin-left:auto;letter-spacing:.08em;font-weight:500}
    .photoBody .launch,.photoBody .chartBase,.photoBody .check,.photoBody .swap,
    .photoBody .left>.link,.photoBody .actions,.photoBody .sleevecap,.photoBody .left>#playmel{display:none!important}
    .photoBody.portrait .scene{padding:10px 0;gap:18px}
    .photoBody.portrait .scene.hitlist{gap:0}
    .photoBody.portrait .chartPlaces button{height:clamp(25px,425px / var(--rankCount),39px);font-size:15px;grid-template-columns:10% minmax(0,1fr) 16% 27%}
    .photoBody.portrait .field #stampArt{width:min(100%,337px)}
    .photoBody.portrait .imprints button{font-size:14px}
    .photoBody .pairnav button,.photoBody .calhead button{visibility:hidden}
    .photoBody .link,.photoBody .printTip{display:none!important}
    @supports (-webkit-touch-callout:default) or (-webkit-nbsp-mode:normal){
      .photoBody *{box-shadow:none!important;text-shadow:none!important}
    }
    .photoBody.portrait .album{margin:0 0 12px}
    .photoBody.portrait.cover .intro{left:8%;top:var(--ph)}
    .photoBody.portrait.cover .intro h1{font-size:63px}
    .photoBody.portrait.cover .intro p{font-size:16px;margin:18px 0 0}
    .photoBody.portrait.cover .coverart{height:57%}
    .photoBody.portrait .left p{line-height:1.6}
    .photoBody.portrait .left h2{font-size:30px}
    .photoBody.portrait .poster{width:192px}
    .photoBody.portrait .chartPlaces .icon{display:none}
    .photoBody .chartPlaces button b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  `;

  async function layout(photograph,portrait){
    const w=portrait?450:Math.max(300,Math.round(photograph.w)), h=portrait?600:Math.max(360,Math.round(photograph.h));
    const head=portrait?58:Math.round(Math.max(46,Math.min(94,h*.09)));
    const foot=portrait?20:Math.round(Math.max(24,h*.047));
    const f=document.createElement('iframe');
    f.setAttribute('aria-hidden','true');f.tabIndex=-1;
    // No URL, script or network load. Only use the initial blank document to measure layout.
    f.style.cssText=`position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;border:0;pointer-events:none;opacity:0`;
    document.body.append(f);
    try{
      const doc=f.contentDocument;
      doc.body.style.margin='0';
      const shell=doc.createElement('div');shell.className='photoSheet';
      shell.style.cssText=`--glow:${photograph.color};--ph:${head}px;--ps:${Math.min(20,Math.max(11,w*.031))}px;width:${w}px;height:${h}px`;
      const css=doc.createElement('style');
      css.textContent=freezeCSS(f.contentWindow,w,h)+cssEnd;
      shell.append(css);
      const body=doc.createElement('div');
      body.className='photoBody'+(photograph.cover?' cover':'')+(portrait?' portrait':'');
      body.dataset.scene=photograph.index;
      body.append(doc.importNode(document.querySelector('body>svg'),true));
      body.insertAdjacentHTML('beforeend',`<div id="wash"></div><div class="photoHeading">${icon('brand')}清华大学校园卡<span>2026 年度消费报告</span></div>`);
      const scene=doc.importNode(photograph.content,true);
      body.append(scene);shell.append(body);doc.body.append(shell);
      if(photograph.cover)css.textContent+=`.coverart{background-image:url("${await artFor('hero',HERO)}")}`;
      if(scene.querySelector('.quad.q0,.quad.q1,.quad.q2,.quad.q3'))
        css.textContent+=`.quad{background-image:url("${await artFor('base',QUAD)}")}`;
      if(scene.querySelector('.quad.q4,.quad.q5,.quad.q6,.quad.q7'))
        css.textContent+=`.quad.q4,.quad.q5,.quad.q6,.quad.q7{background-image:url("${await artFor('extra',EXTRA)}")}`;
      if(doc.fonts)await doc.fonts.ready;
      await Promise.all(Array.from(scene.querySelectorAll('img'),img=>img.decode()));
      let height=h;
      if(!photograph.cover){
        const innerH=Math.ceil(Math.max(scene.scrollHeight,scene.getBoundingClientRect().height));
        if(!portrait)height=Math.max(h,innerH+head+foot);
        const available=height-head-foot;
        const factor=Math.min(1,available/Math.max(1,innerH));
        scene.style.top=Math.round(head+(available-innerH*factor)/2)+'px';
        scene.style.transform='scale('+factor+')';
        shell.style.height=height+'px'
      }
      const pixels=portrait?1080:Math.min(2160,Math.max(1080,Math.round(w*1.6)));
      const scale=Math.min(pixels/w,8192/height,Math.sqrt(11000000/(w*height)));
      const widthPx=Math.round(w*scale),heightPx=Math.round(height*scale);
      // WebKit does not consistently apply SVG viewBox scaling to HTML.
      // Give the foreignObject its final pixel size and scale the HTML itself.
      shell.style.transformOrigin='0 0';
      shell.style.transform=`scale(${widthPx/w},${heightPx/height})`;
      const markup=new XMLSerializer().serializeToString(shell);
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}"><foreignObject width="${widthPx}" height="${heightPx}">${markup}</foreignObject></svg>`;
      return {svg,widthPx,heightPx,hasArt:!!scene.querySelector('.coverart,.quad,img')}
    }finally{f.remove()}
  }

  function readChapter(){
    const content=page.cloneNode(true);
    content.removeAttribute('style');
    content.querySelectorAll('.hint').forEach(el=>{
      if(el.textContent.trim().startsWith('点'))el.remove()
    });
    const key=content.querySelector('.cal .key');
    if(key?.lastChild?.nodeType===Node.TEXT_NODE)key.lastChild.remove();
    for(const el of content.querySelectorAll('*')){
      for(const a of [...el.attributes])if(a.name.startsWith('on'))el.removeAttribute(a.name)
    }
    content.querySelectorAll('canvas').forEach((copy,i)=>{
      const source=page.querySelectorAll('canvas')[i];
      const img=document.createElement('img');
      img.src=source.toDataURL('image/png');img.width=source.width;img.height=source.height;
      img.style.height='auto';copy.replaceWith(img)
    });
    content.querySelectorAll('input').forEach((copy,i)=>{
      const src=page.querySelectorAll('input')[i];
      copy.setAttribute('value',src.value);copy.toggleAttribute('checked',src.checked)
    });
    return {content,index:pos,cover:pos===0,color:colors[pos],title:titles[pos],w:innerWidth,h:innerHeight}
  }

  async function make(shot,portrait){
    const {svg,widthPx,heightPx,hasArt}=await layout(shot,portrait);
    const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    const image=await decoded(src);
    await waitFrame();
    const canvas=document.createElement('canvas');
    canvas.width=widthPx;canvas.height=heightPx;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0,widthPx,heightPx);
    // Some WebKit versions dispatch load before the nested artwork is ready.
    if(hasArt){
      await new Promise(resolve=>setTimeout(resolve,150));
      const painted=await decoded(src);
      await waitFrame();ctx.drawImage(painted,0,0,widthPx,heightPx)
    }
    if(!ctx.getImageData(2,2,1,1).data[3]||
       !ctx.getImageData(widthPx-3,heightPx-3,1,1).data[3])throw Error('empty');
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    canvas.width=canvas.height=1;
    if(!blob||blob.size<4000)throw Error('empty');
    return {blob,widthPx,heightPx}
  }
  return {readChapter,make}
})();

function openSnapshot(){
  const shot=chapterPhotos.readChapter();
  showInfo('保存图片 · '+shot.title,`<div class="photoPanel">
    <div class="photoChoices"><button id="photoPortrait" aria-pressed="true">朋友圈竖图</button><button id="photoFull" aria-pressed="false">完整页面</button></div>
    <div class="photoView"><img id="photoPreview" hidden alt="本页分享图预览"></div>
    <div id="photoMessage" role="status" aria-live="polite"></div>
    <div class="photoActions"><a class="pill" id="photoSave" hidden>${icon('download')}保存 PNG</a><button id="photoShare" hidden>系统分享</button></div>
    <p>手机也可以长按图片保存。下载的图片可能在“文件”里。<strong>发朋友圈前，请检查图中的金额、地点等个人信息。</strong></p>
  </div>`);
  const panel=$('.photoPanel'), image=$('#photoPreview'), download=$('#photoSave');
  const share=$('#photoShare'), msg=$('#photoMessage'), portrait=$('#photoPortrait'), full=$('#photoFull');
  let generation=0, url;
  function reset(){
    if(url)URL.revokeObjectURL(url);
    url=null;
    image.hidden=share.hidden=download.hidden=true;
    image.removeAttribute('src');
    download.removeAttribute('href');
    share.onclick=null
  }
  modal.addEventListener('close',()=>{
    generation++;reset();panel.remove()
  },{once:true});
  async function preview(vertical){
    const current=++generation;
    const active=()=>current===generation&&modal.open&&panel.isConnected;
    portrait.setAttribute('aria-pressed',vertical);
    full.setAttribute('aria-pressed',!vertical);
    reset();
    msg.textContent='正在生成本页图片…';
    try{
      const {blob,widthPx,heightPx}=await chapterPhotos.make(shot,vertical);
      if(!active())return;
      const name=`清华校园卡2026-${pad(shot.index)}-${shot.title}-${vertical?'朋友圈':'完整页面'}.png`;
      url=URL.createObjectURL(blob);
      image.src=url;
      await image.decode();
      if(!active())return;
      image.hidden=download.hidden=false;
      download.href=url;
      download.download=name;
      msg.textContent=`${widthPx} × ${heightPx}  ·  PNG`;
      if(navigator.share&&navigator.canShare&&typeof File==='function'){
        const data={files:[new File([blob],name,{type:'image/png'})]};
        if(navigator.canShare(data)){
          share.hidden=false;
          share.onclick=async()=>{
            try{await navigator.share(data)}
            catch(err){if(active()&&err.name!=='AbortError')msg.textContent='请先保存 PNG，再从相册或文件分享。'}
          }
        }
      }
    }catch(err){
      if(!active()||!image.hidden)return;
      reset();
      msg.textContent='未能生成图片。点上方选项重试，或用电脑浏览器打开 HTML 后保存。'
    }
  }
  portrait.onclick=()=>preview(true);
  full.onclick=()=>preview(false);
  preview(true)
}
