"use strict";
let db;
const ui = {
  tab:'content', kind:'', library:'photo', pickFor:'', query:'', preview:false,
  zoom:'auto', pageCount:1, past:[], future:[], save:'ok', rendering:0, exporting:false
};
const current = () => db.resumes.find(r=>r.id===db.current);
const findItem = key => db.items.find(i=>i.id===key);
const findPhoto = key => db.photos.find(p=>p.id===key);
const section = kind => current().sections.find(s=>s.kind===kind);
const spec = kind => kinds[kind] || [db.custom.find(c=>c.id===kind)?.name||'其他经历','标题','副标题','时间','详细说明'];
const sectionName = s => s.name || spec(s.kind)[0];
const allTypes = () => [...Object.keys(kinds),...db.custom.map(c=>c.id)];
const itemName = t => t.title || t.sub || t.text.slice(0,40) || '未命名内容';
const usedBy = key => db.resumes.filter(r=>r.sections.some(s=>s.ids.includes(key)));
const dialog = $('#dialog');
const popup = $('#pop');
let toastTimer, saveNumber=0, lastError='';
const local = (action, params={}) => window.webkit.messageHandlers.local.postMessage({action,...params});

function toast(text, error=false) {
  clearTimeout(toastTimer);
  const el=$('#toast');
  if(dialog.open) dialog.append(el); else document.body.append(el);
  el.textContent=text;el.className=error?'bad show':'show';
  toastTimer=setTimeout(()=>{el.className=''},error?5200:2350);
}
function fail(err) {toast(err?.message||String(err),true);console.error(err)}
function save() {
  const n=++saveNumber;
  ui.save='saving';status();
  return local('save',{data:JSON.stringify(db)}).then(()=>{
    if(n===saveNumber){ui.save='ok';status()}
  }).catch(e=>{
    if(n!==saveNumber) return;
    lastError=e.message||String(e);ui.save='error';status();
    toast('未能保存：'+lastError,true);
  });
}
function status() {
  const el=$('#saveStatus');if(!el) return;
  const failed=ui.save==='error';
  el.classList.toggle('error',failed);
  el.innerHTML=failed?'保存失败，点击重试':icon('saved',16)+(ui.save==='ok'?'已保存到本机':'正在保存…');
  el.title=failed?lastError:'简历和素材保存在简页.app 旁的「资料」文件夹';
}
function commit(change,message='',redraw=true) {
  const old=JSON.stringify(db);
  change();
  if(JSON.stringify(db)===old) {if(redraw) render();return}
  ui.past.push(old);
  if(ui.past.length>60) ui.past.shift();
  ui.future.length=0;
  save();
  if(redraw) render();
  if(message) toast(message);
}
function rewind(back) {
  const from=back?ui.past:ui.future,to=back?ui.future:ui.past;
  if(!from.length) return;
  const prev=db.current;ui.replaceKey='';ui.pickFor='';
  to.push(JSON.stringify(db));db=JSON.parse(from.pop());
  if(prev!==db.current||!section(ui.kind)) ui.kind='';
  if(ui.library!=='photo'&&!allTypes().includes(ui.library)) ui.library='photo';
  save();render();
}
function btn(act,label,glyph='',cls='',key='',hint='',attrs='') {
  const tip=hint?` title="${esc(hint)}" aria-label="${esc(hint)}"`:'';
  return `<button type="button" data-act="${act}" class="${cls}" data-id="${esc(key)}"${tip} ${attrs}>${glyph?icon(glyph,label?17:18):''}${label}</button>`;
}
const ib = (action,glyph,hint,key='',cls='',disabled=false) => btn(action,'',glyph,'icon-btn '+cls,key,hint,disabled?'disabled':'');
function renderBar(){
  const r=current();
  $('#toolbar').innerHTML=`<div class="brand">${brand}<strong>简页</strong></div>
  <span class="divider"></span>
  <button type="button" data-act="docs" class="doc-name" title="管理简历或新建版本"><span class="ellipsis">${esc(r.title)}</span>${r.sample?'<small>示例</small>':''}${icon('down',16)}</button>
  <div class="grow"></div>
  <button id="saveStatus" type="button" data-act="save"></button>
  <div class="history">
  ${ib('undo','undo','撤销上一步','','',!ui.past.length)}
  ${ib('redo','redo','重做','','',!ui.future.length)}</div>
  <span class="divider"></span>
  ${btn('preview',ui.preview?'返回编辑':'预览',ui.preview?'back':'eye','secondary')}
  ${btn('export',ui.exporting?'导出中…':'导出 PDF','download','primary','','',''+(ui.exporting?'disabled':''))}`;
  status();
}
function renderNav() {
  $('#nav').innerHTML=[['content','内容'],['library','素材库'],['template','模板'],['style','排版']].map(([key,title])=>
    `<button data-act="tab" data-id="${key}" class="tab ${ui.tab===key?'active':''}">${icon(key,22)}${title}</button>`).join('')+
    `<div class="grow"></div><button class="tab" data-act="docs" title="新建、复制和管理简历">${icon('copy',21)}简历夹</button><button class="tab storage" data-act="storage" title="本机存储">${icon('drive',20)}存储</button>`;
}
function render(reset=false) {
  document.body.classList.toggle('preview',ui.preview);
  renderBar();renderNav();renderPanel(reset);draw();
}
function renderPanel(reset=false) {
  const panel=$('#panel'),prev=$('.scroll',panel)?.scrollTop||0;
  if(ui.tab==='content') panel.innerHTML=ui.kind&&section(ui.kind)?sectionPanel():contentPanel();
  if(ui.tab==='library') panel.innerHTML=libraryPanel();
  if(ui.tab==='template') panel.innerHTML=templatePanel();
  if(ui.tab==='style') panel.innerHTML=stylePanel();
  if(!reset&&$('.scroll',panel)) $('.scroll',panel).scrollTop=prev;
  hydrate();
}
function tab(name,kind='') {
  ui.tab=name;ui.kind=kind;ui.pickFor='';ui.replaceKey='';ui.query='';
  renderNav();renderPanel(true);
}
function contentTab(kind='') {
  if(ui.preview) return;
  tab('content',kind);
}
function library(kind,pickFor='',replaceKey='') {
  ui.library=kind;
  tab('library');ui.pickFor=pickFor;ui.replaceKey=replaceKey;
  if(pickFor) renderPanel(true);
}
function header(title,action='',back='') {
  return `<div class="panel-head">${back?ib('back','left','返回',back):''}<h2 class="ellipsis">${esc(title)}</h2><div class="grow"></div>${action}</div>`;
}
function contentPanel() {
  const r=current(),p=r.profile;
  return header('简历内容',btn('modules','添加模块','plus','text-btn'))+`<div class="scroll">
  <div class="profile-card">
    <button class="avatar" data-act="photos" title="选择证件照">${r.photo?`<img data-photo="${r.photo}" alt="">`:icon('user',31)}<i>${icon('camera',13)}</i></button>
    <button class="person" data-act="profile"><b class="ellipsis">${esc(p.name||'填写基本信息')}</b><span class="ellipsis">${esc(p.job||'添加求职意向')}</span></button>
    ${ib('profile','edit','编辑基本信息')}
  </div>
  <div class="caption"><span>内容模块</span><span class="help">拖动排序</span></div>
  <div class="sections">${r.sections.map(s=>`<div class="section-card ${s.visible?'':'off'}" data-sort="section" data-id="${s.kind}">
    <span class="handle" draggable="true" title="拖动调整顺序">${icon('grip',16)}</span>
    <button class="section-name" data-act="section" data-id="${s.kind}">${icon(s.kind,19)}<span class="ellipsis">${esc(sectionName(s))}</span><em>${s.ids.length}</em></button>
    ${ib('visibility',s.visible?'eye':'hidden',s.visible?'在简历中隐藏':'在简历中显示',s.kind,'visibility')}
    ${ib('section','right','编辑'+sectionName(s),s.kind,'into')}
  </div>`).join('')}</div>
  </div>`;
}
function sectionPanel() {
  const s=section(ui.kind),list=s.ids.map(findItem);
  return header(sectionName(s),ib('section-menu','more','模块设置',s.kind),'main')+`<div class="scroll">
  ${!s.visible?`<div class="notice">此模块已隐藏 ${btn('visibility','显示','eye','text-btn',s.kind)}</div>`:''}
  <div class="actions two">${btn('new-item','新增内容','plus','primary',s.kind)}${btn('select-item','从素材库选择','library','secondary',s.kind)}</div>
  <div class="items">${list.length?list.map(t=>itemCard(t,false)).join(''):empty('还没有内容','新增一条，或从素材库中选用。')}</div>
  </div>`;
}
function empty(title,hint='') {
  return `<div class="empty">${icon('content',32)}<strong>${esc(title)}</strong>${esc(hint)}</div>`;
}
function itemCard(t,inLib) {
  const used=section(t.kind)?.ids.includes(t.id);
  const act=inLib?'library-edit':'edit-item';
  const sub=[t.sub,t.date].filter(Boolean).join(' · ');
  return `<div class="item-card ${inLib&&used?'selected':''}" ${inLib?'':`data-sort="item" data-id="${t.id}"`}>
    <div class="item-title">
    ${inLib?'':`<span class="handle" draggable="true" title="拖动排序">${icon('grip',17)}</span>`}
    <button class="entry-title" data-act="${act}" data-id="${t.id}">${esc(itemName(t))}</button>
    ${ib(inLib?'library-menu':'item-menu','more','更多操作',t.id)}</div>
    ${sub?`<p>${esc(sub)}</p>`:''}
    ${t.text&&t.title?`<p class="clip">${esc(t.text)}</p>`:''}
    ${t.files.map(f=>`<button class="file-link" data-act="file" data-id="${f.key}">${icon('clip',14)}<span class="ellipsis">${esc(f.name)}</span></button>`).join('')}
    <div class="item-bottom">${btn(act,'编辑','edit','plain',t.id)}<div class="grow"></div>${inLib?
      (ui.replaceKey?btn('replace-with','换成这条','swap','text-btn',t.id):btn('include',used?'已选用':'选用',used?'check':'plus',used?'text-btn used':'text-btn',t.id,used?'从简历移除':'添加到简历')):
      btn('replace','替换','swap','text-btn replace',t.id)+
      btn('include','移出简历','minus','plain',t.id,'素材库中仍会保留')}</div>
  </div>`;
}
function libraryPanel() {
  const k=ui.library,photo=k==='photo';
  const r=current();
  const filter=`<div class="filters">${['photo','cert','award','paper'].map(v=>btn('filter',v==='photo'?'证件照':({cert:'证书',award:'奖项',paper:'论文'})[v],'',v===k?'active':'',v)).join('')}
    <button data-act="more-types" class="${['photo','cert','award','paper'].includes(k)?'':'active'}">更多${icon('down',13)}</button></div>`;
  const title=photo?'证件照':spec(k)[0];
  const add=photo?btn('import-photos','导入照片','upload','text-btn'):btn('library-new','新增','plus','text-btn',k);
  return header(ui.replaceKey?'替换内容':ui.pickFor?'选择素材':'素材库',add,ui.pickFor||'')+`<div class="scroll">
  ${ui.pickFor?'':filter}
  ${ui.replaceKey?'<div class="notice"><span class="ellipsis">当前选用 · '+esc(itemName(findItem(ui.replaceKey)))+'</span></div>':''}
  <div class="caption"><span>${esc(title)} · ${photo?db.photos.length:db.items.filter(t=>t.kind===k).length}</span>${photo?(r.photo?btn('select-photo','不使用照片','','text-btn'):'' ):btn('import-files','批量导入','upload','plain',k,'导入图片或 PDF，每个文件创建一条素材')}</div>
  ${photo?photosGrid():`<label class="search">${icon('search',16)}<input placeholder="搜索${esc(title)}" aria-label="搜索素材" value="${esc(ui.query)}" id="query"></label><div id="results" class="items">${filteredItems()}</div>`}
  </div>`;
}
function filteredItems() {
  const src=db.items.filter(t=>t.kind===ui.library&&(!ui.replaceKey||!section(t.kind)?.ids.includes(t.id)));
  const list=src.filter(t=>[t.title,t.sub,t.text,t.date,...t.files.map(f=>f.name)].join(' ').toLowerCase().includes(ui.query.toLowerCase().trim()));
  return list.length?list.map(t=>itemCard(t,true)).join(''):empty(src.length?'没有匹配的素材':ui.replaceKey?'还没有其他可替换的素材':'还没有这类素材',src.length?'换个关键词试试。':'新增文字内容，或批量导入图片、PDF。');
}
function photosGrid() {
  return `<div class="photos">${db.photos.map(p=>{
    const selected=p.id===current().photo;
    return `<div class="photo-card ${selected?'selected':''}"><button data-act="select-photo" data-id="${p.id}" title="${selected?'调整照片':'选用照片'}"><img alt="${esc(p.label)}" data-photo="${p.id}">${selected?`<i>${icon('check',14)}</i>`:''}</button>
    <div><span class="ellipsis">${esc(p.label)}</span>${ib('photo-menu','more','管理照片',p.id)}</div></div>`;
  }).join('')}<button class="drop-photo" data-act="import-photos">${icon('plus',24)}导入照片</button></div>
  ${current().photo?btn('crop','调整裁切','edit','secondary full'):''}`;
}
function hydrate() {
  for(const node of $$('img[data-photo]')) {
    const p=findPhoto(node.dataset.photo);
    if(!p) continue;
    if(pictures.has(p.id)) node.src=pictures.get(p.id).src;
    else loadPicture(p).then(pic=>{node.src=pic.src}).catch(()=>node.alt='无法读取照片');
  }
}

function templatePanel() {
  const r=current();
  const options=Object.entries(templates).map(([t,[name]])=>{
    const selected=r.template===t;
    const test={...r,template:t,style:basicStyle(t)};
    const mini=paginate(test)[0];
    if(!mini.firstChild.children.length) mini.firstChild.innerHTML=`<div class="intro"><div class="bio"><div class="full-name">姓名</div><div class="job">求职意向</div></div></div>${['教育背景','实习经历','项目经历','专业技能'].map(x=>`<div class="chunk"><div class="topic">${x}</div><div class="entries"><div class="mock-line"></div><div class="mock-line"></div></div></div>`).join('')}`;
    return `<button data-act="template" data-id="${t}" class="template ${selected?'selected':''}" title="${templates[t][2]}"><div class="thumb" inert>${mini.outerHTML}</div><div class="template-name">${name}${selected?icon('check',16):''}</div></button>`;
  });
  return header('简历模板')+`<div class="scroll"><div class="template-grid">${options.join('')}</div><p class="hint">切换模板会应用对应的字体和主题色，已选内容保持不变。</p></div>`;
}
function slider(name,key,value,min,max,step,unit='') {
  return `<label class="slider"><span>${name}<output>${value}${unit}</output></span>
  <input aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" name="${key}" data-unit="${unit}"></label>`;
}
function stylePanel() {
  const r=current(),s=r.style;
  const colors=['#245aa8','#283344','#187768','#6148c6','#8c3743','#9b5c22'];
  return header('排版设置',btn('reset-style','恢复默认','reset','plain'))+`<div class="scroll style-controls">
  <h4>主题色</h4>
  <div class="swatches">${colors.map(c=>btn('color',s.color===c?icon('check',15):'','','swatch'+(s.color===c?' active':''),c,c,`style="--sw:${c}"`)).join('')}
  <label class="choose-color" title="自定义颜色">${icon('plus',15)}<input type="color" name="color" aria-label="自定义颜色" value="${s.color}"></label></div>
  <h4>正文字体</h4>
  <div class="segmented">${[['auto','跟随模板'],['sans','黑体'],['serif','宋体']].map(([v,n])=>btn('font',n,'',s.font===v?'active':'',v)).join('')}</div>
  ${slider('正文字号','size',s.size,12,19,.5,' px')}
  ${slider('行间距','leading',s.leading,1.25,2,.05,' 倍')}
  ${slider('模块间距','gap',s.gap,8,36,1,' px')}
  ${slider('页边距','padding',s.padding,25,75,1,' px')}
  ${btn('compact','适配为一页','fit','secondary full')}
  </div>`;
}
function compact() {
  const r=current();
  if(paginate(r).length===1) return toast('当前已经是单页简历');
  const s=clone(r.style);
  let found=false;
  for(let i=0;i<16;i++) {
    s.gap=Math.max(8,s.gap-2);
    s.padding=Math.max(25,s.padding-3);
    s.leading=Math.max(1.25,+(s.leading-.05).toFixed(2));
    if(i>=2) s.size=Math.max(12,s.size-.5);
    if(paginate({...r,style:s}).length===1){found=true;break}
  }
  if(found) commit(()=>r.style=s,'已适配为一页');
  else toast('内容较多，无法在保持可读的前提下放入一页。请先精简内容。',true);
}
function zoomValue() {
  const v=$('#viewport');
  const width=Math.floor((v.clientWidth-72)*100/W);
  const height=Math.floor((v.clientHeight-42)*100/H);
  if(ui.zoom==='auto') return Math.max(35,Math.min(100,Math.floor((v.clientWidth-108)*100/W),Math.round(v.clientHeight/9.4)+5));
  if(ui.zoom==='width') return Math.max(30,width);
  if(ui.zoom==='fit') return Math.max(30,Math.min(height,width));
  return ui.zoom;
}
function sizePages() {
  const scale=zoomValue();
  const pages=$('#pages');
  pages.style.setProperty('--zoom',scale/100);
  pages.style.setProperty('--w',W*scale/100+'px');
  pages.style.setProperty('--h',H*scale/100+'px');
  $('#controls').innerHTML=`<div class="page-info">${icon('page',15)} A4 <span>·</span> 共 ${ui.pageCount} 页</div>
    <div class="grow"></div>${ib('minus','minus','缩小','','',scale<=30)}
    ${btn('zoom',scale+'%'+icon('down',13),'','zoom-text','','缩放比例')}
    ${ib('plus','plus','放大','','',scale>=200)}
    <span class="divider"></span>${ib('fit','expand',ui.zoom==='fit'?'恢复自动缩放':'显示整页')}`;
}
async function draw(other) {
  const serial=++ui.rendering;
  const r=other||current();
  if(r.photo&&!pictures.has(r.photo)) {
    try {await loadPicture(findPhoto(r.photo))}
    catch {toast('未找到照片，请到素材库中重新选择。',true)}
  }
  if(serial!==ui.rendering) return;
  const sheets=paginate(r);
  const pages=$('#pages');
  ui.pageCount=sheets.length;
  const wrappers=sheets.map((page,i)=>{
    const frame=document.createElement('div');
    frame.className='paper-holder';
    if(i===0&&!page.firstChild.children.length&&!ui.preview) {
      const welcome=document.createElement('div');
      welcome.className='start';
      welcome.innerHTML=`${icon('content',40)}<h3>从基本信息开始</h3><p>填写个人信息，或从素材库中选择已有内容。</p><div class="actions">${btn('profile','填写基本信息','edit','primary')}${btn('photos','打开素材库','library','secondary')}</div>`;
      frame.append(welcome);
    }
    frame.append(page);return frame;
  });
  pages.replaceChildren(...wrappers);
  sizePages();
}
function hideMenu() {
  popup.hidden=true;
  popup.replaceChildren();
}
function menu(anchor,content,cls='') {
  const box=anchor.getBoundingClientRect();
  popup.innerHTML=content;popup.className=cls;popup.hidden=false;
  const w=popup.offsetWidth,h=popup.offsetHeight;
  let left=box.left;
  if(box.width<55) left=box.right-w;
  if(anchor.closest('#nav')) left=box.right+12;
  let top=box.bottom+6;
  if(top+h>innerHeight-12) top=Math.max(10,box.top-h-6);
  popup.style.left=Math.max(10,Math.min(innerWidth-w-10,left))+'px';
  popup.style.top=top+'px';
}
const opt=(act,name,key='',ic='',danger=false)=>btn(act,esc(name),ic,'menu-row'+(danger?' danger':''),key);
function docs(anchor) {
  menu(anchor,`<div class="menu-label">我的简历</div><div class="doc-list">${db.resumes.map(r=>`<div class="doc-row ${r.id===db.current?'chosen':''}">
    <button data-act="switch" data-id="${r.id}">${icon(r.id===db.current?'check':'content',16)}<span class="ellipsis">${esc(r.title)}</span>${r.sample?'<small>示例</small>':''}</button>
    ${ib('rename','edit','重命名',r.id)}${ib('delete-doc','trash','删除这份简历',r.id,'danger')}</div>`).join('')}</div>
    <hr>${opt('new','新建空白简历','','plus')}${opt('duplicate','复制当前简历','','copy')}`,'docs');
}
let formSave, modalClose, draftFiles=[];
function closeDialog() {
  const hook=modalClose;
  modalClose=formSave=null;
  document.body.append($('#toast'));
  dialog.close();dialog.replaceChildren();
  hook?.();
}
function modal(title,body,submit,onSave,options={}) {
  if(dialog.open) closeDialog();
  hideMenu();
  formSave=onSave;modalClose=options.onClose;
  dialog.className=options.className||'';
  dialog.innerHTML=`<form><div class="modal-title"><h2>${esc(title)}</h2>${ib('close','x','关闭')}</div>
  <div class="modal-body">${body}</div>
  ${submit?`<div class="modal-foot">${options.left||''}<div class="grow"></div>${btn('close','取消','','secondary')}<button class="${options.danger?'danger-btn':'primary'}" type="submit">${esc(submit)}</button></div>`:''}</form>`;
  dialog.showModal();
  const first=$('input:not([type=range]):not([type=checkbox]),textarea',dialog);
  if(first){first.focus(); if(options.select)first.select()}
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.target));
  for (const k in values) values[k]=values[k].trim();
  for (const input of $$('[required]',dialog)) {
    if(!input.value.trim()) {input.focus();return toast('请填写'+input.getAttribute('aria-label'),true)}
  }
  const submit=formSave;
  if(!submit) return;
  Promise.resolve(submit(values)).catch(fail);
});
const input=(name,label,value='',placeholder='',required=false,max=100)=>`<label class="field"><span>${esc(label)}${required?'<i>*</i>':''}</span><input type="text" autocomplete="off" name="${name}" aria-label="${esc(label)}" maxlength="${max}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required?'required':''}></label>`;
const area=(name,label,value='',placeholder='',rows=4,max=20000)=>`<label class="field"><span>${esc(label)}</span><textarea rows="${rows}" name="${name}" aria-label="${esc(label)}" maxlength="${max}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
function askName(title,label,initial,fn,max=44) {
  modal(title,input('name',label,initial,'',true,max),'确定',data=>{
    closeDialog();fn(data.name);
  },{select:true,className:'narrow'});
}
function removePrompt(title,hint,callback,action='删除') {
  modal(title,`<p class="confirm">${esc(hint)}</p>`,action,()=>{closeDialog();callback()},{danger:true,className:'narrow'});
}
function switchDoc(key) {
  db.current=key;ui.tab='content';ui.kind='';ui.preview=false;ui.pickFor='';ui.replaceKey='';ui.query='';
  $('#viewport').scrollTop=0;
}
function newDoc(copy) {
  const old=current();
  askName(copy?'复制当前简历':'新建空白简历','简历名称',copy?(old.title+' · 副本'):'我的简历',name=>{
    commit(()=>{
      const r=copy?clone(old):blank(name);
      r.id=id();r.title=name;delete r.sample;
      db.resumes.unshift(r);switchDoc(r.id);
    },copy?'已复制，修改当前版本不会影响原简历':'已新建简历');
  });
}
function deleteDoc(key) {
  const r=db.resumes.find(r=>r.id===key);
  const justSample=r.sample&&db.resumes.every(x=>x.id===key||!x.sample);
  const hint=justSample?'删除这份示例简历并清理未被使用的示例素材？你添加的素材会保留。':'删除「'+r.title+'」？该简历的照片和内容仍可在素材库中使用。';
  removePrompt('删除简历',hint,()=>commit(()=>{
    db.resumes=db.resumes.filter(r=>r.id!==key);
    if(!db.resumes.length) db.resumes.push(blank('我的简历'));
    if(key===db.current) switchDoc(db.resumes[0].id);
    if(justSample) {
      db.items=db.items.filter(t=>!t.sample||usedBy(t.id).length);
      db.photos=db.photos.filter(p=>!p.sample||db.resumes.some(r=>r.photo===p.id));
    }
  },'已删除简历'));
}
function profileEditor() {
  const r=current(),p=r.profile;
  modal('基本信息',`<div class="form-grid">${input('name','姓名',p.name,'你的姓名',false,36)}${input('job','求职意向',p.job,'如 产品经理实习生',false,58)}
  ${input('phone','手机号码',p.phone,'联系电话',false,36)}${input('mail','电子邮箱',p.mail,'常用邮箱')}
  ${input('city','所在城市',p.city,'如 上海',false,30)}${input('link','个人主页',p.link,'个人网站或作品集链接',false,200)}</div>
  ${area('extra','其他信息',p.extra,'如 到岗时间、实习周期等',2,200)}<p class="hint">留空的字段不会出现在简历中。</p>`,'保存',v=>{
    closeDialog();commit(()=>{r.profile=v;delete r.sample});
  });
}
function addModules() {
  const choices=allTypes().filter(t=>!section(t));
  modal('添加模块',`<div class="module-choices">${choices.map(k=>btn('add-module',esc(spec(k)[0]),k,'secondary',k)).join('')}</div>
    ${input('custom','自定义模块','','例如 志愿服务、研究经历',true,18)}`,'添加自定义模块',({custom})=>{
      const same=allTypes().find(k=>spec(k)[0]===custom);
      if(same&&section(same)) return toast('已有同名模块，请直接编辑',true);
      closeDialog();const kind=same||id();
      commit(()=>{if(!same)db.custom.push({id:kind,name:custom}); ensureSection(kind);ui.kind=kind});
    },{className:'narrow'});
}
function ensureSection(kind) {
  if(!section(kind)) current().sections.push({kind,ids:[],visible:true});
  const s=section(kind);s.visible=true;return s;
}
function move(arr,from,to) {
  if(from<0||to<0||to>=arr.length||from===to)return;
  const elem=arr.splice(from,1)[0];arr.splice(to,0,elem);
}


function fileList() {
  return draftFiles.map(f=>`<div class="draft-file"><button type="button" class="file-link" data-act="file" data-id="${f.key}">${icon('clip',16)}<span class="ellipsis">${esc(f.name)}</span></button>${ib('detach','x','移除附件',f.key)}</div>`).join('');
}
function itemEditor(kind,old,fromLibrary=false) {
  const [name,first,second,when,detail]=spec(kind);
  const t=old||{id:id(),kind,title:'',sub:'',date:'',text:'',files:[]};
  const shared=old?usedBy(old.id).length:0;
  const fork=!fromLibrary&&shared>1;
  const note=fork?'这条内容也用于其他简历。保存后只修改当前版本。':
    (shared&&fromLibrary?'保存后将同步更新引用这条素材的 '+shared+' 份简历。':'');
  draftFiles=[...t.files];
  const bullets=['work','project','school'].includes(kind);
  const replacing=fromLibrary&&!old&&ui.replaceKey;
  const autoAdd=!old&&fromLibrary&&!replacing;
  modal((old?'编辑':'新增')+name,
    `${note?`<div class="notice">${note}</div>`:''}
    ${input('title',first,t.title,'',kind!=='summary',kind==='paper'?520:200)}
    <div class="form-grid">${second?input('sub',second,t.sub,'',false,kind==='skills'?500:300):''}${when?input('date',when,t.date,['edu','work','project','school'].includes(kind)?'如 2025.06 – 2025.09':'如 2025.06',false,55):''}</div>
    ${area('text',detail,t.text,bullets?'每行一项，自动添加圆点。':'可分行填写',bullets?6:4)}
    <div class="file-heading"><span>附件</span>${btn('attach','添加图片或 PDF','clip','text-btn')}</div>
    <div id="attachments">${fileList()}</div>
    <p class="hint">附件在本机保存，导出时可选择附在简历后。</p>
    ${autoAdd?`<label class="tick"><input type="checkbox" name="include" checked>同时选入当前简历</label>`:''}`,
    replacing?'保存并替换':'保存',data=>{
      if(!data.title&&!data.text) return toast('请填写标题或简介',true);
      const item={...t,title:data.title,sub:data.sub||'',date:data.date||'',text:data.text,files:[...draftFiles]};
      if(old&&JSON.stringify(item)===JSON.stringify(old)) {closeDialog();return}
      if(fork) item.id=id();
      delete item.sample;
      closeDialog();
      commit(()=>{
        if(fork||!old) db.items.unshift(item);
        else Object.assign(old,item,{sample:false});
        if(replacing) replaceWith(item.id);
        else if(fork) {
          const ids=section(kind).ids;
          ids[ids.indexOf(t.id)]=item.id;
        } else if(!old&&(!fromLibrary||data.include)) ensureSection(kind).ids.push(item.id);
      },replacing?'已替换，原内容仍保留在素材库中':fork?'已为当前简历保存独立版本':(!old?'已存入素材库':''));
    });
}
async function addFiles() {
  const files=await local('pick',{photo:false});
  if(!files.length||!dialog.open) return;
  draftFiles.push(...files);
  $('#attachments').innerHTML=fileList();
  const field=$('[name=title]',dialog);
  if(field&&!field.value.trim()) field.value=stripExt(files[0].name);
}
const stripExt=name=>name.replace(/\.[^.]+$/,'')||name;
async function importFiles(kind) {
  const files=await local('pick',{photo:false});
  if(!files.length)return;
  commit(()=>{
    const items=files.map(f=>({id:id(),kind,title:stripExt(f.name),sub:'',date:'',text:'',files:[f]}));
    db.items.unshift(...items);ui.query='';
  },`已导入 ${files.length} 条素材，点击「选用」添加到简历`);
}
function replaceWith(key) {
  const s=section(ui.pickFor);
  const position=s?.ids.indexOf(ui.replaceKey);
  if(position==null||position<0||s.ids.includes(key)) return;
  s.ids[position]=key;
  s.visible=true;
  ui.tab='content';ui.kind=s.kind;ui.replaceKey='';ui.pickFor='';ui.query='';
}
function include(key) {
  const t=findItem(key);
  const s=section(t.kind);
  const have=!!s?.ids.includes(key);
  commit(()=>{
    if(have) s.ids=s.ids.filter(v=>v!==key);
    else ensureSection(t.kind).ids.push(key);
  },have?'已移出当前简历，素材仍保留':'已选入当前简历');
}
function deleteItem(key) {
  const count=usedBy(key).length;
  removePrompt('删除素材',count?`这条素材将同时从 ${count} 份简历中移除。确认删除吗？`:'删除这条素材及其附件副本？电脑上的原文件不会受影响。',()=>{
    commit(()=>{
      db.items=db.items.filter(t=>t.id!==key);
      db.resumes.forEach(r=>r.sections.forEach(s=>s.ids=s.ids.filter(v=>v!==key)));
    },'已删除素材');
  });
}
async function importPhotos() {
  const files=await local('pick',{photo:true});
  if(!files.length)return;
  const photos=files.map(f=>({id:id(),label:stripExt(f.name),file:f}));
  commit(()=>db.photos.unshift(...photos),`已存入 ${files.length} 张照片`);
  if(photos.length===1) await crop(photos[0].id);
}
function selectPhoto(key) {
  const r=current();
  if(key===r.photo&&key) return crop(key);
  commit(()=>{r.photo=key;r.crop=emptyCrop()},key?'已更换证件照':'已隐藏照片');
}
function removePhoto(key) {
  const n=db.resumes.filter(r=>r.photo===key).length;
  removePrompt('删除照片',n?`这张照片将同时从 ${n} 份简历中移除。确认删除吗？`:'删除素材库中的这张照片？电脑上的原文件不会受影响。',()=>{
    commit(()=>{
      db.photos=db.photos.filter(p=>p.id!==key);
      for(const r of db.resumes)if(r.photo===key){r.photo='';r.crop=emptyCrop()}
    },'已删除照片');
  });
}
async function crop(key) {
  const r=current(),p=findPhoto(key),pic=await loadPicture(p),shape=r.template==='minimal'?1:.75;
  let c=key===r.photo?clone(r.crop):emptyCrop();
  modal('调整证件照',`<div class="crop-window ${shape===1?'round':''}"><img alt="照片预览" src="${esc(pic.src)}" style="${cropStyle(pic.ratio,c,shape)}"></div>
  <p class="crop-note">拖动照片调整位置</p>
  ${slider('缩放','zoom',c.zoom,1,4,.01,' ×')}`,'使用照片',()=>{
    closeDialog();commit(()=>{r.photo=key;r.crop=c});
  },{className:'narrow',left:btn('reset-photo','重置','reset','plain')});
  const box=$('.crop-window',dialog),img=$('img',box),range=$('input[type=range]',dialog);
  const update=()=>{img.style.cssText=cropStyle(pic.ratio,c,shape);$('output',dialog).textContent=c.zoom.toFixed(2)+' ×'};
  range.oninput=()=>{c.zoom=+range.value;update()};
  $('[data-act=reset-photo]',dialog).onclick=()=>{c=emptyCrop();range.value='1';update()};
  let start;
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,c:clone(c)}};
  box.onpointermove=e=>{
    if(!start||!box.hasPointerCapture(e.pointerId)) return;
    const dx=img.offsetWidth-box.clientWidth,dy=img.offsetHeight-box.clientHeight;
    const clamp=t=>Math.max(0,Math.min(100,t));
    c.x=dx?clamp(start.c.x-(e.clientX-start.x)*100/dx):50;
    c.y=dy?clamp(start.c.y-(e.clientY-start.y)*100/dy):50;
    update();
  };
  box.onlostpointercapture=()=>{start=null};
}
function fileInfo(key) {
  return [...draftFiles,...db.items.flatMap(t=>t.files),...db.photos.map(p=>p.file).filter(Boolean)].find(f=>f.key===key);
}
function exportPrompt() {
  if(ui.exporting) return;
  const r=current(),content=resumeContent(r);
  if(!content.length&&!Object.values(r.profile).some(Boolean)) return toast('请先填写简历内容',true);
  const files=[...new Map(content.flatMap(s=>s.rows.flatMap(t=>t.files.map(f=>[f.key,{...f,title:itemName(t)}])))).values()];
  if(!files.length) return exportPDF([]);
  modal('导出 PDF',`<p class="confirm">简历正文共 ${ui.pageCount} 页。需要附上证明材料时，请勾选对应文件。</p>
    <div class="attachment-options">${files.map(f=>`<label class="tick"><input type="checkbox" name="${f.key}"><span><b>${esc(f.title)}</b><small>${esc(f.name)}</small></span></label>`).join('')}</div>`,'选择保存位置',v=>{
    closeDialog();return exportPDF(Object.keys(v));
  });
}
async function exportPDF(extra) {
  const r=current();
  ui.exporting=true;renderBar();
  try {
    if(r.photo) {
      if(!findPhoto(r.photo)) throw new Error('无法读取照片，请重新选择后再试。');
      await loadPicture(findPhoto(r.photo));
    }
    const pages=paginate(r);
    const html=pages.map(p=>p.outerHTML).join('');
    const name=[r.profile.name,r.title].filter(Boolean).join(' - ');
    if(await local('export',{name,html,extra})) toast('已导出 PDF');
  } finally {ui.exporting=false;renderBar()}
}


async function action(act,key,el) {
  const r=current(),s=section(ui.kind);
  switch(act) {
    case 'close':closeDialog();break;
    case 'undo':rewind(true);break;
    case 'redo':rewind(false);break;
    case 'save':if(ui.save==='error')save();break;
    case 'storage':
      modal('本机存储',`<p class="confirm">简历和素材保存在简页.app 旁的「资料」文件夹中。简历数据写入「简历.json」，导入的文件复制到「素材」文件夹。</p><p class="confirm">备份时请复制整个「资料」文件夹。移动应用时，请先退出简页，再把应用和「资料」一起移动。</p>`,'打开资料文件夹',()=>{closeDialog();return local('folder')},{className:'narrow'});break;
    case 'docs':docs(el);break;
    case 'new':newDoc(false);break;
    case 'duplicate':newDoc(true);break;
    case 'rename':{
      const target=db.resumes.find(t=>t.id===key);
      askName('重命名','简历名称',target.title,v=>commit(()=>{target.title=v;delete target.sample}));break;
    }
    case 'delete-doc':deleteDoc(key);break;
    case 'switch':switchDoc(key);save();render(true);break;
    case 'export':await exportPrompt();break;
    case 'preview':ui.preview=!ui.preview;render();break;
    case 'tab':tab(key);break;
    case 'back':contentTab(key==='main'?'':key);break;
    case 'profile':profileEditor();break;
    case 'photos':library('photo');break;
    case 'section':contentTab(key);break;
    case 'section-menu': {
      const i=r.sections.indexOf(s);
      menu(el,opt('rename-section','修改标题',key,'edit')+(i>0?opt('up-section','上移模块',key,'up'):'')+(i<r.sections.length-1?opt('down-section','下移模块',key,'down'):'')+opt('remove-section','移出简历',key,'trash',true));break;
    }
    case 'up-section':case 'down-section':{
      const i=r.sections.indexOf(s);
      commit(()=>move(r.sections,i,i+(act==='up-section'?-1:1)));break;
    }
    case 'rename-section':askName('修改模块标题','标题',sectionName(s),name=>commit(()=>s.name=name),18);break;
    case 'remove-section':commit(()=>{r.sections=r.sections.filter(t=>t.kind!==key);ui.kind=''},'已移出模块，内容仍保留在素材库中');break;
    case 'visibility':commit(()=>{const sec=section(key);sec.visible=!sec.visible});break;
    case 'modules':addModules();break;
    case 'add-module':closeDialog();commit(()=>{ensureSection(key);ui.kind=key});break;
    case 'new-item':itemEditor(key);break;
    case 'select-item':library(key,key);break;
    case 'edit-item':case 'library-edit':{
      const t=findItem(key);itemEditor(t.kind,t,act==='library-edit');break;
    }
    case 'item-menu':{
      const i=s.ids.indexOf(key);
      menu(el,(i>0?opt('up-item','上移',key,'up'):'')+(i<s.ids.length-1?opt('down-item','下移',key,'down'):'')+opt('select-item','从素材库选择',s.kind,'library')+opt('include','移出简历',key,'minus',true));break;
    }
    case 'up-item':case 'down-item':{
      const i=s.ids.indexOf(key);
      commit(()=>move(s.ids,i,i+(act==='up-item'?-1:1)));break;
    }
    case 'filter':library(key);break;
    case 'more-types':menu(el,allTypes().filter(k=>!['cert','award','paper'].includes(k)).map(k=>opt('filter',spec(k)[0],k,k)).join(''));break;
    case 'library-new':itemEditor(key,null,true);break;
    case 'library-menu':{
      const t=findItem(key);
      menu(el,opt('library-edit','编辑素材',key,'edit')+opt('duplicate-item','复制素材',key,'copy')+t.files.map(f=>opt('download','另存 '+f.name,f.key,'download')).join('')+opt('delete-item','删除素材',key,'trash',true));break;
    }
    case 'duplicate-item':{
      const t=clone(findItem(key));t.id=id();delete t.sample;
      t.title=t.title?t.title+' · 副本':'副本';
      commit(()=>db.items.unshift(t),'已复制素材');break;
    }
    case 'replace':{const t=findItem(key);library(t.kind,t.kind,key);break}
    case 'replace-with':commit(()=>replaceWith(key),'已替换，原内容仍保留在素材库中');break;
    case 'include':include(key);break;
    case 'delete-item':deleteItem(key);break;
    case 'attach':await addFiles();break;
    case 'detach':draftFiles=draftFiles.filter(f=>f.key!==key);$('#attachments').innerHTML=fileList();break;
    case 'file':await local('preview',fileInfo(key));break;
    case 'download':await local('download',fileInfo(key));break;
    case 'import-files':await importFiles(key);break;
    case 'import-photos':await importPhotos();break;
    case 'crop':await crop(r.photo);break;
    case 'select-photo':await selectPhoto(key);break;
    case 'photo-menu':{
      const p=findPhoto(key);
      menu(el,opt('crop-for','调整并使用',key,'edit')+opt('rename-photo','重命名',key,'photo')+(p.file?opt('download','另存原图',p.file.key,'download'):'')+opt('remove-photo','删除照片',key,'trash',true));break;
    }
    case 'crop-for':await crop(key);break;
    case 'rename-photo':{const p=findPhoto(key);askName('重命名照片','照片名称',p.label,v=>commit(()=>p.label=v));break}
    case 'remove-photo':removePhoto(key);break;
    case 'template':if(r.template!==key)commit(()=>{r.template=key;r.style.color=templates[key][1];r.style.font='auto'});break;
    case 'color':case 'font':commit(()=>r.style[act]=key);break;
    case 'reset-style':commit(()=>r.style=basicStyle(r.template));break;
    case 'compact':compact();break;
    case 'zoom':menu(el,[['auto','自动缩放'],['width','适合宽度'],['fit','显示整页'],['75','75%'],['100','100%'],['125','125%'],['150','150%']].map(([k,n])=>opt('scale',n,k)).join(''));break;
    case 'scale':ui.zoom=+key||key;sizePages();break;
    case 'fit':ui.zoom=ui.zoom==='fit'?'auto':'fit';sizePages();break;
    case 'minus':case 'plus':ui.zoom=Math.min(200,Math.max(30,zoomValue()+(act==='plus'?10:-10)));sizePages();break;
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  const inMenu=popup.contains(el);
  if(!inMenu&&!popup.hidden&&el?.dataset.act==='docs'&&popup.className==='docs') {hideMenu();return}
  hideMenu();
  if(!el||el.disabled||el.closest('[inert]')||(ui.preview&&el.closest('#pages')))return;
  action(el.dataset.act,el.dataset.id||'',el).catch(fail);
});
window.menuAction=act=>{if(db&&!dialog.open)action(act,'',null).catch(fail)};
window.addEventListener('keydown',e=>{
  if(!db)return;
  if(e.key==='Escape'&&!dialog.open){
    if(!popup.hidden)hideMenu();
    else if(ui.preview){ui.preview=false;render()}
    else if(ui.kind)contentTab();
    return;
  }
  if(dialog.open||e.target.closest('input,textarea')) return;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z') {e.preventDefault();rewind(!e.shiftKey)}
});
$('#panel').addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='query'){ui.query=t.value;$('#results').innerHTML=filteredItems();return}
  if(!t.closest('.style-controls')||!t.name)return;
  const value=t.type==='range'?+t.value:t.value;
  if(t.type==='range')t.previousElementSibling.querySelector('output').textContent=t.value+t.dataset.unit;
  const r=clone(current());r.style[t.name]=value;
  draw(r);
});
$('#panel').addEventListener('change',e=>{
  const t=e.target;
  if(t.closest('.style-controls')&&t.name) commit(()=>current().style[t.name]=t.type==='range'?+t.value:t.value);
});
let drag=null;
const panel=$('#panel');
panel.addEventListener('dragstart',e=>{
  const row=e.target.closest('[data-sort]');
  if(!row||!e.target.closest('.handle')) {e.preventDefault();return}
  drag=row;
  e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.id);
  row.classList.add('moving');
});
function dragEnd() {
  $$('.moving,.over',panel).forEach(el=>el.classList.remove('moving','over'));drag=null;
}
panel.addEventListener('dragover',e=>{
  const row=e.target.closest('[data-sort]');
  if(!drag||row?.dataset.sort!==drag.dataset.sort)return;
  e.preventDefault();e.dataTransfer.dropEffect='move';
  $$('.over',panel).forEach(el=>el.classList.remove('over'));
  if(row!==drag)row.classList.add('over');
});
panel.addEventListener('drop',e=>{
  e.preventDefault();
  const row=e.target.closest('[data-sort]');
  if(!drag||row?.dataset.sort!==drag.dataset.sort)return;
  const list=drag.dataset.sort==='section'?current().sections:section(ui.kind).ids;
  const i=Array.from(row.parentElement.children).indexOf(drag),j=Array.from(row.parentElement.children).indexOf(row);
  dragEnd();commit(()=>move(list,i,j));
});
document.addEventListener('dragend',dragEnd);
document.addEventListener('drop',e=>e.preventDefault());
window.addEventListener('resize',hideMenu);
new ResizeObserver(()=>{if(db)sizePages()}).observe($('#viewport'));

async function start() {
  try {
    const raw=await local('load');
    const data=raw?JSON.parse(raw):sampleDB();
    if(data.schema!==1||!data.resumes?.some(r=>r.id===data.current)||!data.items||!data.photos)throw new Error('数据格式无法识别');
    db=data;
    render();
    if(!raw) await save();
  } catch(err) {
    $('#panel').innerHTML=`<div class="scroll"><h2>无法打开简历</h2><p class="confirm">${esc(err.message||err)}</p><p>已有数据未被覆盖。</p>${btn('storage','查看本机存储','drive','secondary')}</div>`;
  }
}
start();
