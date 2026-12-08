/* core/arming.js — 起槳／停槳（2026-11-28 老師：模擬器沒有起槳停槳，也沒有教學；擺攤時每個人都會遇到）
   v2（11-29）：全站自動套用——關卡不用各自寫：
     ・input.js 的 player(n)／playerFor(ctl) 回傳前經過 armHub.filter()：停槳時只剩「油門最低、其他歸零」
     ・physics.js Drone.update／soccer.js SoccerDrone.step／yaw-drone.js YawDrone.step 呼叫 armPhysics()：
       記下是哪一台（判斷在地上還是空中）、空中停槳＝自由落下；drone.reset() 呼叫 armReset() 回到停槳
     ・engine.js：玩家的飛機 reset 之後、還沒起槳前，整個關卡時間凍住（AI 不動、計時不走、倒數不跑）
       ＝「起槳是準備，不是開始」；多人時要每一席都起槳過才開始
   規則（照實機 Betaflight／天芎／Balkin v3）：
     ・起槳前馬達不轉，飛不起來；起槳時油門要在最低（遙控器）／不能推油門（手把、鍵盤）
     ・空中停槳＝馬達停，直接掉下來（安全教育）；手勢／按鍵在空中不接受停槳，只有撥桿可以
     ・還在地上、沒推油門：轉向和前後左右沒作用（真機沒升力）
   起槳方式：①搖桿精靈指派的「起槳撥桿」（fn:'arm'）②精靈指派的起槳按鈕 ③兩支搖桿往「下、內」扳住 1 秒
     （風扇轉起來就放開；放開回中之前輸入不生效）④標準手把 Y（沒被其他功能占用）⑤鍵盤 E（第二組鍵盤 O）⑥畫面「起槳」鈕
   教學：同一台電腦前 3 次起槳顯示大提示（含動畫），之後縮小；首頁「換下一位玩家」清 nd.armCount。
   關卡不想要起槳：在 import input.js 之前設 globalThis.__ndArmOff=true。
   關卡要自訂「在不在地上」（例如高樓陽台停機墊）：armHub.groundFn=(drone)=>true/false。 */
import { sfx } from './audio.js';
const abVal=(gp,ab)=>ab.b!=null?(gp.buttons[ab.b]?.pressed?1:-1):(gp.axes[ab.ax]??0);   // 撥桿開關值（軸，或接在按鈕上的撥桿）
// three 只在關卡頁（有 importmap）動態載入：input.js 也被 pairing／精靈等沒有 importmap 的頁面引用，靜態 import 'three' 會讓那些頁面整個掛掉
let THREE=null;

const KEY='nd.armCount', BIG_N=3, GEST_T=1.0;   // 手勢要扳住 1 秒（11-29 老師：0.5 秒太短，馬達一轉、手還扳著，機頭就被轉歪）
const NEUTRAL={throttle:-1,yaw:0,pitch:0,roll:0};
const isRC=(gp,cfg)=>!!(cfg&&cfg.throttleType==='bottom')||/startrc|radiomaster|edgetx|opentx|frsky|jumper|tx16|boxer|zorro|pocket|rc /i.test(gp.id);
const KB_NAME={KeyE:'E',KeyO:'O'};
/* 2026-12-01 老師：設定新增「起槳模式」開關（控制器設定頁，長按切換；記在這台裝置）。預設開。
   關＝進關卡直接可以飛、起槳鍵／撥桿不作用（不會在空中誤停槳）、對戰直接倒數。訓練線 t 系列（正式課程）不受影響，一律要起槳。 */
export const ARM_MODE_KEY='nd.settings.armMode';
export function armModeOn(){ try{ return localStorage.getItem(ARM_MODE_KEY)!=='off'; }catch{ return true; } }
export function setArmMode(on){ try{ localStorage.setItem(ARM_MODE_KEY,on?'on':'off'); }catch{} }
const FORCE=/\/levels\/t\d\d-/;
const count=()=>{ try{ return +localStorage.getItem(KEY)||0; }catch{ return 0; } };

class Seat{
  constructor(hub,key,label){ this.hub=hub; this.key=key; this.label=label;
    this._own={armed:false,armedOnce:false,armedBy:null,_armT:0,_needDrop:true}; this.leader=null;
    this.armed=false; this.armedOnce=false; this.drone=null; this._g=0; this._gLock=false; this._relLock=false;
    this._needDrop=true;
    this._swPrev=null; this._swBlock=false; this._kb=false; this._click=false; this._yFree=false; this._spin=0; this.m='kb'; this._lastT=0; }
  /* 2026-12-01 老師實機（平板）：單人關卡同時有鍵盤＋觸控兩個裝置 → 變成兩席，鍵盤那席起槳了、觸控那席還在等 → 畫面卡在「先起槳，比賽才開始」。
     同一台飛機的所有裝置共用一份起槳狀態（leader＝這台飛機的主要那一席），哪個裝置起槳都算。 */
  get S(){ return this.leader&&this.leader!==this?this.leader._own:this._own; }
  get armed(){ return this.S.armed; } set armed(v){ this.S.armed=v; }
  get armedOnce(){ return this.S.armedOnce; } set armedOnce(v){ this.S.armedOnce=v; }
  get armedBy(){ return this.S.armedBy; } set armedBy(v){ this.S.armedBy=v; }
  get _armT(){ return this.S._armT; } set _armT(v){ this.S._armT=v; }
  get _needDrop(){ return this.S._needDrop; } set _needDrop(v){ this.S._needDrop=v; }
  airborne(){ const d=this.drone; if(!d)return null;
    if(this.hub.groundFn)return !this.hub.groundFn(d);
    return d.pos.y>(d.groundY??0.15)+0.3; }
  /* drone.reset() 時呼叫。只有「新的一局」才回到停槳：上次起槳之後有開過選單（開始畫面、結算、暫停）＝新的一局；
     遊戲中途的重新放置（穿環特訓每一球、降落練習每一回合、撞到後重生）沒有經過選單 → 維持起槳，不用每次重來 */
  reset(){ if(this.armedOnce&&!(this.hub._modalT>this._armT))return;
    this.armed=false; this.armedOnce=false; this._relLock=false; this._needDrop=true; this._g=0; this._swBlock=this._swPrev===true; }
  _set(v,air){
    if(this.armed===v)return; this.armed=v; if(v){ this.armedOnce=true; this._armT=performance.now(); }
    if(v){ try{ localStorage.setItem(KEY,String(count()+1)); }catch{} }
    this.hub._flash((this.hub.many?this.label+'：':'')+(v?(this._relLock?'🌀 馬達轉了！先放開搖桿，再推油門起飛':'🌀 已起槳　馬達怠速中，推油門起飛'):air?'⚠ 空中停槳！馬達停了，飛機直接掉下去':'🔒 已停槳'),!v&&air);
  }
  _warn(t){ if(this._wT>0)return; this._wT=2.5; this.hub._flash('⚠ '+(this.hub.many?this.label+'：':'')+t,true); }
  /* 2026-12-02：起槳自己記按鈕前一刻狀態，不跟 input.gpBtnEdge 共用——
     共用時這裡每幀先讀走 Y 的「剛按下」，搖桿精靈把 Y 指定成視角（或別的功能）時，關卡就再也收不到那一下。 */
  _edge(gp,i){ const k=gp.id+'_'+i, cur=!!gp.buttons[i]?.pressed, prev=(this._bp||(this._bp={}))[k]??cur; this._bp[k]=cur; return cur&&!prev; }
  _toggleWant(air){ if(!this.armed)return true; if(air){ this._warn('空中不能用按鍵停槳，先降落'); return null; } return false; }
  tick(dt,p,gp,cfg,kbCode){
    const input=this.hub.input, air=this.airborne();
    const m=this.m=gp?(cfg?.axBtns?.find(b=>b.fn==='arm')?'switch':isRC(gp,cfg)?'rc':'pad'):(p.device==='touch'||(this.hub._coarse&&performance.now()-this.hub._kbT>8000)?'touch':'kb');   // 手機平板沒按過實體鍵盤＝講觸控的方法
    const dev=gp?'g'+gp.index:p.device;
    if(this._dev!==dev){ if(this._dev!=null){ this._swPrev=null; this._g=0; this._gLock=false; this._relLock=false; } this._dev=dev; }   // 2026-12-01：同一席換裝置（鍵盤↔觸控↔手把），各裝置自己的暫存歸零
    this.kbCode=kbCode||(this.key[0]==='p'?(this.key==='p0'?'KeyE':'KeyO'):null); this._pad=gp?gp.index:null; this._gpRef=gp; this._cfg=cfg;
    const lowT=(m==='switch'||m==='rc')?p.throttle<-0.8:p.throttle<0.15;
    this.thr=p.throttle;   // 2026-11-30 槳葉轉速用
    if(this.hub.modal()){ this._kb=false; this._click=false; this._g=0; this._spin=0; this.gesturing=false;   // 選單開著：按鍵是給選單的，不起槳也不停槳
      return (!this.armed||this._relLock)?{...p,...NEUTRAL}:p; }
    let want=null;
    if(m==='switch'){
      const ab=cfg.axBtns.find(b=>b.fn==='arm'), on=(abVal(gp,ab)-(ab.mid??0))*(ab.on||1)>0.3;
      if(this._swPrev===null){ this._swPrev=on; this._swBlock=on; }
      /* 2026-11-29 老師：撥桿和內八手勢兩種都能用。用手勢（或按鍵）起槳時撥桿是「關」的——不能因此馬上停槳；
         要等撥桿撥到「開」（這時改由撥桿接手），再撥回「關」才停槳。 */
      if(on&&!this._swPrev&&this.armed&&this.armedBy!=='switch')this.armedBy='switch';
      if(!on){ this._swBlock=false; if(this.armed&&this.armedBy==='switch')want=false; }
      else if(!this.armed&&!this._swBlock){ if(lowT)want=true; else{ this._swBlock=true; this._warn('油門沒拉到最低，起槳被擋下來了。把起槳撥桿撥回去，油門拉到底，再撥一次'); } }
      this._swPrev=on;
    }
    let gest=false;
    if(gp){   // 手勢：所有搖桿都能用（有起槳撥桿的也可以，2026-11-29）
      const ax=n=>input.gpAxis(gp,n,cfg), t=ax('throttle'), y=ax('yaw'), pi=ax('pitch'), r=ax('roll');
      // 手把搖桿是圓形框，斜角每軸只有約 0.7（11-28 實測 +69%）→ 看「扳得夠遠＋方向在對的那一格」
      const L=Math.hypot(y,t), Rr=Math.hypot(r,pi), Q=0.4;
      gest=L>0.8&&Rr>0.8&&t<-Q&&pi<-Q&&((y>Q&&r<-Q)||(y<-Q&&r>Q));
      if(gest&&!this._gLock){ this._g+=dt; if(this._g>=GEST_T){ this._gLock=true; this._g=0;
          if(!this.armed){ want=true; this._relLock=true; } else if(!air)want=false; else this._warn('空中不能用手勢停槳，先降落'); } }
      if(!gest){ this._g=0; if(Math.abs(y)<0.3&&Math.abs(r)<0.3)this._gLock=false; }
      if(this._relLock&&Math.abs(y)<0.3&&Math.abs(r)<0.3&&Math.abs(pi)<0.3)this._relLock=false;
    }
    if(gp&&Number.isInteger(cfg?.buttons?.arm)&&cfg.buttons.arm>=0){ if(this._edge(gp,cfg.buttons.arm))want=this._toggleWant(air); }
    this._yFree=false;
    if(gp&&m==='pad'&&gp.mapping==='standard'){
      const used=Object.values(cfg?.buttons||{}).includes(3)||(cfg?.buttons&&cfg.buttons.arm>=0);
      this._yFree=!used; const e=this._edge(gp,3);
      if(e&&!used)want=this._toggleWant(air);
    }
    if(this._kb||this._click){ this._kb=false; this._click=false; want=this._toggleWant(air); }
    if(want===true&&!this.armed){ if(lowT||m==='switch'){ this.armedBy=(m==='switch'&&cfg&&gp&&this._swPrev)?'switch':'other'; this._set(true,air); } else{ this._relLock=false; this._warn({kb:'起槳被擋下來：起槳時不要按油門（W／往上的鍵），放開再按一次',touch:'起槳被擋下來：左邊搖桿先放開，再點「起槳」',
        rc:'起槳被擋下來：油門要拉到最下面才能起槳',pad:'起槳被擋下來：左搖桿先放開（不要推油門），再起槳一次'}[m]||'起槳時不要推油門'); } }
    else if(want===false&&this.armed){ this._set(false,air); if(this._swPrev)this._swBlock=true; }   // 撥桿還在「開」時用手勢停槳：撥桿要先撥回去，不然下一刻又被撥桿起槳
    if(!this.armed)this._relLock=false;
    this._wT=Math.max(0,(this._wT||0)-dt);
    this._spin=gest&&!this._gLock?Math.min(1,this._g/GEST_T):0;
    this.gesturing=gest&&!this.armed;
    if(!this.armed||this._relLock)return {...p,...NEUTRAL};
    if(air===false&&p.throttle<0.2)return {...p,yaw:0,pitch:0,roll:0};
    return p;
  }
}

export const armHub={
  on:false, input:null, seats:new Map(), groundFn:null, many:false,
  init(input){
    this.input=input;
    const lv=/\/levels\//.test(location.pathname)&&!globalThis.__ndArmOff;
    this.forced=FORCE.test(location.pathname);
    this.on=lv&&(armModeOn()||this.forced);
    globalThis.__ndArmWait=()=>this.waiting(); globalThis.__ndArmHub=this;
    if(lv&&!this.on&&!this._offBadge){ this._offBadge=true;   // 起槳模式關：直接飛；角落小字讓老師一眼看出目前模式
      const b=()=>{ const e=document.createElement('div'); e.id='nd-arm-off'; e.textContent='🌀 起槳模式：關（直接飛）'; document.body.appendChild(e);
        const css=document.createElement('style'); css.textContent='#nd-arm-off{position:fixed;right:12px;bottom:200px;z-index:59;font:600 13px system-ui,"Microsoft JhengHei",sans-serif;padding:4px 10px;border-radius:999px;background:rgba(8,16,30,.8);color:#cfe;border:1px solid rgba(255,255,255,.35);pointer-events:none}'; document.head.appendChild(css);
        setInterval(()=>{ e.style.display=globalThis.__ndUI&&globalThis.__ndUI.modalOpen?'none':'block'; },300); };
      document.body?b():addEventListener('DOMContentLoaded',b); }
    if(!this.on||this._built)return;
    this._built=true; this._build();
    import('three').then(m=>{ THREE=m; }).catch(()=>{});
    this._coarse=(()=>{ try{ return matchMedia('(pointer:coarse)').matches; }catch{ return false; } })(); this._kbT=-1e9;
    addEventListener('keydown',e=>{ this._kbT=performance.now(); if(e.repeat)return; for(const s of this.seats.values()){
      // 單人（p 席）：不管現在用哪個裝置，鍵盤 E 都能起槳（2026-12-01：接著手把時按 E 原本沒反應）
      if(s.key[0]==='p'?(e.code===s.kbCode||(s.key==='p0'&&e.code==='KeyE')):(s.kbCode===e.code&&s.m==='kb'))s._kb=true; } });
    globalThis.__ndArmWait=()=>this.waiting();
    globalThis.__ndArmHub=this;
    const loop=()=>{ try{ this._frameUI(); }catch(e){ console.warn(e); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  },
  /* player()／playerFor() 每次都會呼叫；同一幀同一席只算一次 */
  filter(key,label,p,gp,cfg,kbCode){
    if(!this.on||!p||p.device==='none'||p.device==='ai')return p;
    let s=this.seats.get(key); if(!s){ s=new Seat(this,key,this._seatName(key)||label); this.seats.set(key,s); }
    const f=this.input._frame;
    if(s._f!==f){ s._f=f; const now=performance.now(), dt=s._lastT?Math.min(0.1,(now-s._lastT)/1000):0.016; s._lastT=now;
      s._out=s.tick(dt,p,gp,cfg,kbCode); }
    const o={...p,throttle:s._out.throttle,yaw:s._out.yaw,pitch:s._out.pitch,roll:s._out.roll};
    Object.defineProperty(o,'_arm',{value:s,enumerable:true}); return o;
  },
  /* 多人關：用席位大廳的名字（P1、P2…）；找不到就用裝置名（手把1、鍵盤2） */
  _seatName(key){ try{
    const act=globalThis.__ndSeatAct||location.pathname.split('/').pop().replace(/\.html$/,''), list=JSON.parse(localStorage.getItem('nd.settings.seats.'+act)||'null');
    if(!Array.isArray(list))return null;
    const hit=list.find(x=>{ const c=x.controller||{}; return c.type==='gamepad'?key==='g'+c.gpIndex:c.type==='keyboard'?key==='k'+(c.layout||'KB1'):c.type==='touch'?key==='t'+(c.seat||0):false; });
    return hit?(hit.label||hit.seat):null; }catch{ return null; } },
  /* 2026-11-30 3D 槳葉跟著起槳轉：找離這個位置最近（1.2 m 內）的席位 → {armed, thr(0～1), air} ；找不到＝null */
  near(pos){ let best=null,bd=1.44; for(const s of this.seats.values()){ const d=s.drone; if(!d||!d.pos)continue;
      const dx=d.pos.x-pos.x, dy=d.pos.y-pos.y, dz=d.pos.z-pos.z, q=dx*dx+dy*dy+dz*dz; if(q<bd){ bd=q; best=s; } }
    if(!best)return null; const t=best.thr??-1; return {armed:best.armed,thr:Math.max(0,Math.min(1,best.m==='switch'||best.m==='rc'?(t+1)/2:t)),air:best.airborne()}; },
  active(){ const now=performance.now(); return [...this.seats.values()].filter(s=>now-s._lastT<600&&!(s.leader&&s.leader!==s&&now-s.leader._lastT<600)).sort((a,b)=>a.label.localeCompare(b.label)); },
  modal(){ return !!(globalThis.__ndUI&&globalThis.__ndUI.modalOpen); },
  /* 玩家的飛機還沒起槳過（reset 之後）→ 關卡時間凍住 */
  waiting(){
    /* v3.2（2026-12-06 老師改）比賽類：倒數跟起槳分開（老師示範時一個人沒起槳整場就卡住）。
       · globalThis.__ndCountdownSelf（改裝賽道／賽道對戰）：關卡有自己的倒數，這裡完全不凍時間、不等起槳。
       · globalThis.__ndCountdown（足球、情境對戰、PVP）：按開始（關卡畫面開始跑、沒有選單）就 3、2、1、GO，倒數時時間凍住、
         可以先起槳；GO 之後比賽照時間走，還沒起槳的飛機停在地上，自己起槳後再飛（慢起槳＝吃虧）。
         開了選單（暫停、節與節之間）再回來會重新倒數一次。 */
    if(globalThis.__ndCountdownSelf)return false;
    if(globalThis.__ndCountdown){
      if(this.modal()||!(globalThis.__ndEngine&&globalThis.__ndEngine.simStarted)){ this._cd=null; return false; }
      const now=performance.now();
      if(this._cd==null){ this._cd=now; import('./countdown.js').then(m=>m.showCountdown()).catch(()=>{}); }
      return now-this._cd<3600;
    }
    if(!this.on||this.modal())return false; const a=this.active().filter(s=>s.drone); if(!a.length)return false;
    return a.some(s=>!s.armedOnce); },
  primary(){ return this.active()[0]||[...this.seats.values()][0]||null; },

  /* ── 畫面（全部席位共用一套） ── */
  _build(){
    const css=document.createElement('style');
    /* 2026-12-01 老師：「跳窗卡住」→ 提示改放左上角（不擋畫面中間），一定看得到「暫停／返回」；只講目前裝置的起槳方法 */
    /* v3.1（2026-12-06 老師選方案 B）：寬畫面改放「下方中間」（左上只留資訊卡），起槳後消失；等起槳時下方的引導字先藏起來。
       手機／矮畫面維持原本位置（下面 @media）。有示意圖時排成左圖右字，壓低高度、不擋飛機。 */
    css.textContent=`#nd-arm{position:fixed;left:50%;bottom:52px;transform:translateX(-50%);z-index:60;pointer-events:none;text-align:left;display:none;
      background:rgba(8,16,30,.88);color:#fff;font:600 15px system-ui,"Microsoft JhengHei",sans-serif;padding:10px 14px 12px;border-radius:14px;border:2px solid #ffb44a;width:max-content;max-width:min(560px,calc(100vw - 24px));box-sizing:border-box}
      #nd-arm .cols{display:flex;gap:14px;align-items:center}#nd-arm .cols .pic{flex:0 0 auto;max-width:250px}#nd-arm .cols .txt{flex:1 1 auto;min-width:0}
      #nd-arm .cols .pic svg{max-width:250px!important;max-height:170px}#nd-arm .cols #nd-arm-diag{width:250px;margin:0}
      body.nd-arm-wait #nd-guide{visibility:hidden}
      #nd-arm h3{margin:0 0 4px;font-size:19px;color:#ffd27a}#nd-arm .d{font-size:16px}#nd-arm .s{font-size:13px;color:#cdd6e4;font-weight:500;margin-top:5px;line-height:1.45}
      #nd-arm svg{display:block;margin:6px auto 2px}#nd-arm-diag{width:100%;margin:4px auto 0}#nd-arm.small #nd-arm-diag{display:none}#nd-arm .seats{margin-top:6px;font-size:15px;display:flex;flex-direction:column;gap:3px}
      #nd-arm.small{padding:7px 12px;font-size:14px;border-width:1px;width:auto;max-width:min(270px,calc(100vw - 24px))}
      @media (max-width:700px){#nd-arm{top:30vh;left:8px;bottom:auto;transform:none;width:min(330px,calc(100vw - 16px))}#nd-arm .cols{display:block}#nd-arm.small{max-width:calc(100vw - 185px)}#nd-arm-row,#nd-arm-off{bottom:auto!important;top:124px!important;right:auto!important;left:8px}}
      @media (max-height:500px) and (min-width:701px){#nd-arm-row,#nd-arm-off{bottom:auto!important;top:16px!important;right:66px!important}}
      #nd-arm.small h3{font-size:15px;margin:0}#nd-arm.small svg,#nd-arm.small .s{display:none}#nd-arm.small .d{font-size:14px}
      #nd-arm .bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      #nd-arm .bt button{pointer-events:auto;font:700 14px system-ui,"Microsoft JhengHei",sans-serif;padding:6px 12px;border-radius:999px;cursor:pointer}
      #nd-arm-btn{border:0;background:#ffb44a;color:#1a1200}#nd-arm-pause{border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.08);color:#fff}
      #nd-arm .ph{font-size:12px;color:#9fb0c8;font-weight:500;margin-top:5px}
      #nd-arm-off{position:fixed;right:12px;bottom:200px;z-index:59;font:600 13px system-ui,"Microsoft JhengHei",sans-serif;padding:4px 10px;border-radius:999px;background:rgba(8,16,30,.8);color:#cfe;border:1px solid rgba(255,255,255,.35);pointer-events:none}
      #nd-arm-row{position:fixed;right:12px;bottom:200px;z-index:59;display:none;gap:6px;align-items:center}
      #nd-arm-st,#nd-snd{font:600 13px system-ui,"Microsoft JhengHei",sans-serif;padding:4px 10px;border-radius:999px;background:rgba(8,16,30,.8);color:#fff;border:1px solid rgba(255,255,255,.35)}
      #nd-snd{pointer-events:auto;cursor:pointer}#nd-arm-st{pointer-events:none}
      .nd-fan{display:inline-block;animation:ndFan .35s linear infinite}@keyframes ndFan{to{transform:rotate(360deg)}}
      #nd-arm .bar{height:8px;border-radius:4px;background:#33445e;margin:8px auto 0;width:200px;overflow:hidden}#nd-arm .bar i{display:block;height:100%;background:#ffb44a;width:0}
      #nd-arm-fl{position:fixed;left:50%;top:32%;transform:translateX(-50%);z-index:61;pointer-events:none;display:none;font:700 18px system-ui,"Microsoft JhengHei",sans-serif;padding:10px 18px;border-radius:12px;background:rgba(8,16,30,.92);color:#fff;border:1px solid rgba(255,255,255,.4)}
      @keyframes ndArmL{0%,15%{transform:translate(0,0)}45%,85%{transform:translate(var(--dx),14px)}100%{transform:translate(0,0)}}
      #nd-arm .knob{animation:ndArmL 2.4s ease-in-out infinite}`;
    document.head.appendChild(css);
    const mk=(id,tag='div',par=document.body)=>{ const e=document.createElement(tag); e.id=id; par.appendChild(e); return e; };
    this._el=mk('nd-arm'); this._row=mk('nd-arm-row'); this._snd=mk('nd-snd','button',this._row); this._st=mk('nd-arm-st','div',this._row); this._fl=mk('nd-arm-fl');
    this._snd.type='button'; this._snd.title='音效開關（整台電腦記住）';
    this._snd.addEventListener('click',()=>{ sfx.toggle(); sfx.play('click'); this._sndLabel(); });
    this._el.addEventListener('click',e=>{ if(e.target.id==='nd-arm-btn'){ const s=this.active().find(x=>!x.armedOnce)||this.primary(); if(s)s._click=true; }
      if(e.target.id==='nd-arm-pause'){ try{ dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'})); }catch{} } });
  },
  _sndLabel(){ const t=sfx.enabled?'🔊':'🔇'; if(this._snd&&this._snd.textContent!==t)this._snd.textContent=t; },
  _flash(t,warn){ const f=this._fl; if(!f)return; f.textContent=t; f.style.borderColor=warn?'#ffb44a':'rgba(255,255,255,.4)'; f.style.display='block';
    clearTimeout(this._flT); this._flT=setTimeout(()=>f.style.display='none',2600); },
  _frameUI(){
    const act=this.active(), modal=this.modal();
    if(modal&&!/暫停/.test(globalThis.__ndUI?.modalTitle||''))this._modalT=performance.now();   // 暫停不算新的一局
    this.many=act.length>1;
    globalThis.__ndArmed=act.some(s=>s.armed); globalThis.__ndAirborne=act.some(s=>s.airborne()===true);   // core/ui.js 暫停手勢：只在停槳／落地時有效
    this._row.style.display=act.length&&!modal?'flex':'none';
    this._sndLabel();
    if(act.length){ const h=act.map(s=>(this.many?s.label+' ':'')+(s.armed?'<span class="nd-fan">✣</span> 已起槳':'🔒 停槳')).join('　'); if(this._stH!==h){ this._stH=h; this._st.innerHTML=h; } }
    this._hum(act);
    const wait=act.filter(s=>!s.armedOnce);
    const showArm=!!wait.length&&!modal; if(document.body.classList.contains('nd-arm-wait')!==showArm)document.body.classList.toggle('nd-arm-wait',showArm);
    if(!wait.length||modal){ this._el.style.display='none'; this._key=null; return; }
    const phone=innerWidth<700||innerHeight<500, big=(count()<BIG_N||this.many)&&!(phone&&!this.many), s=wait[0], m=s.m, gest=act.some(x=>x.gesturing);
    const key=[big,m,gest,s._yFree,s.kbCode,act.map(x=>x.label+(x.armed?1:0)).join('')].join('|');
    this._el.style.display='block';
    // （2026-12-04 的「面板放到左上狀態框下面」在 v3.1 改成下方中間後不需要了）
    if(this._key===key){ const b=this._el.querySelector('.bar i'); if(b)b.style.width=Math.round(Math.max(...act.map(x=>x._spin))*100)+'%';
      if(this._diag&&s._gpRef){ try{ this._diag.update(s._gpRef,this.input,s._cfg); }catch{} } return; }
    this._key=key; this._el.className=big?'':'small';
    const Y=this._yName(s), kb=KB_NAME[s.kbCode]||'E';
    const D={
      switch:['撥起「起槳撥桿」','油門先拉到最低，再撥起槳撥桿（真機也是這樣）。也可以：兩支搖桿往「下、內」扳住，風扇轉起來就放開。','sw'],
      rc:['兩支搖桿往「下、內」扳','油門拉到底，左桿往右下、右桿往左下扳住；看到風扇轉起來、聽到馬達聲（約 1 秒）就放開。','csc'],
      pad:s._yFree?[`按 ${Y} 起槳`,'也可以：兩支搖桿都往「下、內」扳住，風扇轉起來（約 1 秒）就放開（跟遙控器一樣）。','csc']
        :['兩支搖桿往「下、內」扳','左桿扳到右下角、右桿扳到左下角扳住，風扇轉起來（約 1 秒）就放開。','csc'],
      kb:[`按 ${kb} 起槳`,`起槳時不要按油門（往上的鍵）。降落後再按一次 ${kb}＝停槳。`,null],
      touch:['點下面的「起槳」','起槳後馬達開始轉，才能推油門起飛。',null]}[m];
    // 多人：每一席只寫「它自己那個裝置」的起槳方法
    const meth=x=>({switch:'撥起「起槳撥桿」',rc:'兩支搖桿往下內扳住',pad:x._yFree?`按 ${this._yName(x)}`:'兩支搖桿往下內扳住',kb:`按 ${KB_NAME[x.kbCode]||'E'}`,touch:'點「起槳」'}[x.m]||'');
    const seats=`<div class="seats">${act.map(x=>`<span>${x.label}：${x.armed?'<span class="nd-fan">✣</span> 好了':'🔒 '+meth(x)}</span>`).join('')}</div>`
      +`<div class="s">每一席都起槳後才開始。</div>`;
    const ph={kb:'暫停：按 Esc',touch:'',pad:`暫停：按 ${this._yName(s)==='△'?'○':'B'}`,switch:s._cfg?.ctx?'暫停：按中央鍵':'暫停：按返回鍵',rc:s._cfg?.ctx?'暫停：按中央鍵':'暫停：按返回鍵'}[m]||'';
    const pic=big&&!this.many&&s._gpRef?'<div id="nd-arm-diag"></div>':(big&&!this.many&&D[2]&&!gest?this._svg(D[2]):'');
    const txt=`<h3>🔒 先起槳${this.many&&!(globalThis.__ndCountdown||globalThis.__ndCountdownSelf)?'，比賽才開始':''}</h3>`
      +(this.many?'':`<div class="d">${gest?'<span class="nd-fan">✣</span> 馬達啟動中…繼續扳住':D[0]}</div>`)
      +(gest?'<div class="bar"><i></i></div>':'')
      +(this.many?seats:`<div class="s">${D[1]}<br>${globalThis.__ndCountdown||globalThis.__ndCountdownSelf?'比賽照時間開始，還沒起槳的飛機會停在地上。':'起槳後才開始計時。'}降落後記得停槳；空中停槳飛機會直接掉下去。${this.forced&&!armModeOn()?'<br>（訓練關：起槳模式關掉時，這裡還是要起槳）':''}</div>`)
      +`<div class="bt">${!this.many&&(m==='touch'||m==='kb')?'<button id="nd-arm-btn" type="button">🔓 起槳</button>':''}<button id="nd-arm-pause" type="button">⏸ 暫停／返回</button></div>`
      +(ph?`<div class="ph">${ph}</div>`:'');
    this._el.innerHTML=pic?`<div class="cols"><div class="pic">${pic}</div><div class="txt">${txt}</div></div>`:txt;
    this._diag=null;
    const host=this._el.querySelector('#nd-arm-diag');
    if(host&&s._gpRef){ const gp=s._gpRef, cfg=s._cfg, mm=m;
      import('./controller-diagram.js').then(({buildDiagram,shapeFor})=>{ if(!host.isConnected)return;
        this._diag=buildDiagram(host,{shape:shapeFor(gp,cfg),gp,cfg});
        host.querySelectorAll('p').forEach(p=>p.remove());
        const svg=host.querySelector('svg'); if(!svg)return; svg.style.maxWidth='250px';
        const NS='http://www.w3.org/2000/svg', ring=(cx,cy,r,col)=>{ const c=document.createElementNS(NS,'circle'); c.setAttribute('cx',cx); c.setAttribute('cy',cy); c.setAttribute('r',r);
          c.setAttribute('fill','none'); c.setAttribute('stroke',col); c.setAttribute('stroke-width','3'); c.setAttribute('stroke-dasharray','5 4'); svg.appendChild(c); return c; };
        // 2026-11-30 設定檔有外觀（look）：照零件位置圈（座標系 900×600）
        if(cfg&&cfg.look){ for(const p of cfg.look.parts){
            if(p.type==='stick'){ const sx=p.side==='R'?-1:1; ring(p.x+sx*30,p.y+30,24,'#FFC85C'); }
            else if(p.fn==='arm'||p.flyFn==='arm')ring(p.x,p.y,p.type==='sw'?50:30,'#FFC85C'); }
          return; }
        // 手勢目標：兩支搖桿往「下、內」的位置（虛線圈），學生把搖桿頭推進圈裡
        for(const [id,sx] of [['L',1],['R',-1]]){ const d=svg.querySelector('#dot'+id); if(!d)continue; const r=+d.dataset.r;
          ring(+d.dataset.cx+sx*r*0.72,+d.dataset.cy+r*0.72,13,'#FFC85C'); }
        // 撥桿／Y 鍵：圈出來
        const ab=cfg?.axBtns?.find(b=>b.fn==='arm'); if(ab){ const sw=svg.querySelector('[data-sw="'+ab.ax+'"]'); if(sw){ sw.setAttribute('stroke','#FFC85C'); sw.setAttribute('stroke-width','3'); } }
        else if(mm==='pad'&&s._yFree){ const y=svg.querySelector('[data-b="3"]'); if(y)ring(+y.getAttribute('cx'),+y.getAttribute('cy'),21,'#FFC85C'); }
      }).catch(()=>{}); }
  },
  _yName(s){ const gp=s._pad==null?null:this.input.gamepads().find(g=>g.index===s._pad); return gp&&/dualsense|dualshock|wireless controller|054c|playstation/i.test(gp.id)&&!/xbox|045e/i.test(gp.id)?'△':'Y'; },
  _svg(kind){
    if(kind==='sw')return `<svg width="120" height="70" viewBox="0 0 120 70"><rect x="10" y="10" width="100" height="50" rx="10" fill="#1d2a40" stroke="#8aa"/>
      <rect x="54" y="18" width="12" height="34" rx="6" fill="#0b1220" stroke="#8aa"/><circle cx="60" cy="26" r="7" fill="#ffb44a"/>
      <text x="60" y="66" fill="#cdd6e4" font-size="10" text-anchor="middle">撥到「開」</text></svg>`;
    const stick=(cx,dx)=>`<circle cx="${cx}" cy="30" r="24" fill="#1d2a40" stroke="#8aa"/><line x1="${cx-24}" y1="30" x2="${cx+24}" y2="30" stroke="#33445e"/><line x1="${cx}" y1="6" x2="${cx}" y2="54" stroke="#33445e"/>
      <g class="knob" style="--dx:${dx}px"><circle cx="${cx}" cy="30" r="8" fill="#ffb44a"/></g>`;
    return `<svg width="170" height="66" viewBox="0 0 170 66">${stick(40,14)}${stick(130,-14)}</svg>`;
  },
  /* 馬達聲：扳手勢時慢慢轉起來，起槳後怠速，推油門越高越尖；停槳就停（音效開關沿用 sfx.enabled，預設關） */
  _hum(act){
    const spin=Math.max(0,...act.map(s=>s._spin)), armed=act.filter(s=>s.armed);
    const want=sfx.enabled&&!this.modal()&&(armed.length||spin>0);
    if(!want){ if(this._osc){ try{ this._gn.gain.setTargetAtTime(0,sfx.ctx.currentTime,0.08); }catch{} const o=this._osc; this._osc=null; setTimeout(()=>{ try{o.stop();}catch{} },500); } return; }
    if(!this._osc){ if(!sfx._ensure())return; const c=sfx.ctx; this._osc=c.createOscillator(); this._osc.type='sawtooth';
      const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=900; this._gn=c.createGain(); this._gn.gain.value=0;
      this._osc.connect(f); f.connect(this._gn); this._gn.connect(sfx.bus('motor')||c.destination);   /* v3.2 馬達聲音量 */ this._osc.start(); }
    const c=sfx.ctx, th=Math.max(0,...armed.map(s=>Math.max(0,s._out?.throttle||0))), k=armed.length?1:spin;
    this._osc.frequency.setTargetAtTime(40+50*k+120*th,c.currentTime,0.05);
    this._gn.gain.setTargetAtTime(0.025*k+0.02*th,c.currentTime,0.05);
  },
};

/* 物理層共用：記下這台飛機屬於哪一席；停槳時回傳 true＝這一幀由這裡處理完（關卡原本的物理不跑）
   ・還沒起槳過（剛 reset，含出生點就在空中的關卡）：原地不動
   ・起槳過、在空中停槳：自由落下 */
export function armPhysics(drone,input,dt){
  const s=input&&input._arm; if(!s)return false;
  if(s.drone!==drone){ s.drone=drone; const lead=drone._armSeat;
    if(lead&&lead!==s&&lead.drone===drone&&performance.now()-lead._lastT<3000){
      // 同一台飛機的第二個裝置：共用起槳狀態。主要那一席（提示照它的裝置寫）優先給手把／觸控，鍵盤當跟隨
      if(lead.m==='kb'&&s.m!=='kb'){ s.leader=null; s._own=lead.S; lead.leader=s; drone._armSeat=s; }
      else s.leader=lead;
    }else{ s.leader=null; drone._armSeat=s; } }
  if(s._needDrop&&!s.armedOnce){ s._needDrop=false; dropToGround(drone); }
  if(s.armed)return false;
  if(s.armedOnce&&s.airborne()){ drone.vel.y-=9.8*dt; drone.vel.x*=Math.pow(0.7,dt); drone.vel.z*=Math.pow(0.7,dt); drone.pos.addScaledVector(drone.vel,dt);
    const g=drone.groundY??0.15; if(drone.pos.y<g){ drone.pos.y=g; drone.vel.set(0,0,0); } return true; }
  drone.vel.set(0,0,0); return true;
}
export function armReset(drone){ if(drone&&drone._armSeat)drone._armSeat.reset(); }

/* 2026-11-29 老師：「有起槳，所有飛機啟動時應該貼地」——原本很多關出生點在半空中，無定高時一拉油門就整台掉下去。
   新的一局開始（還沒起槳）時，從出生點往正下方找地面（場景裡第一個實心的面：地板、地形、停機墊、屋頂），把飛機放上去。
   略過：看不見的、線、點、文字標籤、半透明區域（懸停圈、穿環門）、斜面、飛機自己（位置跟 drone.pos 一樣的那組模型）。 */
let _ray=null, _down=null, _o=null;
function solid(o){
  if(!o.isMesh||o.isSprite||o.isInstancedMesh&&!o.count)return false;
  for(let p=o;p;p=p.parent)if(p.visible===false)return false;
  const ms=Array.isArray(o.material)?o.material:[o.material];
  return ms.some(m=>m&&!(m.transparent&&(m.opacity??1)<0.35)&&m.visible!==false&&!m.wireframe);
}
export function dropToGround(drone){
  const g0=drone.groundY??0.15, eng=globalThis.__ndEngine;
  let y=g0;
  if(THREE&&!_ray){ _ray=new THREE.Raycaster(); _down=new THREE.Vector3(0,-1,0); _o=new THREE.Vector3(); }
  if(eng&&eng.scene&&_ray){
    _o.copy(drone.pos); _o.y+=0.05; _ray.set(_o,_down); _ray.far=300; _ray.camera=eng.camera;   // 場景裡有文字標籤（Sprite）時一定要給 camera，不然會整個當掉（11-29 競速關畫面全黑）
    let hits=[]; try{ hits=_ray.intersectObjects(eng.scene.children,true); }catch(e){ console.warn('[arming] 貼地偵測失敗，維持出生點',e); }
    const root=o=>{ while(o.parent&&o.parent!==eng.scene)o=o.parent; return o; };
    for(const h of hits){ if(h.distance<0.1)continue; if(!solid(h.object))continue;
      const r=root(h.object); if(r.position.distanceTo(drone.pos)<0.05)continue;   // 飛機自己（關卡每幀把機體放在 drone.pos） if(h.face&&h.face.normal){ const n=h.face.normal.clone().transformDirection(h.object.matrixWorld); if(n.y<0.5)continue; }
      y=Math.max(g0,h.point.y+((g0>0.05&&g0<1)?g0:0.3)); break; }   // 離地距離：飛機自己的貼地高度；地形關（minY 設很低）用 0.3 m，免得一開始就算碰撞
  }
  if(drone.pos.y>y+0.05){ drone.pos.y=y; drone.vel.set(0,0,0); if(drone.prevZ!=null)drone.prevZ=drone.pos.z; }
}
