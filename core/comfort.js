/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   core/comfort.js — 防暈模式（v3.3，2026-12-06 老師定）
   · 設定頁「🌀 防暈模式」，預設關（nd.settings.comfort='1' 才開）。
   · 開了之後兩件事：
     1. 鏡頭不跟著機身左右傾斜：第一人稱（FPV）只跟機頭方向轉，畫面地平線保持水平。
     2. 跟機鏡頭更穩：鏡頭追上去的速度放慢一半，轉向、急停時畫面晃得比較小。
   · 只改鏡頭，不改飛行手感、成績。
   ============================================================ */
const KEY='nd.settings.comfort';
let _on=null;
export function comfortOn(){
  if(_on==null){ try{ _on=localStorage.getItem(KEY)==='1'; }catch{ _on=false; } }
  return _on;
}
export function setComfort(on){
  _on=!!on; try{ localStorage.setItem(KEY,on?'1':'0'); }catch{}
}
/* 跟機鏡頭的追隨係數：開防暈＝原本的一半（更穩） */
export function camK(k){ return comfortOn()?k*0.5:k; }
globalThis.__ndComfort={on:comfortOn,set:setComfort,camK};
