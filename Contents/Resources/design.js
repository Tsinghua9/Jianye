"use strict";
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc = escapeHTML;
const id = () => crypto.randomUUID();
const clone = a => JSON.parse(JSON.stringify(a));

const lines = {
  down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6', left:'M15 6l-6 6 6 6', up:'M6 15l6-6 6 6',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14', x:'M6 6l12 12M6 18L18 6', check:'M4.5 12.5l5 5 10-11',
  content:'M14 2.8H6A2 2 0 0 0 4 4.8v14.4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6M8.5 13h7M8.5 17h5',
  library:'M2.5 7a2 2 0 0 1 2-2H9l2.4 2.5h8.1a2 2 0 0 1 2 2v8.8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z M4.5 5V4a1 1 0 0 1 1-1H10l2 2h6.5a1 1 0 0 1 1 1v1.5',
  template:'M5 3.5h14q1.5 0 1.5 1.5v14q0 1.5-1.5 1.5H5q-1.5 0-1.5-1.5V5q0-1.5 1.5-1.5ZM3.5 9.5h17m-11 0v11',
  style:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-5 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  drive:'M2 13l2.5-8A1.6 1.6 0 0 1 6 4h12a1.6 1.6 0 0 1 1.5 1L22 13M4 12h16q2 0 2 2v4q0 2-2 2H4q-2 0-2-2v-4q0-2 2-2ZM6 16h.15m3.35 0h.15',
  saved:'M21 12a9 9 0 1 1-4.8-8M8 11l4 4 9-10',
  undo:'M3 10h11a6 6 0 0 1 0 12h-4M8 5l-5 5 5 5',
  redo:'M21 10H10a6 6 0 0 0 0 12h4M16 5l5 5-5 5',
  eye:'M2 12S5.5 5 12 5s10 7 10 7-3.5 7-10 7S2 12 2 12Zm6.8 0a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0',
  hidden:'M3 3l18 18M9 5.5a10 10 0 0 1 3-.5c6.5 0 10 7 10 7a14 14 0 0 1-3 4m-3 2a10 10 0 0 1-4 1C5.5 19 2 12 2 12s1.5-3 4-5M9.5 10A3.2 3.2 0 0 0 14 14.5',
  download:'M12 3v12M7 10l5 5 5-5M4 15v4a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-4',
  upload:'M12 16V3M7 8l5-5 5 5M4 15v4a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-4',
  edit:'M13.5 5.5l5 5M4 15l-1 6 6-1L21 8a1.6 1.6 0 0 0 0-2.2L18.2 3A1.6 1.6 0 0 0 16 3Z',
  copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4.5 16Q3 16 3 14V5q0-2 2-2h9q2 0 2 1.5',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7',
  user:'M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M7.5 7a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0',
  edu:'M1.5 9L12 4l10.5 5L12 14zM5 11v5q7 6 14 0v-5M22.5 9v7',
  work:'M4 7h16q1.5 0 1.5 1.5V19q0 1.5-1.5 1.5H4q-1.5 0-1.5-1.5V8.5Q2.5 7 4 7ZM8 7V4q0-1 1-1h6q1 0 1 1v3M2.5 11q9.5 4.5 19 0M12 12v3',
  project:'M3 8l9-5 9 5-9 5zM3 8v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5',
  school:'M2 20h20M4 20V8l8-6 8 6v12M9 20v-6h6v6M12 7v3M10.5 8.5h3',
  award:'M6.5 3h11v6a5.5 5.5 0 0 1-11 0zM6 5H2v2q0 5 5.5 5M18 5h4v2q0 5-5.5 5M12 15v5M7.5 21h9',
  paper:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  cert:'M5 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0M8 16l-1 6 5-2 5 2-1-6M9.5 10l1.8 1.8L15 8',
  skills:'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8z',
  summary:'M5 5h14M5 10h14M5 15h14M5 20h9',
  camera:'M9 4h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2h3zM8.5 13a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm1 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 18l5.5-5 4 4 5-6 3.5 3.5',
  page:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2Z',
  fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M3 15v5h5M7 12h10M9 10l-2 2 2 2m6-4 2 2-2 2',
  expand:'M3 9V4h5m8 0h5v5m0 6v5h-5M3 15v5h5',
  phone:'M4.5 3H8l2 5-2.8 2a17 17 0 0 0 6.8 6.8l2-2.8 5 2v3.5q0 2-2 2C10 21.5 2.5 14 2.5 5q0-2 2-2Z',
  mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 6l9 7 9-7',
  city:'M19.5 10q0 5.5-7.5 12Q4.5 15.5 4.5 10a7.5 7.5 0 0 1 15 0Zm-10 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  link:'M14 4a5 5 0 0 1 7 7l-4 4a5 5 0 0 1-7 0M10 20a5 5 0 0 1-7-7l4-4a5 5 0 0 1 7 0M8 16l8-8',
  clip:'M21 11L11 21A6.3 6.3 0 0 1 2 12L13 1a4.5 4.5 0 0 1 6 6L8 18a2.1 2.1 0 0 1-3-3l10-10',
  search:'M3 10.5a7.5 7.5 0 1 1 15 0 7.5 7.5 0 1 1-15 0ZM16 16l5 5',
  back:'M19 12H5m6-6-6 6 6 6',
  reset:'M4 11A8 8 0 1 1 6 17M4 5v6h6',
  more:'M5 12h.2m6.7 0h.2m6.7 0h.2',
  grip:'M9 5h.1M9 12h.1M9 19h.1M15 5h.1M15 12h.1M15 19h.1',
  swap:'M4 8h16l-4-4M20 16H4l4 4'
};
function icon(type, size=18) {
  return `<svg class="ic ic-${type}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${['grip','more'].includes(type)?3.4:1.75}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${lines[type]||lines.content}"/></svg>`;
}
const brand = '<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path fill="#b1a7ff" d="M3 7a3 3 0 0 1 3-3h15l-8 24H6a3 3 0 0 1-3-3Z"/><path fill="#6650eb" d="M10 6a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v14l-8 9h-6a3 3 0 0 1-3-3Z"/><path fill="white" d="M14 10h9v2h-9zm0 5h6v2h-6z"/><path fill="#a797ff" d="M19 29v-6q0-3 3-3h5z"/></svg>';

// A fictional, self-contained sample. No remote images or font requests.
const samplePhoto = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320" width="480" height="640">
<defs>
<linearGradient id="b" x2="0" y2="1"><stop stop-color="#bedaf6"/><stop offset="1" stop-color="#e3effc"/></linearGradient>
<linearGradient id="h"><stop stop-color="#202039"/><stop offset=".6" stop-color="#36344d"/><stop offset="1" stop-color="#191c30"/></linearGradient>
<linearGradient id="n" x2="0" y2="1"><stop stop-color="#e49d83"/><stop offset="1" stop-color="#ffdbc0"/></linearGradient>
</defs>
<path fill="url(#b)" d="M0 0h240v320H0z"/>
<path fill="url(#h)" d="M119 27Q56 23 52 104c-3 55-10 88-26 116 20 28 156 30 188 1-13-20-20-58-23-116-1-41-22-82-72-78Z"/>
<path fill="#28324e" d="M74 215 24 238Q8 247 0 299v21h240v-18q-7-57-24-64l-52-23z"/>
<path fill="url(#n)" d="M96 169h48v33l22 16-46 65-47-64 23-17z"/>
<path fill="#fafcff" d="M89 204q6 24 31 42 23-19 30-42l20 11-25 105H96L73 216Z"/>
<path fill="#d1dced" d="m89 204 31 42-25 19-17-44zm61 0-30 42 25 19 17-44z"/>
<path fill="#fff" d="m94 193 26 53-18-9-7 21-18-46zm52 0-26 53 18-9 7 21 18-46z"/>
<path fill="#3e4c68" d="m82 207 28 113H86l-36-67 17-7-16-13zm76 0-28 113h24l36-67-17-7 16-13z"/>
<path fill="#f1b093" d="M69 115q-14-8-10 13 4 19 16 17m96-30q14-8 10 13-4 19-16 17"/>
<path fill="#ffdac0" d="M65 100Q63 48 120 49q58-3 55 54c-2 47-15 66-40 81q-15 9-30 0c-26-16-39-36-40-84"/>
<path fill="url(#h)" d="M61 126Q41 34 115 28q64-5 68 64l-7 38q-6-46-72-64-10 28-39 40Z"/>
<path fill="none" stroke="#655971" stroke-width="2" opacity=".55" d="M109 43q46 2 64 41m-73-39Q71 54 64 84"/>
<path fill="none" stroke="#483540" stroke-width="3" stroke-linecap="round" d="M81 107q11-6 22-1m34 0q11-5 22 1M82 119q10-6 20 0m36 0q10-6 20 0"/>
<g fill="#332c39"><ellipse cx="93" cy="121" rx="4.5" ry="6"/><ellipse cx="147" cy="121" rx="4.5" ry="6"/></g>
<g fill="#fff"><circle cx="94" cy="119" r="1.6"/><circle cx="148" cy="119" r="1.6"/></g>
<g fill="#f2a68d" opacity=".35"><ellipse cx="88" cy="139" rx="12" ry="6"/><ellipse cx="152" cy="139" rx="12" ry="6"/></g>
<path fill="none" stroke="#e7a18b" stroke-width="2" d="M120 126q-5 14-3 14l5 1"/>
<path fill="#c45f62" d="M105 153q15 4 30 0-14 16-30 0"/>
<path fill="#fff" d="M109 154q11 2 22 0-11 7-22 0"/>
</svg>`);

const kinds = {
  edu: ['教育背景','学校名称','专业及学历','在读时间','成绩、主修课程等'],
  work: ['实习经历','公司名称','职位或部门','实习时间','工作内容与成果'],
  project: ['项目经历','项目名称','担任角色','项目时间','项目介绍与个人贡献'],
  school: ['校园经历','学校或社团','担任角色','活动时间','活动内容与成果'],
  award: ['荣誉奖项','奖项名称','级别或颁发单位','获奖时间','获奖说明'],
  paper: ['论文发表','论文标题','作者、期刊或会议','发表时间','研究内容、DOI 或链接'],
  cert: ['资格证书','证书名称','等级或颁发单位','取得时间','证书说明'],
  skills: ['专业技能','技能类别','具体技能','', '补充说明'],
  summary: ['个人总结','小标题','','','个人简介']
};
const defaults = ['edu','work','project','award','paper','cert','skills'];
const templates = {
 classic:['经典简约','#245aa8','清晰的标题与分隔线'],
 minimal:['清朗留白','#283344','居中页眉，轻量线条'],
 column:['左右分栏','#187768','左侧索引，分区展示'],
 scholar:['学术雅宋','#8c3743','宋体正文，突出研究成果']
};
const basicStyle = template => ({color:templates[template][1],size:15,leading:1.65,gap:20,padding:49,font:'auto'});
const emptyCrop = () => ({zoom:1,x:50,y:50});
const blank = title => ({
  id:id(), title, profile:{name:'',job:'',phone:'',mail:'',city:'',link:'',extra:''},
  photo:'', crop:emptyCrop(), template:'classic', style:basicStyle('classic'),
  sections: defaults.map(kind=>({kind, ids:[], visible:true}))
});
function sampleDB() {
  const r = blank('产品经理实习');
  r.sample = true;
  r.profile = {name:'林知夏',job:'产品经理实习生',phone:'138 0000 1234',mail:'zhixia@example.com',city:'上海',link:'',extra:''};
  r.photo='sample';
  const items = [];
  function add(kind, title, sub, date='', text='') {
    const item = {id:id(),kind,title,sub,date,text,files:[],sample:true};
    items.push(item);
    r.sections.find(s=>s.kind===kind).ids.push(item.id);
  }
  add('edu','华东理工大学','信息管理与信息系统 · 本科','2023.09 – 2027.06','GPA：3.85 / 4.0（专业前 5%）\n主修课程：数据结构、用户研究、数据库原理、产品设计与开发');
  add('work','云舟科技','产品经理实习生','2026.06 – 2026.09','需求调研：访谈 20 位核心用户，分析 300 余条反馈，梳理出新用户首次使用时的 3 个主要障碍。\n产品设计：负责新手引导流程改版，完成原型设计和需求文档，协同设计、研发团队推进两轮迭代。\n数据分析：搭建注册转化漏斗，跟踪上线效果，首日任务完成率从 52% 提升至 68%。');
  add('project','拾光 · 校园闲置交易平台','产品负责人','2025.10 – 2026.04','组织 4 人团队从零搭建校园交易小程序，负责商品发布、校内认证和站内沟通模块。\n通过可用性测试精简发布步骤，平均发布耗时减少 35%，上线首月完成 260 笔交易。');
  add('award','全国大学生电子商务挑战赛','省级一等奖','2025.11');
  add('award','校级优秀学生一等奖学金','','2025.10');
  add('paper','校园二手交易平台的用户信任机制研究','第一作者 · 校级本科生学术论坛','2026.05');
  add('cert','大学英语六级（CET-6）','585 分','2025.06');
  add('skills','产品设计','熟练使用 Figma、Axure 绘制交互原型，独立撰写产品需求文档。');
  add('skills','数据分析','掌握 SQL、Python 和 Excel，能够独立完成数据清洗与分析。');
  r.sections.find(s=>s.kind==='paper').visible=false;
  return {schema:1,current:r.id,resumes:[r],items,photos:[{id:'sample',label:'示例插画',sample:true}],custom:[]};
}
