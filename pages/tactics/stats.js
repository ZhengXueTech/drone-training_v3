/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/stats.js — 多場統計（第 3 步，2026-12-03）
   · 每場＝一整場比賽：3 節 × 3 分鐘、三戰兩勝（先拿 2 節就結束）
     節平手＝兩隊都不拿這一節；3 節後局數一樣比總進球，再一樣算和局
   · 三種比較：同一組設定打 N 場／改一個選項對比（A/B）／四套戰術循環賽
   · 同一批種子用在每一組（公平比較：差別只來自設定）
   · 第 4 步：過程數據加劫匪（成功／發動）、自動換戰術次數；比較選項加比賽目標、劫匪
   · 結果：勝率＋平均得失分、分數分佈圖、過程數據、挑任一場 3D 重播
   ============================================================ */
import { runMatch } from './match.js';
import * as P from './plan.js';

const SET_DUR=180;
export const setSeed=(seed,s)=>((seed*2654435761)^(s*40503+977))>>>0;

/* 從一節的紀錄算過程數據（每隊）：衝門次數、進球、倒地、被撞進自家門（繞出）、補位 */
function setStats(r){
  const J=P.J, out=[0,1].map(()=>({charge:0,goal:0,down:0,exit:0,cover:0,robTry:0,robOk:0,sw:0,grap:0}));
  // 任務可能在兩種狀態間來回閃 → 同一台機同一種事件 1 秒內只算一次
  const GAP=Math.round(1/(r.dur/r.NR));
  for(let i=0;i<6;i++){ const tm=P.SOCCER_SEATS[i].team; let prev=0; const last={};
    for(let k=0;k<=r.NR;k++){ const j=r.jobs[k*6+i];
      if(j!==prev&&(last[j]==null||k-last[j]>GAP)){ if(j===J['衝門'])out[tm].charge++; if(j===J['倒地'])out[tm].down++; if(j===J['繞出'])out[tm].exit++; if(j===J['補位'])out[tm].cover++; }
      if(j!==0)last[j]=k; prev=j; } }
  out[0].goal=r.score[0]; out[1].goal=r.score[1]; out[0].grap=r.grap[0]; out[1].grap=r.grap[1];
  // 12/10 實際打的戰術（比賽目標會自動換）：記每種戰術的格數
  for(const t of [0,1]){ const c={}; for(let k=0;k<=r.NR;k++){ const e=P.TKEYS[r.tac[k*2+t]]; c[e]=(c[e]||0)+1; } out[t].tac=c; }
  for(const e of r.events){ if(e.type==='rob'){ out[e.team].robTry++; if(e.ok)out[e.team].robOk++; } if(e.type==='switch')out[e.team].sw++; }
  return {score:r.score,contacts:r.contacts.length,team:out};
}
/* 一整場：最多 3 節 */
export function fullMatch(cfg,seed){
  const sets=[]; const won=[0,0];
  for(let s=0;s<3;s++){
    const r=runMatch({...cfg,dur:SET_DUR,seed:setSeed(seed,s)});
    const ss=setStats(r); sets.push(ss);
    if(r.score[0]>r.score[1])won[0]++; else if(r.score[1]>r.score[0])won[1]++;
    if(won[0]>=2||won[1]>=2)break;
  }
  const goals=[0,1].map(t=>sets.reduce((a,s)=>a+s.score[t],0));
  let winner=won[0]>won[1]?0:won[1]>won[0]?1:(goals[0]>goals[1]?0:goals[1]>goals[0]?1:-1);
  return {seed,sets,won,goals,winner};
}
/* 一組（N 場）的彙總 */
export function summarize(ms){
  const n=ms.length, sets=ms.reduce((a,m)=>a+m.sets.length,0);
  const sum=f=>ms.reduce((a,m)=>a+m.sets.reduce((b,s)=>b+f(s),0),0);
  const T=t=>({goal:sum(s=>s.team[t].goal)/sets, charge:sum(s=>s.team[t].charge), down:sum(s=>s.team[t].down)/sets, exit:sum(s=>s.team[t].exit)/sets, cover:sum(s=>s.team[t].cover)/sets, goals:sum(s=>s.team[t].goal),
    robTry:sum(s=>s.team[t].robTry), robOk:sum(s=>s.team[t].robOk), sw:sum(s=>s.team[t].sw)/sets, grap:sum(s=>s.team[t].grap)/sets, tac:(()=>{ const c={}; ms.forEach(m=>m.sets.forEach(s=>{ for(const [k,v] of Object.entries(s.team[t].tac||{}))c[k]=(c[k]||0)+v; })); return c; })()});
  const A=T(0), B=T(1);
  A.rate=A.charge?A.goals/A.charge:0; B.rate=B.charge?B.goals/B.charge:0;
  return {n,sets,win:[ms.filter(m=>m.winner===0).length,ms.filter(m=>m.winner===1).length],draw:ms.filter(m=>m.winner===-1).length,
    team:[A,B],contacts:sum(s=>s.contacts)/sets,diffs:ms.map(m=>m.goals[0]-m.goals[1])};
}

/* ── 比較組合 ── */
export const VARY={
  tactic:{name:'戰術檔位',vals:P.PICK,lab:v=>P.stepOf(v)+' '+P.TACTICS[v].name},
  gear:{name:'速度檔',vals:[1,2,3,4],lab:v=>['','一','二','三','四'][v]+'檔'},
  stance:{name:'站位',vals:['fb','lr'],lab:v=>P.STANCES[v]},
  delay:{name:'時間差',vals:P.DELAYS,lab:v=>v+' 秒'},
  entry:{name:'前鋒進門',vals:Object.keys(P.ENTRIES),lab:v=>P.ENTRIES[v]},
  goal:{name:'比賽目標',vals:Object.keys(P.GOALS),lab:v=>P.GOALS[v].name},
  grap:{name:'纏鬥',vals:Object.keys(P.GRAPS),lab:v=>P.GRAPS[v]},
  grapStyle:{name:'纏法',vals:Object.keys(P.GRAP_STYLES),lab:v=>P.GRAP_STYLES[v]},
  regroup:{name:'前鋒被擋後',vals:Object.keys(P.REGROUPS),lab:v=>P.REGROUPS[v]},
  ram:{name:'前鋒硬衝',vals:Object.keys(P.RAMS),lab:v=>P.RAMS[v]},
  openStyle:{name:'開路撞法',vals:Object.keys(P.OPEN_STYLES),lab:v=>P.OPEN_STYLES[v]},
  flexBack:{name:'自由機回守時機',vals:Object.keys(P.FLEX_BACKS),lab:v=>P.FLEX_BACKS[v]},
  flexOpen:{name:'自由機擋拆時機',vals:Object.keys(P.FLEX_OPENS),lab:v=>P.FLEX_OPENS[v]},
  gkDist:{name:'撲擋距離',vals:Object.keys(P.GK_DISTS),lab:v=>P.GK_DISTS[v]},
  cover:{name:'隊友被撞開時',vals:Object.keys(P.COVERS),lab:v=>P.COVERS[v]},
  rob:{name:'劫匪',vals:Object.keys(P.ROBS),lab:v=>P.ROBS[v].name},
};
export function buildGroups(st,mode,opt){
  const base=()=>JSON.parse(JSON.stringify(st));
  const tn=t=>`藍「${P.TACTICS[t[0].tactic].name}」vs 紅「${P.TACTICS[t[1].tactic].name}」`;
  if(mode==='one'){ const c=base(); return [{label:tn(c.teams),cfg:c}]; }
  if(mode==='ab'){ const V=VARY[opt.key]; return V.vals.map(v=>{ const c=base(); c.teams[opt.team][opt.key]=v; return {label:`${opt.team?'紅':'藍'}隊${V.name}＝${V.lab(v)}`,cfg:c,val:v}; }); }
  // 循環賽：藍隊每套 × 紅隊每套（其他設定沿用兩隊卡片）
  const ks=P.PICK, g=[];
  for(const a of ks)for(const b of ks){ const c=base(); c.teams[0].tactic=a; c.teams[1].tactic=b; g.push({label:tn(c.teams),cfg:c,rr:[a,b]}); }
  return g;
}
/* 跑一批：每場之間讓出主執行緒（畫面不卡、可以按停止） */
export async function runBatch(groups,N,seed0,{onProgress,stop}){
  const total=groups.length*N; let done=0; const t0=performance.now();
  for(const g of groups){ g.matches=[];
    for(let k=0;k<N;k++){
      if(stop())return false;
      g.matches.push(fullMatch(g.cfg,seed0+k)); done++;
      const el=(performance.now()-t0)/1000; onProgress(done,total,el/done*(total-done));
      await new Promise(r=>setTimeout(r,0));
    }
    g.sum=summarize(g.matches);
  }
  return true;
}
