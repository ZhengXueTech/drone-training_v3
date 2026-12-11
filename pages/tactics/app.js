/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/app.js — 戰術板：AI 對戰（第 1 步，2026-12-02）
   選兩隊戰術 → 整場先算好（可重現）→ 3D 播放；路線＝尾跡，頭上顯示每台機當下的任務。
   ============================================================ */
import * as THREE from 'three';
import { Engine } from '../../core/engine.js';
import '../../core/soccer-arena.js';   // 比賽用的競技場外觀（紅藍地板、桁架、觀眾席、計分板）；畫質跟足球關卡同一個設定
import { rebuildArena, setBoard as arenaBoard, ARENA_STYLES, arenaStyle, setArenaStyle } from '../../core/soccer-arena.js';   // v3.4 起 core 有 setBoard，不用再借 HUD
import { buildSoccerField, SOCCER_SEATS, clampCamInField } from '../../core/systems/soccer.js';
import { buildDroneStyle } from '../../core/drone-styles.js';
import * as P from './plan.js';
import { runMatch, createMatch, DT, RDT, REC } from './match.js';
import { InputManager } from '../../core/input.js';   // 12/09 我來飛：普通搖桿＋鍵盤（跟關卡同一套設定）
import { CamRig } from './cam.js';
import { CMP_ROWS } from './rows.js';   // 12/10 對照表的列抽出來，戰術對戰也用
import { initStatsUI } from './statsui.js';
import { setSeed } from './stats.js';

const F=P.F, $=id=>document.getElementById(id);
const SAVE_KEY='nd.tactics.ai1';
let st=(()=>{ try{ return P.migrate(JSON.parse(localStorage.getItem(SAVE_KEY))); }catch{ return null; } })()||P.newState();
const save=()=>{ try{ localStorage.setItem(SAVE_KEY,JSON.stringify(st)); }catch{} };
let res=null, playT=0, playing=false;

/* ── 側欄：每隊＝戰術、檔位、兩機配合（協同）、個人動作（基本動作）── */
const seg=(key,opts,cur)=>`<span class="seg sm" data-k="${key}">${(Array.isArray(opts)?opts:Object.entries(opts)).map(([v,n])=>`<button data-v="${v}" class="${String(cur)===String(v)?'on':''}">${n}</button>`).join('')}</span>`;
/* 12/10 設定組合提醒（只提醒、不擋；老師：想嘗試的人還是可以嘗試） */
const warnBox=T=>{ const w=P.warnings(T); return w.length?`<div class="warn"><b>⚠ 提醒</b>（還是可以照這樣打，只是效果可能跟你想的不一樣）<ul>${w.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''; };
function teamCard(tm){
  const T=st.teams[tm], tac=P.TACTICS[T.tactic], pair=tac.pairOn;
  const stanceLab=pair==='defense'?'守門站位':pair==='attack'?'進攻站位':'站位';
  const guards=T.tactic==='dblDef'||T.tactic==='balance', solo=T.tactic!=='allIn';
  const ent=o=>Object.entries(o);
  return `<h2>${tm?'🔴 紅隊':'🔵 藍隊'}</h2>
    <div class="row"><span class="lab">比賽目標 <small>戰略</small></span>${seg('goal',Object.entries(P.GOALS).map(([k,v])=>[k,v.name]),T.goal)}</div>
    <div class="desc">${P.GOALS[T.goal].desc}</div>
    <div class="row"><span class="lab">戰術檔位</span><span class="ladder" data-k="tactic">${P.LADDER.map(o=>`<button data-v="${o.k}" class="${o.k===T.tactic?'on':''}"><b>${o.step}</b>${P.TACTICS[o.k].name.replace(/（.*）/,'')}</button>`).join('')}</span></div>
    <div class="desc">${P.LADDER.find(o=>o.k===T.tactic)?.who||''}：${tac.desc}</div>
    ${warnBox(T)}
    <div class="row"><span class="lab">劫匪</span>${seg('rob',Object.entries(P.ROBS).map(([k,v])=>[k,v.name]),T.rob)}</div>
    ${T.rob!=='none'?`<div class="desc">${P.ROBS[T.rob].desc}</div>`:'<div class="hint">對方得分後要全隊回半場，回程不能擋，過了中線就可以撞。</div>'}
    <div class="row"><span class="lab">速度檔</span>${seg('gear',[[1,'一'],[2,'二'],[3,'三'],[4,'四']],T.gear)}<span class="hint">四檔＝全速</span></div>
    <h3>兩機配合 <small>（協同）</small></h3>
    <div class="row"><span class="lab">${stanceLab}</span>${seg('stance',P.STANCES,T.stance)}</div>
    ${pair!=='defense'?`<div class="row"><span class="lab">時間差</span>${seg('delay',P.DELAYS.map(d=>[d,d+' 秒']),T.delay)}</div><div class="hint">開路機撞到對方守門機後，前鋒再等多久才衝。</div>`:''}
    <h3>個人設定 <small>（每個位置）</small></h3>
    <div class="pos">🎯 前鋒</div>
    <div class="row"><span class="lab">進門方向</span>${seg('entry',P.ENTRIES,T.entry)}</div>
    ${T.tactic!=='turtle'?`<div class="row"><span class="lab">被擋後</span>${seg('regroup',ent(P.REGROUPS),T.regroup)}</div>
    <div class="row"><span class="lab">硬衝</span>${seg('ram',ent(P.RAMS),T.ram)}</div><div class="hint">硬衝＝不找空檔，直接撞過去。</div>`:'<div class="hint">壓下 2：前鋒卡在自家球門環裡。</div>'}
    <div class="pos">🤝 自由機</div>
    ${T.tactic==='balance'?`<div class="row"><span class="lab">回守時機</span>${seg('flexBack',ent(P.FLEX_BACKS),T.flexBack)}</div>
    <div class="row"><span class="lab">擋拆時機</span>${seg('flexOpen',ent(P.FLEX_OPENS),T.flexOpen)}</div>`:''}
    ${T.tactic==='dblAtk'||T.tactic==='balance'?`<div class="row"><span class="lab">開路撞法</span>${seg('openStyle',ent(P.OPEN_STYLES),T.openStyle)}</div>`:''}
    <div class="row"><span class="lab">纏鬥</span>${seg('grap',P.GRAPS,T.grap)}</div>
    ${T.grap!=='none'?`<div class="row"><span class="lab">纏法</span>${seg('grapStyle',P.GRAP_STYLES,T.grapStyle)}</div><div class="hint">纏鬥時自由機不做原本的任務（開路／協防）。</div>`:''}
    ${solo&&guards?`<div class="row"><span class="lab">繞出邊</span>${seg('exitSup',[['L','左邊'],['R','右邊']],T.exitSup)}</div>`:''}
    <div class="pos">🛡️ 防守機</div>
    ${solo?`<div class="row"><span class="lab">撲擋距離</span>${seg('gkDist',ent(P.GK_DISTS),T.gkDist)}</div>
    ${guards||T.tactic==='turtle'?`<div class="row"><span class="lab">隊友被撞開</span>${seg('cover',ent(P.COVERS),T.cover)}</div>`:''}
    <div class="row"><span class="lab">繞出邊</span>${seg('exitDef',[['L','左邊'],['R','右邊']],T.exitDef)}</div><div class="hint">被撞進自家球門後從哪一邊繞出來（以自己隊飛手看）；兩台不同邊就不會在門後相撞。</div>`:'<div class="hint">壓上 2：防守機也去攻擊。</div>'}`;
}
function bindCard(tm){
  const el=$('team'+tm); el.innerHTML=teamCard(tm);
  el.querySelectorAll('.seg,.ladder').forEach(sg=>sg.onclick=e=>{ const b=e.target.closest('button'); if(!b)return; const k=sg.dataset.k;
    const v=['gear','delay'].includes(k)?+b.dataset.v:b.dataset.v; st.teams[tm][k]=v; save(); refreshSide(); });
}
$('dur').onchange=e=>{ st.dur=+e.target.value; save(); };
$('feel').onchange=e=>{ st.machine.feel=e.target.value; save(); };
$('hitfx').onchange=e=>{ st.machine.hitFx=e.target.checked; save(); };
$('seed').onchange=e=>{ st.seed=Math.max(1,Math.round(+e.target.value)||1); save(); };
$('b-dice').onclick=()=>{ st.seed=1+Math.floor(Math.random()*99999); save(); refreshSide(); };
function refreshSide(){
  bindCard(0); bindCard(1); if(typeof renderCmp==='function')renderCmp();
  $('dur').value=String(st.dur); $('feel').value=st.machine.feel; $('hitfx').checked=!!st.machine.hitFx; $('seed').value=st.seed;
}
$('b-run').onclick=run;
let replay=null;   // 從多場統計挑來重播的那一場：{cfg,m,label,idx,set}
function run(){
  replay=null; $('setbar').style.display='none';
  try{ arenaBoard({set:1}); }catch{}
  $('busy').style.display='flex'; playing=false;
  setTimeout(()=>{
    const t0=performance.now();
    res=runMatch(st); res.ms=performance.now()-t0; res.cfg=JSON.parse(JSON.stringify(st));
    $('busy').style.display='none';
    $('t-range').max=res.dur; playT=0; playing=true; refreshPlay(); refreshResult(); refreshTicks(); trailDirty=true;
  },30);
}
/* 重播：多場統計挑的一場（一整場最多 3 節），一次算一節 */
function loadSet(s){
  replay.set=s; $('busy').style.display='flex'; playing=false;
  setTimeout(()=>{
    const cfg={...replay.cfg,dur:180,seed:setSeed(replay.m.seed,s)};
    res=runMatch(cfg); res.cfg=cfg; $('busy').style.display='none';
    $('t-range').max=res.dur; playT=0; playing=true; refreshPlay(); refreshResult(); refreshTicks();
    $('setlab').textContent=`重播：${replay.label} 第 ${replay.idx} 場`;
    $('setbtns').innerHTML=replay.m.sets.map((ss,k)=>`<button data-s="${k}" class="${k===s?'on':''}">第 ${k+1} 節 ${ss.score.join(':')}</button>`).join('');
    $('setbtns').querySelectorAll('button').forEach(b=>b.onclick=()=>loadSet(+b.dataset.s));
    $('setbar').style.display='flex'; _board='';
    try{ arenaBoard({set:s+1}); }catch{}
  },30);
}
function showPane(p){ $('pane-stats').style.display=p==='stats'?'block':'none';
  document.querySelectorAll('#pane-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===p)); if(p==='stats')statsUI.refresh(); else engine.resize?.(); }
function fmt(t){ const m=Math.floor(t/60), s=t-m*60; return `${m}:${s<10?'0':''}${s.toFixed(1)}`; }
function refreshResult(){
  const c=res.cfg, tn=tm=>{ const T=c.teams[tm]; return P.stepOf(T.tactic)+' '+P.TACTICS[T.tactic].name+(T.grap!=='none'?'・'+P.GRAPS[T.grap]+'（'+P.GRAP_STYLES[T.grapStyle].replace(/（.*）/,'')+'）':'')+'・'+['','一','二','三','四'][T.gear]+'檔'+(T.goal!=='none'?'・'+P.GOALS[T.goal].name:'')+(T.rob!=='none'?'・劫匪'+T.rob.replace('ambush','A').replace('sneak','B'):''); };
  let h=`<div class="big"><span class="bl">藍 ${res.score[0]}</span> : <span class="rd">${res.score[1]} 紅</span></div>
    <div class="hint" style="text-align:center">藍「${tn(0)}」 vs 紅「${tn(1)}」・${res.dur} 秒・碰撞 ${res.contacts.length} 次</div><table>`;
  const ev=res.events.filter(e=>['goal','switch','rob','cmd'].includes(e.type));
  if(!ev.length) h+='<tr><td class="hint">這場沒有人進球。</td></tr>';
  const tmn=t=>t?'紅隊':'藍隊';
  ev.forEach(e=>{ const txt=e.type==='cmd'?`🎮 ${tmn(e.team)}${e.grap!=null?(e.grap==='none'?'取消纏鬥':P.GRAPS[e.grap]):`換到「${P.stepOf(e.to)} ${P.TACTICS[e.to].name}」`}`
      :e.type==='goal'?`⚽ ${P.droneLabel(e.i)} 進球`
      :e.type==='switch'?`🔀 ${tmn(e.team)}換「${P.TACTICS[e.to].name}」<span class="hint">（比賽目標：${P.GOALS[c.teams[e.team].goal].name}）</span>`
      :`${e.ok?'✅':'❌'} ${tmn(e.team)}劫匪 ${e.kind==='ambush'?'A 夾殺':'B 攔路'} ${P.droneLabel(e.target)}${e.ok?'：撞到了':'：沒撞到'}`;
    const back=e.type==='rob'?4:3;
    h+=`<tr class="ev" data-t="${Math.max(0,e.t-back)}"><td>${fmt(e.t)}</td><td>${txt}</td><td class="hint">看 ▶</td></tr>`; });
  h+='</table><div class="hint">點一列會跳到那件事發生前幾秒播放。</div>';
  $('result').innerHTML=h;
  $('result').querySelectorAll('tr.ev').forEach(r=>r.onclick=()=>{ playT=+r.dataset.t; playing=true; refreshPlay(); });
}

/* ── 3D ── */
const canvas=$('c');
const engine=new Engine(canvas);
const scene=engine.scene, cam=engine.camera;
cam.fov=50; cam.near=0.05; cam.far=200; cam.updateProjectionMatrix();
buildSoccerField(scene);
scene.add(new THREE.HemisphereLight(0xcfe0ff,0x1a2433,0.6)); scene.fog=null;
/* 計分板＋球門上的記分牌：v3.4 core 的 setBoard（比分、時間、節數） */
let _board='';
function setBoard(a,b,remain){ const key=a+':'+b+'|'+Math.ceil(remain); if(key===_board)return; _board=key;
  try{ arenaBoard({a,b,t:Math.max(0,remain)}); }catch{} }

const texCache=new Map();
function labelTex(i,job){ const key=i+'|'+job; if(texCache.has(key))return texCache.get(key);
  const c=document.createElement('canvas'), g=c.getContext('2d'), sz=38, txt=`${i+1} ${P.droneLabel(i)}`+(job?`・${job}`:'');
  g.font=`700 ${sz}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; const w=Math.ceil(g.measureText(txt).width)+22; c.width=w; c.height=sz+20;
  g.font=`700 ${sz}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.fillStyle='rgba(8,18,34,.85)'; g.beginPath(); g.roundRect(0,0,w,sz+20,12); g.fill();
  g.fillStyle=P.css(i); g.textBaseline='middle'; g.fillText(txt,11,(sz+20)/2+2);
  const tx=new THREE.CanvasTexture(c); tx.colorSpace=THREE.SRGBColorSpace; const o={tx,ar:w/(sz+20)}; texCache.set(key,o); return o; }

const TRAIL_N=120;   // 尾跡點數上限
const bots=SOCCER_SEATS.map((cfg,i)=>{
  const m=buildDroneStyle('soccer-cage',{tc:cfg.tc,sc:cfg.sc,isPlayer:false}); scene.add(m);
  const lb=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false,transparent:true})); lb.renderOrder=10; scene.add(lb); lb.userData.key='';
  const trail=new THREE.InstancedMesh(new THREE.SphereGeometry(0.022,8,6),new THREE.MeshBasicMaterial({color:P.LINE_COLORS[i]}),TRAIL_N); trail.count=0; scene.add(trail);
  return {m,lb,trail};
});
let trailDirty=true;
const _m4=new THREE.Matrix4(), _q=new THREE.Quaternion(), _s=new THREE.Vector3(), _v=new THREE.Vector3();
function pose(t){
  const hid=rig?rig.hidden():-1;
  bots.forEach((b,i)=>{ b.m.visible=b.lb.visible=!!res&&i!==hid; if(live&&i===live.seat&&live.cam!=='pilot'&&live.cam!=='tac')b.lb.visible=false; if(live&&i===live.seat&&live.cam==='fpv')b.m.visible=false; });   // 我來飛：追隨／跟拍時自己頭上的名牌會擋視線
  if(!res)return;
  const k=Math.max(0,Math.min(res.NR,Math.round(t/RDT))), fr=res.frames, showJob=$('showjob').checked;
  const span=+document.querySelector('#trail button.on')?.dataset.v||0;
  bots.forEach(({m,lb,trail},i)=>{
    const o=(k*6+i)*REC;
    m.position.set(fr[o],fr[o+1],fr[o+2]); m.rotation.order='YXZ'; m.rotation.y=fr[o+3]+Math.PI; m.rotation.x=-fr[o+4]; m.rotation.z=fr[o+5];
    const job=showJob?P.JOBS[res.jobs[k*6+i]]:''; const key=job;
    if(lb.userData.key!==key||!lb.material.map){ const L=labelTex(i,job); lb.material.map=L.tx; lb.material.needsUpdate=true; lb.scale.set(0.16*L.ar,0.16,1); lb.userData.key=key; }
    lb.position.set(fr[o],fr[o+1]+0.28,fr[o+2]);
    // 尾跡：最近 span 秒，越舊越小
    if(span>0){ const n=Math.min(TRAIL_N,Math.round(span/RDT/2)), stepK=Math.max(1,Math.round(span/RDT/n)); let c=0;
      for(let j=1;j<=n;j++){ const kk=k-j*stepK; if(kk<0)break; const oo=(kk*6+i)*REC; const sc=1-j/(n+1)*0.75;
        _m4.compose(_v.set(fr[oo],fr[oo+1],fr[oo+2]),_q,_s.set(sc,sc,sc)); trail.setMatrixAt(c++,_m4); }
      trail.count=c; trail.instanceMatrix.needsUpdate=true; } else trail.count=0;
  });
  const sa=res.goals.filter(g=>g.team===0&&g.t<=t).length, sb=res.goals.filter(g=>g.team===1&&g.t<=t).length;
  $('sa').textContent=sa; $('sb').textContent=sb; $('clock').textContent=fmt(t); setBoard(sa,sb,res.dur-t);
  const bk=res.back[k], msg=[];
  for(const tm of [0,1]){ const e=P.TKEYS[res.tac[k*2+tm]]; if(e&&e!==res.cfg.teams[tm].tactic) msg.push(`${tm?'紅':'藍'}隊已換「${P.TACTICS[e].name}」`); }
  if(bk&1)msg.push('藍隊得分 → 全隊回自家半場（回程不能擋，過中線可以撞）'); if(bk&2)msg.push('紅隊得分 → 全隊回自家半場（回程不能擋，過中線可以撞）');
  const ph=msg.join('　'); if($('phase').textContent!==ph)$('phase').textContent=ph;
}

/* ── 鏡頭（cam.js）：環繞／跟拍／第一人稱／自由飛行＋預設視角 ── */
const _dp={p:new THREE.Vector3(),yaw:0};
function droneAt(i){ if(!res)return null; const k=Math.max(0,Math.min(res.NR,Math.round(playT/RDT))), o=(k*6+i)*REC, fr=res.frames;
  _dp.p.set(fr[o],fr[o+1],fr[o+2]); _dp.yaw=fr[o+3]; return _dp; }
const _pick=bots.map(b=>b.m);
const rig=new CamRig(cam,canvas,F,{
  drone:droneAt,
  pickDrone:ray=>{ if(!res)return null; const h=ray.intersectObjects(_pick,true)[0]; if(!h)return null; let o=h.object; while(o&&!_pick.includes(o))o=o.parent; return o?_pick.indexOf(o):null; },
  onChange:(dragOnly)=>{ if(!dragOnly)refreshCamUI(); else document.querySelectorAll('#presets button').forEach(b=>b.classList.remove('on')); },
});
const CAM_HINT={orbit:'左／右鍵拖曳轉（上下也能轉）・中鍵或 Shift＋拖曳平移・滾輪縮放・雙擊場地＝以那點為中心・雙擊機子＝跟拍',
  follow:'鏡頭跟著選的機子・拖曳繞著它轉・滾輪拉近拉遠・按 1–6 換機子',
  fpv:'從機頭往外看・拖曳轉頭看旁邊（放開會慢慢回正）・按 1–6 換機子',
  free:'W／S 前後・A／D 左右・Q／E 下降／上升・按住 Shift 加速・拖曳轉頭・滾輪前後飛'};
function refreshCamUI(){
  document.querySelectorAll('#cammode button').forEach(b=>b.classList.toggle('on',b.dataset.v===rig.mode));
  document.querySelectorAll('#presets button').forEach(b=>b.classList.toggle('on',b.dataset.v===rig.activePreset));
  $('camdrone').style.display=(rig.mode==='follow'||rig.mode==='fpv')?'':'none'; $('camdrone').value=String(rig.sel);
  $('camhint').textContent=CAM_HINT[rig.mode];
}
$('camdrone').innerHTML=SOCCER_SEATS.map((_,i)=>`<option value="${i}">${i+1} ${P.droneLabel(i)}</option>`).join('');
$('camdrone').onchange=e=>rig.setDrone(+e.target.value);
document.querySelectorAll('#cammode button').forEach(b=>b.onclick=()=>rig.setMode(b.dataset.v));
document.querySelectorAll('#presets button').forEach(b=>b.onclick=()=>rig.preset(b.dataset.v));
rig.preset('angle');
$('trail').onclick=e=>{ const b=e.target.closest('button'); if(!b)return; $('trail').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); };
$('trail').querySelector('[data-v="3"]').classList.add('on');
/* 畫質（跟足球關卡同一個設定 nd.settings.soccerGfx） */
try{ $('gfx').value=localStorage.getItem('nd.settings.soccerGfx')||'auto'; }catch{}
$('arstyle').innerHTML=ARENA_STYLES.map(o=>`<option value="${o.v}">${o.label}</option>`).join(''); $('arstyle').value=arenaStyle();
$('arstyle').onchange=e=>{ setArenaStyle(e.target.value); _board=''; };   // 跟足球關卡同一個設定（球場與球門預覽頁也是這個）
$('gfx').onchange=e=>{ try{ localStorage.setItem('nd.settings.soccerGfx',e.target.value); }catch{} rebuildArena(); _board=''; };

/* ── 時間軸 ── */
engine.start(dt=>{
  input.update(dt);
  if(live) liveTick(dt);
  else if(res&&playing){ playT+=dt*+$('t-rate').value; if(playT>=res.dur){ playT=res.dur; playing=false; refreshPlay(); } }
  pose(playT); if(live&&LIVE_CAMS.includes(live.cam)) liveCam(dt); else rig.update(dt); updateTimeUI();
});
function togglePlay(){ if(!res)return; if(!playing&&playT>=res.dur-1e-3)playT=0; playing=!playing; refreshPlay(); }
function refreshPlay(){ $('t-play').textContent=playing?'⏸':'▶'; }
function stepT(d){ if(!res)return; playing=false; refreshPlay(); playT=Math.max(0,Math.min(res.dur,playT+d)); }
$('t-play').onclick=togglePlay; $('t-start').onclick=()=>{ playT=0; playing=false; refreshPlay(); };
$('t-back').onclick=e=>stepT(e.shiftKey?-1:-1/30); $('t-fwd').onclick=e=>stepT(e.shiftKey?1:1/30);
$('t-range').oninput=e=>{ playT=+e.target.value; playing=false; refreshPlay(); };
let _lastT=-1;
function updateTimeUI(){ if(!res||Math.abs(_lastT-playT)<1e-6)return; _lastT=playT; $('t-range').value=playT; $('t-time').textContent=`${fmt(playT)} / ${fmt(res.dur)}`; }
function refreshTicks(){ const pct=t=>(t/res.dur*100)+'%'; let h='';
  // 回防期間：藍／紅色細條
  for(const tm of [0,1]){ let on=null; for(let k=0;k<=res.NR;k++){ const b=res.back[k]&(tm?2:1); if(b&&on==null)on=k; if((!b||k===res.NR)&&on!=null){
    h+=`<span class="bk" style="left:${pct(on*RDT)};width:${((k-on)*RDT/res.dur*100)}%;background:${tm?'#ff6a5a':'#5aa8ff'};top:${tm?19:15}px"></span>`; on=null; } } }
  res.goals.forEach(g=>h+=`<span style="left:${pct(g.t)};color:${g.team?'#ff6a5a':'#5aa8ff'}" title="${P.droneLabel(g.i)} 進球">⚽</span>`);
  res.events.filter(e=>e.type==='cmd').forEach(e=>h+=`<span style="left:${pct(e.t)};top:22px" title="${e.team?'紅':'藍'}隊玩家下令">🎮</span>`);
  res.events.filter(e=>e.type==='switch').forEach(e=>h+=`<span style="left:${pct(e.t)};top:22px" title="${e.team?'紅':'藍'}隊換「${P.TACTICS[e.to].name}」">🔀</span>`);
  res.events.filter(e=>e.type==='rob').forEach(e=>h+=`<span style="left:${pct(e.t)};top:22px" title="${e.team?'紅':'藍'}隊劫匪${e.ok?'撞到了':'沒撞到'}">${e.ok?'✅':'❌'}</span>`);
  $('ticks').innerHTML=h; }
addEventListener('keydown',e=>{
  if(e.target.matches('input,select,textarea'))return;
  if(live){ const k=e.code;   // 比賽中：方向鍵、WASD 是飛行用，這裡只接指揮鍵
    if(k==='KeyR')ladder(-1); else if(k==='KeyF')ladder(1); else if(k==='KeyQ')grapCmd('keeper'); else if(k==='KeyE')grapCmd('striker');
    else if(k==='KeyC')cycleLiveCam(); else if(k==='KeyV')cyclePilotSide(); else if(k==='Escape')pauseLive();
    return; }
  if(e.key===' '){ e.preventDefault(); togglePlay(); }
  else if(e.key==='ArrowLeft'){ e.preventDefault(); stepT(e.shiftKey?-1:-1/30); }
  else if(e.key==='ArrowRight'){ e.preventDefault(); stepT(e.shiftKey?1:1/30); }
  else if(e.key==='Enter'){ e.preventDefault(); run(); }
  else if(/^[1-6]$/.test(e.key)){ rig.setDrone(+e.key-1); if(rig.mode==='orbit')rig.setMode('follow'); }
});

const statsUI=initStatsUI({getState:()=>st,onReplay:(cfg,m,label,idx)=>{ replay={cfg,m,label,idx}; showPane('3d'); loadSet(0); }});
document.querySelectorAll('#pane-tabs button').forEach(b=>b.onclick=()=>showPane(b.dataset.v));
$('b-endrep').onclick=()=>{ replay=null; $('setbar').style.display='none'; };

/* ═══ 12/09 兩隊對照表：老師「紅隊跟藍隊可以對比看嗎？目前很常不好設定跟比較戰術差異」
   一列一個設定、左藍右紅；兩隊不一樣的列標黃。可交換兩隊、整隊複製。原本的分開卡片（有說明文字）還留著，可切換。 */
let cmpView=(()=>{ try{ return localStorage.getItem('nd.tactics.view')||'cmp'; }catch{ return 'cmp'; } })();
function renderCmp(){
  const A=st.teams[0], B=st.teams[1];
  let h=`<table class="cmp"><tr><th></th><th class="b">🔵 藍隊</th><th class="r">🔴 紅隊</th></tr>`;
  for(const r of CMP_ROWS){
    if(r.h){ h+=`<tr class="sec"><td colspan="3">${r.h}</td></tr>`; continue; }
    const onA=!r.on||r.on(A), onB=!r.on||r.on(B), diff=(onA||onB)&&(!onA||!onB||String(A[r.k])!==String(B[r.k]));
    const cell=(tm,T,on)=>on?`<select data-tm="${tm}" data-k="${r.k}">${r.opts().map(([v,n])=>`<option value="${v}" ${String(T[r.k])===String(v)?'selected':''}>${n}</option>`).join('')}</select>`:'<span class="na">—</span>';
    h+=`<tr class="${diff?'diff':''}"><th>${r.lab}</th><td>${cell(0,A,onA)}</td><td>${cell(1,B,onB)}</td></tr>`;
  }
  h+=`</table><div class="cmp-btns"><button id="cmp-swap">⇄ 交換兩隊</button><button id="cmp-a2b">藍 → 紅</button><button id="cmp-b2a">紅 → 藍</button></div>
    <div class="hint">黃底＝兩隊不一樣的地方。「—」＝這個戰術用不到。看每個選項的說明請切到「分開卡片」。</div>`;
  for(const tm of [0,1]){ const w=P.warnings(st.teams[tm]); if(w.length) h+=`<div class="warn"><b>⚠ ${tm?'紅隊':'藍隊'}提醒</b>（還是可以照這樣打）<ul>${w.map(x=>`<li>${x}</li>`).join('')}</ul></div>`; }
  const el=$('teamcmp'); el.innerHTML=h;
  el.querySelectorAll('select').forEach(s=>s.onchange=()=>{ const r=CMP_ROWS.find(x=>x.k===s.dataset.k); st.teams[+s.dataset.tm][s.dataset.k]=r.num?+s.value:s.value; save(); refreshSide(); });
  $('cmp-swap').onclick=()=>{ const a=st.teams[0]; st.teams[0]=st.teams[1]; st.teams[1]=a; save(); refreshSide(); };
  $('cmp-a2b').onclick=()=>{ st.teams[1]=JSON.parse(JSON.stringify(st.teams[0])); save(); refreshSide(); };
  $('cmp-b2a').onclick=()=>{ st.teams[0]=JSON.parse(JSON.stringify(st.teams[1])); save(); refreshSide(); };
}
function applyView(){
  $('teamcmp').style.display=cmpView==='cmp'?'':'none'; $('team0').style.display=$('team1').style.display=cmpView==='cmp'?'none':'';
  document.querySelectorAll('#teamview button').forEach(b=>b.classList.toggle('on',b.dataset.v===cmpView));
}
document.querySelectorAll('#teamview button').forEach(b=>b.onclick=()=>{ cmpView=b.dataset.v; try{ localStorage.setItem('nd.tactics.view',cmpView); }catch{} applyView(); });
applyView();

showPane('3d');
refreshSide();
globalThis.__tactics={get st(){return st;}, get res(){return res;}, run, runMatch, get playT(){return playT;}, set playT(v){playT=v;}, set playing(v){playing=v;}, rig};

/* ═══ 12/09 我來飛：玩家飛一台（普通搖桿＋鍵盤），其他五台照戰術 AI ═══
   老師：「先針對普通搖桿設定，後續再優化其他搖桿，鍵盤配搖桿就行」「視角跟比賽一樣」（飛手站在自家底線後）。
   指揮（老師定）：十字鍵 ↑＝壓上一格、↓＝壓下一格（五格：全攻／雙攻擊／均衡／雙防守／卡門）；←＝自由機纏對方守門機、→＝纏對方前鋒（再按一次取消）。
   鍵盤：R／F＝壓上／壓下、Q／E＝纏守門機／纏前鋒、C＝換視角、Esc＝暫停。
   即時跑 createMatch（玩家那隊不吃「比賽目標」自動換檔，由玩家自己換）；錄影格式跟一般開打一樣，打完直接可以重播。 */
const input=new InputManager();
let live=null;
$('lv-seat').innerHTML=SOCCER_SEATS.map((c,i)=>`<option value="${i}">${i+1} ${P.droneLabel(i)}</option>`).join('');
try{ $('lv-seat').value=localStorage.getItem('nd.tactics.seat')||'0'; }catch{}
$('b-live').onclick=startLive;
$('lv-pause').onclick=()=>pauseLive();
$('lv-cam').onclick=()=>cycleLiveCam();
$('lv-quit').onclick=()=>endLive(true);
/* 12/10 老師：「視角怎麼無法跟 PVP 模式一樣能自由換？」→ 照 PVP：C／START 輪流 追蹤→FPV→俯視→飛手；飛手視角 V／SELECT 換站位（左／正中／右）。
   上方的鏡頭按鈕（環繞、跟拍、第一人稱、自由飛行、預設視角）比賽中也能點，點了就交給那顆鏡頭；再按 C 回到 PVP 這四種。 */
const LIVE_CAMS=['tpv','fpv','tac','pilot'], LIVE_CAM_NAME={tpv:'追蹤（跟在機尾後面）',fpv:'第一人稱（FPV）',tac:'俯視',pilot:'飛手（站在自家底線後）',rig:'自由（上方鏡頭按鈕）'};
const PILOT_SIDES=['right','mid','left'], PILOT_SIDE_NAME={left:'← 左',mid:'正中',right:'右 →'};
function startLive(){
  if(live)return;
  const seat=+$('lv-seat').value; try{ localStorage.setItem('nd.tactics.seat',String(seat)); }catch{}
  const cfg=JSON.parse(JSON.stringify(st)), team=seat<3?0:1;
  cfg.teams[team].goal='none';   // 玩家那隊不自動換檔，由玩家自己指揮
  if(SOCCER_SEATS[seat].role==='support') cfg.teams[team].grapBy='defender';   // 12/10 玩家自己飛自由機 → ←→ 纏鬥改叫防守機去纏
  const sim=createMatch(cfg,{human:{i:seat}});
  res=sim.res; res.cfg=cfg; res.live={seat}; replay=null; $('setbar').style.display='none';
  $('t-range').max=res.dur; playT=0; playing=false; refreshPlay(); trailDirty=true; _board='';
  try{ arenaBoard({set:1}); }catch{}
  let lc='tpv'; try{ lc=localStorage.getItem('nd.tactics.livecam')||'tpv'; }catch{} if(lc==='chase')lc='tpv'; if(!LIVE_CAMS.includes(lc))lc='tpv';
  live={sim,cfg,seat,team,count:3.2,paused:false,cam:lc,camInit:true,pilotSide:'right',acc:0,look:new THREE.Vector3(0,1.2,0),hudKey:'',dev:''};
  rig.setDrone(seat); rig.setMode('orbit');
  document.body.classList.add('living'); $('live').style.display='block';
  $('result').innerHTML='<span class="hint">比賽中…打完可以從頭重播。</span>'; $('ticks').innerHTML='';
  refreshLiveHud(true);
}
function liveTick(dt){
  const L=live, p=input.player(0), gp=p.device==='gamepad';
  // 十字鍵：每幀都要呼叫（邊緣偵測），再決定要不要用
  const e12=gp&&p.btnEdge(12), e13=gp&&p.btnEdge(13), e14=gp&&p.btnEdge(14), e15=gp&&p.btnEdge(15), eCam=gp&&!!p.fnEdge&&p.fnEdge('camCycle'), ePil=gp&&!!p.fnEdge&&p.fnEdge('pilotCycle');
  if(ePil)cyclePilotSide();
  if(e12)ladder(-1); if(e13)ladder(1); if(e14)grapCmd('keeper'); if(e15)grapCmd('striker'); if(eCam)cycleLiveCam();
  if(L.dev!==p.device){ L.dev=p.device; refreshLiveHud(true); }
  if(L.paused||!live)return;
  if(L.count>0){ L.count-=dt; $('lv-count').textContent=L.count>0.2?String(Math.ceil(L.count-0.2)):'GO'; return; }
  L.count-=dt; if(L.count<-0.6&&$('lv-count').textContent)$('lv-count').textContent='';
  L.sim.ctl=p; L.acc+=Math.min(dt,0.1);
  while(L.acc>=DT&&!L.sim.done){ L.sim.step(); L.acc-=DT; }
  playT=L.sim.k*RDT;   // 只播到已經錄好的那一格（四捨五入會讀到還沒算的格子）
  refreshLiveHud(false);
  if(L.sim.done) endLive(false);
}
function ladder(d){ if(!live)return; const T=live.cfg.teams[live.team], i=P.PICK.indexOf(T.tactic), ni=Math.max(0,Math.min(P.PICK.length-1,i+d));
  if(ni===i)return; T.tactic=P.PICK[ni]; live.sim.ctx.cmd[live.team]=true; refreshLiveHud(true); }
function grapCmd(k){ if(!live)return; const T=live.cfg.teams[live.team]; T.grap=(T.grap===k)?'none':k;
  live.sim.res.events.push({t:live.sim.t,type:'cmd',team:live.team,grap:T.grap});
  live.sim.drones.forEach(o=>{ if(o.team===live.team&&o.role===(T.grapBy||'support'))o.aiState=null; }); refreshLiveHud(true); }
function cycleLiveCam(){ if(!live)return; const i=LIVE_CAMS.indexOf(live.cam); live.cam=LIVE_CAMS[(i+1)%LIVE_CAMS.length]; live.camInit=true;
  try{ localStorage.setItem('nd.tactics.livecam',live.cam); }catch{}
  rig.setMode('orbit'); liveToast('視角：'+LIVE_CAM_NAME[live.cam]); refreshLiveHud(true); }
function cyclePilotSide(){ if(!live||live.cam!=='pilot')return; live.pilotSide=PILOT_SIDES[(PILOT_SIDES.indexOf(live.pilotSide)+1)%PILOT_SIDES.length]; liveToast('站位：'+PILOT_SIDE_NAME[live.pilotSide]); }
/* 比賽中點上方鏡頭按鈕 → 交給那顆鏡頭（環繞、跟拍、第一人稱、自由飛行、預設視角都可以） */
function liveUseRig(){ if(live){ live.cam='rig'; rig.setDrone(live.seat); liveToast('視角：'+LIVE_CAM_NAME.rig+'（按 C 回追蹤）'); refreshLiveHud(true); } }
document.querySelectorAll('#cammode button,#presets button').forEach(b=>b.addEventListener('click',liveUseRig));
let _toastT=0;
function liveToast(t){ const el=$('lv-toast'); if(!el)return; el.textContent=t; el.style.opacity=1; clearTimeout(_toastT); _toastT=setTimeout(()=>el.style.opacity=0,1400); }
function liveCam(dt){ const L=live, d=L.sim.drones[L.seat], sy=Math.sin(d.yaw), cy=Math.cos(d.yaw), k0=L.camInit;
  L.camInit=false; const k=n=>k0?1:1-Math.exp(-dt*n);
  if(L.cam==='tpv'){ clampCamInField(_cv.set(d.pos.x-sy*1.9,d.pos.y+0.85,d.pos.z-cy*1.9)); cam.position.lerp(_cv,k(7)); L.look.lerp(_v.set(d.pos.x,d.pos.y+0.08,d.pos.z),k(7)); cam.lookAt(L.look); }
  else if(L.cam==='fpv'){ cam.position.set(d.pos.x+sy*0.08,d.pos.y+0.015,d.pos.z+cy*0.08); cam.lookAt(d.pos.x+sy*5,d.pos.y,d.pos.z+cy*5); L.look.set(d.pos.x+sy*5,d.pos.y,d.pos.z+cy*5); }
  else if(L.cam==='tac'){ cam.position.lerp(_cv.set(0,6.5,0.01),k(4)); L.look.lerp(_v.set(0,0,0),k(4)); cam.lookAt(L.look); }
  else { const s=L.team?1:-1, sx=({left:-0.55,mid:0,right:0.55})[L.pilotSide]*-s;   // 飛手站在自家底線後（跟 PVP 一樣三個站位），頭跟著自己的機子轉
    cam.position.lerp(_cv.set(sx,1.65,s*(F.HL+(L.pilotSide==='mid'?1.5:1.3))),k(8));
    L.look.lerp(_v.set(d.pos.x*0.8,d.pos.y*0.8+0.25,d.pos.z*0.8),k(5)); cam.lookAt(L.look); } }
function pauseLive(){ if(!live)return; live.paused=!live.paused; $('lv-pause').textContent=live.paused?'▶ 繼續（Esc）':'⏸ 暫停（Esc）'; refreshLiveHud(true); }
const _cv=new THREE.Vector3();
function endLive(quit){ if(!live)return; const L=live; live=null;
  if(quit&&!L.sim.done){ res.NR=L.sim.k; res.dur=Math.max(RDT,Math.round(res.NR*RDT*10)/10); }
  document.body.classList.remove('living'); $('live').style.display='none'; $('lv-count').textContent='';
  $('t-range').max=res.dur; playT=0; playing=false; refreshPlay(); refreshResult(); refreshTicks(); trailDirty=true;
  rig.setDrone(L.seat); rig.preset('angle');
  $('result').insertAdjacentHTML('afterbegin',`<div class="hint">🎮 你飛的是 ${L.seat+1} ${P.droneLabel(L.seat)}。按 ▶ 從頭重播，或按 1–6 跟拍任一台。</div>`); }
function refreshLiveHud(force){ const L=live; if(!L)return;
  const T=L.cfg.teams[L.team], eff=L.sim.ctx.eff[L.team], me=L.sim.drones[L.seat];
  const key=[eff,T.tactic,T.grap,me.mustReturn,L.paused,L.cam,L.dev].join('|'); if(!force&&key===L.hudKey)return; L.hudKey=key;
  $('lv-tac').innerHTML=`<b style="color:${L.team?'#ff6a5a':'#5aa8ff'}">${L.team?'紅':'藍'}隊指揮</b>　<span class="hint">你：${P.droneLabel(L.seat)}</span>`+
    `<div class="lad">${P.LADDER.map(o=>`<span class="${o.k===eff?'on':''}">${o.step}・${P.TACTICS[o.k].name.replace(/（.*）/,'')}</span>`).join('')}</div>`+
    `<div class="gp">纏鬥（${T.grapBy==='defender'?'防守機':'自由機'}）：${P.GRAPS[T.grap]}</div>`;
  $('lv-warn').textContent=L.paused?'⏸ 暫停中':(me.mustReturn?'⚠ 你們剛得分：先飛回自家半場才能再進攻':'');
  const g=L.dev==='gamepad';
  $('lv-help').innerHTML=g?`十字鍵 <kbd>↑</kbd>壓上　<kbd>↓</kbd>壓下　<kbd>←</kbd>纏守門機　<kbd>→</kbd>纏前鋒<br><kbd>START</kbd>換視角（${LIVE_CAM_NAME[L.cam]}）${L.cam==='pilot'?'　<kbd>SELECT</kbd>換站位':''}　鍵盤 <kbd>Esc</kbd> 暫停<br>上方鏡頭按鈕也能點（環繞、自由飛行…）`
    :`飛行：<kbd>W</kbd><kbd>S</kbd>油門　<kbd>A</kbd><kbd>D</kbd>轉向　<kbd>↑↓←→</kbd>前後左右<br>指揮：<kbd>R</kbd>壓上　<kbd>F</kbd>壓下　<kbd>Q</kbd>纏守門機　<kbd>E</kbd>纏前鋒<br><kbd>C</kbd>換視角（${LIVE_CAM_NAME[L.cam]}）${L.cam==='pilot'?'　<kbd>V</kbd>換站位':''}　<kbd>Esc</kbd>暫停<br>上方鏡頭按鈕也能點（環繞、自由飛行…）　（接上搖桿就用搖桿）`; }
globalThis.__tacticsLive={get live(){return live;}, startLive, endLive, ladder, grapCmd, cycleLiveCam, input};
