/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* core/home-music.js — 首頁背景音樂（2026-11-29 老師：大圖效果很好，加背景音效更好）
   全部用 WebAudio 即時合成（不用音檔：沒有版權問題、離線版也能用）：
     電子氛圍——和弦鋪底（兩層微微走音的鋸齒波＋低通）＋琶音＋低音；四首輪流（見 TRACKS）。
   跟全站音效開關同一個（nd.settings.audio，預設關）；瀏覽器規定要先有一次點擊／按鍵才能出聲。 */
import { sfx } from './audio.js';

/* 2026-11-30 學生喜歡背景音樂 → 老師同意多幾首：四首輪流播（每首約 45～60 秒，換曲時接著下一首），
   下次打開從下一首開始（nd.musicTrack）。每首＝和弦進行＋速度＋琶音音色＋琶音型。 */
const TRACKS=[
  {name:'夜航',bpm:84, ch:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],arp:[0,1,2,1,0,2,1,2],wave:'triangle',loops:4},              // Am F C G
  {name:'起飛',bpm:104,ch:[[48,52,55],[55,59,62],[57,60,64],[53,57,60]],arp:[0,2,1,2,0,2,1,2],wave:'square',vol:0.6,loops:5},     // C G Am F
  {name:'晨霧',bpm:72, ch:[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]],arp:[0,2,3,1,0,3,2,1],wave:'sine',vol:1.3,loops:3},  // Fmaj7 Em7 Dm7 Cmaj7
  {name:'霓虹',bpm:96, ch:[[52,55,59],[48,52,55],[55,59,62],[50,54,57]],arp:[0,1,2,0,1,2,0,2],wave:'sawtooth',vol:0.45,loops:4},   // Em C G D
];
const f=m=>440*Math.pow(2,(m-69)/12);
let timer=null, master=null, nextT=0, step=0, voices=[], ti=0;
const TK='nd.musicTrack';
try{ ti=(+localStorage.getItem(TK)||0)%TRACKS.length; }catch{}
export function musicTrackName(){ return TRACKS[ti].name; }

function pad(c,t,dur,notes){
  for(const n of notes)for(const det of [-6,6]){
    const o=c.createOscillator(), g=c.createGain(), lp=c.createBiquadFilter();
    o.type='sawtooth'; o.frequency.value=f(n); o.detune.value=det;
    lp.type='lowpass'; lp.frequency.setValueAtTime(500,t); lp.frequency.linearRampToValueAtTime(900,t+dur/2); lp.frequency.linearRampToValueAtTime(500,t+dur);
    const pk=notes.length>3?0.013:0.018;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(pk,t+0.8); g.gain.setValueAtTime(pk,t+dur-0.8); g.gain.linearRampToValueAtTime(0,t+dur);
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
    const T=TRACKS[ti], STEP=60/T.bpm/2;
    const bar=Math.floor(step/8)%T.ch.length, inBar=step%8, ch=T.ch[bar];
    if(inBar===0){ pad(c,nextT,STEP*8,ch); pluck(c,nextT,ch[0]-24,0.07,'sine',STEP*7); }
    if(inBar===4)pluck(c,nextT,ch[0]-24,0.05,'sine',STEP*3);
    const arp=T.arp[inBar]%ch.length, up=(Math.floor(step/32)%2)?12:0, v=T.vol||1;
    pluck(c,nextT,ch[arp]+12+up,(inBar%2?0.025:0.04)*v,T.wave,T.wave==='sine'?0.8:0.5);
    nextT+=STEP; step++;
    // 這首播完幾輪 → 下一首（在小節開頭換，聽起來是接著的）
    if(step>=T.loops*T.ch.length*8){ step=0; ti=(ti+1)%TRACKS.length; try{ localStorage.setItem(TK,String((ti+1)%TRACKS.length)); }catch{} }
  }
}
export function musicPlaying(){ return !!timer; }
export function musicStart(){
  if(timer||!sfx.enabled||!sfx._ensure())return;
  const c=sfx.ctx; master=c.createGain(); master.gain.setValueAtTime(0,c.currentTime); master.gain.linearRampToValueAtTime(0.9,c.currentTime+2);
  master.connect(sfx.bus('music')||c.destination); nextT=c.currentTime+0.1; step=0;   // v3.2：接音樂音量
  try{ localStorage.setItem(TK,String((ti+1)%TRACKS.length)); }catch{}   // 下次打開從下一首開始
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
