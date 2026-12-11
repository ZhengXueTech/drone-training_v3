/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/match.js — 戰術 AI 對戰引擎
   · 兩隊對稱：同一套 AI，戰術決定每台機的任務（plan.js TACTICS）
   · 動作邏輯參考 core/systems/ai.js（互卡脫離、被撞進自家環的繞出、守門封射門線），改寫成哪一隊都能用；不改 core。
     機體、碰撞、進球判定直接用 core（hitFx 開著＝撞擊後會滾地／卡網／翻落）。
   · 規則：只有前鋒穿門得分；得分後該隊「全部」退回自家半場（教育部賽規），每台回到半場就恢復任務，
     全隊回完前鋒才能再進攻；回防中不能擋；非前鋒不進自家環防守；倒地的敵機可以繼續撞。
   · 可重現：固定步長 1/120 秒＋種子亂數（Math.random 暫時替換）
   2026-12-03 第 4 步：比賽目標自動換戰術（轉折，ctx.eff）、劫匪 A 埋伏夾殺／B 趁空攻門（ctx.rob）、消耗、全隊守門
   2026-12-03 第 2 步：
   · 前鋒＝選手級刷分循環（穿門→從環旁繞回半場→立刻再攻），沒人擋約 2.4 秒一分
   · 雙守門（站位前後／左右，補位）；全攻＝三台撞對方守門機（倒地也打）；雙攻擊＝開路＋時間差
   · 個人動作：進門方向（正面／上／下／左下／右下）、被撞進自家環從哪一邊繞出
   ============================================================ */
import * as THREE from 'three';
import { FIELD, SoccerDrone, resolveCollisions, checkGoal, SOCCER_FEEL, TA } from '../../core/systems/soccer.js';
import { moveTo, aiMachine, AI_DIFF } from '../../core/systems/ai.js';
import { TACTICS, TKEYS, J, LEAD, STALL_T } from './plan.js';

export const DT=1/120, REC_EVERY=2, RDT=DT*REC_EVERY, REC=6;
const F=FIELD, D=AI_DIFF.med;
/* 可調參數——依老師提供的真實數字校正（選手級無人擋 2.4 秒一分；雙守門一節 < 20 分） */
export const TUNE={look:0.1, gk:9, block:12, pounce:0.6, lineD:0.32, line2:0.85, lr:0.14, fast:20, pre:0.55, sw:0.4, back:1.2, thru:0.8, give:0.5, commit:0.2, gap:0.02, ram:6, g3:1.4, assist:2.0};
/* 檔位：AI 的 aiMachine 只認 easy/med/hard（一～三檔）。四檔（＝玩家四檔、最高速）在戰術板內補一個設定名，
   只加在 AI_DIFF 這個共用物件上（執行期、本頁內），不改 core 檔案。見交接檔「需要主線支援」。 */
if(!AI_DIFF.tacticsG4) AI_DIFF.tacticsG4={...AI_DIFF.hard,gm:1};
const GEAR_DIFF={1:'easy',2:'med',3:'hard',4:'tacticsG4'}, SF={slow:0.55,std:1,race:1.8};   // slow＝PVP「入門有刷」（戰術對戰用）
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

const _t=new THREE.Vector3(), _p=new THREE.Vector3(), _q=new THREE.Vector3();
const sgn=d=>d.team===TA?1:-1;
const inField=v=>{ v.x=clamp(v.x,-F.HW+F.BR*2,F.HW-F.BR*2); v.y=clamp(v.y,F.BR+.05,F.FH-F.BR-.1); v.z=clamp(v.z,-F.HL+F.BR*2,F.HL-F.BR*2); return v; };
const pred=(o,t)=>_p.copy(o.pos).addScaledVector(o.vel,t);
const down=o=>o.rollT>0||o.netT>0||o.dropT>0;                         // 倒地／卡網／翻落中
const busy=o=>down(o)||o.knockT>0||(o._exitT||0)>0;                   // 暫時不能守（被撞開、繞出中）
function seen(d,o,dt,t){ d._lookT=(d._lookT||0)-dt;
  if(d._lookT<=0||!d._seen){ d._seen=(d._seen||new THREE.Vector3()).copy(o.pos).addScaledVector(o.vel,t); d._lookT=TUNE.look; }
  return _p.copy(d._seen); }
const jobOf=(ctx,d)=>TACTICS[ctx.eff[d.team]].jobs[d.role];   // eff＝當下實際用的戰術（比賽目標可能自動換過）
/* 點 o 是否擋在 a→b 線段上（橫向距離小於兩顆球） */
function blocks(a,b,o){ const abx=b.x-a.x, aby=b.y-a.y, abz=b.z-a.z, L2=abx*abx+aby*aby+abz*abz||1e-6;
  const t=((o.x-a.x)*abx+(o.y-a.y)*aby+(o.z-a.z)*abz)/L2; if(t<0.05||t>1.05)return false;
  const px=a.x+abx*t-o.x, py=a.y+aby*t-o.y, pz=a.z+abz*t-o.z; return Math.hypot(px,py,pz)<F.BR*2+TUNE.gap; }
/* 某隊目前在守門的機（非前鋒、離自家球門 1.6 m 內），最靠近球門的排前面 */
function guardsOf(drones,team){
  const gz=team===TA?-F.GZ:F.GZ;
  return drones.filter(o=>o.team===team&&o.role!=='striker'&&!o.mustReturn&&Math.abs(o.pos.z-gz)<1.6)
    .sort((a,b)=>(Math.abs(a.pos.z-gz)+Math.abs(a.pos.x)*.5+Math.abs(a.pos.y-F.GY)*.5)-(Math.abs(b.pos.z-gz)+Math.abs(b.pos.x)*.5+Math.abs(b.pos.y-F.GY)*.5));
}

/* ── 守門（keeper／guard2）：雙守門依站位分前後或左右；隊友不能守時自己補到主位 ── */
/* 12/10 個人設定 */
const GK_RANGE={auto:[0.3,1.1],near:[0.3,0.35],mid:[0.3,0.6],far:[0.6,1.1]};   // 撲擋時迎出去的距離範圍（離自家環面）
function nextTry(d,T){   // 前鋒被擋後先換什麼：both＝換邊＋換高度（原本）、side＝只換邊、height＝只換高度、back＝先退遠（不換）
  const R=T.regroup||'both'; d.tries=(d.tries||0)+1;
  const side=-(d.lane||(d.pos.x>=0?1:-1)), keep=(d.lane||(d.pos.x>=0?1:-1));
  d.lane=(R==='both'||R==='side')?side:keep;
  d.hy=(R==='both'||R==='height')?[0.3,-0.3,0][d.tries%3]:0;
  d.aiState='regroup'; d._pre=null; d._chT=0; }
const backOf=T=>T.regroup==='back'?1.6:1.0;   // 重整時退到門前幾 m
function hardNow(d,T,nOpeners){   // 這一次要不要硬衝（不找空檔，直接撞過去）
  const R=T.ram||'auto', k=d.tries||0;
  if(R==='never') return false;
  if(R==='auto') return !nOpeners&&k%TUNE.ram===TUNE.ram-1;   // 原本：只有自己一台攻時每 TUNE.ram 次
  const N=+String(R).replace('r',''); return k%N===N-1; }
function guard(d,ctx,second){
  const {drones,dt}=ctx, s=sgn(d), ownZ=-s*F.GZ, T=ctx.teams[d.team];
  const mates=drones.filter(o=>o.team===d.team&&o!==d&&o.role!=='striker'&&['keeper','guard2','flex'].includes(jobOf(ctx,o))&&(jobOf(ctx,o)!=='flex'||o._flexGuard));
  const partner=mates[0], alone=(!partner||busy(partner)||partner.mustReturn)&&!(T.cover==='spot'&&partner);   // 12/10 個人設定：隊友被撞開時「守自己原位」就不補到正中
  const slot=alone?'main':(second?'second':'main');
  const oppS=drones.find(o=>o.team!==d.team&&o.role==='striker');
  const threat=oppS&&!oppS.mustReturn&&(oppS.pos.z*s)<0.3;
  const P=threat?seen(d,oppS,dt,0.3):_p.set(0,F.GY,0);
  const at=(dist)=>{ const lineZ=ownZ+s*dist, t=clamp((P.z-lineZ)/((P.z-ownZ)||1e-3),0,1);
    return _t.set(P.x+(0-P.x)*t,P.y+(F.GY-P.y)*t,lineZ); };
  let job=alone&&partner&&busy(partner)?J['補位']:J['守門'];
  if(slot==='main') at(TUNE.lineD);
  else if(T.stance==='fb') at(TUNE.line2);
  else { at(TUNE.lineD+0.05); _t.x+=(second?1:-1)*TUNE.lr*s; }
  if(slot==='main'&&T.stance==='lr'&&!alone) _t.x+=-TUNE.lr*s;
  // 撲擋：對方前鋒很近了 → 往他預判的路線擋（不進自家環：離環面至少 0.3 m）
  const reach=slot==='second'&&T.stance==='fb'?TUNE.pounce+0.2:TUNE.pounce;
  // 撲擋：沿著「前鋒→球門中心」那條線往前迎上去（不直接撲向前鋒本人，免得被引開、把中間讓出來）；離環面至少 0.3 m
  if(threat&&d.pos.distanceTo(oppS.pos)<reach*(T.gkDist==='far'?1.4:1)){ const pd=Math.abs(P.z-ownZ), GK=GK_RANGE[T.gkDist]||GK_RANGE.auto; at(clamp(pd-0.25,GK[0],GK[1]));   // 12/10 個人設定：撲擋距離
    if(slot==='second'&&T.stance==='lr'&&!alone)_t.x+=TUNE.lr*s*0.5; return [inField(_t),TUNE.block,J['撲擋']]; }
  return [inField(_t),TUNE.gk,threat?job:J['守門']];
}

/* ── 前鋒：選手級刷分循環＋進門方向＋（雙攻擊／全攻）等開路的時間差 ── */
function striker(d,ctx){
  const {drones}=ctx, s=sgn(d), attkZ=s*F.GZ, T=ctx.teams[d.team], tac=ctx.eff[d.team];
  const left=s;   // 飛手的左手邊＝世界 +X×s
  const E={front:[0,0],top:[0,.32],bottom:[0,-.32],lowL:[.25*left,-.25],lowR:[-.25*left,-.25]}[T.entry]||[0,0];
  const pre=_q.set(E[0],F.GY+E[1],attkZ-s*TUNE.pre);
  const toPlane=(attkZ-d.pos.z)*s;
  if(ctx.returning[d.team]) return [inField(_t.set(d.pos.x,F.GY,-s*0.3)),TUNE.fast,J['待命']];
  // 雙攻擊／全攻：有對方守門機時，先跟著開路機，等它撞到守門機再過「時間差」才衝
  const guards=guardsOf(drones,1-d.team), ts=ctx.ts[d.team];
  const openers=drones.filter(o=>o.team===d.team&&o!==d&&['opener','raid'].includes(jobOf(ctx,o))&&!o.mustReturn&&!down(o));
  if((tac==='dblAtk'||tac==='allIn'||(tac==='balance'&&openers.some(o=>!o._flexGuard)))&&guards.length&&openers.length&&d.aiState!=='charge'){
    if(ts.waitFrom==null) ts.waitFrom=ctx.t;
    const go=(ts.hitT!=null&&ctx.t-ts.hitT>=T.delay)||ctx.t-ts.waitFrom>3.5;
    if(!go){ const op=openers[0];
      if(T.stance==='lr'){ const side=op.pos.x*s>=0?-1:1; _t.set(op.pos.x+side*s*0.5,F.GY,op.pos.z-s*0.15); }
      else _t.set(op.pos.x,F.GY,op.pos.z-s*0.55);
      _t.z=Math.min(_t.z*s,F.GZ-0.75)*s;
      return [inField(_t),TUNE.fast,ts.hitT!=null?J['等時機']:J['跟隨']]; }
    d.aiState='charge';
  }
  // 已經跑到對方球門後面（沒進）：從環旁邊繞回前面，不從環中間倒穿
  if(toPlane<0){ const sx=d.pos.x>=0?1:-1; d.aiState=null;
    if(Math.hypot(d.pos.x,d.pos.y-F.GY)<F.GO+F.BR+0.2) return [inField(_t.set(sx*(F.GO+F.BR+0.3),F.GY,d.pos.z)),TUNE.fast,J['進攻']];
    return [inField(_t.set(sx*(F.GO+F.BR+0.3),F.GY,attkZ-s*0.6)),TUNE.fast,J['進攻']]; }
  // 衝門失敗（被撞開、在門口被推回來、或衝太久沒穿過）→ 退開、換一邊＋換高度重來，不在門口同一個位置來回撞
  //（2026-12-03 老師回報：沒進被撞出一次後，前鋒會在球門同高度來回、X 不會改變對準）
  if(d.aiState==='charge'){ d._chT=(d._chT||0)+ctx.dt;
    if(toPlane<TUNE.pre+0.35&&(d.knockT>0||d.vel.z*s<-0.4||d._chT>2.5)){
      nextTry(d,T); } }
  if(d.aiState==='regroup'){
    _t.set(d.lane*0.6,clamp(F.GY+d.hy,F.BR+.15,F.FH-F.BR-.15),attkZ-s*backOf(T));
    if(d.pos.distanceTo(_t)>0.3) return [inField(_t),TUNE.fast,J['重整']];
    d._pre=new THREE.Vector3(d.lane*0.28,F.GY+d.hy*0.7,attkZ-s*TUNE.pre); d.aiState='charge'; d._chT=0;
  }
  if(d._pre) pre.copy(d._pre);
  // 衝門：先到對準點（第一次依「進門方向」，重整後依新的那一邊），再直直穿過去
  if(d.aiState==='charge'){
    if(toPlane<-0.05||toPlane>3.2){ d.aiState=null; d._pre=null; d._chT=0; ts.hitT=null; ts.waitFrom=null; }
    else if(d.pos.distanceTo(pre)<TUNE.sw||toPlane<TUNE.pre-0.05){
      // 最後衝刺前看一眼：穿門路線上有對方守門機擋著（而且它沒倒地）→ 不硬撞，退開換角度等空檔
      if(toPlane>TUNE.commit&&!hardNow(d,T,openers.length)&&guards.some(o=>!down(o)&&blocks(d.pos,_p.set(0,F.GY,attkZ),o.pos))){   // 自己一台攻（沒有開路機）時，連續找空檔都沒有 → 每 TUNE.ram 次硬衝一次撞開守門
        nextTry(d,T);
        return [inField(_t.set(d.lane*0.6,F.GY+d.hy,attkZ-s*backOf(T))),TUNE.fast,J['重整']]; }
      return [_t.set(0,F.GY,attkZ+s*TUNE.thru),TUNE.fast,J['衝門']];   // 穿過去的目標放在球門後面，不在門口減速
    }
  }
  // 對方守門機擋在對準點前面 → 從旁邊繞（換到另一側的對準點）
  const g=guards[0];
  if(g&&toPlane>TUNE.pre){ const lat=g.pos.x-pre.x, lv=g.pos.y-pre.y, dz=(g.pos.z-d.pos.z)*s;
    if(dz>0&&Math.hypot(lat,lv)<F.BR*2.4){ const side=lat>0?-1:1; pre.x=clamp(g.pos.x+side*0.32,-F.HW+F.BR*2,F.HW-F.BR*2); } }
  if(d.aiState!=='charge'){ d.aiState='charge'; d._chT=0; }
  return [inField(_t.copy(pre)),TUNE.fast,J['進攻']];
}

function think(d,ctx){
  const {drones,dt}=ctx, s=sgn(d), myTeam=d.team, oppTeam=1-myTeam, T=ctx.teams[myTeam];
  const attkZ=s*F.GZ, ownZ=-s*F.GZ;
  d._exitT=Math.max(0,(d._exitT||0)-dt);
  // ① 互卡脫離
  if(d._unstickT>0){ d._unstickT-=dt; const u=d._unstickDir;
    return [_t.set(d.pos.x+u[0]*0.6,d.pos.y+u[1]*0.3,d.pos.z+u[2]*0.25),7,J['脫困']]; }
  { let foe=null; for(const o of drones){ if(o.team!==myTeam&&!down(o)&&d.pos.distanceTo(o.pos)<F.BR*2+0.04){ foe=o; break; } }
    const raiding=['raid','opener','plug'].includes(jobOf(ctx,d))||(d.role===(T.grapBy||'support')&&T.grap&&T.grap!=='none');
    if(foe&&!raiding){ if(!d._stuckRef){ d._stuckRef=d.pos.clone(); d._stuckT=0; } d._stuckT+=dt; } else { d._stuckRef=null; d._stuckT=0; }
    if(d._stuckT>0.45&&d.pos.distanceTo(d._stuckRef)>0.15){ d._stuckRef.copy(d.pos); d._stuckT=0; }
    if(d._stuckT>0.45){ d._stuckRef=null;
      const sx=Math.abs(d.pos.x-foe.pos.x)>0.02?Math.sign(d.pos.x-foe.pos.x):(d.i%2?1:-1), sx2=Math.abs(d.pos.x+sx*0.6)>F.HW-F.BR*2?-sx:sx;
      d._unstickDir=[sx2,d.role==='striker'?1:0,-s]; d._unstickT=0.5; d._stuckT=0; d.aiState=null; } }

  // ② 得分後回防：從環旁邊繞出來（不從環中間倒穿），越過中線
  if(d.mustReturn){
    const behind=(d.pos.z-attkZ)*s>-0.15, nearRing=Math.hypot(d.pos.x,d.pos.y-F.GY)<F.GO+F.BR+0.2;
    const sx=d.pos.x>=0?1:-1;
    if(behind&&nearRing) return [inField(_t.set(sx*(F.GO+F.BR+0.3),clamp(d.pos.y,F.GY-.3,F.GY+.3),d.pos.z)),TUNE.fast,J['回防']];
    if(d.role==='striker') return [inField(_t.set(sx*0.7,F.GY,-s*TUNE.back)),TUNE.fast,J['回防']];   // 目標放遠一點，過中線前不減速
    return [inField(_t.set(d.i%3===1?-0.5:0.5,F.GY,-s*0.6)),TUNE.fast*0.7,J['回防']];
  }

  // ③ 被撞進自家球門（非前鋒）：往後穿過去，再從「個人動作」指定的那一邊繞回
  if(d.role!=='striker'){
    const dz=(d.pos.z-ownZ)*s, r=Math.hypot(d.pos.x,d.pos.y-F.GY), clear=F.GO+F.BR+0.12;
    const ex=(d.role==='support'?T.exitSup:T.exitDef)==='L'?s:-s;   // 飛手左手邊＝+X×s
    if(dz>-0.02&&dz<0.15&&r<F.GI+0.05){ d._exitT=0.3; return [_t.set(d.pos.x*0.5,F.GY+(d.pos.y-F.GY)*0.5,ownZ-s*0.45),6,J['繞出']]; }
    if(dz>-0.02&&dz<0.25&&r<F.GO+F.BR){ d._exitT=0.3; return [_t.set(d.pos.x,clamp(d.pos.y,F.BR+.1,F.FH-F.BR-.1),ownZ+s*0.5),6,J['繞出']]; }
    if(dz<=-0.02){ d._exitT=0.3;
      if(Math.abs(d.pos.x)<clear||Math.sign(d.pos.x)!==Math.sign(ex)) return [inField(_t.set(ex*(clear+0.08),clamp(d.pos.y,F.BR+.1,F.FH-F.BR-.1),ownZ-s*0.4)),TUNE.fast*0.6,J['繞出']];
      return [inField(_t.set(d.pos.x,clamp(d.pos.y,F.BR+.1,F.FH-F.BR-.1),ownZ+s*0.6)),TUNE.fast*0.6,J['繞出']]; }
  }

  const oppS=drones.find(o=>o.team===oppTeam&&o.role==='striker');
  const myS=drones.find(o=>o.team===myTeam&&o.role==='striker');
  // ④ 劫匪：對方得分正在回防 → 中線另一邊埋伏，過線就撞（回程中不能擋，過中線可以）
  const R=ctx.rob[myTeam];
  if(R&&!R.done&&R.who.includes(d.role)&&!ctx.returning[myTeam]){
    const tgt=R.target!=null?drones[R.target]:null, side=d.role==='striker'?1:-1;
    if(tgt&&R.crossT!=null){ pred(tgt,0.12); _t.copy(_p); _t.x+=side*0.05; _t.y=Math.max(_t.y,F.BR+.03);
      return [inField(_t),TUNE.fast,R.kind==='ambush'?J['夾殺']:J['攔路']]; }
    // 埋伏點：對方回防路線（從場邊那條走）在中線另一邊 0.35 m，左右各一台
    const ref=tgt||oppS, lane=ref?(ref.pos.x>=0?1:-1)*0.7:0;
    _t.set(lane+(R.who.length>1?side*0.6:(lane>0?-0.6:0.6)),ref?clamp(ref.pos.y,F.BR+.2,F.FH-.4):F.GY,s*0.35);
    return [inField(_t),TUNE.fast,J['埋伏']];
  }
  // ⑤ 依任務
  let job=jobOf(ctx,d);
  // 纏鬥（12/08，只有自由機）：纏對方守門機或前鋒；貼身撞（倒地也撞）或擋路（擋在它要去的地方）
  d._grapT=null;
  if(d.role===(T.grapBy||'support')&&T.grap&&T.grap!=='none'&&!ctx.returning[myTeam]){
    const tgt=T.grap==='striker'?(oppS&&!oppS.mustReturn?oppS:null)
      :(guardsOf(drones,oppTeam)[0]||drones.find(o=>o.team===oppTeam&&o.role==='defender'&&!o.mustReturn)||null);
    if(tgt){ d._grapT=tgt.i;
      if(T.grapStyle==='block'){
        if(T.grap==='striker'){   // 擋在對方前鋒往我方球門的路上（不進自家環：離環面至少 0.3 m）
          _q.set(0,F.GY,ownZ).sub(tgt.pos); const L=_q.length()||1; _t.copy(tgt.pos).addScaledVector(_q,Math.min(0.4,L*0.5)/L);
          if((_t.z-ownZ)*s<0.3)_t.z=ownZ+s*0.3; }
        else {   // 擋在對方守門機和它的球門之間（搶它的守門位置）
          _q.set(0,F.GY,attkZ).sub(tgt.pos); _t.copy(tgt.pos).addScaledVector(_q,0.4);
          if((attkZ-_t.z)*s<0.2)_t.z=attkZ-s*0.2; }
        return [inField(_t),TUNE.fast,J['擋路']]; }
      pred(tgt,0.15); _t.copy(_p); _t.y=Math.max(_t.y,F.BR+.03);
      return [inField(_t),TUNE.fast,down(tgt)?J['倒地']:J['纏鬥']]; } }
  if(job==='flex'){   // 均衡＝看情況：對方前鋒來了就當第二個守門，否則去開路（12/10 個人設定：回守時機、擋拆時機）
    const ownGoal=_q.set(0,F.GY,ownZ);
    d._flexGuard=!!(oppS&&!oppS.mustReturn&&(T.flexBack==='near'?oppS.pos.distanceTo(ownGoal)<2.0:oppS.pos.z*s<0.2));
    if(!d._flexGuard&&T.flexOpen==='stuck'){   // 前鋒被擋 2 次以上、或 10 秒沒進球才去擋拆；不然在中線附近待命
      const stuck=(myS&&(myS.tries||0)>=2)||ctx.t-(ctx.lastGoal[myTeam]||0)>10;
      if(!stuck){ _t.set(myS?-myS.pos.x*0.5:0,F.GY,s*0.3); return [inField(_t),TUNE.fast*0.6,J['待命']]; } }
    job=d._flexGuard?'guard2':'opener';
  }
  switch(job){
    case 'attack': return striker(d,ctx);
    case 'keeper': return guard(d,ctx,false);
    case 'guard2': return guard(d,ctx,true);
    case 'plug':{   // 前鋒卡門：停在自家球門環中間（規則只禁止非前鋒進自家環）；從場內那側進去
      const r=Math.hypot(d.pos.x,d.pos.y-F.GY), dz=(d.pos.z-ownZ)*s;
      if(r>F.GI&&dz<0.25) return [inField(_t.set(0,F.GY,ownZ+s*0.45)),TUNE.fast,J['卡門']];   // 還沒對準環中心：先到環前面
      return [_t.set(0,F.GY,ownZ),TUNE.fast*0.6,J['卡門']];
    }
    case 'guard3':{   // 全隊守門：前鋒在兩台守門機前面 1.4 m 擋對方前鋒的路線
      const threat=oppS&&!oppS.mustReturn&&(oppS.pos.z*s)<0.6, P=threat?seen(d,oppS,dt,0.3):_p.set(0,F.GY,0);
      const lineZ=ownZ+s*TUNE.g3, k=clamp((P.z-lineZ)/((P.z-ownZ)||1e-3),0,1);
      _t.set(P.x*(1-k),P.y+(F.GY-P.y)*k,lineZ);
      if(threat&&d.pos.distanceTo(oppS.pos)<0.7){ pred(oppS,0.15); _t.copy(_p); return [inField(_t),TUNE.block,J['撲擋']]; }
      return [inField(_t),TUNE.gk,J['後守']];
    }
    case 'opener':{   // 開路：前鋒進攻時衝去撞對方守門機（從前鋒不在的那一側）
      const g=guardsOf(drones,oppTeam)[0];
      // 12/10 前鋒是真人：看玩家動作配合（真人不照時間差）。玩家離對方球門 TUNE.assist 以內、而且正朝球門飛（或已經很近）才出手撞守門機；
      // 不然先在對方守門機旁邊（玩家不在的那一側、靠場內）待命。玩家被擋下來還在附近 → 繼續撞（補撞）。
      if(g&&myS&&myS.isPlayer&&!myS.mustReturn&&!ctx.returning[myTeam]){
        _q.set(0,F.GY,attkZ).sub(myS.pos); const dist=_q.length(); _q.divideScalar(dist||1);
        const toward=myS.vel?myS.vel.dot(_q):0;
        if(!(dist<TUNE.assist&&(toward>0.3||dist<1.2))){
          const side=g.pos.x>=myS.pos.x?1:-1; _t.set(clamp(g.pos.x+side*0.55,-F.HW+0.3,F.HW-0.3),g.pos.y,g.pos.z-s*0.45);
          return [inField(_t),TUNE.fast*0.7,J['等時機']]; } }
      if(g&&myS&&!myS.mustReturn&&!ctx.returning[myTeam]&&T.openStyle&&T.openStyle!=='keep'){   // 12/10 個人設定：開路撞法
        if(T.openStyle==='tap'&&d._hitT!=null&&ctx.t-d._hitT<1.0){   // 撞一下就走：撞到後退開 1 秒再回來
          const side=g.pos.x>=myS.pos.x?1:-1; _t.set(clamp(g.pos.x+side*0.6,-F.HW+0.3,F.HW-0.3),g.pos.y,g.pos.z-s*0.6); return [inField(_t),TUNE.fast,J['待命']]; }
        if(T.openStyle==='pin'){ _q.copy(g.pos).sub(d.pos); _q.y=0; const L=_q.length()||1; _t.copy(g.pos).addScaledVector(_q,0.3/L); _t.y=Math.max(g.pos.y,F.BR+.05);   // 纏住推開：一直往同一個方向推
          return [inField(_t),TUNE.fast,down(g)?J['倒地']:J['開路']]; }
        if(T.openStyle==='sink'){ _q.set(0,F.GY,attkZ).sub(g.pos); const L=_q.length()||1; _q.divideScalar(L);   // 撞進它的球門：先繞到守門機前面（場內那側），再往它的球門推
          _t.copy(g.pos).addScaledVector(_q,-0.4);
          if(d.pos.distanceTo(_t)>0.3&&d.pos.distanceTo(g.pos)>0.35) return [inField(_t),TUNE.fast,J['開路']];
          _t.copy(g.pos).addScaledVector(_q,0.35); return [inField(_t),TUNE.fast,down(g)?J['倒地']:J['開路']]; } }
      if(g&&myS&&!myS.mustReturn&&!ctx.returning[myTeam]){ pred(g,0.2); _t.copy(_p); _t.x+=(g.pos.x>=myS.pos.x?1:-1)*0.1; _t.y=Math.max(_t.y,F.BR+.05);
        return [inField(_t),TUNE.fast,down(g)?J['倒地']:J['開路']]; }
      if(myS){ _t.copy(myS.pos); _t.z-=s*.5; _t.x+=(d.i%3===1?-.35:.35); return [inField(_t),TUNE.fast*.6,J['待命']]; }
      return [_t.set(0,1.3,0),5,J['待命']];
    }
    case 'raid':{   // 全攻：兩台一起打對方守門機；倒地也繼續撞（自由機打第一台、防守機打第二台，沒有第二台就一起打）
      const gs=guardsOf(drones,oppTeam);
      const g=d.role==='defender'&&gs[1]?gs[1]:gs[0];
      if(g&&!ctx.returning[myTeam]){ pred(g,0.15); _t.copy(_p); _t.x+=(d.role==='defender'?-0.06:0.06); _t.y=Math.max(_t.y,F.BR+.03);
        return [inField(_t),TUNE.fast,down(g)?J['倒地']:J['突擊']]; }
      return [inField(_t.set(d.role==='defender'?-.4:.4,F.GY,s*0.9)),TUNE.fast*.6,J['待命']];
    }
  }
  return [_t.set(0,1.3,-s*.6),4,J['待命']];
}
/* 不能擋對方回防：太靠近正在回防的對方機 → 往旁邊讓 */
function giveWay(d,tgt,drones){
  for(const o of drones){ if(o.team===d.team||!o.mustReturn)continue;
    if(o.pos.distanceTo(d.pos)<TUNE.give||o.pos.distanceTo(tgt)<TUNE.give){ const side=d.pos.x>=o.pos.x?1:-1; tgt.x=clamp(o.pos.x+side*(TUNE.give+0.2),-F.HW+F.BR*2,F.HW-F.BR*2); return true; } }
  return false;
}

/* ── 整場模擬 ── */
/* 12/09 拆成 createMatch（一步一步跑）＋ runMatch（一次算完）：「我來飛」模式用 createMatch 即時跑，玩家那台走 SoccerDrone.step（真的搖桿手感），
   其他五台照戰術 AI；錄影格式跟 runMatch 一樣，打完直接變成可重播的結果。
   opts.human={i,feel,sf} → 每一步呼叫 sim.ctl（app 每幀更新）餵玩家那台。 */
/* 12/10 戰術對戰（levels/pvp-tactics.html）：opts.humans=[{i,ctl:()=>輸入,holdOff,ownGear}] 多個玩家；opts.drones＝沿用關卡自己的六台機（有模型、回放）；
   opts.goalOpt＝checkGoal 的設定（正式判定）；opts.afterStep(sim)＝每步碰撞後呼叫（自家環犯規判定）。不給這些時跟原本完全一樣。 */
export function createMatch(st,opts={}){
  const HS=opts.humans||(opts.human?[opts.human]:[]), HI=new Map(HS.map(h=>[h.i,h]));
  const steps=Math.round(st.dur/DT), NR=Math.floor(steps/REC_EVERY);
  const frames=new Float32Array((NR+1)*6*REC), jobs=new Uint8Array((NR+1)*6), back=new Uint8Array(NR+1), tac=new Uint8Array((NR+1)*2);
  const goals=[], contacts=[], events=[], grap=[0,0];
  resolveCollisions([]);
  const feel=SOCCER_FEEL[st.machine.feel]||SOCCER_FEEL.std, sf=SF[st.machine.feel]||1;
  const drones=[0,1,2,3,4,5].map(i=>{ const d=opts.drones?opts.drones[i]:new SoccerDrone(i); d.reset(); d.isPlayer=HI.has(i); d.hitFx=!!st.machine.hitFx; d.aiState=null;
    if(opts.drones){ d.mustReturn=false; d.tries=0; d._pre=null; d._grapT=null; d._flexGuard=false; d._hitT=null; d._chT=0; }
    return d; });
  for(const h of HS){ const d=drones[h.i], T=st.teams[d.team]; d.gears=4; if(!h.ownGear) d.gear=T.gear; }
  const ctx={drones,dt:DT,t:0,teams:st.teams,returning:[false,false],ts:[{hitT:null,waitFrom:null},{hitT:null,waitFrom:null}],
    eff:st.teams.map(T=>T.tactic), rob:[null,null], cmd:[false,false], lastGoal:[0,0]};
  const sc=[0,0];
  const tg=drones.map(()=>new THREE.Vector3()), jb=new Uint8Array(6), touch=new Set();
  let backT=[0,0], n=0;
  const rec=k=>{ drones.forEach((d,i)=>{ const o=(k*6+i)*REC; frames[o]=d.pos.x; frames[o+1]=d.pos.y; frames[o+2]=d.pos.z; frames[o+3]=d.yaw; frames[o+4]=(d.rollP||0)+(d.isPlayer?(d.tP||0):0); frames[o+5]=(d.rollR||0)+(d.isPlayer?(d.tR||0):0); jobs[k*6+i]=down(d)?J['倒地']:jb[i]; });
    back[k]=(ctx.returning[0]?1:0)|(ctx.returning[1]?2:0); tac[k*2]=TKEYS.indexOf(ctx.eff[0]); tac[k*2+1]=TKEYS.indexOf(ctx.eff[1]); };
  rec(0);
  const sim={steps,drones,ctx,sc,ctl:null,res:{NR,frames,jobs,back,tac,goals,contacts,events,score:sc,grap,dur:st.dur},
    get t(){ return n*DT; }, get done(){ return n>=steps; }, get k(){ return Math.floor(n/REC_EVERY); }};
  sim.step=()=>{ if(n>=steps)return false; n++;
    const t=n*DT; ctx.t=t;
    // 轉折：比賽目標依比分／剩餘時間自動換戰術
    for(const tm of [0,1]){ const T=st.teams[tm], lead=sc[tm]-sc[1-tm]; let e=T.tactic;
      const on=ctx.eff[tm]!==T.tactic;   // 已經換過 → 差距縮到 1 分以內才換回來（免得每進一球就來回換）
      if(T.goal==='score'&&(lead<=-LEAD||(on&&lead<-1))) e='allIn';
      else if(T.goal==='hold'&&(lead>=LEAD||(on&&lead>1))) e='dblDef';
      else if(T.goal==='stall'&&lead>0&&st.dur-t<=STALL_T) e='turtle';
      if(e!==ctx.eff[tm]){ events.push({t,type:ctx.cmd[tm]?'cmd':'switch',team:tm,from:ctx.eff[tm],to:e}); ctx.cmd[tm]=false; ctx.eff[tm]=e; ctx.ts[tm].hitT=null; ctx.ts[tm].waitFrom=null;
        drones.forEach(o=>{ if(o.team===tm){ o.aiState=null; o._pre=null; o._flexGuard=false; } }); } }
    // 劫匪：進度與結束
    for(const tm of [0,1]){ const R=ctx.rob[tm]; if(!R||R.done)continue; const tgt=drones[R.target];
      if(R.crossT==null&&tgt&&!tgt.mustReturn) R.crossT=t;
      const end=R.hit||(R.crossT!=null&&t-R.crossT>1.0)||t-R.t0>12||ctx.returning[tm];
      if(end){ R.done=true; events.push({t,type:'rob',team:tm,kind:R.kind,ok:!!R.hit,target:R.target}); } }
    drones.forEach((d,i)=>{ if(d.isPlayer){ jb[i]=J[d.mustReturn?'回防':'玩家']; return; } const [p,spd,j]=think(d,ctx); tg[i].copy(p); if(!d.mustReturn&&giveWay(d,tg[i],drones))jb[i]=J['讓路']; else jb[i]=j; tg[i].sp=spd; });
    drones.forEach((d,i)=>{ if(d.isPlayer){ const h=HI.get(i); if(!h.ownGear) d.gear=st.teams[d.team].gear; d.step(DT,(h.ctl?h.ctl():sim.ctl)||NOCTL,sf,!!h.holdOff,feel); return; }
      aiMachine({feel,SF:sf,diff:GEAR_DIFF[st.teams[d.team].gear]||'med'}); moveTo(d,tg[i],DT,tg[i].sp*sf); });
    resolveCollisions(drones);
    if(opts.afterStep) opts.afterStep(sim);
    for(const d of drones){ const g=checkGoal(d,opts.goalOpt); if(g){ goals.push({t,i:d.i,team:d.team}); events.push({t,type:'goal',i:d.i,team:d.team});
      ctx.returning[d.team]=true; backT[d.team]=0; ctx.ts[d.team].hitT=null; ctx.ts[d.team].waitFrom=null; sc[d.team]++; ctx.lastGoal[d.team]=t;
      drones.forEach(o=>{ if(o.team===d.team){ o.mustReturn=o.pos.z*(o.team===TA?1:-1)>=-0.05; o.aiState=null; o._pre=null; o._chT=0; o.tries=0; } });
      // 對方（被得分的那隊）開了劫匪：A 盯得分的前鋒；B 盯要回防的守門／自由機（沒有要回防的就不發動）
      const rb=1-d.team, K=st.teams[rb].rob;
      if(K&&K!=='none'&&!ctx.returning[rb]&&!(ctx.rob[rb]&&!ctx.rob[rb].done)){
        let target=null;
        if(K==='ambush') target=d.i;
        else { const c=drones.filter(o=>o.team===d.team&&o.role!=='striker'&&o.mustReturn); if(c.length) target=c.sort((a,b)=>Math.abs(a.pos.z)-Math.abs(b.pos.z))[0].i; }
        if(target!=null){ ctx.rob[rb]={kind:K,t0:t,target,crossT:null,hit:false,done:false,who:['support']}; } } } }   // 12/04 老師同意：A 也只派自由機，前鋒繼續攻門
    for(const tm of [0,1]) if(ctx.returning[tm]){ backT[tm]+=DT; const s=tm===TA?1:-1;
      drones.forEach(o=>{ if(o.team===tm&&o.mustReturn&&o.pos.z*s<-0.05)o.mustReturn=false; });
      if(drones.filter(o=>o.team===tm).every(o=>!o.mustReturn)||backT[tm]>10){ ctx.returning[tm]=false; drones.forEach(o=>{ if(o.team===tm)o.mustReturn=false; }); events.push({t,type:'back',team:tm,dur:backT[tm]}); } }
    for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){ const key=a*6+b, A=drones[a], B=drones[b], dd=A.pos.distanceTo(B.pos);
      if(dd<F.BR*2+0.01){ if(!touch.has(key)){ touch.add(key); contacts.push({t,a,b,v:A.vel.clone().sub(B.vel).length()});
          // 開路機／突擊機撞到對方守門機 → 記下時間（前鋒的時間差從這裡起算）
          for(const [x,y] of [[A,B],[B,A]]) if(x.team!==y.team&&['opener','raid','flex'].includes(TACTICS[ctx.eff[x.team]].jobs[x.role])&&y.role!=='striker'){ x._hitT=t; if(ctx.ts[x.team].hitT==null) ctx.ts[x.team].hitT=t; }
          // 劫匪撞到目標（過中線後）＝成功
          for(const [x,y] of [[A,B],[B,A]]){ const R=ctx.rob[x.team]; if(R&&!R.done&&R.crossT!=null&&y.i===R.target&&R.who.includes(x.role)) R.hit=true; }
          for(const [x,y] of [[A,B],[B,A]]) if(x._grapT===y.i) grap[x.team]++; } }
      else if(dd>F.BR*2+0.04) touch.delete(key); }
    if(n%REC_EVERY===0) rec(n/REC_EVERY);
    return true; };
  return sim;
}
const NOCTL={throttle:0,yaw:0,pitch:0,roll:0,btn:()=>false,btnEdge:()=>false};
export function runMatch(st,{onProgress}={}){
  const orig=Math.random; Math.random=mulberry32(st.seed>>>0);
  try{
    const sim=createMatch(st);
    while(sim.step()){ if(onProgress&&sim.t*120%1200===0) onProgress(sim.t/st.dur); }
    return sim.res;
  } finally { Math.random=orig; }
}
