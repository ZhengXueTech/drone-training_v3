/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   countdown.js — v3.2（2026-12-06）統一開賽倒數 3、2、1、GO
   ------------------------------------------------------------
   老師定：只有比賽類（足球、競速、對戰）倒數；訓練線照舊，起槳就開始。
   用法：關卡設 globalThis.__ndCountdown=true（core/arming.js 在「全部席位都起槳」那一刻接著倒數，
        倒數期間關卡時間照樣凍住、AI 不動）；也可以自己呼叫 showCountdown() 拿到 Promise。
   畫面：正中間大字，換數字時只換字，不發光、不閃爍；音效走 sfx 匯流排（音效音量）。
   ============================================================ */
import { sfx } from './audio.js';
export const COUNTDOWN_MS=3600;   // 3、2、1 各 0.9 秒＋GO 0.9 秒

export function showCountdown(){
  let el=document.getElementById('nd-cd');
  if(!el){ el=document.createElement('div'); el.id='nd-cd';
    el.style.cssText='position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:62;pointer-events:none;font:900 120px/1 system-ui,"Microsoft JhengHei",sans-serif;color:#fff;-webkit-text-stroke:3px rgba(8,16,30,.85);paint-order:stroke;display:none';
    document.body.appendChild(el); }
  const seq=['3','2','1','GO!'];
  return new Promise(res=>{
    let i=0;
    const step=()=>{
      if(i>=seq.length){ el.style.display='none'; res(); return; }
      el.textContent=seq[i]; el.style.display='block'; el.style.color=i===3?'#34D3A6':'#fff';
      try{ sfx.play(i===3?'go':'beep'); }catch{}
      i++; setTimeout(step,900);
    };
    step();
  });
}
