/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/statsui.js — 多場統計畫面（第 3 步，2026-12-03）
   配色：藍贏 #4f8ff7／紅贏 #ee5a4f／平手灰（validate_palette.js 深色底驗證通過）；字一律用文字色。
   ============================================================ */
import * as P from './plan.js';
import { VARY, buildGroups, runBatch } from './stats.js';

const C_BLUE='#4f8ff7', C_RED='#ee5a4f', C_GRAY='#7f8ea3';
const $=id=>document.getElementById(id);
const pct=x=>(x*100).toFixed(0)+'%';
const f1=x=>x.toFixed(1);

export function initStatsUI({getState,onReplay}){
  let mode='one', abTeam=0, abKey='stance', N=30, running=false, stopReq=false, groups=null;
  const box=$('pane-stats');
  box.innerHTML=`
    <div class="sx-ctrl">
      <div class="row"><span class="lab">比較方式</span><span class="seg" id="sx-mode">
        <button data-v="one">同一組設定打很多場</button><button data-v="ab">改一個選項對比</button><button data-v="rr">五格檔位循環賽</button></span></div>
      <div class="row" id="sx-abrow"><span class="lab">改哪一隊</span><span class="seg sm" id="sx-team"><button data-v="0">藍隊</button><button data-v="1">紅隊</button></span>
        <span class="lab" style="margin-left:12px">改哪個選項</span><select id="sx-key">${Object.entries(VARY).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select></div>
      <div class="row"><span class="lab">每組場數</span><select id="sx-n"></select>
        <span class="hint" id="sx-eta"></span></div>
      <div class="row"><button id="sx-run" class="go">▶ 開始統計</button><button id="sx-stop">■ 停止</button>
        <div id="sx-bar"><i></i></div><span id="sx-prog" class="hint"></span></div>
      <div class="hint" id="sx-desc"></div>
    </div>
    <div id="sx-out"></div>`;
  const setMode=v=>{ mode=v; refresh(); };
  $('sx-mode').onclick=e=>{ const b=e.target.closest('button'); if(b)setMode(b.dataset.v); };
  $('sx-team').onclick=e=>{ const b=e.target.closest('button'); if(b){ abTeam=+b.dataset.v; refresh(); } };
  $('sx-key').onchange=e=>{ abKey=e.target.value; refresh(); };
  $('sx-n').onchange=e=>{ N=+e.target.value; refresh(); };
  $('sx-run').onclick=start; $('sx-stop').onclick=()=>{ stopReq=true; };

  function refresh(){
    $('sx-mode').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===mode));
    $('sx-team').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===abTeam));
    $('sx-abrow').style.display=mode==='ab'?'':'none'; $('sx-key').value=abKey;
    const ns=mode==='rr'?[10,30]:[10,30,100]; if(!ns.includes(N))N=ns[0];
    $('sx-n').innerHTML=ns.map(n=>`<option value="${n}" ${n===N?'selected':''}>${n} 場</option>`).join('');
    const g=buildGroups(getState(),mode,{team:abTeam,key:abKey}).length;
    $('sx-eta').textContent=`共 ${g} 組 × ${N} 場＝${g*N} 場，預估約 ${Math.max(1,Math.round(g*N*1.1/60))} 分鐘（每場 3 節、三戰兩勝）`;
    $('sx-desc').textContent={one:'用左邊兩隊目前的設定，打很多場看勝率和分數穩不穩。',
      ab:'其他設定都不變，只把選的那一隊的這個選項換成每一種，各打一樣多場；每一組用同一批種子，差別只來自這個選項。',
      rr:'藍隊五格檔位 × 紅隊五格檔位全部打一輪（其他設定沿用兩隊卡片），看誰剋誰。'}[mode];
    $('sx-run').disabled=running; $('sx-stop').disabled=!running;
  }
  async function start(){
    const st=getState(); groups=buildGroups(st,mode,{team:abTeam,key:abKey});
    running=true; stopReq=false; refresh(); $('sx-out').innerHTML='';
    const ok=await runBatch(groups,N,st.seed*1000,{
      onProgress:(d,t,eta)=>{ $('sx-bar').firstChild.style.width=(d/t*100)+'%'; $('sx-prog').textContent=`${d}／${t} 場・還要約 ${Math.ceil(eta)} 秒`; },
      stop:()=>stopReq });
    running=false; refresh();
    if(!ok){ $('sx-prog').textContent='已停止（只顯示跑完的組）'; groups=groups.filter(g=>g.sum); }
    render(groups);
  }

  function render(gs){
    if(!gs.length){ $('sx-out').innerHTML='<div class="hint">還沒有跑完任何一組。</div>'; return; }
    let h='';
    if(mode==='rr') h+=matrix(gs);
    h+=`<h3>勝率與平均得失分 <span class="hint">（從藍隊看；平均＝每節）</span></h3><table class="sx-t"><tr><th>組別</th><th>場數</th><th>藍勝</th><th>紅勝</th><th>和</th><th>藍勝率</th><th>藍每節得分</th><th>紅每節得分</th></tr>`;
    gs.forEach(g=>{ const s=g.sum; h+=`<tr><td>${g.label}</td><td>${s.n}</td><td>${s.win[0]}</td><td>${s.win[1]}</td><td>${s.draw}</td><td><b>${pct(s.win[0]/s.n)}</b></td><td>${f1(s.team[0].goal)}</td><td>${f1(s.team[1].goal)}</td></tr>`; });
    h+='</table>';
    h+=`<h3>分數分佈 <span class="hint">（每場總進球差＝藍−紅；<i class="lg" style="background:${C_BLUE}"></i>藍贏 <i class="lg" style="background:${C_GRAY}"></i>平 <i class="lg" style="background:${C_RED}"></i>紅贏；滑鼠移到長條上看場數）</span></h3><div class="sx-hists">`;
    gs.forEach((g,k)=>{ h+=`<div class="sx-h"><div class="cap">${g.label}</div><canvas data-k="${k}" width="300" height="130"></canvas></div>`; });
    h+='</div>';
    h+=`<h3>過程數據 <span class="hint">（每節平均；衝門成功率＝進球÷衝門次數；劫匪成功＝撞到目標／發動，全部場次合計；換戰術＝比賽目標自動換的次數）</span></h3><table class="sx-t"><tr><th rowspan="2">組別</th><th colspan="7">藍隊</th><th colspan="7">紅隊</th><th rowspan="2">碰撞</th></tr>
      <tr>${'<th>衝門成功率</th><th>倒地</th><th>被撞進自家門</th><th>補位</th><th title="撞到目標次數／發動次數（全部場次合計）">劫匪成功</th><th>換戰術</th><th title="自由機纏鬥時撞到目標的次數（每節平均）">纏鬥撞擊</th>'.repeat(2)}</tr>`;
    const rob=T=>T.robTry?`${T.robOk}／${T.robTry}（${pct(T.robOk/T.robTry)}）`:'—';
    gs.forEach(g=>{ const [A,B]=g.sum.team; h+=`<tr><td>${g.label}</td>${[A,B].map(T=>`<td>${pct(T.rate)}</td><td>${f1(T.down)}</td><td>${f1(T.exit)}</td><td>${f1(T.cover)}</td><td>${rob(T)}</td><td>${f1(T.sw)}</td><td>${f1(T.grap)}</td>`).join('')}<td>${f1(g.sum.contacts)}</td></tr>`; });
    // 12/10 實際打的戰術時間比例（比賽目標會自動換）
    const tacShare=T=>{ const c=T.tac||{}, tot=Object.values(c).reduce((a,b)=>a+b,0)||1; return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${P.stepOf(k)} ${P.TACTICS[k].name.replace(/（.*）/,'')} ${Math.round(v/tot*100)}%`).join('、'); };
    const tacRows=gs.map(g=>{ const [A,B]=g.sum.team; return `<tr><td>${g.label}</td><td>${tacShare(A)}</td><td>${tacShare(B)}</td></tr>`; }).join('');
    const tacNote=`<h3>實際打的戰術 <span class="hint">（時間比例；「比賽目標」會自動換戰術，選的檔位不一定整場都在用）</span></h3><table class="sx-t"><tr><th>組別</th><th>藍隊</th><th>紅隊</th></tr>${tacRows}</table>`;
    h+='</table>'+tacNote;
    h+=`<h3>挑一場用 3D 重播</h3><div class="sx-picks">`;
    gs.forEach((g,k)=>{
      const ms=g.matches.map((m,i)=>({m,i,d:m.goals[0]-m.goals[1]}));
      const best=ms.reduce((a,b)=>b.d>a.d?b:a), worst=ms.reduce((a,b)=>b.d<a.d?b:a);
      h+=`<details><summary>${g.label} <button data-g="${k}" data-i="${best.i}">${best.d>0?'看藍隊贏最多':best.d<0?'看藍隊輸最少':'看平手'}（${best.m.goals.join(':')}）</button> <button data-g="${k}" data-i="${worst.i}">${worst.d<0?'看藍隊輸最多':worst.d>0?'看藍隊贏最少':'看平手'}（${worst.m.goals.join(':')}）</button></summary><div class="sx-list">`+
        ms.map(({m,i})=>`<button data-g="${k}" data-i="${i}" title="節分 ${m.sets.map(s=>s.score.join(':')).join('、')}">#${i+1} 局 ${m.won.join(':')}・球 ${m.goals.join(':')}</button>`).join('')+'</div></details>';
    });
    h+='</div>';
    $('sx-out').innerHTML=h;
    gs.forEach((g,k)=>hist($('sx-out').querySelector(`canvas[data-k="${k}"]`),g.sum.diffs));
    $('sx-out').querySelectorAll('button[data-g]').forEach(b=>b.onclick=e=>{ e.preventDefault(); const g=gs[+b.dataset.g]; onReplay(g.cfg,g.matches[+b.dataset.i],g.label,+b.dataset.i+1); });
  }
  function matrix(gs){
    const ks=P.PICK;
    let h=`<h3>誰剋誰 <span class="hint">（格子＝藍隊勝率；越藍藍隊越強、越紅紅隊越強）</span></h3><table class="sx-m"><tr><th>藍＼紅</th>${ks.map(k=>`<th>${P.stepOf(k)}<br><span class="hint">${P.TACTICS[k].name}</span></th>`).join('')}</tr>`;
    for(const a of ks){ h+=`<tr><th>${P.stepOf(a)} ${P.TACTICS[a].name}</th>`;
      for(const b of ks){ const g=gs.find(x=>x.rr[0]===a&&x.rr[1]===b);
        if(!g||!g.sum){ h+='<td>—</td>'; continue; }
        const w=g.sum.win[0]/g.sum.n, v=(w-0.5)*2, col=v>=0?C_BLUE:C_RED;
        h+=`<td style="background:color-mix(in srgb, ${col} ${Math.round(Math.abs(v)*70)}%, #17263b)"><b>${pct(w)}</b><br><span class="hint">${f1(g.sum.team[0].goal)}:${f1(g.sum.team[1].goal)}</span></td>`; }
      h+='</tr>'; }
    return h+'</table>';
  }
  function hist(cv,diffs){
    const dpr=devicePixelRatio||1, W=300, H=130; cv.width=W*dpr; cv.height=H*dpr; cv.style.width=W+'px'; cv.style.height=H+'px';
    const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
    const lo=Math.min(-5,...diffs), hi=Math.max(5,...diffs), bins=[]; for(let v=lo;v<=hi;v++)bins.push({v,n:diffs.filter(d=>d===v).length});
    const mx=Math.max(1,...bins.map(b=>b.n)), L=26, R=6, T=8, B=22, bw=(W-L-R)/bins.length;
    g.clearRect(0,0,W,H); g.strokeStyle='rgba(140,170,210,.25)'; g.lineWidth=1;
    for(let k=0;k<=2;k++){ const y=T+(H-T-B)*k/2; g.beginPath(); g.moveTo(L,y); g.lineTo(W-R,y); g.stroke(); }
    g.fillStyle='#8fb0d6'; g.font='10px system-ui'; g.textAlign='right'; g.textBaseline='middle'; g.fillText(mx,L-4,T); g.fillText(0,L-4,H-B);
    bins.forEach((b,k)=>{ if(!b.n)return; const h=(H-T-B)*b.n/mx, x=L+k*bw+1, w=Math.max(1,bw-2), y=H-B-h;
      g.fillStyle=b.v>0?C_BLUE:b.v<0?C_RED:C_GRAY; g.beginPath(); g.roundRect(x,y,w,h,[Math.min(4,w/2),Math.min(4,w/2),0,0]); g.fill(); });
    g.fillStyle='#8fb0d6'; g.textAlign='center'; g.textBaseline='top';
    const step=[1,2,5,10,20].find(s=>bins.length/s<=9)||50; bins.forEach((b,k)=>{ if(b.v%step===0)g.fillText((b.v>0?'+':'')+b.v,L+k*bw+bw/2,H-B+5); });
    const tip=$('sx-tip');
    cv.onmousemove=e=>{ const r=cv.getBoundingClientRect(), k=Math.floor((e.clientX-r.left-L)/bw), b=bins[k];
      if(!b){ tip.style.display='none'; return; } tip.style.display='block'; tip.style.left=(e.clientX+12)+'px'; tip.style.top=(e.clientY-10)+'px';
      tip.textContent=`差距 ${(b.v>0?'+':'')+b.v}（${b.v>0?'藍贏':b.v<0?'紅贏':'平手'}）：${b.n} 場`; };
    cv.onmouseleave=()=>{ tip.style.display='none'; };
  }
  refresh();
  return {refresh};
}
