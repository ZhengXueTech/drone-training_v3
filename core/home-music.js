/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* core/home-music.js — 首頁背景音樂（2026-11-29 老師：大圖效果很好，加背景音效更好）
   全部用 WebAudio 即時合成（不用音檔：沒有版權問題、離線版也能用）：
     慢速電子氛圍——Am–F–C–G 和弦鋪底（兩層微微走音的鋸齒波＋低通）＋三角波琶音＋低音。
   跟全站音效開關同一個（nd.settings.audio，預設關）；瀏覽器規定要先有一次點擊／按鍵才能出聲。 */
import { sfx } from './audio.js';

const BPM=84, STEP=60/BPM/2;   // 八分音符
const CH=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];   // Am F C G（MIDI）
const f=m=>440*Math.pow(2,(m-69)/12);
let timer=null, master=null, nextT=0, step=0, voices=[];

function pad(c,t,dur,notes){
  for(const n of notes)for(const det of [-6,6]){
    const o=c.createOscillator(), g=c.createGain(), lp=c.createBiquadFilter();
    o.type='sawtooth'; o.frequency.value=f(n); o.detune.value=det;
    lp.type='lowpass'; lp.frequency.setValueAtTime(500,t); lp.frequency.linearRampToValueAtTime(900,t+dur/2); lp.frequency.linearRampToValueAtTime(500,t+dur);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(0.018,t+0.8); g.gain.setValueAtTime(0.018,t+dur-0.8); g.gain.linearRampToValueAtTime(0,t+dur);
    o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t+dur+0.05);
  }
}
function pluck(c,t,n,v=0.05,type='triangle',len=0.5){
  const o=c.createOscillator(), g=c.createGain(); o.type=type; o.frequency.value=f(n);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+0.01); g.gain.exponentialRampToValueAtTime(0.0005,t+len);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+len+0.05);
}
function schedule(){
  const c=sfx.ctx; if(!c)return;
  while(nextT<c.currentTime+0.6){
    const bar=Math.floor(step/8)%4, inBar=step%8, ch=CH[bar];
    if(inBar===0){ pad(c,nextT,STEP*8,ch); pluck(c,nextT,ch[0]-24,0.07,'sine',STEP*7); }
    if(inBar===4)pluck(c,nextT,ch[0]-24,0.05,'sine',STEP*3);
    const arp=[0,1,2,1,0,2,1,2][inBar], up=(Math.floor(step/32)%2)?12:0;
    pluck(c,nextT,ch[arp]+12+up,inBar%2?0.025:0.04);
    nextT+=STEP; step++;
  }
}
export function musicPlaying(){ return !!timer; }
export function musicStart(){
  if(timer||!sfx.enabled||!sfx._ensure())return;
  const c=sfx.ctx; master=c.createGain(); master.gain.setValueAtTime(0,c.currentTime); master.gain.linearRampToValueAtTime(0.9,c.currentTime+2);
  master.connect(c.destination); nextT=c.currentTime+0.1; step=0;
  timer=setInterval(schedule,150); schedule();
}
export function musicStop(){
  if(!timer)return; clearInterval(timer); timer=null;
  const c=sfx.ctx, m=master; try{ m.gain.cancelScheduledValues(c.currentTime); m.gain.setTargetAtTime(0,c.currentTime,0.3); }catch{}
  setTimeout(()=>{ try{ m.disconnect(); }catch{} },1500);
}
/* 首頁用：第一次點擊／按鍵／搖桿後，音效開著就開始；切到別的分頁自動停 */
export function musicAuto(){
  const go=()=>{ if(sfx.enabled&&!document.hidden)musicStart(); };
  ['pointerdown','keydown'].forEach(ev=>addEventListener(ev,go,{once:true}));
  const gpT=setInterval(()=>{ try{ if([...(navigator.getGamepads?.()||[])].some(g=>g&&g.buttons.some(b=>b.pressed))){ clearInterval(gpT); go(); } }catch{} },500);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)musicStop(); });
}
