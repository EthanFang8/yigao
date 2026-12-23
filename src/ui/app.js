'use strict';
{
const IC={up:'<path d="M12 19V6M6.500 11.500 12 6l5.500 5.500"/>',x:'<path d="M5 5l14 14M19 5 5 19"/>',plus:'<path d="M12 5v14M5 12h14"/>',write:'<path d="M4 20h4L19.5 8.500a2.100 2.100 0 0 0-3-3L5 17z"/><path d="M14.500 7.500l3 3"/>',history:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',accounts:'<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const GL={dy:'<path d="M14 4.500v11"/><path d="M14 4.500c.4 2.600 2 4.200 4.500 4.500"/><circle cx="10.500" cy="15.800" r="3.500"/>',ks:'<rect x="3.500" y="7" width="11.500" height="10.500" rx="3"/><path d="M15 11l5.500-3v8.500L15 13.500"/>',sph:'<rect x="3.500" y="5" width="17" height="14" rx="4"/><path class="s" d="M10.300 9l5 3-5 3z"/>',xhs:'<path d="M12 7c-2-1.700-4.800-2-8-1.800V17c3.200-.2 6 .2 8 1.800 2-1.600 4.800-2 8-1.800V5.200C16.800 5 14 5.300 12 7zM12 7v11.800"/>',tt:'<rect x="4" y="4.500" width="16" height="15" rx="3"/><path d="M7.500 8.500h9M7.500 12h4M7.500 15.500h4"/><rect class="s" x="13.500" y="11.300" width="3.500" height="4.800" rx=".8"/>',x:'<path d="M6 5.500l12 13M18 5.500l-12 13"/>'};
const P={
 dy:{n:'抖音',c:'#4b5bff',d:'#2a2f9e',tl:30,tg:4,img:'发图文'},
 ks:{n:'快手',c:'#ffa03a',d:'#f0620a',noT:1,tg:4,img:'发图集'},
 sph:{n:'视频号',c:'#ffc83d',d:'#f09a00',max:18,tl2:22,img:'发图文'},
 xhs:{n:'小红书',c:'#ff6f86',d:'#e22b4b',tl:20,hand:1,img:'发笔记'},
 tt:{n:'今日头条',c:'#ff7d5c',d:'#d93a2a',noTi:1,tlv:30,img:'发微头条'},
 x:{n:'X',c:'#4fb4ff',d:'#1a72dc',noT:1,w:280,max:4,hand:1,img:'发帖'}};
const K=Object.keys(P),$=s=>document.querySelector(s),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const S={view:'write',kind:'image',title:'',body:'',tags:[],media:[],on:{},accOn:{},over:{},ex:{},cur:'dy',jobs:[],job:null,hist:[],acc:[],fails:[],wide:0,sent:0};
const src=o=>'yigao-media://f/'+o.id;
const m=o=>o.thumb?`<img src="${o.thumb}" alt="">`:o.kind==='video'?`<video src="${src(o)}#t=0.5" muted preload="metadata" draggable="true"></video>`:`<img src="${src(o)}" alt="${E(o.name)}" draggable="true">`;
const accs=k=>S.acc.filter(a=>a.k===k),pickd=k=>{const l=accs(k);const on=l.filter(a=>S.accOn[a.id]);return on.length?on:l.slice(0,1)};
const ext=k=>!!accs(k)[0]?.ext;
const sel=()=>K.filter(k=>S.on[k]&&accs(k).length);
const T=k=>S.over[k]?.title??S.title,B=k=>S.over[k]?.body??S.body,G=k=>(S.over[k]?.tags??S.tags).slice(0,P[k].tg||99);
const noTitle=k=>P[k].noT||(P[k].noTi&&S.kind==='image');
const text=k=>[noTitle(k)?T(k):'',B(k)].filter(Boolean).join('\n');
const full=k=>[text(k),G(k).map(t=>'#'+t).join(' ')].filter(Boolean).join('\n');
const len=s=>[...s].length,wt=s=>[...s].reduce((a,c)=>a+(c.codePointAt()<0x1100?1:2),0);
const lim=k=>noTitle(k)?0:S.kind==='image'?P[k].tl||P[k].tl2:P[k].tl||P[k].tlv;
// 视频号的视频只有短标题：不能带标点，最多 16 个字
const short=k=>k==='sph'&&S.sentMedia?.[0]?.kind==='video',tidy=t=>[...t.replace(/[，。、,;:!?！？；：'"“”‘’()（）[\]{}<>《》\/]/g,' ').replace(/ +/g,' ').trim()].slice(0,16).join('');
const mediaOf=k=>S.media.slice(0,P[k].max||99);
function issues(k){const p=P[k],r=[];
 if(!noTitle(k)&&!T(k).trim())r.push(['bad','还没写标题']);
 if(noTitle(k)&&!full(k).trim())r.push(['bad','还没写文字']);
 if(lim(k)&&len(T(k))>lim(k))r.push(['bad',`标题超了 ${len(T(k))-lim(k)} 个字，最多 ${lim(k)} 个`]);
 if(p.w&&wt(full(k))>p.w)r.push(['bad',`太长了，普通账号大约 140 个汉字，现在约 ${Math.ceil(wt(full(k))/2)} 个`,'cut']);
 if(p.tg&&(S.over[k]?.tags??S.tags).length>p.tg)r.push(['warn',`只能带 ${p.tg} 个话题，会用前 ${p.tg} 个`]);
 if(p.max&&S.kind==='image'&&S.media.length>p.max)r.push(['warn',`最多 ${p.max} 张图，会用前 ${p.max} 张`]);
 if(k==='dy'&&S.ex.when){const d=new Date(S.ex.when)-Date.now();if(!(d>=72e5+6e4&&d<=12096e5))r.push(['bad','定时要选 2 小时后到 14 天内'])}
 return r}
const bad=k=>issues(k).some(i=>i[0]==='bad');
const logo=k=>`<span class="logo" style="background:linear-gradient(160deg,${P[k].c},${P[k].d});--g:${P[k].d}8c" aria-hidden="true"><svg viewBox="0 0 24 24">${GL[k]}</svg></span>`;
let undo;function toast(t,u){undo=u;$('#toast').innerHTML=`<span>${E(t)}</span>${u?'<button data-a="undo">撤销</button>':''}`;$('#toast').hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>$('#toast').hidden=true,4500)}
const steps=n=>`<div class="steps" aria-label="步骤">${[['write','写作品'],['tune','逐个微调'],['publish','去发布']].map(([v,l])=>`<button data-go="${v}" ${v===n?'aria-current="step"':''}>${l}</button>`).join('')}</div>`;
const head=(t,n,x='')=>`<div class="top"><h1>${t}</h1><div class="mini">${x}${steps(n)}</div></div>`;
const cnt=(n,mx)=>`<i class="c ${mx&&n>mx?'over':''}">${n}${mx?' / '+mx:' 字'}</i>`;
const tagBox=(a,id)=>`<div class="tags">${a.map((t,i)=>`<button data-a="deltag" data-i="${i}" data-w="${id}" aria-label="去掉话题 ${E(t)}">#${E(t)}${ic('x')}</button>`).join('')}<input type="text" id="${id}" placeholder="输入后按回车" aria-label="加话题"></div>`;
const ST={wait:'排队中',fill:'正在填写',ready:'等你点发布',verify:'平台要你验证',login:'要登录',fail:'要你看一下',loop:'登录没留住',done:'已提交',skip:'这次不发'};
const ago=t=>{const d=new Date(t),n=new Date(),h=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');const day=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return (day===0?'今天 ':day===1?'昨天 ':`${d.getMonth()+1} 月 ${d.getDate()} 日 `)+h};
const V={
write(){const n=sel();return head('写一次，发到各个平台','write')+`<div class="cols"><div class="stack">
<div class="seg" style="justify-self:start" role="group" aria-label="作品类型"><button data-a="kind" data-v="image" aria-pressed="${S.kind==='image'}">图文</button><button data-a="kind" data-v="video" aria-pressed="${S.kind==='video'}">视频</button></div>
<div class="media" id="drop">${S.media.map((o,i)=>`<div data-i="${i}">${m(o)}${i||S.kind==='video'?'':'<span class="cv">封面</span>'}<button class="x" data-a="delm" data-i="${i}" aria-label="去掉第 ${i+1} 个">${ic('x')}</button></div>`).join('')}${S.kind==='video'&&S.media.length?'':`<button class="add" data-a="pick" style="width:${S.media.length?92:220}px;height:123px;border-radius:16px">${ic('plus')}<span>${S.kind==='video'?'选视频':'加图片'}</span>${S.media.length?'':'<span style="font-weight:400;color:var(--soft)">也可以直接拖进来</span>'}</button>`}</div>
<div class="card edit"><label><span>标题 <i id="ct">${cnt(len(S.title))}</i></span><input class="t" type="text" id="title" value="${E(S.title)}" placeholder="写个标题"></label>
<label><span>正文 <i id="cb">${cnt(len(S.body))}</i></span><textarea id="body" placeholder="想说的话">${E(S.body)}</textarea></label>
<div class="tagrow"><span>话题</span>${tagBox(S.tags,'tag')}</div></div></div>
<div><div class="cap">发到哪里</div><ul class="pl">${K.map(k=>{const l=accs(k);return `<li><div class="row">${logo(k)}<span>${P[k].n}<small>${!l.length?'还没登录':(S.kind==='image'?P[k].img:'发视频')+(ext(k)?accs(k)[0].edge?'，在专用窗口里发':'，在你的浏览器里发':'')}</small></span>${l.length?`<button class="sw" role="switch" aria-checked="${!!S.on[k]}" aria-label="${P[k].n}" data-a="plat" data-k="${k}"></button>`:`<button class="txt" data-a="login" data-k="${k}">登录</button>`}</div>${S.on[k]&&l.length>1?`<div class="acc">${l.map(a=>`<button data-a="acc" data-k="${k}" data-id="${a.id}" aria-pressed="${pickd(k).includes(a)}">${E(a.name)}</button>`).join('')}</div>`:''}</li>`}).join('')}</ul></div></div>
<div class="bar"><p>${!S.media.length?(S.kind==='video'?'先选一个视频':'先加至少一张图片'):n.length?`已选 ${n.length} 个平台`:'先登录并选一个平台'}</p><button class="go" data-go="tune" ${n.length&&S.media.length?'':'disabled'}>下一步</button></div>`},
tune(){const n=sel();if(!n.length||!S.media.length)return V.write();if(!n.includes(S.cur))S.cur=n[0];const k=S.cur,o=S.over[k];
return head('每个平台再看一眼','tune')+`<div class="tabs" role="tablist">${n.map(q=>`<button role="tab" aria-selected="${q===k}" data-a="cur" data-k="${q}">${logo(q)}${P[q].n}<span id="b-${q}">${mark(q)}</span></button>`).join('')}</div>
<div class="cols"><div class="stack"><div id="iss" class="stack" style="gap:8px">${iss(k)}</div>
<div class="card edit"><label><span>${noTitle(k)?'第一行':'标题'} <i id="ct">${cnt(len(T(k)),lim(k))}</i></span><input class="t" type="text" id="otitle" value="${E(T(k))}"></label>
<label><span>正文 <i id="cb">${cnt(len(B(k)))}</i></span><textarea id="obody">${E(B(k))}</textarea></label>
<div class="tagrow"><span>话题</span>${tagBox(o?.tags??S.tags,'otag')}</div></div>${k==='dy'?more():''}
<p class="sub" id="same">${same(k)}</p></div>
<div class="pv"><div class="ph" id="ph">${ph(k)}</div><p>大概的样子，以平台显示为准</p></div></div>
<div class="bar"><p id="sum">${sum()}</p><button class="sec" data-go="write">上一步</button><button class="go" id="next" data-a="start" ${n.some(bad)?'disabled':''}>去发布</button></div>`},
publish(){if(!S.jobs.length)return head('还没有要发布的作品','publish')+`<div class="big"><p>先写好作品、选好平台，再来这里逐个发布。</p><button class="go" data-go="write">去写作品</button></div>`;
const left=S.jobs.filter(j=>!['done','skip'].includes(j.s)).length,d=S.jobs.filter(j=>j.s==='done').length,j=S.jobs.find(j=>j.id===S.job)||S.jobs[0];
return head(left?'逐个看一眼，由你点发布':'这个作品处理完了','publish',`<button class="${left?'txt':'go'}" data-a="finish">${left?'先收工':'写下一个'}</button>`)+`<div class="pub${S.wide?' wide':''}"><div class="jobs">${S.jobs.map(j=>`<button data-a="job" data-id="${j.id}" aria-current="${j.id===S.job}">${logo(j.k)}<span>${P[j.k].n}${accs(j.k).length>1?'・'+E(j.a):''}<span class="st ${j.s}">${stt(j)}</span></span></button>`).join('')}<p class="sub" style="padding:10px 8px">已提交 ${d} / ${S.jobs.length}</p></div>${pane(j)}</div>`},
history(){return `<h1>发过的</h1>${S.hist.length?`<div class="pl" style="margin-bottom:28px">${S.hist.map((x,i)=>`<div class="hist"${i?' style="border-top:.5px solid #1a4a8033"':''}><div class="thumbs"><div>${x.thumb?`<img src="${E(x.thumb)}" alt="">`:''}</div></div><div><h3>${E(x.t||'没写标题')}</h3><p class="sub">${ago(x.d)}</p><div class="chips">${x.r.map(r=>`<span class="st ${r.s}">${P[r.k].n} ${r.s==='done'?'已提交':'没发'}</span>`).join('')}</div></div><button class="txt" data-a="again" data-i="${i}">${x.r.some(r=>r.s!=='done')?'补发没发的':'再用一次'}</button></div>`).join('')}</div>`:'<p class="empty">发完第一个作品，这里就有记录了。</p>'}`},
accounts(){return `<h1>账号</h1><p class="tip">登录在平台自己的页面里完成，由你扫码。登录信息只留在这台电脑，不会上传。</p><ul class="pl">${K.map(k=>`<li><div class="row">${logo(k)}<span><b style="font-weight:600">${P[k].n}</b></span>${ext(k)?'':S.fails.includes('new-'+k)?`<button class="txt" data-a="faildiag" data-id="new-${k}">复制上次出错信息</button>`:''}${ext(k)?`${S.fails.includes('ext-'+k)?`<button class="txt" data-a="faildiag" data-id="ext-${k}">复制上次出错信息</button>`:''}${accs(k)[0].has?'<button class="txt" data-a="edgeforget">清除登录</button>':''}<span class="sub" style="padding-right:4px">${accs(k)[0].edge?'发布时在专用 Edge 窗口登录':'在你电脑的浏览器里登录'}</span>`:`<button class="txt" data-a="login" data-k="${k}">加账号</button>`}</div>${accs(k).filter(a=>!a.ext).map(a=>`<div class="row" style="padding-left:50px"><span style="flex:1"><input class="name" data-id="${a.id}" value="${E(a.name)}" aria-label="账号名字" maxlength="20"><small style="color:${a.ok?'var(--ok)':'var(--bad)'}">${a.ok?'已登录':'要重新登录'}</small></span><span style="flex:0"></span>${!a.ok&&S.fails.includes(a.id)?`<button class="txt" data-a="faildiag" data-id="${a.id}">复制出错信息</button>`:''}${a.ok?'':`<button class="sec" data-a="login" data-k="${k}" data-id="${a.id}">重新登录</button>`}<button class="txt" data-a="delacc" data-id="${a.id}">移除</button></div>`).join('')}</li>`).join('')}</ul><p class="sub" style="padding-bottom:26px">一稿 ${E(S.ver)}，开源软件，GPL-2.0。${upLine()}<button class="txt" data-a="about">版权和来源</button></p>`}};
const SAY=['内容由AI生成','虚构演绎，仅供娱乐','内容含营销推广信息','内容为个人观点或见解','内容为转载信息','无需添加自主声明'];
const opt=(id,none,l)=>`<select id="x-${id}"><option value="">${none}</option>${l.map(v=>`<option ${S.ex[id]===v?'selected':''}>${v}</option>`).join('')}</select>`;
const more=()=>{const n=Object.values(S.ex).filter(Boolean).length;return `<details class="card edit more" ${S.moreOpen?'open':''}><summary>更多选项<small>${n?`填了 ${n} 项`:'声明、位置、热点、定时，不填就跟平台一样'}</small></summary>
<label><span>自主声明</span>${opt('state','我到页面里自己选',SAY)}</label>
<label><span>位置</span><input type="text" id="x-place" value="${E(S.ex.place)}" placeholder="比如 大稻埕码头"></label>
<label><span>关联热点</span><input type="text" id="x-hot" value="${E(S.ex.hot)}" placeholder="输入热点词"></label>
<label><span>谁可以看</span>${opt('who','跟平台一样',['公开','好友可见','仅自己可见'])}</label>
<label><span>定时发布 <i>北京时间，不填就是立即</i></span><input type="datetime-local" id="x-when" value="${E(S.ex.when)}"></label>
<p class="sub">位置和热点要和抖音给出的结果对得上才会选中。音乐要试听，填好后点「选音乐」去挑。</p></details>`};
const stt=j=>j.out&&j.s==='ready'?'在浏览器里发':j.man&&j.s==='ready'?'等你打开':j.s==='ready'&&j.k==='xhs'?'等你粘贴':j.s==='ready'&&j.k==='x'?'等你拖图':ST[j.s];
const mark=k=>{const[c,t]=bad(k)?['#e5394a','要改']:issues(k).length?['#f0a020','留意']:['#22b573','好了'];return `<span class="dot" style="background:${c};display:block" role="img" aria-label="${t}" title="${t}"></span>`};
const iss=k=>issues(k).map(i=>`<div class="tip ${i[0]}">${i[1]}${i[2]?'<button data-a="cut">帮我截短</button>':''}</div>`).join('')||`<div class="tip ok">没有问题，${ext(k)?accs(k)[0].edge?'到时会打开专用 Edge 窗口来填':'到时在你电脑的浏览器里发':'可以直接发'}</div>`;
const same=k=>S.over[k]?'这个平台单独改过。<button class="txt" data-a="reset">改回和原稿一样</button>':'现在和原稿一样，在这里改只影响这个平台。';
const sum=()=>{const b=sel().filter(bad);return b.length?b.map(k=>P[k].n).join('、')+'要先改一下':'全部可以发了'};
const ph=k=>m(S.media[0])+`<div>${noTitle(k)?'':`<b>${E(T(k))}</b>`}${E(text(k))}\n<em>${G(k).map(t=>'#'+E(t)).join(' ')}</em></div>`;
const EG={fill:'正在专用 Edge 窗口里放文件、写文字，先别动那个窗口。',login:'请在弹出的 Edge 窗口里扫码，只扫一次，登录好会接着填。这个窗口是一稿专用的，不动你平时的 Edge。',verify:'平台弹出了验证，请你在 Edge 窗口里自己做完，软件不会代做。',ready:'填好了。到 Edge 窗口里看一眼，没问题就点发表。'};
const say=j=>j.edge&&EG[j.s]&&!j.msg?EG[j.s]:j.man&&j.s==='ready'&&!j.out?`${j.msg||''}${P[j.k].n}在你电脑的浏览器里发。照下面的顺序来。`:j.out&&j.s==='ready'?`${P[j.k].n}已经在你电脑的浏览器里打开。照下面的顺序放好，发完回来点「我发好了」。`:({loop:`扫码后${P[j.k].n}没留住登录，先别再扫，免得账号被限制。可以改用电脑浏览器发，再把出错信息发给开发者。`,wait:'排队中，前面的填好就轮到它。',fill:`正在${P[j.k].n}的页面里放文件、写文字，先别动页面。`,login:'请在下面的页面里扫码登录，登录好会接着填。',verify:'平台弹出了验证，请你自己在页面里做完，软件不会代做。',fail:(j.msg||'没填成')+'。可以再试一次，或者复制文字自己填。',ready:j.k==='xhs'?'小红书对自动发布管得严，要你自己放。照下面的顺序来，放好后在页面里点发布。':j.k==='x'?'把图片或视频拖进页面，再点发帖。':(j.msg||'填好了。看一眼没问题，就在页面里点发布。'),done:'已经提交给平台，能不能通过审核以平台为准。',skip:'这次不发这个平台。'})[j.s];
// 由用户自己放的平台：把要做的事按顺序摆出来。图片和字都在这里拿
const did=new Set;
function guide(j){const k=j.k,l=S.sentMedia.slice(0,P[k].max||99),v=l[0]?.kind==='video',w=v?'视频':'图片',far=j.out||j.man,typed=k==='x'&&j.s==='ready'&&!far,r=[];
 if(j.man)r.push(['open',`<button class="${j.out?'sec':'go'}" data-a="outside">${j.out?'再打开一次':'打开发布页'}</button>`]);
 r.push(['drag',`<span class="grab" draggable="true" data-drag="1" title="按住拖走"><span class="pile">${l.slice(0,3).map(o=>`<span>${m(o)}</span>`).join('')}</span><span><b>按住${w}，拖到${far?'浏览器的页面里':'下面'}</b><small>${l.length>1?`${l.length} 张一起过去`:v?'整个视频一起过去':'松手就放进去'}</small></span></span>`]);
 if(!typed&&!noTitle(k))r.push(['t',`<button class="sec" data-a="copy" data-w="t">${short(k)?'复制短标题':'复制标题'}</button><small>粘贴到标题框</small>`]);
 if(!typed)r.push(['b','<button class="sec" data-a="copy" data-w="b">复制正文</button><small>粘贴到正文框</small>']);
 return `<ol class="guide">${r.map(([n,h],i)=>{const ok=did.has(j.id+n)||n==='open'&&j.out;return `<li class="${ok?'ok':''}"><i>${ok?'✓':i+1}</i>${h}</li>`}).join('')}${typed?'<li class="note"><small>文字已经带好了，不用粘贴</small></li>':''}</ol>`}
function pane(j){const k=j.k,open=!['done','skip','wait'].includes(j.s),help=open&&((P[k].hand||j.out||j.man)&&j.s==='ready'||j.s==='fail'),view=open&&!j.out&&j.s!=='loop'&&!j.man&&!j.edge;
return `<div class="paneb"><div class="strip"><p>${E(say(j))}</p>${k==='dy'&&j.s==='ready'&&!j.out?'<button class="sec" data-a="music">选音乐</button>':''}${['fail','loop'].includes(j.s)||j.man&&j.diag&&open?'<button class="txt" data-a="diag">复制出错信息</button>':''}${!j.out&&(['fail','loop','login'].includes(j.s)||P[k].hand&&j.s==='ready')?`<button class="${j.s==='loop'?'go':'txt'}" data-a="outside">用电脑浏览器发</button>`:''}${j.edge&&open&&j.s!=='fail'?`<button class="${['login','verify','ready'].includes(j.s)?'go':'sec'}" data-a="front">显示窗口</button>`:''}${j.s==='login'&&!j.edge?'<button class="sec" data-a="force">我登录好了</button>':''}${['fail','skip','loop'].includes(j.s)||j.out&&open&&!j.man?`<button class="${j.s==='loop'||j.out?'txt':'sec'}" data-a="retry">${j.out?'回到软件里发':'再试一次'}</button>`:''}${open&&j.s!=='loop'?`<button class="${(P[k].hand||j.out)&&j.s==='ready'||j.clicked?'go':'sec'}" data-a="mark" data-s="done">我发好了</button><button class="txt" data-a="mark" data-s="skip">这次不发</button>${view?`<button class="txt" data-a="wide">${S.wide?'缩小':'放大'}</button>`:''}`:''}</div>${help?guide(j):''}
${view?'<div class="hole" id="hole"><p class="empty">页面正在打开</p></div>':`<div class="hole"><div class="big">${logo(k)}<h2>${j.s==='done'?P[k].n+'已提交':j.s==='wait'?'排队中':j.s==='loop'?'先停一下，别再扫码':open&&j.edge?'在专用 Edge 窗口里':open&&(j.out||j.man)?'在电脑浏览器里发':'这次不发'+P[k].n}</h2></div></div>`}</div>`}
/* ---------- 平台网页放在哪一块 ---------- */
const ro=new ResizeObserver(()=>rect());
function rect(){const h=document.getElementById('lhole')||document.getElementById('hole');const toastUp=false;if(!h||toastUp){api.pane({x:0,y:0,width:0,height:0});return}const r=h.getBoundingClientRect();api.pane({x:r.x,y:r.y,width:r.width,height:r.height})}
function sync(){ro.disconnect();if(!$('#up').hidden)return;const h=document.getElementById('lhole')||document.getElementById('hole');if(h){ro.observe(h);api.show(h.id==='lhole'?'login':S.job)}else api.show(null);rect()}
function draw(top){$('#app').classList.toggle('pubmode',S.view==='publish'&&S.jobs.length>0);$('#nav').innerHTML='<b><span class="logo" style="background:linear-gradient(160deg,#57b4ff,#5a5cf0);--g:#5a5cf08c" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 4 3.500 11l6.500 3 3 6.500zM20 4l-10 10"/></svg></span>一稿</b>'+[['write','写作品'],['history','发过的'],['accounts','账号']].map(([v,l])=>`<button data-go="${v}" title="${l}" ${(v===S.view||(v==='write'&&['tune','publish'].includes(S.view)))?'aria-current="page"':''}>${ic(v)}${l}</button>`).join('')+upNav();
 const a=document.activeElement,f=a?.id,q=f&&a.selectionStart!=null?a.selectionStart:null,st=$('#main').scrollTop;$('#main').innerHTML=V[S.view]();$('#main').classList.toggle('in',!!top);const n=f&&document.getElementById(f);if(n){n.focus();if(q!=null)try{n.setSelectionRange(q,q)}catch{}}
 $('#main').scrollTop=top?0:st;sync();save()}
const UP={on:false,s:'none'};
const upNav=()=>['has','down','ready'].includes(UP.s)?`<button class="up" data-a="upopen" title="有新版 ${E(UP.version)}">${ic('up')}<span>${UP.s==='down'?`正在下载 ${UP.pct}%`:UP.s==='ready'?'新版已下载好':'有新版'}</span></button>`:'';
const upLine=()=>!UP.on?'':UP.s==='has'||UP.s==='ready'||UP.s==='down'?'<button class="txt" data-a="upopen">有新版</button>':UP.s==='check'?'<span style="padding:0 12px">正在检查</span>':`${UP.s==='latest'?'<span style="padding-left:12px">已经是最新版</span>':UP.msg?`<span style="padding-left:12px">${E(UP.msg)}</span>`:''}<button class="txt" data-a="upcheck">检查更新</button>`;
const upBox=()=>`<h2>一稿 ${E(UP.version)}</h2>${UP.notes?`<p class="notes">${E(UP.notes)}</p>`:''}<p>更新时软件会自动重开，登录、草稿和记录都保留。</p>${UP.s==='down'?`<div class="prog"><i style="width:${UP.pct}%"></i></div><p style="margin:10px 0 18px">正在下载 ${UP.pct}%</p>`:''}${UP.msg?`<p style="color:var(--warn)">${E(UP.msg)}</p>`:''}<div class="row"><button class="sec" data-a="upclose">${UP.s==='down'?'后台下载':'以后再说'}</button>${UP.s==='down'?'':`<button class="go" data-a="uprun">${UP.s==='ready'?'重开并更新':'更新'}</button>`}</div>`;
let sv;function save(now){clearTimeout(sv);if(!S.ready)return;const f=()=>api.saveDraft({kind:S.kind,title:S.title,body:S.body,tags:S.tags,media:S.media.map(o=>({path:o.path})),on:S.on,accOn:S.accOn,over:S.over,ex:S.ex});if(now)f();else sv=setTimeout(f,300)}
function go(v){if(v==='publish'&&!S.jobs.length&&sel().length&&S.media.length)v='tune';S.view=V[v]?v:'write';draw(1)}
function lite(k){$('#iss').innerHTML=iss(k);$('#ph').innerHTML=ph(k);$('#same').innerHTML=same(k);$('#sum').textContent=sum();$('#next').disabled=sel().some(bad);$('#b-'+k).innerHTML=mark(k);$('#ct').innerHTML=cnt(len(T(k)),lim(k));$('#cb').innerHTML=cnt(len(B(k)));save()}
const O=()=>S.over[S.cur]??={title:T(S.cur),body:B(S.cur),tags:[...S.tags]};
function add(l){const a=l.filter(o=>o.kind===S.kind);if(!a.length&&l.length)return toast(S.kind==='video'?'这里要放视频，图片请切到「图文」':'这里要放图片，视频请切到「视频」');if(!a.length)return;S.media=S.kind==='video'?a.slice(0,1):S.media.concat(a);draw()}
async function thumb(o){return new Promise(r=>{const v=o.kind==='video',e=document.createElement(v?'video':'img'),t=setTimeout(()=>r(''),4000);const cap=()=>{try{const c=document.createElement('canvas'),w=e.videoWidth||e.naturalWidth,h=e.videoHeight||e.naturalHeight,s=Math.max(124/w,164/h);c.width=124;c.height=164;c.getContext('2d').drawImage(e,(124-w*s)/2,(164-h*s)/2,w*s,h*s);clearTimeout(t);r(c.toDataURL('image/jpeg',.8))}catch{clearTimeout(t);r('')}};e.crossOrigin='anonymous';if(v){e.muted=true;e.onloadeddata=()=>{e.currentTime=Math.min(.5,e.duration/2||0)};e.onseeked=cap}else e.onload=cap;e.onerror=()=>{clearTimeout(t);r('')};e.src=src(o)})}
function next(){const n=S.jobs.find(j=>j.s==='ready')||S.jobs.find(j=>!['done','skip','wait'].includes(j.s));if(n)S.job=n.id}
const J=()=>S.jobs.find(j=>j.id===S.job);
const A={
 kind(d){if(S.kind===d.v)return;const old=[S.kind,S.media];S.kind=d.v;S.media=[];draw();if(old[1].length)toast('换了类型，原来的文件先拿掉了',()=>{[S.kind,S.media]=old;draw()})},
 async pick(){add(await api.pick(S.kind))},
 delm(d){const o=S.media.splice(d.i,1)[0];draw();toast('已去掉',()=>{S.media.splice(d.i,0,o);draw()})},
 plat(d,b){S.on[d.k]=!S.on[d.k];b.setAttribute('aria-checked',!!S.on[d.k]);clearTimeout(A.pt);A.pt=setTimeout(()=>S.view==='write'&&draw(),260)},
 acc(d){const l=pickd(d.k).map(a=>a.id),has=l.includes(d.id);if(has&&l.length===1)return toast('至少留一个账号');accs(d.k).forEach(a=>S.accOn[a.id]=l.includes(a.id));S.accOn[d.id]=!has;draw()},
 deltag(d){(d.w==='tag'?S.tags:O().tags).splice(d.i,1);draw()},
 cur(d){S.cur=d.k;draw()},reset(){const k=S.cur,o=S.over[k];delete S.over[k];draw();toast('已改回原稿',()=>{S.over[k]=o;draw()})},
 cut(){const k=S.cur,o=O(),keep={...o};o.tags=o.tags.slice(0,2);let b=[...o.body];while(b.length&&wt(full(k))>P[k].w){b.pop();o.body=b.join('')+'…'}draw();toast('截短了，看看通不通顺',()=>{S.over[k]=keep;draw()})},
 async start(){const live=S.jobs.filter(j=>!['done','skip'].includes(j.s));if(live.length&&!A.sure){A.sure=1;setTimeout(()=>A.sure=0,5000);return toast('上一个作品还有没发完的，再点一次就换成这个')}A.sure=0;
  S.sentMedia=S.media;S.thumb='';thumb(S.media[0]).then(t=>S.thumb=t);
  const t=sel().flatMap(k=>pickd(k).map(a=>({k,acc:a.id,w:{kind:S.kind,title:T(k).trim(),body:B(k).trim(),text:text(k).trim(),tags:G(k),media:mediaOf(k).map(o=>o.id),...(k==='dy'?{ex:{...S.ex}}:{})}})));
  S.jobs=await api.start({},t);S.job=S.jobs[0]?.id;S.view='publish';draw(1)},
 job(d){S.job=d.id;draw()},wide(){S.wide=!S.wide;draw()},
 async mark(d){const j=J();await api.mark(j.id,d.s);j.s=d.s;next();draw()},
 async retry(){const j=J();j.s='fill';draw();await api.retry(j.id);sync()},
 async front(){if(!await api.front(J().id))toast('窗口已经关了，可以再试一次')},edgeforget(){api.edgeForget()},
 outside(){api.outside(J().id)},async music(){if(!await api.music(J().id))toast('没找到音乐框，请在页面里点「选择音乐」')},
 force(){api.force(J().id)},
 async faildiag(d){toast(await api.failDiag(d.id)?'已复制，里面没有账号和登录内容，可以发给开发者':'没有可复制的信息')},
 async diaglogin(){toast(await api.diag('login')?'已复制，里面没有账号和登录内容，可以发给开发者':'没有可复制的信息')},
 async diag(){toast(await api.diag(J().id)?'已复制，里面没有账号和作品内容，可以发给开发者':'没有可复制的信息')},
 copy(d){const k=J().k;did.add(J().id+d.w);api.copy(d.w==='t'?(short(k)?tidy(T(k)):T(k)):full(k));draw();toast(d.w==='t'?'标题已复制':'正文和话题已复制')},
 async finish(){const left=S.jobs.filter(j=>!['done','skip'].includes(j.s)).length;if(left&&!A.f){A.f=1;setTimeout(()=>A.f=0,5000);return toast(`还有 ${left} 个没发，再点一次就收工`)}A.f=0;
  const r=S.jobs.map(j=>({k:j.k,acc:j.acc,s:j.s==='done'?'done':'skip'})),any=r.some(x=>x.s==='done');
  S.hist=await api.finish({t:S.title||S.body.slice(0,20),d:Date.now(),thumb:S.thumb,r,w:{kind:S.kind,title:S.title,body:S.body,tags:S.tags,over:S.over,ex:S.ex,media:S.sentMedia.map(o=>o.path)}});S.jobs=[];S.job=null;
  if(any){S.title=S.body='';S.tags=[];S.media=[];S.over={};S.ex={}}S.view=any?'history':'write';draw(1);if(!any)toast('作品还在，随时可以再发')},
 async again(d){const x=S.hist[d.i],rest=x.r.filter(r=>r.s!=='done');Object.assign(S,{kind:x.w.kind,title:x.w.title,body:x.w.body,tags:[...x.w.tags],over:structuredClone(x.w.over),ex:{...x.w.ex,when:''}});S.media=await api.addPaths2(x.w.media);if(rest.length)K.forEach(k=>S.on[k]=rest.some(r=>r.k===k));go('write');toast(S.media.length<x.w.media.length?'有的图片或视频已经不在原来的位置，请重新加':rest.length?'已选好没发的平台':'已放回来，改一改再发')},
 login(d){$('#login').hidden=false;$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>登录${P[d.k].n}：在下面的页面里扫码。软件看不到你的密码。</p><button class="sec" data-a="logindone">我登录好了</button><button class="txt" data-a="logincancel">取消</button></div><div class="hole" id="lhole"><p class="empty">页面正在打开</p></div>`;api.login(d.k,d.id).then(sync)},
 logindone(){api.loginDone()},logincancel(){api.loginCancel();closeLogin()},
 async delacc(d){await api.removeAccount(d.id)},about(){api.about()},
 upopen(){$('#up').innerHTML=`<div class="box">${upBox()}</div>`;$('#up').hidden=false;api.show(null)},upclose(){$('#up').hidden=true;sync()},uprun(){api.upRun()},upcheck(){api.upCheck()},
 undo(){$('#toast').hidden=true;undo?.()}};
function closeLogin(){$('#login').hidden=true;$('#login').innerHTML='';draw()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go)return go(b.dataset.go);const a=b.dataset.a;if(a)A[a]?.(b.dataset,b)});
document.addEventListener('input',e=>{const i=e.target.id,v=e.target.value;if(i==='title'){S.title=v;$('#ct').innerHTML=cnt(len(v));save()}if(i==='body'){S.body=v;$('#cb').innerHTML=cnt(len(v));save()}if(i==='otitle'){O().title=v;lite(S.cur)}if(i==='obody'){O().body=v;lite(S.cur)}if(i.startsWith('x-')){S.ex[i.slice(2)]=v;lite(S.cur)}});
document.addEventListener('change',e=>{if(e.target.classList.contains('name'))api.rename(e.target.dataset.id,e.target.value)});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;if(e.target.classList.contains('name'))return e.target.blur();if(!['tag','otag'].includes(e.target.id))return;const l=e.target.value.split(/[#\s,，]+/).filter(Boolean),L=e.target.id==='tag'?S.tags:O().tags;if(!l.length)return;l.forEach(t=>L.includes(t)||L.push(t));e.target.value='';draw()});
document.addEventListener('toggle',e=>{if(e.target.classList?.contains('more'))S.moreOpen=e.target.open},true);
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-drag]')){e.preventDefault();api.drag(S.sentMedia.slice(0,P[J().k].max||99).map(o=>o.id))}else if(e.target.closest('.media>div')){e.dataTransfer.setData('x-i',e.target.closest('.media>div').dataset.i);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',async e=>{e.preventDefault();if(S.view!=='write')return;const i=e.dataTransfer.getData('x-i');if(i!==''){const t=e.target.closest('.media>div');if(t){const o=S.media.splice(i,1)[0];S.media.splice(t.dataset.i,0,o);draw()}return}if(e.dataTransfer.files.length)add(await api.addPaths(e.dataTransfer.files))});
api.on('jobs',l=>{if(!S.jobs.length&&!l.length)return;const was=J()?.s;S.jobs=l.map(j=>({...j,clicked:S.jobs.find(x=>x.id===j.id)?.clicked}));if(!S.jobs.length)return;if(!J())S.job=l[0].id;const now=J().s;if(was!==now&&now==='done'){toast(P[J().k].n+'已提交');next()}if(S.view==='publish')draw()});
api.on('accounts',l=>{const old=S.acc.map(a=>a.id);S.acc=l;l.forEach(a=>{if(old.length+1&&!old.includes(a.id)&&S.ready){S.on[a.k]=true}});if(S.ready&&$('#login').hidden)draw()});
api.on('fails',l=>{S.fails=l;if(S.ready&&S.view==='accounts'&&$('#login').hidden)draw()});
api.on('flush',()=>save(1));
api.on('update',d=>{Object.assign(UP,d);if(!$('#up').hidden)$('#up').innerHTML=`<div class="box">${upBox()}</div>`;if($('#login').hidden&&S.ready){if(S.view==='accounts')draw();else{const o=$('#nav .up');const t=document.createElement('div');t.innerHTML=upNav();o?.remove();if(t.firstChild)$('#nav').append(t.firstChild)}}});
api.on('login',d=>{if(!d.ok){$('#login').innerHTML=`<div class="strip">${logo(d.k)}<p>扫码后${P[d.k].n}没留住登录，先别再扫，免得账号被限制。把出错信息发给开发者。</p><button class="sec" data-a="diaglogin">复制出错信息</button><button class="txt" data-a="logincancel">关闭</button></div><div class="hole"><div class="big">${logo(d.k)}<h2>先停一下，别再扫码</h2></div></div>`;api.show(null);api.pane({x:0,y:0,width:0,height:0});return}closeLogin();toast(P[d.k].n+'登录好了')});
api.load().then(d=>{S.acc=d.accounts;S.hist=d.history;S.fails=d.fails;S.ver=d.version;Object.assign(UP,d.update);S.sentMedia=[];if(d.draft)Object.assign(S,d.draft);else d.accounts.forEach(a=>{if(!a.ext)S.on[a.k]=true});S.media=S.media.filter(o=>o.id&&o.kind===S.kind);S.ready=1;S.view='write';draw(1)});
}
