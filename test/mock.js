'use strict';
// 模拟各平台发布页的本机网页，只用来测试，不进安装包
const http = require('http');
const posted = [];
const js = {
 dy: k => `const b=document.body;b.innerHTML='<div class="semi-tabs semi-tabs-top"></div><div id="t"><div><div>发布视频</div><div id="im">发布图文</div></div></div><div id="u"></div><div id="f"></div>';
  const up=a=>{u.innerHTML=a;u.firstChild.onchange=e=>{self.files=[...e.target.files].map(f=>f.name);history.pushState({},'','/dy/creator-micro/content/post/x');setTimeout(form,900)}};
  up('<input type=file name="upload-btn" accept="video/mp4" style="display:none">');im.onclick=()=>up('<input type=file multiple accept="image/png,image/jpeg" style="display:none">');
  function form(){f.innerHTML='<input class="semi-input" placeholder="添加作品标题" style="width:400px"><div class="zone-container editor-kit-container" contenteditable="true" style="border:1px solid;min-height:90px;white-space:pre-wrap">上次没清掉的旧草稿</div><button id=go>发布</button>';go.onclick=()=>send(document.querySelector('.semi-input').value,document.querySelector('.zone-container').innerText,'/dy/creator-micro/content/manage')}`,
 ks: k => `document.body.innerHTML='<div role=tablist><div id=rc-tabs-0-tab-1>上传视频</div><div id=rc-tabs-0-tab-2>上传图文</div></div><div id=joyride-wrapper><input type=file accept="video/*" style="display:none"></div><div id=f></div><div id=captcha_container style="position:fixed;inset:40px;background:#fff;border:2px solid red">请完成安全验证 <button id=cap onclick="this.parentNode.remove()">完成</button></div>';
  const w=document.getElementById('joyride-wrapper');const h=()=>w.firstChild.onchange=e=>{self.files=[...e.target.files].map(f=>f.name);setTimeout(()=>{f.innerHTML='<div id="work-description-edit" contenteditable=true style="border:1px solid;min-height:90px"></div><div><button id=go>发布</button></div>';go.onclick=()=>send('',document.getElementById('work-description-edit').innerText,'/ks/article/manage/video')},700)};h();
  document.getElementById('rc-tabs-0-tab-2').onclick=()=>{w.innerHTML='<input type=file multiple accept="image/*" style="display:none">';h()}`,
 sph: k => `class W extends HTMLElement{};customElements.define('wujie-app',W);const a=document.createElement('wujie-app');a.className='wujie_iframe';document.body.append(a);const r=a.attachShadow({mode:'open'});setTimeout(()=>{r.innerHTML='<input type=file ${k==='image'?'multiple accept="image/*"':'accept="video/mp4"'} style="display:none"><div class="post-desc-box"><div class="input-editor" contenteditable style="border:1px solid;min-height:90px"></div></div><input placeholder="${k==='image'?'填写标题, 22个字符内':'填写短标题有机会获得更多流量'}" style="width:400px"><button>发表</button>';r.querySelector('input').onchange=e=>self.files=[...e.target.files].map(f=>f.name);r.querySelector('button').onclick=()=>send(r.querySelectorAll('input')[1].value,r.querySelector('.input-editor').innerText,'/sph/platform/post/list')},1200)`,
 tt: k => k==='image'?`document.body.innerHTML='<div class=ProseMirror contenteditable=true style="border:1px solid;min-height:90px"></div><button id=pic class="syl-toolbar-button">图片</button><div id=d></div><button id=go class="publish-content">发布</button>';pic.onclick=()=>{d.innerHTML='<input type=file multiple accept="image/*" style="display:none"><button data-e2e="imageUploadConfirm-btn" disabled>确定</button>';d.firstChild.onchange=e=>{self.files=[...e.target.files].map(f=>f.name);setTimeout(()=>d.lastChild.disabled=false,900)};d.lastChild.onclick=()=>{self.ok=1;d.innerHTML=''}};go.onclick=()=>send(self.ok?'图片已确认':'',document.querySelector('.ProseMirror').innerText,'/tt/profile_v4/weitoutiao')`
  :`document.body.innerHTML='<div class=byte-upload><input type=file accept="video/*" style="display:none"></div><div id=f></div>';document.querySelector('input').onchange=e=>{self.files=[...e.target.files].map(f=>f.name);f.innerHTML='<input placeholder="请输入 0～30 个字符" style="width:300px"><button id=go>发布</button>';go.onclick=()=>send(f.querySelector('input').value,'','/tt/profile_v4/manage/content/all')}`,
 xhs: () => `document.body.innerHTML='<h2>把图片拖到这里</h2>'`, x: () => `document.body.innerHTML='<textarea style="width:400px;height:160px"></textarea>';document.querySelector('textarea').value=new URLSearchParams(location.search).get('text')`
};
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), [, k, ...rest] = u.pathname.split('/'), path = rest.join('/');
  if (k === 'posted') { let b = ''; q.on('data', c => b += c); q.on('end', () => { posted.push(JSON.parse(b)); s.end('ok'); }); return; }
  s.setHeader('content-type', 'text/html; charset=utf-8');
  if (path === 'login') { s.setHeader('content-type', 'text/html; charset=utf-8'); return s.end(`<h2>登录 ${k}</h2><button id=ok style="width:200px;height:60px" onclick="document.cookie='${{ xhs: 'galaxy_creator_session_id', x: 'auth_token', ks: 'userId' }[k] || 'sessionid'}_${k}=1;path=/';location='/${k}/home'">扫码</button>`); }
  if (!js[k]) { s.statusCode = 404; return s.end('404'); }
  const inn = (q.headers.cookie || '').includes(`_${k}=1`);
  if (path === 'auth') { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ errCode: inn ? 0 : 300330 })); }
  if (!inn && !/manage|home/.test(path)) { s.statusCode = 302; s.setHeader('location', `/${k}/login`); return s.end(); }
  if (/manage|home|list|weitoutiao$/.test(path)) return s.end(inn ? '<h2>作品列表</h2>' : `<script>location='/${k}/login'</script>`);
  s.end(`<body style="font:16px sans-serif"><script>function send(t,b,to){fetch('/posted',{method:'POST',body:JSON.stringify({k:'${k}',t,b,files:self.files||[]})}).then(()=>setTimeout(()=>location=to,500))}\n${js[k](u.searchParams.get('kind'))}</script>`);
});
module.exports = { srv, posted };
