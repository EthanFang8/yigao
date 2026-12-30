'use strict';
{
const IC={up:'<path d="M12 19V6M6.500 11.500 12 6l5.500 5.500"/>',x:'<path d="M5 5l14 14M19 5 5 19"/>',plus:'<path d="M12 5v14M5 12h14"/>',write:'<path d="M4 20h4L19.5 8.500a2.100 2.100 0 0 0-3-3L5 17z"/><path d="M14.500 7.500l3 3"/>',history:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',accounts:'<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>',drafts:'<path d="M4 13.500 6.200 6.300A2 2 0 0 1 8.100 5h7.800a2 2 0 0 1 1.900 1.300L20 13.500V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.500h4.500a3.500 3.500 0 0 0 7 0H20"/>',grip:'<path d="M6 9h12M6 12.500h12M6 16h12"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const GL={dy:'<path d="M14 4.500v11"/><path d="M14 4.500c.4 2.600 2 4.200 4.500 4.500"/><circle cx="10.500" cy="15.800" r="3.500"/>',ks:'<rect x="3.500" y="7" width="11.500" height="10.500" rx="3"/><path d="M15 11l5.500-3v8.500L15 13.500"/>',sph:'<rect x="3.500" y="5" width="17" height="14" rx="4"/><path class="s" d="M10.300 9l5 3-5 3z"/>',xhs:'<path d="M12 7c-2-1.700-4.800-2-8-1.800V17c3.200-.2 6 .2 8 1.800 2-1.600 4.800-2 8-1.800V5.200C16.800 5 14 5.300 12 7zM12 7v11.800"/>',tt:'<rect x="4" y="4.500" width="16" height="15" rx="3"/><path d="M7.500 8.500h9M7.500 12h4M7.500 15.500h4"/><rect class="s" x="13.500" y="11.300" width="3.500" height="4.800" rx=".8"/>',x:'<path d="M6 5.500l12 13M18 5.500l-12 13"/>',bili:'<rect x="3.500" y="7" width="17" height="12.500" rx="3.500"/><path d="M8 3.800 10.500 7M16 3.800 13.500 7M8.500 12v2.200M15.500 12v2.200"/>'};
const P={
 dy:{n:'抖音',c:'#4b5bff',d:'#2a2f9e',tl:30,tg:4,img:'发图文'},
 ks:{n:'快手',c:'#ffa03a',d:'#f0620a',noT:1,tg:4,img:'发图集'},
 sph:{n:'视频号',c:'#ffc83d',d:'#f09a00',max:18,tl2:22,img:'发图文'},
 xhs:{n:'小红书',c:'#ff6f86',d:'#e22b4b',tl:20,hand:1,img:'发笔记'},
 tt:{n:'今日头条',c:'#ff7d5c',d:'#d93a2a',noTi:1,tlv:30,img:'发微头条'},
 x:{n:'X',c:'#4fb4ff',d:'#1a72dc',noT:1,w:280,max:4,hand:1,img:'发帖'},
 bili:{n:'B站',c:'#ff9dbd',d:'#f2558a',tl:80,tg:10,only:'video',img:'只能发视频'}};
const K=Object.keys(P),$=s=>document.querySelector(s),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
// 一份作品里有什么。换一份草稿时整个换掉
const blank=()=>({id:null,name:'',kind:'image',title:'',body:'',tags:[],media:[],cover:null,ai:false,over:{},exs:{},pm:{},r0:''});
const S={view:'write',...blank(),on:{},accOn:{},cur:'dy',jobs:[],job:null,hist:[],acc:[],fails:[],drafts:[],sets:[],order:[...K],pi:{},wide:0};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const src=o=>'yigao-media://f/'+o.id;
const m=o=>o.gone?'<span class="gone">找不到了</span>':o.thumb?`<img src="${o.thumb}" alt="">`:o.kind==='video'?`<video src="${src(o)}#t=0.5" muted preload="metadata" draggable="true"></video>`:`<img src="${src(o)}" alt="${E(o.name)}" draggable="true">`;
const accs=k=>S.acc.filter(a=>a.k===k),pickd=k=>{const l=accs(k);const on=l.filter(a=>S.accOn[a.id]);return on.length?on:l.slice(0,1)};
const one=id=>S.acc.find(a=>a.id===id)?.same||id,nameOf=id=>{const a=S.acc.find(a=>a.id===id);return a&&own(a)?`「${a.name}」`:'一直在用的那个号'}; // one：以前加重的几行其实是同一个号，都算成第一行
const ext=k=>!!accs(k)[0]?.ext,own=a=>!a.id.startsWith('ext-'); // own：用户自己加的账号，不是软件给的那个「电脑浏览器」
const can=k=>!P[k].only||P[k].only===S.kind,sel=()=>S.order.filter(k=>S.on[k]&&can(k)&&accs(k).length);
const T=k=>S.over[k]?.title??S.title,B=k=>S.over[k]?.body??S.body,G=k=>(S.over[k]?.tags??S.tags).slice(0,P[k].tg||99);
const noTitle=k=>P[k].noT||(P[k].noTi&&S.kind==='image');
const text=k=>[noTitle(k)?T(k):'',B(k)].filter(Boolean).join('\n');
const full=k=>[text(k),G(k).map(t=>'#'+t).join(' ')].filter(Boolean).join('\n');
const len=s=>[...s].length,wt=s=>[...s].reduce((a,c)=>a+(c.codePointAt()<0x1100?1:2),0);
const lim=k=>noTitle(k)?0:S.kind==='image'?P[k].tl||P[k].tl2:P[k].tl||P[k].tlv;
/* ---------- 每个平台用哪些素材、裁成什么样 ----------
   pm[k]：o 顺序，x 不用的，v 用哪个视频，r 比例，p 每张图露出来的位置 */
const pm=k=>S.pm[k]??={},ok=()=>S.media.filter(o=>!o.gone);
const ori=o=>!o?.w?'':o.w/o.h>1.12?'h':o.w/o.h<.89?'v':'s',ORI={h:'横屏',v:'竖屏',s:'方形'};
const pool=k=>{const l=ok(),o=S.pm[k]?.o||[],i=x=>{const n=o.indexOf(x.u);return n<0?1e3+l.indexOf(x):n};return [...l].sort((a,b)=>i(a)-i(b))};
const WIDE=['bili','tt','x'];
const chosen=k=>{if(S.kind==='video'){const l=ok(),w=WIDE.includes(k)?'h':'v',v=l.find(o=>o.u===S.pm[k]?.v)||l.find(o=>ori(o)===w)||l[0];return v?[v]:[]}const x=S.pm[k]?.x||[];return pool(k).filter(o=>!x.includes(o.u))};
const mediaOf=k=>chosen(k).slice(0,P[k].max||99);
// 能自动放视频封面的平台。比例是通用建议，不是平台规定
const COVER={dy:'3:4',ks:'3:4',sph:'3:4',bili:'4:3'},RT={'3:4':3/4,'4:3':4/3,'1:1':1};
const ratio=k=>S.pm[k]?.r||(S.kind==='video'?COVER[k]:S.r0||(['tt','x'].includes(k)?'orig':{h:'4:3',v:'3:4',s:'1:1'}[ori(mediaOf(k)[0])]||'orig'));
const still=o=>/\.gif$/i.test(o.name||''); // 动图一裁就不动了，所以不裁
const cutBox=(o,k)=>{const R=RT[ratio(k)];if(!R||!o?.w||still(o))return null;const a=o.w/o.h;if(Math.abs(a/R-1)<.012)return null;const[x,y]=S.pm[k]?.p?.[o.u]||[.5,.5],w=a>R?o.h*R:o.w,h=a>R?o.h:o.w/R;return{x:(o.w-w)*x,y:(o.h-h)*y,w,h,px:x,py:y,wide:a>R}};
const facing=k=>S.kind==='video'?(COVER[k]&&!allSafe(k)&&S.cover&&!S.cover.gone?S.cover:mediaOf(k)[0]):mediaOf(k)[Math.min(S.pi[k]||0,mediaOf(k).length-1)];
/* ---------- 每个平台自己的选项 ---------- */
const X=k=>S.exs[k]??={};
const SAY={dy:['内容由AI生成','虚构演绎，仅供娱乐','内容含营销推广信息','内容为个人观点或见解','内容为转载信息','无需添加自主声明'],ks:['含AI生成内容','演绎情节，仅供娱乐','个人观点，仅供参考','素材来源于网络'],sph:['含AI生成内容','内容为虚构剧情，仅供娱乐','内容包含营销广告','个人观点，仅供参考','内容为转载','内容为自行拍摄'],tt:['AI生成','虚构演绎，故事经历','取自站外'],bili:['内容无需标注','含AI生成内容','含虚构演绎内容','内容含营销信息','个人观点，仅供参考']};
const ZONE=['vlog','影视','娱乐','音乐','舞蹈','动画','绘画','鬼畜','游戏','资讯','知识','人工智能','科技数码','汽车','时尚美妆','家装房产','户外潮流','健身','体育运动','手工','美食','小剧场','旅游出行','三农','动物','亲子','健康','情感','生活兴趣','生活经验'];
// 视频号和头条只有视频页查到了声明和定时，图文要用户在页面里自己设
// 选中的号全开了稳妥模式，软件就什么都不填
const allSafe=k=>{const l=pickd(k);return l.length>0&&l.every(a=>a.safe)};
const hasSay=k=>!allSafe(k)&&(['dy','ks','bili'].includes(k)||['sph','tt'].includes(k)&&S.kind==='video'),hasWhen=hasSay;
// 定时的范围：抖音、B站查得到出处，超了就拦；快手、头条只是大概，只提醒
const RANGE={dy:[2,14,1],bili:[2,15,1],ks:[0,14],tt:[2,7],sph:[0,0]};
function whenIssue(k){const v=hasWhen(k)&&S.exs[k]?.when;if(!v)return[];const h=(new Date(v)-Date.now())/36e5,[a,b,hard]=RANGE[k],r=[];
 if(!(h>0))return[['bad','定时的时间已经过了']];
 if(a&&h<a+(hard?1/60:0)||b&&h>b*24)r.push([hard?'bad':'warn',hard?`定时要选 ${a} 小时后到 ${b} 天内`:`${P[k].n}一般只能选 ${a?a+' 小时后到 ':''}${b} 天内，选不上要到页面里改`]);
 if(k==='bili'&&new Date(v).getMinutes()%5)r.push(['bad','B站的分钟只能选 5 的倍数']);return r}
// 用一稿发得密不密。次数是我们自己定的保守值，不是平台的规定
const DAY=864e5,often=id=>{const t=S.hist.filter(x=>x.r.some(r=>one(r.acc)===one(id)&&r.s==='done')).map(x=>Date.now()-x.d);return t.filter(x=>x<36e5).length>=2||t.filter(x=>x<DAY).length>=5};
function issues(k){const p=P[k],r=[];
 if(!noTitle(k)&&!T(k).trim())r.push(['bad','还没写标题']);
 if(noTitle(k)&&!full(k).trim())r.push(['bad','还没写文字']);
 if(lim(k)&&len(T(k))>lim(k))r.push(['bad',`标题超了 ${len(T(k))-lim(k)} 个字，最多 ${lim(k)} 个`]);
 if(p.w&&wt(full(k))>p.w)r.push(['bad',`太长了，普通账号大约 140 个汉字，现在约 ${Math.ceil(wt(full(k))/2)} 个`,'cut']);
 if(k==='sph'&&S.kind==='video'&&T(k).trim()){const s=shortTitle(T(k)),n=len(s);if(n<6)r.push(['warn',`视频号的短标题至少 6 个字，${n?`现在是「${E(s)}」`:'现在没有能用的字'}，会先空着`]);else if(s!==T(k).trim())r.push(['warn',`视频号的短标题会填成「${E(s)}」。最多 16 个字，不支持的标点换成空格`])}
 if(p.tg&&(S.over[k]?.tags??S.tags).length>p.tg)r.push(['warn',`只能带 ${p.tg} 个话题，会用前 ${p.tg} 个`]);
 if(p.max&&S.kind==='image'&&chosen(k).length>p.max)r.push(['warn',`最多 ${p.max} 张图，会用前 ${p.max} 张`]);
 if(k==='bili'&&!allSafe(k)){const x=X(k);if(!x.zone)r.push(['bad','还没选分区']);if(!x.from)r.push(['bad','还没选自制还是转载']);if(x.from==='转载'&&!x.src?.trim())r.push(['bad','转载要写清楚来源'])}
 r.push(...whenIssue(k));
 if(S.ai&&!(k==='bili'&&X(k).from==='转载'))if(!hasSay(k))r.push(['warn',`作品里有 AI 内容。${p.n}这边软件填不了，页面里有这一项就自己选上`]);else if(!X(k).state)r.push(['warn','作品里有 AI 内容，这里还没选声明','say','去选']);
 const t=pickd(k),x2=t.find((a,i)=>t.findIndex(b=>one(b.id)===one(a.id))<i);
 if(x2)r.push(['bad',`${E(nameOf(x2.id))}和${E(nameOf(t.find(b=>one(b.id)===one(x2.id)).id))}是同一个号，会发两遍`,'onesame','只留一个']);
 else if(t.length>1)r.push(['warn',`这个作品会发到 ${pickd(k).length} 个${p.n}号。内容一样，容易被当成重复，最好错开或改一改`]);
 {const x=sentOf({id:S.id,...work()}),l=x?x.out.filter(o=>o.k===k&&pickd(k).some(a=>one(a.id)===one(o.acc))):[];if(l.length)r.push(['warn',l.some(o=>!o.old)?`这份已经发到${who(l)}，再发一次会重复`:`改之前的那份已经发到${who(l)}，确定要再发一次吗`])}
 const f=pickd(k).filter(a=>often(a.id));if(f.length)r.push(['warn',`${f.length>1||accs(k).length>1?f.map(a=>'「'+E(a.name)+'」').join('、'):'这个号'}最近发得有点密，隔一阵再发更稳。这是一稿的提醒，不是平台的规定`]);
 return r}
const bad=k=>issues(k).some(i=>i[0]==='bad');
const logo=k=>`<span class="logo" style="background:linear-gradient(160deg,${P[k].c},${P[k].d});--g:${P[k].d}8c" aria-hidden="true"><svg viewBox="0 0 24 24">${GL[k]}</svg></span>`;
let undo;function toast(t,u){undo=u;$('#toast').innerHTML=`<span>${E(t)}</span>${u?'<button data-a="undo">撤销</button>':''}`;$('#toast').hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>$('#toast').hidden=true,4500)}
const steps=n=>`<div class="steps" aria-label="步骤">${[['write','写作品'],['tune','逐个微调'],['publish','去发布']].map(([v,l])=>`<button data-go="${v}" ${v===n?'aria-current="step"':''}>${l}</button>`).join('')}</div>`;
const head=(t,n,x='')=>`<div class="top"><h1>${t}</h1><div class="mini">${x}${steps(n)}</div></div>`;
const cnt=(n,mx)=>`<i class="c ${mx&&n>mx?'over':''}">${n}${mx?' / '+mx:' 字'}</i>`;
const setBar=(a,id)=>{const w=id==='tag',nu=w&&a.length&&!S.sets.some(x=>x.tags.join()===a.join());return S.sets.length||nu?`<div class="sets">${S.sets.map(x=>`<button data-a="useset" data-id="${x.id}" data-w="${id}" title="${E(x.tags.map(t=>'#'+t).join(' '))}">${E(x.name)}</button>`).join('')}${nu?'<button class="new" data-a="saveset">存成常用</button>':''}${w&&S.sets.length?'<button class="new" data-a="mansets">管理</button>':''}</div>`:''};
const tagBox=(a,id)=>`<div class="tags">${a.map((t,i)=>`<button data-a="deltag" data-i="${i}" data-w="${id}" aria-label="去掉话题 ${E(t)}">#${E(t)}${ic('x')}</button>`).join('')}<input type="text" id="${id}" placeholder="输入后按回车" aria-label="加话题"></div>${setBar(a,id)}`;
const ST={wait:'排队中',fill:'正在填写',ready:'等你点发布',verify:'平台要你验证',login:'要登录',fail:'要你看一下',loop:'登录没留住',done:'已提交',skip:'这次不发'};
const ago=t=>{const d=new Date(t),n=new Date(),h=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');const day=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return (day===0?'今天 ':day===1?'昨天 ':`${d.getMonth()+1} 月 ${d.getDate()} 日 `)+h};
// 小红书和 X 本来就不在页面里跑脚本，不用这个开关
const safeSw=a=>P[a.k].hand?'':`<span class="safe">稳妥模式</span><button class="sw" role="switch" aria-checked="${!!a.safe}" aria-label="${P[a.k].n}${E(a.name)}的稳妥模式" data-a="safe" data-id="${a.id}"></button>`;
const V={
write(){const n=sel(),v=S.kind==='video',g=S.media.filter(o=>o.gone).length+(S.cover?.gone?1:0);return head('写一次，发到各个平台','write',full0()?'<button class="txt" data-a="fresh">新作品</button>':'')+sentNote()+`<div class="cols"><div class="stack">
<div class="seg" style="justify-self:start" role="group" aria-label="作品类型"><button data-a="kind" data-v="image" aria-pressed="${!v}">图文</button><button data-a="kind" data-v="video" aria-pressed="${v}">视频</button></div>
<div><div class="media" id="drop">${S.media.map((o,i)=>`<div data-i="${i}">${m(o)}${v?ori(o)?`<span class="cv">${ORI[ori(o)]}</span>`:'':i?'':'<span class="cv">封面</span>'}<button class="x" data-a="delm" data-i="${i}" aria-label="去掉第 ${i+1} 个">${ic('x')}</button></div>`).join('')}<button class="add" data-a="pick" style="width:${S.media.length?92:220}px;height:123px;border-radius:16px">${ic('plus')}<span>${v?S.media.length?'再加一版':'选视频':'加图片'}</span>${S.media.length?'':'<span style="font-weight:400;color:var(--soft)">也可以直接拖进来</span>'}</button>${v&&S.media.length?S.cover?`<div class="cvr">${m(S.cover)}<span class="cv">封面</span><button class="x" data-a="delcover" aria-label="去掉封面">${ic('x')}</button></div>`:`<button class="add" data-a="pickcover" style="width:92px;height:123px;border-radius:16px">${ic('plus')}<span>加封面</span></button>`:''}</div>
${S.media.length?`<p class="sub" style="padding:10px 4px 0">${v?'竖屏版和横屏版可以都放，每个平台会挑合适的，下一步能换。':'每个平台用哪几张、裁成横的还是竖的，下一步可以分开选。'}</p>`:''}</div>
<div class="card edit"><label><span>标题 <i id="ct">${cnt(len(S.title))}</i></span><input class="t" type="text" id="title" value="${E(S.title)}" placeholder="写个标题"></label>
<label><span>正文 <i id="cb">${cnt(len(S.body))}</i></span><textarea id="body" placeholder="想说的话">${E(S.body)}</textarea></label>
<div class="tagrow"><span>话题</span>${tagBox(S.tags,'tag')}</div>
<div class="tagrow ai"><span>作品里有 AI 生成的内容<small>打开后，哪个平台漏了声明会提醒你</small></span><button class="sw" role="switch" aria-checked="${!!S.ai}" aria-label="作品里有 AI 生成的内容" data-a="ai"></button></div></div></div>
<div><div class="cap">发到哪里<small>从上往下发，拖右边三条线换顺序</small></div><ul class="pl" id="plats">${S.order.map(k=>{const l=accs(k),c=can(k);return `<li data-k="${k}"><div class="row">${logo(k)}<span>${P[k].n}<small>${!l.length?'还没登录':!c?P[k].img:(v?'发视频':P[k].img)+(ext(k)?l[0].edge?'，在专用窗口里发':'，在你的浏览器里发':'')}</small></span>${l.length?`<button class="sw" role="switch" aria-checked="${!!S.on[k]&&c}" aria-label="${P[k].n}" data-a="plat" data-k="${k}" ${c?'':'disabled'}></button>`:`<button class="txt" data-a="login" data-k="${k}">登录</button>`}<button class="grip" draggable="true" data-k="${k}" aria-label="${P[k].n}的顺序，按上下键移动" title="按住拖动换顺序">${ic('grip')}</button></div>${S.on[k]&&c&&l.length>1?`<div class="acc">${l.map(a=>`<button data-a="acc" data-k="${k}" data-id="${a.id}" aria-pressed="${pickd(k).includes(a)}">${E(a.name)}</button>`).join('')}</div>`:''}</li>`}).join('')}</ul></div></div>
<div class="bar"><p>${g?'有图片或视频找不到了，去掉它，或者放回原来的位置再打开':!S.media.length?(v?'先选一个视频':'先加至少一张图片'):n.length?`已选 ${n.length} 个平台`:'先登录并选一个平台'}</p><button class="go" data-go="tune" ${n.length&&S.media.length&&!g?'':'disabled'}>下一步</button></div>`},
tune(){const n=sel();if(!n.length||!ok().length)return V.write();if(!n.includes(S.cur))S.cur=n[0];const k=S.cur,o=S.over[k];
return head('每个平台再看一眼','tune')+`<div class="tabs" role="tablist">${n.map(q=>`<button role="tab" aria-selected="${q===k}" data-a="cur" data-k="${q}">${logo(q)}${P[q].n}<span id="b-${q}">${mark(q)}</span></button>`).join('')}</div>
<div class="cols"><div class="stack"><div id="iss" class="stack" style="gap:8px">${iss(k)}</div>${k==='bili'&&!allSafe(k)?bili():''}${mats(k)}
<div class="card edit"><label><span>${noTitle(k)?'第一行':'标题'} <i id="ct">${cnt(len(T(k)),lim(k))}</i></span><input class="t" type="text" id="otitle" value="${E(T(k))}"></label>
<label><span>正文 <i id="cb">${cnt(len(B(k)))}</i></span><textarea id="obody">${E(B(k))}</textarea></label>
<div class="tagrow"><span>话题</span>${tagBox(o?.tags??S.tags,'otag')}</div></div>${more(k)}
<p class="sub" id="same">${same(k)}</p></div>
<div class="pv"><div class="ph" id="ph">${ph(k)}</div><p id="pht">${pht(k)}</p></div></div>
<div class="bar"><p id="sum">${sum()}</p><button class="sec" data-go="write">上一步</button><button class="go" id="next" data-a="start" ${n.some(bad)?'disabled':''}>去发布</button></div>`},
publish(){if(!S.jobs.length)return head('还没有要发布的作品','publish')+`<div class="big"><p>先写好作品、选好平台，再来这里逐个发布。</p><button class="go" data-go="write">去写作品</button></div>`;
const left=S.jobs.filter(j=>!['done','skip'].includes(j.s)).length,d=S.jobs.filter(j=>j.s==='done').length,j=S.jobs.find(j=>j.id===S.job)||S.jobs[0];
return head(left?'逐个看一眼，由你点发布':'这个作品处理完了','publish',`<button class="${left?'txt':'go'}" data-a="finish">${left?'先收工':'写下一个'}</button>`)+`<div class="pub${S.wide?' wide':''}"><div class="jobs">${S.jobs.map(j=>`<button data-a="job" data-id="${j.id}" aria-current="${j.id===S.job}">${logo(j.k)}<span>${P[j.k].n}${accs(j.k).length>1?'・'+E(j.a):''}<span class="st ${j.s}">${stt(j)}</span></span></button>`).join('')}<p class="sub" style="padding:10px 8px">已提交 ${d} / ${S.jobs.length}</p></div>${pane(j)}</div>`},
drafts(){const l=[...S.drafts].sort((a,b)=>b.at-a.at);return `<div class="top"><h1>草稿箱</h1><div class="mini"><button class="go" data-a="fresh">新作品</button></div></div><p class="sub" style="margin-top:-12px">写的时候会自动存。发出去以后，就挪到「发过的」。</p>${l.length?`<div class="pl" style="margin-bottom:28px">${l.map((d,i)=>`<div class="hist"${i?' style="border-top:.5px solid #1a4a8033"':''}><button class="thumbs" data-a="opend" data-id="${d.id}" aria-label="打开"><div>${d.thumb?`<img src="${E(d.thumb)}" alt="">`:''}</div></button><div><input class="name wide" data-draft="${d.id}" value="${E(dname(d))}" aria-label="草稿名字" maxlength="40"><p class="sub">${d.kind==='video'?'视频':(d.media||[]).length+' 张图'}，${ago(d.at)}${d.id===S.id?'，正在写':''}${(x=>x?`，${x.old?'改之前':'已经'}发到${who(x.out)}`:'')(sentOf(d.id===S.id?{id:d.id,...work()}:d))}</p></div><div class="acts"><button class="sec" data-a="opend" data-id="${d.id}">${d.id===S.id?'接着写':'打开'}</button><button class="txt" data-a="copyd" data-id="${d.id}">复制</button><button class="txt" data-a="deld" data-id="${d.id}">删除</button></div></div>`).join('')}</div>`:'<p class="empty">还没有草稿。写点东西，这里就会自动存一份。</p>'}`},
history(){return `<h1>发过的</h1>${S.hist.length?`<div class="pl" style="margin-bottom:28px">${S.hist.map((x,i)=>`<div class="hist"${i?' style="border-top:.5px solid #1a4a8033"':''}><div class="thumbs"><div>${x.thumb?`<img src="${E(x.thumb)}" alt="">`:''}</div></div><div><h3>${E(x.t||'没写标题')}</h3><p class="sub">${ago(x.d)}</p><div class="chips">${x.r.map(r=>`<span class="st ${r.s}">${P[r.k].n} ${r.s==='done'?'已提交':'没发'}</span>`).join('')}</div></div><button class="txt" data-a="again" data-i="${i}">${restOf(x).length?'补发没发的':'再用一次'}</button></div>`).join('')}</div>`:'<p class="empty">发完第一个作品，这里就有记录了。</p>'}`},
accounts(){return `<h1>账号</h1><p class="tip">登录在平台自己的页面里完成，由你扫码。登录信息只留在这台电脑，不会上传。</p><p class="tip"><span><b>稳妥模式：</b>主号建议打开，软件不碰页面，要自己拖图和粘贴。</span></p><ul class="pl">${K.map(k=>`<li><div class="row">${logo(k)}<span><b style="font-weight:600">${P[k].n}</b></span>${S.fails.includes('new-'+k)?`<button class="txt" data-a="faildiag" data-id="new-${k}">复制上次出错信息</button>`:''}${ext(k)?`${S.fails.includes('ext-'+k)?`<button class="txt" data-a="faildiag" data-id="ext-${k}">复制上次出错信息</button>`:''}${!own(accs(k)[0])&&accs(k)[0].has?`<button class="txt" data-a="edgeforget" data-id="${accs(k)[0].id}">清除登录</button>`:''}<span class="sub" style="padding-right:4px">${accs(k)[0].more?'在专用 Edge 窗口里登录':accs(k)[0].edge?'发布时在专用 Edge 窗口登录':'在你电脑的浏览器里登录'}</span>${accs(k)[0].more?`<button class="txt" data-a="login" data-k="${k}">加账号</button>`:''}${own(accs(k)[0])?'':safeSw(accs(k)[0])}`:`<button class="txt" data-a="login" data-k="${k}">加账号</button>`}</div>${accs(k).filter(own).map(a=>`<div class="row" style="padding-left:50px"><span style="flex:1"><input class="name" data-id="${a.id}" value="${E(a.name)}" aria-label="账号名字" maxlength="20"><small style="color:${a.ext?'var(--soft)':a.ok?'var(--ok)':'var(--bad)'}">${a.ext?a.edge?a.has?'有自己的专用窗口':'下次发布时登录':'':a.ok?'已登录':'要重新登录'}${a.same?`<span style="color:var(--bad)">${a.ext&&!a.edge?'':'，'}和${E(nameOf(a.same))}是同一个号，留一行就好</span>`:''}</small></span><span style="flex:0"></span>${(!a.ok||a.ext)&&S.fails.includes(a.id)?`<button class="txt" data-a="faildiag" data-id="${a.id}">复制出错信息</button>`:''}${a.ok?'':`<button class="sec" data-a="login" data-k="${k}" data-id="${a.id}">重新登录</button>`}${a.ext&&a.has?`<button class="txt" data-a="edgeforget" data-id="${a.id}">清除登录</button>`:''}${safeSw(a)}<button class="txt" data-a="delacc" data-id="${a.id}">移除</button></div>`).join('')}</li>`).join('')}</ul><p class="sub" style="padding-bottom:26px">一稿是开源软件，GPL-2.0。<button class="txt" data-a="about">版权和来源</button></p>`}};
const full0=()=>!!(S.title.trim()||S.body.trim()||S.tags.length||S.media.length);
const dname=d=>d.name||d.title||(d.body||'').trim().slice(0,20)||'没写标题';
const opt=(k,id,none,l)=>`<select id="x-${id}"><option value="">${none}</option>${l.map(v=>`<option ${X(k)[id]===v?'selected':''}>${v}</option>`).join('')}</select>`;
const cn=new Date().getTimezoneOffset()===-480;
const more=k=>{const f=[];if(allSafe(k)&&!P[k].hand)return `<p class="sub">这个号开了稳妥模式，声明、定时、封面${k==='bili'?'、分区':''}这些都在${P[k].n}的页面里自己选。</p>`;if(hasSay(k)&&!(k==='bili'&&X(k).from==='转载'))f.push(['声明',`<label><span>${{dy:'自主声明',ks:'作者声明',sph:'视频标注',tt:'作品声明',bili:'创作声明'}[k]}</span>${opt(k,'state','我到页面里自己选',SAY[k])}</label>`,'state']);
 if(k==='dy')f.push(['位置',`<label><span>位置</span><input type="text" id="x-place" value="${E(X(k).place)}" placeholder="比如 大稻埕码头"></label>`,'place'],['热点',`<label><span>关联热点</span><input type="text" id="x-hot" value="${E(X(k).hot)}" placeholder="输入热点词"></label>`,'hot'],['谁可以看',`<label><span>谁可以看</span>${opt(k,'who','跟平台一样',['公开','好友可见','仅自己可见'])}</label>`,'who']);
 if(hasWhen(k))f.push(['定时',`<label><span>定时发布 <i>${cn?'不填就是立即':'按这台电脑的时间，请和页面上核对'}</i></span><input type="datetime-local" id="x-when" value="${E(X(k).when)}"${k==='bili'?' step="300"':''}></label>${X(k).when&&sel().filter(hasWhen).length>1?'<button class="txt" data-a="samewhen">其他平台也用这个时间</button>':''}`,'when']);
 if(!f.length)return `<p class="sub">要定时发，就在${P[k].n}的页面里自己设。</p>`;const n=f.filter(x=>X(k)[x[2]]).length;
 return `<details class="card edit more" ${S.moreOpen?'open':''}><summary>更多选项<small>${n?`填了 ${n} 项`:f.map(x=>x[0]).join('、')+'，不填就跟平台一样'}</small></summary>${f.map(x=>x[1]).join('')}${k==='dy'?'<p class="sub">位置和热点要和抖音给出的结果对得上才会选中。音乐要试听，填好后点「选音乐」去挑。</p>':k==='tt'?'<p class="sub">头条要先选封面才能定时。到时在页面里选好封面，再点一下「帮我选时间」。</p>':''}</details>`};
const bili=()=>{const x=X('bili');return `<div class="card edit"><label><span>分区 <i>B站必选</i></span>${opt('bili','zone','请选择',[...ZONE,'我到页面里自己选'])}</label>
<div class="tagrow"><span>作品来源 <i>B站必选</i></span><div class="seg" role="group" aria-label="作品来源" style="margin-top:8px">${['自制','转载'].map(v=>`<button data-a="from" data-v="${v}" aria-pressed="${x.from===v}">${v}</button>`).join('')}</div></div>
${x.from==='转载'?`<label><span>转载自哪里</span><input type="text" id="x-src" value="${E(x.src)}" placeholder="原作者和原来的网址" maxlength="200"></label>`:x.from==='自制'?`<div class="tagrow ai"><span>不许别人转载<small>会勾上「未经作者允许，禁止转载」</small></span><button class="sw" role="switch" aria-checked="${!!x.noRepost}" aria-label="不许别人转载" data-a="norepost"></button></div>`:''}</div>`};
// 这个平台用哪些素材、裁成什么样
const RN={'3:4':'竖 3:4','4:3':'横 4:3','1:1':'方 1:1',orig:'原图'};
const seg=k=>`<div class="seg" role="group" aria-label="比例">${Object.entries(RN).map(([v,l])=>`<button data-a="ratio" data-v="${v}" aria-pressed="${ratio(k)===v}">${l}</button>`).join('')}</div>`;
function mats(k){const v=S.kind==='video',l=pool(k),c=mediaOf(k),f=facing(k);
 if(v){const many=l.length>1,cv=S.cover&&!S.cover.gone;if(!many&&!cv)return '';
  return `<div class="card mats">${many?`<div class="cap">用哪个视频</div><div class="ms" role="radiogroup" aria-label="用哪个视频">${l.map(o=>`<button class="mt ${c[0]===o?'on':'off'}" role="radio" aria-checked="${c[0]===o}" data-a="usev" data-u="${o.u}">${m(o)}<span class="cv">${ORI[ori(o)]||'视频'}</span></button>`).join('')}</div>`:''}${cv?COVER[k]&&!allSafe(k)?`<div class="cap">封面</div>${seg(k)}`:`<p class="sub">${P[k].n}的封面要在页面里自己选。</p>`:''}</div>`}
 return `<div class="card mats"><div class="cap">用哪些图${l.length>1?'<small>点数字去掉或加回，拖动换顺序</small>':''}</div><div class="ms" id="ms">${l.map(o=>{const i=c.indexOf(o);return `<div class="mt ${i<0?'off':'on'} ${f===o?'cur':''}" data-u="${o.u}"><button class="see" data-a="see" data-u="${o.u}" draggable="true" aria-label="看${E(o.name)}">${m(o)}</button>${l.length>1?`<button class="nb" data-a="use" data-u="${o.u}" aria-pressed="${i>=0}" aria-label="${i<0?'用这张':'不用这张'}">${i<0?'':i+1}</button>`:''}</div>`}).join('')}</div>${seg(k)}</div>`}
const stt=j=>j.out&&j.s==='ready'?'在浏览器里发':j.man&&j.s==='ready'?'等你打开':j.s==='ready'&&(j.k==='xhs'||j.safe&&j.k!=='x')?'等你粘贴':j.s==='ready'&&j.k==='x'?'等你拖图':ST[j.s];
const mark=k=>{const[c,t]=bad(k)?['#e5394a','要改']:issues(k).length?['#f0a020','留意']:['#22b573','好了'];return `<span class="dot" style="background:${c};display:block" role="img" aria-label="${t}" title="${t}"></span>`};
const iss=k=>issues(k).map(i=>`<div class="tip ${i[0]}">${i[1]}${i[2]?`<button data-a="${i[2]}">${i[3]||'帮我截短'}</button>`:''}</div>`).join('')||`<div class="tip ok">没有问题，${ext(k)?accs(k)[0].edge?'到时会打开专用 Edge 窗口来填':'到时在你电脑的浏览器里发':'可以直接发'}</div>`;
const same=k=>S.over[k]?'这个平台单独改过。<button class="txt" data-a="reset">改回和原稿一样</button>':'现在和原稿一样，在这里改只影响这个平台。';
const sum=()=>{const b=sel().filter(bad);return b.length?b.map(k=>P[k].n).join('、')+'要先改一下':'全部可以发了'};
const ph=k=>{const o=facing(k);if(!o)return '';const b=S.kind==='video'&&o!==S.cover?null:cutBox(o,k),R=S.kind==='video'&&o!==S.cover?0:RT[ratio(k)];
return `<div class="fr${b?' mv':''}" ${b?'tabindex="0" role="application" aria-label="拖动或按方向键，挑要露出来的部分"':''} style="aspect-ratio:${R&&!still(o)?R:o.w?Math.max(.56,o.w/o.h):.8};--p:${b?`${b.px*100}% ${b.py*100}%`:'50% 50%'}">${m(o)}</div>`+`<div class="tx">${noTitle(k)?'':`<b>${E(T(k))}</b>`}${E(text(k))}\n<em>${G(k).map(t=>'#'+E(t)).join(' ')}</em></div>`};
const pht=k=>{const o=facing(k);return o&&!(S.kind==='video'&&o!==S.cover)&&cutBox(o,k)?'按住图片拖动，挑要露出来的部分。原图不会改':o&&still(o)&&ratio(k)!=='orig'?'动图不裁，照原样发':'大概的样子，以平台显示为准'};
const EG={fill:'正在专用 Edge 窗口里放文件、写文字，先别动那个窗口。',login:'请在弹出的 Edge 窗口里扫码，只扫一次，登录好会接着填。这个窗口是一稿专用的，不动你平时的 Edge。',verify:'平台弹出了验证，请你在 Edge 窗口里自己做完，软件不会代做。',ready:'填好了。到 Edge 窗口里看一眼，没问题就点'};
const GO={sph:'发表',bili:'立即投稿'};
const NOW={放图片:'放图片',放视频:'放视频',写标题:'写标题',写短标题:'写短标题',写正文:'写正文和话题',写简介:'写简介',切到图文:'切到图文',切到图集:'切到图文',打开图片框:'放图片',确认图片:'放图片'},now=j=>j.now?NOW[j.now]||'填'+j.now:'';
// 一个平台有几个号时，说清楚这一份是哪个号的
const whose=j=>accs(j.k).length<2?'':(j.man||j.out)&&j.s==='ready'?`发之前先看看，浏览器里登录的是不是「${j.a}」。`:j.s==='login'?`这一份是「${j.a}」的，请用这个号扫。`:j.edge&&['verify','ready'].includes(j.s)?`这个窗口是「${j.a}」的。`:'';
const say=j=>say0(j)+whose(j);
const say0=j=>j.s==='fill'&&now(j)?`正在${j.edge?'专用 Edge 窗口':P[j.k].n+'的页面'}里${now(j)}，先别动${j.edge?'那个窗口':'页面'}。`:j.hop&&j.s==='login'?`${P[j.k].n}不认软件里的窗口，改在专用 Edge 窗口里登录。再扫这一次就好，以后都在那边发。`:j.edge&&EG[j.s]&&!j.msg?EG[j.s]+(j.s==='ready'?`「${GO[j.k]||'发布'}」。`:''):j.man&&j.s==='ready'&&!j.out?`${j.msg||''}${P[j.k].n}在你电脑的浏览器里发。照下面的顺序来。`:j.out&&j.s==='ready'?`${P[j.k].n}已经在你电脑的浏览器里打开。照下面的顺序放好，发完回来点「我发好了」。`:({loop:`扫码后${P[j.k].n}没留住登录，先别再扫，免得账号被限制。可以改用电脑浏览器发，再把出错信息发给开发者。`,wait:'排队中，前面的填好就轮到它。',fill:`正在${P[j.k].n}的页面里放文件、写文字，先别动页面。`,login:'请在下面的页面里扫码登录，登录好会接着填。',verify:'平台弹出了验证，请你自己在页面里做完，软件不会代做。',fail:(j.msg||'没填成')+'。可以再试一次，或者复制文字自己填。',ready:j.safe&&!P[j.k].hand?'这个号开了稳妥模式，软件不碰页面。照下面的顺序自己放，放好后在页面里点发布。':j.k==='xhs'?'小红书对自动发布管得严，要你自己放。照下面的顺序来，放好后在页面里点发布。':j.k==='x'?'把图片或视频拖进页面，再点发帖。':(j.msg||'填好了。看一眼没问题，就在页面里点发布。'),done:'已经提交给平台，能不能通过审核以平台为准。',skip:j.msg||'这次不发这个平台。'})[j.s];
// 由用户自己放的平台：把要做的事按顺序摆出来。图片和字都在这里拿
const did=new Set;
const W=j=>S.sent?.w[j.id]||{list:[],title:'',full:''},short=j=>j.k==='sph'&&W(j).list[0]?.kind==='video';
function guide(j){const k=j.k,l=W(j).list,v=l[0]?.kind==='video',w=v?'视频':'图片',far=j.out||j.man,typed=k==='x'&&j.s==='ready'&&!far,r=[];
 if(j.man)r.push(['open',`<button class="${j.out?'sec':'go'}" data-a="outside">${j.out?'再打开一次':'打开发布页'}</button>`]);
 r.push(['drag',`<span class="grab" draggable="true" data-drag="1" title="按住拖走"><span class="pile">${l.slice(0,3).map(o=>`<span>${m(o)}</span>`).join('')}</span><span><b>按住${w}，拖到${far?'浏览器的页面里':'下面'}</b><small>${l.length>1?`${l.length} 张一起过去`:v?'整个视频一起过去':'松手就放进去'}</small></span></span>`]);
 if(!typed&&!noTitle(k))r.push(['t',`<button class="sec" data-a="copy" data-w="t">${short(j)?'复制短标题':'复制标题'}</button><small>粘贴到标题框</small>`]);
 if(!typed)r.push(['b','<button class="sec" data-a="copy" data-w="b">复制正文</button><small>粘贴到正文框</small>']);
 return `<ol class="guide">${r.map(([n,h],i)=>{const ok=did.has(j.id+n)||n==='open'&&j.out;return `<li class="${ok?'ok':''}"><i>${ok?'✓':i+1}</i>${h}</li>`}).join('')}${typed?'<li class="note"><small>文字已经带好了，不用粘贴</small></li>':''}</ol>`}
function pane(j){const k=j.k,open=!['done','skip','wait'].includes(j.s),help=open&&((j.hand||j.out||j.man)&&j.s==='ready'||j.s==='fail'),view=open&&!j.out&&j.s!=='loop'&&!j.man&&!j.edge;
return `<div class="paneb"><div class="strip"><p>${E(say(j))}</p>${k==='dy'&&j.s==='ready'&&!j.out&&!j.safe?'<button class="sec" data-a="music">选音乐</button>':''}${k==='tt'&&W(j).when&&j.s==='ready'&&!j.out&&!j.safe?'<button class="sec" data-a="when">帮我选时间</button>':''}${['fail','loop'].includes(j.s)||j.diag&&open&&['ready'].includes(j.s)?'<button class="txt" data-a="diag">复制出错信息</button>':''}${!j.out&&(['fail','loop','login'].includes(j.s)||j.hand&&j.s==='ready')?`<button class="${j.s==='loop'?'go':'txt'}" data-a="outside">用电脑浏览器发</button>`:''}${j.edge&&open&&j.s!=='fail'?`<button class="${['login','verify','ready'].includes(j.s)?'go':'sec'}" data-a="front">显示窗口</button>`:''}${j.s==='login'&&!j.edge?'<button class="sec" data-a="force">我登录好了</button>':''}${['fail','skip','loop'].includes(j.s)||j.out&&open&&!j.man?`<button class="${j.s==='loop'||j.out?'txt':'sec'}" data-a="retry">${j.out?'回到软件里发':'再试一次'}</button>`:''}${open&&j.s!=='loop'?`${j.s==='fill'?'':`<button class="${(j.hand||j.out)&&j.s==='ready'||j.clicked?'go':'sec'}" data-a="mark" data-s="done">我发好了</button>`}<button class="txt" data-a="mark" data-s="skip">这次不发</button>${view?`<button class="txt" data-a="wide">${S.wide?'缩小':'放大'}</button>`:''}`:''}</div>${help?guide(j):''}
${view?`<div class="hole" id="hole"><p class="empty">${j.s==='fail'?'':'页面正在打开'}</p></div>`:`<div class="hole"><div class="big">${logo(k)}<h2>${j.s==='done'?P[k].n+'已提交':j.s==='wait'?'排队中':j.s==='loop'?'先停一下，别再扫码':open&&j.edge?'在专用 Edge 窗口里':open&&(j.out||j.man)?'在电脑浏览器里发':'这次不发'+P[k].n}</h2></div></div>`}</div>`}
/* ---------- 平台网页放在哪一块 ---------- */
const ro=new ResizeObserver(()=>rect());
function rect(){const h=document.getElementById('lhole')||document.getElementById('hole');const toastUp=false;if(!h||toastUp){api.pane({x:0,y:0,width:0,height:0});return}const r=h.getBoundingClientRect();api.pane({x:r.x,y:r.y,width:r.width,height:r.height})}
function sync(){ro.disconnect();if(!$('#up').hidden)return;const h=document.getElementById('lhole')||document.getElementById('hole');if(h){ro.observe(h);api.show(h.id==='lhole'?'login':S.job)}else api.show(null);rect()}
function draw(top){$('#app').classList.toggle('pubmode',S.view==='publish'&&S.jobs.length>0);$('#nav').innerHTML='<b><span class="logo" style="background:linear-gradient(160deg,#57b4ff,#5a5cf0);--g:#5a5cf08c" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 4 3.500 11l6.500 3 3 6.500zM20 4l-10 10"/></svg></span>一稿</b>'+[['write','写作品'],['drafts','草稿箱'],['history','发过的'],['accounts','账号']].map(([v,l])=>`<button data-go="${v}" title="${l}" ${(v===S.view||(v==='write'&&['tune','publish'].includes(S.view)))?'aria-current="page"':''}>${ic(v)}${l}</button>`).join('')+upNav();
 const a=document.activeElement,f=a?.id,q=f&&a.selectionStart!=null?a.selectionStart:null,st=$('#main').scrollTop;$('#main').innerHTML=alarm()+V[S.view]();$('#main').classList.toggle('in',!!top);const n=f&&document.getElementById(f);if(n){n.focus();if(q!=null)try{n.setSelectionRange(q,q)}catch{}}
 $('#main').scrollTop=top?0:st;sync();save()}
// 存不上、文件坏了，在每一页顶上说清楚，直到存好或用户点知道了
const NM={drafts:'草稿',accounts:'账号列表',history:'发过的记录',prefs:'设置'},SV={un:[],br:[],bz:[]},nm=l=>l.map(x=>NM[x.n]).join('、');
const WHY=l=>l.some(x=>x.code==='ENOSPC')?'硬盘满了，先清出一点空间':l.some(x=>['EPERM','EACCES','EBUSY','EROFS'].includes(x.code))?'文件可能被杀毒、同步或备份软件占着':'电脑没让写进去';
const alarm=()=>{const old=SV.bz.filter(x=>x.how==='bak'),nil=SV.bz.filter(x=>x.how!=='bak');const bak=SV.br.filter(x=>x.how==='bak'),no=SV.br.filter(x=>x.how!=='bak');
 return SV.un.length?`<div class="tip bad alarm" role="alert"><span><b>${nm(SV.un)}没存上。</b>${WHY(SV.un)}。一稿会一直自动再存，存好之前先别关软件。</span><button data-a="saveagain">再存一次</button></div>`
 :SV.bz.length?`<div class="tip warn alarm" role="alert"><span><b>${nm(SV.bz)}的文件正被别的软件占着，</b>${old.length?`${nil.length?nm(old):''}先用了上一次的备份，最后改的可能看不到`:''}${old.length&&nil.length?'；':''}${nil.length?`${old.length?nm(nil):''}先空着`:''}。最新那份还在，没有动。等它松开会自动换回来，你现在改的也会留着${nil.some(x=>x.n==='accounts')?'，先别重新登录':''}。</span><button data-a="showlatest">看最新那份</button></div>`
 :SV.br.length?`<div class="tip ${no.length?'bad':'warn'} alarm" role="alert"><span>${bak.length?`<b>${nm(bak)}的文件坏了，</b>已换回上一次存好的那份，最后改的一点可能不在。`:''}${no.length?`<b>${nm(no)}的文件坏了，</b>读不出来，也没有备份能用。坏的那份还留着，没有盖掉${no.some(x=>x.n==='accounts')?'。各平台要重新登录':''}。`:''}</span><button data-a="showbroken">看坏的那份</button><button data-a="alarmok">知道了</button></div>`:''};
// 只换这一条，不重画整页，免得打断正在打的字
const alarmUp=()=>{$('#main>.alarm')?.remove();$('#main').insertAdjacentHTML('afterbegin',alarm());sync()};
const UP={on:false,s:'none'};
const upNav=()=>`<div class="foot">${['has','down','ready'].includes(UP.s)?`<button class="up" data-a="upopen" title="更新到 ${E(UP.version)}">${ic('up')}<span>${UP.s==='down'?`正在下载 ${UP.pct}%`:`更新到 ${E(UP.version)}`}</span></button>`:`<small>${UP.s==='latest'?'已经是最新版':UP.s!=='check'&&UP.msg?E(UP.msg):`版本 ${E(S.ver||'')}`}</small>${UP.on?`<button class="chk" data-a="upcheck" ${UP.s==='check'?'disabled':''}>${UP.s==='check'?'正在检查':'检查更新'}</button>`:''}`}</div>`;
const upBox=()=>`<h2>一稿 ${E(UP.version)}</h2>${UP.notes?`<p class="notes">${E(UP.notes)}</p>`:''}<p>更新时软件会自动重开，登录、草稿和记录都保留。</p>${UP.s==='down'?`<div class="prog"><i style="width:${UP.pct}%"></i></div><p style="margin:10px 0 18px">正在下载 ${UP.pct}%</p>`:''}${UP.msg?`<p style="color:var(--warn)">${E(UP.msg)}</p>`:''}<div class="row"><button class="sec" data-a="upclose">${UP.s==='down'?'后台下载':'以后再说'}</button>${UP.s==='down'?'':`<button class="go" data-a="uprun">${UP.s==='ready'?'重开并更新':'更新'}</button>`}</div>`;
const pack=o=>o&&{path:o.path,name:o.name,kind:o.kind,u:o.u},work=()=>({kind:S.kind,title:S.title,body:S.body,tags:S.tags,media:S.media.map(pack),cover:pack(S.cover)||null,ai:S.ai,over:S.over,exs:S.exs,pm:S.pm,r0:S.r0});
// 两份内容一不一样。只点开看过会留下空的设置，不算改
const tidyUp=v=>Array.isArray(v)?v.map(tidyUp):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,tidyUp(v[k])]).filter(([,x])=>x!==undefined&&x!==null&&x!==''&&!(typeof x==='object'&&!Array.isArray(x)&&!Object.keys(x).length))):v;
const sameWork=(a,b)=>{const f=o=>JSON.stringify(tidyUp(Object.fromEntries(Object.keys(work()).map(k=>[k,o[k]]))));return f(a)===f(b)};
// 这一轮发布的记录。rid 一轮一个，存多少次都只有一条
const anyDone=()=>S.jobs.some(j=>j.s==='done');
const entry=()=>{const {w:_w,id,...w}=S.sent;return{rid:S.run.rid,from:S.sent.id,t:w.title||w.body.slice(0,20),d:S.run.d??=Date.now(),thumb:S.run.thumb,r:S.jobs.map(j=>({k:j.k,acc:j.acc,s:j.s==='done'?'done':'skip'})),w}};
// 这份草稿发过没有：每个发出去的号一项，old 是发完以后内容又改过
function sentOf(d){if(!d?.id)return null;const l=(S.sent?.id===d.id&&anyDone()?[entry()]:[]).concat(S.hist.filter(x=>x.from===d.id&&x.rid!==(S.jobs.length?S.run?.rid:0)));
 const out=[],left=[];for(const x of l){let old;for(const q of x.r)if(q.s==='done'&&!out.some(o=>o.acc===q.acc))out.push({...q,d:x.d,old:old??=!sameWork(d,x.w)})}
 if(!out.length)return null;for(const q of l[0].r)if(q.s!=='done'&&!out.some(o=>one(o.acc)===one(q.acc)))left.push(q);return{out,left,old:out.some(o=>o.old),d:Math.max(...out.map(o=>o.d))}}
// 还没发的：同一个号已经发成了，它的另一行就不算没发
const restOf=x=>x.r.filter(r=>r.s!=='done'&&!(r.acc&&x.r.some(q=>q.s==='done'&&q.k===r.k&&one(q.acc)===one(r.acc))));
const who=l=>l.map(q=>{const a=accs(q.k);return P[q.k].n+(a.length>1?'・'+E(a.find(a=>a.id===q.acc)?.name||'已移除的号'):'')}).join('、');
const sentNote=()=>{const x=sentOf({id:S.id,...work()});return `<div id="sent"${x?' class="tip warn"':' hidden'}>${x?`<span><b>${x.old?'这份发过一次，之后又改过。':'这份已经发过。'}</b>${ago(x.d)} 发到了${who(x.out)}${x.old?'，发出去的是改之前的内容':''}。${x.left.length?`${who(x.left)}还没发，可以接着发。`:x.old?'':'再发一次会重复。'}</span>`:''}</div>`};
// 哪个平台一发出去就记下来，没点收工、关了软件也不会漏
const logJobs=()=>{if(!anyDone()||!S.jobs.every(j=>S.sent?.w[j.id]))return;const k=S.jobs.map(j=>j.s==='done').join();if(k!==S.run.k){S.run.k=k;api.log(entry())}};
// 发出去的草稿收掉。点了「去发布」以后又改过的留着，返回 false
async function clearSent({id,w:_w,...w}){save(1);const d=id&&S.drafts.find(d=>d.id===id);if(!d)return true;if(!sameWork(d,w))return false;
 S.drafts=S.drafts.filter(d=>d.id!==id);await api.delDraft(id);if(S.id===id){clearTimeout(sv);Object.assign(S,blank());last='';api.saveDraft(null,null)}return true}
// 自动存：内容变了才写。空的不留在草稿箱里
let sv,last='';function save(now){clearTimeout(sv);if(!S.ready)return;const f=()=>{save.t=undefined;
 const pf=JSON.stringify([S.on,S.accOn]);if(pf!==save.p){save.p=pf;api.savePrefs({on:S.on,accOn:S.accOn})}
 const w=work(),j=JSON.stringify([w,S.name]);if(j===last)return;last=j;
 if(!full0()){if(S.id){api.delDraft(S.id);S.drafts=S.drafts.filter(d=>d.id!==S.id);S.id=null;api.saveDraft(null,null)}return}
 S.id??=uid();const d={id:S.id,name:S.name,at:Date.now(),...w,thumb:S.media[0]?.tn||''};const i=S.drafts.findIndex(x=>x.id===d.id);i<0?S.drafts.unshift(d):S.drafts[i]=d;api.saveDraft(d,d.id);
 const o=S.media[0];if(o&&!o.gone&&o.tn===undefined){o.tn='';thumb(o).then(t=>{o.tn=t;const e=S.drafts.find(x=>x.id===d.id);if(e&&e.media[0]?.u===o.u){e.thumb=t;api.saveDraft(e)}})}};
 if(now||Date.now()-(save.t??=Date.now())>2000)f();else sv=setTimeout(f,300)}
// 换成另一份作品
function put(d){save(1);Object.assign(S,blank(),d?structuredClone(d):{});S.media.concat(S.cover||[]).forEach(o=>o.u??=uid());S.pi={};S.cur='';S.media.concat(S.cover||[]).forEach(measure);last=d?.id?JSON.stringify([work(),S.name]):'';if(d?.id)api.saveDraft(null,d.id)}
function measure(o){if(!o||o.gone||o.w)return;const v=o.kind==='video',e=document.createElement(v?'video':'img');e[v?'onloadedmetadata':'onload']=()=>{o.w=v?e.videoWidth:e.naturalWidth;o.h=v?e.videoHeight:e.naturalHeight;if(['write','tune'].includes(S.view)&&S.media.concat(S.cover||[]).includes(o)&&!drag)draw()};if(v)e.preload='metadata';e.src=src(o)}
// 照选好的比例裁一份。同一张图、同样的裁法只裁一次
async function crop(o,k,memo){const b=cutBox(o,k);if(!b)return o;const key=[o.u,b.x,b.y,b.w,b.h].join();return memo[key]??=(async()=>{
 const e=new Image;e.crossOrigin='anonymous';e.src=src(o);await e.decode();const s=Math.min(1,8000/Math.max(b.w,b.h)),c=document.createElement('canvas'),png=/\.png$/i.test(o.name);c.width=Math.round(b.w*s);c.height=Math.round(b.h*s);
 const g=c.getContext('2d');if(!png){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}g.imageSmoothingQuality='high';g.drawImage(e,b.x,b.y,b.w,b.h,0,0,c.width,c.height);
 const f=await new Promise(r=>c.toBlob(r,png?'image/png':'image/jpeg',.95));const n=await api.putCrop(o.name.replace(/\.[^.]+$/,'')+(png?'.png':'.jpg'),new Uint8Array(await f.arrayBuffer()));if(!n)throw 0;return n})()}
function go(v){if(v==='publish'&&!S.jobs.length&&sel().length&&ok().length)v='tune';S.view=V[v]?v:'write';draw(1)}
function lite(k){$('#iss').innerHTML=iss(k);$('#ph .tx').outerHTML=ph(k).slice(ph(k).indexOf('<div class="tx">'));$('#same').innerHTML=same(k);$('#sum').textContent=sum();$('#next').disabled=sel().some(bad);$('#b-'+k).innerHTML=mark(k);$('#ct').innerHTML=cnt(len(T(k)),lim(k));$('#cb').innerHTML=cnt(len(B(k)));save()}
const O=()=>S.over[S.cur]??={title:T(S.cur),body:B(S.cur),tags:[...S.tags]};
function add(l){const a=l.filter(o=>o.kind===S.kind);if(!a.length&&l.length)return toast(S.kind==='video'?'这里要放视频，图片请切到「图文」':'这里要放图片，视频请切到「视频」');if(!a.length)return;a.forEach(o=>{o.u=uid();measure(o)});S.media=S.media.concat(a);draw()}
async function thumb(o){return new Promise(r=>{const v=o.kind==='video',e=document.createElement(v?'video':'img'),t=setTimeout(()=>r(''),4000);const cap=()=>{try{const c=document.createElement('canvas'),w=e.videoWidth||e.naturalWidth,h=e.videoHeight||e.naturalHeight,s=Math.max(124/w,164/h);c.width=124;c.height=164;c.getContext('2d').drawImage(e,(124-w*s)/2,(164-h*s)/2,w*s,h*s);clearTimeout(t);r(c.toDataURL('image/jpeg',.8))}catch{clearTimeout(t);r('')}};e.crossOrigin='anonymous';if(v){e.muted=true;e.onloadeddata=()=>{e.currentTime=Math.min(.5,e.duration/2||0)};e.onseeked=cap}else e.onload=cap;e.onerror=()=>{clearTimeout(t);r('')};e.src=src(o)})}
function next(){const n=S.jobs.find(j=>j.s==='ready')||S.jobs.find(j=>!['done','skip','wait'].includes(j.s));if(n)S.job=n.id}
const J=()=>S.jobs.find(j=>j.id===S.job);
const A={
 kind(d){if(S.kind===d.v)return;const old=[S.kind,S.media];S.kind=d.v;S.media=[];draw();if(old[1].length)toast('换了类型，原来的文件先拿掉了',()=>{[S.kind,S.media]=old;draw()})},
 async pickcover(){const[o]=await api.pick('image');if(!o)return;o.u=uid();measure(o);S.cover=o;draw()},delcover(){const o=S.cover;S.cover=null;draw();toast('封面已去掉',()=>{S.cover=o;draw()})},
 ai(d,b){S.ai=!S.ai;b.setAttribute('aria-checked',S.ai);save()},norepost(d,b){const x=X('bili');x.noRepost=!x.noRepost;b.setAttribute('aria-checked',x.noRepost);save()},from(d){X('bili').from=d.v;draw()},
 say(){S.moreOpen=true;draw();const e=$('#x-state');e?.scrollIntoView({block:'center',behavior:'smooth'});e?.focus()},
 samewhen(){const v=X(S.cur).when,l=sel().filter(k=>k!==S.cur&&hasWhen(k)),old=l.map(k=>X(k).when);l.forEach(k=>X(k).when=v);draw();toast(l.map(k=>P[k].n).join('、')+'也设成这个时间了',()=>{l.forEach((k,i)=>X(k).when=old[i]);draw()})},
 see(d){S.pi[S.cur]=Math.max(0,mediaOf(S.cur).findIndex(o=>o.u===d.u));if(!mediaOf(S.cur).some(o=>o.u===d.u))return A.use(d);draw()},
 use(d){const k=S.cur,q=pm(k),x=q.x??=[],i=x.indexOf(d.u);if(i>=0)x.splice(i,1);else{if(chosen(k).length<2)return toast('至少留一张');x.push(d.u)}S.pi[k]=Math.max(0,mediaOf(k).findIndex(o=>o.u===d.u));draw()},
 usev(d){pm(S.cur).v=d.u;draw()},ratio(d){pm(S.cur).r=d.v;draw()},
 useset(d){const t=S.sets.find(x=>x.id===d.id)?.tags||[],L=d.w==='tag'?S.tags:O().tags;t.forEach(x=>L.includes(x)||L.push(x));draw()},
 saveset(){const x={id:uid(),name:S.tags[0].slice(0,12)+(S.tags.length>1?' 等 '+S.tags.length+' 个':''),tags:[...S.tags]};S.sets.push(x);keepSets();draw();toast('存好了，下次点一下就带上')},
 mansets(){$('#dlg').innerHTML=`<div class="box sb"><h2>常用话题</h2>${S.sets.map(x=>`<div class="set" data-id="${x.id}"><input class="sn" value="${E(x.name)}" aria-label="名字" maxlength="20"><input class="st2" value="${E(x.tags.join(' '))}" aria-label="话题，用空格隔开"><button class="txt" data-a="delset" data-id="${x.id}">删除</button></div>`).join('')||'<p>还没有存过</p>'}<div class="row"><button class="go" data-a="closedlg">完成</button></div></div>`;$('#dlg').hidden=false},
 delset(d){const i=S.sets.findIndex(x=>x.id===d.id),x=S.sets.splice(i,1)[0];keepSets();A.mansets();toast('已删除',()=>{S.sets.splice(i,0,x);keepSets();$('#dlg').hidden?draw():A.mansets()})},closedlg(){$('#dlg').hidden=true;draw()},
 fresh(){put(null);api.saveDraft(null,null);go('write');$('#title')?.focus()},
 async opend(d){if(d.id!==S.id){save(1);const x=await api.openDraft(d.id);if(!x)return;put(x)}go('write')},
 copyd(d){save(1);const x=S.drafts.find(x=>x.id===d.id),n={...structuredClone(x),id:uid(),name:dname(x)+' 副本',at:Date.now()};S.drafts.unshift(n);api.saveDraft(n);draw();toast('复制了一份')},
 async deld(d){const mine=S.id===d.id;if(mine)save(1);const x=S.drafts.find(x=>x.id===d.id);if(mine){clearTimeout(sv);Object.assign(S,blank());last='';api.saveDraft(null,null)}S.drafts=S.drafts.filter(y=>y.id!==d.id);await api.delDraft(d.id);draw();toast('已删除',()=>{const y={...x};S.drafts.unshift(y);api.saveDraft(y);draw()})},
 async pick(){add(await api.pick(S.kind))},
 delm(d){const o=S.media.splice(d.i,1)[0];draw();toast('已去掉',()=>{S.media.splice(d.i,0,o);draw()})},
 plat(d,b){S.on[d.k]=!S.on[d.k];b.setAttribute('aria-checked',!!S.on[d.k]);clearTimeout(A.pt);A.pt=setTimeout(()=>S.view==='write'&&draw(),260)},
 acc(d){const l=pickd(d.k).map(a=>a.id),has=l.includes(d.id);if(has&&l.length===1)return toast('至少留一个账号');accs(d.k).forEach(a=>S.accOn[a.id]=l.includes(a.id));S.accOn[d.id]=!has;draw()},
 deltag(d){(d.w==='tag'?S.tags:O().tags).splice(d.i,1);draw()},
 cur(d){S.cur=d.k;draw()},reset(){const k=S.cur,o=S.over[k];delete S.over[k];draw();toast('已改回原稿',()=>{S.over[k]=o;draw()})},
 cut(){const k=S.cur,o=O(),keep={...o};o.tags=o.tags.slice(0,2);let b=[...o.body];while(b.length&&wt(full(k))>P[k].w){b.pop();o.body=b.join('')+'…'}draw();toast('截短了，看看通不通顺',()=>{S.over[k]=keep;draw()})},
 async start(){const live=S.jobs.filter(j=>!['done','skip'].includes(j.s));if(live.length&&!A.sure){A.sure=1;setTimeout(()=>A.sure=0,5000);return toast('上一个作品还有没发完的，再点一次就换成这个')}A.sure=0;
  if(A.busy)return;A.busy=1;const btn=$('#next');btn.disabled=true;btn.textContent='正在准备';let bad0=0;const memo={},cut=async(o,k)=>{try{return await crop(o,k,memo)}catch{bad0++;return o}};
  try{save(1);const run={rid:uid(),thumb:S.media[0].tn||''};thumb(ok()[0]).then(t=>run.thumb=t);const w={},t=[];
  for(const k of sel()){const list=[];if(S.kind==='video')list.push(...mediaOf(k));else for(const o of mediaOf(k))list.push(await cut(o,k)); // 一张一张裁，免得一次占太多内存
   const cv=S.kind==='video'&&COVER[k]&&S.cover&&!S.cover.gone?await cut(S.cover,k):null,ex={...S.exs[k]};if(!hasWhen(k))delete ex.when;if(!hasSay(k))delete ex.state;if(ex.zone==='我到页面里自己选')ex.zone='';
   for(const a of pickd(k)){const id=uid();w[id]={list,title:T(k).trim(),full:full(k),when:ex.when};t.push({id,k,acc:a.id,w:{kind:S.kind,title:T(k).trim(),body:B(k).trim(),text:text(k).trim(),tags:G(k),media:list.map(o=>o.id),cover:cv?.id||'',ex}})}}
  // 上一个没点收工：先记好、收掉它的草稿，再换成这个
  const prev=S.sent;if(anyDone()){S.hist=await api.log(entry());if(prev.id!==S.id)await clearSent(prev)}
  S.sent={id:S.id,...structuredClone(work()),w};S.run=run;S.jobs=await api.start({ordered:S.order.join()!==K.join()},t);S.job=S.jobs[0]?.id;S.view='publish';draw(1);if(bad0)toast('有图片裁不了，先用了原图')}finally{A.busy=0}},
 job(d){S.job=d.id;draw()},wide(){S.wide=!S.wide;draw()},
 async mark(d){const j=J();await api.mark(j.id,d.s);j.s=d.s;next();draw()},
 async retry(){const j=J();j.s='fill';draw();await api.retry(j.id);sync()},
 async front(){if(!await api.front(J().id))toast('窗口已经关了，可以再试一次')},edgeforget(d){api.edgeForget(d.id)},
 outside(){api.outside(J().id)},async music(){if(!await api.music(J().id))toast('没找到音乐框，请在页面里点「选择音乐」')},
 safe(d){const a=S.acc.find(x=>x.id===d.id);api.setSafe(d.id,!a.safe)},
 force(){api.force(J().id)},async when(){toast(await api.when(J().id)?'时间选好了，核对一下，再点页面里的「定时发布」':'没选上。先选好封面，再点一次，或者自己选')},
 async faildiag(d){toast(await api.failDiag(d.id)?'已复制，里面没有账号和登录内容，可以发给开发者':'没有可复制的信息')},
 async diaglogin(){toast(await api.diag('login')?'已复制，里面没有账号和登录内容，可以发给开发者':'没有可复制的信息')},
 async diag(){toast(await api.diag(J().id)?'已复制，里面没有账号和作品内容，可以发给开发者':'没有可复制的信息')},
 copy(d){const j=J(),w=W(j);did.add(j.id+d.w);api.copy(d.w==='t'?(short(j)?shortTitle(w.title):w.title):w.full);draw();toast(d.w==='t'?'标题已复制':'正文和话题已复制')},
 async finish(){if(!S.jobs.length)return;const left=S.jobs.filter(j=>!['done','skip'].includes(j.s)).length;if(left&&!A.f){A.f=1;setTimeout(()=>A.f=0,5000);return toast(`还有 ${left} 个没发，再点一次就收工`)}A.f=0;
  const any=anyDone(),sent=S.sent,x=entry();S.jobs=[];S.job=null;S.hist=await api.finish(x);S.jobs=[];const kept=any&&!await clearSent(sent);
  S.view=any?'history':'write';draw(1);if(!any)toast('作品还在，随时可以再发');else if(kept)toast('发布时你又改过，改的那份还在草稿箱')},
 async again(d){const x=S.hist[d.i],rest=restOf(x),w=structuredClone(x.w);if(!w.exs){w.exs={dy:w.ex||{}};w.r0='orig'}delete w.ex;for(const e of Object.values(w.exs))delete e.when;
  w.media=await api.live(w.media.map(o=>typeof o==='string'?{path:o,kind:w.kind}:o));w.cover=w.cover?(await api.live([w.cover]))[0]:null;put(w);S.name='';
  const lost=[],vague=[];if(rest.length)for(const k of K){const l=rest.filter(r=>r.k===k),a=accs(k);S.on[k]=l.length>0;if(!l.length)continue;
   // 只勾没发成的那几个号。号已经移除的不拿别的号顶替，这个平台先不选；很早的记录没记是哪个号，说一声
   const hit=a.filter(x=>l.some(r=>r.acc===x.id));if(hit.length){a.forEach(x=>S.accOn[x.id]=hit.includes(x));if(l.some(r=>r.acc&&!a.some(x=>x.id===r.acc)))lost.push(k)}
   else if(l.every(r=>!r.acc)){if(a.length>1)vague.push(k)}else{S.on[k]=false;a.forEach(x=>S.accOn[x.id]=false);lost.push(k)}}
  const nm=l=>l.map(k=>P[k].n).join('、');go('write');toast(S.media.some(o=>o.gone)?'有的图片或视频已经不在原来的位置，请重新加':lost.length?`${nm(lost)}有没发成的号已经移除了，要用别的号发，就自己选`:vague.length?`${nm(vague)}当时没记是哪个号，看一下选的号对不对`:rest.length?'已选好没发的平台和账号':'已放回来，改一改再发')},
 login(d){$('#login').hidden=false;if(accs(d.k)[0]?.more){$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>请在弹出的 Edge 窗口里，用要加的那个号扫码。登录好会自动加上，窗口也会关掉。</p><button class="go" data-a="loginfront">显示窗口</button><button class="sec" data-a="logindone">我登录好了</button><button class="txt" data-a="logincancel">取消</button></div><div class="hole"><div class="big">${logo(d.k)}<h2>在专用 Edge 窗口里登录</h2><p>只给这个新号用，不动你平时的 Edge 和别的号。</p></div></div>`;api.show(null);return void api.login(d.k)}$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>登录${P[d.k].n}：在下面的页面里扫码。软件看不到你的密码。</p><button class="sec" data-a="logindone">我登录好了</button><button class="txt" data-a="logincancel">取消</button></div><div class="hole" id="lhole"><p class="empty">页面正在打开</p></div>`;api.login(d.k,d.id).then(sync)},
 async loginfront(){if(!await api.front('login'))toast('窗口还没打开，等几秒再点')},logindone(){api.loginDone()},logincancel(){api.loginCancel();closeLogin()},
 async delacc(d){const h=await api.removeAccount(d.id);if(h){S.hist=h;draw()}},
 // 同一个号选了两行：只留前面那一行
 onesame(){const k=S.cur,l=pickd(k),t=l.filter((a,i)=>l.findIndex(b=>one(b.id)===one(a.id))===i);accs(k).forEach(a=>S.accOn[a.id]=t.includes(a));draw()},about(){api.about()},
 upopen(){$('#up').innerHTML=`<div class="box">${upBox()}</div>`;$('#up').hidden=false;api.show(null)},upclose(){$('#up').hidden=true;sync()},uprun(){api.upRun()},upcheck(){api.upCheck()},
 async saveagain(){save(1);if(!await api.saveAgain())toast('还是没存上')},showbroken(){api.showBroken()},showlatest(){api.showLatest()},alarmok(){SV.br=[];alarmUp()},
 undo(){$('#toast').hidden=true;undo?.()}};
function closeLogin(){$('#login').hidden=true;$('#login').innerHTML='';draw()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go)return go(b.dataset.go);const a=b.dataset.a;if(a)A[a]?.(b.dataset,b)});
document.addEventListener('input',e=>{const i=e.target.id,v=e.target.value;if(i==='title'){S.title=v;$('#ct').innerHTML=cnt(len(v));save()}if(i==='body'){S.body=v;$('#cb').innerHTML=cnt(len(v));save()}if($('#sent'))$('#sent').outerHTML=sentNote();if(i==='otitle'){O().title=v;lite(S.cur)}if(i==='obody'){O().body=v;lite(S.cur)}if(i.startsWith('x-')){const n=i.slice(2),was=X(S.cur).when;X(S.cur)[n]=v;if(e.target.closest('.more'))S.moreOpen=true;lite(S.cur);if(n==='when'&&!was!==!v)draw()}});
const keepSets=()=>api.savePrefs({sets:S.sets});
document.addEventListener('change',e=>{const t=e.target,v=t.value.trim();if(t.dataset.draft){const d=S.drafts.find(x=>x.id===t.dataset.draft);if(!d)return;d.name=v===(d.title||'')?'':v;if(d.id===S.id){S.name=d.name;last=JSON.stringify([work(),S.name])}api.saveDraft(d);draw()}
 else if(t.closest('.set')){const x=S.sets.find(x=>x.id===t.closest('.set').dataset.id);if(!x)return;if(t.className==='sn'){if(v)x.name=v}else{const l=v.split(/[#\s,，]+/).filter(Boolean);if(l.length)x.tags=l}keepSets()}
 else if(t.classList.contains('name'))api.rename(t.dataset.id,t.value)});
const move=(k,to)=>{const o=S.order.filter(x=>x!==k);o.splice(to,0,k);S.order=o;api.savePrefs({order:o});draw()};
document.addEventListener('keydown',e=>{const g=e.target.closest?.('.grip'),f=e.target.closest?.('.fr.mv'),d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(e.key==='Escape'&&!$('#dlg').hidden)return A.closedlg();
 if(g&&d?.[1]){e.preventDefault();const k=g.dataset.k,i=S.order.indexOf(k)+d[1];if(i>=0&&i<S.order.length){move(k,i);document.querySelector(`.grip[data-k=${k}]`)?.focus()}return}
 if(f&&d){e.preventDefault();shift(d[0]*.05,d[1]*.05);return}
 if(e.key!=='Enter'||e.isComposing)return;if(e.target.classList.contains('name')||e.target.closest('.set'))return e.target.blur();if(!['tag','otag'].includes(e.target.id))return;const l=e.target.value.split(/[#\s,，]+/).filter(Boolean),L=e.target.id==='tag'?S.tags:O().tags;if(!l.length)return;l.forEach(t=>L.includes(t)||L.push(t));e.target.value='';draw()});
document.addEventListener('toggle',e=>{if(e.target.classList?.contains('more'))S.moreOpen=e.target.open},true);
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-drag]')){e.preventDefault();api.drag(W(J()).list.map(o=>o.id))}else if(e.target.closest('.grip')){e.dataTransfer.setData('x-k',e.target.closest('.grip').dataset.k);e.dataTransfer.effectAllowed='move';e.dataTransfer.setDragImage(e.target.closest('li'),260,28)}else if(e.target.closest('#ms .mt')){e.dataTransfer.setData('x-u',e.target.closest('.mt').dataset.u);e.dataTransfer.effectAllowed='move'}else if(e.target.closest('.media>div:not(.cvr)')){e.dataTransfer.setData('x-i',e.target.closest('.media>div').dataset.i);e.dataTransfer.effectAllowed='move'}});
const mark0=e=>document.querySelectorAll('.drop').forEach(x=>x!==e&&x.classList.remove('drop'));
document.addEventListener('dragover',e=>{e.preventDefault();const t=e.dataTransfer.types,x=t.includes('x-k')?e.target.closest?.('#plats li'):t.includes('x-u')?e.target.closest?.('#ms .mt'):null;mark0(x);x?.classList.add('drop')});document.addEventListener('dragend',()=>mark0());
// 在预览里拖图，挑要露出来的部分
let drag=null;function shift(dx,dy){const k=S.cur,o=facing(k),b=cutBox(o,k);if(!b)return;const c=n=>Math.max(0,Math.min(1,n)),p=[b.wide?c(b.px+dx):b.px,b.wide?b.py:c(b.py+dy)];(pm(k).p??={})[o.u]=p;$('.fr.mv')?.style.setProperty('--p',`${p[0]*100}% ${p[1]*100}%`);save()}
document.addEventListener('pointerdown',e=>{const f=e.target.closest?.('.fr.mv');if(!f)return;e.preventDefault();f.focus();const b=cutBox(facing(S.cur),S.cur),r=f.getBoundingClientRect(),o=facing(S.cur),z=b.wide?r.height/o.h:r.width/o.w;drag={x:e.clientX,y:e.clientY,ox:o.w*z-r.width,oy:o.h*z-r.height};f.setPointerCapture(e.pointerId)});
document.addEventListener('pointermove',e=>{if(!drag)return;shift(drag.ox>1?(drag.x-e.clientX)/drag.ox:0,drag.oy>1?(drag.y-e.clientY)/drag.oy:0);drag.x=e.clientX;drag.y=e.clientY});for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>{drag=null});
document.addEventListener('drop',async e=>{e.preventDefault();mark0();const dk=e.dataTransfer.getData('x-k'),du=e.dataTransfer.getData('x-u');if(dk){const t=e.target.closest('#plats li');if(t&&t.dataset.k!==dk)move(dk,S.order.indexOf(t.dataset.k));return}
 if(du){const t=e.target.closest('#ms .mt');if(t&&t.dataset.u!==du){const q=pm(S.cur),l=pool(S.cur).map(o=>o.u),to=l.indexOf(t.dataset.u);l.splice(l.indexOf(du),1);l.splice(to,0,du);q.o=l;S.pi[S.cur]=0;draw()}return}
 if(S.view!=='write')return;const i=e.dataTransfer.getData('x-i');if(i!==''){const t=e.target.closest('.media>div:not(.cvr)');if(t){const o=S.media.splice(i,1)[0];S.media.splice(t.dataset.i,0,o);draw()}return}if(e.dataTransfer.files.length)add(await api.addPaths(e.dataTransfer.files))});
api.on('jobs',l=>{if(!S.jobs.length&&!l.length)return;const was=J()?.s;S.jobs=l.map(j=>({...j,clicked:S.jobs.find(x=>x.id===j.id)?.clicked}));if(!S.jobs.length)return;logJobs();if(!J())S.job=l[0].id;const now=J().s;if(was!==now&&now==='done'){toast(P[J().k].n+'已提交');next()}if(S.view==='publish')draw()});
api.on('accounts',l=>{const old=S.acc.map(a=>a.id),q=quiet;quiet=false;S.acc=l;if(!q)l.forEach(a=>{if(old.length+1&&!old.includes(a.id)&&S.ready){S.on[a.k]=true}});if(S.ready&&$('#login').hidden)draw()});
api.on('fails',l=>{S.fails=l;if(S.ready&&S.view==='accounts'&&$('#login').hidden)draw()});
api.on('flush',()=>{try{save(1)}finally{api.flushed()}});
api.on('unsaved',l=>{const was=SV.un.length;SV.un=l;if(!S.ready)return;alarmUp();if(was&&!l.length)toast('已经存上了')});
// 占着的存档松开了，主程序已经合成一份：界面跟着换。这一步中间不能停，不然刚打的字会把换回来的盖掉
let ime=false,late,quiet=false;document.addEventListener('compositionstart',()=>{ime=true});document.addEventListener('compositionend',()=>{ime=false});
async function swap(d){if(!S.ready){(late??=[]).push(d);return}
 const l=d.l,has=n=>l.some(x=>x.n===n),p=d.prefs,twice=l.reduce((a,x)=>a+x.twice,0);SV.bz=d.busy;SV.br=SV.br.concat(l.filter(x=>x.how==='bad').map(x=>({n:x.n,how:x.was})));quiet=has('accounts');S.hist=d.history;
 if(has('prefs')){S.sets=p.sets||[];S.order=[...(p.order||[]).filter(k=>P[k]),...K].filter((k,i,l)=>l.indexOf(k)===i);if(p.on){S.on=p.on;S.accOn=p.accOn||{}}}
 if(has('drafts')){const was=S.id&&JSON.parse(last),dirty=ime||(S.id?JSON.stringify([work(),S.name])!==last:full0()),now=S.id&&d.drafts.find(x=>x.id===S.id),moved=now&&(!sameWork(now,was[0])||(now.name||'')!==(was[1]||''));S.drafts=d.drafts;
  if(!dirty){if(!now||moved){clearTimeout(sv);Object.assign(S,blank());last='';if(d.draft)put(d.draft);if(S.view==='tune')S.view='write'}}
  else if(moved){const c={...now,id:uid(),name:dname(now)+'（原来存的那份）'};S.drafts.unshift(c);api.saveDraft(c)}} // 就这一下又打了字：打的留着，原来那份也留着
 api.saveDraft(null,S.id);while(ime)await new Promise(r=>setTimeout(r,200)); // 拼音打到一半，等打完再重画
 if($('#login').hidden)draw();else alarmUp();
 const ok=l.filter(x=>x.how==='ok');if(ok.length)toast(nm(ok)+'已经换回最新那份'+(twice?`，${twice} 份草稿两边都改过，各留了一份`:''))}
api.on('swap',swap);
api.on('update',d=>{Object.assign(UP,d);if(!$('#up').hidden)$('#up').innerHTML=`<div class="box">${upBox()}</div>`;if(S.ready){$('#nav .foot')?.remove();$('#nav').insertAdjacentHTML('beforeend',upNav())}});
api.on('login',d=>{if(d.hop){closeLogin();S.on[d.k]=true;toast(P[d.k].n+'不认软件里的窗口，发布时会打开专用 Edge 窗口，在那里登录');return}if(d.lost){$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>${d.lost==='closed'?'登录窗口关掉了，这个号还没加上。':d.lost==='edge'?'专用的 Edge 窗口没打开，这个号还没加上。':d.lost==='crash'?P[d.k].n+'的登录页自己崩掉了。':P[d.k].n+'的登录页没打开，检查一下网络'+(d.k==='x'?'，X 可能要开代理':'')+'。'}</p><button class="sec" data-a="login" data-k="${d.k}" data-id="${E(d.id)}">再试一次</button><button class="txt" data-a="logincancel">关闭</button></div><div class="hole"><div class="big">${logo(d.k)}<h2>${d.lost==='closed'?'还没加上':d.lost==='edge'?'窗口没打开':'页面没打开'}</h2></div></div>`;api.show(null);api.pane({x:0,y:0,width:0,height:0});return}if(d.same){const a=S.acc.find(a=>a.id===d.same),b=S.acc.find(a=>a.id===d.id),nm=nameOf(d.same);$('#toast').hidden=true;$('#login').hidden=false;$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>${b?`刚才扫的是${E(nm)}那个号，不是「${E(b.name)}」。「${E(b.name)}」还没登录，换对的号再扫。要是这两行本来就是同一个号，移除一行就好。`:`这个号已经加过了，就是${E(nm)}，没有再加一行。${a&&!a.ok?`${E(nm)}要重新登录的话，点它旁边的「重新登录」。`:'要加别的号，先在手机上换到那个号再扫。'}`}</p><button class="sec" data-a="login" data-k="${d.k}" data-id="${E(d.id||'')}">${b?'再扫一次':'加别的号'}</button><button class="txt" data-a="logincancel">关闭</button></div><div class="hole"><div class="big">${logo(d.k)}<h2>${b?'扫的不是这个号':'这个号加过了'}</h2></div></div>`;api.show(null);api.pane({x:0,y:0,width:0,height:0});return}if(!d.ok){$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>扫码后${P[d.k].n}没留住登录，先别再扫，免得账号被限制。把出错信息发给开发者。</p><button class="sec" data-a="diaglogin">复制出错信息</button><button class="txt" data-a="logincancel">关闭</button></div><div class="hole"><div class="big">${logo(d.k)}<h2>先停一下，别再扫码</h2></div></div>`;api.show(null);api.pane({x:0,y:0,width:0,height:0});return}if(d.history)S.hist=d.history;closeLogin();toast(P[d.k].n+'登录好了')});
api.load().then(d=>{S.acc=d.accounts;S.hist=d.history;S.fails=d.fails;S.ver=d.version;Object.assign(UP,d.update);SV.un=d.unsaved;SV.br=d.broken;SV.bz=d.busy;S.drafts=d.drafts;const p=d.prefs||{};S.sets=p.sets||[];S.order=[...(p.order||[]).filter(k=>P[k]),...K].filter((k,i,l)=>l.indexOf(k)===i);
 if(d.draft)put(d.draft);const o=p.on?p:d.draft?.on?d.draft:null;if(o){S.on=o.on;S.accOn=o.accOn||{}}else d.accounts.forEach(a=>{if(!a.ext)S.on[a.k]=true});S.ready=1;S.view='write';draw(1);late?.forEach(swap)});
}
