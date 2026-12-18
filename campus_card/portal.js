// Only runs on the official transaction page. Never return input content to Python.
({action, start, end}) => {
  const route = /(?:^|\/)userselftrade\/?$/i;
  if (location.protocol !== 'https:' ||
      !['card.tsinghua.edu.cn', 'webvpn.tsinghua.edu.cn'].includes(location.hostname) ||
      ![location.pathname,location.hash.slice(1).split('?')[0]].some(x=>route.test(x))) return 'outside';
  const visible = el => !!el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  if ([...document.querySelectorAll('input[type=password]')].some(visible)) return 'outside';
  const compact = s => String(s || '').replace(/[\s：:＊*]/g, '').toUpperCase();
  const txt = el => compact(el.innerText || (el.matches('input[type=button],input[type=submit]') ? el.value : el.textContent));
  const controls='button,a,[role=button],input[type=button],input[type=submit],.btn,.layui-btn,.el-button,[onclick]';
  const disabled=':disabled,[disabled],.disabled,[aria-disabled=true],.is-disabled,[inert]';
  const dialogs='[role=dialog],[role=alertdialog],dialog[open],.layui-layer-dialog,.el-message-box,.ant-modal,.modal.show,.modal.in';
  const button = (re,root=document) => {
    // Prefer the actual control. A layout column containing just one button
    // has exactly the same innerText, but clicking that column does nothing.
    const matches = [];
    for(const el of root.querySelectorAll(controls+',span,div')) {
      if(!visible(el)||el.childElementCount>6||el.closest('header,nav,footer')||el.closest(disabled)) continue;
      if(root===document&&el.closest(dialogs))continue;
      if(!re.test(txt(el)))continue;
      const target=el.closest(controls)||el;
      if(!root.contains(target)||!visible(target)||!re.test(txt(target)))continue;
      if(target.matches(controls))return target;
      if(!target.querySelector(controls))matches.push(target);
    }
    // A span inside a clickable custom div bubbles up. The reverse is false.
    return matches.find(x=>!matches.some(y=>x!==y&&x.contains(y)));
  };
  const findQuery=()=>button(/^(查询|搜索|查询记录)$/);
  const findExport=()=>button(/^(EXCEL导出|导出EXCEL|导出EXCEL表格|导出交易记录|导出)$/);
  const popup=[...document.querySelectorAll(dialogs)].find(visible);
  if(popup) {
    if(action!=='confirm'||popup.querySelector('input,textarea,select'))return 'dialog';
    const message=popup.querySelector('.el-message-box__message,.layui-layer-content,.ant-modal-confirm-content,.modal-body,p');
    const body=compact(message?.innerText||popup.innerText).replace(/[，。？！?！!]/g,'');
    // Only a plain export confirmation. Never accept login or other prompts.
    if(!/^(?:温馨提示|提示)?(?:您|请|是否|确定|确认|需要|要|立即|继续|将)*(?:导出|下载)(?:本次|全部|所有|当前|查询|的|交易|记录|数据|结果|EXCEL|表格|文件|账单|明细|吗)*(?:(?:取消|确定|确认|导出|下载){1,2})?$/.test(body))return 'dialog';
    return button(/^(确定|确认|导出|确认导出|确定导出|下载|EXCEL导出)$/,popup)||'dialog';
  }
  if(action==='confirm')return 'none';
  const labels=Array.from(document.querySelectorAll('label,span,th,div,td,b,p,strong,dt,li')).filter(e=>e.childElementCount<4&&visible(e));
  const label = re => labels.find(e=>re.test(txt(e)));
  const safe = e=>visible(e)&&e.matches('input')&&['text','date','search','datetime-local'].includes(e.type)
       && !e.disabled && !/password|username|email|one-time-code|current-password|new-password|验证码|账号|密码/i.test([e.autocomplete,e.name,e.placeholder,e.id].join(' '));
  const dates=Array.from(document.querySelectorAll('input')).filter(safe);
  const current=e=>String(e.value||'').trim();
  const dateLike=s=>/^20\d{2}[\/.-]\d{1,2}[\/.-]\d{1,2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/.test(s);
  function byLabel(re, names) {
    const l=label(re);
    if(l?.control &&safe(l.control))return l.control;
    for(let a=l,i=0;a&&i<4;i++,a=a.parentElement){
      const list=dates.filter(d=>a.contains(d));
      if(list.length===1)return list[0];
      if(list.length>1)break;
    }
    return dates.find(el=>names.test([el.placeholder,el.getAttribute('aria-label'),el.id,el.name].join(' ')));
  }
  let from=byLabel(/^(开始|起始)(日期|时间)$/,/(开始|起始)(时间|日期)|(?:start|begin|from)[_-]?(?:time|date)|^start$/i);
  let to=byLabel(/^(结束|截止)(日期|时间)$/,/(结束|截止)(时间|日期)|(?:end|to|stop)[_-]?(?:time|date)|^end$/i);
  if(!from||!to||from===to){
    const tagged=dates.filter(e=>e.type==='date'||e.type==='datetime-local'||e.matches('.el-range-input,.Wdate,.layui-laydate,input[lay-key]')||dateLike(current(e)));
    if(tagged.length===2){[from,to]=tagged}
  }
  if(!from||!to||from===to||!findQuery())return 'waiting';
  const dataRoot = from.closest('form') || document;
  const category=label(/^查询类型$/);
  const categoryRoot=()=>{
    for(let el=category?.parentElement,i=0;el&&i<5;el=el.parentElement,i++){
      if(el.querySelector('select,[role=combobox],.el-select,.ant-select,.layui-form-select,input[readonly],.select2,.select'))return el;
    }
    return dataRoot;
  };
  const scope=categoryRoot();
  const selects=[...scope.querySelectorAll('select')].filter(s=>[...s.options].some(o=>/^(所有|全部)$/.test(txt(o))));
  const sel=selects.length===1?selects[0]:null;
  function chooseAll(change){
    if(sel){
      const opt=[...sel.options].find(o=>/^(所有|全部)$/.test(txt(o)));
      if(sel.disabled||!opt)return false;
      if(!opt.selected&&change){
        sel.value=opt.value;
        for(const name of ['input','change'])sel.dispatchEvent(new Event(name,{bubbles:true}));
      }
      return opt.selected;
    }
    const combo=[...scope.querySelectorAll('[role=combobox],.ant-select-selection-item,.el-select__selected-item,.select2-selection__rendered,.layui-form-select input,input[readonly],.select,.dropdown-toggle')].filter(e=>e!==from&&e!==to&&visible(e));
    const exact=el=>/^(所有|全部)$/.test(el.matches('input')?(safe(el)?compact(current(el)):''):txt(el));
    if(combo.some(exact))return true;
    if([...scope.querySelectorAll('span,div,li,a,label,dd')].some(e=>visible(e)&&e.childElementCount<2&&exact(e)))return true;
    if(change&&combo.length===1){combo[0].click();return 'open'}
    return false;
  }
  function norm(el) {
    const m=current(el).match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/);
    return m ? [m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/') : '';
  }
  function setDate(el, value, isEnd){
    const previous=current(el);
    const delim=el.type==='date'||el.type==='datetime-local'||/^\d{4}-/.test(previous)||/yyyy-/i.test(el.placeholder)?'-':'/';
    const time=el.type==='datetime-local'?'T':/[ T]\d\d:\d\d/.test(previous)?' ':'';
    const val=value.split('/').join(delim)+(time?time+(isEnd?'23:59:59':'00:00:00'):'');
    if(previous===val)return;
    // Dispatch form events for native, Vue, jQuery and React-backed date fields.
    const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    set.call(el,val);
    for(const name of ['input','change','blur'])el.dispatchEvent(new Event(name,{bubbles:true}));
  }
  const checkDates=()=>norm(from)===start&&norm(to)===end;
  if(action==='fill'){
    setDate(from,start,false);setDate(to,end,true);
    const status=chooseAll(true);
    return status==='open'?'combo':'filled';
  }
  if(action==='combo'){
    const opt=[...document.querySelectorAll('[role=option],.el-select-dropdown__item,.ant-select-item-option,li,dd,.dropdown-item')].find(el=>visible(el)&&/^(所有|全部)$/.test(txt(el)));
    if(opt){opt.click();return 'filled'}
    return 'manual';
  }
  if(!checkDates()||!chooseAll(false))return 'manual';
  if(action==='query')return findQuery();
  if(action==='export'){
    if([...document.querySelectorAll('.layui-layer-loading,.el-loading-mask,.ant-spin-spinning,.loading,[aria-busy=true]')].some(visible))return 'busy';
    const exportBtn=findExport();
    if(!exportBtn)return 'waiting';
    return exportBtn;
  }
  return 'ready';
}
