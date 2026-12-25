'use strict';
{
/* 视频号短标题。平台的提示是：符号仅支持书名号、引号、冒号、加号、问号、百分号、摄氏度，逗号可用空格代替；6 到 16 个字。
   自动填和「复制短标题」都用这一份，免得两边不一样。英文的直引号没把握，也换成空格 */
const shortTitle=t=>[...String(t||'').replace(/[^\p{L}\p{N}\p{M}《》“”‘’:：+＋?？%％℃°]+/gu,' ').trim()].slice(0,16).join('').trim();
if(typeof module==='object')module.exports=shortTitle;else self.shortTitle=shortTitle;
}
