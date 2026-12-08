/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   audio.js — Web Audio 程序合成音效庫（ES Module）
   newdrone Phase 1｜規劃書 §4、修改前檢查清單 #8
   ------------------------------------------------------------
   守則：
   - 預設關（nd.settings.audio 記憶開關，關卡暫停選單可切換）
   - AudioContext 首次使用者互動才初始化（瀏覽器 autoplay 政策）
   - 全部程序合成，零外部音檔——教室斷網照常
   用法：
     import { sfx } from '../core/audio.js';
     sfx.play('ring');            // enabled=false 時靜默略過
     sfx.setEnabled(true);        // 寫入 nd.settings.audio
   ============================================================ */
'use strict';

export const AUDIO_VERSION='1.0';
const STORE='nd.settings.audio';
/* v3.2（2026-12-06）音量分三條：音樂、音效、馬達聲（0～1）。總開關還是 nd.settings.audio（預設關）。
   每一類接到自己的「音量匯流排」（GainNode），改音量立刻生效。 */
const VOL_KEY='nd.settings.vol';
export const VOL_DEF={music:0.6,sfx:0.7,motor:0.6};

/* 音色表：每個音效 = 一組 [波形, 起頻, 終頻, 時長, 音量] 疊加 */
const PATCHES={
  ring:    [['sine',880,1320,0.18,0.25],['sine',1760,1760,0.10,0.10]],   // 穿環/檢查點
  ok:      [['sine',660,990,0.12,0.20]],                                  // 一般達成
  warn:    [['square',330,330,0.15,0.12]],                                // 警告
  fail:    [['sawtooth',220,110,0.35,0.22]],                              // 失敗/碰撞
  click:   [['square',990,990,0.04,0.10]],                                // UI 點擊
  lowbat:  [['square',440,330,0.22,0.15]],                                // 低電量（慢閃同步）
  charge:  [['sine',523,784,0.15,0.12]],                                  // 充電中提示
  finish:  [['sine',523,523,0.15,0.2],['sine',659,659,0.15,0.2],
            ['sine',784,784,0.3,0.2]],                                    // 完賽小和弦
  beep:    [['sine',660,660,0.22,0.22]],                                  // 2026-10-10 倒數 3、2、1
  go:      [['sine',1320,1320,0.45,0.25],['sine',1980,1980,0.3,0.10]],   // 2026-10-10 倒數 GO!
};

class Sfx{
  constructor(){
    this.ctx=null;
    try{this.enabled=JSON.parse(localStorage.getItem(STORE)||'false');}
    catch{this.enabled=false;}
    this._lowbatT=0;
    this.vol={...VOL_DEF}; try{ const v=JSON.parse(localStorage.getItem(VOL_KEY)||'null'); if(v&&typeof v==='object')for(const k in VOL_DEF)if(typeof v[k]==='number')this.vol[k]=Math.max(0,Math.min(1,v[k])); }catch{}
    this._bus={};
  }
  /* 音量匯流排：'music'｜'sfx'｜'motor'。要先 _ensure() 過 */
  bus(name){
    if(!this.ctx)return null;
    if(!this._bus[name]){ const g=this.ctx.createGain(); g.gain.value=this.vol[name]??1; g.connect(this.ctx.destination); this._bus[name]=g; }
    return this._bus[name];
  }
  setVolume(name,v){
    if(!(name in VOL_DEF))return;
    this.vol[name]=Math.max(0,Math.min(1,+v||0));
    try{ localStorage.setItem(VOL_KEY,JSON.stringify(this.vol)); }catch{}
    const b=this._bus[name]; if(b&&this.ctx)b.gain.setTargetAtTime(this.vol[name],this.ctx.currentTime,0.03);
    try{ dispatchEvent(new CustomEvent('nd-volume',{detail:{name,v:this.vol[name]}})); }catch{}
  }
  /* 首次互動才建 AudioContext（勿在載入時呼叫） */
  _ensure(){
    if(!this.ctx){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return false;
      this.ctx=new AC();
    }
    if(this.ctx.state==='suspended')this.ctx.resume();
    return true;
  }
  setEnabled(on){
    this.enabled=!!on;
    try{localStorage.setItem(STORE,JSON.stringify(this.enabled));}catch{}
    if(on)this._ensure();
    return this.enabled;
  }
  toggle(){ return this.setEnabled(!this.enabled); }
  play(name){
    if(!this.enabled)return;
    const patch=PATCHES[name];
    if(!patch||!this._ensure())return;
    const t0=this.ctx.currentTime;
    let delay=0;
    for(const [wave,f0,f1,dur,vol] of patch){
      const o=this.ctx.createOscillator(), g=this.ctx.createGain();
      o.type=wave;
      o.frequency.setValueAtTime(f0,t0+delay);
      if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(f1,1),t0+delay+dur);
      g.gain.setValueAtTime(vol,t0+delay);
      g.gain.exponentialRampToValueAtTime(0.001,t0+delay+dur);
      o.connect(g).connect(this.bus('sfx'));
      o.start(t0+delay); o.stop(t0+delay+dur+0.02);
      if(name==='finish')delay+=0.12;   // 完賽和弦琶音
    }
  }
  /* 2026-11-19 撞擊音效（core/feedback.js 呼叫）：一記低頻「咚」＋短促雜音，s＝0..1 力道 */
  hit(s=0.5,kind='wall'){
    if(!this.enabled||!this._ensure())return;
    const ctx=this.ctx, t0=ctx.currentTime, v=0.08+0.32*s;
    const o=ctx.createOscillator(), g=ctx.createGain();
    o.type='sine'; const f=kind==='drone'?170:kind==='floor'?90:130;
    o.frequency.setValueAtTime(f,t0); o.frequency.exponentialRampToValueAtTime(f*0.45,t0+0.16);
    g.gain.setValueAtTime(v,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+0.2);
    o.connect(g).connect(this.bus('sfx')); o.start(t0); o.stop(t0+0.22);
    if(!this._noise){ const n=ctx.sampleRate*0.12|0, b=ctx.createBuffer(1,n,ctx.sampleRate), a=b.getChannelData(0);
      for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n); this._noise=b; }
    const ns=ctx.createBufferSource(), nf=ctx.createBiquadFilter(), ng=ctx.createGain();
    ns.buffer=this._noise; nf.type='bandpass'; nf.frequency.value=kind==='drone'?1800:1100; nf.Q.value=0.8;
    ng.gain.setValueAtTime(v*0.7,t0); ng.gain.exponentialRampToValueAtTime(0.001,t0+0.1);
    ns.connect(nf).connect(ng).connect(this.bus('sfx')); ns.start(t0);
  }
  /* v3.2（2026-12-06）進球歡呼：一段觀眾聲（濾過的雜訊慢慢湧起再散掉）＋一個上揚的和弦；s＝0..1 大小 */
  cheer(s=1){
    if(!this.enabled||!this._ensure())return;
    const ctx=this.ctx, t0=ctx.currentTime, out=this.bus('sfx'), dur=2.2;
    const n=ctx.sampleRate*dur|0, b=ctx.createBuffer(1,n,ctx.sampleRate), a=b.getChannelData(0);
    for(let i=0;i<n;i++)a[i]=Math.random()*2-1;
    const src=ctx.createBufferSource(), bp=ctx.createBiquadFilter(), g=ctx.createGain();
    src.buffer=b; bp.type='bandpass'; bp.frequency.value=900; bp.Q.value=0.6;
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(0.18*s,t0+0.35); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(bp).connect(g).connect(out); src.start(t0); src.stop(t0+dur);
    [523,659,784].forEach((f,i)=>{ const o=ctx.createOscillator(), og=ctx.createGain(); o.type='triangle';
      o.frequency.setValueAtTime(f,t0+0.05+i*0.08); og.gain.setValueAtTime(0.0001,t0); og.gain.setValueAtTime(0.12*s,t0+0.05+i*0.08);
      og.gain.exponentialRampToValueAtTime(0.0001,t0+0.9+i*0.08); o.connect(og).connect(out); o.start(t0); o.stop(t0+1.1); });
  }
  /* 低電量提醒節流（每 2.5 秒最多一次），關卡迴圈可每幀呼叫 */
  lowBatteryTick(dt,pct){
    if(pct>20){this._lowbatT=0;return;}
    this._lowbatT-=dt;
    if(this._lowbatT<=0){this._lowbatT=2.5;this.play('lowbat');}
  }
}

export const sfx=new Sfx();
