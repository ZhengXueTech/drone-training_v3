/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* 2026-12-04 回報問題（老師：學生遇到狀況不用描述「怪怪的」）
   · 載入這支就開始記最近 30 筆錯誤（頁面錯誤、未處理的 Promise、console.error）。
   · openReport()：問一句「發生什麼事」→ 下載一個 .html 回報檔（截圖＋版本＋裝置＋搖桿＋設定＋錯誤），直接用瀏覽器打開就看得懂。
   · 不收：班級代碼、姓名、雲端網址等個人資料（設定只挑白名單）。 */
import { VERSION_LABEL } from './version.js';
const ERRS=[];
function pushErr(kind,msg){ ERRS.push({t:new Date().toLocaleTimeString('zh-TW',{hour12:false}),kind,msg:String(msg||'').slice(0,400)}); if(ERRS.length>30)ERRS.shift(); }
if(!globalThis.__ndErrHook){ globalThis.__ndErrHook=1;
  addEventListener('error',e=>pushErr('錯誤',(e.message||e.error)+(e.filename?' @ '+e.filename.split('/').pop()+':'+e.lineno:'')));
  addEventListener('unhandledrejection',e=>pushErr('Promise',e.reason?.stack||e.reason));
  const ce=console.error.bind(console); console.error=(...a)=>{ try{ pushErr('console',a.map(x=>x?.stack||x).join(' ')); }catch{} ce(...a); };
}
const SET_KEYS=['nd.settings.camLock','nd.settings.armMode','nd.settings.soccerGfx','nd.settings.strikerRibbon','nd.settings.idleHome','nd.settings.comfort','nd.settings.goalStyle','nd.settings.goalColor','nd3.theme','nd.hand'];
function shot(){ return new Promise(res=>{
  const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  if(!c){ res(''); return; }
  requestAnimationFrame(()=>{ try{ // 跟遊戲同一幀拿，畫面還沒清掉
    const w=Math.min(960,c.width), h=Math.round(c.height*w/c.width), t=document.createElement('canvas'); t.width=w; t.height=h;
    t.getContext('2d').drawImage(c,0,0,w,h); res(t.toDataURL('image/jpeg',0.72)); }catch{ res(''); } });
}); }
function info(){
  const pads=[]; try{ for(const p of navigator.getGamepads?.()||[]){ if(p)pads.push(`${p.id}｜mapping=${p.mapping||'無'}｜軸 ${p.axes.length}｜鈕 ${p.buttons.length}`); } }catch{}
  const set={}; for(const k of SET_KEYS){ try{ const v=localStorage.getItem(k); if(v!=null)set[k]=v; }catch{} }
  let prof=0; try{ prof=Object.keys(JSON.parse(localStorage.getItem('nd.settings.gpProfiles')||'{}')||{}).length; }catch{}
  return {版本:VERSION_LABEL, 時間:new Date().toLocaleString('zh-TW',{hour12:false}), 網址:location.pathname.split('/').slice(-2).join('/')+location.search,
    瀏覽器:navigator.userAgent, 螢幕:`${innerWidth}×${innerHeight}（倍率 ${devicePixelRatio}）`, 觸控:(navigator.maxTouchPoints||0)+' 點',
    搖桿:pads.length?pads:['沒有偵測到'], 自訂搖桿設定:prof+' 支', 設定:set};
}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function buildHtml(desc,img,inf){
  const rows=Object.entries(inf).map(([k,v])=>`<tr><th>${k}</th><td>${Array.isArray(v)?v.map(esc).join('<br>'):typeof v==='object'?esc(JSON.stringify(v,null,1)):esc(v)}</td></tr>`).join('');
  const errs=ERRS.length?ERRS.map(e=>`<li><b>${e.t} ${e.kind}</b> ${esc(e.msg)}</li>`).join(''):'<li>沒有記到錯誤</li>';
  return `<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>NEWDRONE 問題回報 ${esc(inf.時間)}</title>
<style>body{font:15px/1.6 system-ui,"Microsoft JhengHei",sans-serif;max-width:980px;margin:20px auto;padding:0 16px;color:#132}th{text-align:left;vertical-align:top;padding:4px 10px 4px 0;white-space:nowrap}td{padding:4px 0;word-break:break-all}img{max-width:100%;border:1px solid #ccc;border-radius:8px}.d{background:#fff6dc;padding:10px 14px;border-radius:8px;white-space:pre-wrap}</style>
<h1>NEWDRONE 問題回報</h1><h2>發生什麼事</h2><div class="d">${esc(desc||'（沒有填）')}</div>
<h2>當時畫面</h2>${img?`<img src="${img}" alt="截圖">`:'<p>（沒有截到圖）</p>'}
<h2>裝置與設定</h2><table>${rows}</table><h2>最近的錯誤（最多 30 筆）</h2><ol>${errs}</ol></html>`;
}
export async function openReport(){
  const img=await shot();
  const old=document.getElementById('nd-rep'); if(old)old.remove();
  const bg=document.createElement('div'); bg.id='nd-rep';
  bg.style.cssText='position:fixed;inset:0;z-index:95;background:rgba(2,6,12,.8);display:flex;align-items:center;justify-content:center;font:15px/1.6 system-ui,"Microsoft JhengHei",sans-serif';
  bg.innerHTML=`<div style="background:#0B1B33;color:#F2F6FB;border:1px solid #35507A;border-radius:16px;padding:20px 22px;width:min(520px,92vw)">
    <h2 style="margin:0 0 6px;font-size:20px">🐞 回報問題</h2>
    <p id="nd-rep-how" style="margin:0 0 10px;color:#B4C3D8;font-size:14px">會存成一個網頁檔（含現在的畫面、版本、裝置和搖桿資訊、最近的錯誤），把檔案傳給老師就好。不含姓名和班級代碼。</p>
    <textarea id="nd-rep-t" rows="4" placeholder="發生什麼事？例如：按 Y 不會換視角、進球沒有算分" style="width:100%;box-sizing:border-box;font:inherit;border-radius:10px;border:1px solid #35507A;background:#132A4D;color:#F2F6FB;padding:8px"></textarea>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">
      <button id="nd-rep-x" style="font:inherit;padding:10px 18px;border-radius:10px;border:1px solid #35507A;background:none;color:#F2F6FB;cursor:pointer">取消</button>
      <button id="nd-rep-send" style="display:none;font:inherit;font-weight:700;padding:10px 18px;border-radius:10px;border:0;background:#34D3A6;color:#06231B;cursor:pointer">📨 傳給老師</button>
      <button id="nd-rep-go" style="font:inherit;font-weight:700;padding:10px 18px;border-radius:10px;border:0;background:#34D3A6;color:#06231B;cursor:pointer">存成回報檔</button></div>
    <p id="nd-rep-msg" style="margin:8px 0 0;color:#FFC85C;font-size:14px"></p></div>`;
  document.body.appendChild(bg);
  const t=bg.querySelector('#nd-rep-t'); setTimeout(()=>t.focus(),30);
  const stop=e=>e.stopPropagation(); bg.addEventListener('keydown',stop,true);   // 打字時不觸發關卡快捷鍵
  bg.querySelector('#nd-rep-x').onclick=()=>bg.remove();
  // 手把：A＝存成回報檔、B＝取消／關閉（這個視窗開著時，選單導航會停下來，所以自己讀）
  let prev=null; const poll=()=>{ if(!bg.isConnected)return; let gp=null; try{ gp=[...(navigator.getGamepads?.()||[])].find(Boolean); }catch{}
    if(gp){ const a=!!gp.buttons[0]?.pressed, b=!!gp.buttons[1]?.pressed;
      if(prev){ if(a&&!prev.a)bg.querySelector(sendOn?'#nd-rep-send':'#nd-rep-go').click(); if(b&&!prev.b)bg.querySelector('#nd-rep-x').click(); }
      prev={a,b}; }
    requestAnimationFrame(poll); }; requestAnimationFrame(poll);
  /* v3.1（2026-12-06）傳給老師：有網路、這台連著新版班級（有老師代碼）→ 送到中心（中心存一份，再抄一份到該班老師的老師表「問題回報」頁）。
     沒有班級的電腦（直接開 GitHub、舊方式老師）只能下載回報檔。
     送中心的那份不含班級座號；給老師那份才附班級＋座號（老師要知道是誰）。送不出去就自動改成下載檔案。 */
  let sendOn=false;
  const hint=()=>{ const h=bg.querySelector('#nd-rep-how');
    h.innerHTML=(sendOn?'按「📨 傳給老師」直接送出（含現在的畫面、版本、裝置和搖桿資訊、最近的錯誤）；沒網路就按「存成回報檔」，把檔案傳給老師。不含姓名。'
      :'會存成一個網頁檔（含現在的畫面、版本、裝置和搖桿資訊、最近的錯誤），把檔案傳給老師就好。不含姓名和班級代碼。')
      +'<br>🎮 手把：A＝'+(sendOn?'傳給老師':'存檔')+'、B＝關閉。'; };
  hint();
  (async()=>{ try{ if(navigator.onLine===false)return; const api=await import('./cloud-api.js'); await api.cloudInit();
    const ci=api.classInfo&&api.classInfo();   // 只有新版班級（掃過老師的班級 QR／輸入過老師代碼）才送得到老師那裡
    if(!api.centerUrl()||api.localMode()||!ci||!ci.v3||!ci.code||!bg.isConnected)return;
    sendOn=true; bg.querySelector('#nd-rep-send').style.display=''; const g=bg.querySelector('#nd-rep-go'); g.style.background='none'; g.style.color='#F2F6FB'; g.style.border='1px solid #35507A'; g.style.fontWeight='400'; hint(); }catch{} })();
  const download=()=>{
    const html=buildHtml(t.value.trim(),img,info()), d=new Date(), p=n=>String(n).padStart(2,'0');
    const name=`NEWDRONE_問題回報_${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.html`;
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([html],{type:'text/html'})); a.download=name; document.body.appendChild(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },4000);
    bg.querySelector('#nd-rep-msg').textContent='已存成「'+name+'」（在下載資料夾）。可以關掉這個視窗了。';
    bg.querySelector('#nd-rep-x').textContent='關閉';
    return name;
  };
  bg.querySelector('#nd-rep-go').onclick=()=>download();
  bg.querySelector('#nd-rep-send').onclick=async()=>{
    const btn=bg.querySelector('#nd-rep-send'), msg=bg.querySelector('#nd-rep-msg'); if(btn.disabled)return;
    btn.disabled=true; msg.textContent='傳送中…（第一次可能要等 10～30 秒）';
    const inf=info(), desc=t.value.trim();
    let who=null; try{ const cs=await import('../data/cloud-sync.js'); const a=cs.auth&&cs.auth(); if(a&&a.classId)who={cls:String(a.classId),seat:String(a.seat??'')}; }catch{}
    let r; try{ const api=await import('./cloud-api.js');
      r=await api.centerPost({action:'report',desc,ver:inf.版本,page:inf.網址,when:inf.時間,device:inf.瀏覽器,screen:inf.螢幕,pads:inf.搖桿.join('\n'),
        errs:ERRS.map(e=>e.t+' '+e.kind+' '+e.msg).join('\n').slice(0,4000),html:buildHtml(desc,img,inf),...(who||{})}); }catch(e){ r={ok:false,error:String(e)}; }
    if(r&&r.ok){ msg.textContent='✓ 已經傳給'+(r.teacher?' '+r.teacher+' ':'')+'老師了。可以關掉這個視窗了。'; bg.querySelector('#nd-rep-x').textContent='關閉'; return; }
    const name=download();
    msg.textContent='傳不出去（'+((r&&r.error)||'雲端沒有回應')+'），已改存成「'+name+'」（在下載資料夾），請把檔案傳給老師。';
    btn.disabled=false;
  };
}
