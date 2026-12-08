/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   auto-quality.js — v3.2（2026-12-06）自動畫質
   ------------------------------------------------------------
   老師定：預設開；卡頓時依序減「看台 → 陰影 → 解析度」，每降一次右下角跳一句小提示（幾秒就消失、不閃爍）。
   設定（⚙ 設定 → 畫質）：nd.settings.gfx＝沒有（自動）｜high｜mid｜low；手動選了就照選的，不自動調。
   · 只會往下調、不會自己調回去（避免忽高忽低）；換關卡或重新整理就重來。
   · 看台：只有足球場有（core/soccer-arena.js，globalThis.__arena）；其他關卡直接從陰影開始。
   · 開著選單、分頁在背景、VR 中不量。
   v4 寫實畫面也會用這支：加新的一級就在 STEPS 加一項。
   ============================================================ */
const KEY='nd.settings.gfx';
export function gfxPref(){ try{ const v=localStorage.getItem(KEY); return ['high','mid','low'].includes(v)?v:'auto'; }catch{ return 'auto'; } }

let base=null, step=0;
const eng=()=>globalThis.__ndEngine;
function grabBase(){ const e=eng(); if(!e||!e.renderer)return null;
  if(!base)base={pr:e.renderer.getPixelRatio(),shadow:!!e.renderer.shadowMap.enabled}; return base; }
function setShadows(on){ const e=eng(); if(!e||!grabBase())return;
  const want=!!on&&base.shadow; if(e.renderer.shadowMap.enabled===want)return;
  e.renderer.shadowMap.enabled=want;
  try{ e.scene.traverse(o=>{ const m=o.material; if(m)(Array.isArray(m)?m:[m]).forEach(x=>x.needsUpdate=true); }); }catch{}
}
function setPR(pr){ const e=eng(); if(!e)return; try{ e.renderer.setPixelRatio(pr); }catch{} }
function arenaCap(cap){ const a=globalThis.__arena; if(!a)return false;
  if(globalThis.__ndGfxCap===cap)return false; globalThis.__ndGfxCap=cap; try{ a.rebuild(); }catch{} return true; }

/* 自動降級的每一級：回傳 true＝這一級有作用（沒作用就直接試下一級） */
const STEPS=[
  {name:'看台',run:()=>{ const a=globalThis.__arena; if(!a||['low','classic'].includes(a.level))return false; return arenaCap('low'); }},
  {name:'陰影',run:()=>{ const e=eng(); if(!e||!e.renderer.shadowMap.enabled)return false; setShadows(false); return true; }},
  {name:'解析度',run:()=>{ const e=eng(); if(!e||!grabBase())return false; const pr=e.renderer.getPixelRatio(), to=Math.max(0.75,Math.min(pr*0.7,base.pr*0.7));
    if(to>=pr-0.01)return false; setPR(to); return true; }},
];

/* 設定改了（⚙ 設定視窗呼叫）或關卡剛開好：照設定套用 */
export function applyGfxSetting(){
  const e=eng(); if(!e||!grabBase())return;
  const p=gfxPref(), dpr=base.pr;
  step=0;
  if(p==='low'){ setShadows(false); setPR(Math.min(dpr,1)); }
  else if(p==='mid'){ setShadows(true); setPR(Math.min(dpr,1.25)); }
  else { setShadows(true); setPR(dpr); }
  // 足球場：手動檔由 soccer-arena 自己讀 nd.settings.soccerGfx；這裡只要清掉自動降級的上限、重建一次
  if(globalThis.__arena){ globalThis.__ndGfxCap=null; try{ globalThis.__arena.rebuild(); }catch{} }
}

let tip=null, tipT=0;
function toast(t){
  if(!tip){ tip=document.createElement('div'); tip.id='nd-aq-tip';
    tip.style.cssText='position:fixed;right:12px;bottom:12px;z-index:70;pointer-events:none;font:500 13px system-ui,"Microsoft JhengHei",sans-serif;color:#e6f7ff;background:rgba(8,16,30,.85);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:6px 12px;display:none';
    document.body.appendChild(tip); }
  tip.textContent=t; tip.style.display='block'; clearTimeout(tipT); tipT=setTimeout(()=>tip.style.display='none',4000);
}

/* 量 FPS：關卡畫面開著、沒有選單時，每 3 秒算一次平均；低於 40 就降一級，降完等 6 秒再量 */
const LOW_FPS=40, WIN=3000, SETTLE=6000;
let frames=0, winStart=0, holdUntil=0, applied=false;
function tick(now){
  requestAnimationFrame(tick);
  const e=eng(); if(!e||!e.renderer)return;
  if(!applied){ applied=true; grabBase(); if(gfxPref()!=='auto')applyGfxSetting(); holdUntil=now+SETTLE; }
  const busy=document.hidden||(globalThis.__ndUI&&globalThis.__ndUI.modalOpen)||e.renderer.xr?.isPresenting;
  if(busy||gfxPref()!=='auto'||step>=STEPS.length||now<holdUntil){ frames=0; winStart=now; return; }
  frames++;
  if(now-winStart<WIN)return;
  const fps=frames*1000/(now-winStart); frames=0; winStart=now;
  if(fps>=LOW_FPS)return;
  while(step<STEPS.length){ const s=STEPS[step++]; if(s.run()){ toast('畫面有點卡，已自動降低畫質（'+s.name+'）'); break; } }
  holdUntil=now+SETTLE;
}
if(typeof requestAnimationFrame==='function')requestAnimationFrame(tick);
globalThis.__ndAutoQuality={get step(){ return step; },STEPS,applyGfxSetting};   // 測試用
