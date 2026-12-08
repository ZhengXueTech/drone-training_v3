/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   core/flight-log.js — 飛行紀錄＋飛行小教練（v3.3，2026-12-06 老師定）
   · 每次寫成績（data/progress.js record()）就記一筆，只存這台電腦（nd3.flightlog，最多 200 筆），不另外上傳。
     欄位：日期時間、關卡、條件（標準／無定高／強風…，12/7 加）、飛行秒數、結果、星等、碰撞次數、最高速度。
   · 秒數／碰撞／最高速度優先用回放錄的軌跡（core/replay-any.js 的 recorder）；沒有軌跡就用關卡自己的 metrics。
   · 飛行小教練：不用 AI，程式照規則看軌跡，結算畫面給一兩句建議（core/ui.js 放在星等下面）。
     規則：轉彎時撞到／速度太快時撞到／高度上下起伏多／常急停急衝；再跟上一次同一關比進步。
   · 首頁「📒 飛行紀錄」看最近 50 筆、下載 CSV（Excel 打得開）。
   · 這支不 import three.js，首頁也能載入。
   ============================================================ */
import { getLevel } from '../data/levels-manifest.js';

const KEY='nd3.flightlog', MAX=200;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function loadLog(){ try{ const a=JSON.parse(localStorage.getItem(KEY)||'[]'); return Array.isArray(a)?a:[]; }catch{ return []; } }
function saveLog(a){ try{ localStorage.setItem(KEY,JSON.stringify(a.slice(-MAX))); }catch{} }
export function clearLog(){ try{ localStorage.removeItem(KEY); }catch{} }

const pick=(m,keys)=>{ for(const k of keys){ const v=m?.[k]; if(typeof v==='number'&&isFinite(v))return v; } return null; };
const BUMP_KEYS=['bumps','obstacleHits','hits','collisionCount','buildingHits','crashCount'];
const TIME_KEYS=['time','flightTime'];

/* 從回放錄的軌跡算：秒數、碰撞時間點、速度序列 */
function fromTrack(){
  const R=globalThis.__ndRecorder; if(!R||!R.fresh||!R.fresh())return null;
  const d=R.drones&&R.drones[0]; if(!d||d.tr.length<5*10)return null;   // 至少 2 秒多
  const T=d.tr, n=T.length/5, s=[];
  for(let i=0;i<n;i++)s.push({t:T[i*5],x:T[i*5+1],y:T[i*5+2],z:T[i*5+3],yaw:T[i*5+4]});
  // 速度：每 0.25 秒算一次（20Hz 取 5 格），避免取樣抖動
  // 換階段、重生會把飛機直接搬走（瞬移）：一格跳超過 1.2 m（＝每秒 24 m 以上）就當斷點，跨過斷點的不算速度
  const jump=[0]; for(let i=1;i<n;i++)jump.push(jump[i-1]+(Math.hypot(s[i].x-s[i-1].x,s[i].y-s[i-1].y,s[i].z-s[i-1].z)>1.2?1:0));
  const sp=[]; for(let i=5;i<n;i++){ const a=s[i-5], b=s[i], dt=b.t-a.t; if(dt<=0||jump[i]!==jump[i-5])continue;
    sp.push({t:b.t,v:Math.hypot(b.x-a.x,b.z-a.z)/dt,vy:(b.y-a.y)/dt,yr:Math.abs(angDiff(b.yaw,a.yaw))/dt}); }
  const bumps=(R.marks||[]).filter(m=>/碰撞/.test(m.text)).map(m=>m.t);
  return {sec:R.t,s,sp,bumps,maxV:sp.reduce((m,x)=>Math.max(m,x.v),0)};
}
function angDiff(a,b){ let d=a-b; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI; return d; }
const near=(sp,t)=>{ let best=null,bd=1e9; for(const x of sp){ const d=Math.abs(x.t-t); if(d<bd){bd=d;best=x;} } return best; };

/* 飛行小教練：回傳 [建議, 進步] 最多兩句 */
function coach(tr,entry,prev){
  const tips=[], good=[];
  if(tr){
    const N=tr.bumps.length, minutes=Math.max(0.25,tr.sec/60);
    if(N){
      let turn=0, fast=0;
      for(const t of tr.bumps){ const w=tr.sp.filter(x=>x.t>=t-0.6&&x.t<=t+0.1);
        if(w.some(x=>x.yr>0.9))turn++;
        const p=near(tr.sp,t-0.3); if(p&&tr.maxV>1&&p.v>tr.maxV*0.7)fast++; }
      if(turn>=Math.max(1,N/2))tips.push(`轉彎時撞了 ${turn} 次：轉彎前先放慢，轉完再加速。`);
      else if(fast>=Math.max(1,N/2))tips.push(`撞到時速度都偏快：靠近障礙物前先收一點速度。`);
      else if(N>=3)tips.push(`這趟撞了 ${N} 次：飛慢一點、跟障礙物留多一點距離。`);
    }
    // 高度上下起伏：垂直速度方向來回變換（|vy|>0.35 才算）
    let flips=0, last=0; for(const x of tr.sp){ const sg=x.vy>0.35?1:x.vy<-0.35?-1:0; if(sg&&last&&sg!==last)flips++; if(sg)last=sg; }
    if(/無定高/.test(entry.cond)&&flips/minutes>14)tips.push('高度上下起伏比較多：油門推穩，用小幅度慢慢修正。');   // 有定高時高度是自動維持的，這句不給
    // 急停急衝：0.5 秒內速度掉超過 2 m/s
    let jerk=0; for(let i=10;i<tr.sp.length;i++)if(tr.sp[i-10].v-tr.sp[i].v>2&&tr.sp[i].t-tr.sp[i-10].t<0.7){ jerk++; i+=10; }
    if(jerk/minutes>4)tips.push('常常急停再急衝：提早看下一個目標，速度會更順。');
  }
  if(prev&&entry.result==='完成'&&prev.result==='完成'){
    if(entry.bumps!=null&&prev.bumps!=null&&entry.bumps<prev.bumps)good.push(`比上次少撞 ${prev.bumps-entry.bumps} 次，有進步！`);
    else if(entry.sec!=null&&prev.sec!=null&&prev.sec-entry.sec>=1&&(entry.bumps==null||prev.bumps==null||entry.bumps<=prev.bumps))good.push(`比上次快了 ${(prev.sec-entry.sec).toFixed(1)} 秒！`);
  }
  if(tr&&!tips.length&&!good.length)good.push(tr.bumps.length?'整體飛得穩，再少撞一點就更好了。':'這趟一次都沒撞到，飛得很穩！');
  return [...tips.slice(0,1),...good.slice(0,1)];
}

/* data/progress.js record() 寫完成績後呼叫 */
export function logFlight(levelId,result,starRes){
  try{
    if(!levelId||!result)return null;
    const tr=fromTrack(), m=result.metrics||{};
    const lv=getLevel(levelId);
    const sec=tr?Math.round(tr.sec*10)/10:pick(m,TIME_KEYS);
    const bumps=tr?tr.bumps.length:pick(m,BUMP_KEYS);
    const entry={at:new Date().toISOString(),id:levelId,name:lv?.title||document.title.replace(/[｜|].*$/,'').trim()||levelId,
      sec:sec!=null?Math.round(sec*10)/10:null,result:result.completed===false?'未完成':'完成',
      cond:String(result.challenge||'標準'),   // v3.3（12/7）挑戰條件（標準／無定高／強風…），比較只跟同條件比
      stars:starRes?starRes.n:null,bumps:bumps!=null?Math.round(bumps):null,maxV:tr?Math.round(tr.maxV*10)/10:null};
    const log=loadLog(); const prev=[...log].reverse().find(e=>e.id===levelId&&(e.cond||'標準')===entry.cond)||null;   // 同一關、同一種條件才比
    log.push(entry); saveLog(log);
    const lines=/-pk$|^pvp/.test(levelId)?[]:coach(tr,entry,prev);   // 對戰類不給建議
    globalThis.__ndCoach=lines.length?{lines,at:Date.now()}:null;   // 沒有建議就清掉，不會沿用上一趟的
    return entry;
  }catch(e){ console.warn('[flight-log]',e); return null; }
}

/* 結算畫面用（core/ui.js） */
export function coachHtml(c){
  return `<div class="nd-coach" style="margin:4px auto 10px;max-width:520px;text-align:left;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:8px 12px;font-size:15px">
    <div style="font-weight:700;margin-bottom:2px">🧭 飛行小教練</div>${c.lines.map(l=>`<div>・${esc(l)}</div>`).join('')}</div>`;
}

/* ── 首頁「📒 飛行紀錄」：最近 50 筆＋下載 CSV ── */
const fmtT=iso=>{ const d=new Date(iso); if(isNaN(d))return ''; const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}/${p(d.getMonth()+1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const COLS=[['日期時間',e=>fmtT(e.at)],['關卡',e=>e.name],['條件',e=>e.cond||'標準'],['飛行秒數',e=>e.sec??''],['結果',e=>e.result],['星等',e=>e.stars??''],['碰撞次數',e=>e.bumps??''],['最高速度(m/s)',e=>e.maxV??'']];
export function downloadCsv(){
  const rows=[COLS.map(c=>c[0]),...loadLog().map(e=>COLS.map(c=>c[1](e)))];
  const csv='﻿'+rows.map(r=>r.map(v=>{ const s=String(v); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(',')).join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const d=new Date(), p=n=>String(n).padStart(2,'0'); a.download=`飛行紀錄_${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500);
}
export function openFlightLog(){
  document.getElementById('nd-flog')?.remove();
  const bg=document.createElement('div'); bg.id='nd-flog'; bg.dataset.gpnavModal='1';
  bg.style.cssText='position:fixed;inset:0;z-index:80;background:rgba(2,6,12,.7);display:flex;align-items:center;justify-content:center;font:15px/1.5 system-ui,"Microsoft JhengHei",sans-serif';
  const log=loadLog().slice(-50).reverse();
  const star=n=>n==null?'—':'★'.repeat(n)+'☆'.repeat(3-n);
  const body=log.length?`<table style="width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums">
    <thead><tr>${COLS.map(c=>`<th style="text-align:left;padding:4px 6px;border-bottom:1px solid var(--line,#35507A);white-space:nowrap">${c[0]}</th>`).join('')}</tr></thead>
    <tbody>${log.map(e=>`<tr>${[fmtT(e.at),e.name,e.cond||'標準',e.sec??'—',(e.result==='完成'?'✓ ':'✗ ')+e.result,star(e.stars),e.bumps??'—',e.maxV??'—'].map((v,i)=>`<td style="padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.08);${i===1||i===2?'':'white-space:nowrap'}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    :'<p style="color:var(--sub,#B4C3D8)">還沒有紀錄。飛完一關、出現結算畫面，就會記一筆。</p>';
  bg.innerHTML=`<div style="background:var(--card,#0B1B33);color:var(--ink,#F2F6FB);border:1px solid var(--line,#35507A);border-radius:18px;padding:18px 20px;width:min(900px,96vw);max-height:90vh;display:flex;flex-direction:column;box-sizing:border-box">
    <h2 style="margin:0 0 4px;font-size:21px">📒 飛行紀錄</h2><p style="margin:0 0 10px;color:var(--sub,#B4C3D8);font-size:14px">這台電腦最近 50 筆（只存在這台電腦）。🎮 十字鍵移動、A 確認、B 關閉。</p>
    <div style="overflow:auto;flex:1">${body}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px">
      <button type="button" id="b-flog-csv" style="font:inherit;padding:8px 14px;border-radius:10px;border:1px solid var(--line,#35507A);background:none;color:inherit;cursor:pointer"${log.length?'':' disabled'}>⬇ 下載 CSV（全部）</button>
      <button type="button" id="b-flog-close" style="font:inherit;font-weight:700;padding:8px 18px;border-radius:10px;border:0;background:var(--acc,#34D3A6);color:var(--acc-ink,#06231B);cursor:pointer">關閉</button></div></div>`;
  document.body.appendChild(bg);
  const close=()=>bg.remove();
  bg.querySelector('#b-flog-close').onclick=close;
  bg.querySelector('#b-flog-csv').onclick=downloadCsv;
  bg.addEventListener('keydown',e=>{ if(e.key==='Escape')close(); });
  setTimeout(()=>bg.querySelector('#b-flog-close')?.focus(),30);
  return bg;
}
