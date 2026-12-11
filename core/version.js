/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* 2026-12-04 版本號與新版提示（老師：維護與除錯）
   · VERSION 寫死在程式裡；data/version.json 每次不用快取去讀。兩個不一樣＝這台電腦還在用舊檔（瀏覽器快取）。
   · 「更新」：把這頁載入過的檔案全部用 cache:'reload' 重抓一次（更新瀏覽器快取），再重新整理。
   · 每次出新版：這裡的 VERSION 和 data/version.json 的 version 要一起改，並在 log 最前面加一筆。 */
export const VERSION='20261211';
export const VERSION_LABEL='v3.4（1211）';   // 2026-12-11 起標示改「v3.x（小版本）」格式
let _info=null;
export async function versionInfo(base='./'){
  if(_info)return _info;
  try{ const r=await fetch(base+'data/version.json?t='+Date.now(),{cache:'no-store'}); if(r.ok)_info=await r.json(); }catch{}
  return _info;
}
export async function forceUpdate(){
  const urls=new Set([location.href.split('#')[0]]);
  try{ for(const e of performance.getEntriesByType('resource')){ if(e.name.startsWith(location.origin)||e.name.startsWith('nd:'))urls.add(e.name.split('#')[0]); } }catch{}
  await Promise.all([...urls].map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
  try{ if(window.caches){ for(const k of await caches.keys())await caches.delete(k); } }catch{}
  location.reload();
}
/* 有新版時在畫面上方跳一條提示（不擋操作）；同一個新版號關掉後這次開瀏覽器就不再跳 */
export async function checkUpdate(base='./'){
  if(!/^(https?|nd):/.test(location.protocol))return;
  const info=await versionInfo(base); if(!info||!info.version||info.version===VERSION)return;
  if(String(info.version)<VERSION)return;   // 伺服器上比較舊（例如本機測試），不提示
  try{ if(sessionStorage.getItem('nd.upd.skip')===info.version)return; }catch{}
  const bar=document.createElement('div'); bar.id='nd-upd';
  bar.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:90;background:#FFC85C;color:#2b1500;font:600 15px system-ui,"Microsoft JhengHei",sans-serif;padding:10px 14px;border-radius:12px;display:flex;gap:10px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.35)';
  bar.innerHTML=`🆕 有新版本 ${info.label||info.version}（這台是 ${VERSION_LABEL}）<button id="nd-upd-go" style="font:inherit;border:0;border-radius:8px;padding:6px 12px;background:#2b1500;color:#FFC85C;cursor:pointer">按一下更新</button><button id="nd-upd-x" style="font:inherit;border:0;background:none;color:#2b1500;cursor:pointer" aria-label="先不要">✕</button>`;
  document.body.appendChild(bar);
  bar.querySelector('#nd-upd-go').onclick=()=>{ bar.firstChild.textContent='更新中…'; forceUpdate(); };
  bar.querySelector('#nd-upd-x').onclick=()=>{ try{ sessionStorage.setItem('nd.upd.skip',info.version); }catch{} bar.remove(); };
}
