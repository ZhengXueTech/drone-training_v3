/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/cam.js — 戰術板鏡頭（2026-12-03，老師：「視角要更自由」「上下被鎖住，關鍵位置很難聚焦」）
   四種模式：
   · 環繞 orbit：繞一個中心點轉；上下不再鎖在水平以上（只要鏡頭不鑽進地板）；雙擊場地＝以那點為中心
   · 跟拍 follow：中心點跟著某台機走（可照樣轉、縮放）；雙擊機子直接跟拍它
   · 第一人稱 fpv：從某台機的機頭往外看（拖曳可轉頭看旁邊，放開慢慢回正）
   · 自由飛行 free：WASD 前後左右、Q/E 下降／上升、Shift 加速、拖曳轉頭、滾輪往前後飛
   預設視角：斜視、藍方飛手、紅方飛手、俯視、側面、藍門後、紅門後（球門後＝自由飛行的起點）
   ============================================================ */
import * as THREE from 'three';

export class CamRig{
  constructor(cam,canvas,F,{drone,pickDrone,onChange}){
    this.cam=cam; this.canvas=canvas; this.F=F; this.drone=drone; this.pickDrone=pickDrone; this.onChange=onChange||(()=>{});
    this.mode='orbit'; this.sel=0;
    this.orb={t:new THREE.Vector3(0,1,0),r:7.6,th:Math.PI+0.6,ph:0.95};
    this.free={p:new THREE.Vector3(),yaw:0,pitch:0};
    this.fpv={yawOff:0,pitchOff:0,yaw:null};
    this.keys=new Set(); this.drag=null; this._v=new THREE.Vector3(); this._ray=new THREE.Raycaster();
    const PR=Math.hypot(F.HL+2.5,0.5), PPH=Math.acos(0.5/PR);
    this.PRESETS={
      angle:{orbit:{th:Math.PI+0.6,ph:0.95,r:7.6,t:[0,1,0]}},
      blue:{orbit:{th:Math.PI,ph:PPH,r:PR,t:[0,1.2,0]}},
      red:{orbit:{th:0,ph:PPH,r:PR,t:[0,1.2,0]}},
      top:{orbit:{th:Math.PI/2,ph:0.02,r:9,t:[0,0,0]}},
      side:{orbit:{th:Math.PI/2,ph:1.25,r:7.5,t:[0,1,0]}},
      goalB:{free:{p:[0,F.GY+0.2,-(F.GZ+0.75)],yaw:0,pitch:-0.08}},          // 藍門後面往場內看
      goalR:{free:{p:[0,F.GY+0.2,(F.GZ+0.75)],yaw:Math.PI,pitch:-0.08}},     // 紅門後面往場內看
    };
    this._bind();
  }
  /* ── 切換 ── */
  setMode(m){ if(m===this.mode)return;
    if(m==='follow'){ this.orb.r=Math.min(this.orb.r,2.6); }
    if(m==='free'){ // 從目前鏡頭位置開始飛
      this.free.p.copy(this.cam.position); const d=this.cam.getWorldDirection(this._v);
      this.free.yaw=Math.atan2(d.x,d.z); this.free.pitch=Math.asin(Math.max(-1,Math.min(1,d.y))); }
    if(m==='orbit'&&this.mode==='follow'){ /* 中心點留在原地 */ }
    this.fpv.yawOff=this.fpv.pitchOff=0; this.fpv.yaw=null;
    this.mode=m; this.onChange(); }
  setDrone(i){ this.sel=i; this.fpv.yaw=null; this.onChange(); }
  preset(name){ const P=this.PRESETS[name]; if(!P)return;
    if(P.orbit){ const o=P.orbit; this.orb.th=o.th; this.orb.ph=o.ph; this.orb.r=o.r; this.orb.t.set(...o.t); this.mode='orbit'; }
    else { const f=P.free; this.free.p.set(...f.p); this.free.yaw=f.yaw; this.free.pitch=f.pitch; this.mode='free'; }
    this.activePreset=name; this.onChange(); }
  /* ── 每幀 ── */
  update(dt){
    const c=this.cam, o=this.orb, F=this.F;
    if(this.mode==='orbit'||this.mode==='follow'){
      if(this.mode==='follow'){ const d=this.drone(this.sel); if(d) o.t.lerp(d.p,Math.min(1,dt*8)); }
      o.r=Math.max(this.mode==='follow'?0.6:1.2,Math.min(22,o.r)); o.ph=Math.max(0.02,Math.min(2.6,o.ph));
      const y=o.t.y+o.r*Math.cos(o.ph);
      if(y<0.08){ o.ph=Math.acos(Math.max(-1,Math.min(1,(0.08-o.t.y)/o.r))); }   // 鏡頭不鑽進地板
      c.position.set(o.t.x+o.r*Math.sin(o.ph)*Math.sin(o.th),o.t.y+o.r*Math.cos(o.ph),o.t.z+o.r*Math.sin(o.ph)*Math.cos(o.th));
      c.up.set(0,1,0); c.lookAt(o.t);
    }else if(this.mode==='fpv'){
      const d=this.drone(this.sel); if(!d)return;
      const f=this.fpv; if(f.yaw==null)f.yaw=d.yaw;
      f.yaw+=Math.atan2(Math.sin(d.yaw-f.yaw),Math.cos(d.yaw-f.yaw))*Math.min(1,dt*10);   // 機頭方向平滑一點，不晃
      if(!this.drag){ f.yawOff*=Math.exp(-dt*2); f.pitchOff*=Math.exp(-dt*2); }
      const yaw=f.yaw+f.yawOff, pitch=-0.12+f.pitchOff;
      const fx=Math.sin(yaw)*Math.cos(pitch), fy=Math.sin(pitch), fz=Math.cos(yaw)*Math.cos(pitch);
      c.position.set(d.p.x+Math.sin(f.yaw)*0.14,d.p.y+0.05,d.p.z+Math.cos(f.yaw)*0.14);
      c.up.set(0,1,0); c.lookAt(c.position.x+fx,c.position.y+fy,c.position.z+fz);
    }else{   // free
      const fr=this.free, sp=(this.keys.has('shift')?7:2.6)*dt;
      const fx=Math.sin(fr.yaw), fz=Math.cos(fr.yaw);
      if(this.keys.has('w')) fr.p.addScaledVector(this._v.set(fx*Math.cos(fr.pitch),Math.sin(fr.pitch),fz*Math.cos(fr.pitch)),sp);
      if(this.keys.has('s')) fr.p.addScaledVector(this._v.set(fx*Math.cos(fr.pitch),Math.sin(fr.pitch),fz*Math.cos(fr.pitch)),-sp);
      if(this.keys.has('a')) fr.p.addScaledVector(this._v.set(fz,0,-fx),sp);
      if(this.keys.has('d')) fr.p.addScaledVector(this._v.set(fz,0,-fx),-sp);
      if(this.keys.has('e')) fr.p.y+=sp; if(this.keys.has('q')) fr.p.y-=sp;
      fr.p.x=Math.max(-F.HW-6,Math.min(F.HW+6,fr.p.x)); fr.p.y=Math.max(0.08,Math.min(F.FH+5,fr.p.y)); fr.p.z=Math.max(-F.HL-6,Math.min(F.HL+6,fr.p.z));
      fr.pitch=Math.max(-1.5,Math.min(1.5,fr.pitch));
      c.position.copy(fr.p); c.up.set(0,1,0);
      c.lookAt(fr.p.x+Math.sin(fr.yaw)*Math.cos(fr.pitch),fr.p.y+Math.sin(fr.pitch),fr.p.z+Math.cos(fr.yaw)*Math.cos(fr.pitch));
    }
  }
  /* 第一人稱時要藏起來的機子（不然會擋住鏡頭） */
  hidden(){ return this.mode==='fpv'?this.sel:-1; }
  /* ── 滑鼠／鍵盤 ── */
  _bind(){
    const cv=this.canvas;
    cv.addEventListener('contextmenu',e=>e.preventDefault());
    cv.addEventListener('pointerdown',e=>{ cv.setPointerCapture(e.pointerId); this.drag={x:e.clientX,y:e.clientY,b:e.button}; });
    cv.addEventListener('pointerup',()=>{ this.drag=null; });
    cv.addEventListener('pointermove',e=>{
      if(!this.drag)return; const dx=e.clientX-this.drag.x, dy=e.clientY-this.drag.y; this.drag.x=e.clientX; this.drag.y=e.clientY;
      if(dx||dy){ this.activePreset=null; }
      const o=this.orb;
      if(this.mode==='orbit'||this.mode==='follow'){
        if(this.mode==='orbit'&&(this.drag.b===1||e.shiftKey)){   // 平移：沿畫面左右＋上下
          const k=o.r*0.0016, right=this._v.set(Math.cos(o.th),0,-Math.sin(o.th));
          o.t.addScaledVector(right,-dx*k); o.t.y=Math.max(0,Math.min(this.F.FH+2,o.t.y+dy*k)); }
        else { o.th-=dx*0.006; o.ph-=dy*0.006; }
      }else if(this.mode==='fpv'){ this.fpv.yawOff-=dx*0.005; this.fpv.pitchOff=Math.max(-1.2,Math.min(1.2,this.fpv.pitchOff-dy*0.005)); }
      else { this.free.yaw-=dx*0.005; this.free.pitch-=dy*0.005; }
      this.onChange(true);
    });
    cv.addEventListener('wheel',e=>{ e.preventDefault();
      if(this.mode==='free'){ const fr=this.free; fr.p.addScaledVector(this._v.set(Math.sin(fr.yaw)*Math.cos(fr.pitch),Math.sin(fr.pitch),Math.cos(fr.yaw)*Math.cos(fr.pitch)),-e.deltaY*0.004); }
      else this.orb.r*=Math.exp(e.deltaY*0.001);
      this.activePreset=null; this.onChange(true); },{passive:false});
    // 雙擊：點到機子＝跟拍它；點到場地＝以那一點為中心環繞
    cv.addEventListener('dblclick',e=>{
      const rc=cv.getBoundingClientRect(), nd=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
      this._ray.setFromCamera(nd,this.cam);
      const i=this.pickDrone(this._ray); if(i!=null){ this.sel=i; this.mode='follow'; this.orb.r=Math.min(this.orb.r,2.6); this.activePreset=null; this.onChange(); return; }
      const p=new THREE.Vector3(); if(this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p)){
        if(this.mode!=='orbit')this.setMode('orbit');
        this.orb.t.set(Math.max(-this.F.HW-1,Math.min(this.F.HW+1,p.x)),0.6,Math.max(-this.F.HL-1,Math.min(this.F.HL+1,p.z)));
        this.orb.r=Math.min(this.orb.r,4); this.activePreset=null; this.onChange(); }
    });
    addEventListener('keydown',e=>{ if(e.target.matches?.('input,select,textarea'))return; const k=e.key.toLowerCase(); if(e.shiftKey)this.keys.add('shift');
      if(this.mode==='free'&&'wasdqe'.includes(k)&&k.length===1){ this.keys.add(k); e.preventDefault(); } });
    addEventListener('keyup',e=>{ const k=e.key.toLowerCase(); this.keys.delete(k); if(!e.shiftKey)this.keys.delete('shift'); });
    addEventListener('blur',()=>this.keys.clear());
  }
}
