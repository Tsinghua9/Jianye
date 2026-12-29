"use strict";
const W=794, H=1123;
const pictures = new Map();
const pendingPictures = new Map();

async function loadPicture(photo) {
  if (!photo) return;
  if (pictures.has(photo.id)) return pictures.get(photo.id);
  if (pendingPictures.has(photo.id)) return pendingPictures.get(photo.id);
  const load = async () => {
    const src = photo.sample ? samplePhoto : await local('thumbnail',{key:photo.file.key});
    const img = new Image();
    img.src=src;
    await img.decode();
    const result={src,ratio:img.naturalWidth/img.naturalHeight};
    pictures.set(photo.id,result);
    return result;
  };
  const task = load().finally(()=>pendingPictures.delete(photo.id));
  pendingPictures.set(photo.id,task);
  return task;
}
function cropStyle(ratio, crop, frame=.75) {
  const w=100*crop.zoom*Math.max(1,ratio/frame);
  const h=100*crop.zoom*Math.max(1,frame/ratio);
  return `width:${w}%;height:${h}%;left:${(100-w)*crop.x/100}%;top:${(100-h)*crop.y/100}%`;
}
function photoHTML(r, tag='portrait') {
  const pic = pictures.get(r.photo);
  if (!pic) return '';
  return `<div class="${tag}" data-act="photos" title="更换或调整照片"><img alt="" src="${esc(pic.src)}" style="${cropStyle(pic.ratio,r.crop,r.template==='minimal'?1:.75)}"></div>`;
}
function bioHTML(r) {
  const p = r.profile;
  const contacts=['phone','mail','city','link'].filter(k=>p[k]).map(k=>`<span>${icon(k,15)}${esc(p[k])}</span>`).join('');
  if (!Object.values(p).some(Boolean) && !r.photo) return '';
  return `<div class="intro"><div class="bio" data-act="profile" title="编辑基本信息">
    ${p.name?`<div class="full-name">${esc(p.name)}</div>`:''}
    ${p.job?`<div class="job"><span class="role-label">求职意向：</span>${esc(p.job)}</div>`:''}
    ${contacts?`<div class="contacts">${contacts}</div>`:''}
    ${p.extra?`<div class="extra">${esc(p.extra)}</div>`:''}
    </div>${photoHTML(r)}</div>`;
}
function formatText(line) {
  const match = line.match(/^([^：:\s]{2,8}[：:])/);
  return match ? `<b>${esc(match[1])}</b>${esc(line.slice(match[1].length))}` : esc(line);
}
function entryNode(item) {
  const {kind,title,sub,date,text}=item;
  const row=document.createElement('div');
  const brief=['award','cert','skills'].includes(kind);
  row.className='row'+(brief?' brief':'')+(kind==='skills'?' skill':'')+(kind==='paper'?' article':'');
  row.dataset.act='edit-item';
  row.dataset.id=item.id;
  row.title='编辑这条内容';
  const skills=kind==='skills';
  if(title||sub||date) row.innerHTML=`<div class="headline">${date?`<span class="date">${esc(date)}</span>`:''}${title?`<strong>${esc(title)}${skills&&sub?'：':''}</strong>`:''}${sub?`<span class="sub">${esc(sub)}</span>`:''}</div>`;
  const bullet=['work','project','school'].includes(kind);
  for(const l of text.split(/\r?\n/).map(t=>t.trim()).filter(Boolean)) {
    const line = document.createElement('div');
    line.className='line'+(bullet?' bullet':'');
    line.innerHTML=formatText(bullet?l.replace(/^[•·]\s*|^[-*]\s+/,''):l);
    row.append(line);
  }
  return row;
}
function sheetClass(r) {return `sheet ${r.template} ${r.style.font}`}
function sheetStyle({style:s}) {
  return `--size:${s.size}px;--c:${s.color};--pad:${s.padding}px;--gap:${s.gap}px;--lh:${s.leading}`;
}
function resumeContent(r) {
  const byId=new Map(db.items.map(t=>[t.id,t]));
  return r.sections.filter(s=>s.visible).map(s=>({...s,rows:s.ids.map(key=>byId.get(key)).filter(Boolean)})).filter(s=>s.rows.length);
}

// Paginate against the real WebKit layout. Keep entire entries together where possible.
// Only split a single entry when it exceeds a whole page.
function paginate(r) {
  const lab=$('#layout');
  lab.replaceChildren();
  let flow, chunk, entries;
  const max=H-r.style.padding*2-1;
  const full=()=> flow.getBoundingClientRect().height>max;
  function page() {
    const sheet=document.createElement('div');
    sheet.className=sheetClass(r);
    sheet.style.cssText=sheetStyle(r);
    sheet.innerHTML='<div class="flow"></div>';
    lab.append(sheet);
    flow=sheet.firstChild;
  }
  function group(s) {
    chunk=document.createElement('div');chunk.className='chunk';
    chunk.innerHTML=`<div class="topic" data-act="section" data-id="${s.kind}" title="编辑模块">${esc(sectionName(s))}</div><div class="entries"></div>`;
    flow.append(chunk);entries=chunk.lastChild;
  }
  function split(row,s) {
    let part=row.cloneNode(false);
    entries.append(part);
    function continuation() {
      page();group(s);
      part=row.cloneNode(false);entries.append(part);
    }
    for (let block of Array.from(row.children)) {
      part.append(block);
      if(!full()) continue;
      const height=block.offsetHeight;
      const space=max-flow.getBoundingClientRect().height+height;
      const lineHeight=r.style.size*r.style.leading+4;
      // Don't leave a short bullet or title stranded at the foot of a page.
      if (space<lineHeight*2 || (height<=lineHeight*4 && part.children.length>1)) {
        block.remove();continuation();part.append(block);
        if(!full()) continue;
      }
      const chars=Array.from(block.textContent);
      let offset=0;
      while(full() && offset<chars.length) {
        let lo=offset,hi=chars.length;
        while(lo+1<hi) {
          const n=Math.floor((lo+hi)/2);
          block.textContent=chars.slice(offset,n).join('');
          if(full()) hi=n;else lo=n;
        }
        if(lo===offset) throw new Error('当前页放不下内容，请缩短模块标题或调小字号。');
        block.textContent=chars.slice(offset,lo).join('');
        offset=lo;
        continuation();
        block=block.cloneNode(false);
        block.classList.add('continued');
        block.textContent=chars.slice(offset).join('');part.append(block);
      }
    }
  }
  page();
  flow.innerHTML=bioHTML(r);
  const intro=flow.firstElementChild;
  if(intro && full()) {
    const extra=intro.querySelector('.extra');
    if(extra) extra.style.whiteSpace='normal';
    for (let font=r.style.size; full()&&font>10;) intro.style.fontSize=(--font)+'px';
  }
  for (const s of resumeContent(r)) {
    group(s);
    for(const item of s.rows) {
      const row=entryNode(item);
      entries.append(row);
      if(!full()) continue;
      const room=flow.getBoundingClientRect().top+max-row.getBoundingClientRect().top;
      const head=row.firstElementChild;
      const needed=(head?.classList.contains('headline')?head.offsetHeight:0)+3*r.style.size*r.style.leading+10;
      const titleHeight=r.template==='column'?0:chunk.firstChild.offsetHeight+8;
      const oversized=row.offsetHeight+titleHeight>max;
      row.remove();
      if(oversized && room>needed) {split(row,s);continue}
      if(!entries.children.length) chunk.remove();
      if(flow.children.length) page();
      group(s);
      entries.append(row);
      if(full()) {row.remove();split(row,s)}
    }
  }
  return Array.from(lab.children);
}
