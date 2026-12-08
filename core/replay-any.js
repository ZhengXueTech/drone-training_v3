/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   replay-any.js — v3.2（2026-12-06）結算「🎬 回放」：任何關卡都能回放整趟
   ------------------------------------------------------------
   老師定：訓練線第 2～11 關、改裝賽道＋賽道對戰、情境體驗＋情境對戰都要有；記整趟；
          四格＝追蹤／俯視／側面／第一人稱（可點單格放大）；飛機以外會動的東西（移動障礙、巡邏機、車…）也要還原。
   做法（關卡不用改）：
   · 錄：關卡畫面在跑（engine.simStarted、沒有選單、沒在等起槳／倒數、分頁在前面）時，每秒 20 次
         把場景裡「有變動」的物件（位置、轉向、顯示、在不在場上）記下來；每秒重新掃一次場景，中途新增的物件也記。
         飛機另外記位置與機頭方向（給追蹤／第一人稱鏡頭用，core/physics.js 的 Drone 會自己登記）。
         撞到東西（core/feedback.js）在時間軸上打標記。最長記 10 分鐘。
   · 放：沿用 core/replay.js 的操作介面（播放、±1 秒、慢動作、換視角、換機、Esc／B 離開）；放的時候把物件擺回當時的樣子，
         離開時全部擺回原狀，關卡狀態不受影響。
   · 結算畫面：core/ui.js 在「剛玩完」跳出的非暫停視窗加一顆「🎬 回放」。足球關卡本來就有自己的回放，不重複加。
   ============================================================ */
import * as THREE from 'three';
import { Replay } from './replay.js';

const HZ=20, MAXSEC=600, MAX_OBJ=8000, MAX_NUM=6e6, ST=10;   // 每筆：t,px,py,pz,qx,qy,qz,qw,visible,在場上
export const REPLAY_LEVELS=/\/levels\/(t(0[2-9]|1[01])-|race-|x-|[a-z]+-pk\b)/;
const eng=()=>globalThis.__ndEngine;
const _q1=new THREE.Quaternion(), _q2=new THREE.Quaternion();

class Recorder{
  constructor(){ this.reset(); this.last=performance.now(); this.lastRec=0; this.playing=false;
    globalThis.__ndReplayMark=(text)=>{ if(this._ok())this.marks.push({t:this.t,text}); };
    const loop=now=>{ requestAnimationFrame(loop); try{ this._tick(now); }catch(e){ console.warn('[replay-any]',e); } };
    requestAnimationFrame(loop); }
  reset(){ this.t=0; this.map=new Map(); this.list=[]; this.drones=[]; this.marks=[]; this.acc=0; this.scanAcc=9; this.num=0; }
  _ok(){ const e=eng(); if(!e||!e.simStarted||e.paused||this.playing)return false;
    if(globalThis.__ndUI&&globalThis.__ndUI.modalOpen)return false;
    if(document.hidden)return false;
    if(globalThis.__ndArmWait&&globalThis.__ndArmWait())return false;
    return true; }
  _tick(now){
    const dt=Math.min(0.1,(now-this.last)/1000); this.last=now;
    const e=eng(); if(!e)return;
    if(e.simStarted&&!this._was)this.reset();          // 重新開始一趟（同一頁再挑戰）
    this._was=e.simStarted;
    if(!this._ok()||this.t>MAXSEC)return;
    this.t+=dt; this.lastRec=now; this.acc+=dt; this.scanAcc+=dt;
    if(this.scanAcc>=1){ this.scanAcc=0; this._scan(e.scene); }
    if(this.acc<1/HZ)return; this.acc=0;
    this._sample();
  }
  _scan(scene){
    scene.traverse(o=>{ if(o===scene||o.isCamera||this.map.has(o)||this.list.length>=MAX_OBJ)return;
      const r={o,parent:o.parent,tr:[],born:this.t}; this.map.set(o,r); this.list.push(r); this._push(r); });
    for(const d of (globalThis.__ndDrones||[]))if(!this.drones.some(x=>x.d===d))this.drones.push({d,tr:[]});
  }
  _push(r){ const o=r.o, p=o.position, q=o.quaternion, att=o.parent?1:0;
    if(o.parent)r.parent=o.parent;
    r.tr.push(this.t,p.x,p.y,p.z,q.x,q.y,q.z,q.w,o.visible?1:0,att); this.num+=ST; }
  _sample(){
    if(this.num<MAX_NUM)for(const r of this.list){ const o=r.o, T=r.tr, n=T.length-ST, p=o.position, q=o.quaternion;
      if(n<0){ this._push(r); continue; }
      if(Math.abs(T[n+1]-p.x)>1e-3||Math.abs(T[n+2]-p.y)>1e-3||Math.abs(T[n+3]-p.z)>1e-3
        ||Math.abs(T[n+4]-q.x)>1e-4||Math.abs(T[n+5]-q.y)>1e-4||Math.abs(T[n+6]-q.z)>1e-4||Math.abs(T[n+7]-q.w)>1e-4
        ||T[n+8]!==(o.visible?1:0)||T[n+9]!==(o.parent?1:0))this._push(r); }
    for(const x of this.drones){ const d=x.d; x.tr.push(this.t,d.pos.x,d.pos.y,d.pos.z,d.yaw); }
  }
  /* 剛剛有在玩（結算畫面要不要放回放鈕） */
  fresh(){ return this.t>=2&&performance.now()-this.lastRec<8000; }
}
export const recorder=new Recorder();
globalThis.__ndRecorder=recorder;   // v3.3 core/flight-log.js 讀軌跡算秒數、碰撞、最高速度

/* 某物件在時間 t 的樣子：回傳 [i（前一筆起點）, k（內插比例，-1＝不內插）]；還沒出生回 null */
function at(T,t){ let lo=0, hi=T.length/ST-1; if(hi<0||T[0]>t)return null;
  while(lo<hi){ const m=(lo+hi+1)>>1; if(T[m*ST]<=t)lo=m; else hi=m-1; }
  const i=lo*ST, j=i+ST; if(j>=T.length)return [i,-1];
  const dt=T[j]-T[i]; return [i,dt>0&&dt<0.3?(t-T[i])/dt:-1]; }   // 隔太久＝中間沒變，不內插

class AnyReplay extends Replay{
  constructor(input){ super({engine:eng(),input,drones:[],field:null,label:d=>d.name}); this.names=['追蹤','俯視','側面','第一人稱']; }
  open(onExit){
    const R=recorder; if(this.active||R.t<2)return false;
    R._scan(eng().scene);
    this.engine=eng(); this.active=true; R.playing=true; this.onExit=onExit;
    // 飛機名單：玩家（有接控制器的）排前面
    const ds=R.drones.filter(x=>x.tr.length>=10);
    ds.sort((a,b)=>(b.d._ctl?1:0)-(a.d._ctl?1:0));
    this.drones=ds.map((x,i)=>({i,x,name:ds.length>1?(x.d._ctl?'玩家 ':'')+'#'+(i+1):'你的飛機'}));
    if(!this.drones.length)this.drones=[{i:0,x:null,name:'—'}];
    this.fi=0;
    // 現在的樣子先存起來，離開時擺回去
    this.saved=R.list.map(r=>({r,parent:r.o.parent,p:r.o.position.clone(),q:r.o.quaternion.clone(),v:r.o.visible}));
    // 鏡頭範圍：整趟飛過的地方
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y1=1; for(const d of ds)for(let i=0;i<d.tr.length;i+=5){ const x=d.tr[i+1],y=d.tr[i+2],z=d.tr[i+3];
      if(x<x0)x0=x; if(x>x1)x1=x; if(z<z0)z0=z; if(z>z1)z1=z; if(y>y1)y1=y; }
    if(x0>x1){ x0=z0=-10; x1=z1=10; }
    this.box={cx:(x0+x1)/2,cz:(z0+z1)/2,w:Math.max(8,x1-x0),d:Math.max(8,z1-z0),h:y1};
    this.marks=R.marks.slice();
    this.t0=0; this.t1=R.t; this.ph=0; this.playing=true; this.speed=1; this.layout=4; this.row=0; this.bi=0;
    this._last=performance.now();
    this._hid=[...document.body.children].filter(e=>e.tagName!=='CANVAS'&&e.tagName!=='SCRIPT'&&e.style.visibility!=='hidden');
    this._hid.forEach(e=>e.style.visibility='hidden');
    this.cams.forEach(c=>{ c.near=0.03; c.far=600; });
    this._ui();
    this.engine.setRenderFn((r,s)=>this._frame(r,s));
    this._key=e=>this._onKey(e); addEventListener('keydown',this._key,true);
    return true;
  }
  close(){
    if(!this.active)return;
    this.active=false; recorder.playing=false;
    for(const s of this.saved){ const o=s.r.o;
      if(s.parent&&o.parent!==s.parent)s.parent.add(o); else if(!s.parent&&o.parent)o.parent.remove(o);
      o.position.copy(s.p); o.quaternion.copy(s.q); o.visible=s.v; }
    this.saved=null;
    removeEventListener('keydown',this._key,true);
    this.el?.remove(); this.el=null;
    (this._hid||[]).forEach(e=>e.style.visibility=''); this._hid=null;
    const r=this.engine.renderer; r.setScissorTest(false); const v=r.getSize(new THREE.Vector2()); r.setViewport(0,0,v.x,v.y);
    this.engine.setRenderFn(null);
    this.onExit&&this.onExit();
  }
  _pose(t){
    for(const r of recorder.list){ const o=r.o, T=r.tr, a=at(T,t);
      if(!a){ o.visible=false; continue; }
      const [i,k]=a, att=T[i+9]===1;
      if(att&&o.parent!==r.parent&&r.parent)r.parent.add(o); else if(!att&&o.parent)o.parent.remove(o);
      if(!att)continue;
      if(k>=0){ const j=i+ST; o.position.set(T[i+1]+(T[j+1]-T[i+1])*k,T[i+2]+(T[j+2]-T[i+2])*k,T[i+3]+(T[j+3]-T[i+3])*k);
        _q1.set(T[i+4],T[i+5],T[i+6],T[i+7]); _q2.set(T[j+4],T[j+5],T[j+6],T[j+7]); o.quaternion.copy(_q1.slerp(_q2,k)); }
      else{ o.position.set(T[i+1],T[i+2],T[i+3]); o.quaternion.set(T[i+4],T[i+5],T[i+6],T[i+7]); }
      o.visible=T[i+8]===1; }
  }
  _drone(t){ const x=this.drones[this.fi]?.x; if(!x)return null; const T=x.tr; let lo=0, hi=T.length/5-1;
    while(lo<hi){ const m=(lo+hi+1)>>1; if(T[m*5]<=t)lo=m; else hi=m-1; }
    const i=lo*5, j=Math.min(i+5,T.length-5), dt=T[j]-T[i], k=dt>0?Math.min(1,Math.max(0,(t-T[i])/dt)):0, L=(u,v)=>u+(v-u)*k;
    const ya=T[i+4], yb=T[j+4]; return {x:L(T[i+1],T[j+1]),y:L(T[i+2],T[j+2]),z:L(T[i+3],T[j+3]),yaw:ya+Math.atan2(Math.sin(yb-ya),Math.cos(yb-ya))*k,s:x.d.__fwd||-1}; }
  _frame(r,scene){
    const now=performance.now(), dt=Math.min(0.1,(now-this._last)/1000); this._last=now;
    this._pad(dt); if(!this.active)return;
    if(this.playing){ this.ph+=dt*this.speed; if(this.ph>=this.t1){ this.ph=this.t1; this.playing=false; this._sync(); } }
    this._pose(this.ph);
    const el=this.el;
    el.querySelector('#rp-fill').style.width=((this.ph-this.t0)/Math.max(0.01,this.t1-this.t0)*100)+'%';
    el.querySelector('#rp-top').textContent=`📼 回放　${this.ph.toFixed(1)} ／ ${this.t1.toFixed(1)} 秒`;
    this._aim();
    const size=r.getSize(new THREE.Vector2()), W=size.x, bh=Math.min(size.y*0.4,el.querySelector('.bar').offsetHeight||0), H=size.y-bh;
    el.querySelector('#rp-labs').style.bottom=bh+'px';
    r.setScissorTest(true);
    const views=this.layout===4?[[0,0,bh+H/2],[1,W/2,bh+H/2],[2,0,bh],[3,W/2,bh]].map(([v,x,y])=>[v,x,y,W/2,H/2]):[[this.layout,0,bh,W,H]];
    for(const [v,x,y,w,h] of views){ const c=this.cams[v]; c.aspect=w/h; c.updateProjectionMatrix();
      r.setViewport(x,y,w,h); r.setScissor(x,y,w,h); r.render(scene,c); }
    r.setScissorTest(false);
  }
  _aim(){
    const D=this._drone(this.ph)||{x:this.box.cx,y:1,z:this.box.cz,yaw:0,s:-1}, B=this.box, [c0,c1,c2,c3]=this.cams;
    const fx=D.s*Math.sin(D.yaw), fz=D.s*Math.cos(D.yaw);   // 機頭方向：core/physics.js 的 Drone＝(-sin,-cos)；YawDrone（情境關）＝(sin,cos)
    // 1 追蹤：機尾後上方
    c0.fov=62; c0.position.set(D.x-fx*2.2,D.y+0.9,D.z-fz*2.2); c0.up.set(0,1,0); c0.lookAt(D.x+fx*1.2,D.y,D.z+fz*1.2);
    // 2 俯視：整趟飛過的範圍正上方（北＝-Z 在上）
    const span=Math.max(B.w,B.d)*0.62+4; c1.fov=55; c1.position.set(B.cx,span/Math.tan(27.5*Math.PI/180)+B.h,B.cz+0.001); c1.up.set(0,0,-1); c1.lookAt(B.cx,0,B.cz);
    // 3 側面：從範圍的南側斜上方看整個範圍，跟著飛機左右轉一點
    c2.fov=60; c2.position.set(B.cx+(D.x-B.cx)*0.3,Math.max(4,B.h*0.8+3),B.cz+B.d*0.5+Math.max(10,B.w*0.6)); c2.up.set(0,1,0); c2.lookAt(D.x,D.y*0.6,D.z);
    // 4 第一人稱：機頭前一點往前看（稍微往下）
    c3.fov=80; c3.position.set(D.x+fx*0.6,D.y+0.1,D.z+fz*0.6); c3.up.set(0,1,0); c3.lookAt(D.x+fx*4.6,D.y-0.5,D.z+fz*4.6);   // 放在機殼外面，才不會看到自己的框
  }
}

let _rp=null;
/* 結算畫面「🎬 回放」：onExit＝離開回放後要做的事（重開結算畫面） */
export function openReplay(onExit){
  const ui=globalThis.__ndUI; if(!_rp)_rp=new AnyReplay(ui&&ui.input);
  ui&&ui.closeModal();
  if(!_rp.open(onExit)){ onExit&&onExit(); return false; }
  return true;
}
export const canReplay=()=>REPLAY_LEVELS.test(location.pathname)&&!globalThis.__ndOwnReplay&&recorder.fresh();
