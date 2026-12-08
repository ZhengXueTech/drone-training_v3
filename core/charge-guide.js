/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* core/charge-guide.js — 充電站教學（2026-11-29 老師：從來沒人介紹充電，一票人不知道黃色圓圈是充電站）
   BatterySystem.update() 每幀呼叫，關卡不用改：
     ・每個充電站上方浮一塊「⚡ 充電站」標籤（看得到、不會擋畫面；用 engine 的場景）
     ・一局開始：提示「這關會耗電，飛到 ⚡充電站 上方停住就會充電」
     ・電量低於 35% 且沒在充電：每 8 秒提醒一次，並在畫面邊緣指出最近的充電站方向（hud 有 setOffscreenTarget 就用）
     ・正在充電：顯示「⚡ 充電中 xx%」 */
import * as THREE from 'three';

let el=null;
/* v3.2（2026-12-06）老師實測：第四關換到第二段（陣風）後，第一段的「⚡ 充電站」標籤還浮在空中（充電站已經拿掉了）。
   標籤跟著電池系統：這一套電池超過半秒沒有更新（關卡換段、換了新的電池）＝藏起來。 */
const _guides=new Set();
(function sweep(){ const now=performance.now(); for(const G of _guides){ if(G.labels&&now-G.seen>500)for(const s of G.labels)if(s.visible)s.visible=false; }
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(sweep); })();
function say(t,warn){
  if(!el){ el=document.createElement('div'); el.style.cssText='position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:58;pointer-events:none;display:none;font:700 17px system-ui,"Microsoft JhengHei",sans-serif;padding:9px 16px;border-radius:12px;background:rgba(8,16,30,.9);color:#fff;border:1px solid #facc15;max-width:min(90vw,560px);text-align:center'; document.body.appendChild(el); }
  el.textContent=t; el.style.borderColor=warn?'#f87171':'#facc15'; el.style.display='block';
  clearTimeout(el._t); el._t=setTimeout(()=>{ el.style.display='none'; },3200);
}
function label(){
  const c=document.createElement('canvas'); c.width=256; c.height=72; const g=c.getContext('2d');
  g.fillStyle='rgba(20,16,0,.82)'; g.beginPath(); g.roundRect(4,4,248,64,18); g.fill();
  g.strokeStyle='#facc15'; g.lineWidth=4; g.stroke();
  g.fillStyle='#fde047'; g.font='bold 36px "Microsoft JhengHei",system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('⚡ 充電站',128,38);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));
  sp.scale.set(2.6,0.73,1); sp.renderOrder=999; sp.userData.ndLabel=true; return sp;
}
export function chargeGuide(bat,dt,pos,simStarted){
  if(!bat.chargers||!bat.chargers.length)return;
  const G=bat._guide||(bat._guide={t:0,low:0,shown:false,labels:null,wasCharging:false});
  const eng=globalThis.__ndEngine;
  G.seen=performance.now(); _guides.add(G); if(G.labels)for(const s of G.labels)if(!s.visible)s.visible=true;
  if(!G.labels&&eng&&eng.scene){
    G.labels=bat.chargers.filter(c=>c.pos).map(c=>{ const s=label(); s.position.set(c.pos.x,c.pos.y+1.3,c.pos.z); eng.scene.add(s); return s; });
  }
  if(!simStarted){ G.shown=false; return; }
  const real=1/60;   // 提示節奏用真實時間（起槳前關卡時間是凍住的）
  if(!G.shown&&!(globalThis.__ndUI&&globalThis.__ndUI.modalOpen)){ G.shown=true; G.t=0;
    setTimeout(()=>say('🔋 這關會耗電：飛到「⚡ 充電站」圓圈上方停住，電就會充回來'),globalThis.__ndArmWait&&globalThis.__ndArmWait()?4000:600); }
  if(bat.charging){ if(!G.wasCharging)say(`⚡ 充電中…（停住不要離開圓圈）`); G.wasCharging=true; G.low=0; return; }
  if(G.wasCharging){ G.wasCharging=false; say(`🔋 充到 ${Math.round(bat.pct)}%，出發！`); }
  if(bat.pct<35&&!bat.empty){
    G.low-=real; if(G.low<=0){ G.low=8;
      let best=null,bd=1e9; for(const c of bat.chargers){ if(c.onceOnly&&c.used||!c.pos)continue; const d=c.pos.distanceTo(pos); if(d<bd){ bd=d; best=c; } }
      say(best?`🔋 電量剩 ${Math.round(bat.pct)}%：飛回「⚡ 充電站」（約 ${Math.round(bd)} m）停住充電`:`🔋 電量剩 ${Math.round(bat.pct)}%：充電站都用過了，省著飛`,true); } }
}
