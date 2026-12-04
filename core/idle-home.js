/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* 2026-12-04 展場：沒人操作 60 秒自動回首頁（老師同意）
   · 50 秒時畫面中間出現倒數「10 秒後回首頁」，按任何鍵、動滑鼠、摸螢幕、動搖桿都會取消。
   · 關掉：關於頁「這台電腦的設定」，存 nd.settings.idleHome='0'。
   · 不算：足球 3v3（開始畫面閒置會自己播展示模式）、全 AI 觀賽（頁面設 globalThis.__ndNoIdle=true）。 */
const KEY='nd.settings.idleHome', LIMIT=60, WARN=10;
export function idleHomeOn(){ try{ return localStorage.getItem(KEY)!=='0'; }catch{ return true; } }
export function setIdleHome(on){ try{ localStorage.setItem(KEY,on?'1':'0'); }catch{} }
const HOME=new URL('../index.html',import.meta.url).href;
const EXEMPT=/soccer-match\.html/;
if(idleHomeOn()&&!EXEMPT.test(location.pathname)&&!globalThis.__ndIdleHook){ globalThis.__ndIdleHook=1;
  let last=performance.now(), box=null, padSig='';
  const poke=()=>{ last=performance.now(); if(box){ box.remove(); box=null; } };
  for(const ev of ['keydown','pointerdown','pointermove','touchstart','wheel'])addEventListener(ev,poke,{capture:true,passive:true});
  const sig=()=>{ let s=''; try{ for(const p of navigator.getGamepads?.()||[]){ if(!p)continue; s+=p.axes.map(a=>Math.round(a*5)).join(',')+'|'+p.buttons.map(b=>b.pressed?1:0).join(''); } }catch{} return s; };
  setInterval(()=>{
    const s=sig(); if(s!==padSig){ padSig=s; poke(); return; }
    if(globalThis.__ndNoIdle||document.hidden){ last=performance.now(); return; }
    const idle=(performance.now()-last)/1000;
    if(idle>=LIMIT){ location.href=HOME; return; }
    if(idle>=LIMIT-WARN){
      if(!box){ box=document.createElement('div'); box.id='nd-idle';
        box.style.cssText='position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:96;background:rgba(11,27,51,.94);color:#F2F6FB;border:1px solid #35507A;border-radius:16px;padding:18px 26px;text-align:center;font:600 18px/1.6 system-ui,"Microsoft JhengHei",sans-serif;pointer-events:none';
        document.body.appendChild(box); }
      box.innerHTML=`沒有人在操作，<b style="color:#FFC85C">${Math.max(1,Math.ceil(LIMIT-idle))}</b> 秒後回首頁<br><span style="font-size:14px;font-weight:400;color:#B4C3D8">按任何鍵、動滑鼠、摸螢幕或動搖桿就取消</span>`;
    }
  },250);
}
